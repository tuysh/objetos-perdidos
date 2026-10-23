// Diálogo con NPCs (docs/direccion-arte.md, sección 8): una tarjeta de papel abajo con el retrato
// del que habla (su modelo de verdad, en 3D), su nombre en una etiqueta, el texto a máquina con
// la voz de cada personaje (balbuceo de common/shared/Sfx) y las opciones encima.
//   Pasar el texto: clic / tocar · E o Enter · A con mando
//   Elegir: clic · 1-4 · con mando, la cruceta y A (la primera ya está elegida)
//   Cerrar: B / Retroceso (es un modal de common/client/ui: mientras está abierto no hay prompts)
import { ContextActionService, GuiService, Players, RunService, Workspace } from '@rbxts/services';
import { InputModeChanged, inputMode, isGamepadCursorOn } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { type DialogueBox, Remotes } from 'game/shared/Remotes';

// Si te alejas más que esto del que habla, el diálogo se cierra.
const MAX_DISTANCE = 14;
// Segundos entre letra y letra; tras . , ? se espera seis veces más.
const LETTER_DELAY = 0.028;
const PUNCTUATION_PAUSE = 6;
const NUMBER_KEYS: Enum.KeyCode[] = [
  Enum.KeyCode.One,
  Enum.KeyCode.Two,
  Enum.KeyCode.Three,
  Enum.KeyCode.Four,
];
// Por encima de los controles del personaje (no salta ni cava mientras lees).
const ACTION_PRIORITY = 3000;

// La voz de cada quien (los Otros susurran; lo que late en la alcantarilla también)
const VOICES: Record<string, string> = {
  Cartero: 'voice.cartero',
  Oculista: 'voice.oculista',
  Visitante: 'voice.visitante',
  Late: 'voice.otro',
  Batida: 'voice.otro',
};

function voiceFor(npcName: string): string {
  const voice = VOICES[npcName];
  if (voice !== undefined) {
    return voice;
  }
  if (npcName.sub(1, 4) === 'Otro') {
    return 'voice.otro';
  }
  return 'voice.generic';
}

function isPausePunctuation(code: number): boolean {
  const PERIOD = 46;
  const COMMA = 44;
  const QUESTION_MARK = 63;
  return code === PERIOD || code === COMMA || code === QUESTION_MARK;
}

function findNpc(npcName: string): Instance | undefined {
  return Workspace.FindFirstChild('Npcs')?.FindFirstChild(npcName);
}

function npcPosition(npcName: string): Vector3 | undefined {
  const npc = findNpc(npcName);
  if (npc?.IsA('Model')) {
    return npc.GetPivot().Position;
  }
  if (npc?.IsA('BasePart')) {
    return npc.Position;
  }
  return undefined;
}

// Deja solo lo que se ve: el retrato es una copia del modelo y no debe sonar ni tener prompts.
function removeNonVisuals(root: Instance) {
  for (const descendant of root.GetDescendants()) {
    const isNonVisual =
      descendant.IsA('BillboardGui') ||
      descendant.IsA('ProximityPrompt') ||
      descendant.IsA('Sound') ||
      descendant.IsA('ParticleEmitter') ||
      descendant.IsA('Light') ||
      descendant.IsA('Script') ||
      descendant.IsA('LocalScript');
    if (isNonVisual) {
      descendant.Destroy();
    }
  }
}

class DialogueWindow {
  private readonly box: TextButton;
  private readonly portraitView: ViewportFrame;
  private readonly portraitCamera: Camera;
  private readonly portraitInitial: TextLabel;
  private readonly nameLabel: TextLabel;
  private readonly textLabel: TextLabel;
  private readonly continueHint: Frame;
  private readonly continueArrow: Frame;
  private readonly optionsFrame: Frame;

  private dialogue: DialogueBox | undefined;
  private lineIndex = 0;
  private isTyping = false;
  // Cada línea nueva (o cerrar) sube este número: así el hilo que escribía la anterior se detiene.
  private typingToken = 0;

  constructor() {
    const gui = Ui.screenGui('DialogueUi');
    gui.DisplayOrder = 60;

    this.box = this.buildBox(gui);
    const portrait = this.buildPortrait();
    this.portraitView = portrait.view;
    this.portraitCamera = portrait.camera;
    this.portraitInitial = portrait.initial;
    this.nameLabel = this.buildNameTag();
    this.textLabel = this.buildTextLabel();
    const hint = this.buildContinueHint();
    this.continueHint = hint.frame;
    this.continueArrow = hint.arrow;
    this.optionsFrame = this.buildOptionsFrame();
  }

  // ---------- Construcción ----------

  private buildBox(gui: ScreenGui): TextButton {
    const box = Ui.make(
      'TextButton',
      {
        Name: 'Dialogue',
        Text: '',
        AutoButtonColor: false,
        Selectable: false,
        Modal: true, // libera el ratón en primera persona
        Size: new UDim2(0.92, 0, 0, 158),
        Position: new UDim2(0.5, 0, 1, -16),
        AnchorPoint: new Vector2(0.5, 1),
        BackgroundColor3: Colors.paper,
        Visible: false,
      },
      gui,
    );
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(780, 158) }, box);
    Ui.round(box, 18);
    Ui.outline(box, Colors.ink, 2.5);
    Ui.fitToScreen(box);
    return box;
  }

  // El modelo del que habla, en una ventanita redonda. Si no tiene cabeza, su inicial.
  private buildPortrait() {
    const frame = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(122, 122),
        Position: UDim2.fromOffset(16, 18),
        BackgroundColor3: Colors.lavender,
      },
      this.box,
    );
    Ui.round(frame, 0, 0.5);
    Ui.make('UIStroke', { Color: Colors.ink, Thickness: 2.5 }, frame);
    Ui.make('UIGradient', { Color: new ColorSequence(Colors.lavender, Colors.pink), Rotation: 90 }, frame);

    const view = Ui.make(
      'ViewportFrame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
        Ambient: Color3.fromRGB(200, 190, 210),
        LightColor: Color3.fromRGB(255, 244, 236),
        LightDirection: new Vector3(-0.5, -1, -0.6),
      },
      frame,
    );
    Ui.round(view, 0, 0.5);
    const camera = Ui.make('Camera', { FieldOfView: 28 }, view);
    view.CurrentCamera = camera;

    const initial = Ui.label(
      {
        Size: UDim2.fromScale(0.6, 0.6),
        Position: UDim2.fromScale(0.2, 0.2),
        FontFace: Fonts.title,
        TextColor3: Colors.ink,
        Visible: false,
      },
      frame,
    );
    return { view, camera, initial };
  }

  private buildNameTag(): TextLabel {
    const tag = Ui.card(
      {
        Size: UDim2.fromOffset(0, 32),
        AutomaticSize: Enum.AutomaticSize.X,
        Position: UDim2.fromOffset(150, -16),
        BackgroundColor3: Colors.rose,
        ZIndex: 3,
      },
      this.box,
    );
    const nameLabel = Ui.label(
      {
        Size: UDim2.fromOffset(0, 32),
        AutomaticSize: Enum.AutomaticSize.X,
        TextScaled: false,
        TextSize: 20,
        FontFace: Fonts.title,
        TextColor3: Colors.paper,
        ZIndex: 3,
      },
      tag,
    );
    Ui.padding(nameLabel, 14);
    return nameLabel;
  }

  private buildTextLabel(): TextLabel {
    return Ui.label(
      {
        Size: new UDim2(1, -176, 1, -52),
        Position: UDim2.fromOffset(156, 26),
        TextXAlignment: Enum.TextXAlignment.Left,
        TextYAlignment: Enum.TextYAlignment.Top,
        TextScaled: false,
        TextSize: 22,
        TextWrapped: true,
      },
      this.box,
    );
  }

  // La tecla para seguir (E / A) y una flechita que salta, abajo a la derecha.
  private buildContinueHint() {
    const frame = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(60, 26),
        Position: new UDim2(1, -14, 1, -10),
        AnchorPoint: new Vector2(1, 1),
        BackgroundTransparency: 1,
      },
      this.box,
    );
    Ui.glyph(Enum.KeyCode.E, Enum.KeyCode.ButtonA, { Size: UDim2.fromOffset(0, 24) }, frame);
    const arrow = Ui.icon('diamond', 13, Colors.rose, frame);
    arrow.Position = new UDim2(1, -7, 0.5, 0);
    return { frame, arrow };
  }

  private buildOptionsFrame(): Frame {
    const frame = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(0.6, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
        Position: new UDim2(1, -18, 0, -14),
        AnchorPoint: new Vector2(1, 1),
        BackgroundTransparency: 1,
        Visible: false,
      },
      this.box,
    );
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(400, 400) }, frame);
    Ui.make(
      'UIListLayout',
      {
        Padding: new UDim(0, 8),
        VerticalAlignment: Enum.VerticalAlignment.Bottom,
        SortOrder: Enum.SortOrder.LayoutOrder,
      },
      frame,
    );
    return frame;
  }

  // ---------- Conexiones ----------

  start() {
    Ui.registerModal(this.box, { selectFirst: false, silent: true, onBack: () => this.close() });

    this.box.Activated.Connect(() => this.advance());

    Remotes.Dialogue.onClient((dialogue) => {
      if (!dialogue || dialogue.lines.size() === 0) {
        this.close();
        return;
      }
      this.open(dialogue);
    });

    InputModeChanged.connect((mode) => {
      if (mode !== 'gamepad' || !this.optionsFrame.Visible || isGamepadCursorOn()) {
        return;
      }
      const selected = GuiService.SelectedObject;
      if (!selected?.IsDescendantOf(this.optionsFrame)) {
        this.selectFirstOption();
      }
    });

    RunService.Heartbeat.Connect(() => this.update());
  }

  // Cada cuadro: la flechita salta y, si te alejaste del que habla, se cierra.
  private update() {
    if (!this.dialogue) {
      return;
    }
    this.continueArrow.Position = new UDim2(1, -7, 0.5, math.sin(os.clock() * 6) * 3);

    const speakerPosition = npcPosition(this.dialogue.npc);
    const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
    if (!speakerPosition || !root?.IsA('BasePart')) {
      return;
    }
    if (speakerPosition.sub(root.Position).Magnitude > MAX_DISTANCE) {
      this.close();
    }
  }

  // ---------- Abrir y cerrar ----------

  private open(dialogue: DialogueBox) {
    Ui.waitForFonts();
    this.close();
    this.dialogue = dialogue;
    this.lineIndex = 0;
    this.nameLabel.Text = dialogue.speaker;
    this.showPortrait(dialogue.npc, dialogue.speaker);
    this.box.Visible = true;
    Sfx.play('ui.page', { volume: 0.35 });
    Ui.popIn(this.box, 0.94, 0.18);
    this.bindKeys();
    this.typeLine(dialogue.lines[0]);
  }

  private close() {
    this.typingToken += 1;
    this.dialogue = undefined;
    this.box.Visible = false;
    this.optionsFrame.Visible = false;
    ContextActionService.UnbindAction('DialogueNext');
    ContextActionService.UnbindAction('DialogueNumbers');
    for (const child of this.optionsFrame.GetChildren()) {
      if (child.IsA('TextButton')) {
        child.Destroy();
      }
    }
  }

  private showPortrait(npcName: string, speaker: string) {
    for (const child of this.portraitView.GetChildren()) {
      if (!child.IsA('Camera')) {
        child.Destroy();
      }
    }

    const [firstLetter] = utf8.codepoint(speaker, 1);
    this.portraitInitial.Text = utf8.char(firstLetter ?? 63).upper();

    const model = findNpc(npcName);
    const head = model?.FindFirstChild('Head', true);
    if (!model?.IsA('Model') || !head?.IsA('BasePart')) {
      this.portraitInitial.Visible = true;
      return;
    }
    this.portraitInitial.Visible = false;

    const copy = model.Clone();
    removeNonVisuals(copy);
    copy.Parent = this.portraitView;

    const eyePosition = head.CFrame.mul(new CFrame(0.4, 0.25, -4.2)).Position;
    const lookTarget = head.Position.add(new Vector3(0, -0.1, 0));
    this.portraitCamera.CFrame = CFrame.lookAt(eyePosition, lookTarget);
  }

  // ---------- Teclas ----------

  // A / E / Enter pasan el texto. Con las opciones a la vista, A elige la seleccionada (de eso se
  // encarga la selección del mando) y 1-4 eligen directo.
  private bindKeys() {
    ContextActionService.BindActionAtPriority(
      'DialogueNext',
      (_action, state, input) => this.onContinueKey(state, input),
      false,
      ACTION_PRIORITY,
      Enum.KeyCode.ButtonA,
      Enum.KeyCode.E,
      Enum.KeyCode.Return,
    );

    ContextActionService.BindActionAtPriority(
      'DialogueNumbers',
      (_action, state, input) => {
        if (state === Enum.UserInputState.Begin) {
          const optionIndex = NUMBER_KEYS.indexOf(input.KeyCode);
          if (optionIndex >= 0) {
            this.choose(optionIndex);
          }
        }
        return Enum.ContextActionResult.Pass;
      },
      false,
      ACTION_PRIORITY,
      ...NUMBER_KEYS,
    );
  }

  private onContinueKey(state: Enum.UserInputState, input: InputObject): Enum.ContextActionResult {
    const pressed = state === Enum.UserInputState.Begin;

    if (!this.optionsFrame.Visible) {
      if (pressed) {
        this.advance();
      }
      return Enum.ContextActionResult.Sink;
    }

    // Hay opciones: solo A con mando hace algo, y casi siempre lo resuelve la selección de Roblox.
    if (input.KeyCode !== Enum.KeyCode.ButtonA) {
      return Enum.ContextActionResult.Sink;
    }
    if (isGamepadCursorOn()) {
      return Enum.ContextActionResult.Pass;
    }
    const selected = GuiService.SelectedObject;
    if (selected?.IsDescendantOf(this.optionsFrame)) {
      return Enum.ContextActionResult.Pass;
    }
    if (pressed) {
      if (this.optionsFrame.FindFirstChild('Option1')) {
        this.selectFirstOption();
      } else {
        this.choose(0);
      }
    }
    return Enum.ContextActionResult.Sink;
  }

  // ---------- Texto ----------

  // Escribe la línea letra por letra; cada dos letras, una sílaba de la voz del que habla.
  private typeLine(line: string) {
    if (!this.dialogue) {
      return;
    }
    this.typingToken += 1;
    const myToken = this.typingToken;
    this.isTyping = true;
    this.continueHint.Visible = false;
    this.textLabel.Text = line;
    this.textLabel.MaxVisibleGraphemes = 0;
    const voice = voiceFor(this.dialogue.npc);
    const SPACE = 32;

    task.spawn(() => {
      let visibleLetters = 0;
      for (const [, code] of utf8.codes(line)) {
        if (this.typingToken !== myToken) {
          return;
        }
        visibleLetters += 1;
        this.textLabel.MaxVisibleGraphemes = visibleLetters;
        if (visibleLetters % 2 === 1 && code !== SPACE) {
          Sfx.play(voice, { volume: 0.5, vary: 0.06 });
        }
        task.wait(isPausePunctuation(code) ? LETTER_DELAY * PUNCTUATION_PAUSE : LETTER_DELAY);
      }
      if (this.typingToken === myToken) {
        this.finishLine();
      }
    });
  }

  // Muestra la línea completa; si era la última y hay opciones, las saca.
  private finishLine() {
    if (!this.dialogue) {
      return;
    }
    this.typingToken += 1;
    this.isTyping = false;
    this.textLabel.MaxVisibleGraphemes = -1;
    this.continueHint.Visible = true;

    const isLastLine = this.lineIndex === this.dialogue.lines.size() - 1;
    const hasOptions = this.dialogue.options.size() > 0;
    if (isLastLine && hasOptions && !this.optionsFrame.Visible) {
      this.showOptions();
    }
  }

  // Clic / E / A: si la línea se está escribiendo, la termina; si no, pasa a la siguiente o cierra.
  private advance() {
    if (!this.dialogue || !this.box.Visible) {
      return;
    }
    if (this.isTyping) {
      this.finishLine();
      return;
    }
    const hasNextLine = this.lineIndex + 1 < this.dialogue.lines.size();
    if (hasNextLine) {
      this.lineIndex += 1;
      this.typeLine(this.dialogue.lines[this.lineIndex]);
    } else if (this.dialogue.options.size() === 0) {
      this.close();
    }
  }

  // ---------- Opciones ----------

  private showOptions() {
    if (!this.dialogue) {
      return;
    }
    this.continueHint.Visible = false;

    const buttons: TextButton[] = [];
    this.dialogue.options.forEach((option, optionIndex) => {
      const optionButton = Ui.button(
        option.label,
        {
          Name: `Option${optionIndex + 1}`,
          Size: new UDim2(1, 0, 0, 44),
          LayoutOrder: optionIndex,
          BackgroundColor3: optionIndex === 0 ? Colors.pink : Colors.lavender,
        },
        this.optionsFrame,
        () => this.choose(optionIndex),
      );
      const numberKey = NUMBER_KEYS[optionIndex];
      if (numberKey !== undefined) {
        Ui.glyphHint(optionButton, numberKey, undefined);
      }
      buttons.push(optionButton);
    });

    // La cruceta sube y baja por la lista
    buttons.forEach((optionButton, i) => {
      optionButton.NextSelectionUp = buttons[i - 1];
      optionButton.NextSelectionDown = buttons[i + 1];
    });

    this.optionsFrame.Visible = this.dialogue.options.size() > 0;
    if (inputMode() === 'gamepad' && !isGamepadCursorOn()) {
      this.selectFirstOption();
    }
  }

  private selectFirstOption() {
    const first = this.optionsFrame.FindFirstChild('Option1');
    if (first?.IsA('GuiObject')) {
      GuiService.SelectedObject = first;
    }
  }

  // El servidor responde con otro diálogo o con undefined (cerrar).
  private choose(optionIndex: number) {
    const option = this.dialogue?.options[optionIndex];
    if (!this.dialogue || !option || !this.optionsFrame.Visible) {
      return;
    }
    Remotes.DialogueChoice.fireServer(this.dialogue.npc, option.id);
    this.close();
  }
}

export function startDialogueUi() {
  new DialogueWindow().start();
}
