import { framing } from 'game/shared/road/Framing';
import type { Personal, Phase } from 'game/shared/road/Journey';
import { stopAt, type StopSample } from 'game/shared/road/Stop';
import { GuiService, RunService, VRService, Workspace } from '@rbxts/services';
import { ROAD } from 'game/shared/Config';
import { smooth } from 'game/shared/road/Ascent';
import { fenceShot, finalShot } from './LastLook';

import { rim } from 'game/shared/road/Hills';
import { Awakening } from './Awakening';

export class Lens {
  intro?: Awakening;
  private freeAngle?: number;
  private phase?: Phase;
  full = false;

  observing() {
    return this.phase === 'vista' && !VRService.VREnabled;
  }

  update(cam: Camera, s: Personal, root: BasePart, crossing?: StopSample) {
    this.full = false;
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
    const steady = GuiService.ReducedMotionEnabled || VRService.VREnabled;
    if (s.phase === 'bench' || s.phase === 'boarding') {
      // Buscar el autobús por el carril de llegada y volver antes de cerrar los ojos.
      const t = (Workspace.GetServerTimeNow() - (s.stopAt ?? 0)) / ROAD.stop.wait;
      const scan = steady || s.phase !== 'bench' ? 0 : smooth((t - 0.08) / 0.36) * smooth((0.96 - t) / 0.34);
      const seat = stopAt(0).origin;
      const view = seat
        .mul(new CFrame(0, 1.64, -0.36 - 0.07 * scan))
        .mul(CFrame.Angles(0, 0.6 * scan, 0))
        .mul(CFrame.Angles(-0.25 + 0.16 * scan, 0, 0));
      cam.CameraType = Enum.CameraType.Scriptable;
      cam.CFrame = view;
      cam.Focus = view.mul(new CFrame(0, 0, -12));
      return true;
    }
    if (crossing) {
      this.freeAngle ??= cam.FieldOfView;
      // Tras el rebote, buscar el coche por la calzada antes de probar los brazos.
      const f = crossing.frame;
      const stunned = steady ? 0 : smooth((f - 122) / 17) * smooth((169 - f) / 19);
      cam.CameraType = Enum.CameraType.Scriptable;
      cam.CFrame = crossing.eyes(steady).mul(CFrame.Angles(0, 0.18 * stunned, 0));
      cam.FieldOfView = this.freeAngle - math.min(4, this.freeAngle * 0.06) * stunned;
      cam.Focus = cam.CFrame.mul(new CFrame(0, 0, -6));
      return true;
    }
    const edge = s.phase === 'overlook' || s.phase === 'done';
    const start = edge ? s.overlookAt : s.phase === 'doubt' ? s.doubtAt : undefined;
    if (start !== undefined && !VRService.VREnabled) {
      this.freeAngle ??= cam.FieldOfView;
      const time = math.clamp(Workspace.GetServerTimeNow() - start, 0, edge ? ROAD.overlook : ROAD.doubt);
      const ratio = cam.ViewportSize.X / math.max(1, cam.ViewportSize.Y);
      const narrow = math.clamp((1.42 - ratio) / 0.87, 0, 1);
      const still = GuiService.ReducedMotionEnabled;
      const shot = edge
        ? finalShot(root.Position, time, narrow, still)
        : fenceShot(root.Position, time, narrow, still, this.freeAngle);
      this.full = shot.full;
      cam.CameraType = Enum.CameraType.Scriptable;
      cam.CFrame = shot.cf;
      cam.Focus = new CFrame(shot.target);
      cam.FieldOfView = shot.fov;
      return true;
    }
    const shot = this.observing() ? framing.wall : undefined;
    const eye = root.Position.add(new Vector3(0, 1.6, 0));
    if (shot) {
      this.freeAngle ??= cam.FieldOfView;
      cam.CameraType = Enum.CameraType.Scriptable;
      cam.FieldOfView = shot.vertical;
      cam.CFrame = CFrame.lookAt(shot.origin, shot.origin.add(shot.look));
      if (s.vistaAt !== undefined && !GuiService.ReducedMotionEnabled) {
        // Del asfalto a la puerta. La última composición es la de la foto 34.
        const t = smooth((Workspace.GetServerTimeNow() - s.vistaAt) / (ROAD.reveal * 0.84));
        cam.CFrame = cam.CFrame.mul(new CFrame(0, -4 * (1 - t), 9 * (1 - t))).mul(
          CFrame.Angles(-0.19 * (1 - t), 0, 0),
        );
      }
      cam.Focus = cam.CFrame.mul(new CFrame(0, 0, -5));
      return true;
    }
    if (this.freeAngle !== undefined) {
      cam.FieldOfView = this.freeAngle;
      cam.CameraType = Enum.CameraType.Custom;
      this.freeAngle = undefined;
    }
    // El último tramo de huellas se dirige al este. Dar la orientación
    // inicial una vez y dejar la mirada libre desde el primer paso.
    if (before === undefined && s.cp === 12 && RunService.IsStudio() && !VRService.VREnabled) {
      cam.CFrame = CFrame.lookAt(eye, rim);
      cam.Focus = cam.CFrame.mul(new CFrame(0, 0, -5));
    }
    if (before !== s.phase && (before === 'impact' || before === 'crest' || before === 'vista')) {
      const pitch = before === 'vista' ? 0.27 : -0.06;
      cam.CFrame = CFrame.lookAt(eye, eye.add(new Vector3(0, pitch, -1)));
      cam.Focus = cam.CFrame.mul(new CFrame(0, 0, -5));
    }
    return false;
  }
}
