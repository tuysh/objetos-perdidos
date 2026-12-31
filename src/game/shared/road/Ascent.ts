import { ROAD } from 'game/shared/Config';
import type { Ascent } from './Journey';
import { summit } from './Summit';
import { foot } from './Route';

// El largo de los tramos y la cara del peldaño proceden de LadderData.
export const catchHeight = ROAD.fracture - 3;
export const lastGrip = ROAD.height - summit[summit.size() - 1][1];
export const ladder = foot.add(new Vector3(0, 3, -0.94));

export function smooth(value: number) {
  const t = math.clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

export function gripSide(count: number) {
  return count % 2 === 0 ? 'left' : 'right';
}

export function gripTime(a: Ascent, now: number) {
  return now - (a.brokenAt ?? now) - ROAD.slip;
}

// El reloj compartido permite dibujar entre dos muestras de la raíz anclada.
function elevation(a: Ascent, now: number) {
  const t = math.max(0, now - a.at);
  if (a.phase === 'climb')
    return math.min(a.brokenAt === undefined ? catchHeight : lastGrip, a.height + t * ROAD.climb);
  if (a.phase === 'pause') return a.height;
  if (a.phase === 'drop') return a.height - 48 * math.min(t, ROAD.drop) ** 2;
  if (a.phase === 'pull') {
    const start = catchHeight - 0.65 + 2 * ROAD.rung;
    const lift = start + (catchHeight + 4 * ROAD.rung - start) * smooth((t - ROAD.gripInterval) / ROAD.pull);
    return a.height + (lift - a.height) * smooth(t / ROAD.gripInterval);
  }
  const lift = math.max(0, a.grips - 1 + smooth(t / ROAD.gripInterval));
  return catchHeight - 0.65 * smooth((now - a.brokenAt!) / 0.32) + (2 * ROAD.rung * lift) / ROAD.grips;
}

// La raíz de Blender recorre primero el borde y luego el césped.
// Ambos lados interpolan la misma pista de 12 muestras por segundo.
export function climbPosition(a: Ascent, now: number) {
  if (a.phase !== 'crest') return ladder.add(Vector3.yAxis.mul(elevation(a, now)));
  const last = summit.size() - 1;
  const f = math.clamp((now - a.at) / ROAD.crest, 0, 1) * last;
  const i = math.floor(f);
  const [y, z] = summit[i],
    [yy, zz] = summit[math.min(i + 1, last)];
  return ladder.add(new Vector3(0, lastGrip + z + (zz - z) * (f - i), -y - (yy - y) * (f - i)));
}
