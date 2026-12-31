import { ROAD } from 'game/shared/Config';
import type { Action, Line } from 'game/shared/story/Road';
import { door, foot, point, road, roomOffset } from './Route';

export type Phase =
  | 'bed'
  | 'waking'
  | 'room'
  | 'walk'
  | 'bench'
  | 'warning'
  | 'run'
  | 'climb'
  | 'pause'
  | 'done';
export type Shadow = 'Sun' | 'Bench' | 'Boat' | 'Mirror' | 'First' | 'Second';
export type Intent = Action | 'ready' | 'close' | 'open' | 'cancel' | 'tap' | 'join';
export type Effect =
  | Line
  | 'cloud'
  | 'fall'
  | 'caught'
  | 'alarm'
  | 'horn'
  | 'bus'
  | 'plane'
  | 'ring'
  | 'splash'
  | 'motor'
  | 'joint'
  | 'spring';
export interface Shared {
  engine: boolean;
  route: boolean;
  stamp: boolean;
  angle: number;
  restored: Partial<Record<Shadow, boolean>>;
  rally: number;
}
export interface Personal {
  slot: number;
  phase: Phase;
  quiet: boolean;
  // Hora del servidor correspondiente al fotograma cero de la toma.
  introAt?: number;
  curtains: boolean;
  cp: number;
  fails: number;
  help: boolean;
  sprinting: boolean;
  chaseStart: number;
  horn: boolean;
  answered: boolean;
}
export type Message = { shared: Shared; self: Personal; effect?: Effect };
export function newShared(): Shared {
  return { engine: false, route: false, stamp: false, angle: 0, restored: {}, rally: 0 };
}
export function newPlayer(slot: number): Personal {
  return {
    slot,
    phase: 'bed',
    quiet: false,
    curtains: false,
    cp: -1,
    fails: 0,
    help: false,
    sprinting: false,
    chaseStart: 0,
    horn: false,
    answered: false,
  };
}

export const shadows: Record<Shadow, Vector3> = {
  Sun: point(6.58, 25.85, 3.4),
  Bench: point(50, 455, 1),
  Boat: point(15.19, 887.64, 3.8),
  Mirror: point(-20, 1159.34, 0),
  First: road(1486).Position,
  Second: point(-0.56, 1532.84, 2.7),
};

export function missing(pos: Vector3, shared: Shared) {
  for (const [key, where] of pairs(shadows)) {
    if (shared.restored[key] || pos.sub(where).Magnitude > ROAD.radius) continue;
    if (key === 'Second' && (!shared.restored.First || pos.X > -2 || math.abs(pos.Z - where.Z) > 5)) continue;
    if (key === 'First' && pos.Z < where.Z - 4) continue;
    return key;
  }
  return undefined;
}

// El servidor vuelve a calcular la misma lista que se muestra junto a los controles.
export function options(pos: Vector3, s: Personal, group: Shared): Action[] {
  const near = (p: Vector3, r = ROAD.radius) => pos.sub(p).Magnitude <= r;
  if (s.phase === 'bed') return s.quiet ? ['sleep', 'stand'] : [];
  if (s.phase === 'room') {
    const relative = pos.sub(roomOffset(s.slot));
    if (!s.curtains && relative.sub(point(-566, 183, 95)).Magnitude < 6) return ['curtains'];
    return relative.sub(point(-577.6, 194, 93)).Magnitude < 9 ? ['sleep'] : [];
  }
  if (s.phase === 'bench') return ['rise'];
  if (s.phase === 'climb') return ['pause'];
  if (s.phase === 'pause') return ['resume'];
  if (s.phase === 'done') return ['lobby'];
  if (s.phase === 'warning' || s.phase === 'run') {
    const choices: Action[] = s.sprinting ? [] : ['sprint'];
    if (s.phase === 'warning' && s.fails >= 2 && !s.help) choices.push('help');
    return choices;
  }
  if (s.phase !== 'walk') return [];
  if (near(point(6.5, 24, 3), 12)) return s.horn ? ['engine'] : ['engine', 'horn'];
  if (group.restored.Bench && near(shadows.Bench, 10)) return ['sit'];
  if (near(point(-56, 878, 5)) && !s.answered) return ['phone'];
  if (near(point(-5, 889, 4), 6)) return ['soda'];
  if (near(point(-19.5, 889, 4.5)) && !group.stamp) return group.restored.Boat ? ['stamp', 'slip'] : ['slip'];
  if (group.restored.Mirror && near(point(-16, 1161, 4))) return ['mirror'];
  if (s.cp === 7 && near(foot, 7)) return ['climb'];
  if (s.cp === 10 && near(door, 7)) return ['knock'];
  return [];
}

export function pursuit(s: Personal, now: number) {
  return (
    ROAD.chase - ROAD.lead - (s.help ? ROAD.extraLead : 0) + math.max(0, now - s.chaseStart) * ROAD.pursuit
  );
}
export function canJoin(s: Personal, group: Shared) {
  return s.phase === 'walk' && s.cp >= 0 && s.cp < group.rally && s.cp < 6;
}
