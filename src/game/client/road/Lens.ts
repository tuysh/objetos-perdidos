import { framing } from 'game/shared/road/Framing';
import type { Personal, Phase } from 'game/shared/road/Journey';
import { road, roomOffset } from 'game/shared/road/Route';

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

// Las vistas del tablero y del despertar solo duran el sonido y el fundido.
// Al caminar se recupera inmediatamente el control, incluso si cambia la fase.
export class Lens {
  private freeAngle?: number;
  private phase?: Phase;
  private insert?: Insert;
  private motor = false;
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

  ignition() {
    this.motor = true;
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
    if (s.phase === 'walk' && (this.phase === 'bed' || this.phase === 'room') && s.cp === 0) {
      this.insert = { shot: framing.wake, start: now, anchor: pos };
    }
    if (this.motor) {
      this.motor = false;
      if (s.phase === 'walk' && pos.sub(framing.ignition.origin).Magnitude < 15) {
        this.insert = {
          shot: framing.ignition,
          start: now,
          anchor: pos,
          previous: this.insert?.previous ?? cam.CFrame,
        };
      }
    }
    if (this.insert) {
      const { anchor, shot, start } = this.insert;
      const delta = pos.sub(anchor);
      const moved = delta.X ** 2 + delta.Z ** 2 > 0.5;
      const duration = shot === framing.wall ? 6 : shot === framing.wake ? 2.15 : 1.45;
      if (!moved && now - start < duration) return shot;
    }
    if (s.phase === 'bed') return framing.clock;
    if (s.phase === 'bench') return framing.bench;
  }

  update(cam: Camera, s: Personal, root: BasePart, now: number) {
    const before = this.phase;
    const shot = this.choose(cam, s, root.Position, now);
    this.phase = s.phase;
    const eye = root.Position.add(new Vector3(0, 1.6, 0));
    if (shot) {
      this.freeAngle ??= cam.FieldOfView;
      const origin = shot === framing.clock ? shot.origin.add(roomOffset(s.slot)) : shot.origin;
      const view = CFrame.lookAt(origin, origin.add(shot.look));
      const fov = vertical(shot, cam.ViewportSize);
      let blend = 0;
      if (this.insert?.shot === framing.wake) {
        const t = math.clamp((now - this.insert.start - 1.1) / 1.05, 0, 1);
        blend = t * t * (3 - 2 * t);
      }
      cam.CameraType = Enum.CameraType.Scriptable;
      cam.FieldOfView = fov + (this.freeAngle - fov) * blend;
      cam.CFrame = view.add(eye.sub(origin).mul(blend));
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
    if (
      before !== s.phase &&
      (before === 'bed' ||
        before === 'bench' ||
        before === 'room' ||
        before === 'climb' ||
        s.phase === 'climb')
    ) {
      const look = s.phase === 'climb' ? new Vector3(0, 1.4, -1) : new Vector3(0, -0.06, -1);
      cam.CFrame = CFrame.lookAt(eye, eye.add(look));
    }
    return false;
  }
}
