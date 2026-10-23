// Ambiente liminal: tinte y objetos vacíos y raros esparcidos por el mapa (./liminal/FieldProps).
// Las puertas rosas del campo llevan de una a otra. Con un evento del mazo, UNA puerta es especial
// (setSpecialDoor): "pocket" = la Habitación amarilla (Nivel 0, botín y tiempo ×1.5) o "hallway" =
// el Pasillo (puertas 204, botín, algo que corre y la Estampilla al final).
import { Lighting, Players, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { DayNight } from 'game/server/cycle/DayNight';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import * as MapIcons from 'game/shared/MapIcons';
import { Remotes } from 'game/shared/Remotes';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import {
  bed,
  carpet,
  chair,
  emptyDoor,
  exitDoor,
  lamp,
  type PropBuilder,
  pinkDoor,
  pool,
  signPost,
  stairs,
  swing,
  television,
  wallFragment,
} from './liminal/FieldProps';
import { Flicker } from './liminal/Flicker';
import {
  buildHallway,
  clearHallwayDoors,
  enterHallway,
  type FakeDoor,
  HALLWAY_ITEM_POS,
  HALLWAY_SPAWN,
  isInsideHallway,
  prepareHallway,
} from './liminal/Hallway';
import {
  addPrompt,
  PROMPT_TEXT,
  pickRandom,
  REFUGE_RETURN,
  rootPosition,
  teleport,
} from './liminal/LiminalKit';
import {
  buildYellowRoom,
  enterYellowRoom,
  isInsideYellowRoom,
  spawnYellowRoomLoot,
} from './liminal/YellowRoom';
import { TerrainGen } from './TerrainGen';

export type SpecialDoorKind = 'pocket' | 'hallway';

interface FieldDoor {
  cf: CFrame;
  part: Part;
}

interface SpecialDoorState {
  kind: SpecialDoorKind;
  door: FieldDoor;
  originalColor: Color3;
  glow: PointLight;
}

const PROP_COUNT = math.round(30 * 2.2);
const REFUGE_CLEARANCE = Config.REFUGE_RADIUS + 12;
const DOOR_COOLDOWN_SECONDS = 1.5;

const RANDOM_PROPS: readonly PropBuilder[] = [
  emptyDoor,
  wallFragment,
  carpet,
  lamp,
  chair,
  exitDoor,
  stairs,
  signPost,
  signPost,
  (model, at) => {
    return Liminal.placePool(model, at);
  },
  television,
  swing,
  bed,
];

function randomFieldCFrame(): CFrame {
  const half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN;
  while (true) {
    const x = math.random(-half, half);
    const z = math.random(-half, half);
    if (
      new Vector3(x, 0, z).sub(Config.REFUGE_CENTER).Magnitude >=
      REFUGE_CLEARANCE
    ) {
      const yaw = math.rad(math.random(0, 359));
      return new CFrame(x, TerrainGen.groundAt(x, z), z).mul(
        CFrame.Angles(0, yaw, 0),
      );
    }
  }
}

class LiminalWorld {
  readonly HALLWAY_SPAWN = HALLWAY_SPAWN;
  readonly HALLWAY_ITEM_POS = HALLWAY_ITEM_POS;

  private folder?: Folder;
  private readonly doors: FieldDoor[] = [];
  private readonly poolCFrames: CFrame[] = [];
  private readonly pickupFolders: Folder[] = [];
  private readonly doorCooldown = new Set<Player>();
  private fakeDoors: FakeDoor[] = [];
  private special?: SpecialDoorState;
  private stampTaken = false;

  start() {
    const folder = new Instance('Folder');
    folder.Name = 'Liminal';
    folder.Parent = Workspace;
    this.folder = folder;

    // La Atmosphere la crea y anima DayNight (dos Atmosphere en Lighting se pisan).
    const tint = new Instance('ColorCorrectionEffect');
    tint.Name = 'LiminalTint';
    tint.TintColor = Color3.fromRGB(255, 248, 215);
    tint.Parent = Lighting;

    for (let i = 1; i <= PROP_COUNT; i++) {
      const model = new Instance('Model');
      model.Name = `Prop${i}`;
      pickRandom(RANDOM_PROPS)(model, randomFieldCFrame());
      model.Parent = folder;
    }

    // Puertas rosas, teles, piscinas, escaleras y letreros garantizados.
    this.placeMany((model, at) => {
      return this.placeDoor(model, at);
    }, 13);
    this.placeMany(stairs, 4);
    this.placeMany((model, at) => {
      return this.placePool(model, at);
    }, 2);
    this.placeMany(television, 4);
    this.placeMany(swing, 2);
    this.placeMany(bed, 2);
    this.placeMany(signPost, 9);

    buildYellowRoom(folder);
    this.fakeDoors = buildHallway(folder);

    Players.PlayerRemoving.Connect((player) => {
      this.doorCooldown.delete(player);
    });

    // Habitación amarilla: mientras haya alguien adentro, el tiempo de afuera corre más rápido.
    task.spawn(() => {
      while (true) {
        task.wait(1);
        let anyoneInside = false;
        if (this.special?.kind === 'pocket') {
          for (const player of Players.GetPlayers()) {
            const position = rootPosition(player);
            if (position && isInsideYellowRoom(position)) {
              anyoneInside = true;
              break;
            }
          }
        }
        DayNight.setTimeScale(
          'pocket',
          anyoneInside ? Config.EVENT.Habitacion.timeScale : undefined,
        );
      }
    });

    Run.restarted.connect(() => {
      this.stampTaken = false;
      this.setSpecialDoor(undefined);
    });

    // La Habitación amarilla y el Pasillo no son escondite: al anochecer las luces se apagan y te devuelven al refugio.
    DayNight.nightStarted.connect(() => {
      for (const player of Players.GetPlayers()) {
        const position = rootPosition(player);
        if (
          position &&
          (isInsideYellowRoom(position) || isInsideHallway(position))
        ) {
          teleport(player, REFUGE_RETURN);
          Remotes.Notify.fireClient(player, WorldCopy.pocketLightsOut);
        }
      }
    });

    Flicker.start();
  }

  enterPocket(player: Player) {
    enterYellowRoom(player);
  }

  enterHallway(player: Player) {
    enterHallway(player);
  }

  // Marca (o desmarca con undefined) la puerta especial del día y prepara lo que hay detrás.
  setSpecialDoor(kind?: SpecialDoorKind) {
    if (this.special) {
      MapIcons.remove(this.special.door.part);
      this.special.door.part.Color = this.special.originalColor;
      this.special.glow.Destroy();
      this.special = undefined;
    }
    for (const lootFolder of this.pickupFolders) {
      lootFolder.Destroy();
    }
    this.pickupFolders.clear();
    clearHallwayDoors(this.fakeDoors);
    DayNight.setTimeScale('pocket', undefined);

    if (!kind || this.doors.size() === 0 || !this.folder) {
      return;
    }

    const door = pickRandom(this.doors);
    const glow = new Instance('PointLight');
    glow.Color =
      kind === 'pocket'
        ? Color3.fromRGB(255, 236, 140)
        : Color3.fromRGB(255, 200, 150);
    glow.Range = 14;
    glow.Brightness = 1.6;
    glow.Parent = door.part;

    this.special = {
      kind,
      door,
      originalColor: door.part.Color,
      glow,
    };
    MapIcons.add(door.part, 'door');
    door.part.Color =
      kind === 'pocket'
        ? Color3.fromRGB(240, 220, 120)
        : Color3.fromRGB(210, 170, 120);

    const lootFolder = new Instance('Folder');
    lootFolder.Name = 'BotinLiminal';
    lootFolder.Parent = this.folder;
    this.pickupFolders.push(lootFolder);

    if (kind === 'pocket') {
      spawnYellowRoomLoot(lootFolder);
    } else {
      prepareHallway(this.fakeDoors, lootFolder, this.stampTaken, () => {
        this.stampTaken = true;
      });
    }
  }

  doorFrames(): CFrame[] {
    return this.doors.map((door) => {
      return door.cf;
    });
  }

  pools(): CFrame[] {
    return [
      ...this.poolCFrames,
    ];
  }

  placePool(model: Model, at: CFrame) {
    this.poolCFrames.push(at);
    pool(model, at);
  }

  private placeMany(builder: PropBuilder, count: number) {
    if (!this.folder) {
      return;
    }
    for (let i = 1; i <= count; i++) {
      const model = new Instance('Model');
      model.Name = 'Dream';
      builder(model, randomFieldCFrame());
      model.Parent = this.folder;
    }
  }

  private placeDoor(model: Model, at: CFrame) {
    const doorLeaf = pinkDoor(model, at);
    const entry: FieldDoor = {
      cf: at,
      part: doorLeaf,
    };
    this.doors.push(entry);

    addPrompt(doorLeaf, PROMPT_TEXT.open, 0.4, (player) => {
      if (this.doorCooldown.has(player)) {
        return;
      }
      this.doorCooldown.add(player);
      Sfx.at(doorLeaf, 'door.open', {
        volume: 0.9,
        maxDistance: 50,
      });
      task.delay(DOOR_COOLDOWN_SECONDS, () => {
        this.doorCooldown.delete(player);
      });

      if (
        this.special &&
        this.special.door === entry &&
        DayNight.getPhase() === 'Day'
      ) {
        if (this.special.kind === 'pocket') {
          this.enterPocket(player);
        } else {
          this.enterHallway(player);
        }
        return;
      }

      let destination = entry;
      while (this.doors.size() > 1 && destination === entry) {
        destination = pickRandom(this.doors);
      }
      teleport(
        player,
        destination.cf
          .mul(new CFrame(0, 3, 5))
          .mul(CFrame.Angles(0, math.pi, 0)),
      );
      Remotes.Notify.fireClient(player, pickRandom(WorldCopy.doorEntry));
    });
  }
}

export const Liminal = new LiminalWorld();
