import { ROAD } from 'game/shared/Config';
import type { Action, Line } from 'game/shared/story/Road';
import { distance, foot, point, road } from './Route';

export type Phase =
  | 'bed'
  | 'waking'
  | 'walk'
  | 'car'
  | 'keys'
  | 'ignition'
  | 'bench'
  | 'boarding'
  | 'impact'
  | 'warning'
  | 'run'
  | 'down'
  | 'missed'
  | 'vista'
  | 'crest'
  | 'hang'
  | 'pull'
  | 'drop'
  | 'caught'
  | 'climb'
  | 'pause'
  | 'doubt'
  | 'overlook'
  | 'done';
export type Shadow = 'Sun' | 'Boat' | 'Mirror' | 'First' | 'Second';
export type Intent = Action | 'ready' | 'close' | 'open' | 'cancel' | 'tap' | 'join';
export type Effect =
  | Line
  | 'end'
  | 'cloud'
  | 'fall'
  | 'caught'
  | 'alarm'
  | 'plane'
  | 'ring'
  | 'splash'
  | 'motor'
  | 'joint';
interface CarTake {
  phase: Phase;
  carStart: number;
  search: boolean;
  inserted: boolean;
}
export interface Driver extends CarTake {
  id: number;
  origin: CFrame;
}
export interface Ascent {
  height: number;
  at: number;
  phase: 'crest' | 'climb' | 'pause' | 'hang' | 'pull' | 'drop';
  brokenAt?: number;
  grips: number;
}
export interface Shared {
  climbers: Record<string, Ascent | undefined>;
  driver?: Driver;
  passenger?: { id: number; start?: number };
  engine: boolean;
  route: boolean;
  stamp: boolean;
  angle: number;
  restored: Partial<Record<Shadow, boolean>>;
  rally: number;
}
export interface Personal extends CarTake {
  slot: number;
  quiet: boolean;
  // Hora del servidor correspondiente al fotograma cero de la toma.
  introAt?: number;
  stopAt?: number;
  vistaAt?: number;
  doubtAt?: number;
  overlookAt?: number;
  returning?: boolean;
  cp: number;
  fails: number;
  help: boolean;
  sprinting: boolean;
  chaseStart: number;
  repaired: boolean;
  pushes: number;
  stoodAt?: number;
  mirrored: boolean;
  fellAt?: number;
  answered: boolean;
  entered: boolean;
}
export type Message = { shared: Shared; self: Personal; effect?: Effect };
export function newShared(): Shared {
  return { climbers: {}, engine: false, route: false, stamp: false, angle: 0, restored: {}, rally: 0 };
}
export function newPlayer(slot: number): Personal {
  return {
    slot,
    phase: 'bed',
    quiet: false,
    cp: -1,
    fails: 0,
    help: false,
    sprinting: false,
    chaseStart: 0,
    repaired: false,
    pushes: 0,
    mirrored: false,
    answered: false,
    entered: false,
    carStart: 0,
    search: false,
    inserted: false,
  };
}

export const shadows: Record<Shadow, Vector3> = {
  Sun: point(6.58, 25.85, 3.4),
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

// Eje de Puerta.002 en la planta del sedán. El eje X local apunta hacia dentro.
const driverDoor = new CFrame(point(3.292, 25.902, 1.946)).mul(CFrame.Angles(0, math.rad(-3.896), 0));
export function besideDriver(pos: Vector3) {
  const p = driverDoor.PointToObjectSpace(pos);
  return p.X < -0.2 && p.X >= -ROAD.car.reach && math.abs(p.Z) <= ROAD.car.halfDoor && math.abs(p.Y) < 2.5;
}

// Los fotogramas de ojos cerrados de la guía quedan libres en Roblox.
// Tras la confirmación los usamos para mirar. La mano frena a unos
// centímetros del aro y completa el gesto antes de mover la llave.
function discoveryFrame(elapsed: number) {
  const c = ROAD.car;
  if (elapsed < c.noticeFrames) return c.wait + (c.keys - c.wait) * (elapsed / c.noticeFrames);
  const reach = elapsed - c.noticeFrames;
  if (reach >= c.reachFrames) return c.grip + reach - c.reachFrames;
  const t = reach / c.reachFrames;
  const pause = (c.hover - c.keys) / (c.grip - c.keys);
  if (t < pause) {
    const u = t / pause;
    return c.keys + (c.hover - c.keys) * u * (2 - u);
  }
  const u = (t - pause) / (1 - pause);
  return c.hover + (c.grip - c.hover) * u * u;
}

export function carFrame(s: CarTake, now: number) {
  const c = ROAD.car;
  const elapsed = math.max(0, now - s.carStart) * c.fps;
  if (s.phase === 'keys') return c.wait;
  if (s.phase === 'ignition') {
    const start = s.inserted ? c.dark : c.keys;
    return math.min(c.end, s.search ? discoveryFrame(elapsed) : start + elapsed);
  }
  if (s.phase === 'car') return math.min(s.search ? c.wait : c.search, 1 + elapsed);
  return undefined;
}

// El servidor vuelve a calcular la misma lista que se muestra junto a los controles.
export function options(pos: Vector3, s: Personal, group: Shared): Action[] {
  const near = (p: Vector3, r = ROAD.radius) => pos.sub(p).Magnitude <= r;
  if (s.phase === 'boarding') return ['advance'];
  if (s.phase === 'down') return ['getUp'];
  if (s.phase === 'hang') return ['left', 'right'];
  if (s.phase === 'climb') return ['pause'];
  if (s.phase === 'pause') return ['resume'];
  if (s.phase === 'done') return s.returning ? [] : ['lobby'];
  if (s.phase === 'warning' || s.phase === 'run') {
    const choices: Action[] = s.sprinting ? [] : ['sprint'];
    if (s.phase === 'warning' && s.fails >= 2 && !s.help) choices.push('help');
    return choices;
  }
  if (s.phase !== 'walk') return [];
  if (!s.entered && !group.driver && besideDriver(pos)) return ['engine'];
  if (
    s.cp === 0 &&
    group.engine &&
    !group.route &&
    !group.passenger &&
    near(point(50, 456, 2.66), ROAD.stop.reach) &&
    pos.X < 52
  )
    return ['sit'];
  if (near(point(-56, 878, 5)) && !s.answered) return ['phone'];
  if (near(point(-5, 889, 4), 6)) return ['soda'];
  if (near(point(-19.5, 889, 4.5)) && !group.stamp) return group.restored.Boat ? ['stamp', 'slip'] : ['slip'];
  if (group.restored.Mirror && near(point(-16, 1161, 4))) return ['mirror'];
  if (s.cp === 7 && near(foot, 7)) return ['climb'];
  return [];
}

// El mismo punto para la mirada de la advertencia y la mancha proyectada.
export function shadowCenter(d: number) {
  return road(d).Position.add(new Vector3(0, 10, 0));
}

export function pursuit(s: Personal, now: number) {
  // El avance se integra por tramos en el mismo reloj en cliente y servidor.
  const start = ROAD.chase - ROAD.lead - (s.help ? ROAD.extraLead : 0);
  const t = math.max(0, (s.fellAt ?? now) - s.chaseStart);
  const burst = math.clamp(t - ROAD.surgeAt, 0, ROAD.surgeEnd - ROAD.surgeAt);
  const ground = s.fellAt !== undefined ? math.max(0, (s.stoodAt ?? now) - s.fellAt) : 0;
  const before =
    start + t * ROAD.pursuit + burst * (ROAD.surgeSpeed - ROAD.pursuit) + ground * ROAD.groundSpeed;
  if (s.stoodAt === undefined) return before;
  // El último apoyo se ve mientras se recupera el control. Garantizar
  // margen incluso si la última pulsación entró al borde de la captura.
  const after = math.max(0, now - s.stoodAt - ROAD.recoveryTime);
  return (
    math.min(before, ROAD.stumble - ROAD.recoveryLead) +
    math.min(after, ROAD.calmSeconds) * ROAD.calmSpeed +
    math.max(0, after - ROAD.calmSeconds) * ROAD.lastRush
  );
}

export function chasing(s: Personal) {
  return s.phase === 'warning' || s.phase === 'run' || s.phase === 'down';
}

export function resting(s: Personal, now: number, d: number) {
  // Si alguien se frena o retrocede, vuelve a ver y oír el peligro a tiempo.
  return (
    s.phase === 'run' &&
    s.stoodAt !== undefined &&
    now - s.stoodAt < ROAD.calmSeconds + ROAD.recoveryTime &&
    d - pursuit(s, now) > ROAD.revealDistance
  );
}

export function runningBlink(s: Personal, pos: Vector3) {
  if (s.phase !== 'run' || s.repaired) return false;
  const d = distance(pos);
  return d >= ROAD.blinkFrom && d < ROAD.breakStart;
}

export function pushesNeeded(s: Personal) {
  return s.help ? ROAD.helpedPushes : ROAD.pushes;
}

export function blockedSide(s: Personal, at: number) {
  const normal = at === ROAD.wreck ? -1 : 1;
  return s.mirrored ? -normal : normal;
}
export function canJoin(s: Personal, group: Shared) {
  return s.phase === 'walk' && s.cp >= 0 && s.cp < group.rally && s.cp < 6;
}
