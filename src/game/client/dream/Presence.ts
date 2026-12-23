// Una sola figura local por sala. Las articulaciones usan el marco original
// en cada actualización, sin acumular deriva ni replicar poses al servidor.
import { Workspace } from '@rbxts/services';
import { amanita } from 'game/shared/appearances/dream/Amanita';
import { type Portrait, portrait } from 'game/shared/appearances/dream/Portrait';
import { shutAngle } from 'game/shared/appearances/dream/sculpt/Lids';
import { VIGIL } from 'game/shared/Config';
import type { Marks } from 'game/shared/dream/Album';
import { dais, phase, steps } from 'game/shared/dream/Vigil';
import { Relief } from './Relief';

function ease(t: number) {
  const k = math.clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
}

function openness(time: number) {
  const t = time % (VIGIL.walk + VIGIL.warning + VIGIL.watch);
  if (t < VIGIL.walk) {
    return 1 - ease(t / 0.38);
  }
  return ease((t - VIGIL.walk) / VIGIL.warning);
}

function blink(time: number) {
  const t = time % 5.91;
  return math.max(0, 1 - math.abs(t - 2.75) * 6, 1 - math.abs(t - 3.21) * 8);
}

function gazeAt(f: Portrait, pose: CFrame, target: Vector3, shut: number, dilation: number) {
  const { head, lens, gaze } = f;
  const eye = pose.mul(head.cf.ToObjectSpace(lens.cf));
  const ray = eye.PointToObjectSpace(target);
  const aim = ray.Magnitude > 0.001 ? ray.Unit : Vector3.zAxis;
  const radius = gaze.r;
  const x = math.clamp(aim.X * 0.59, -0.364, 0.364) * radius;
  const y = math.clamp(aim.Y * 0.41, -0.103, 0.103) * radius;
  gaze.iris.parent.PivotTo(
    eye.mul(new CFrame(x * (1 - shut), y * (1 - shut), (0.38 - 0.082 * shut) * radius)),
  );
  const size = radius * (0.76 + dilation * 0.369);
  gaze.aperture.Size = new Vector3(size, size, 0.16 * radius);
  gaze.lids.forEach(({ parent }, i) => {
    const side = i === 0 ? -1 : 1;
    parent.PivotTo(eye.mul(CFrame.Angles(side * shut * shutAngle, 0, 0)));
  });
}

function pose(f: Portrait, time: number, target: Vector3, calm: boolean, active: boolean) {
  const open = f.isAngel ? openness(time) : 1;
  const lift = f.isAngel ? 0.242 * math.sin(time * 1.33) : 0;
  const bob = new CFrame(0, lift, 0);
  const nod = calm ? 0.26 : 0.04;
  if (f.isAngel) {
    f.body.parent.PivotTo(f.body.cf.mul(bob));
    f.wings.forEach((wing, i) => {
      const side = i === 0 ? -1 : 1;
      const fold = calm ? 1 : 1 - open;
      const flex = 0.018 * math.sin(2 * time);
      wing.parent.PivotTo(
        wing.cf.mul(bob).mul(CFrame.Angles(-0.08 * fold, side * 0.79 * fold, side * (fold * 0.49 + flex))),
      );
    });
  }
  const p = f.head.cf.PointToObjectSpace(target);
  const yaw = math.clamp(math.atan2(p.X, p.Z), -1.4, 1.4);
  const pitch = math.clamp(-math.atan2(p.Y, math.max(0.35, math.sqrt(p.X * p.X + p.Z * p.Z))), -0.29, 0.59);
  const tilt = f.isAngel
    ? 0.099 * math.sin(time * 0.57)
    : 0.27 * math.sin(time * 0.71) + 0.11 * math.sin(time * 1.09);
  const rest = f.isAngel ? (1 - open) * 0.32 : 0;
  const cf = f.head.cf.mul(bob).mul(CFrame.Angles(pitch + nod + rest, yaw, tilt));
  f.head.parent.PivotTo(cf);
  const closed = f.isAngel ? 1 - open : blink(time);
  const asleep = calm ? 1 : closed;
  gazeAt(f, cf, target, asleep, active ? 1 : 0.45 + 0.28 * math.sin(time * 2));
}

function sing(f: Portrait, index: number, time: number, listener: Vector3, asleep: boolean, note?: Vector3) {
  const now = time + index * 1.917;
  const delta = f.head.cf.PointToObjectSpace(listener);
  const close = math.clamp(1 - delta.Magnitude / 18, 0, 1);
  const calling = note !== undefined && f.base.cf.Position.sub(note).Magnitude < 2;
  const yaw = math.clamp(math.atan2(delta.X, delta.Z), -0.464, 0.464);
  const pitch = math.clamp(-math.atan2(delta.Y, math.max(1, delta.Z)), -0.226, 0.195);
  const tilt = 0.059 * math.sin(now) + 0.042 * math.sin(2.51 * now);
  const rise = calling ? 0.192 : 0.027 * math.sin(now * 1.44);
  const cf = f.head.cf.mul(new CFrame(0, rise, 0)).mul(CFrame.Angles(pitch, yaw, tilt));
  f.head.parent.PivotTo(cf);
  const watch = calling ? 0 : math.max(blink(now), 0.136 - 0.119 * close);
  gazeAt(f, cf, listener, asleep ? 1 : watch, calling ? 1 : 0.13 + 0.66 * close);
}

export class Presence {
  private actor?: Portrait;
  private detail?: Relief;
  private readonly choir: Portrait[] = [];
  private choirDetail?: Relief;
  private last = 0;

  clear() {
    this.detail?.clear();
    this.detail = undefined;
    this.actor?.base.model.Destroy();
    this.actor = undefined;
    this.choirDetail?.clear();
    this.choirDetail = undefined;
    for (const mushroom of this.choir) {
      mushroom.base.model.Destroy();
    }
    this.choir.clear();
  }

  enter(room: Model) {
    this.clear();
    const anchor = room.GetAttribute('Presence');
    if (!typeIs(anchor, 'CFrame')) {
      return;
    }
    const actor = portrait(room.Name === 'Field', anchor);
    actor.base.model.Parent = Workspace;
    this.actor = actor;
    this.detail = new Relief();
    this.detail.start(actor);
    if (!actor.isAngel) {
      const site = anchor.mul(dais.Inverse());
      for (const p of steps) {
        const mushroom = amanita(site.mul(new CFrame(p)));
        mushroom.base.model.Parent = Workspace;
        this.choir.push(mushroom);
      }
      this.choirDetail = new Relief();
      this.choirDetail.start(
        this.choir[0],
        this.choir.filter((_, i) => i > 0),
      );
    }
    this.last = 0;
  }

  update(pos: Vector3, flags: Marks, note?: Vector3) {
    const actor = this.actor;
    if (!actor) {
      return;
    }
    const d = actor.base.cf.Position.sub(pos).Magnitude;
    const time = Workspace.GetServerTimeNow();
    if (time - this.last < (d > 155 ? 0.18 : 1 / 32)) {
      return;
    }
    this.last = time;
    const calm = (actor.isAngel ? flags.Feather : flags.Petal) === true;
    const active = actor.isAngel ? phase(time) === 'Watch' : note !== undefined;
    const here = pos.add(new Vector3(0, 1.42, 0));
    pose(actor, time, note ?? here, calm, active);
    this.choir.forEach((f, i) => {
      sing(f, i, time, here, calm, note);
    });
  }
}
