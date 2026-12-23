// Cada viajero lleva su propio intento. No se recibe del cliente ni el tiempo,
// ni la posición de la parada, ni el resultado de la canción.
import { VIGIL } from 'game/shared/Config';
import { lane, phase } from 'game/shared/dream/Vigil';

interface Crossing {
  at: number;
  depth: number;
  checkpoint: number;
  origin?: Vector3;
}
interface Echo {
  notes: number[];
  index: number;
  ready: number;
}
export interface Attempts {
  crossing?: Crossing;
  echo?: Echo;
}

export function clear(tries: Attempts) {
  tries.crossing = undefined;
  tries.echo = undefined;
}

export function cross(tries: Attempts, point: Vector3, grounded: boolean, now: number) {
  const p = lane.PointToObjectSpace(point);
  const d = -p.Z;
  if (!(math.abs(p.X) <= VIGIL.halfWidth && d >= -5 && d <= VIGIL.distance + 5 && p.Y > 0 && p.Y < 12)) {
    tries.crossing = undefined;
    return undefined;
  }
  const run = tries.crossing;
  if (!run) {
    if (d < 3 && grounded) {
      tries.crossing = { at: now, depth: d, checkpoint: 0 };
    }
    return undefined;
  }
  // Saltar desde un lado, o llegar directamente a la meta, no cuenta como recorrer la senda.
  if (math.abs(d - run.depth) > VIGIL.slack + (now - run.at) * VIGIL.pace) {
    tries.crossing = undefined;
    return undefined;
  }
  run.depth = d;
  run.at = now;
  const watching = phase(now) === 'Watch';
  if (watching && d > 0) {
    run.origin = run.origin ?? p;
    if (p.sub(run.origin).Magnitude > VIGIL.tolerance) {
      const checkpoint = run.checkpoint;
      tries.crossing = { at: now, depth: checkpoint, checkpoint };
      return { reset: lane.mul(new CFrame(0, 0, -checkpoint)) };
    }
  } else {
    run.origin = undefined;
  }
  if (grounded && !watching) {
    if (d >= VIGIL.distance) {
      tries.crossing = undefined;
      return { won: true };
    }
    if (d >= VIGIL.distance / 2) {
      run.checkpoint = VIGIL.distance / 2;
    }
  }
  return undefined;
}

// Tres notas diferentes y un eco. Mismo orden al pedir otra escucha en la misma partida.
export function listen(tries: Attempts, seed: number, variant: number, now: number) {
  const number = seed * 2 + variant;
  const a = number % 3;
  const b = (a + 1 + (math.floor(number / 3) % 2)) % 3;
  const c = 3 - a - b;
  const notes = [a + 1, b + 1, c + 1];
  while (notes.size() < VIGIL.melodySize) {
    const previous = notes[notes.size() - 1];
    notes.push(((previous + (math.floor(number / 6) % 2)) % 3) + 1);
  }
  const start = now + VIGIL.lead;
  tries.echo = { notes, index: 0, ready: start + notes.size() * VIGIL.stepTime };
  return { notes, start };
}

export function answer(tries: Attempts, key: number, now: number) {
  const attempt = tries.echo;
  if (!attempt) {
    return 'Repeat';
  }
  if (now < attempt.ready) {
    return 'Wait';
  }
  if (attempt.notes[attempt.index] !== key) {
    tries.echo = undefined;
    return 'Wrong';
  }
  attempt.index++;
  if (attempt.index === attempt.notes.size()) {
    tries.echo = undefined;
    return 'Petal';
  }
  return 'Next';
}
