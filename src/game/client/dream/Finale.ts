// Al girar el pomo, una cámara local cruza el umbral. El resto del grupo conserva su puerta cerrada.
import { Players, RunService, SoundService, TweenService, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { exposure } from 'game/shared/appearances/dream/Exposure';
import { DREAM } from 'game/shared/Config';
import type { SideRoom } from 'game/shared/dream/Album';
import { Remotes } from 'game/shared/Remotes';
import { album, lines } from 'game/shared/story/Dream';
import type { Director } from './Director';
import { follow } from './Gaze';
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

function mySleeper() {
  const room = Workspace.FindFirstChild('Dream')?.FindFirstChild('Bedroom');
  const cast = room?.FindFirstChild('Lookout')?.FindFirstChild('Dreamers');
  for (const model of cast?.GetChildren() ?? []) {
    if (model.IsA('Model') && model.GetAttribute('SleeperId') === Players.LocalPlayer.UserId) {
      return model;
    }
  }
  return undefined;
}

// En vertical la cámara abre el encuadre para conservar las dos mitades de la mesa.
function dolly(camera: Camera, threshold: CFrame, step: number) {
  const screen = camera.ViewportSize;
  const aspect = screen.X / math.max(1, screen.Y);
  const endFov = math.clamp(math.deg(2 * math.atan(0.589 / math.max(0.48, aspect))), 50.5, 94);
  const pos = new Vector3(0, 4.61 - 0.89 * step + 0.035 * math.sin(10 * step), 4.35 - step * 7.5);
  const subject = new Vector3(0, 4.61 - 1.3 * step, -9.33);
  camera.FieldOfView = 71 + (endFov - 71) * step;
  camera.CFrame = threshold.mul(CFrame.lookAt(pos, subject));
  camera.Focus = threshold.mul(new CFrame(subject));
}

function behindDoor(
  threshold: CFrame,
  house: Instance | undefined,
  chosen: SideRoom | undefined,
  sawNinth: boolean,
) {
  const wall = house?.FindFirstChild('Beyond');
  const screen = wall?.IsA('BasePart') ? wall : undefined;
  const previous = screen?.LocalTransparencyModifier ?? 0;
  const photo = exposure(threshold, chosen, sawNinth ? mySleeper() : undefined);
  if (screen) {
    screen.LocalTransparencyModifier = 1;
  }
  photo.model.Parent = Workspace;
  function clear() {
    if (photo.model.Parent) {
      photo.model.Destroy();
      if (screen?.Parent) {
        screen.LocalTransparencyModifier = previous;
      }
    }
  }
  return { photo, clear };
}

export function finale(
  director: Director,
  threshold: CFrame,
  mix: Mix,
  chosen: SideRoom | undefined,
  sawNinth: boolean,
  onWhite: () => void,
) {
  const active = director.take('end');
  const camera = Workspace.CurrentCamera;
  const fov = camera?.FieldOfView;
  const focus = camera?.Focus;
  if (camera) {
    camera.CameraType = Enum.CameraType.Scriptable;
    dolly(camera, threshold, 0);
  }
  const { panel, title } = credits(director.gui);
  const veil = director.veil;
  veil.BackgroundColor3 = Colors.paper;
  const field = Workspace.FindFirstChild('Dream')?.FindFirstChild('Field');
  const house = field?.FindFirstChild('House');
  const { photo, clear } = behindDoor(threshold, house, chosen, sawNinth);
  const model = house?.FindFirstChild('ChapterDoor');
  const door = model?.IsA('Model') ? model : undefined;
  const original = door?.GetPivot();
  // La bisagra pasa por la esquina interior, así la hoja libra la jamba.
  const hinge = threshold.mul(new CFrame(-3.54, 0, -0.27));
  const relative = original && hinge.ToObjectSpace(original);
  const start = os.clock();
  mix.isolate(true);
  const creak = Sfx.make('door.open', SoundService, { volume: 0.42, speed: 0.82, group: mix.effects });
  const click = Sfx.make('switch', SoundService, { volume: 0.31, speed: 0.89, group: mix.effects });
  let taken = false;
  director.cleanup = () => {
    clear();
    click.Destroy();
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
    const step = smooth((t - 0.72) / 1.68);
    if (door?.Parent && relative) {
      door.PivotTo(hinge.mul(CFrame.Angles(0, angle * math.rad(86), 0)).mul(relative));
    }
    if (camera) {
      dolly(camera, threshold, step);
      const opening = smooth((t - 1.24) / 0.71);
      const closing = smooth((t - DREAM.shutterAt + 0.08) / 0.17);
      follow(photo.gaze, photo.lens, camera.CFrame.Position, 1 - opening * (1 - closing), step);
    }
    if (!taken && t >= DREAM.shutterAt) {
      taken = true;
      click.Play();
    }
    veil.BackgroundTransparency = 1 - smooth((t - DREAM.shutterAt) / 0.53);
    if (t < DREAM.shutterAt + 0.68) {
      return;
    }
    connection.Disconnect();
    creak.Stop();
    clear();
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
