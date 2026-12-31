import { GuiService, Players, RunService, VRService, Workspace } from '@rbxts/services';
import { setPlayerGait } from 'common/client/animation/PlayerAnimation';
import { ROAD } from 'game/shared/Config';
import type { Phase } from 'game/shared/road/Journey';
import { viewpoint, type Gesture } from './ChaseMotion';
import { BodyView } from './BodyView';
import { DriverHands } from './DriverHands';
import type { Take } from './DriverPose';
import { Walk } from './Walk';

// Márgenes del pecho, las paredes y la vertical en la cámara v2.
const CHEST_CLEARANCE = 0.62;
const EYE_RADIUS = 0.3;
const LOOK_DOWN = 0.24;
const START_FADE = math.sin(math.rad(55));
const END_FADE = math.sin(math.rad(75));

interface Adjustment {
  camera: Camera;
  original: CFrame;
  focus: CFrame;
  applied: CFrame;
  appliedFocus: CFrame;
}

export class FirstPerson {
  private walk?: Walk;
  private subject?: Humanoid;
  private adjusted?: Adjustment;
  private readonly view = new BodyView();
  private readonly hands = new DriverHands();
  private readonly walls = new RaycastParams();

  start() {
    Players.LocalPlayer.CameraMode = Enum.CameraMode.LockFirstPerson;
    setPlayerGait((root, isLocal, isR6) => {
      const walk = new Walk(root, isR6);
      if (isLocal) this.walk = walk;
      return walk;
    });
    this.walls.RespectCanCollide = true;
    // El control de movimiento y la cámara de Roblox leen la mirada limpia.
    RunService.BindToRenderStep('RoadEyes', Enum.RenderPriority.Input.Value - 1, () => this.restore());
    Players.LocalPlayer.CharacterRemoving.Connect(() => {
      this.restore();
      this.hands.release();
      this.view.update(undefined, false);
      this.subject = undefined;
      this.walls.FilterDescendantsInstances = [];
      this.walk = undefined;
    });
  }

  private restore() {
    const prior = this.adjusted;
    this.adjusted = undefined;
    if (!prior) return;
    const { camera } = prior;
    if (camera.CFrame === prior.applied) camera.CFrame = prior.original;
    if (camera.Focus === prior.appliedFocus) camera.Focus = prior.focus;
  }

  private frame(camera: Camera, root: BasePart, gait?: Walk) {
    const original = camera.CFrame;
    const down = math.clamp((-original.LookVector.Y - LOOK_DOWN) / (1 - LOOK_DOWN), 0, 1);
    if (down === 0 && (!gait || gait.amount === 0)) return 0;
    const right = original.RightVector;
    const side = new Vector3(right.X, 0, right.Z).Unit;
    const forward = Vector3.yAxis.Cross(side);
    const offset = gait?.offset ?? Vector3.zero;
    let shift = side.mul(offset.X).add(Vector3.yAxis.mul(offset.Y)).sub(forward.mul(offset.Z));
    let chestFade = 0;
    if (down > 0) {
      const torso = root.Parent?.FindFirstChild('UpperTorso') ?? root.Parent?.FindFirstChild('Torso');
      const depth = torso?.IsA('BasePart') ? torso.Size.Z : root.Size.Z;
      const reach = (depth / 2 + CHEST_CLEARANCE) * down * down * (3 - 2 * down);
      shift = shift.add(forward.mul(reach));
      if (shift.Magnitude > 0) {
        const hit = Workspace.Spherecast(original.Position, EYE_RADIUS, shift, this.walls);
        if (hit) {
          chestFade = math.clamp((shift.Magnitude - hit.Distance) / CHEST_CLEARANCE, 0, 1);
          shift = shift.Unit.mul(hit.Distance);
        }
      }
    }
    // Cerca de la vertical se conserva la posición sin forzar el giro.
    const scale = math.clamp((END_FADE - math.abs(original.LookVector.Y)) / (END_FADE - START_FADE), 0, 1);
    let frame = original.add(shift);
    if (gait && scale > 0) frame = frame.mul(CFrame.Angles(gait.pitch * scale, 0, gait.bank * scale));
    this.apply(camera, frame);
    return chestFade;
  }

  private apply(camera: Camera, frame: CFrame) {
    const original = camera.CFrame;
    if (frame !== original) {
      const focus = camera.Focus;
      // El foco debe acompañar a los ojos para que el avatar no gire hacia atrás.
      camera.CFrame = frame;
      camera.Focus = frame.mul(original.ToObjectSpace(focus));
      this.adjusted = { camera, original, focus, applied: camera.CFrame, appliedFocus: camera.Focus };
    }
  }

  follow(
    camera: Camera,
    root: BasePart,
    phase: Phase,
    fixed: boolean,
    take?: Take,
    frame?: number,
    gesture?: Gesture,
    led = false,
    full = false,
  ) {
    const player = Players.LocalPlayer;
    if (player.CameraMode !== Enum.CameraMode.LockFirstPerson) {
      player.CameraMode = Enum.CameraMode.LockFirstPerson;
    }
    const body = root.Parent?.FindFirstChildOfClass('Humanoid');
    if (this.subject !== body) {
      this.subject = body;
      this.walls.FilterDescendantsInstances = body?.Parent ? [body.Parent] : [];
    }
    if (led || full) this.hands.release();
    if (full) {
      this.view.update(player.Character, true, 0, undefined, true);
      return;
    }
    if (led) {
      this.view.update(player.Character, false, 0.8);
      return;
    }
    if (body && !fixed) {
      if (camera.CameraSubject !== body) camera.CameraSubject = body;
      if (camera.CameraType !== Enum.CameraType.Custom) camera.CameraType = Enum.CameraType.Custom;
    }
    if (gesture && !fixed && body && body.Health > 0 && !VRService.VREnabled) {
      if (!GuiService.ReducedMotionEnabled) this.apply(camera, viewpoint(camera.CFrame, gesture));
      if (gesture.kind === 'turn') {
        this.hands.release();
        this.view.update(player.Character, !GuiService.ReducedMotionEnabled);
        return;
      }
      const world = camera.CFrame;
      const arms = this.hands.update(camera, player.Character, {
        ...gesture,
        left: world.mul(gesture.left),
        right: world.mul(gesture.right),
        leftElbow: world.PointToWorldSpace(gesture.leftElbow),
        rightElbow: world.PointToWorldSpace(gesture.rightElbow),
      });
      this.view.update(player.Character, !gesture.fog, 0, arms);
      return;
    }
    const arms = this.hands.update(camera, player.Character, take);
    const onFoot = phase === 'walk' || phase === 'run' || phase === 'warning';
    if (phase === 'bench' || phase === 'boarding' || phase === 'impact') {
      // Al apoyarse, el pecho cruza la mirada. Conservar las manos y los pies.
      this.view.update(player.Character, false, frame !== undefined && frame >= ROAD.stop.ground ? 1 : 0);
      return;
    }
    if (fixed || !onFoot || !body || body.Health <= 0 || body.Sit || VRService.VREnabled) {
      this.view.update(fixed ? player.Character : undefined, fixed, 0, arms);
      return;
    }
    const moving =
      phase !== 'warning' &&
      !root.Anchored &&
      body.FloorMaterial !== Enum.Material.Air &&
      !GuiService.ReducedMotionEnabled;
    const gait = moving && this.walk?.root === root ? this.walk : undefined;
    this.view.update(player.Character, false, this.frame(camera, root, gait));
  }
}
