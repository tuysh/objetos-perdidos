// Maneja herramientas arrojadizas del modo difícil (tools/):
// LataTiro, Piedra y Bengala. Proyectil físico y distracción acústica o lumínica.
// También dispersa piedras sueltas en el exterior para recogerlas.
import { Debris, Players, RunService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Consumables } from 'game/server/economy/Consumables';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { Hazards } from '../hunt/Hazards';
import { Learning } from '../heat/Learning';
import { Noise } from '../Noise';
import { Lures } from './Lures';

const H = Config.HardMode;
const ROCK_COUNT = 12;
const GRAVITY = new Vector3(0, -32, 0);
const THROW_DEBOUNCE = 0.4;

class ThrowingSystem {
  private rocksFolder?: Folder;
  private nextFlareId = 1;
  private readonly lastThrow = new Map<Player, number>();

  start() {
    Remotes.UseTool.onServer((player, kind, ax, ay, az) => {
      this.handleUseTool(player, kind, ax, ay, az);
    });

    Players.PlayerRemoving.Connect((player) => this.lastThrow.delete(player));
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
    if (ax !== ax || ay !== ay || az !== az) {
      return; // NaN guard
    }
    const now = os.clock();
    const last = this.lastThrow.get(player) ?? 0;
    if (now - last < THROW_DEBOUNCE) {
      return;
    }
    this.lastThrow.set(player, now);
    this.throwFrom(player, kind, new Vector3(ax, ay, az));
  }

  // Lanza una herramienta desde el jugador en la dirección dada (o frontal si no se especifica)
  throwFrom(player: Player, kind: string, dir?: Vector3) {
    if (!Run.isHard()) {
      return;
    }
    const character = player.Character;
    const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
    if (!character || !root) {
      return;
    }

    if (!Consumables.take(player, kind)) {
      return;
    }

    const lookDir = dir && dir.Magnitude > 0.05 ? dir.Unit : root.CFrame.LookVector;
    const origin = root.Position.add(new Vector3(0, 1.5, 0));
    this.launchProjectile(player, kind, origin, lookDir);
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
    let vel = dir.mul(55).add(new Vector3(0, 12, 0));
    const startTime = os.clock();

    const rayParams = new RaycastParams();
    rayParams.FilterType = Enum.RaycastFilterType.Exclude;
    const ignoreList: Instance[] = [model];
    if (player.Character) {
      ignoreList.push(player.Character);
    }
    rayParams.FilterDescendantsInstances = ignoreList;

    let conn: RBXScriptConnection | undefined;
    conn = RunService.Heartbeat.Connect((dt) => {
      if (!model.Parent || os.clock() - startTime > 3) {
        conn?.Disconnect();
        this.landed(pos, player, kind, model);
        return;
      }

      vel = vel.add(GRAVITY.mul(dt));
      const step = vel.mul(dt);
      const nextPos = pos.add(step);

      const hit = Workspace.Raycast(pos, step, rayParams);
      if (hit) {
        conn?.Disconnect();
        pos = hit.Position;
        model.PivotTo(new CFrame(pos));
        this.landed(pos, player, kind, model);
      } else {
        pos = nextPos;
        model.PivotTo(new CFrame(pos).mul(CFrame.Angles(pos.X * 0.1, pos.Y * 0.1, pos.Z * 0.1)));
      }
    });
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
      Debris.AddItem(model, H.FLARE_TIME);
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
      prompt.ActionText = 'Recoger piedra';
      prompt.ObjectText = 'Piedra';
      prompt.KeyboardKeyCode = Enum.KeyCode.E;
      prompt.HoldDuration = 0;
      prompt.MaxActivationDistance = 8;
      prompt.Parent = primary;

      prompt.Triggered.Connect((player) => {
        const profile = PlayerData.get(player);
        const throwables = (profile?.consumables.LataTiro ?? 0) + (profile?.consumables.Piedra ?? 0);
        if (throwables < H.THROWABLES_MAX) {
          Consumables.give(player, 'Piedra', 1);
          Sfx.at(pos, 'drop.box', { volume: 0.6, maxDistance: 20 });
          rockModel.Destroy();
        } else {
          Remotes.Notify.fireClient(player, 'Llevas el máximo de lanzables.');
        }
      });
    }
  }

  reset() {
    this.lastThrow.clear();
    this.rocksFolder?.Destroy();
    this.rocksFolder = undefined;
  }
}

export const Throwing = new ThrowingSystem();
