// Entrada de cliente para el comando de ladrido de Eco en el modo difícil (client/hard/):
// Mantener R o ButtonY durante 0.5 s de noche con Eco vivo y sin menú modal.
// Al soltar, proyecta un rayo al cursor/centro y envía la posición a Remotes.EcoBark.
import { ContextActionService, Players, UserInputService, Workspace } from '@rbxts/services';
import { inputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Remotes } from 'game/shared/Remotes';
import { readWorld } from 'game/shared/WorldState';

const ACTION_NAME = 'EcoBarkHold';
const MIN_HOLD = 0.5;
const MAX_RAY_DIST = 200;

export function startBarkInput() {
  let holdStart: number | undefined;

  ContextActionService.BindAction(
    ACTION_NAME,
    (_actionName, state, _input) => {
      // Solo de noche y sin modal
      if (readWorld('Phase') !== 'Night' || Ui.isModalOpen()) {
        holdStart = undefined;
        return Enum.ContextActionResult.Pass;
      }

      if (state === Enum.UserInputState.Begin) {
        holdStart = os.clock();
        return Enum.ContextActionResult.Sink;
      }

      if (state === Enum.UserInputState.End) {
        if (holdStart !== undefined && os.clock() - holdStart >= MIN_HOLD) {
          holdStart = undefined;
          castBark();
          return Enum.ContextActionResult.Sink;
        }
        holdStart = undefined;
        return Enum.ContextActionResult.Pass;
      }

      if (state === Enum.UserInputState.Cancel) {
        holdStart = undefined;
      }
      return Enum.ContextActionResult.Pass;
    },
    false,
    Enum.KeyCode.R,
    Enum.KeyCode.ButtonY,
  );
}

function castBark() {
  const camera = Workspace.CurrentCamera;
  if (!camera) {
    return;
  }

  const mousePos =
    inputMode() === 'gamepad'
      ? new Vector2(camera.ViewportSize.X / 2, camera.ViewportSize.Y / 2)
      : UserInputService.GetMouseLocation();
  const unitRay = camera.ViewportPointToRay(mousePos.X, mousePos.Y);

  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  const char = Players.LocalPlayer.Character;
  if (char) {
    params.FilterDescendantsInstances = [char];
  }

  const result = Workspace.Raycast(unitRay.Origin, unitRay.Direction.mul(MAX_RAY_DIST), params);
  const target = result ? result.Position : unitRay.Origin.add(unitRay.Direction.mul(50));

  Remotes.EcoBark.fireServer(target.X, target.Y, target.Z);
}
