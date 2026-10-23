// Al amanecer, a veces: todo se va a negro y un ojo se abre a mirarte. "te vi".
// Coreografía (~6 s): fundido a negro · se entreabre, se abre del todo · busca a sacudidas ·
// te encuentra (sigue al ratón) · "te vi" letra por letra · la pupila se dilata de golpe y todo
// tiembla · dos parpadeos · se cierra despacio · vuelve la luz. El ojo es ./Eye.ts.
import { Players, RunService, TweenService, UserInputService, Workspace } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import * as Sfx from 'common/shared/Sfx';
import { Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { SystemLines } from 'game/shared/story/SystemLines';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';
import { Eye } from './Eye';

const EYE_WIDTH = 520; // ancho del ojo (px, antes de ajustarlo a la pantalla)
const BLACK = Color3.fromRGB(6, 4, 8);
const TEXT_COLOR = Color3.fromRGB(196, 190, 196);
const LETTER_DELAY = 0.11;
const SHAKE_STRENGTH = 14;

function tween(
  instance: Instance,
  seconds: number,
  goal: Record<string, unknown>,
  style: Enum.EasingStyle = Enum.EasingStyle.Sine,
  direction: Enum.EasingDirection = Enum.EasingDirection.InOut,
) {
  TweenService.Create(instance, new TweenInfo(seconds, style, direction), goal as never).Play();
}

// Qué tan grande se ve el ojo según la pantalla.
function screenFit(): number {
  const viewport = Workspace.CurrentCamera?.ViewportSize ?? new Vector2(1280, 720);
  return math.clamp(math.min(viewport.X / 640, viewport.Y / 380), 0.45, 1.4);
}

// Una aparición del ojo: se crea, se reproduce (bloquea ~6 s) y se destruye.
class EyeAppearance {
  private readonly gui: ScreenGui;
  private readonly background: Frame;
  private readonly holder: Frame;
  private readonly zoom: UIScale;
  private readonly eye: Eye;
  private readonly text: TextLabel;
  private readonly heartbeat: Sound;
  private readonly fit = screenFit();
  private readonly frameConnection: RBXScriptConnection;
  private hasFoundYou = false;
  private shakeUntil = 0;

  constructor() {
    this.gui = Ui.make(
      'ScreenGui',
      {
        Name: 'EyeTransition',
        DisplayOrder: 200,
        IgnoreGuiInset: true,
        ScreenInsets: Enum.ScreenInsets.None,
        ResetOnSpawn: false,
      },
      Players.LocalPlayer.WaitForChild('PlayerGui'),
    );
    this.background = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: BLACK,
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Active: false,
        Interactable: false,
      },
      this.gui,
    );
    this.holder = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(EYE_WIDTH, EYE_WIDTH / 2),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.46),
        BackgroundTransparency: 1,
      },
      this.background,
    );
    this.zoom = Ui.make('UIScale', { Scale: this.fit * 0.94 }, this.holder);
    this.eye = new Eye(this.holder, EYE_WIDTH, { lid: BLACK, veins: 16 });

    // Debajo del ojo
    this.text = Ui.label(
      {
        Text: '',
        Size: UDim2.fromOffset(260, 30),
        AnchorPoint: new Vector2(0.5, 0),
        Position: new UDim2(0.5, 0, 0.46, (EYE_WIDTH / 4) * this.fit + 28),
        FontFace: Fonts.typewriter,
        TextColor3: TEXT_COLOR,
      },
      this.background,
    );

    this.heartbeat = Sfx.make('heartbeat', this.gui, { volume: 0, speed: 0.8, looped: true });
    this.frameConnection = RunService.RenderStepped.Connect(() => this.update());
  }

  // Cuando te encuentra, te sigue (al ratón; con mando o táctil, te mira de frente). Y tiembla
  // si toca.
  private update() {
    if (this.hasFoundYou) {
      if (UserInputService.MouseEnabled) {
        const center = this.holder.AbsolutePosition.add(this.holder.AbsoluteSize.div(2));
        const offset = UserInputService.GetMouseLocation().sub(center);
        this.eye.look = new Vector2(math.clamp(offset.X / 320, -1, 1), math.clamp(offset.Y / 200, -1, 1));
      } else {
        this.eye.look = new Vector2(0, 0.15);
      }
    }
    const shake = math.max(0, this.shakeUntil - os.clock()) * SHAKE_STRENGTH;
    this.holder.Position = new UDim2(0.5, (math.random() - 0.5) * shake, 0.46, (math.random() - 0.5) * shake);
  }

  play() {
    this.heartbeat.Play();
    tween(this.heartbeat, 1, { Volume: 0.6 });
    Sfx.make('whisper', this.gui, { volume: 0.7, looped: false }).Play();
    CollectionRemotes.ClientAchievement.fireServer('ojo');

    tween(
      this.background,
      0.35,
      { BackgroundTransparency: 0 },
      Enum.EasingStyle.Quad,
      Enum.EasingDirection.Out,
    );
    task.wait(0.45);
    tween(this.zoom, 5.5, { Scale: this.fit * 1.05 }); // se acerca despacio todo el rato
    this.eye.open(0.3, 0.7); // se entreabre…
    task.wait(1);
    this.eye.open(1, 0.55, Enum.EasingStyle.Back); // …y se abre del todo
    task.wait(1.1); // busca a sacudidas (el ojo mira solo)
    this.hasFoundYou = true;
    task.wait(0.35);

    this.typeISawYou();
    task.wait(0.35);

    this.eye.dilate(1.9, 0.14); // la pupila, de golpe
    rumble(0.65, 0.25, true);
    this.shakeUntil = os.clock() + 0.3;
    task.wait(0.7);
    this.eye.blink();
    task.wait(0.3);
    this.eye.blink();
    task.wait(0.8);

    this.eye.open(0, 0.6); // se cierra despacio
    tween(this.text, 0.5, { TextTransparency: 1 });
    tween(this.heartbeat, 1, { Volume: 0 });
    task.wait(0.7);
    tween(this.background, 0.8, { BackgroundTransparency: 1 });
    task.wait(0.85);
    this.destroy();
  }

  // "te vi", letra por letra, con tecleo.
  private typeISawYou() {
    const SPACE = 32;
    let shown = '';
    for (const [, code] of utf8.codes(SystemLines.dawnEye)) {
      shown += utf8.char(code);
      this.text.Text = shown;
      if (code !== SPACE) {
        Sfx.play('ui.type', { volume: 0.3, vary: 0.08 });
      }
      task.wait(LETTER_DELAY);
    }
  }

  private destroy() {
    this.frameConnection.Disconnect();
    this.eye.destroy();
    this.gui.Destroy();
  }
}

// Al pasar de noche a día, con probabilidad Config.DAWN_EYE_CHANCE (y nunca dos a la vez).
export function startEyeTransition() {
  let isShowing = false;
  let previousPhase = readWorld('Phase');
  onWorldChanged('Phase', (phase) => {
    const isDawn = previousPhase === 'Night' && phase === 'Day';
    previousPhase = phase;
    if (!isDawn || isShowing || math.random() >= Config.DAWN_EYE_CHANCE) {
      return;
    }
    isShowing = true;
    const appearance = new EyeAppearance();
    task.spawn(() => {
      appearance.play();
      isShowing = false;
    });
  });
}
