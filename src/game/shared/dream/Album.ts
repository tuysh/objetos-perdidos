import type { Pair, RoomId } from './Map';

// El hilo, el mapa completo y el destino de los pasos cerrados se quedan en el servidor.
export type Marks = Partial<Record<string, true>>;
export interface AlbumData {
  positions: Partial<Record<RoomId, [number, number]>>;
  links: Pair[];
  count: number;
  flags: Marks;
  found: Marks;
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

export function hasPending(data: Pick<AlbumData, 'found' | 'delivered'>) {
  for (const [id] of pairs(data.found)) {
    if (!data.delivered[id]) {
      return true;
    }
  }
  return false;
}
