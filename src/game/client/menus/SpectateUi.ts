// Espectador (docs/diseno-loop.md, secciones 9 y 12): quien muere de noche duerme hasta el
// amanecer y quien abrió todas sus grietas se queda mirando. La cámara sigue a los que siguen
// vivos o, si no hay nadie, mira el refugio desde arriba.
//   Ver a otro: el botón · Q / E · LB / RB con mando
// El servidor avisa con el atributo Spectating del jugador ("night" o "out"; sin él, estás vivo).
import { ContextActionService, Players, Workspace } from '@rbxts/services';
import { isTenFoot, rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { SystemLines } from 'game/shared/story/SystemLines';
import { onPlayerChanged, readPlayer } from 'game/shared/WorldState';

const COPY = SystemLines.spectate;
const REFUGE_CAMERA_OFFSET = new Vector3(40, 50, 40);
const CHECK_TARGET_SECONDS = 2;
const ACTION_PRIORITY = 2500;

function aliveHumanoidOf(player: Player): Humanoid | undefined {
  const humanoid = player.Character?.FindFirstChildOfClass('Humanoid');
  return humanoid && humanoid.Health > 0 ? humanoid : undefined;
}

function otherAlivePlayers(): Player[] {
  return Players.GetPlayers().filter(
    (candidate) => candidate !== Players.LocalPlayer && aliveHumanoidOf(candidate) !== undefined,
  );
}

function isSpectating(): boolean {
  return readPlayer(Players.LocalPlayer, 'Spectating') !== undefined;
}

class SpectateWindow {
  private readonly card: Frame;
  private readonly statusLabel: TextLabel;
  private readonly watchingLabel: TextLabel;
  private readonly nextButton: TextButton;
  private targetIndex = 0;

  constructor() {
    const gui = Ui.screenGui('SpectateUi');
    gui.DisplayOrder = 100;

    this.card = Ui.card(
      {
        Size: UDim2.fromOffset(440, 104),
        Position: new UDim2(0.5, 0, 1, isTenFoot() ? -24 : -18),
        AnchorPoint: new Vector2(0.5, 1),
        BackgroundColor3: Colors.night,
        Visible: false,
      },
      gui,
    );
    Ui.fitToScreen(this.card);

    this.statusLabel = Ui.label(
      {
        Size: new UDim2(1, -24, 0, 30),
        Position: UDim2.fromOffset(12, 10),
        FontFace: Fonts.title,
        TextColor3: Colors.moon,
      },
      this.card,
    );
    this.watchingLabel = Ui.label(
      { Size: new UDim2(1, -24, 0, 16), Position: UDim2.fromOffset(12, 40), TextColor3: Colors.lavender },
      this.card,
    );
    this.nextButton = this.buildNextButton();
  }

  // "Siguiente", con E / RB; a su izquierda, Q / LB para el anterior.
  private buildNextButton(): TextButton {
    const button = Ui.button(
      COPY.next,
      {
        Size: UDim2.fromOffset(170, 38),
        Position: new UDim2(0.5, 0, 1, -10),
        AnchorPoint: new Vector2(0.5, 1),
        BackgroundColor3: Colors.lavender,
      },
      this.card,
      () => this.watchNext(1),
    );
    Ui.glyphHint(button, Enum.KeyCode.E, Enum.KeyCode.ButtonR1);
    Ui.glyph(
      Enum.KeyCode.Q,
      Enum.KeyCode.ButtonL1,
      {
        Size: UDim2.fromOffset(0, 22),
        Position: new UDim2(0, -8, 0.5, 0),
        AnchorPoint: new Vector2(1, 0.5),
        ZIndex: 5,
      },
      button,
    );
    return button;
  }

  start() {
    const player = Players.LocalPlayer;
    onPlayerChanged(player, 'Spectating', () => this.refresh());
    player.CharacterAdded.Connect(() => task.defer(() => this.refresh()));
    task.spawn(() => this.followSomeoneAliveForever());
    this.refresh();
  }

  private refresh() {
    const mode = readPlayer(Players.LocalPlayer, 'Spectating');
    this.card.Visible = mode !== undefined;
    if (mode === undefined) {
      this.stopSpectating();
      return;
    }
    this.statusLabel.Text = mode === 'out' ? COPY.out : COPY.night;
    this.followTarget();
  }

  // La cámara vuelve a tu personaje.
  private stopSpectating() {
    ContextActionService.UnbindAction('SpectateNext');
    const camera = Workspace.CurrentCamera;
    if (!camera) {
      return;
    }
    camera.CameraType = Enum.CameraType.Custom;
    const humanoid = Players.LocalPlayer.Character?.FindFirstChildOfClass('Humanoid');
    if (humanoid) {
      camera.CameraSubject = humanoid;
    }
  }

  private bindKeys() {
    ContextActionService.BindActionAtPriority(
      'SpectateNext',
      (_action, state, input) => {
        if (Ui.isModalOpen()) {
          return Enum.ContextActionResult.Pass;
        }
        if (state === Enum.UserInputState.Begin) {
          rumble(0.12, 0.035, false);
          const wantsPrevious = input.KeyCode === Enum.KeyCode.Q || input.KeyCode === Enum.KeyCode.ButtonL1;
          this.watchNext(wantsPrevious ? -1 : 1);
        }
        return Enum.ContextActionResult.Sink;
      },
      false,
      ACTION_PRIORITY,
      Enum.KeyCode.Q,
      Enum.KeyCode.E,
      Enum.KeyCode.ButtonL1,
      Enum.KeyCode.ButtonR1,
    );
  }

  private watchNext(direction: 1 | -1) {
    this.targetIndex += direction;
    this.followTarget();
  }

  // Sigue al vivo número targetIndex (dando la vuelta); sin nadie vivo, mira el refugio desde arriba.
  private followTarget() {
    const camera = Workspace.CurrentCamera;
    if (!camera) {
      return;
    }

    const targets = otherAlivePlayers();
    const targetCount = targets.size();
    if (targetCount === 0) {
      camera.CameraType = Enum.CameraType.Scriptable;
      camera.CFrame = CFrame.lookAt(Config.REFUGE_CENTER.add(REFUGE_CAMERA_OFFSET), Config.REFUGE_CENTER);
      this.watchingLabel.Text = '';
      this.nextButton.Visible = false;
      ContextActionService.UnbindAction('SpectateNext');
      return;
    }

    this.nextButton.Visible = targetCount > 1;
    if (targetCount > 1) {
      this.bindKeys();
    } else {
      ContextActionService.UnbindAction('SpectateNext');
    }

    this.targetIndex = ((this.targetIndex % targetCount) + targetCount) % targetCount;
    const target = targets[this.targetIndex];
    camera.CameraType = Enum.CameraType.Custom;
    const humanoid = target.Character?.FindFirstChildOfClass('Humanoid');
    if (humanoid) {
      camera.CameraSubject = humanoid;
    }
    this.watchingLabel.Text = target.DisplayName;
  }

  // Si el que miras muere, pasa al siguiente.
  private followSomeoneAliveForever() {
    for (;;) {
      task.wait(CHECK_TARGET_SECONDS);
      if (!isSpectating()) {
        continue;
      }
      const subject = Workspace.CurrentCamera?.CameraSubject;
      if (!subject?.IsA('Humanoid') || subject.Health <= 0) {
        this.followTarget();
      }
    }
  }
}

export function startSpectateUi() {
  new SpectateWindow().start();
}
