import { GuiService, Players, VRService } from '@rbxts/services';
import { setPlayerGait } from 'common/client/animation/PlayerAnimation';
import type { Phase } from 'game/shared/road/Journey';
import { Walk } from './Walk';

// Roblox sigue controlando la mirada con ratón, stick y pantalla táctil.
// La marcha solo desplaza los ojos en el espacio local del avatar.
export class FirstPerson {
  private walk?: Walk;
  private subject?: Humanoid;
  private neutral = Vector3.zero;

  start() {
    Players.LocalPlayer.CameraMode = Enum.CameraMode.LockFirstPerson;
    setPlayerGait((root, isLocal) => {
      const walk = new Walk(root);
      if (isLocal) this.walk = walk;
      return walk;
    });
  }

  follow(camera: Camera, root: BasePart, phase: Phase, fixed: boolean) {
    const player = Players.LocalPlayer;
    if (player.CameraMode !== Enum.CameraMode.LockFirstPerson) {
      player.CameraMode = Enum.CameraMode.LockFirstPerson;
    }
    const body = root.Parent?.FindFirstChildOfClass('Humanoid');
    if (this.subject !== body) {
      if (this.subject?.Parent) this.subject.CameraOffset = this.neutral;
      this.subject = body;
      this.neutral = body?.CameraOffset ?? Vector3.zero;
    }
    if (!body) return;
    if (!fixed) {
      if (camera.CameraSubject !== body) camera.CameraSubject = body;
      if (camera.CameraType !== Enum.CameraType.Custom) camera.CameraType = Enum.CameraType.Custom;
    }
    const onFoot = phase === 'walk' || phase === 'room' || phase === 'run';
    const moving =
      !fixed &&
      onFoot &&
      !root.Anchored &&
      body.Health > 0 &&
      !body.Sit &&
      body.FloorMaterial !== Enum.Material.Air &&
      !GuiService.ReducedMotionEnabled &&
      !VRService.VREnabled;
    const target = moving && this.walk?.root === root ? this.neutral.add(this.walk.offset) : this.neutral;
    if (body.CameraOffset !== target) body.CameraOffset = target;
  }
}
