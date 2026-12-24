// Todas las distancias se validan en las coordenadas de la sala de origen.
import type { Action, Stage } from 'game/shared/appearances/dream/Stage';
import { DREAM, VIGIL } from 'game/shared/Config';
import type { Marks } from 'game/shared/dream/Album';
import type { Port } from 'game/shared/dream/Map';
import { litSand, stop } from 'game/shared/dream/Search';

export function at(room: Stage, position: Vector3) {
  for (const [port, frame] of pairs(room.gates)) {
    if (!frame) {
      continue;
    }
    const p = frame.PointToObjectSpace(position);
    if (math.abs(p.X) < 3.15 && math.abs(p.Z) <= DREAM.trigger && p.Y > 0 && p.Y < 8.4) {
      return room.routes[port];
    }
  }
  return undefined;
}

export function onSand(room: Stage, position: Vector3, flags: Marks) {
  if (!room.sand || !flags.Lit || flags.Beacon) {
    return false;
  }
  const final = room.cf.PointToObjectSpace(room.sand);
  const p = room.cf.PointToObjectSpace(position).sub(litSand(final, stop(flags)));
  return p.Y > 0 && p.Y < VIGIL.beamRadius && p.X * p.X + p.Z * p.Z < VIGIL.beamRadius ** 2;
}

export function onSquare(room: Stage, position: Vector3) {
  if (!room.square) {
    return false;
  }
  const p = room.square.PointToObjectSpace(position);
  return math.abs(p.X) < 2.45 && math.abs(p.Z) < 2.45 && p.Y > 0 && p.Y < 3.9;
}

export interface Watcher {
  pause?: { at: Vector3; started: number };
}

// Medir desde la primera posición impide resolver la vitrina caminando despacio.
export function paused(room: Stage, state: Watcher, position: Vector3, grounded: boolean, now: number) {
  if (!room.still) {
    return false;
  }
  const p = room.still.PointToObjectSpace(position);
  if (!grounded || math.abs(p.X) > 5.6 || math.abs(p.Z) > 3.8 || p.Y <= 0 || p.Y > 4.1) {
    state.pause = undefined;
    return false;
  }
  const pause = state.pause;
  if (!pause || position.sub(pause.at).Magnitude > DREAM.stillRadius) {
    state.pause = { at: position, started: now };
    return false;
  }
  return now - pause.started >= DREAM.stillTime;
}

// La acción está en la parte posterior del trípode a cuatro studs del suelo.
export function byCamera(room: Stage) {
  const action = room.actions[`Print${room.name}`];
  return action.part.CFrame.mul(new CFrame(0, -4, DREAM.printLanding));
}

export function landing(room: Stage, port?: Port) {
  if (!port) {
    assert(room.spawn);
    return room.spawn;
  }
  const frame = room.gates[port];
  assert(frame);
  return frame.mul(new CFrame(0, 0, -DREAM.landing));
}

export function beyondFence(field: Stage, position: Vector3, open: boolean) {
  const p = field.cf.PointToObjectSpace(position);
  if (p.X < VIGIL.west - 1) {
    return true;
  }
  if (p.Z >= -111) {
    return false;
  }
  if (!open) {
    return true;
  }
  assert(field.threshold);
  const door = field.threshold.PointToObjectSpace(position);
  return math.abs(door.X) > 7 || door.Z < -9;
}

export function inReach(room: Stage, action: Action, position: Vector3) {
  return (
    action.part.IsDescendantOf(room.model) &&
    action.part.CFrame.Position.sub(position).Magnitude <= action.radius + 0.75
  );
}
