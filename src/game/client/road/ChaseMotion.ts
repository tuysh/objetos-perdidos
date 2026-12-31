import { ROAD } from 'game/shared/Config';
import { pursuit, pushesNeeded, shadowCenter, type Personal } from 'game/shared/road/Journey';
import { chaseMotion, glance } from './baked/ChaseMotion';
import { smooth } from './DriverPose';
import { CROSSING } from './Mist';

const frames: number[][] = [];
const FPS = 30;
// Fotogramas relativos a la marca «A la espalda» de Persecucion.blend.
const STARTLE = 60;
const END = 84;
const RECOIL = (END - STARTLE) / FPS;

const turn: number[][] = [];
function interpolate(data: string, rows: number[][], n: number) {
  if (rows.isEmpty())
    for (const line of data.split('\n')) rows.push(line.split(' ').map((v) => tonumber(v)!));
  const index = math.floor(n);
  const a = rows[index],
    b = rows[math.min(index + 1, rows.size() - 1)];
  return a.map((v, i) => v + (b[i] - v) * (n - index));
}

// En el reintento se abrevia la duda y se conserva el tiempo del latigazo.
// El giro acaba antes de soltar al jugador, también al recibir el aviso tarde.
function lookBack(s: Personal, now: number, received: number) {
  const retry = s.fails > 0;
  // Si el aviso se retrasa, empezar de frente. Si solo queda el latigazo, omitirlo.
  const start = math.max(received, s.chaseStart - (retry ? ROAD.retryWarning : ROAD.warning - 0.14));
  const releaseAt = s.chaseStart - (retry ? 0.1 : 0.22);
  const duration = releaseAt - RECOIL - start;
  if (now <= start || now >= releaseAt || duration < 0.45) return undefined;
  const left = releaseAt - now;
  const n = left < RECOIL ? END - left * FPS : STARTLE * ((now - start) / duration);
  const row = interpolate(glance, turn, n);
  const offset = new CFrame(row[0], row[2] - turn[0][2], -row[1])
    .mul(CFrame.Angles(0, row[5], 0))
    .mul(CFrame.Angles(0, 0, row[4]))
    .mul(CFrame.Angles(row[3], 0, 0));
  return {
    kind: 'turn' as const,
    offset,
    target: shadowCenter(pursuit(s, now)),
    focus: smooth((n - 37) / 15) * smooth((68 - n) / 8),
    blend: smooth(n / 26) * smooth((END - n) / 13),
    disperse: 0,
  };
}

// Las palmas y los codos se exportan en el espacio de la cámara de Blender.
function sample(frame: number, breath = 0) {
  const row = interpolate(chaseMotion, frames, frame - 1);
  const vector = (i: number) => new Vector3(row[i], row[i + 1], row[i + 2]);
  const palm = (i: number) => {
    const right = vector(i + 3).Unit;
    const back = right.Cross(vector(i + 6)).Unit;
    return CFrame.fromMatrix(vector(i), right, back.Cross(right), back);
  };
  const fog = frame >= 61;
  const tilt = CFrame.Angles(0, 0, row[4]).mul(CFrame.Angles(row[3], 0, 0));
  const offset = new CFrame(row[0], row[2] - (fog ? frames[0][2] : 0), -row[1]).mul(tilt);
  return {
    kind: 'hands' as const,
    fog,
    breath,
    offset,
    blend: smooth((frame - 1) / 8) * smooth((56 - frame) / 13),
    disperse: smooth((frame - 80) / 9) * smooth((105 - frame) / 12),
    left: palm(5),
    leftElbow: vector(14),
    leftWeight: row[17],
    right: palm(18),
    rightElbow: vector(27),
    rightWeight: row[30],
  };
}
export type Gesture = ReturnType<typeof sample> | NonNullable<ReturnType<typeof lookBack>>;

export function viewpoint(original: CFrame, gesture: Gesture) {
  if (gesture.kind === 'turn') {
    const p = original.Position,
      aim = p.sub(gesture.target);
    const front = CFrame.lookAt(p, p.add(new Vector3(aim.X, 0, aim.Z)));
    // Interpolar solo la referencia. El alabeo y los cambios de dirección
    // de la montura se leen completos, incluso cuando pasa de los 180 grados.
    const mount = original.Lerp(front, gesture.blend).mul(gesture.offset);
    if (gesture.focus === 0) return mount;
    const gaze = CFrame.lookAt(mount.Position, gesture.target, mount.UpVector);
    return mount.Lerp(gaze, 0.55 * gesture.focus);
  }
  if (gesture.fog) return original.mul(gesture.offset);
  // La calzada está a Y=0. Conservar el rumbo aunque cambie la altura del avatar.
  const p = original.Position,
    r = original.RightVector;
  const floor = CFrame.fromMatrix(new Vector3(p.X, 0, p.Z), new Vector3(r.X, 0, r.Z).Unit, Vector3.yAxis);
  return original.Lerp(floor.mul(gesture.offset), gesture.blend);
}

export class ChaseMotion {
  private attempt?: number;
  private received = 0;
  private sweep?: number;
  private last?: number;
  private contact = 1;

  update(s: Personal, d: number, now: number) {
    if (this.attempt !== s.chaseStart) {
      this.attempt = s.chaseStart;
      this.received = now;
      this.sweep = this.last = undefined;
      this.contact = 1;
    }
    if (s.phase === 'warning') return lookBack(s, now, this.received);
    if (s.phase === 'missed' && this.last !== undefined) return sample(this.contact);
    if (s.phase === 'down' && s.fellAt !== undefined) {
      // Las pulsaciones adelantan el apoyo, incluso si llegan varias en un paquete.
      const target = 16 + (18 * s.pushes) / pushesNeeded(s);
      const elapsed = math.max(0, now - s.fellAt);
      const dt = math.max(0, now - (this.last ?? s.fellAt));
      this.last = now;
      this.contact = math.min(target, 1 + elapsed * FPS, this.contact + dt * FPS * 2);
      const hold = math.max(0, elapsed - 0.5);
      return sample(this.contact, smooth(hold / 0.32) * math.sin(hold * 4.5));
    }
    if (s.phase === 'run' && s.stoodAt !== undefined) {
      const t = math.max(0, now - s.stoodAt);
      if (t < 22 / FPS) {
        // El jugador ya corre durante el impulso. Nunca bloquear el control por la toma.
        const start =
          this.last === undefined && s.fellAt !== undefined
            ? math.clamp(1 + (s.stoodAt - s.fellAt) * FPS, 1, 34)
            : this.contact;
        return sample(start + ((56 - start) * t * FPS) / 22);
      }
      if (d >= CROSSING - 17 && this.sweep === undefined) this.sweep = now;
    }
    if (this.sweep !== undefined && (s.phase === 'run' || (s.phase === 'walk' && s.cp === 7))) {
      const frame = 61 + FPS * (now - this.sweep);
      if (frame >= 61 && frame <= 105) return sample(frame);
    }
    return undefined;
  }
}
