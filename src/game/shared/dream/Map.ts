// El plano se fija al entrar el grupo. Solo los enlaces atravesados llegan al álbum.
export const ROOM_IDS = [
  'Field',
  'Hall',
  'Pool',
  'School',
  'Park',
  'Gallery',
  'Party',
  'Station',
  'Beach',
] as const;
export type RoomId = (typeof ROOM_IDS)[number];
export type SceneId = RoomId | 'Bedroom';
export type Port = 'line' | 'stairs' | 'near' | 'far' | 'cross';
export type Pair = [RoomId, RoomId];

export interface Exit {
  id: number;
  room: RoomId;
  port: Port;
}

export type Routes = Partial<Record<Port, Exit>>;
export interface DreamMap {
  seed: number;
  rows: Pair[];
  routes: Record<RoomId, Routes>;
  links: Pair[];
  stitches: number[];
}

const PAIRS: Pair[] = [
  ['School', 'Park'],
  ['Gallery', 'Party'],
  ['Station', 'Beach'],
];
const ORDERS = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
const COMBINATIONS = 32; // Orientación de cuatro filas y una de dos diagonales.
export const MAP_COUNT = ORDERS.size() * COMBINATIONS;

export function generateMap(seed: number): DreamMap {
  assert(seed % 1 === 0 && seed >= 0 && seed < MAP_COUNT, 'Mapa fuera de rango');
  const rows: Pair[] = [['Hall', 'Pool']];
  for (const index of ORDERS[math.floor(seed / COMBINATIONS)]) {
    const [a, b] = PAIRS[index];
    rows.push([a, b]);
  }
  rows.forEach(([a, b], i) => {
    if (bit32.btest(seed, 2 ** i)) {
      rows[i] = [b, a];
    }
  });

  const routes: Record<RoomId, Routes> = {
    Field: {},
    Hall: {},
    Pool: {},
    School: {},
    Park: {},
    Gallery: {},
    Party: {},
    Station: {},
    Beach: {},
  };
  const links: Pair[] = [];
  function join(a: RoomId, start: Port, b: RoomId, finish: Port) {
    const id = links.push([a, b]);
    routes[a][start] = { id, room: b, port: finish };
    routes[b][finish] = { id, room: a, port: start };
    return id;
  }
  join('Field', 'line', rows[0][0], 'near');
  join('Field', 'stairs', rows[0][1], 'near');
  for (let row = 0; row < rows.size() - 1; row++) {
    for (const side of [0, 1]) {
      join(rows[row][side], 'far', rows[row + 1][side], 'near');
    }
  }
  const shortcut = bit32.btest(seed, 16) ? 2 : 1;
  const stitches = [0, shortcut, 3].map((i) => join(rows[i][0], 'cross', rows[i][1], 'cross'));
  return { seed, rows, routes, links, stitches };
}
