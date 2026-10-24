// Controles del modo difícil (docs/modo-dificil.md, sección 5): agacharse (LeftControl / R3,
// alterna), correr (LeftShift mantenido / L3, alterna) y la lámpara (L / Select). Solo manda
// intenciones al servidor; la velocidad la decide él (PlayerData). La C del teclado es del
// álbum, por eso agacharse no la usa.
import { ContextActionService, Players, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Remotes } from 'game/shared/Remotes';

const CROUCH_CAMERA_OFFSET = new Vector3(0, -0.6, 0);
const CAMERA_TWEEN_SECONDS = 0.15;

class PostureInput {
  private crouching = false;
  private sprinting = false;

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
      (_name, state, input) => this.onSprint(state, input),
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
      // El personaje nuevo nace de pie y sin correr
      this.crouching = false;
      this.sprinting = false;
    });
  }

  private onCrouch(state: Enum.UserInputState): Enum.ContextActionResult {
    if (state !== Enum.UserInputState.Begin || Ui.isModalOpen()) {
      return Enum.ContextActionResult.Pass;
    }
    this.crouching = !this.crouching;
    this.sendPosture();
    this.moveCamera();
    return Enum.ContextActionResult.Sink;
  }

  // En el teclado se corre mientras se mantiene Shift; en el mando, L3 alterna.
  private onSprint(state: Enum.UserInputState, input: InputObject): Enum.ContextActionResult {
    const isGamepad = input.KeyCode === Enum.KeyCode.ButtonL3;
    if (state === Enum.UserInputState.Begin && !Ui.isModalOpen()) {
      this.sprinting = isGamepad ? !this.sprinting : true;
    } else if (state === Enum.UserInputState.End && !isGamepad) {
      this.sprinting = false; // soltar Shift siempre vale, aunque haya un panel abierto
    } else {
      return Enum.ContextActionResult.Pass;
    }
    this.sendPosture();
    return Enum.ContextActionResult.Sink;
  }

  private onLamp(state: Enum.UserInputState): Enum.ContextActionResult {
    if (state !== Enum.UserInputState.Begin || Ui.isModalOpen()) {
      return Enum.ContextActionResult.Pass;
    }
    Remotes.ToggleLamp.fireServer();
    return Enum.ContextActionResult.Sink;
  }

  private sendPosture() {
    Remotes.Posture.fireServer(this.crouching, this.sprinting);
  }

  // Agachado la cámara baja un poco (solo la del jugador local).
  private moveCamera() {
    const humanoid = Players.LocalPlayer.Character?.FindFirstChildOfClass('Humanoid');
    if (!humanoid) {
      return;
    }
    const goal = this.crouching ? CROUCH_CAMERA_OFFSET : Vector3.zero;
    TweenService.Create(humanoid, new TweenInfo(CAMERA_TWEEN_SECONDS), { CameraOffset: goal }).Play();
  }
}

export function startPostureInput() {
  new PostureInput().start();
}
