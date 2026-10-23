// El Pasillo (evento del mazo "Pasillo", docs/diseno-loop.md 6.1): un pasillo largo que baja
// suavemente, lleno de puertas idénticas con el número 204 y el cuadro "¿ERES TÚ?". Detrás de dos
// puertas hay algo raro; detrás de una, algo que corre y te empuja al inicio; y al fondo, sobre el
// pedestal, la Estampilla para el Cartero (una vez por partida).
import * as Sfx from 'common/shared/Sfx';
import { Digging } from 'game/server/economy/Digging';
import { Run } from 'game/server/run/Run';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import { writePlayer } from 'game/shared/WorldState';
import { Flicker } from './Flicker';
import {
  addPrompt,
  ceilingLight,
  DOOR_COLOR,
  doorFrame,
  EXIT_SIGN_COLOR,
  EXIT_TEXT_COLOR,
  KNOB_COLOR,
  NOTE_COLOR,
  NOTE_TEXT_COLOR,
  PANEL_COLOR,
  PROMPT_TEXT,
  part,
  pickRandom,
  REFUGE_RETURN,
  surfaceText,
  teleport,
} from './LiminalKit';

export const HALLWAY_ORIGIN = new CFrame(-3000, -200, 3000).mul(CFrame.Angles(-0.02, 0, 0));
const HALLWAY_LENGTH = 300;
const HALLWAY_RADIUS = 400;

export const HALLWAY_SPAWN = HALLWAY_ORIGIN.mul(new CFrame(0, 3, -6)).Position;
export const HALLWAY_ITEM_POS = HALLWAY_ORIGIN.mul(new CFrame(0, 1.35, -HALLWAY_LENGTH - 7)).Position;

export interface FakeDoor {
  part: Part;
  kind?: 'loot' | 'run';
}

const BEIGE_WALL = Color3.fromRGB(222, 205, 160);
const CEILING_COLOR = Color3.fromRGB(232, 226, 200);
const RUG_COLOR = Color3.fromRGB(150, 132, 96);
const DARK_FRAME = Color3.fromRGB(120, 95, 65);
const HALL_DOOR_COLOR = Color3.fromRGB(176, 140, 96);
const PLATE_COLOR = Color3.fromRGB(235, 230, 210);
const PLATE_TEXT_COLOR = Color3.fromRGB(40, 30, 20);
const PICTURE_FRAME_COLOR = Color3.fromRGB(90, 60, 40);
const PICTURE_CANVAS_COLOR = Color3.fromRGB(30, 30, 30);
const PICTURE_TEXT_COLOR = Color3.fromRGB(210, 200, 170);
const STAMP_COLOR = Color3.fromRGB(220, 60, 80);

const HALL_START_Z = 4;
const HALL_END_Z = -HALLWAY_LENGTH - 14;
const NICHE_Z = -HALLWAY_LENGTH - 7; // el nicho del fondo, con el pedestal
const DOORS_PER_SIDE = 24;

// Construye el Pasillo dentro de `parent` y devuelve sus puertas falsas.
export function buildHallway(parent: Instance): FakeDoor[] {
  const model = new Instance('Model');
  model.Name = 'Hallway';
  buildShell(model);
  buildEndOfHall(model);
  buildCeilingPanels(model);
  const fakeDoors = buildDoors(model);
  buildPictures(model);
  buildExitDoor(model);
  model.Parent = parent;
  return fakeDoors;
}

// Piso de alfombra, techo, paredes, el nicho del fondo y las dos tapas.
function buildShell(model: Model) {
  const length = HALL_START_Z - HALL_END_Z;
  const middleZ = (HALL_START_Z + HALL_END_Z) / 2;
  part(model, HALLWAY_ORIGIN, new Vector3(0, -0.5, middleZ), new Vector3(10, 1, length), RUG_COLOR, {
    material: Enum.Material.Fabric,
  });
  part(model, HALLWAY_ORIGIN, new Vector3(0, 8.5, middleZ), new Vector3(10, 1, length), CEILING_COLOR);
  for (const side of [-1, 1]) {
    part(model, HALLWAY_ORIGIN, new Vector3(side * 4.5, 4, middleZ), new Vector3(1, 8, length), BEIGE_WALL);
    part(model, HALLWAY_ORIGIN, new Vector3(side * 3, 4, NICHE_Z), new Vector3(2, 8, 14), BEIGE_WALL);
  }
  part(model, HALLWAY_ORIGIN, new Vector3(0, 4, HALL_START_Z + 0.5), new Vector3(10, 8, 1), BEIGE_WALL);
  part(model, HALLWAY_ORIGIN, new Vector3(0, 4, HALL_END_Z - 0.5), new Vector3(10, 8, 1), BEIGE_WALL);
}

// Al fondo: una nota en la pared, el pedestal (donde aparece la Estampilla) con un vals de 1913
// que se oye más cuanto más avanzas, y una lámpara cálida.
function buildEndOfHall(model: Model) {
  const note = part(
    model,
    HALLWAY_ORIGIN,
    new Vector3(0, 5.5, HALL_END_Z + 0.1),
    new Vector3(6, 1.2, 0.1),
    NOTE_COLOR,
    {
      collide: false,
    },
  );
  surfaceText(note, Enum.NormalId.Back, WorldCopy.hallGift, NOTE_TEXT_COLOR);

  const pedestal = part(
    model,
    HALLWAY_ORIGIN,
    new Vector3(0, 0.6, NICHE_Z),
    new Vector3(1.6, 1.2, 1.6),
    Color3.fromRGB(245, 245, 240),
  );
  Sfx.loop('mus.waltz', pedestal, { volume: 0.9, minDistance: 20, maxDistance: 230 });

  const warmColor = Color3.fromRGB(255, 190, 110);
  const lamp = part(model, HALLWAY_ORIGIN, new Vector3(0, 7.8, NICHE_Z), new Vector3(2, 0.2, 2), warmColor, {
    collide: false,
    material: Enum.Material.Neon,
  });
  const light = new Instance('PointLight');
  light.Range = 16;
  light.Brightness = 2;
  light.Color = warmColor;
  light.Parent = lamp;
}

// Paneles fluorescentes cada 20 studs que parpadean.
function buildCeilingPanels(model: Model) {
  for (let k = 1; k <= 15; k++) {
    const panel = part(
      model,
      HALLWAY_ORIGIN,
      new Vector3(0, 7.85, -16 - 20 * (k - 1)),
      new Vector3(3, 0.2, 6),
      PANEL_COLOR,
      {
        collide: false,
        material: Enum.Material.Neon,
      },
    );
    Flicker.addLamp(ceilingLight(panel, 18, 1.6), panel);
  }
}

// Puertas idénticas a ambos lados, con su placa "204": todas falsas menos la última de la
// derecha, que te devuelve al refugio.
function buildDoors(model: Model): FakeDoor[] {
  const fakeDoors: FakeDoor[] = [];
  for (const side of [-1, 1]) {
    const facingHall = side < 0 ? Enum.NormalId.Right : Enum.NormalId.Left;
    for (let i = 1; i <= DOORS_PER_SIDE; i++) {
      const z = -10 - 12 * (i - 1);
      part(model, HALLWAY_ORIGIN, new Vector3(side * 3.9, 3.5, z), new Vector3(0.2, 7, 3.8), DARK_FRAME);
      const door = part(
        model,
        HALLWAY_ORIGIN,
        new Vector3(side * 3.75, 3.2, z),
        new Vector3(0.3, 6.4, 3),
        HALL_DOOR_COLOR,
      );
      part(
        model,
        HALLWAY_ORIGIN,
        new Vector3(side * 3.55, 3.2, z + 1.1),
        new Vector3(0.3, 0.3, 0.3),
        KNOB_COLOR,
        {
          collide: false,
          material: Enum.Material.Metal,
        },
      );
      const plate = part(
        model,
        HALLWAY_ORIGIN,
        new Vector3(side * 3.6, 5.8, z),
        new Vector3(0.1, 0.7, 1.4),
        PLATE_COLOR,
        {
          collide: false,
        },
      );
      surfaceText(plate, facingHall, WorldCopy.hallDoorNumber, PLATE_TEXT_COLOR);

      const isTheRealDoor = i === DOORS_PER_SIDE && side === 1;
      if (isTheRealDoor) {
        addPrompt(door, PROMPT_TEXT.open, 0.4, (player) => {
          teleport(player, REFUGE_RETURN);
          Remotes.Notify.fireClient(player, WorldCopy.hallLastDoor);
        });
      } else {
        const fakeDoor: FakeDoor = { part: door };
        fakeDoors.push(fakeDoor);
        addPrompt(door, PROMPT_TEXT.open, 0.3, (player) => onFakeDoorOpened(player, fakeDoor));
      }
    }
  }
  return fakeDoors;
}

// El mismo cuadro "¿ERES TÚ?" una y otra vez, alternando de pared.
function buildPictures(model: Model) {
  for (let k = 1; k <= 8; k++) {
    const side = k % 2 === 0 ? -1 : 1;
    const z = -30 - 36 * (k - 1);
    part(
      model,
      HALLWAY_ORIGIN,
      new Vector3(side * 3.9, 4.6, z),
      new Vector3(0.15, 4.2, 3.4),
      PICTURE_FRAME_COLOR,
      {
        collide: false,
      },
    );
    const canvas = part(
      model,
      HALLWAY_ORIGIN,
      new Vector3(side * 3.8, 4.6, z),
      new Vector3(0.2, 3.6, 2.8),
      PICTURE_CANVAS_COLOR,
      {
        collide: false,
      },
    );
    const facingHall = side < 0 ? Enum.NormalId.Right : Enum.NormalId.Left;
    surfaceText(canvas, facingHall, WorldCopy.hallAreYou, PICTURE_TEXT_COLOR);
  }
}

// La puerta por la que entraste, con su letrero de salida.
function buildExitDoor(model: Model) {
  const exitAt = HALLWAY_ORIGIN.mul(new CFrame(0, 0, HALL_START_Z - 0.1));
  doorFrame(model, exitAt);
  const door = part(model, exitAt, new Vector3(0, 3.5, 0), new Vector3(4, 7, 0.3), DOOR_COLOR);
  const sign = part(model, exitAt, new Vector3(0, 7.9, -0.2), new Vector3(1.6, 0.6, 0.2), EXIT_SIGN_COLOR);
  surfaceText(sign, Enum.NormalId.Front, WorldCopy.exitSign, EXIT_TEXT_COLOR);
  addPrompt(door, PROMPT_TEXT.leave, 0.4, (player) => teleport(player, REFUGE_RETURN));
}

function onFakeDoorOpened(player: Player, entry: FakeDoor) {
  if (entry.kind === 'loot') {
    entry.kind = undefined;
    Digging.giveItem(player, 'rare');
  } else if (entry.kind === 'run') {
    entry.kind = undefined;
    Remotes.Notify.fireClient(player, EventCopy.lines.pasilloRun);
    Sfx.at(entry.part, 'son.scream', { volume: 1.5, speed: 0.6 });
    teleport(player, new CFrame(HALLWAY_SPAWN));
  } else {
    Remotes.Notify.fireClient(player, pickRandom(WorldCopy.hallFakeDoors));
  }
}

export function enterHallway(player: Player) {
  teleport(player, new CFrame(HALLWAY_SPAWN));
  Remotes.Notify.fireClient(player, WorldCopy.hallEnter);
  Run.fragment('n204');
}

export function isInsideHallway(position: Vector3): boolean {
  return position.sub(HALLWAY_ORIGIN.Position).Magnitude < HALLWAY_RADIUS;
}

export function clearHallwayDoors(fakeDoors: FakeDoor[]) {
  for (const entry of fakeDoors) {
    entry.kind = undefined;
  }
}

// Prepara lo que hay detrás de las puertas del Pasillo y la Estampilla al fondo.
export function prepareHallway(
  fakeDoors: FakeDoor[],
  lootFolder: Instance,
  stampTaken: boolean,
  onStampTaken: () => void,
) {
  const available = [...fakeDoors];
  const assignments: ReadonlyArray<'loot' | 'run'> = ['loot', 'loot', 'run'];
  for (const kind of assignments) {
    if (available.size() === 0) {
      break;
    }
    const index = math.random(0, available.size() - 1);
    const picked = available.remove(index);
    if (picked) {
      picked.kind = kind;
    }
  }

  if (!stampTaken) {
    const stamp = part(
      lootFolder,
      new CFrame(HALLWAY_ITEM_POS),
      Vector3.zero,
      new Vector3(0.9, 0.08, 1.1),
      STAMP_COLOR,
      {
        collide: false,
        material: Enum.Material.Neon,
      },
    );
    stamp.CFrame = stamp.CFrame.mul(CFrame.Angles(math.rad(25), math.random() * 6, 0));
    const light = new Instance('PointLight');
    light.Color = stamp.Color;
    light.Range = 8;
    light.Brightness = 1.5;
    light.Parent = stamp;

    let takenNow = false;
    addPrompt(stamp, PROMPT_TEXT.take, 0, (player) => {
      if (takenNow) {
        return;
      }
      takenNow = true;
      onStampTaken();
      stamp.Destroy();
      writePlayer(player, 'Estampilla', true);
      Remotes.Notify.fireClient(player, EventCopy.lines.pasilloStamp);
    });
  }
}
