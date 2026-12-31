// El soporte físico puede estar oculto por una malla o una textura.
import * as Foley from 'common/client/Foley';
import type { FoleyName } from 'common/shared/PaisajeAtlas';
import * as Sfx from 'common/shared/Sfx';

const MATERIALS: Record<string, Floor> = {
  Wood: 'wood',
  WoodPlanks: 'wood',
  Cardboard: 'wood',
  Fabric: 'fabric',
  Carpet: 'fabric',
  Leather: 'fabric',
  Metal: 'metal',
  DiamondPlate: 'metal',
  CorrodedMetal: 'metal',
  Marble: 'tile',
  Granite: 'tile',
  Slate: 'tile',
  Concrete: 'tile',
  Glass: 'tile',
  CeramicTiles: 'tile',
  Ice: 'tile',
  SmoothPlastic: 'tile',
  Plastic: 'tile',
  Neon: 'tile',
  Asphalt: 'asphalt',
  Pebble: 'gravel',
  Cobblestone: 'gravel',
  Ground: 'gravel',
  Sand: 'sand',
  Rubber: 'rubber',
  Water: 'water',
};

export type Floor =
  | 'grass'
  | 'gravel'
  | 'metal'
  | 'sand'
  | 'tile'
  | 'glass'
  | 'asphalt'
  | 'wood'
  | 'water'
  | 'fabric'
  | 'rubber';

export function surface(hit?: RaycastResult): Floor {
  if (!hit) return 'grass';
  const part = hit.Instance;
  if (part.GetAttribute('ShallowWater') === true || part.Name === 'AguaOscura') return 'water';
  if (part.FindFirstAncestor('Ground')) return 'grass';
  return MATERIALS[hit.Material.Name] ?? 'grass';
}

// Los niveles y el alcance de las pisadas son de mezcla (no está en el anexo).
// Se conservan la suela y la textura del capítulo hasta confirmar la descarga.
type Layer = [number] | [number, string, number, number];
const SURFACES: Record<Floor, [FoleyName | undefined, number, Layer]> = {
  grass: ['foley.grass', 0.85, [0.86, 'step.grass', 0.23, 0.56]],
  gravel: ['foley.gravel', 0.78, [0.97, 'dig.empty', 0.22, 1.24]],
  metal: ['foley.metal', 0.9, [1.06, 'step.tile', 0.24, 0.88]],
  sand: [undefined, 1, [0.98, 'dig.empty', 0.18, 1.45]],
  tile: ['foley.tile', 1, [1.16, 'switch', 0.19, 1.47]],
  glass: [undefined, 1, [1.17, 'step.tile', 0.036, 0.81]],
  asphalt: ['foley.asphalt', 1, [1.08, 'dig.hit', 0.1, 0.83]],
  wood: ['foley.wood', 0.86, [0.84, 'step.wood', 0.2, 0.76]],
  water: ['foley.water', 0.95, [1.18, 'splash', 0.19, 1.49]],
  fabric: ['foley.fabric', 0.72, [0.73]],
  rubber: [undefined, 1, [0.91]],
};

export function at(part: BasePart, floor: Floor, volume: number, minDistance: number, maxDistance: number) {
  const [recording, gain, layers] = SURFACES[floor];
  if (recording && Foley.ready()) {
    Sfx.at(part, recording, { volume: volume * gain, vary: 0.065, minDistance, maxDistance });
    return;
  }
  const [speed, texture, level, rate] = layers;
  Sfx.at(part, 'step.fabric', {
    volume: volume * (texture ? 0.61 : 0.48),
    speed,
    vary: 0.1,
    minDistance,
    maxDistance,
  });
  if (texture && level !== undefined) {
    Sfx.at(part, texture, { volume: volume * level, speed: rate, vary: 0.11, minDistance, maxDistance });
  }
}
