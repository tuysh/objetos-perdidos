// El Nido del hijo: el cráter de pasto negro (siempre está) que se ABRE con el evento "Nido"
// (docs/diseno-loop.md 6.1). Abierto: la respiración sube cada EVENT.Nido.breathEvery s; si
// sigues dentro a los EVENT.Nido.wakeAfter s, el hijo despierta aunque sea de día. Hay ropa y
// huesos de ciclos anteriores (se venden ×2) y, si el encargo de la Oculista está activo, su ojo.
import { Debris, Players, RunService, Workspace } from '@rbxts/services';
import { Digging } from 'game/server/economy/Digging';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import * as MapIcons from 'game/shared/MapIcons';
import { Remotes } from 'game/shared/Remotes';
import { NpcDialogues } from 'game/shared/story/NpcDialogues';
import { writeCharacter } from 'game/shared/WorldState';
import {
  childModel,
  flatDist,
  getRoot,
  ground,
  part,
  sound,
  stepChild,
} from './NpcKit';
import { Oculista } from './Oculista';

const RADIUS = 25;
const LEAVE_DISTANCE = 60;
const CHASE_SECONDS = 10;
const CHASE_SPEED = 20;
const HIT_DISTANCE = 4;

class SonNest {
  private center?: Vector3;
  private breathSound?: Sound;
  private opened = false;
  private lootFolder?: Folder;
  private readonly secondsInside = new Map<Player, number>();
  private readonly chasing = new Set<Player>();
  private readonly lastHitAt = new Map<Player, number>();
  private readonly seenFragment = new Set<Player>();

  start() {
    task.spawn(() => {
      return this.build();
    });
    Players.PlayerRemoving.Connect((player) => {
      this.secondsInside.delete(player);
      this.chasing.delete(player);
      this.lastHitAt.delete(player);
      this.seenFragment.delete(player);
    });
    Run.restarted.connect(() => {
      this.close();
      this.seenFragment.clear();
    });
    RunService.Heartbeat.Connect((dt) => {
      return this.tick(math.min(dt, 0.1));
    });
  }

  open() {
    if (this.opened || !this.center) {
      return;
    }
    this.opened = true;
    this.secondsInside.clear();
    this.spawnLoot(this.center);
    Remotes.Notify.fireAll(NpcDialogues.notifies.nestOpen);
  }

  close() {
    this.opened = false;
    this.secondsInside.clear();
    this.lootFolder?.Destroy();
    this.lootFolder = undefined;
  }

  isOpen(): boolean {
    return this.opened;
  }

  private build() {
    const y = ground(Config.NEST_POS.X, Config.NEST_POS.Z);
    const center = new Vector3(Config.NEST_POS.X, y, Config.NEST_POS.Z);
    this.center = center;

    // Pasto negro alrededor del cráter.
    TerrainGen.paint(center, RADIUS + 6, Color3.fromRGB(26, 22, 26), 0.95);

    const nest = new Instance('Model');
    nest.Name = 'Nido';
    nest.Parent = Workspace;
    MapIcons.add(nest, 'nest');

    const rootColor = Color3.fromRGB(14, 11, 10);
    for (let i = 1; i <= 36; i++) {
      const angle = (i / 36) * math.pi * 2 + math.random() * 0.2;
      const radius = 10 + math.random() * 8;
      const x = center.X + math.cos(angle) * radius;
      const z = center.Z + math.sin(angle) * radius;
      const length = 5 + math.random() * 7;
      const rootPiece = part(
        nest,
        'Raiz',
        new Vector3(length, 0.6 + math.random(), 0.6 + math.random()),
        new CFrame(x, ground(x, z) + 0.8, z).mul(
          CFrame.Angles(
            0,
            -angle + math.rad(90 + math.random(-30, 30)),
            math.rad(math.random(-40, 40)),
          ),
        ),
        rootColor,
        Enum.Material.Wood,
        Enum.PartType.Cylinder,
      );
      rootPiece.CanCollide = true;
    }

    const boneColor = Color3.fromRGB(215, 205, 185);
    for (let i = 1; i <= 22; i++) {
      const angle = math.random() * math.pi * 2;
      const radius = math.random() * 16;
      const x = center.X + math.cos(angle) * radius;
      const z = center.Z + math.sin(angle) * radius;
      part(
        nest,
        'Hueso',
        new Vector3(1.5 + math.random() * 1.5, 0.35, 0.35),
        new CFrame(x, ground(x, z) + 0.2, z).mul(
          CFrame.Angles(0, math.random() * 6, math.rad(math.random(-20, 20))),
        ),
        boneColor,
        Enum.Material.SmoothPlastic,
        Enum.PartType.Cylinder,
      );
    }

    const anchor = part(
      nest,
      'Respira',
      Vector3.one,
      new CFrame(center.add(new Vector3(0, 1, 0))),
      new Color3(0, 0, 0),
    );
    anchor.Transparency = 1;
    const breath = sound(anchor, 'son.breath', 0, true, 0.8, 70);
    breath.Play();
    this.breathSound = breath;
  }

  private spawnLoot(center: Vector3) {
    const loot = new Instance('Folder');
    loot.Name = 'NidoAbierto';
    loot.Parent = Workspace;
    this.lootFolder = loot;

    const totalLoot = Config.EVENT.Nido.loot;
    for (let i = 1; i <= totalLoot; i++) {
      const angle = (i / totalLoot) * math.pi * 2;
      const radius = 6 + math.random() * 10;
      const x = center.X + math.cos(angle) * radius;
      const z = center.Z + math.sin(angle) * radius;
      const itemModel = Digging.makeLoose(
        new Vector3(x, 0, z),
        'uncommon',
        'Huesos',
      );
      itemModel.Parent = loot;
    }

    if (Oculista.questActive()) {
      const eye = part(
        loot,
        'OjoCaido',
        new Vector3(0.9, 0.9, 0.9),
        new CFrame(center.add(new Vector3(0, 0.5, 0))),
        Color3.fromRGB(240, 235, 230),
        Enum.Material.SmoothPlastic,
        Enum.PartType.Ball,
      );
      part(
        loot,
        'Iris',
        new Vector3(0.05, 0.45, 0.45),
        eye.CFrame.mul(new CFrame(0, 0.1, -0.44)).mul(
          CFrame.Angles(0, math.rad(90), math.rad(-80)),
        ),
        Color3.fromRGB(150, 20, 30),
        Enum.Material.Neon,
        Enum.PartType.Cylinder,
      );
      const glow = new Instance('PointLight');
      glow.Color = Color3.fromRGB(255, 200, 200);
      glow.Range = 7;
      glow.Brightness = 0.8;
      glow.Parent = eye;

      const prompt = new Instance('ProximityPrompt');
      prompt.ActionText = NpcDialogues.oculista.takeEyePrompt;
      prompt.ObjectText = Config.QUEST_ITEMS.Oculista.name;
      prompt.HoldDuration = 1.5;
      prompt.RequiresLineOfSight = false;
      prompt.MaxActivationDistance = 8;
      prompt.Parent = eye;
      prompt.Triggered.Connect((player) => {
        Oculista.takeEye(player);
      });
    }

    // Se ve la "boca": un hueco oscuro al centro, con huesos más chicos.
    ItemsLook.build(
      'Huesos',
      new CFrame(center.add(new Vector3(2, 0.1, -3))),
      2,
      loot,
    );
  }

  private chase(player: Player) {
    this.chasing.add(player);
    const initialRoot = getRoot(player);
    const center = this.center;
    if (!initialRoot || !center) {
      this.chasing.delete(player);
      return;
    }

    const screamParent = this.breathSound?.Parent ?? Workspace;
    const scream = sound(screamParent, 'son.scream', 1, false, 0.7, 120);
    scream.Play();
    Debris.AddItem(scream, 6);
    Remotes.Notify.fireClient(player, NpcDialogues.notifies.nestAwake);

    const behind = initialRoot.Position.sub(
      initialRoot.CFrame.LookVector.mul(8),
    );
    const child = childModel(
      new Vector3(behind.X, ground(behind.X, behind.Z), behind.Z),
    );
    const riseOrigin = child.GetPivot();
    for (let i = 1; i <= 10; i++) {
      child.PivotTo(riseOrigin.mul(new CFrame(0, (i - 10) * 0.7, 0)));
      task.wait(0.05);
    }
    if (child.PrimaryPart) {
      sound(child.PrimaryPart, 'son.growl', 0.8, true, undefined, 150).Play();
    }

    const startedAt = os.clock();
    while (os.clock() - startedAt < CHASE_SECONDS && player.Parent) {
      const root = getRoot(player);
      const character = player.Character;
      const humanoid = character?.FindFirstChildOfClass('Humanoid');
      if (
        !root ||
        !character ||
        !humanoid ||
        flatDist(root.Position, center) > LEAVE_DISTANCE
      ) {
        break;
      }
      stepChild(child, root.Position, CHASE_SPEED, 0.1);
      const now = os.clock();
      const prevHit = this.lastHitAt.get(player);
      if (
        flatDist(child.GetPivot().Position, root.Position) <= HIT_DISTANCE &&
        (prevHit === undefined || now - prevHit >= Config.SON_HIT_COOLDOWN)
      ) {
        this.lastHitAt.set(player, now);
        writeCharacter(character, 'LastHit', 'Criatura');
        humanoid.TakeDamage(Config.SON_DAMAGE);
      }
      task.wait(0.1);
    }

    const sinkOrigin = child.GetPivot();
    for (let i = 1; i <= 10; i++) {
      child.PivotTo(sinkOrigin.mul(new CFrame(0, -i * 0.8, 0)));
      task.wait(0.05);
    }
    child.Destroy();
    this.secondsInside.set(player, 0);
    this.chasing.delete(player);
  }

  private tick(dt: number) {
    if (!this.breathSound || !this.center) {
      return;
    }
    const cfg = Config.EVENT.Nido;
    let longestInside = 0;
    let closestDistance = math.huge;

    for (const player of Players.GetPlayers()) {
      const root = getRoot(player);
      const dist = root ? flatDist(root.Position, this.center) : math.huge;
      closestDistance = math.min(closestDistance, dist);

      if (this.opened && dist <= RADIUS) {
        if (!this.seenFragment.has(player)) {
          this.seenFragment.add(player);
          Run.fragment('el_nido');
        }
        const before = this.secondsInside.get(player) ?? 0;
        const current = before + dt;
        this.secondsInside.set(player, current);

        if (
          math.floor(current / cfg.breathEvery) >
          math.floor(before / cfg.breathEvery)
        ) {
          Remotes.Notify.fireClient(player, NpcDialogues.notifies.nestBreath);
        }
        if (current >= cfg.wakeAfter && !this.chasing.has(player)) {
          task.spawn(() => {
            return this.chase(player);
          });
        }
      } else if (!this.chasing.has(player)) {
        this.secondsInside.set(player, 0);
      }
      longestInside = math.max(
        longestInside,
        this.secondsInside.get(player) ?? 0,
      );
    }

    if (!this.opened) {
      this.breathSound.Volume = 0;
      return;
    }

    // La respiración sube a saltos, cada breathEvery segundos de quien esté dentro más tiempo.
    const step = math.floor(longestInside / cfg.breathEvery);
    this.breathSound.PlaybackSpeed = 0.3 + step * 0.06;
    const baseVolume = closestDistance <= RADIUS ? 0.8 + step * 0.15 : 0.4;
    this.breathSound.Volume =
      baseVolume * (0.6 + 0.4 * math.sin(os.clock() * (1.5 + step * 0.4)));
  }
}

export const Nest = new SonNest();
