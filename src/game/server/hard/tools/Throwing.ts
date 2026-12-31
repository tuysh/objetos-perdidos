// Maneja herramientas arrojadizas del modo difícil (tools/):
// LataTiro, Piedra y Bengala. Proyectil físico y distracción acústica o lumínica.
// También dispersa piedras sueltas en el exterior para recogerlas.
import { Debris, Players, RunService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Consumables } from 'game/server/economy/Consumables';
import { livingRoot } from 'game/server/economy/digging/Field';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { Hazards } from '../hunt/Hazards';
import { Learning } from '../heat/Learning';
import { Noise } from '../Noise';
import { Lures } from './Lures';

const H = Config.HardMode;
const ROCK_COUNT = 12;
const GRAVITY = new Vector3(0, -32, 0);
const THROW_DEBOUNCE = 0.4;

class ThrowingSystem {
  private readonly flights = new Map<Model, { owner: Player; connection: RBXScriptConnection }>();
  private rocksFolder?: Folder;
  private nextFlareId = 1;
  private readonly lastThrow = new Map<Player, number>();

  start() {
    Remotes.UseTool.onServer((player, kind, ax, ay, az) => {
      this.handleUseTool(player, kind, ax, ay, az);
    });

    Players.PlayerRemoving.Connect((player) => {
      this.lastThrow.delete(player);
      this.cancelFlights(player);
    });
    this.spawnLooseRocks();

    Run.restarted.connect(() => {
      this.reset();
      this.spawnLooseRocks();
    });
  }

  // Lanzamiento de herramienta (LataTiro, Piedra, Bengala).
  private handleUseTool(player: Player, kind: unknown, ax: unknown, ay: unknown, az: unknown) {
    if (!Run.isHard()) {
      return;
    }
    if (!typeIs(kind, 'string') || !typeIs(ax, 'number') || !typeIs(ay, 'number') || !typeIs(az, 'number')) {
      return;
    }
    if (kind !== 'LataTiro' && kind !== 'Piedra' && kind !== 'Bengala') {
      return;
    }
    // La cámara envía un vector de vista. Evitar normalizar un vector nulo o no finito.
    const direction = new Vector3(ax, ay, az);
    if (!(direction.Magnitude > 0.05 && direction.Magnitude < math.huge)) return;
    const now = os.clock();
    const last = this.lastThrow.get(player);
    if (last !== undefined && now - last < THROW_DEBOUNCE) return;
    const root = livingRoot(player);
    const tool = player.Character?.FindFirstChildOfClass('Tool');
    if (!root || player.Parent !== Players || tool?.GetAttribute('Consumable') !== kind) return;
    if (!Consumables.take(player, kind)) return;

    this.lastThrow.set(player, now);
    const origin = root.Position.add(new Vector3(0, 1.5, 0));
    this.launchProjectile(player, kind, origin, direction.Unit);
  }

  private cancelFlights(player?: Player) {
    for (const [model, flight] of this.flights) {
      if (player && flight.owner !== player) continue;
      flight.connection.Disconnect();
      this.flights.delete(model);
      model.Destroy();
    }
  }

  // Trayectoria paso a paso del proyectil
  private launchProjectile(player: Player, kind: string, origin: Vector3, dir: Vector3) {
    const model = ItemsLook.build(kind, new CFrame(origin), 0.75, Workspace);
    const primary = model.PrimaryPart ?? (model.FindFirstChildWhichIsA('BasePart') as BasePart);
    if (!primary) {
      model.Destroy();
      return;
    }

    let pos = origin;
    const initialSpeed = dir.mul(55).add(new Vector3(0, 12, 0));
    let elapsed = 0;

    const rayParams = new RaycastParams();
    rayParams.FilterType = Enum.RaycastFilterType.Exclude;
    const ignoreList: Instance[] = [model];
    if (player.Character) {
      ignoreList.push(player.Character);
    }
    rayParams.FilterDescendantsInstances = ignoreList;

    const connection = RunService.Heartbeat.Connect((dt) => {
      if (!this.flights.has(model)) return;
      if (!model.Parent) {
        connection.Disconnect();
        this.flights.delete(model);
        return;
      }

      // Ecuación balística desde el origen. La curva no cambia al variar los cuadros por segundo.
      elapsed = math.min(3, elapsed + dt);
      const nextPos = origin.add(initialSpeed.mul(elapsed)).add(GRAVITY.mul(0.5 * elapsed * elapsed));
      const hit = Workspace.Raycast(pos, nextPos.sub(pos), rayParams);
      pos = hit ? hit.Position : nextPos;
      if (hit || elapsed >= 3) {
        connection.Disconnect();
        this.flights.delete(model);
        model.PivotTo(new CFrame(pos));
        this.landed(pos, player, kind, model);
      } else {
        model.PivotTo(new CFrame(pos).mul(CFrame.Angles(pos.X * 0.1, pos.Y * 0.1, pos.Z * 0.1)));
      }
    });
    this.flights.set(model, { owner: player, connection });
  }

  // Al impactar contra el suelo o un obstáculo
  private landed(pos: Vector3, player: Player, kind: string, model: Model) {
    if (kind === 'LataTiro' || kind === 'Piedra') {
      Noise.emit(pos, H.NOISE_THROWABLE, 'throw', player, 'throw');
      Lures.add({
        position: pos,
        kind: 'throw',
        until: os.clock() + 8,
        radius: 30,
        owner: player,
        dispose: () => {
          if (model.Parent) model.Destroy();
        },
      });
      Learning.noteDecoy('throw');
      Sfx.at(pos, 'drop.box', { volume: 0.8, maxDistance: 50 });
      Debris.AddItem(model, 4);
    } else if (kind === 'Bengala') {
      const flareId = `flare_${this.nextFlareId++}`;
      Hazards.addFlare(flareId, pos, H.FLARE_RADIUS, H.FLARE_TIME);
      Lures.add({
        position: pos,
        kind: 'flare',
        until: os.clock() + H.FLARE_TIME,
        radius: 60,
        owner: player,
        dispose: () => {
          Hazards.removeFlare(flareId);
          model.Destroy();
        },
      });
      Learning.noteDecoy('flare');
      Noise.emit(pos, H.NOISE_FLARE, 'flare', player, 'flare');

      // Luz roja
      const light = new Instance('PointLight');
      light.Color = Color3.fromRGB(255, 50, 50);
      light.Range = H.FLARE_RADIUS;
      light.Brightness = 2;
      const part = model.PrimaryPart ?? model.FindFirstChildWhichIsA('BasePart');
      if (part) {
        light.Parent = part;
      }

      Sfx.at(pos, 'mine.blast', { volume: 0.6, maxDistance: 60 });
      // Si impacta cerca del hijo: aturdimiento
      Hazards.stunAt(pos, 4, H.FLARE_STUN);
    }
  }

  // Dispersa 12 piedras sueltas en el mapa exterior
  spawnLooseRocks() {
    this.rocksFolder?.Destroy();
    this.rocksFolder = new Instance('Folder');
    this.rocksFolder.Name = 'LooseRocks';
    this.rocksFolder.Parent = Workspace;

    for (let i = 0; i < ROCK_COUNT; i++) {
      const angle = (i / ROCK_COUNT) * math.pi * 2 + math.random() * 0.4;
      const dist = math.random(70, 280);
      const x = math.cos(angle) * dist;
      const z = math.sin(angle) * dist;
      const y = TerrainGen.groundAt(x, z);
      const pos = new Vector3(x, y + 0.2, z);

      const rockModel = ItemsLook.build('Piedra', new CFrame(pos), 0.9, this.rocksFolder);
      const primary = rockModel.PrimaryPart ?? (rockModel.FindFirstChildWhichIsA('BasePart') as BasePart);
      if (!primary) {
        continue;
      }

      const prompt = new Instance('ProximityPrompt');
      prompt.ActionText = HardStory.pickRock;
      prompt.ObjectText = HardStory.rock;
      prompt.KeyboardKeyCode = Enum.KeyCode.E;
      prompt.HoldDuration = 0;
      prompt.MaxActivationDistance = 8;
      prompt.Parent = primary;

      prompt.Triggered.Connect((player) => {
        const root = livingRoot(player);
        if (!root || !rockModel.Parent || rockModel.Parent !== this.rocksFolder) return;
        if (root.Position.sub(pos).Magnitude > prompt.MaxActivationDistance) return;
        const profile = PlayerData.get(player);
        if (!profile) return;
        const throwables = (profile.consumables.LataTiro ?? 0) + (profile.consumables.Piedra ?? 0);
        if (throwables < H.THROWABLES_MAX) {
          rockModel.Destroy();
          Consumables.give(player, 'Piedra', 1);
          Sfx.at(pos, 'drop.box', { volume: 0.6, maxDistance: 20 });
        } else {
          Remotes.Notify.fireClient(player, HardStory.throwablesFull);
        }
      });
    }
  }

  reset() {
    this.cancelFlights();
    this.lastThrow.clear();
    this.rocksFolder?.Destroy();
    this.rocksFolder = undefined;
  }
}

export const Throwing = new ThrowingSystem();
