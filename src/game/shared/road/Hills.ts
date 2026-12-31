import { ROAD } from 'game/shared/Config';
import { relief } from './Pasture';
import { foot, point } from './Route';

// Metros en El_otro_lado.blend. Los asideros y el borde del talud siguen
// en el sistema de coordenadas del primer mapa.
export const metre = 1 / 0.28;
export const lip = point(foot.X, 2524.21, ROAD.height);
export const fence = 2.62;
export const opening = [82.63, 84.82];
export const lookout = [321.38, 151.11];

export function rows(text: string) {
  return text.split('\n').map((line) => line.split(' ').map((n) => tonumber(n)!));
}

const grid = rows(relief);
export const east = grid[0];
export const north = grid[1];

function column(coords: number[], v: number) {
  let lo = 0;
  let hi = coords.size() - 1;
  while (hi - lo > 1) {
    const mid = math.floor((lo + hi) / 2);
    if (coords[mid] > v) hi = mid;
    else lo = mid;
  }
  return lo;
}

// Misma diagonal que las dos losas del servidor. Una suela en la ladera
// debe descansar en el triángulo físico, incluso entre muestras del mapa.
export function elevation(x: number, y: number) {
  const i = column(east, x);
  const j = column(north, y);
  const u = math.clamp((x - east[i]) / (east[i + 1] - east[i]), 0, 1);
  const v = math.clamp((y - north[j]) / (north[j + 1] - north[j]), 0, 1);
  const a = grid[j + 2],
    b = grid[j + 3];
  if (u + v <= 1) return a[i] * (1 - u - v) + a[i + 1] * u + b[i] * v;
  return b[i + 1] * (u + v - 1) + a[i + 1] * (1 - v) + b[i] * (1 - u);
}

export function hill(x: number, y: number, lift = 0) {
  return lip.add(point(x, y, elevation(x, y) + lift).mul(metre));
}

export function survey(pos: Vector3) {
  return { x: (pos.X - lip.X) / metre, y: (lip.Z - pos.Z) / metre };
}

export function inSight(x: number, y: number) {
  return y > 47.5 && y < 159.2 && math.abs(x) < 14.75;
}

export const rim = hill(lookout[0], lookout[1]);
export const crossing = hill(4, 85.15);
export const highField = hill(285, 145.42);
