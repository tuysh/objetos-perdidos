import type { Pair, RoomId, SceneId } from './Map';

// El hilo, el mapa completo y el destino de los pasos cerrados se quedan en el servidor.
export type Company = Partial<Record<SceneId, string[]>>;
export type Marks = Partial<Record<string, true>>;
export interface AlbumData {
  positions: Partial<Record<RoomId, [number, number]>>;
  links: Pair[];
  count: number;
  flags: Marks;
  found: Marks;
  credits: Partial<Record<string, string>>; // Primer hallazgo, solo en esta partida.
  delivered: Partial<Record<string, number>>; // Índice de la nota de Sol, según el orden de recogida.
}

// La pista y su hallazgo comparten contrato en la escena, el servidor y la página de pistas.
export const DISCOVERY = {
  Hall: ['Lift', 'HallCorner'],
  Pool: ['Board', 'PoolCorner'],
  School: ['Skip', 'Diario'],
  Park: ['Swing', 'Reloj'],
  Gallery: ['Reflection', 'Anillo'],
  Party: ['Chair', 'Caja'],
  Station: ['Shadow', 'Medalla'],
  Beach: ['Beacon', 'Brujula'],
} as const;

type Discoveries = typeof DISCOVERY;
export type PlacedItem = Exclude<Discoveries[keyof Discoveries][1], 'HallCorner' | 'PoolCorner'> | 'Llave';

export function hasPhoto(flags: Marks) {
  return flags.HallCorner === true && flags.PoolCorner === true;
}

type Bag = Pick<AlbumData, 'found' | 'delivered'>;

export function pendingCount(data: Bag) {
  let n = 0;
  for (const [id] of pairs(data.found)) {
    if (!data.delivered[id]) {
      n++;
    }
  }
  return n;
}

export function hasPending(data: Bag) {
  return pendingCount(data) > 0;
}

export type SideRoom = keyof Discoveries;
export type Sign = 'Feather' | 'Petal';
export const negatives: Record<Sign, SideRoom[]> = {
  Feather: ['Hall', 'School', 'Gallery', 'Station'],
  Petal: ['Pool', 'Park', 'Party', 'Beach'],
};
export const signs: Sign[] = ['Feather', 'Petal'];

export function remaining(flags: Marks, sign: Sign) {
  return negatives[sign].filter((id) => !flags[`Print${id}`]);
}

export function series(id: string) {
  for (const sign of signs) {
    for (const name of negatives[sign]) {
      if (id === `Print${name}`) {
        return sign;
      }
    }
  }
  return undefined;
}

export function hasNegative(flags: Marks) {
  for (const sign of signs) {
    for (const id of negatives[sign]) {
      if (flags[`Print${id}`]) {
        return true;
      }
    }
  }
  return false;
}

export function developed(flags: Marks) {
  return remaining(flags, 'Feather').isEmpty() && remaining(flags, 'Petal').isEmpty();
}

export function complete(flags: Marks) {
  return missingSignal(flags) === undefined;
}

export function missingSignal(flags: Marks) {
  if (!flags.Feather && !flags.Petal) {
    return 'MissingBoth';
  }
  if (!flags.Feather) {
    return 'MissingFeather';
  }
  if (!flags.Petal) {
    return 'MissingPetal';
  }
  return undefined;
}
