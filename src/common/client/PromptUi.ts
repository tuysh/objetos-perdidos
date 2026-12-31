// Prompts propios (docs/direccion-arte.md, secciones 8 y 9): en vez del globo negro de Roblox, una
// tarjeta de papel con la tecla o el botón del mando, la acción, el objeto y una barrita cuando hay
// que mantener. En pantallas táctiles (y con el ratón) se toca la tarjeta.
//
// Los prompts del juego solo dicen su tecla (E, R o F). Aquí se les pone el botón del mando
// (X, Y o B: Input.GAMEPAD_BUTTON_FOR_KEY), así dos prompts en la misma cosa (Eco, el bote) no
// comparten la X. El estilo Custom se pone aquí, en el cliente: si esto fallara, los prompts se
// seguirían viendo con el globo de Roblox en vez de desaparecer.
import { Players, ProximityPromptService, TweenService, UserInputService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import type { Connection } from 'common/shared/Signal';
import { Colors, Fonts } from 'common/shared/Theme';
import { GAMEPAD_BUTTON_FOR_KEY, glyphFor, InputModeChanged, inputMode, isTenFoot, rumble } from './Input';
import * as Ui from './ui';

const WIDTH = 250;
const HEIGHT = 70;

// Le quita el globo de Roblox y le da su propio botón del mando.
function adopt(prompt: ProximityPrompt) {
  prompt.Style = Enum.ProximityPromptStyle.Custom;
  const gamepadButton = GAMEPAD_BUTTON_FOR_KEY.get(prompt.KeyboardKeyCode);
  if (gamepadButton && prompt.GamepadKeyCode === Enum.KeyCode.ButtonX) {
    prompt.GamepadKeyCode = gamepadButton;
  }
}

function isPress(input: InputObject): boolean {
  return (
    input.UserInputType === Enum.UserInputType.Touch ||
    input.UserInputType === Enum.UserInputType.MouseButton1
  );
}

// La tarjeta de un prompt visible. Se crea al mostrarse el prompt y se destruye al ocultarse.
class PromptCard {
  private readonly sizeMultiplier = isTenFoot() ? 1.2 : 1;
  private readonly billboard: BillboardGui;
  private readonly cardButton: TextButton;
  private readonly scale: UIScale;
  private readonly keyCircle: Frame;
  private readonly keyText: TextLabel;
  private readonly keyImage: ImageLabel;
  private readonly touch: Frame;
  private readonly objectText: TextLabel;
  private readonly actionText: TextLabel;
  private readonly holdBar: Frame;
  private readonly holdFill: Frame;

  private readonly connections: RBXScriptConnection[] = [];
  private inputModeConnection: Connection | undefined;
  private holdTween: Tween | undefined;
  private pressed?: InputObject;
  private release?: RBXScriptConnection;
  private hidden = false;

  constructor(private readonly prompt: ProximityPrompt) {
    this.billboard = Ui.make('BillboardGui', {
      Name: 'Prompt',
      ZIndexBehavior: Enum.ZIndexBehavior.Sibling,
      AlwaysOnTop: true,
      ResetOnSpawn: false,
      LightInfluence: 0,
      Size: UDim2.fromOffset(
        math.round(WIDTH * this.sizeMultiplier),
        math.round(HEIGHT * this.sizeMultiplier),
      ),
      SizeOffset: new Vector2(prompt.UIOffset.X / WIDTH, prompt.UIOffset.Y / HEIGHT),
      Adornee: prompt.Parent as PVInstance | undefined,
      Active: true,
    });
    this.cardButton = Ui.make(
      'TextButton',
      {
        Text: '',
        AutoButtonColor: false,
        Size: UDim2.fromOffset(WIDTH, HEIGHT),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.5),
        BackgroundTransparency: 1,
        Selectable: false,
      },
      this.billboard,
    );
    this.scale = Ui.make('UIScale', { Scale: 0 }, this.cardButton);

    const key = this.buildKey();
    this.keyCircle = key.circle;
    this.keyText = key.text;
    this.keyImage = key.image;
    this.touch = key.touch;

    const tag = this.buildTag();
    this.objectText = tag.objectText;
    this.actionText = tag.actionText;
    this.holdBar = tag.holdBar;
    this.holdFill = tag.holdFill;
  }

  // ---------- Construcción ----------

  // La tecla: un círculo de papel con la letra (o la imagen del botón del mando).
  private buildKey() {
    const circle = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(52, 52),
        Position: new UDim2(0, 4, 0.5, 0),
        AnchorPoint: new Vector2(0, 0.5),
        BackgroundColor3: Colors.paper,
        ZIndex: 3,
      },
      this.cardButton,
    );
    Ui.round(circle, 0, 0.5);
    Ui.make('UIStroke', { Color: Colors.ink, Thickness: 2.5 }, circle);

    const text = Ui.label(
      {
        Size: UDim2.fromScale(0.7, 0.7),
        Position: UDim2.fromScale(0.15, 0.15),
        FontFace: Fonts.bodyBold,
        ZIndex: 4,
      },
      circle,
    );
    const image = Ui.make(
      'ImageLabel',
      {
        Size: UDim2.fromScale(0.82, 0.82),
        Position: UDim2.fromScale(0.09, 0.09),
        BackgroundTransparency: 1,
        ZIndex: 4,
      },
      circle,
    );
    const touch = Ui.make(
      'Frame',
      {
        Name: 'Touch',
        Size: UDim2.fromOffset(29, 29),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.5),
        BackgroundColor3: Colors.pink,
        Interactable: false,
        BorderSizePixel: 0,
        ZIndex: 4,
      },
      circle,
    );
    Ui.round(touch, 0, 0.5);
    Ui.outline(touch, Colors.ink, 1.5);
    Ui.icon('dot', 18, Colors.ink, touch).Position = UDim2.fromScale(0.5, 0.5);
    return { circle, text, image, touch };
  }

  // La acción y el objeto en una tarjeta que sale de la tecla, con la barrita de mantener abajo.
  private buildTag() {
    const tag = Ui.make(
      'Frame',
      {
        Size: new UDim2(1, -40, 0, 50),
        Position: new UDim2(0, 36, 0.5, 0),
        AnchorPoint: new Vector2(0, 0.5),
        BackgroundColor3: Colors.paper,
        ZIndex: 2,
      },
      this.cardButton,
    );
    Ui.round(tag, 12);
    Ui.make('UIStroke', { Color: Colors.ink, Thickness: 2 }, tag);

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
        Name: 'Progress',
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
        Name: 'Fill',
        Size: UDim2.fromScale(0, 1),
        BackgroundColor3: Colors.rose,
        BorderSizePixel: 0,
        ZIndex: 4,
      },
      holdBar,
    );
    Ui.round(holdFill, 0, 1);

    return { objectText, actionText, holdBar, holdFill };
  }

  // ---------- Mostrar y ocultar ----------

  show(parent: Instance, remove: () => void) {
    this.refreshTexts();
    this.refreshKey();
    this.connectEvents();
    this.connections.push(this.prompt.PromptHidden.Connect(remove), this.prompt.Destroying.Connect(remove));

    this.billboard.Parent = parent;
    if (Ui.reducedMotion()) {
      this.scale.Scale = this.sizeMultiplier;
    } else {
      TweenService.Create(this.scale, new TweenInfo(0.18, Enum.EasingStyle.Back, Enum.EasingDirection.Out), {
        Scale: this.sizeMultiplier,
      }).Play();
    }
    Sfx.play('ui.prompt', { volume: 0.18, vary: 0.08 });
  }

  hide() {
    this.hidden = true;
    for (const connection of this.connections) {
      connection.Disconnect();
    }
    this.inputModeConnection?.disconnect();
    this.finishPress();
    this.resetBar();
    this.billboard.Active = false;
    if (Ui.reducedMotion()) {
      this.billboard.Destroy();
      return;
    }
    const shrink = TweenService.Create(this.scale, new TweenInfo(0.1), { Scale: 0 });
    shrink.Completed.Once(() => this.billboard.Destroy());
    shrink.Play();
  }

  private refreshTexts() {
    const hasObject = this.prompt.ObjectText !== '';
    this.actionText.Text = this.prompt.ActionText;
    this.objectText.Text = this.prompt.ObjectText;
    this.objectText.Visible = hasObject;
    // Sin objeto, la acción baja al centro de la tarjeta
    this.actionText.Position = hasObject ? UDim2.fromOffset(28, 19) : UDim2.fromOffset(28, 12);
    this.holdBar.Visible = this.prompt.HoldDuration > 0;
  }

  // La última entrada también manda cuando la tarjeta ya estaba abierta.
  private refreshKey() {
    if (this.hidden) return;
    const glyph = glyphFor(this.prompt.KeyboardKeyCode, this.prompt.GamepadKeyCode);
    const hasImage = glyph.image !== undefined;
    this.keyText.Text = glyph.text ?? '';
    this.keyText.Visible = glyph.text !== undefined;
    this.touch.Visible = inputMode() === 'touch';
    this.keyImage.Image = glyph.image ?? '';
    this.keyImage.Visible = hasImage;
    this.keyCircle.BackgroundTransparency = hasImage ? 1 : 0;
  }

  // ---------- Eventos ----------

  private connectEvents() {
    const prompt = this.prompt;
    this.connections.push(prompt.GetPropertyChangedSignal('ActionText').Connect(() => this.refreshTexts()));
    this.connections.push(prompt.GetPropertyChangedSignal('ObjectText').Connect(() => this.refreshTexts()));
    this.connections.push(
      prompt.GetPropertyChangedSignal('UIOffset').Connect(() => {
        this.billboard.SizeOffset = new Vector2(prompt.UIOffset.X / WIDTH, prompt.UIOffset.Y / HEIGHT);
      }),
    );
    this.connections.push(
      prompt.GetPropertyChangedSignal('HoldDuration').Connect(() => {
        this.resetBar();
        this.refreshTexts();
      }),
    );
    this.connections.push(
      prompt.GetPropertyChangedSignal('KeyboardKeyCode').Connect(() => this.refreshKey()),
    );
    this.connections.push(prompt.GetPropertyChangedSignal('GamepadKeyCode').Connect(() => this.refreshKey()));
    this.inputModeConnection = InputModeChanged.connect(() => this.refreshKey());

    this.connections.push(prompt.PromptButtonHoldBegan.Connect(() => this.startHoldBar()));
    this.connections.push(prompt.PromptButtonHoldEnded.Connect(() => this.resetBar()));
    this.connections.push(prompt.Triggered.Connect(() => this.bounce()));

    this.connectClicks();
  }

  private resetBar() {
    this.holdTween?.Cancel();
    this.holdTween = undefined;
    this.holdFill.Size = UDim2.fromScale(0, 1);
  }

  private startHoldBar() {
    this.resetBar();
    if (this.prompt.HoldDuration <= 0) return;
    const fillInfo = new TweenInfo(this.prompt.HoldDuration, Enum.EasingStyle.Linear);
    this.holdTween = TweenService.Create(this.holdFill, fillInfo, { Size: UDim2.fromScale(1, 1) });
    this.holdTween.Play();
  }

  // Al activarse: clic, vibración y un saltito de la tarjeta.
  private bounce() {
    Sfx.play('ui.click', { volume: 0.3, vary: 0.05 });
    rumble(0.16, 0.05);
    if (Ui.reducedMotion()) return;
    this.scale.Scale = 1.15 * this.sizeMultiplier;
    TweenService.Create(this.scale, new TweenInfo(0.2, Enum.EasingStyle.Back), {
      Scale: this.sizeMultiplier,
    }).Play();
  }

  private finishPress() {
    if (!this.pressed) return;
    this.pressed = undefined;
    this.release?.Disconnect();
    this.release = undefined;
    this.resetBar();
    if (this.prompt.Parent) this.prompt.InputHoldEnd();
  }

  // El dedo del joystick no debe soltar el de la tarjeta. El ratón puede terminar fuera de ella.
  private connectClicks() {
    this.connections.push(
      this.cardButton.InputBegan.Connect((input) => {
        if (this.hidden || this.pressed || !isPress(input)) return;
        if (input.UserInputType !== Enum.UserInputType.Touch && !this.prompt.ClickablePrompt) return;
        this.pressed = input;
        this.release = input.GetPropertyChangedSignal('UserInputState').Connect(() => {
          const state = input.UserInputState;
          if (
            input === this.pressed &&
            (state === Enum.UserInputState.Cancel || state === Enum.UserInputState.End)
          ) {
            this.finishPress();
          }
        });
        this.prompt.InputHoldBegin();
      }),
    );
    const finish = (input: InputObject) => {
      const mouse = Enum.UserInputType.MouseButton1;
      if (
        input === this.pressed ||
        (input.UserInputType === mouse && this.pressed?.UserInputType === mouse)
      ) {
        this.finishPress();
      }
    };
    this.connections.push(
      this.cardButton.InputEnded.Connect(finish),
      UserInputService.InputEnded.Connect(finish),
      UserInputService.WindowFocusReleased.Connect(() => this.finishPress()),
    );
  }
}

export function startPromptUi() {
  const folder = new Instance('Folder');
  folder.Name = 'Prompts';
  folder.Parent = Players.LocalPlayer.WaitForChild('PlayerGui');

  for (const descendant of Workspace.GetDescendants()) {
    if (descendant.IsA('ProximityPrompt')) {
      adopt(descendant);
    }
  }
  Workspace.DescendantAdded.Connect((descendant) => {
    if (descendant.IsA('ProximityPrompt')) {
      adopt(descendant);
    }
  });

  const visible = new Map<ProximityPrompt, PromptCard>();
  ProximityPromptService.PromptShown.Connect((prompt) => {
    if (prompt.Style !== Enum.ProximityPromptStyle.Custom || visible.has(prompt)) {
      return;
    }
    const card = new PromptCard(prompt);
    visible.set(prompt, card);
    card.show(folder, () => {
      if (visible.get(prompt) !== card) return;
      visible.delete(prompt);
      card.hide();
    });
  });
}
