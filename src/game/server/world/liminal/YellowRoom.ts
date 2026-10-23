// La Habitación amarilla (evento del mazo "Habitacion", docs/diseno-loop.md 6.1): un cuarto de
// paredes amarillas y luces fluorescentes (Nivel 0) escondido lejos del mapa. Mientras haya
// alguien adentro, el tiempo de afuera corre más rápido; en el suelo hay botín poco común o raro.
import { Collection } from 'common/server/Collection';
import * as Sfx from 'common/shared/Sfx';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import { Flicker } from './Flicker';
import {
  addPrompt,
  ceilingLight,
  DOOR_COLOR,
  doorFrame,
  EXIT_SIGN_COLOR,
  EXIT_TEXT_COLOR,
  NOTE_COLOR,
  NOTE_TEXT_COLOR,
  PANEL_COLOR,
  PROMPT_TEXT,
  part,
  REFUGE_RETURN,
  surfaceText,
  teleport,
} from './LiminalKit';

export const POCKET_ORIGIN = new CFrame(3000, -200, 3000);
const POCKET_RADIUS = 60;

const YELLOW_WALL = Color3.fromRGB(214, 196, 98);
const CARPET_COLOR = Color3.fromRGB(176, 160, 120);
const CEILING_COLOR = Color3.fromRGB(225, 220, 190);
const PILLAR_OFFSETS: ReadonlyArray<
  [
    number,
    number,
  ]
> = [
  [
    -9,
    -6,
  ],
  [
    8,
    4,
  ],
  [
    0,
    -12,
  ],
];

// Construye la Habitación amarilla dentro de `parent`.
export function buildYellowRoom(parent: Instance) {
  const room = new Instance('Model');
  room.Name = 'PocketRoom';

  part(
    room,
    POCKET_ORIGIN,
    new Vector3(0, -0.5, 0),
    new Vector3(42, 1, 42),
    CARPET_COLOR,
    {
      material: Enum.Material.Fabric,
    },
  );
  part(
    room,
    POCKET_ORIGIN,
    new Vector3(0, 9, 0),
    new Vector3(42, 1, 42),
    CEILING_COLOR,
  );

  for (const z of [
    -20.5,
    20.5,
  ]) {
    part(
      room,
      POCKET_ORIGIN,
      new Vector3(0, 4.5, z),
      new Vector3(42, 9, 1),
      YELLOW_WALL,
      {
        material: Enum.Material.Fabric,
      },
    );
  }
  for (const x of [
    -20.5,
    20.5,
  ]) {
    part(
      room,
      POCKET_ORIGIN,
      new Vector3(x, 4.5, 0),
      new Vector3(1, 9, 42),
      YELLOW_WALL,
      {
        material: Enum.Material.Fabric,
      },
    );
  }
  for (const [px, pz] of PILLAR_OFFSETS) {
    part(
      room,
      POCKET_ORIGIN,
      new Vector3(px, 4.5, pz),
      new Vector3(3, 9, 3),
      YELLOW_WALL,
      {
        material: Enum.Material.Fabric,
      },
    );
  }

  for (const gx of [
    -1,
    0,
    1,
  ]) {
    for (const gz of [
      -1,
      0,
      1,
    ]) {
      const panel = part(
        room,
        POCKET_ORIGIN,
        new Vector3(gx * 12, 8.4, gz * 12),
        new Vector3(5, 0.3, 2),
        PANEL_COLOR,
        {
          material: Enum.Material.Neon,
        },
      );
      Flicker.addLamp(ceilingLight(panel, 20, 1.5), panel);
    }
  }

  // El mismo vals, desde ninguna parte.
  const corner = part(
    room,
    POCKET_ORIGIN,
    new Vector3(14, 6, 14),
    Vector3.one,
    YELLOW_WALL,
    {
      collide: false,
    },
  );
  corner.Transparency = 1;
  Sfx.loop('mus.waltz', corner, {
    volume: 0.5,
    minDistance: 12,
    maxDistance: 90,
  });

  // Nota en la pared.
  const note = part(
    room,
    POCKET_ORIGIN,
    new Vector3(0, 5, 19.9),
    new Vector3(8, 3, 0.2),
    NOTE_COLOR,
    {
      collide: false,
    },
  );
  surfaceText(note, Enum.NormalId.Front, WorldCopy.pocketNote, NOTE_TEXT_COLOR);

  // Puerta de salida hacia el refugio.
  const exitAt = POCKET_ORIGIN.mul(new CFrame(0, 0, -19.6));
  doorFrame(room, exitAt);
  const exitDoor = part(
    room,
    exitAt,
    new Vector3(0, 3.5, 0),
    new Vector3(4, 7, 0.3),
    DOOR_COLOR,
  );
  const exitSign = part(
    room,
    exitAt,
    new Vector3(0, 7.9, 0.2),
    new Vector3(1.6, 0.6, 0.2),
    EXIT_SIGN_COLOR,
  );
  surfaceText(
    exitSign,
    Enum.NormalId.Front,
    WorldCopy.exitSign,
    EXIT_TEXT_COLOR,
  );
  addPrompt(exitDoor, PROMPT_TEXT.leave, 0.4, (player) => {
    return teleport(player, REFUGE_RETURN);
  });

  room.Parent = parent;
}

export function enterYellowRoom(player: Player) {
  teleport(player, POCKET_ORIGIN.mul(new CFrame(0, 3, 14)));
  Remotes.Notify.fireClient(player, WorldCopy.pocketEnter);
  Remotes.Notify.fireClient(player, EventCopy.lines.habitacionEnter);
  Collection.award(player, 'habitacion');
  Collection.giveSkin(player, 'papel_nivel0');
  Collection.rollCollectible(player, 0.2);
  Run.fragment('estuvo_aqui');
}

export function isInsideYellowRoom(position: Vector3): boolean {
  return position.sub(POCKET_ORIGIN.Position).Magnitude < POCKET_RADIUS;
}

// Coloca los objetos del suelo de la Habitación amarilla cuando se activa su carta.
export function spawnYellowRoomLoot(lootFolder: Instance) {
  const [minLoot, maxLoot] = Config.EVENT.Habitacion.loot;
  const count = math.random(minLoot, maxLoot);
  for (let i = 1; i <= count; i++) {
    const position = POCKET_ORIGIN.mul(
      new CFrame(math.random(-16, 16), 0, math.random(-16, 10)),
    ).Position;
    const tier: Config.ItemTier = math.random() < 0.35 ? 'rare' : 'uncommon';
    buildFloorPickup(lootFolder, position, tier);
  }
}

function buildFloorPickup(
  parent: Instance,
  position: Vector3,
  tier: Config.ItemTier,
): Model {
  const item = Config.rollItem(tier);
  const cf = new CFrame(position).mul(CFrame.Angles(0, math.random() * 6, 0));
  const model = ItemsLook.build(item.id, cf, 1.6, parent);

  const hitbox = new Instance('Part');
  hitbox.Anchored = true;
  hitbox.CanCollide = false;
  hitbox.Transparency = 1;
  hitbox.Size = new Vector3(2, 2, 2);
  hitbox.Position = position.add(new Vector3(0, 1, 0));
  hitbox.Parent = model;

  const glow = new Instance('PointLight');
  glow.Color = Color3.fromRGB(255, 240, 180);
  glow.Range = 8;
  glow.Brightness = 1;
  glow.Parent = hitbox;

  addPrompt(hitbox, PROMPT_TEXT.pick, 0.3, (player) => {
    if (!model.Parent) {
      return;
    }
    if (PlayerData.addToBag(player, item)) {
      model.Destroy();
      Remotes.DigResult.fireClient(player, {
        kind: 'common',
        name: item.name,
        value: item.value,
        tier,
      });
    } else {
      Remotes.DigResult.fireClient(player, {
        kind: 'bagfull',
      });
    }
  });
  return model;
}
