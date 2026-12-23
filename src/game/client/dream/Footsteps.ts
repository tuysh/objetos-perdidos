import * as Sfx from 'common/shared/Sfx';

// Apoyo de la suela y, salvo tela y goma, textura del suelo. Vidrio solo para el reflejo.
type Floor = 'grass' | 'sand' | 'tile' | 'glass' | 'asphalt' | 'wood' | 'water' | 'fabric' | 'rubber';
const SURFACES: Record<Floor, [number] | [number, string, number, number]> = {
  grass: [0.86, 'step.grass', 0.23, 0.56],
  sand: [0.98, 'dig.empty', 0.18, 1.45],
  tile: [1.16, 'switch', 0.19, 1.47],
  glass: [1.17, 'step.tile', 0.036, 0.81],
  asphalt: [1.08, 'dig.hit', 0.1, 0.83],
  wood: [0.84, 'step.wood', 0.2, 0.76],
  water: [1.18, 'splash', 0.19, 1.49],
  fabric: [0.73],
  rubber: [0.91],
};

function surface(hit: RaycastResult | undefined, base: string): Floor {
  if (hit?.Instance.GetAttribute('ShallowWater') === true) {
    return 'water';
  }
  if (hit?.Material === Enum.Material.Asphalt) {
    return 'asphalt';
  }
  if (hit?.Material === Enum.Material.Sand) {
    return 'sand';
  }
  if (hit?.Instance.FindFirstAncestor('Ground')) {
    return 'grass';
  }
  if (hit?.Material === Enum.Material.Rubber) {
    return 'rubber';
  }
  if (base === 'step.wood') {
    return 'wood';
  }
  if (base === 'step.fabric') {
    return 'fabric';
  }
  if (base === 'step.tile') {
    return 'tile';
  }
  return 'grass';
}

export function at(part: BasePart, surface: Floor, volume: number, minDistance: number, maxDistance: number) {
  const [speed, texture, level, rate] = SURFACES[surface];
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

export function playStep(
  root: BasePart,
  hit: RaycastResult | undefined,
  base: string,
  volume: number,
  isLocal: boolean,
) {
  at(root, surface(hit, base), volume, isLocal ? 10 : 6, 50);
}
