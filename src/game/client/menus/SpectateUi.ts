// Espectador (docs/diseno-loop.md, secciones 9 y 12): quien muere de noche duerme hasta el
// amanecer y quien abrió todas sus grietas se queda mirando. La cámara sigue a los que siguen
// vivos o, si no hay nadie, mira el refugio desde arriba.
//   Ver a otro: el botón · Q / E · LB / RB con mando
import { ContextActionService, Players, Workspace } from '@rbxts/services';
import { isTenFoot, rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { SystemLines } from 'game/shared/story/SystemLines';
import { onPlayerChanged, readPlayer } from 'game/shared/WorldState';

const COPY = SystemLines.spectate;
const REFUGE_CAMERA_OFFSET = new Vector3(40, 50, 40);

function aliveOtherPlayers(localPlayer: Player): Player[] {
  const list: Player[] = [];
  for (const candidate of Players.GetPlayers()) {
    if (candidate === localPlayer) {
      continue;
    }
    const humanoid = candidate.Character?.FindFirstChildOfClass('Humanoid');
    if (humanoid && humanoid.Health > 0) {
      list.push(candidate);
    }
  }
  return list;
}

export function startSpectateUi() {
  const player = Players.LocalPlayer;
  const gui = Ui.screenGui('SpectateUi');
  gui.DisplayOrder = 100;

  const frame = Ui.card(
    {
      Size: UDim2.fromOffset(440, 104),
      Position: new UDim2(0.5, 0, 1, isTenFoot() ? -24 : -18),
      AnchorPoint: new Vector2(0.5, 1),
      BackgroundColor3: Colors.night,
      Visible: false,
    },
    gui,
  );
  Ui.fitToScreen(frame);

  const statusText = Ui.label(
    {
      Size: new UDim2(1, -24, 0, 30),
      Position: UDim2.fromOffset(12, 10),
      FontFace: Fonts.title,
      TextColor3: Colors.moon,
    },
    frame,
  );

  const watchingText = Ui.label(
    {
      Size: new UDim2(1, -24, 0, 16),
      Position: UDim2.fromOffset(12, 40),
      TextColor3: Colors.lavender,
    },
    frame,
  );

  let targetIndex = 0;

  const followCurrentTarget = () => {
    const camera = Workspace.CurrentCamera;
    if (!camera) {
      return;
    }

    const targets = aliveOtherPlayers(player);
    const count = targets.size();
    if (count === 0) {
      camera.CameraType = Enum.CameraType.Scriptable;
      camera.CFrame = CFrame.lookAt(
        Config.REFUGE_CENTER.add(REFUGE_CAMERA_OFFSET),
        Config.REFUGE_CENTER,
      );
      watchingText.Text = '';
      return;
    }

    targetIndex = ((targetIndex % count) + count) % count;
    const targetPlayer = targets[targetIndex];
    const humanoid = targetPlayer.Character?.FindFirstChildOfClass('Humanoid');
    camera.CameraType = Enum.CameraType.Custom;
    if (humanoid) {
      camera.CameraSubject = humanoid;
    }
    watchingText.Text = targetPlayer.DisplayName;
  };

  const stepTarget = (direction: number) => {
    targetIndex += direction;
    followCurrentTarget();
  };

  const nextButton = Ui.button(
    COPY.next,
    {
      Size: UDim2.fromOffset(170, 38),
      Position: new UDim2(0.5, 0, 1, -10),
      AnchorPoint: new Vector2(0.5, 1),
      BackgroundColor3: Colors.lavender,
    },
    frame,
    () => {
      return stepTarget(1);
    },
  );
  Ui.glyphHint(nextButton, Enum.KeyCode.E, Enum.KeyCode.ButtonR1);
  Ui.glyph(
    Enum.KeyCode.Q,
    Enum.KeyCode.ButtonL1,
    {
      Size: UDim2.fromOffset(0, 22),
      Position: new UDim2(0, -8, 0.5, 0),
      AnchorPoint: new Vector2(1, 0.5),
      ZIndex: 5,
    },
    nextButton,
  );

  const updateSpectateState = () => {
    const mode = readPlayer(player, 'Spectating');
    frame.Visible = mode !== undefined;

    if (mode !== undefined) {
      statusText.Text = mode === 'out' ? COPY.out : COPY.night;
      followCurrentTarget();
      ContextActionService.BindActionAtPriority(
        'SpectateNext',
        (_action, state, input) => {
          if (Ui.isModalOpen()) {
            return Enum.ContextActionResult.Pass;
          }
          if (state === Enum.UserInputState.Begin) {
            rumble(0.12, 0.035, false);
            const isPrevious =
              input.KeyCode === Enum.KeyCode.Q ||
              input.KeyCode === Enum.KeyCode.ButtonL1;
            stepTarget(isPrevious ? -1 : 1);
          }
          return Enum.ContextActionResult.Sink;
        },
        false,
        2500,
        Enum.KeyCode.Q,
        Enum.KeyCode.E,
        Enum.KeyCode.ButtonL1,
        Enum.KeyCode.ButtonR1,
      );
    } else {
      ContextActionService.UnbindAction('SpectateNext');
      const camera = Workspace.CurrentCamera;
      if (camera) {
        camera.CameraType = Enum.CameraType.Custom;
        const humanoid = player.Character?.FindFirstChildOfClass('Humanoid');
        if (humanoid) {
          camera.CameraSubject = humanoid;
        }
      }
    }
  };

  onPlayerChanged(player, 'Spectating', updateSpectateState);
  player.CharacterAdded.Connect(() => {
    task.defer(updateSpectateState);
  });

  // Si el que miras muere, pasa al siguiente
  task.spawn(() => {
    while (true) {
      task.wait(2);
      if (readPlayer(player, 'Spectating') !== undefined) {
        const subject = Workspace.CurrentCamera?.CameraSubject;
        if (!subject || !subject.IsA('Humanoid') || subject.Health <= 0) {
          followCurrentTarget();
        }
      }
    }
  });

  updateSpectateState();
}
