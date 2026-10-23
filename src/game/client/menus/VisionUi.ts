// Visión de la Luna roja (ojos que miran: fx/Eye) y carta de amor a Sol.
import { RunService, TweenService, UserInputService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Fonts } from 'common/shared/Theme';
import { Remotes } from 'game/shared/Remotes';
import { Visions } from 'game/shared/story/Visions';
import { Eye } from '../fx/Eye';

const VISION_LINES = Visions.moon;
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

function playLoopingSound(
  parent: Instance,
  name: string,
  volume: number,
  speed: number,
): Sound {
  const sound = Sfx.make(name, parent, {
    volume,
    speed,
    looped: true,
  });
  sound.Play();
  return sound;
}

let isPlayingVision = false;

function runVisionSequence() {
  if (isPlayingVision) {
    return;
  }
  isPlayingVision = true;

  const gui = Ui.screenGui('VisionUi', true);
  gui.DisplayOrder = 220;

  const background = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: RED_BACKGROUND,
      BackgroundTransparency: 1,
      Active: true,
    },
    gui,
  );
  TweenService.Create(background, new TweenInfo(1.5), {
    BackgroundTransparency: 0,
  }).Play();

  const drone = playLoopingSound(gui, 'amb.drone', 0.5, 0.6);
  const cry = playLoopingSound(gui, 'cry.moon', 0.5, 0.8);

  // Los ojos, cerrados, por toda la pantalla (los grandes atrás)
  const eyes: Eye[] = [];
  const rng = new Random();
  const eyeCount = rng.NextInteger(24, 32);
  for (let i = 0; i < eyeCount; i++) {
    const eyeWidth = rng.NextInteger(70, 190);
    const eye = new Eye(background, eyeWidth, {
      lid: RED_BACKGROUND,
      iris: MOON_IRIS,
      ring: EYE_RING_COLOR,
      veins: 6,
    });
    eye.root.Position = UDim2.fromScale(
      rng.NextNumber(0.04, 0.96),
      rng.NextNumber(0.06, 0.94),
    );
    eye.root.ZIndex = 2 + math.floor((190 - eyeWidth) / 20); // los chicos delante; el texto (20) encima de todos
    eyes.push(eye);
  }

  // Te siguen con la mirada (al ratón; si no hay, miran a sacudidas); lookAtCenter = todos al centro
  let lookAtCenter = false;
  const lookConnection = RunService.RenderStepped.Connect(() => {
    let targetPoint: Vector2 | undefined;
    if (lookAtCenter) {
      targetPoint = background.AbsoluteSize.div(2);
    } else if (UserInputService.MouseEnabled) {
      targetPoint = UserInputService.GetMouseLocation();
    }
    for (const eye of eyes) {
      if (targetPoint) {
        const eyeCenter = eye.root.AbsolutePosition.add(
          eye.root.AbsoluteSize.div(2),
        );
        const delta = targetPoint.sub(eyeCenter);
        eye.look = new Vector2(
          math.clamp(delta.X / 300, -1, 1),
          math.clamp(delta.Y / 220, -1, 1),
        );
      } else {
        eye.look = undefined;
      }
    }
  });

  // Se abren uno a uno durante unos 7 s y luego parpadea cada uno a su ritmo
  let isBlinking = true;
  task.spawn(() => {
    task.wait(1.5);
    for (const eye of eyes) {
      eye.open(1, 0.45, Enum.EasingStyle.Back);
      task.spawn(() => {
        while (isBlinking) {
          task.wait(rng.NextNumber(2, 7));
          if (isBlinking) {
            eye.blink();
          }
        }
      });
      task.wait(7 / eyes.size());
    }
  });

  const textLabel = Ui.label(
    {
      Size: UDim2.fromScale(0.8, 0.3),
      Position: UDim2.fromScale(0.5, 0.5),
      AnchorPoint: new Vector2(0.5, 0.5),
      FontFace: Fonts.hand,
      TextColor3: VISION_TEXT_COLOR,
      TextStrokeTransparency: 0.3,
      TextWrapped: true,
      ZIndex: 20,
      TextTransparency: 1,
    },
    background,
  );
  Ui.make(
    'UITextSizeConstraint',
    {
      MaxTextSize: 34,
      MinTextSize: 14,
    },
    textLabel,
  );

  const endVision = () => {
    if (!isPlayingVision) {
      return;
    }
    isPlayingVision = false;
    lookConnection.Disconnect();
    for (const eye of eyes) {
      eye.destroy();
    }
    drone.Destroy();
    cry.Destroy();
    background.Visible = false;
    gui.Destroy();
  };

  const closeButton = Ui.button(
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
    background,
    endVision,
  );
  Ui.fitToScreen(closeButton);
  Ui.glyphHint(closeButton, Enum.KeyCode.Return, Enum.KeyCode.ButtonA);
  Ui.registerModal(background, {
    selectFirst: false,
    onBack: () => {
      if (closeButton.Visible) {
        endVision();
      }
    },
  });

  task.wait(2);
  VISION_LINES.forEach((line, index) => {
    textLabel.Text = line;
    TweenService.Create(textLabel, new TweenInfo(0.6), {
      TextTransparency: 0,
    }).Play();
    const isLast = index === VISION_LINES.size() - 1;
    task.wait(isLast ? 2.2 : 1.8 + line.size() * 0.025);
    if (!isLast) {
      TweenService.Create(textLabel, new TweenInfo(0.5), {
        TextTransparency: 1,
      }).Play();
      task.wait(0.5);
    }
  });

  // Todos miran al centro y se cierran, de afuera hacia adentro
  lookAtCenter = true;
  isBlinking = false;
  task.wait(1.2);
  const centerPoint = background.AbsoluteSize.div(2);
  eyes.sort((a, b) => {
    const distA = a.root.AbsolutePosition.sub(centerPoint).Magnitude;
    const distB = b.root.AbsolutePosition.sub(centerPoint).Magnitude;
    return distA > distB;
  });
  for (const eye of eyes) {
    eye.open(0, 0.5);
    task.wait(0.6 / eyes.size());
  }
  task.wait(1);
  TweenService.Create(textLabel, new TweenInfo(1.2), {
    TextTransparency: 1,
  }).Play();
  closeButton.Visible = true;
  Ui.selectFirstButton(background);
}

function setupLetterUi() {
  const gui = Ui.screenGui('LetterUi');
  gui.DisplayOrder = 70;

  const { frame, body } = Ui.panel(
    gui,
    Visions.letterTitle,
    new Vector2(500, 460),
  );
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
    Sfx.play('ui.page', {
      volume: 0.5,
    });
    frame.Visible = true;
  });
}

export function startVisionUi() {
  Remotes.Vision.onClient(() => {
    task.spawn(runVisionSequence);
  });
  task.spawn(setupLetterUi);
}
