// Un único modelo por sala. En el dormitorio persisten el decorado y las vistas de la foto.
import { paintDreamer } from 'common/server/Avatar';
import * as Eco from 'game/shared/appearances/Companion';
import { buildBeach } from 'game/shared/appearances/dream/Beach';
import { buildBedroom } from 'game/shared/appearances/dream/Bedroom';
import { buildField } from 'game/shared/appearances/dream/Field';
import { buildGallery } from 'game/shared/appearances/dream/Gallery';
import { buildHall } from 'game/shared/appearances/dream/Hall';
import { buildPark } from 'game/shared/appearances/dream/Park';
import { buildParty } from 'game/shared/appearances/dream/Party';
import { buildPool } from 'game/shared/appearances/dream/Pool';
import { buildSchool } from 'game/shared/appearances/dream/School';
import { buildSleeper } from 'game/shared/appearances/dream/Sleeper';
import { Stage } from 'game/shared/appearances/dream/Stage';
import { buildStation } from 'game/shared/appearances/dream/Station';
import { witness } from 'game/shared/appearances/dream/Witness';
import { DREAM } from 'game/shared/Config';
import { ROOM_IDS, type SceneId } from 'game/shared/dream/Map';
import type { Journey } from './Journey';

export type Rooms = Record<SceneId, Stage>;

const BUILD: Record<SceneId, (room: Stage, beds: number) => void> = {
  Field: buildField,
  Hall: buildHall,
  Pool: buildPool,
  School: buildSchool,
  Park: buildPark,
  Gallery: buildGallery,
  Party: buildParty,
  Station: buildStation,
  Beach: buildBeach,
  Bedroom: buildBedroom,
};

// Camas según el cuarto del vestíbulo. Figuras según las personas que siguen aquí.
export function sleepers(bedroom: Stage, players: Player[]) {
  const lookout = bedroom.lookout;
  assert(lookout);
  bedroom.figures?.Destroy();
  const room = lookout.at(CFrame.identity, 'Dreamers');
  bedroom.figures = room.parent;
  players.forEach((player, i) => {
    paintDreamer(buildSleeper(room, i + 1, players.size()), player.UserId);
  });
}

// No se destruyen ni duplican prompts al ocultar una pista.
export function refresh(rooms: Rooms, run: Journey) {
  for (const [, room] of pairs(rooms)) {
    for (const [key, detail] of pairs(room.details)) {
      const parent = run.visible(key) ? room.parents[key] : undefined;
      if (detail.Parent !== parent) {
        detail.Parent = parent;
      }
    }
    for (const [key, action] of pairs(room.actions)) {
      if (action.prompt) {
        action.prompt.Enabled = run.available(key);
      }
    }
  }
}

export function build(run: Journey, beds: number, rng: Random) {
  const rooms = {} as Rooms;
  const folder = new Instance('Folder');
  folder.Name = 'Dream';
  const scenes: SceneId[] = [...ROOM_IDS, 'Bedroom'];
  scenes.forEach((id, index) => {
    const cf = new CFrame((index % 3) * DREAM.spacing, 0, math.floor(index / 3) * DREAM.spacing);
    const routes = id === 'Bedroom' ? {} : run.map.routes[id];
    const room = new Stage(id, cf, routes, DREAM.variant ?? rng.NextInteger(0, 1), run.stitch);
    BUILD[id](room, beds);
    room.model.ModelStreamingMode =
      id === 'Bedroom' ? Enum.ModelStreamingMode.Persistent : Enum.ModelStreamingMode.Atomic;
    if (room.gates.near) {
      room.model.SetAttribute('WayBack', room.gates.near.Position);
    }
    for (const [port] of pairs(room.routes)) {
      assert(room.gates[port], `${id}.${port}`);
    }
    rooms[id] = room;
    room.model.Parent = folder;
  });
  refresh(rooms, run);
  return { rooms, folder };
}

export function host(field: Stage) {
  const pos = new Vector3(-8, Eco.HIP + Eco.BODY.Y / 2, -2);
  const cf = field.cf.mul(CFrame.lookAt(pos, new Vector3(0, pos.Y, 11)));
  const { model, root, head } = Eco.assemble('Eco', cf, false, 0);
  root.Anchored = true;
  root.CanCollide = false;
  model.Parent = field.model;
  const face = field.at(field.cf.ToObjectSpace(head.CFrame));
  for (const d of [-1, 1]) {
    witness(face, new CFrame(0.22 * d, 0.1, -0.643).mul(CFrame.Angles(0, math.pi, 0)), 0.115, 'Echo');
  }
  assert(field.spawn);
  const spawn = new Instance('SpawnLocation');
  spawn.Name = 'Spawn';
  spawn.CFrame = field.spawn.mul(new CFrame(0, -0.2, 0));
  spawn.Size = new Vector3(7, 0.4, 6);
  spawn.Anchored = true;
  spawn.Transparency = 1;
  spawn.Duration = 0;
  spawn.Parent = field.model;
}
