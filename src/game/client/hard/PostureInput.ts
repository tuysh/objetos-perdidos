// La velocidad la decide el servidor. La C del teclado ya abre el álbum.
import { ContextActionService, Players, TweenService, UserInputService } from '@rbxts/services';
import { type InputMode, InputModeChanged } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Remotes } from 'game/shared/Remotes';
import { TouchActions } from './TouchActions';

const CROUCH_CAMERA_OFFSET = new Vector3(0, -0.6, 0);
const CAMERA_TWEEN_SECONDS = 0.15;

function available() {
  const humanoid = Players.LocalPlayer.Character?.FindFirstChildOfClass('Humanoid');
  return (
    humanoid !== undefined &&
    humanoid.Health > 0 &&
    !Ui.isModalOpen() &&
    !UserInputService.GetFocusedTextBox()
  );
}

class PostureInput {
  private crouching = false;
  private sprinting = false;
  private sprintSource?: InputMode;
  private cameraTween?: Tween;
  private touch?: TouchActions;

  start() {
    ContextActionService.BindAction(
      'HardCrouch',
      (_name, state) => this.onCrouch(state),
      false,
      Enum.KeyCode.LeftControl,
      Enum.KeyCode.ButtonR3,
    );
    ContextActionService.BindAction(
      'HardSprint',
      (_name, state, input) => this.onSprint(state, input.KeyCode === Enum.KeyCode.ButtonL3),
      false,
      Enum.KeyCode.LeftShift,
      Enum.KeyCode.ButtonL3,
    );
    ContextActionService.BindAction(
      'HardLamp',
      (_name, state) => this.onLamp(state),
      false,
      Enum.KeyCode.L,
      Enum.KeyCode.ButtonSelect,
    );
    Players.LocalPlayer.CharacterAdded.Connect(() => {
      this.cameraTween?.Cancel();
      this.crouching = false;
      this.sprinting = false;
      this.touch?.posture(false, false);
    });
    UserInputService.WindowFocusReleased.Connect(() => this.stopSprint());
    InputModeChanged.connect((mode) => {
      if (mode !== this.sprintSource) this.stopSprint();
    });
    Ui.ModalChanged.connect((open) => {
      if (open) this.stopSprint();
    });
    this.touch = new TouchActions(
      () => this.onCrouch(Enum.UserInputState.Begin, true),
      () => this.onSprint(Enum.UserInputState.Begin, true, true),
      () => this.onLamp(Enum.UserInputState.Begin),
    );
  }

  private onCrouch(state: Enum.UserInputState, touch = false): Enum.ContextActionResult {
    if (state !== Enum.UserInputState.Begin || !available()) return Enum.ContextActionResult.Pass;
    this.crouching = !this.crouching;
    if (touch && this.crouching) this.sprinting = false;
    this.sendPosture();
    this.moveCamera();
    return Enum.ContextActionResult.Sink;
  }

  // En el teclado se mantiene Mayús. L3 y el botón táctil alternan.
  private onSprint(state: Enum.UserInputState, toggle: boolean, touch = false): Enum.ContextActionResult {
    if (state === Enum.UserInputState.Cancel || (state === Enum.UserInputState.End && !toggle)) {
      this.stopSprint();
      return Enum.ContextActionResult.Sink;
    }
    if (state !== Enum.UserInputState.Begin || !available()) return Enum.ContextActionResult.Pass;
    if (touch && this.crouching) {
      this.crouching = false;
      this.moveCamera();
    }
    this.sprintSource = touch ? 'touch' : toggle ? 'gamepad' : 'keyboard';
    this.sprinting = toggle ? !this.sprinting : true;
    this.sendPosture();
    return Enum.ContextActionResult.Sink;
  }

  private stopSprint() {
    if (!this.sprinting) return;
    this.sprinting = false;
    this.sendPosture();
  }

  private onLamp(state: Enum.UserInputState): Enum.ContextActionResult {
    if (state !== Enum.UserInputState.Begin || !available()) return Enum.ContextActionResult.Pass;
    Remotes.ToggleLamp.fireServer();
    return Enum.ContextActionResult.Sink;
  }

  private sendPosture() {
    this.touch?.posture(this.crouching, this.sprinting);
    Remotes.Posture.fireServer(this.crouching, this.sprinting);
  }

  private moveCamera() {
    const humanoid = Players.LocalPlayer.Character?.FindFirstChildOfClass('Humanoid');
    if (!humanoid) return;
    const goal = this.crouching ? CROUCH_CAMERA_OFFSET : Vector3.zero;
    this.cameraTween?.Cancel();
    if (Ui.reducedMotion()) {
      humanoid.CameraOffset = goal;
      return;
    }
    this.cameraTween = TweenService.Create(humanoid, new TweenInfo(CAMERA_TWEEN_SECONDS), {
      CameraOffset: goal,
    });
    this.cameraTween.Play();
  }
}

export function startPostureInput() {
  new PostureInput().start();
}
