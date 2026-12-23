// Solo los ojos próximos necesitan párpados articulados. Están fuera del modelo
// replicado y se descartan al salir de la sala o de la zona de streaming.
import { Workspace } from '@rbxts/services';
import { eye, type GlassEye } from 'game/shared/appearances/dream/GlassEye';
import { ivory } from 'game/shared/appearances/dream/Porcelain';
import { Stage } from 'game/shared/appearances/dream/Stage';
import type { Mood } from 'game/shared/appearances/dream/Witness';
import { follow } from './Gaze';

const limit = 6;
const rankInterval = 0.16;
const maxDistance = 83;
const rosy = Color3.fromRGB(165, 93, 78);
const faded = Color3.fromRGB(137, 87, 81);
interface Socket {
  p: BasePart;
  mood: Mood;
  offset: number;
  r: number;
  weight: number;
  desired?: 'Close' | 'Small';
  active?: {
    level: 'Close' | 'Small';
    model: Model;
    rest: CFrame;
    gaze: GlassEye;
    next: number;
    shut: number;
  };
}

function restore(socket: Socket) {
  if (!socket.active) {
    return;
  }
  socket.active.model.Destroy();
  socket.active = undefined;
  for (const part of socket.p.Parent?.GetChildren() ?? []) {
    if (part.IsA('BasePart')) {
      part.Transparency = 0;
    }
  }
}

function wake(socket: Socket, level: 'Close' | 'Small') {
  const { p, mood, r } = socket;
  const layer = new Stage('Field', p.CFrame, {}, 0, 0);
  const membrane = mood === 'Petal' ? rosy : faded;
  const skin = mood === 'Cloud' || mood === 'Mask' ? ivory : membrane;
  const gaze = eye(layer, r, skin, mood === 'Echo' || mood === 'Portrait', level === 'Small');
  layer.model.Name = 'Awake';
  layer.model.WorldPivot = p.CFrame;
  restore(socket);
  for (const part of p.Parent?.GetChildren() ?? []) {
    if (part.IsA('BasePart')) {
      part.Transparency = 1;
    }
  }
  layer.model.Parent = Workspace;
  socket.active = { model: layer.model, rest: p.CFrame, gaze, next: 0, shut: -1, level };
}

function react(socket: Socket, time: number, target: Vector3) {
  const { p, active, offset, mood, weight } = socket;
  if (!active || time < active.next) {
    return;
  }
  active.next = time + (weight > 0.015 ? 1 / 30 : 1 / 15);
  // Las costuras y la mirada de Eco siguen el mismo hueso.
  if (active.rest !== p.CFrame) {
    active.model.PivotTo(p.CFrame);
    active.rest = p.CFrame;
  }
  const t = time + offset;
  const slow = mood === 'Cloud';
  const interval = mood === 'Mask' ? 13.14 : 5.26 + offset * 0.105;
  const rhythm = slow ? 10.22 : interval;
  const phase = t % rhythm;
  const shut = math.clamp(1.34 - math.abs(phase - rhythm * 0.73) * (slow ? 2.1 : 6.2), 0, 1);
  // El ojo se fija un momento al lado de la cara. Las parejas comparten el mismo instante.
  const drift = t % 2.73 < 0.19 ? 0.099 : 0;
  const focus = target.add(p.CFrame.XVector.mul(drift * target.sub(p.CFrame.Position).Magnitude));
  const dilation = math.clamp(0.24 + math.min(0.526, 4.6 * weight) + 0.144 * math.sin(t * 1.66), 0, 1);
  follow(active.gaze, p.CFrame, focus, shut, dilation, active.shut !== shut);
  active.shut = shut;
}

export class Observer {
  private readonly watchers = new Map<BasePart, Socket>();
  private readonly near: Socket[] = [];
  private next = 0;

  clear() {
    for (const [, socket] of this.watchers) {
      restore(socket);
    }
    this.watchers.clear();
    this.near.clear();
    this.next = 0;
  }

  notice(p: BasePart) {
    if (p.Name !== 'Optic' || this.watchers.has(p)) {
      return;
    }
    const r = p.GetAttribute('Radius');
    const mood = p.GetAttribute('Mood') as Mood | undefined;
    if (!typeIs(r, 'number') || !mood) {
      return;
    }
    const shared = mood === 'Echo' ? 1.21 : 2.51;
    const offset =
      mood === 'Echo' || mood === 'Cloud' ? shared : math.abs(p.CFrame.X * 0.711 + p.CFrame.Z * 1.33) % 5.79;
    this.watchers.set(p, { p, mood, r, offset, weight: 0 });
    this.next = 0;
  }

  remove(p: Instance) {
    if (p.Name !== 'Optic' || !p.IsA('BasePart')) {
      return;
    }
    const socket = this.watchers.get(p);
    if (!socket) {
      return;
    }
    restore(socket);
    this.watchers.delete(p);
    this.next = 0;
  }

  private rank(view: Vector3) {
    this.near.clear();
    for (const [, s] of this.watchers) {
      s.desired = undefined;
      const ray = s.p.CFrame.PointToObjectSpace(view);
      const d = math.max(1, ray.Magnitude);
      if (ray.Z < -s.r || d > math.max(maxDistance, 96 * s.r)) {
        continue;
      }
      s.weight = (s.r / d) * (s.active ? 1.16 : 1);
      if (s.weight < 0.008) {
        continue;
      }
      this.near.push(s);
    }
    this.near.sort((a, b) => a.weight > b.weight);
    let detailed = 0;
    for (let i = 0; i < math.min(limit, this.near.size()); i++) {
      const s = this.near[i];
      const close = s.weight > (s.active?.level === 'Close' ? 0.035 : 0.049) && detailed < 2;
      if (close) {
        detailed++;
      }
      s.desired = close ? 'Close' : 'Small';
    }
    for (const [, s] of this.watchers) {
      if (!s.desired || (s.active?.level === 'Close' && s.desired === 'Small')) {
        restore(s);
      }
    }
  }

  update(time: number, view: Vector3, target: Vector3) {
    if (time >= this.next) {
      this.next = time + rankInterval;
      this.rank(view);
    }
    let created = false;
    for (const s of this.near) {
      if (!s.desired) {
        break;
      }
      if (!created && s.active?.level !== s.desired) {
        wake(s, s.desired);
        created = true;
      }
      react(s, time, target);
    }
  }
}
