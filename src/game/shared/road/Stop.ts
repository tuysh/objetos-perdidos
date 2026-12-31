import { ROAD } from 'game/shared/Config';
import { point } from './Route';
import { stopMotion } from './StopMotion';

const frames: number[][] = [];
const c = ROAD.stop;

// Un reloj para el golpe, las articulaciones y el coche. El espectador
// que llega tarde toma la muestra en curso sin repetir la trayectoria.
export function stopFrame(start: number, now: number) {
  return math.clamp((now - start) * c.fps, 0, c.end);
}

export function stopAt(frame: number) {
  if (frames.isEmpty()) {
    for (const row of stopMotion.split('\n')) frames.push(row.split(' ').map((value) => tonumber(value)!));
  }
  const index = math.floor(frame);
  const following = frames[math.min(index + 1, c.end)];
  const row = frames[index].map((value, i) => value + (following[i] - value) * (frame - index));
  const angle = (i: number) => math.rad(row[i]);
  const origin = new CFrame(point(row[0], row[1], row[2])).mul(CFrame.Angles(0, angle(4), 0));
  const vehicle = new CFrame(point(row[23], row[24])).mul(CFrame.Angles(0, angle(25), 0));
  // Conservar el rumbo continuo al pasar por 360°. Solo el pasajero necesita la cámara.
  const eyes = (steady: boolean) =>
    new CFrame(point(row[26], row[27], row[28]))
      .mul(CFrame.Angles(0, angle(31), 0))
      .mul(CFrame.Angles(angle(29), 0, steady ? 0 : angle(30)));
  return { frame, origin, vehicle, angle, eyes };
}

export type StopSample = ReturnType<typeof stopAt>;
