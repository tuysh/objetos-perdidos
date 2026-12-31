// Mantener R, Y o el botón táctil y soltar. En mando y móvil se apunta con el centro de la vista.
import { ContextActionService, Players, TweenService, UserInputService, Workspace } from '@rbxts/services';
import { InputModeChanged } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { hasMod } from 'game/client/Mode';
import { Remotes } from 'game/shared/Remotes';
import { onPlayerChanged, onWorldChanged, readPlayer, readWorld } from 'game/shared/WorldState';

const ACTION_NAME = 'EcoBarkHold';
const MIN_HOLD = 0.5;
const MAX_RAY_DIST = 200;

function available() {
  const humanoid = Players.LocalPlayer.Character?.FindFirstChildOfClass('Humanoid');
  return (
    readWorld('Phase') === 'Night' &&
    !Ui.isModalOpen() &&
    readPlayer(Players.LocalPlayer, 'EcoReady') === true &&
    !hasMod('SinEco') &&
    humanoid !== undefined &&
    humanoid.Health > 0 &&
    !UserInputService.GetFocusedTextBox()
  );
}

function cancelOnInterrupt(cancel: () => void) {
  UserInputService.WindowFocusReleased.Connect(cancel);
  Players.LocalPlayer.CharacterRemoving.Connect(cancel);
  onWorldChanged('Phase', cancel);
  onPlayerChanged(Players.LocalPlayer, 'EcoReady', cancel);
  Ui.ModalChanged.connect((open) => {
    if (open) cancel();
  });
}

export function startBarkInput() {
  let pressed: Enum.KeyCode | undefined;
  let start = 0;
  const reset = () => {
    pressed = undefined;
  };
  cancelOnInterrupt(reset);
  InputModeChanged.connect((mode) => {
    if (pressed !== undefined && mode !== (pressed === Enum.KeyCode.ButtonY ? 'gamepad' : 'keyboard'))
      reset();
  });
  ContextActionService.BindAction(
    ACTION_NAME,
    (_actionName, state, input) => {
      if (state === Enum.UserInputState.Begin && available()) {
        start = os.clock();
        pressed = input.KeyCode;
        return Enum.ContextActionResult.Sink;
      }
      if (state === Enum.UserInputState.Cancel) reset();
      if (pressed === undefined || pressed !== input.KeyCode) return Enum.ContextActionResult.Pass;
      if (state === Enum.UserInputState.End) {
        reset();
        if (os.clock() - start >= MIN_HOLD && available()) castBark(input.KeyCode === Enum.KeyCode.ButtonY);
        return Enum.ContextActionResult.Sink;
      }
      return Enum.ContextActionResult.Pass;
    },
    false,
    Enum.KeyCode.R,
    Enum.KeyCode.ButtonY,
  );
}

export function bindTouchBark(button: TextButton) {
  const progress = Ui.make(
    'Frame',
    {
      Name: 'Hold',
      Position: new UDim2(0, 0, 1, -4),
      Size: UDim2.fromOffset(0, 4),
      BackgroundColor3: Colors.plum,
      BorderSizePixel: 0,
      Interactable: false,
    },
    button,
  );
  Ui.round(progress, 2);
  let finger: InputObject | undefined;
  let start = 0;
  let fill: Tween | undefined;
  let release: RBXScriptConnection | undefined;
  const finish = (commit = false) => {
    if (!finger) return;
    finger = undefined;
    release?.Disconnect();
    fill?.Cancel();
    progress.Size = UDim2.fromOffset(0, 4);
    if (commit && button.Visible && os.clock() - start >= MIN_HOLD && available()) castBark(true);
  };
  cancelOnInterrupt(() => finish());
  InputModeChanged.connect((mode) => {
    if (mode !== 'touch') finish();
  });
  button.InputBegan.Connect((input) => {
    if (input.UserInputType !== Enum.UserInputType.Touch || finger || !button.Visible || !available()) return;
    finger = input;
    start = os.clock();
    release = input.GetPropertyChangedSignal('UserInputState').Connect(() => {
      if (finger !== input) return;
      if (input.UserInputState === Enum.UserInputState.Cancel) finish();
      if (input.UserInputState === Enum.UserInputState.End) finish(true);
    });
    fill = TweenService.Create(progress, new TweenInfo(MIN_HOLD, Enum.EasingStyle.Linear), {
      Size: new UDim2(1, 0, 0, 4),
    });
    fill.Play();
  });
  UserInputService.InputEnded.Connect((input) => {
    if (input === finger) finish(input.UserInputState !== Enum.UserInputState.Cancel);
  });
}

function castBark(center: boolean) {
  const camera = Workspace.CurrentCamera;
  if (!camera) return;
  const point = center ? camera.ViewportSize.mul(0.5) : UserInputService.GetMouseLocation();
  const ray = camera.ViewportPointToRay(point.X, point.Y);
  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  const char = Players.LocalPlayer.Character;
  if (char) params.FilterDescendantsInstances = [char];
  const result = Workspace.Raycast(ray.Origin, ray.Direction.mul(MAX_RAY_DIST), params);
  const target = result ? result.Position : ray.Origin.add(ray.Direction.mul(50));
  Remotes.EcoBark.fireServer(target.X, target.Y, target.Z);
}
