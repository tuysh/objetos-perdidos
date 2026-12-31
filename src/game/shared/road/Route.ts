// De la planta XY de Blender a Roblox (+Y hacia arriba, -Z en el sentido del viaje).
import { Survey } from './Survey';

export function point(x: number, forward: number, height = 0) {
  return new Vector3(x, height, -forward);
}

export function trace(data: string) {
  return data.split('\n').map((line) => {
    const [d, x, y] = line.split(' ').map((field) => tonumber(field)!);
    return { d, p: point(x, y) };
  });
}

export const axis = trace(Survey.Axis);
export const checkpoints = Survey.Checkpoints.split('\n').map((line) => {
  const [, x, y, z] = line.split(' ');
  return point(tonumber(x)!, tonumber(y)!, tonumber(z)!);
});

// El trazado no retrocede en Y. Para los disparadores basta invertir esta coordenada.
function segment(value: number, forward: boolean) {
  let lo = 0;
  let hi = axis.size() - 1;
  while (hi - lo > 1) {
    const mid = math.floor((lo + hi) / 2);
    if ((forward ? -axis[mid].p.Z : axis[mid].d) <= value) lo = mid;
    else hi = mid;
  }
  return lo;
}

export function distance(pos: Vector3) {
  const i = segment(-pos.Z, true);
  const a = axis[i],
    b = axis[i + 1];
  return a.d + ((b.d - a.d) * (pos.Z - a.p.Z)) / (b.p.Z - a.p.Z);
}

export function road(d: number) {
  const i = segment(d, false);
  const a = axis[i],
    b = axis[i + 1];
  const pos = a.p.Lerp(b.p, (d - a.d) / (b.d - a.d));
  return CFrame.lookAt(pos, pos.add(b.p.sub(a.p)));
}

export const roomOffset = (slot: number) => new Vector3(0, slot * 120, 0);
export const foot = point(-11.196, 2519.51);
export const door = point(-11.196, 2585, 455);
export const stages = ['Room', 'Wake', 'Road', 'Rest', 'Crash', 'Bridge', 'Chase', 'Wall', 'Hills'] as const;
export type Stage = (typeof stages)[number];
export function stageAt(d: number): Stage {
  if (d < 180) return 'Wake';
  if (d < 830) return 'Road';
  if (d < 1050) return 'Rest';
  if (d < 1350) return 'Crash';
  if (d < 1800) return 'Bridge';
  if (d < 2400) return 'Chase';
  return 'Wall';
}
