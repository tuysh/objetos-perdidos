import { AvatarJoints } from './AvatarJoints';
// Las manos de Blender marcan blancos para las articulaciones del avatar de Roblox.
import type { ClimbTake } from './Climb';
import type { Gesture } from './LastLook';
import { ROAD } from 'game/shared/Config';
import type { Driver } from 'game/shared/road/Journey';
import { point } from 'game/shared/road/Route';
import { motion } from './baked/Driver';

const c = ROAD.car;
// Reacción dentro de los fotogramas de espera de la guía (no está en el anexo).
const NOTICE = 215;
const STARTLE = 221;
const STUDY = 237;
const FOLLOW_HAND = 251;

export function smooth(t: number) {
  const u = math.clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

// Euler XYZ de Blender, con la base de la cámara girada 90° sobre X.
function transform(data: number[], i: number, eye = false) {
  return new CFrame(point(data[i], data[i + 1], data[i + 2]))
    .mul(CFrame.Angles(0, math.rad(data[i + 5]), 0))
    .mul(CFrame.Angles(0, 0, -math.rad(data[i + 4])))
    .mul(CFrame.Angles(math.rad(data[i + 3] - (eye ? 90 : 0)), 0, 0));
}

const frames: number[][] = [];
// Fundido de la postura de reposo al entrar y salir cada mano del plano.
function weight(sample: number, index: number) {
  const i = math.floor(sample);
  if (frames[i][index] < 0) return 0;
  for (let d = 1; d <= 3; d++) {
    if (i >= d && frames[i - d][index] < 0) return smooth((d - 1 + sample - i) / 3);
    if (i + d < frames.size() && frames[i + d][index] < 0) return smooth((d + i - sample) / 3);
  }
  return 1;
}

export function performanceAt(frame: number) {
  if (frames.isEmpty())
    for (const line of motion.split('\n')) frames.push(line.split(' ').map((n) => tonumber(n)!));
  const n = (frame - 1) / 2;
  const i = math.floor(n);
  const a = frames[i],
    b = frames[math.min(i + 1, frames.size() - 1)];
  const row = a.map((v, j) => v + (b[j] - v) * (n - i));
  return {
    frame,
    door: math.rad(row[0]),
    leftWeight: weight(n, 13),
    rightWeight: weight(n, 20),
    eyes: transform(row, 1, true),
    left: a[13] < 0 ? undefined : transform(row, 7),
    right: a[20] < 0 ? undefined : transform(row, 14),
    key: transform(row, 21),
    attention: 0,
    recoil: 0,
  };
}
export type Take = ReturnType<typeof performanceAt>;

// La vista vuelve primero al parabrisas. Cuando distingue el aro en la
// periferia, retrocede un poco, baja al sol y solo entonces acerca la mano.
function noticeKeys(take: Take, reduced: boolean) {
  const f = take.frame;
  const glance = smooth((f - NOTICE) / ((reduced ? STUDY : STARTLE) - NOTICE));
  const study = smooth((f - STARTLE) / (STUDY - STARTLE));
  const follow = smooth((f - FOLLOW_HAND) / (c.grip - FOLLOW_HAND));
  const attention = glance * (1 - follow);
  const recoil = reduced ? 0 : glance * (1 - study);
  const lean = reduced ? 0 : study * (1 - smooth((f - c.keys) / (c.grip - c.keys)));
  const eye = take.eyes.Position.add(point(0.09 * lean, 0.15 * lean - 0.17 * recoil, 0.07 * recoil));
  const target = take.key.Position.add(new Vector3(0, -0.29 * study, 0));
  take.eyes = take.eyes.Lerp(CFrame.lookAt(eye, target), attention);
  take.attention = reduced ? 0 : study * (1 - follow);
  take.recoil = recoil;
}

// Después del primer fallo la llave sigue en el contacto. Enlazar la mano
// que suelta la puerta con el volante sin volver a pasar por el interruptor.
export function driverTake(frame: number, driver: Driver, reduced: boolean) {
  const take = performanceAt(frame);
  if (driver.search && frame > c.wait && frame < c.grip) noticeKeys(take, reduced);
  if (driver.inserted && frame >= c.dark && frame < c.wheel) {
    const seated = performanceAt(c.search);
    const wheel = performanceAt(c.wheel);
    const t = smooth((frame - c.dark) / (c.wheel - c.dark));
    take.eyes = seated.eyes.Lerp(wheel.eyes, t);
    take.left = seated.left!.Lerp(wheel.left!, t);
  }
  return take;
}

// Flexión independiente de las piernas al cruzar el umbral. La cabeza
// conduce el giro, las caderas siguen y la espalda se apoya en el asiento.
function posture(take: Take, origin: CFrame, height: number) {
  const f = take.frame;
  const sit = smooth((f - 47) / 27) * (1 - smooth((f - 466) / 36));
  const bend = smooth((f - 5) / 12) * (1 - smooth((f - 22) / 12));
  const duck =
    smooth((f - 41) / 19) * (1 - smooth((f - 61) / 15)) +
    smooth((f - 455) / 18) * (1 - smooth((f - 485) / 15));
  const yaw = math.atan2(-take.eyes.LookVector.X, -take.eyes.LookVector.Z);
  const seated = point(4.86, 23.39, 2.48);
  const pos = take.eyes.Position;
  const floor = point(pos.X, -pos.Z, height - 0.22 * bend - 0.54 * duck);
  // Adelanta el hombro derecho al descolgar las llaves y carga el peso
  // sobre el pomo al girarlas. La mano sigue el contacto, no la cámara.
  const lift = smooth((f - 245) / 15) * (1 - smooth((f - 266) / 15));
  const turn =
    smooth((f - 280) / 11) * (1 - smooth((f - 304) / 9)) +
    smooth((f - 348) / 10) * (1 - smooth((f - 406) / 12));
  const hip = floor.Lerp(seated, sit).add(point(0.21 * lift, 0.24 * lift + 0.14 * turn, 0));
  const face = yaw * (1 - 0.87 * sit) - 0.068 * sit;
  const target = new CFrame(hip).mul(CFrame.Angles(0, face, 0));
  const pitch = math.asin(math.clamp(take.eyes.LookVector.Y, -1, 1));
  const lean = pitch * 0.37 - 0.39 * duck - 0.18 * bend - 0.33 * lift - 0.15 * turn + 0.12 * take.recoil;
  return {
    cf: origin.Lerp(target, smooth((f - 1) / 14)),
    lean,
    nod: pitch * 0.55 + 0.28 * lift,
    twist: yaw - face,
    advance: 0.55 * lift + 0.13 * turn + 0.32 * bend,
    sit,
  };
}

// Mantener el eje local del hueso incluso con paquetes de avatar cuyos
// puntos de unión no están en el centro de la malla.
function align(from: Vector3, to: Vector3) {
  const axis = from.Cross(to);
  if (axis.Magnitude < 0.00001) return from.Dot(to) < 0 ? CFrame.Angles(math.pi, 0, 0) : CFrame.identity;
  return CFrame.fromAxisAngle(axis.Unit, math.atan2(axis.Magnitude, from.Dot(to)));
}

export class DriverPose extends AvatarJoints {
  private rotate(parent: CFrame, name: string, rotation: CFrame) {
    const motor = this.bones.get(name);
    if (!motor) return parent;
    motor.Transform = rotation;
    return parent.mul(motor.C0).mul(rotation).mul(motor.C1.Inverse());
  }

  private aim(base: CFrame, motor: Motor6D, bone: Vector3, goal: Vector3) {
    const joint = base.mul(motor.C0);
    const rotation = align(bone, joint.PointToObjectSpace(goal));
    motor.Transform = rotation;
    return joint.mul(rotation).mul(motor.C1.Inverse());
  }

  private reach(chest: CFrame, side: string, target: CFrame | undefined, seated: number, blend: number) {
    const shoulder = this.bones.get(side + 'Shoulder') ?? this.bones.get(side + ' Shoulder');
    const elbow = this.bones.get(side + 'Elbow');
    const wrist = this.bones.get(side + 'Wrist');
    const sign = side === 'Left' ? -1 : 1;
    if (!shoulder) return;
    const relaxed = elbow
      ? CFrame.Angles(0.58 * seated, 0, -sign * 0.17 * seated)
      : CFrame.Angles(0, 0, sign * 0.86 * seated);
    const bent = CFrame.Angles(0.62 * seated, 0, 0);
    if (!target) {
      if (wrist) wrist.Transform = CFrame.identity;
      shoulder.Transform = relaxed;
      if (elbow) elbow.Transform = bent;
      return;
    }
    if (!elbow || !wrist) {
      const length = shoulder.Part1?.Size.Y ?? 2;
      const tip = shoulder.C1.PointToObjectSpace(new Vector3(0, -length * 0.42, 0));
      this.aim(chest, shoulder, tip, target.Position);
      shoulder.Transform = relaxed.Lerp(shoulder.Transform, blend);
      return;
    }
    const upper = shoulder.C1.PointToObjectSpace(elbow.C0.Position);
    const lower = elbow.C1.PointToObjectSpace(wrist.C0.Position);
    const start = chest.mul(shoulder.C0).Position;
    const goal = target.Position.sub(target.LookVector.mul(wrist.C1.Position.Magnitude));
    const delta = goal.sub(start);
    const a = upper.Magnitude,
      b = lower.Magnitude;
    if (a * b < 0.001 || delta.Magnitude < 0.001) return;
    const reach = math.clamp(delta.Magnitude, math.abs(a - b) + 0.0001, a + b);
    const along = (a * a - b * b + reach * reach) / (2 * reach);
    const out = chest.RightVector.mul(sign * 0.56).sub(Vector3.yAxis);
    const pole = out.sub(delta.Unit.mul(out.Dot(delta.Unit)));
    const off = pole.Magnitude > 0.001 ? pole.Unit : chest.RightVector;
    const mid = start.add(delta.Unit.mul(along)).add(off.mul(math.sqrt(math.max(0, a * a - along * along))));
    const arm = this.aim(chest, shoulder, upper, mid);
    const forearm = this.aim(arm, elbow, lower, goal);
    const palm = target.mul(CFrame.Angles(math.pi / 2, 0, 0));
    shoulder.Transform = relaxed.Lerp(shoulder.Transform, blend);
    elbow.Transform = bent.Lerp(elbow.Transform, blend);
    wrist.Transform = CFrame.identity.Lerp(
      forearm.mul(wrist.C0).ToObjectSpace(palm.mul(wrist.C1)).Rotation,
      blend,
    );
  }

  // Si el brazo es corto, desplaza el peso hacia el blanco en vez de
  // estirar los huesos. Acota el ajuste para conservar el apoyo en el asiento.
  private shift(chest: CFrame, take: Pick<Take, 'left' | 'right' | 'leftWeight' | 'rightWeight'>) {
    const side = take.right ? 'Right' : 'Left';
    const target = take.right ?? take.left;
    const shoulder = this.bones.get(side + 'Shoulder');
    const elbow = this.bones.get(side + 'Elbow');
    const wrist = this.bones.get(side + 'Wrist');
    if (!target || !shoulder || !elbow || !wrist) return Vector3.zero;
    const arm =
      shoulder.C1.Position.sub(elbow.C0.Position).Magnitude +
      elbow.C1.Position.sub(wrist.C0.Position).Magnitude;
    const goal = target.Position.sub(target.LookVector.mul(wrist.C1.Position.Magnitude));
    const delta = goal.sub(chest.mul(shoulder.C0).Position);
    if (delta.Magnitude <= arm) return Vector3.zero;
    return delta.Unit.mul(
      math.min(0.42, delta.Magnitude - arm) * (take.right ? take.rightWeight : take.leftWeight),
    );
  }

  // El mismo solucionador del volante adapta las palmas a la longitud de
  // cada avatar. El apoyo en el fresno se fija en coordenadas del mundo.
  climb(take: ClimbTake) {
    const root = this.avatar.FindFirstChild('HumanoidRootPart');
    const body = this.avatar.FindFirstChildOfClass('Humanoid');
    const base = this.bones.get('Root') ?? this.bones.get('RootJoint');
    if (!root?.IsA('BasePart') || !body || body.Health <= 0 || !base) return;
    const classic = body.RigType === Enum.HumanoidRigType.R6;
    const hips = new CFrame(take.origin.add(new Vector3(0, take.bob, 0))).mul(
      CFrame.Angles(classic ? take.lean : 0, take.turn * 0.35, take.bank),
    );
    const lower = hips.mul(base.C0).mul(base.C1.Inverse());
    const spine = this.rotate(lower, 'Waist', CFrame.Angles(take.lean, take.turn * 0.65, 0));
    // Cargar el hombro que más lo necesita con avatares de brazos cortos.
    const left = this.shift(spine, { left: take.left.palm, right: undefined, leftWeight: 1, rightWeight: 0 });
    const right = this.shift(spine, {
      right: take.right.palm,
      left: undefined,
      leftWeight: 0,
      rightWeight: 1,
    });
    const shift = take.falling ? Vector3.zero : left.add(right).mul(0.5);
    const chest = spine.add(shift);
    base.Transform = root.CFrame.mul(base.C0).ToObjectSpace(hips.add(shift).mul(base.C0));
    this.rotate(chest, 'Neck', CFrame.Angles((classic ? -0.55 : 0.55) * take.pitch, 0, 0));
    for (const side of ['Left', 'Right']) {
      const sign = side === 'Left' ? -1 : 1;
      const limb = sign < 0 ? take.left : take.right;
      if (classic) {
        this.rotate(lower, side + ' Hip', CFrame.Angles(0, 0, sign * (limb.hip + limb.knee * 0.5)));
      } else {
        this.rotate(lower, side + 'Hip', CFrame.Angles(limb.hip, 0, sign * 0.08));
        this.rotate(lower, side + 'Knee', CFrame.Angles(limb.knee, 0, 0));
        this.rotate(lower, side + 'Ankle', CFrame.Angles(-0.75 * (limb.hip + limb.knee), 0, 0));
      }
      if (take.falling) {
        if (classic) this.rotate(chest, side + ' Shoulder', CFrame.Angles(0, 0, sign * limb.arm));
        else {
          this.rotate(chest, side + 'Shoulder', CFrame.Angles(limb.arm, 0, sign * 0.55));
          this.rotate(chest, side + 'Elbow', CFrame.Angles(limb.elbow, 0, 0));
          this.rotate(chest, side + 'Wrist', CFrame.identity);
        }
      } else this.reach(chest, side, limb.palm, 0, 1);
    }
  }

  // El eje del Motor6D cambia entre R6 y R15. Expresar la intención en
  // el espacio del padre mantiene el giro del cuello y la palma hacia arriba.
  react(g: Gesture) {
    const joint = (name: string, rot: CFrame) => {
      const bone = this.bones.get(name);
      if (!bone?.Parent) return;
      const axes = bone.C0.Rotation;
      bone.Transform = axes.Inverse().mul(rot).mul(axes);
    };
    const classic = !this.bones.has('Waist');
    const back = CFrame.Angles(g.bend, 0.33 * g.turn, 0.34 * g.tilt);
    joint(classic ? 'RootJoint' : 'Waist', back);
    joint('Neck', CFrame.Angles(g.nod, 0.67 * g.turn, g.tilt));
    for (const side of ['Right', 'Left']) {
      const sign = side === 'Right' ? 1 : -1;
      const ask = sign === 1 ? g.lift : 0;
      const raise = (classic ? 1.22 : 0.53) * ask + 0.24 * g.flinch - g.bend * 0.62;
      const open = sign * (g.spread + 0.31 * ask + 0.06);
      joint(side + (classic ? ' Shoulder' : 'Shoulder'), CFrame.Angles(raise, 0.28 * ask, open));
      if (classic) {
        joint(side + ' Hip', back.Inverse());
      } else {
        joint(side + 'Elbow', CFrame.Angles(0.09 + 1.06 * ask + 0.25 * g.flinch, 0, 0));
        joint(side + 'Wrist', CFrame.Angles(0.28 * ask, -0.86 * ask, 0.13 * ask));
      }
    }
  }

  apply(driver: Driver, take: Take) {
    const root = this.avatar.FindFirstChild('HumanoidRootPart');
    const body = this.avatar.FindFirstChildOfClass('Humanoid');
    const base = this.bones.get('Root') ?? this.bones.get('RootJoint');
    if (!root?.IsA('BasePart') || !body || body.Health <= 0 || !base) return;
    const classic = body.RigType === Enum.HumanoidRigType.R6;
    const height = classic ? 3 : body.HipHeight + root.Size.Y / 2;
    const pose = posture(take, driver.origin, height);
    const { sit, lean, nod, twist, advance } = pose;
    const hips = pose.cf.mul(classic ? CFrame.Angles(lean, twist * 0.4, 0) : CFrame.identity);
    const lower = hips.mul(base.C0).mul(base.C1.Inverse());
    const spine = this.rotate(lower, 'Waist', CFrame.Angles(lean, twist * 0.46 + advance, 0));
    const shift = this.shift(spine, take);
    const chest = spine.add(shift);
    base.Transform = root.CFrame.mul(base.C0).ToObjectSpace(hips.add(shift).mul(base.C0));
    this.rotate(
      chest,
      'Neck',
      classic ? CFrame.Angles(-nod, 0, twist * 0.55) : CFrame.Angles(nod, twist * 0.54 - advance, 0),
    );
    for (const side of ['Left', 'Right']) {
      const sign = side === 'Left' ? -1 : 1;
      const f = take.frame + sign * 4;
      const leg = smooth((f - 49) / 23) * (1 - smooth((f - 464) / 32));
      if (classic) this.rotate(lower, side + ' Hip', CFrame.Angles(0, 0, sign * leg * 1.35));
      else {
        this.rotate(lower, side + 'Hip', CFrame.Angles(leg * 1.43, 0, sign * leg * 0.11));
        this.rotate(lower, side + 'Knee', CFrame.Angles(-leg * 1.26, 0, 0));
        this.rotate(lower, side + 'Ankle', CFrame.Angles(-leg * 0.17, 0, 0));
      }
      this.reach(
        chest,
        side,
        sign < 0 ? take.left : take.right,
        sit,
        sign < 0 ? take.leftWeight : take.rightWeight,
      );
    }
  }
}
