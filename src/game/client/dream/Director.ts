// Las cámaras de pista solo se aplican a quien interactúa. Una transición invalida la anterior.
import { Players, TweenService, UserInputService, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors } from 'common/shared/Theme';
import { DREAM } from 'game/shared/Config';
import { series } from 'game/shared/dream/Album';
import type { SceneId } from 'game/shared/dream/Map';
import { Remotes } from 'game/shared/Remotes';
import { album as copy } from 'game/shared/story/Dream';
import type { Album } from './Album';

type Shot = 'view' | 'end' | 'fall' | 'cross';

export class Director {
  readonly gui = Ui.screenGui('DreamCut', true);
  readonly veil: Frame;
  private readonly skip: TextButton;
  private readonly hidden = new Map<BasePart, number>();
  private readonly tags = new Map<BillboardGui, boolean>();
  private nextFall = 0;
  private serial = 0;
  mode?: Shot;
  cleanup?: () => void;

  constructor(private readonly album: Album) {
    this.gui.DisplayOrder = 50;
    this.veil = Ui.make(
      'Frame',
      {
        Name: 'Blink',
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: Colors.night,
        BorderSizePixel: 0,
        BackgroundTransparency: 1,
      },
      this.gui,
    );
    const back = () => {
      if (this.mode === 'view') {
        this.release();
      }
    };
    this.skip = Ui.button(
      copy.go,
      {
        Name: 'Back',
        Position: UDim2.fromScale(0.5, 0.86),
        AnchorPoint: new Vector2(0.5, 0.5),
        Size: UDim2.fromOffset(122, 40),
        Visible: false,
        BackgroundColor3: Colors.paper,
      },
      this.gui,
      back,
    );
    Ui.glyphHint(this.skip, Enum.KeyCode.Space, Enum.KeyCode.ButtonB);
    UserInputService.InputBegan.Connect((key) => {
      if (UserInputService.GetFocusedTextBox()) {
        return;
      }
      if (key.KeyCode === Enum.KeyCode.Space || key.KeyCode === Enum.KeyCode.ButtonB) {
        back();
      }
    });
    Players.LocalPlayer.CharacterRemoving.Connect(() => this.release());
  }

  private fade(opacity: number, seconds: number) {
    TweenService.Create(this.veil, new TweenInfo(seconds), { BackgroundTransparency: 1 - opacity }).Play();
  }

  release(arrival?: CFrame) {
    this.serial++;
    this.cleanup?.();
    this.cleanup = undefined;
    for (const [part, before] of this.hidden) {
      if (part.Parent) {
        part.LocalTransparencyModifier = before;
      }
    }
    for (const [tag, enabled] of this.tags) {
      if (tag.Parent) {
        tag.Enabled = enabled;
      }
    }
    this.hidden.clear();
    this.tags.clear();
    const falling = this.mode === 'fall';
    this.mode = undefined;
    this.skip.Visible = false;
    this.album.hide(false);
    Ui.blockPrompts('Dream', false);
    const camera = Workspace.CurrentCamera;
    if (arrival && camera) {
      camera.CameraType = Enum.CameraType.Custom;
      camera.CFrame = CFrame.lookAt(
        arrival.mul(new Vector3(0, 6.5, 5)),
        arrival.mul(new Vector3(0, 3.5, -14)),
      );
    }
    this.veil.BackgroundColor3 = falling ? Colors.paper : Colors.night;
    this.fade(0, falling ? 0.64 : 0.34);
  }

  // Apartar de la vista los avatares y las etiquetas que quedarían entre la cámara y la pista.
  private hidePlayers() {
    for (const player of Players.GetPlayers()) {
      const avatar = player.Character;
      if (!avatar) {
        continue;
      }
      for (const part of avatar.GetDescendants()) {
        if (part.IsA('BasePart') && part.Transparency < 1) {
          this.hidden.set(part, part.LocalTransparencyModifier);
          part.LocalTransparencyModifier = 1;
        }
      }
    }
    for (const gui of this.gui.Parent?.GetChildren() ?? []) {
      if (gui.Name === 'NameTag' && gui.IsA('BillboardGui')) {
        this.tags.set(gui, gui.Enabled);
        gui.Enabled = false;
      }
    }
  }

  take(mode: Shot) {
    this.release();
    if (mode === 'view' || mode === 'end') {
      this.hidePlayers();
    }
    this.mode = mode;
    this.album.hide(true);
    Ui.blockPrompts('Dream', true);
    const serial = this.serial;
    return () => this.serial === serial;
  }

  fall() {
    if (this.mode || os.clock() < this.nextFall) {
      return;
    }
    this.nextFall = os.clock() + 3;
    const active = this.take('fall');
    this.veil.BackgroundColor3 = Colors.paper;
    this.fade(1, 0.18);
    task.delay(1.8, () => {
      if (active()) {
        this.release();
      }
    });
  }

  cross(name: SceneId, ticket: number, landing: Vector3) {
    const active = this.take('cross');
    this.fade(1, DREAM.fade);
    Sfx.play('jump', { speed: 0.32, volume: 0.09 });
    Sfx.play('ui.page', { speed: 0.37, volume: 0.026 });
    task.spawn(() => {
      // La carpeta puede llegar antes del suelo. Solo cuenta una superficie sólida de la sala prevista.
      const untilTime = os.clock() + DREAM.streamTimeout;
      const filter = new RaycastParams();
      filter.FilterType = Enum.RaycastFilterType.Include;
      filter.RespectCanCollide = true;
      const origin = landing.add(Vector3.yAxis.mul(2.5));
      const down = new Vector3(0, -5, 0);
      while (active() && os.clock() < untilTime) {
        const room = Workspace.FindFirstChild('Dream')?.FindFirstChild(name);
        if (room) {
          filter.FilterDescendantsInstances = [room];
          const hit = Workspace.Raycast(origin, down, filter);
          if (hit && math.abs(hit.Position.Y - landing.Y) < 1 && hit.Normal.Y > 0.5) {
            Remotes.DreamIntent.fireServer('Ready', ticket);
            return;
          }
        }
        task.wait(0.05);
      }
    });
  }

  private instant() {
    const border = Ui.make(
      'Frame',
      {
        Name: 'Instant',
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
      },
      this.gui,
    );
    function paper(x: number, y: number, w: number, h: number) {
      Ui.make(
        'Frame',
        {
          BackgroundColor3: Colors.paper,
          BorderSizePixel: 0,
          Position: UDim2.fromScale(x, y),
          Size: UDim2.fromScale(w, h),
        },
        border,
      );
    }
    paper(0, 0, 1, 0.036);
    paper(0, 0.924, 1, 0.076);
    for (const x of [0, 0.981]) {
      paper(x, 0, 0.019, 1);
    }
    this.veil.BackgroundColor3 = Colors.night;
    this.fade(0.94, 0.09);
    task.delay(0.14, () => {
      if (border.Parent) {
        this.fade(0, 0.35);
      }
    });
    return border;
  }

  view(id: string, pose: CFrame, focus: Vector3) {
    const camera = Workspace.CurrentCamera;
    if (!camera || this.mode === 'end' || this.mode === 'cross') {
      return;
    }
    const active = this.take('view');
    const old = camera.CFrame;
    const behind = camera.Focus;
    const fov = camera.FieldOfView;
    const body = Players.LocalPlayer.Character?.FindFirstChildOfClass('Humanoid');
    const speed = body?.WalkSpeed;
    if (body) {
      body.WalkSpeed = 0;
    }
    camera.CameraType = Enum.CameraType.Scriptable;
    camera.CFrame = pose;
    // Con una cámara fija Roblox ya no actualiza Focus. Un visor puede estar
    // al otro lado del Campo y las luces deben seguir al sujeto de la foto.
    camera.Focus = new CFrame(focus);
    const print = series(id) || id === 'Ninth' || id === 'Contact' ? this.instant() : undefined;
    const wide = id === 'Board' ? 81 : 70;
    camera.FieldOfView = print ? 54 : wide;
    this.skip.Visible = id !== 'Memory';
    this.cleanup = () => {
      if (body?.Parent && speed !== undefined) {
        body.WalkSpeed = speed;
      }
      print?.Destroy();
      camera.FieldOfView = fov;
      camera.CFrame = old;
      camera.Focus = behind;
      camera.CameraType = Enum.CameraType.Custom;
    };
    task.delay(id === 'Memory' ? 1.38 : 3.26, () => {
      if (active()) {
        this.release();
      }
    });
  }
}
