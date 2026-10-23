// Lugares que salen en el mapa y en el minimapa (client/MapUi). El servidor marca una Part o un
// Model con MapIcons.add(lugar, clave) y todos lo ven mientras exista (o hasta MapIcons.remove).
// Aquí, cómo se ve cada clave (una insignia redonda con una letra: los símbolos de texto salen
// como [] en consola); su nombre está en story/SystemLines (mapUi.places).
import { CollectionService } from '@rbxts/services';
import { Colors } from 'common/shared/Theme';

export interface MapIconKind {
  letter: string;
  color: Color3;
}

export const TAG = 'MapIcon';
const KEY_ATTRIBUTE = 'MapIcon';

export const KINDS: Record<string, MapIconKind> = {
  Cartero: {
    letter: 'C',
    color: Colors.butter,
  }, // las claves de los NPC son su id (Npcs.figure)
  Oculista: {
    letter: 'O',
    color: Colors.sky,
  },
  nest: {
    letter: 'N',
    color: Colors.blood,
  },
  sewer: {
    letter: 'A',
    color: Colors.mint,
  },
  door: {
    letter: '?',
    color: Colors.peach,
  },
  tv: {
    letter: 'T',
    color: Colors.lavender,
  },
  green: {
    letter: 'V',
    color: Colors.mint,
  },
  pool: {
    letter: '~',
    color: Colors.sky,
  },
};

export function add(place: Instance, key: string) {
  place.SetAttribute(KEY_ATTRIBUTE, key);
  CollectionService.AddTag(place, TAG);
}

export function remove(place: Instance) {
  CollectionService.RemoveTag(place, TAG);
}

// Cliente: cómo se ve un lugar marcado (undefined si su clave no está en KINDS).
export function kindOf(place: Instance): MapIconKind | undefined {
  const key = place.GetAttribute(KEY_ATTRIBUTE);
  return typeIs(key, 'string') ? KINDS[key] : undefined;
}
