// Prompts propios (docs/direccion-arte.md, secciones 8 y 9): en vez del globo negro de Roblox, una
// tarjeta de papel con la tecla o el botón del mando, la acción, el objeto y una barrita cuando hay
// que mantener. En pantallas táctiles (y con el ratón) se toca la tarjeta.
//
// Los prompts del juego solo dicen su tecla (E, R o F). Aquí se les pone el botón del mando
// (X, Y o B: Input.GAMEPAD_BUTTON_FOR_KEY), así dos prompts en la misma cosa (Eco, el bote) no
// comparten la X. El estilo Custom se pone aquí, en el cliente: si esto fallara, los prompts se
// seguirían viendo con el globo de Roblox en vez de desaparecer.
import {
  Players,
  ProximityPromptService,
  TweenService,
  Workspace,
} from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import {
  GAMEPAD_BUTTON_FOR_KEY,
  glyphFor,
  InputModeChanged,
  inputMode,
  isTenFoot,
  rumble,
} from './Input';
import * as Ui from './ui';

const WIDTH = 250;
const HEIGHT = 70;

function adopt(prompt: ProximityPrompt) {
  prompt.Style = Enum.ProximityPromptStyle.Custom;
  const button = GAMEPAD_BUTTON_FOR_KEY.get(prompt.KeyboardKeyCode);
  if (button && prompt.GamepadKeyCode === Enum.KeyCode.ButtonX) {
    prompt.GamepadKeyCode = button;
  }
}

// Dibuja la tarjeta de un prompt visible. Devuelve cómo quitarla.
function showCard(
  prompt: ProximityPrompt,
  inputType: Enum.ProximityPromptInputType,
  parent: Instance,
): () => void {
  const sizeMultiplier = isTenFoot() ? 1.2 : 1;
  const billboard = Ui.make('BillboardGui', {
    Name: 'Prompt',
    AlwaysOnTop: true,
    ResetOnSpawn: false,
    LightInfluence: 0,
    Size: UDim2.fromOffset(
      math.round(WIDTH * sizeMultiplier),
      math.round(HEIGHT * sizeMultiplier),
    ),
    SizeOffset: new Vector2(
      prompt.UIOffset.X / WIDTH,
      prompt.UIOffset.Y / HEIGHT,
    ),
    Adornee: prompt.Parent as PVInstance | undefined,
    Active: true,
  });
  const cardButton = Ui.make(
    'TextButton',
    {
      Text: '',
      AutoButtonColor: false,
      Size: UDim2.fromScale(1, 1),
      BackgroundTransparency: 1,
      Selectable: false,
    },
    billboard,
  );
  const scale = Ui.make(
    'UIScale',
    {
      Scale: 0,
    },
    cardButton,
  );

  // La tecla: un círculo de papel (o la imagen del botón del mando)
  const key = Ui.make(
    'Frame',
    {
      Size: UDim2.fromOffset(52, 52),
      Position: new UDim2(0, 4, 0.5, 0),
      AnchorPoint: new Vector2(0, 0.5),
      BackgroundColor3: Colors.paper,
      ZIndex: 3,
    },
    cardButton,
  );
  Ui.round(key, 0, 0.5);
  Ui.make(
    'UIStroke',
    {
      Color: Colors.ink,
      Thickness: 2.5,
    },
    key,
  );
  const keyText = Ui.label(
    {
      Size: UDim2.fromScale(0.7, 0.7),
      Position: UDim2.fromScale(0.15, 0.15),
      FontFace: Fonts.bodyBold,
      ZIndex: 4,
    },
    key,
  );
  const keyImage = Ui.make(
    'ImageLabel',
    {
      Size: UDim2.fromScale(0.82, 0.82),
      Position: UDim2.fromScale(0.09, 0.09),
      BackgroundTransparency: 1,
      ZIndex: 4,
    },
    key,
  );

  // La acción y el objeto en una tarjeta que sale de la tecla
  const tag = Ui.make(
    'Frame',
    {
      Size: new UDim2(1, -40, 0, 50),
      Position: new UDim2(0, 36, 0.5, 0),
      AnchorPoint: new Vector2(0, 0.5),
      BackgroundColor3: Colors.paper,
      ZIndex: 2,
    },
    cardButton,
  );
  Ui.round(tag, 12);
  Ui.make(
    'UIStroke',
    {
      Color: Colors.ink,
      Thickness: 2,
    },
    tag,
  );
  const objectText = Ui.label(
    {
      Size: new UDim2(1, -36, 0, 16),
      Position: UDim2.fromOffset(28, 4),
      TextXAlignment: Enum.TextXAlignment.Left,
      TextColor3: Colors.inkSoft,
      ZIndex: 3,
    },
    tag,
  );
  const actionText = Ui.label(
    {
      Size: new UDim2(1, -36, 0, 24),
      Position: UDim2.fromOffset(28, 19),
      TextXAlignment: Enum.TextXAlignment.Left,
      FontFace: Fonts.bodyBold,
      ZIndex: 3,
    },
    tag,
  );
  const holdBar = Ui.make(
    'Frame',
    {
      Size: new UDim2(1, -36, 0, 4),
      Position: new UDim2(0, 28, 1, -7),
      BackgroundColor3: Colors.paperDim,
      BorderSizePixel: 0,
      ZIndex: 3,
    },
    tag,
  );
  Ui.round(holdBar, 0, 1);
  const holdFill = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(0, 1),
      BackgroundColor3: Colors.rose,
      BorderSizePixel: 0,
      ZIndex: 4,
    },
    holdBar,
  );
  Ui.round(holdFill, 0, 1);

  const showTexts = () => {
    actionText.Text = prompt.ActionText;
    objectText.Text = prompt.ObjectText;
    objectText.Visible = prompt.ObjectText !== '';
    actionText.Position =
      prompt.ObjectText !== ''
        ? UDim2.fromOffset(28, 19)
        : UDim2.fromOffset(28, 12);
    holdBar.Visible = prompt.HoldDuration > 0;
  };
  const showKey = () => {
    const mode = inputMode();
    let glyph: {
      text?: string;
      image?: string;
    };
    if (
      mode === 'gamepad' ||
      (mode !== 'keyboard' &&
        mode !== 'touch' &&
        inputType === Enum.ProximityPromptInputType.Gamepad)
    ) {
      glyph = glyphFor(undefined, prompt.GamepadKeyCode);
    } else if (
      mode === 'keyboard' ||
      inputType === Enum.ProximityPromptInputType.Keyboard
    ) {
      glyph = glyphFor(prompt.KeyboardKeyCode, undefined);
      glyph.text ??= prompt.KeyboardKeyCode.Name;
    } else {
      glyph = {
        text: '•',
      }; // táctil: se toca la tarjeta
    }
    keyText.Text = glyph.text ?? '';
    keyText.Visible = glyph.image === undefined;
    keyImage.Image = glyph.image ?? '';
    keyImage.Visible = glyph.image !== undefined;
    key.BackgroundTransparency = glyph.image !== undefined ? 1 : 0;
  };
  showTexts();
  showKey();

  const connections: RBXScriptConnection[] = [];
  let holdTween: Tween | undefined;
  connections.push(
    prompt.GetPropertyChangedSignal('ActionText').Connect(showTexts),
  );
  connections.push(
    prompt.GetPropertyChangedSignal('ObjectText').Connect(showTexts),
  );
  const modeConnection = InputModeChanged.connect(showKey);
  connections.push(
    prompt.PromptButtonHoldBegan.Connect(() => {
      holdFill.Size = UDim2.fromScale(0, 1);
      holdTween = TweenService.Create(
        holdFill,
        new TweenInfo(prompt.HoldDuration, Enum.EasingStyle.Linear),
        {
          Size: UDim2.fromScale(1, 1),
        },
      );
      holdTween.Play();
    }),
  );
  connections.push(
    prompt.PromptButtonHoldEnded.Connect(() => {
      holdTween?.Cancel();
      holdFill.Size = UDim2.fromScale(0, 1);
    }),
  );
  connections.push(
    prompt.Triggered.Connect(() => {
      Sfx.play('ui.click', {
        volume: 0.3,
        vary: 0.05,
      });
      rumble(0.16, 0.05);
      scale.Scale = 1.15 * sizeMultiplier;
      TweenService.Create(scale, new TweenInfo(0.2, Enum.EasingStyle.Back), {
        Scale: sizeMultiplier,
      }).Play();
    }),
  );
  // Tocar o hacer clic en la tarjeta = mantener la tecla
  if (prompt.ClickablePrompt) {
    let holding = false;
    const isPress = (input: InputObject) => {
      return (
        input.UserInputType === Enum.UserInputType.Touch ||
        input.UserInputType === Enum.UserInputType.MouseButton1
      );
    };
    connections.push(
      cardButton.InputBegan.Connect((input) => {
        if (!isPress(input)) {
          return;
        }
        holding = true;
        prompt.InputHoldBegin();
      }),
    );
    connections.push(
      cardButton.InputEnded.Connect((input) => {
        if (!holding || !isPress(input)) {
          return;
        }
        holding = false;
        prompt.InputHoldEnd();
      }),
    );
  }

  billboard.Parent = parent;
  TweenService.Create(
    scale,
    new TweenInfo(0.18, Enum.EasingStyle.Back, Enum.EasingDirection.Out),
    {
      Scale: sizeMultiplier,
    },
  ).Play();
  Sfx.play('ui.prompt', {
    volume: 0.18,
    vary: 0.08,
  });

  return () => {
    for (const connection of connections) {
      connection.Disconnect();
    }
    modeConnection.disconnect();
    const shrink = TweenService.Create(scale, new TweenInfo(0.1), {
      Scale: 0,
    });
    shrink.Completed.Connect(() => {
      return billboard.Destroy();
    });
    shrink.Play();
  };
}

export function startPromptUi() {
  const folder = new Instance('Folder');
  folder.Name = 'Prompts';
  folder.Parent = Players.LocalPlayer.WaitForChild('PlayerGui');

  Workspace.DescendantAdded.Connect((descendant) => {
    if (descendant.IsA('ProximityPrompt')) {
      adopt(descendant);
    }
  });
  for (const descendant of Workspace.GetDescendants()) {
    if (descendant.IsA('ProximityPrompt')) {
      adopt(descendant);
    }
  }

  ProximityPromptService.PromptShown.Connect((prompt, inputType) => {
    if (prompt.Style !== Enum.ProximityPromptStyle.Custom) {
      return;
    }
    const hide = showCard(prompt, inputType, folder);
    let hidden = false;
    const finish = () => {
      if (hidden) {
        return;
      }
      hidden = true;
      hide();
    };
    prompt.PromptHidden.Once(finish);
    prompt.Destroying.Once(finish);
  });
}
