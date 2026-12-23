// Al girar el pomo, una cámara local cruza el umbral. El resto del grupo conserva su puerta cerrada.
import { RunService, SoundService, TweenService, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { DREAM } from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { album, lines } from 'game/shared/story/Dream';
import type { Director } from './Director';
import type { Mix } from './Mix';

function credits(gui: ScreenGui) {
  const panel = Ui.make(
    'Frame',
    {
      Name: 'Credits',
      Size: UDim2.fromScale(0.85, 0.63),
      AnchorPoint: new Vector2(0.5, 0.5),
      BackgroundTransparency: 1,
      Position: UDim2.fromScale(0.5, 0.5),
      Visible: false,
    },
    gui,
  );
  Ui.make('UISizeConstraint', { MaxSize: new Vector2(631, 400) }, panel);
  const title = Ui.label(
    {
      Text: lines.End,
      TextColor3: Colors.paper,
      TextTransparency: 1,
      FontFace: Fonts.typewriter,
      Position: UDim2.fromScale(0, 0.27),
      Size: UDim2.fromScale(1, 0.24),
    },
    panel,
  );
  Ui.make('UITextSizeConstraint', { MaxTextSize: 48 }, title);
  const stay = () => Remotes.DreamIntent.fireServer('Stay');
  function button(text: string, y: number, onClick: () => void) {
    Ui.button(
      text,
      {
        Size: UDim2.fromScale(0.64, 0.14),
        Position: UDim2.fromScale(0.18, y),
        BackgroundColor3: Colors.paper,
        Modal: true,
      },
      panel,
      onClick,
    );
  }
  button(album.stay, 0.66, stay);
  if (!RunService.IsStudio()) {
    button(album.leave, 0.85, () => Remotes.DreamIntent.fireServer('Lobby'));
  }
  Ui.registerModal(panel, { onBack: stay, silent: true });
  return { panel, title };
}

function smooth(x: number) {
  const a = math.clamp(x, 0, 1);
  return a * a * (3 - 2 * a);
}

export function finale(director: Director, threshold: CFrame, mix: Mix, onWhite: () => void) {
  const active = director.take('end');
  const camera = Workspace.CurrentCamera;
  const fov = camera?.FieldOfView;
  const focus = camera?.Focus;
  if (camera) {
    camera.CameraType = Enum.CameraType.Scriptable;
    camera.FieldOfView = 71;
    camera.Focus = threshold.mul(new CFrame(0, 4.61, -2));
  }
  const { panel, title } = credits(director.gui);
  const veil = director.veil;
  veil.BackgroundColor3 = Colors.paper;
  const field = Workspace.FindFirstChild('Dream')?.FindFirstChild('Field');
  const model = field?.FindFirstChild('House')?.FindFirstChild('ChapterDoor');
  const door = model?.IsA('Model') ? model : undefined;
  const original = door?.GetPivot();
  // La bisagra pasa por la esquina interior, así la hoja libra la jamba.
  const hinge = threshold.mul(new CFrame(-3.54, 0, -0.27));
  const relative = original && hinge.ToObjectSpace(original);
  const start = os.clock();
  mix.isolate(true);
  const creak = Sfx.make('door.open', SoundService, { volume: 0.42, speed: 0.82, group: mix.effects });
  director.cleanup = () => {
    connection.Disconnect();
    if (door?.Parent && original) {
      door.PivotTo(original);
    }
    creak.Destroy();
    mix.isolate(false);
    panel.Destroy();
    if (camera && fov !== undefined && focus) {
      camera.Focus = focus;
      camera.FieldOfView = fov;
      camera.CameraType = Enum.CameraType.Custom;
    }
  };
  creak.Play();
  const connection = RunService.RenderStepped.Connect(() => {
    if (!active()) {
      return;
    }
    const t = os.clock() - start;
    const angle = smooth((t - 0.18) / (DREAM.doorTime - 0.18));
    const step = smooth((t - 0.72) / 1.58);
    if (door?.Parent && relative) {
      door.PivotTo(hinge.mul(CFrame.Angles(0, angle * math.rad(86), 0)).mul(relative));
    }
    if (camera) {
      camera.CFrame = threshold.mul(new CFrame(0, 4.61 + 0.045 * math.sin(step * 10), 4.35 - step * 6.1));
    }
    veil.BackgroundTransparency = 1 - smooth((t - 1.34) / 0.85);
    if (t < 2.35) {
      return;
    }
    connection.Disconnect();
    creak.Stop();
    // Cambiar la fotografía cuando el blanco ya tapa la escena evita un salto
    // de contraste al tocar el pomo.
    onWhite();
    veil.BackgroundColor3 = Colors.night;
    task.delay(0.57, () => {
      if (!active()) {
        return;
      }
      panel.Visible = true;
      TweenService.Create(title, new TweenInfo(1), { TextTransparency: 0 }).Play();
    });
  });
}
