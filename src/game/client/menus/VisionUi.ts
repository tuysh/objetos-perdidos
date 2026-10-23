// Visión de la Luna roja y la carta de amor a Sol.
//   Visión (Remotes.Vision): la pantalla se pone roja y se llena de ojos cerrados (fx/Eye) que se
//     abren uno a uno, te siguen con la mirada y parpadean; salen las líneas de Visions.moon; al
//     final todos miran al centro y se cierran, de afuera hacia adentro. "Despertar" la cierra.
//   Carta (Remotes.Letter): un panel de papel viejo con la carta.
import { RunService, TweenService, UserInputService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Fonts } from 'common/shared/Theme';
import { Remotes } from 'game/shared/Remotes';
import { Visions } from 'game/shared/story/Visions';
import { Eye } from '../fx/Eye';

const RED_BACKGROUND = Color3.fromRGB(14, 0, 2);
const EYE_RING_COLOR = Color3.fromRGB(60, 0, 0);
const VISION_TEXT_COLOR = Color3.fromRGB(255, 235, 225);
const WAKE_BUTTON_COLOR = Color3.fromRGB(120, 16, 30);
const LETTER_PAPER_COLOR = Color3.fromRGB(240, 226, 196);
const LETTER_INK_COLOR = Color3.fromRGB(60, 35, 30);
const MOON_IRIS = new ColorSequence([
  new ColorSequenceKeypoint(0, Color3.fromRGB(90, 0, 0)),
  new ColorSequenceKeypoint(0.5, Color3.fromRGB(255, 120, 60)),
  new ColorSequenceKeypoint(1, Color3.fromRGB(90, 0, 0)),
]);
const MIN_EYES = 24;
const MAX_EYES = 32;
const SMALLEST_EYE = 70;
const BIGGEST_EYE = 190;
const SECONDS_TO_OPEN_ALL = 7;
const TEXT_Z_INDEX = 20;

function playLoop(parent: Instance, name: string, volume: number, speed: number): Sound {
  const sound = Sfx.make(name, parent, { volume, speed, looped: true });
  sound.Play();
  return sound;
}

// Una visión en curso. Se crea, se reproduce (bloquea) y se destruye al despertar.
class MoonVision {
  private readonly gui: ScreenGui;
  private readonly background: Frame;
  private readonly text: TextLabel;
  private readonly wakeButton: TextButton;
  private readonly sounds: Sound[];
  private readonly eyes: Eye[] = [];
  private readonly random = new Random();
  private readonly lookConnection: RBXScriptConnection;
  private eyesLookAtCenter = false;
  private eyesKeepBlinking = true;

  constructor(private readonly onEnded: () => void) {
    this.gui = Ui.screenGui('VisionUi', true);
    this.gui.DisplayOrder = 220;

    this.background = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: RED_BACKGROUND,
        BackgroundTransparency: 1,
        Active: true,
      },
      this.gui,
    );
    this.sounds = [playLoop(this.gui, 'amb.drone', 0.5, 0.6), playLoop(this.gui, 'cry.moon', 0.5, 0.8)];
    this.scatterClosedEyes();
    this.text = this.buildText();
    this.wakeButton = this.buildWakeButton();
    this.lookConnection = RunService.RenderStepped.Connect(() => this.aimEyes());
  }

  // ---------- Construcción ----------

  // Los grandes atrás y los chicos delante; el texto (ZIndex 20) encima de todos.
  private scatterClosedEyes() {
    const eyeCount = this.random.NextInteger(MIN_EYES, MAX_EYES);
    for (let i = 0; i < eyeCount; i++) {
      const width = this.random.NextInteger(SMALLEST_EYE, BIGGEST_EYE);
      const eye = new Eye(this.background, width, {
        lid: RED_BACKGROUND,
        iris: MOON_IRIS,
        ring: EYE_RING_COLOR,
        veins: 6,
      });
      eye.root.Position = UDim2.fromScale(
        this.random.NextNumber(0.04, 0.96),
        this.random.NextNumber(0.06, 0.94),
      );
      eye.root.ZIndex = 2 + math.floor((BIGGEST_EYE - width) / 20);
      this.eyes.push(eye);
    }
  }

  private buildText(): TextLabel {
    const text = Ui.label(
      {
        Size: UDim2.fromScale(0.8, 0.3),
        Position: UDim2.fromScale(0.5, 0.5),
        AnchorPoint: new Vector2(0.5, 0.5),
        FontFace: Fonts.hand,
        TextColor3: VISION_TEXT_COLOR,
        TextStrokeTransparency: 0.3,
        TextWrapped: true,
        ZIndex: TEXT_Z_INDEX,
        TextTransparency: 1,
      },
      this.background,
    );
    Ui.make('UITextSizeConstraint', { MaxTextSize: 34, MinTextSize: 14 }, text);
    return text;
  }

  // "Despertar": aparece solo al final; B también despierta, pero solo entonces.
  private buildWakeButton(): TextButton {
    const button = Ui.button(
      Visions.wake,
      {
        Size: UDim2.fromOffset(170, 48),
        Position: new UDim2(0.5, 0, 1, -32),
        AnchorPoint: new Vector2(0.5, 1),
        BackgroundColor3: WAKE_BUTTON_COLOR,
        Modal: true,
        Visible: false,
        ZIndex: 30,
      },
      this.background,
      () => this.end(),
    );
    Ui.fitToScreen(button);
    Ui.glyphHint(button, Enum.KeyCode.Return, Enum.KeyCode.ButtonA);
    Ui.registerModal(this.background, {
      selectFirst: false,
      onBack: () => {
        if (button.Visible) {
          this.end();
        }
      },
    });
    return button;
  }

  // Te siguen con la mirada (al ratón; sin ratón, miran a sacudidas). Al final, todos al centro.
  private aimEyes() {
    let target: Vector2 | undefined;
    if (this.eyesLookAtCenter) {
      target = this.background.AbsoluteSize.div(2);
    } else if (UserInputService.MouseEnabled) {
      target = UserInputService.GetMouseLocation();
    }
    for (const eye of this.eyes) {
      if (!target) {
        eye.look = undefined;
        continue;
      }
      const eyeCenter = eye.root.AbsolutePosition.add(eye.root.AbsoluteSize.div(2));
      const offset = target.sub(eyeCenter);
      eye.look = new Vector2(math.clamp(offset.X / 300, -1, 1), math.clamp(offset.Y / 220, -1, 1));
    }
  }

  // ---------- La secuencia ----------

  play() {
    TweenService.Create(this.background, new TweenInfo(1.5), { BackgroundTransparency: 0 }).Play();
    task.spawn(() => this.openEyesOneByOne());
    task.wait(2);
    this.showLines();
    this.closeEyesTowardCenter();
    TweenService.Create(this.text, new TweenInfo(1.2), { TextTransparency: 1 }).Play();
    this.wakeButton.Visible = true;
    Ui.selectFirstButton(this.background);
  }

  // Se abren uno a uno durante unos 7 s y luego cada uno parpadea a su ritmo.
  private openEyesOneByOne() {
    task.wait(1.5);
    for (const eye of this.eyes) {
      eye.open(1, 0.45, Enum.EasingStyle.Back);
      task.spawn(() => {
        while (this.eyesKeepBlinking) {
          task.wait(this.random.NextNumber(2, 7));
          if (this.eyesKeepBlinking) {
            eye.blink();
          }
        }
      });
      task.wait(SECONDS_TO_OPEN_ALL / this.eyes.size());
    }
  }

  // Cada línea aparece, se queda según lo larga que sea y se va (la última se queda).
  private showLines() {
    const lines = Visions.moon;
    lines.forEach((line, index) => {
      const isLast = index === lines.size() - 1;
      this.text.Text = line;
      TweenService.Create(this.text, new TweenInfo(0.6), { TextTransparency: 0 }).Play();
      task.wait(isLast ? 2.2 : 1.8 + line.size() * 0.025);
      if (!isLast) {
        TweenService.Create(this.text, new TweenInfo(0.5), { TextTransparency: 1 }).Play();
        task.wait(0.5);
      }
    });
  }

  // Todos miran al centro y se cierran, primero los de las orillas.
  private closeEyesTowardCenter() {
    this.eyesLookAtCenter = true;
    this.eyesKeepBlinking = false;
    task.wait(1.2);

    const center = this.background.AbsoluteSize.div(2);
    const distanceToCenter = (eye: Eye) => eye.root.AbsolutePosition.sub(center).Magnitude;
    this.eyes.sort((a, b) => distanceToCenter(a) > distanceToCenter(b));
    for (const eye of this.eyes) {
      eye.open(0, 0.5);
      task.wait(0.6 / this.eyes.size());
    }
    task.wait(1);
  }

  private end() {
    this.lookConnection.Disconnect();
    for (const eye of this.eyes) {
      eye.destroy();
    }
    for (const sound of this.sounds) {
      sound.Destroy();
    }
    this.gui.Destroy();
    this.onEnded();
  }
}

// La carta a Sol, en papel viejo.
function setUpLetter() {
  const gui = Ui.screenGui('LetterUi');
  gui.DisplayOrder = 70;
  const { frame, body } = Ui.panel(gui, Visions.letterTitle, new Vector2(500, 460));
  frame.BackgroundColor3 = LETTER_PAPER_COLOR;

  Ui.label(
    {
      Text: Visions.letter,
      RichText: true,
      FontFace: Fonts.hand,
      TextColor3: LETTER_INK_COLOR,
      TextScaled: false,
      TextSize: 22,
      TextWrapped: true,
      TextXAlignment: Enum.TextXAlignment.Left,
      TextYAlignment: Enum.TextYAlignment.Top,
      Size: new UDim2(1, -8, 0, 0),
      AutomaticSize: Enum.AutomaticSize.Y,
    },
    body,
  );

  Remotes.Letter.onClient(() => {
    Ui.waitForFonts();
    body.CanvasPosition = Vector2.zero;
    Sfx.play('ui.page', { volume: 0.5 });
    frame.Visible = true;
  });
}

export function startVisionUi() {
  // Una visión a la vez
  let isPlaying = false;
  Remotes.Vision.onClient(() => {
    if (isPlaying) {
      return;
    }
    isPlaying = true;
    const vision = new MoonVision(() => {
      isPlaying = false;
    });
    task.spawn(() => vision.play());
  });
  task.spawn(setUpLetter);
}
