import { GuiService, VRService } from '@rbxts/services';
import { framing } from 'game/shared/road/Framing';
import type { Personal, Phase } from 'game/shared/road/Journey';
import { stopAt, type StopSample } from 'game/shared/road/Stop';
import { road } from 'game/shared/road/Route';

import { Awakening } from './Awakening';

type Shot = (typeof framing)[keyof typeof framing];

// La vista del prado ya se exporta con apertura vertical. En las vistas
// horizontales conservamos el alto de la toma al superar la proporción 16:9.
function vertical(shot: Shot, size: Vector2) {
  if ('vertical' in shot) return shot.vertical;
  const ratio = math.min(16 / 9, math.max(0.5, size.X / math.max(size.Y, 1)));
  const halfWidth = math.tan(math.rad(shot.horizontal) / 2);
  return math.min(120, math.deg(2 * math.atan(halfWidth / ratio)));
}

interface Insert {
  shot: Shot;
  start: number;
  anchor: Vector3;
  previous?: CFrame;
}

export class Lens {
  intro?: Awakening;
  private freeAngle?: number;
  private phase?: Phase;
  private insert?: Insert;
  private readonly curve = road(2480).Position;
  private requested = false;

  // La cámara 34 se ofrece a cada jugador en la curva que sigue a la
  // persecución. Solo cambia su punto de vista, nunca su posición.
  canObserve(s: Personal, pos: Vector3) {
    return s.phase === 'walk' && s.cp === 7 && pos.sub(this.curve).Magnitude <= 29;
  }

  observe() {
    this.requested = true;
  }

  observing() {
    return this.insert?.shot === framing.wall;
  }

  private choose(cam: Camera, s: Personal, pos: Vector3, now: number) {
    if (s.phase !== 'walk') this.insert = undefined;
    if (this.requested) {
      this.requested = false;
      if (this.observing()) return;
      if (this.canObserve(s, pos)) {
        this.insert = { shot: framing.wall, start: now, anchor: pos, previous: cam.CFrame };
      }
    }
    if (this.insert) {
      const { anchor, shot, start } = this.insert;
      const delta = pos.sub(anchor);
      const moved = delta.X ** 2 + delta.Z ** 2 > 0.5;
      const duration = 6;
      if (!moved && now - start < duration) return shot;
    }
  }

  update(cam: Camera, s: Personal, root: BasePart, now: number, crossing?: StopSample) {
    const before = this.phase;
    this.phase = s.phase;
    if (s.introAt !== undefined) {
      this.freeAngle ??= cam.FieldOfView;
      this.intro ??= new Awakening();
      this.intro.update(cam, s, root, this.freeAngle);
      return true;
    }
    if (this.intro) {
      this.intro.destroy();
      this.intro = undefined;
    }
    if (s.phase === 'bench' || s.phase === 'boarding') {
      // Desde el asiento se ve el carril, con las rodillas en primer plano.
      const seat = stopAt(0).origin;
      const view = seat.mul(new CFrame(0, 1.64, -0.36)).mul(CFrame.Angles(-0.25, 0, 0));
      cam.CameraType = Enum.CameraType.Scriptable;
      cam.CFrame = view;
      cam.Focus = view.mul(new CFrame(0, 0, -12));
      return true;
    }
    if (crossing) {
      cam.CameraType = Enum.CameraType.Scriptable;
      cam.CFrame = crossing.eyes(GuiService.ReducedMotionEnabled || VRService.VREnabled);
      cam.Focus = cam.CFrame.mul(new CFrame(0, 0, -6));
      return true;
    }
    const shot = this.choose(cam, s, root.Position, now);
    const eye = root.Position.add(new Vector3(0, 1.6, 0));
    if (shot) {
      this.freeAngle ??= cam.FieldOfView;
      cam.CameraType = Enum.CameraType.Scriptable;
      cam.FieldOfView = vertical(shot, cam.ViewportSize);
      cam.CFrame = CFrame.lookAt(shot.origin, shot.origin.add(shot.look));
      cam.Focus = cam.CFrame.mul(new CFrame(0, 0, -5));
      return true;
    }
    if (this.freeAngle !== undefined) {
      cam.FieldOfView = this.freeAngle;
      cam.CameraType = Enum.CameraType.Custom;
      this.freeAngle = undefined;
      if (this.insert?.previous) cam.CFrame = this.insert.previous;
      else if (this.insert) cam.CFrame = CFrame.lookAt(eye, eye.add(this.insert.shot.look));
      this.insert = undefined;
    }
    if (before !== s.phase && (before === 'impact' || before === 'climb' || s.phase === 'climb')) {
      const look = s.phase === 'climb' ? new Vector3(0, 1.4, -1) : new Vector3(0, -0.06, -1);
      cam.CFrame = CFrame.lookAt(eye, eye.add(look));
    }
    return false;
  }
}
