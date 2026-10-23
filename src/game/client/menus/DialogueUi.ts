// Diálogo con NPCs (docs/direccion-arte.md, sección 8): una tarjeta de papel abajo con el retrato
// del que habla (su modelo de verdad, en 3D), su nombre en una etiqueta, el texto a máquina con
// la voz de cada personaje (balbuceo de common/shared/Sfx) y las opciones encima.
//   Pasar el texto: clic / tocar · E o Enter · A con mando
//   Elegir: clic · 1-4 · con mando, la cruceta y A (la primera ya está elegida)
//   Cerrar: B / Retroceso (es un modal de common/client/ui: mientras está abierto no hay prompts)
import {
  ContextActionService,
  GuiService,
  Players,
  RunService,
  TweenService,
  Workspace,
} from '@rbxts/services';
import {
  InputModeChanged,
  inputMode,
  isGamepadCursorOn,
} from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { type DialogueBox, Remotes } from 'game/shared/Remotes';

const MAX_DISTANCE = 14;
const LETTER_DELAY = 0.028;
const NUMBER_KEYS: Enum.KeyCode[] = [
  Enum.KeyCode.One,
  Enum.KeyCode.Two,
  Enum.KeyCode.Three,
  Enum.KeyCode.Four,
];

// La voz de cada quien (los Otros susurran; lo que late en la alcantarilla también)
const VOICES: Record<string, string> = {
  Cartero: 'voice.cartero',
  Oculista: 'voice.oculista',
  Visitante: 'voice.visitante',
  Late: 'voice.otro',
  Batida: 'voice.otro',
};

function voiceFor(npc: string): string {
  const mapped = VOICES[npc];
  if (mapped !== undefined) {
    return mapped;
  }
  return npc.sub(1, 4) === 'Otro' ? 'voice.otro' : 'voice.generic';
}

function stripNonVisuals(root: Instance) {
  for (const descendant of root.GetDescendants()) {
    if (
      descendant.IsA('BillboardGui') ||
      descendant.IsA('ProximityPrompt') ||
      descendant.IsA('Sound') ||
      descendant.IsA('ParticleEmitter') ||
      descendant.IsA('Light') ||
      descendant.IsA('Script') ||
      descendant.IsA('LocalScript')
    ) {
      descendant.Destroy();
    }
  }
}

function npcWorldPosition(npcName: string): Vector3 | undefined {
  const npcsFolder = Workspace.FindFirstChild('Npcs');
  const model = npcsFolder?.FindFirstChild(npcName);
  if (!model) {
    return undefined;
  }
  if (model.IsA('Model')) {
    return model.GetPivot().Position;
  }
  if (model.IsA('BasePart')) {
    return model.Position;
  }
  return undefined;
}

export function startDialogueUi() {
  const player = Players.LocalPlayer;
  const gui = Ui.screenGui('DialogueUi');
  gui.DisplayOrder = 60;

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
  Ui.make(
    'UISizeConstraint',
    {
      MaxSize: new Vector2(780, 158),
    },
    box,
  );
  Ui.round(box, 18);
  Ui.outline(box, Colors.ink, 2.5);
  Ui.fitToScreen(box);

  // Retrato: el modelo del que habla, en una ventanita redonda
  const portraitFrame = Ui.make(
    'Frame',
    {
      Size: UDim2.fromOffset(122, 122),
      Position: UDim2.fromOffset(16, 18),
      BackgroundColor3: Colors.lavender,
    },
    box,
  );
  Ui.round(portraitFrame, 0, 0.5);
  Ui.make(
    'UIStroke',
    {
      Color: Colors.ink,
      Thickness: 2.5,
    },
    portraitFrame,
  );
  Ui.make(
    'UIGradient',
    {
      Color: new ColorSequence(Colors.lavender, Colors.pink),
      Rotation: 90,
    },
    portraitFrame,
  );

  const view = Ui.make(
    'ViewportFrame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundTransparency: 1,
      Ambient: Color3.fromRGB(200, 190, 210),
      LightColor: Color3.fromRGB(255, 244, 236),
      LightDirection: new Vector3(-0.5, -1, -0.6),
    },
    portraitFrame,
  );
  Ui.round(view, 0, 0.5);
  const camera = Ui.make(
    'Camera',
    {
      FieldOfView: 28,
    },
    view,
  );
  view.CurrentCamera = camera;

  const initialLabel = Ui.label(
    {
      Size: UDim2.fromScale(0.6, 0.6),
      Position: UDim2.fromScale(0.2, 0.2),
      FontFace: Fonts.title,
      TextColor3: Colors.ink,
      Visible: false,
    },
    portraitFrame,
  );

  const tag = Ui.card(
    {
      Size: UDim2.fromOffset(0, 32),
      AutomaticSize: Enum.AutomaticSize.X,
      Position: UDim2.fromOffset(150, -16),
      BackgroundColor3: Colors.rose,
      ZIndex: 3,
    },
    box,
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

  const textLabel = Ui.label(
    {
      Size: new UDim2(1, -176, 1, -52),
      Position: UDim2.fromOffset(156, 26),
      TextXAlignment: Enum.TextXAlignment.Left,
      TextYAlignment: Enum.TextYAlignment.Top,
      TextScaled: false,
      TextSize: 22,
      TextWrapped: true,
    },
    box,
  );

  const hint = Ui.make(
    'Frame',
    {
      Size: UDim2.fromOffset(60, 26),
      Position: new UDim2(1, -14, 1, -10),
      AnchorPoint: new Vector2(1, 1),
      BackgroundTransparency: 1,
    },
    box,
  );
  Ui.glyph(
    Enum.KeyCode.E,
    Enum.KeyCode.ButtonA,
    {
      Size: UDim2.fromOffset(0, 24),
    },
    hint,
  );
  const arrow = Ui.icon('diamond', 13, Colors.rose, hint);
  arrow.Position = new UDim2(1, -7, 0.5, 0);

  const optionsFrame = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(0.6, 0),
      AutomaticSize: Enum.AutomaticSize.Y,
      Position: new UDim2(1, -18, 0, -14),
      AnchorPoint: new Vector2(1, 1),
      BackgroundTransparency: 1,
      Visible: false,
    },
    box,
  );
  Ui.make(
    'UISizeConstraint',
    {
      MaxSize: new Vector2(400, 400),
    },
    optionsFrame,
  );
  Ui.make(
    'UIListLayout',
    {
      Padding: new UDim(0, 8),
      VerticalAlignment: Enum.VerticalAlignment.Bottom,
      SortOrder: Enum.SortOrder.LayoutOrder,
    },
    optionsFrame,
  );

  let currentDialogue: DialogueBox | undefined;
  let lineIndex = 0;
  let isTyping = false;
  let token = 0;

  const close = () => {
    token += 1;
    currentDialogue = undefined;
    box.Visible = false;
    optionsFrame.Visible = false;
    ContextActionService.UnbindAction('DialogueNext');
    ContextActionService.UnbindAction('DialogueNumbers');
    for (const child of optionsFrame.GetChildren()) {
      if (child.IsA('TextButton')) {
        child.Destroy();
      }
    }
  };

  Ui.registerModal(box, {
    selectFirst: false,
    silent: true,
    onBack: close,
  });

  const renderPortrait = (npc: string, speaker: string) => {
    for (const child of view.GetChildren()) {
      if (!child.IsA('Camera')) {
        child.Destroy();
      }
    }
    const npcsFolder = Workspace.FindFirstChild('Npcs');
    const model = npcsFolder?.FindFirstChild(npc);
    const head = model?.FindFirstChild('Head', true);
    const hasHeadModel =
      model !== undefined &&
      head !== undefined &&
      model.IsA('Model') &&
      head.IsA('BasePart');

    initialLabel.Visible = !hasHeadModel;
    const [firstCode] = utf8.codepoint(speaker, 1);
    initialLabel.Text = utf8.char(firstCode ?? 63).upper();
    if (!hasHeadModel) {
      return;
    }

    const clone = model.Clone();
    stripNonVisuals(clone);
    clone.Parent = view;

    const focus = head.CFrame;
    const eyePosition = focus.mul(new CFrame(0.4, 0.25, -4.2)).Position;
    const lookTarget = focus.Position.add(new Vector3(0, -0.1, 0));
    camera.CFrame = CFrame.lookAt(eyePosition, lookTarget);
  };

  const chooseOption = (optionIndex: number) => {
    const option = currentDialogue?.options[optionIndex];
    if (!currentDialogue || !option || !optionsFrame.Visible) {
      return;
    }
    Remotes.DialogueChoice.fireServer(currentDialogue.npc, option.id);
    close(); // el servidor responde con otro Dialogue o con undefined
  };

  const showOptions = () => {
    if (!currentDialogue) {
      return;
    }
    hint.Visible = false;
    const buttons: TextButton[] = [];
    currentDialogue.options.forEach((option, i) => {
      const optionButton = Ui.button(
        option.label,
        {
          Name: `Option${i + 1}`,
          Size: new UDim2(1, 0, 0, 44),
          LayoutOrder: i,
          BackgroundColor3: i === 0 ? Colors.pink : Colors.lavender,
        },
        optionsFrame,
        () => {
          return chooseOption(i);
        },
      );
      const key = NUMBER_KEYS[i];
      if (key !== undefined) {
        Ui.glyphHint(optionButton, key, undefined);
      }
      buttons.push(optionButton);
    });
    buttons.forEach((optionButton, i) => {
      optionButton.NextSelectionUp = buttons[i - 1];
      optionButton.NextSelectionDown = buttons[i + 1];
    });
    optionsFrame.Visible = currentDialogue.options.size() > 0;
    if (inputMode() === 'gamepad' && !isGamepadCursorOn()) {
      const first = optionsFrame.FindFirstChild('Option1');
      if (first && first.IsA('GuiObject')) {
        GuiService.SelectedObject = first;
      }
    }
  };

  InputModeChanged.connect((mode) => {
    if (mode === 'gamepad' && optionsFrame.Visible && !isGamepadCursorOn()) {
      const selected = GuiService.SelectedObject;
      if (!selected || !selected.IsDescendantOf(optionsFrame)) {
        const first = optionsFrame.FindFirstChild('Option1');
        if (first && first.IsA('GuiObject')) {
          GuiService.SelectedObject = first;
        }
      }
    }
  });

  // Escribe la línea letra por letra; cada dos letras, una sílaba de la voz del que habla
  const typeLine = (line: string) => {
    if (!currentDialogue) {
      return;
    }
    token += 1;
    const currentToken = token;
    isTyping = true;
    hint.Visible = false;
    textLabel.Text = line;
    textLabel.MaxVisibleGraphemes = 0;
    const voice = voiceFor(currentDialogue.npc);

    task.spawn(() => {
      let graphemeCount = 0;
      for (const [, code] of utf8.codes(line)) {
        if (token !== currentToken) {
          return;
        }
        graphemeCount += 1;
        textLabel.MaxVisibleGraphemes = graphemeCount;
        if (graphemeCount % 2 === 1 && code !== 32) {
          Sfx.play(voice, {
            volume: 0.5,
            vary: 0.06,
          });
        }
        const isPausePunctuation = code === 46 || code === 44 || code === 63; // . , ?
        task.wait(isPausePunctuation ? LETTER_DELAY * 6 : LETTER_DELAY);
      }
      if (token === currentToken && currentDialogue) {
        isTyping = false;
        textLabel.MaxVisibleGraphemes = -1;
        hint.Visible = true;
        const isLastLine = lineIndex === currentDialogue.lines.size() - 1;
        if (
          isLastLine &&
          currentDialogue.options.size() > 0 &&
          !optionsFrame.Visible
        ) {
          showOptions();
        }
      }
    });
  };

  const advanceLine = () => {
    if (!currentDialogue || !box.Visible) {
      return;
    }
    if (isTyping) {
      // Primero termina de escribir la línea actual
      token += 1;
      isTyping = false;
      textLabel.MaxVisibleGraphemes = -1;
      hint.Visible = true;
      const isLastLine = lineIndex === currentDialogue.lines.size() - 1;
      if (
        isLastLine &&
        currentDialogue.options.size() > 0 &&
        !optionsFrame.Visible
      ) {
        showOptions();
      }
      return;
    }
    if (lineIndex + 1 < currentDialogue.lines.size()) {
      lineIndex += 1;
      typeLine(currentDialogue.lines[lineIndex]);
    } else if (currentDialogue.options.size() === 0) {
      close();
    }
  };

  const open = (data: DialogueBox) => {
    Ui.waitForFonts();
    close();
    currentDialogue = data;
    lineIndex = 0;
    nameLabel.Text = data.speaker;
    renderPortrait(data.npc, data.speaker);
    box.Visible = true;
    Sfx.play('ui.page', {
      volume: 0.35,
    });

    const fit = box.FindFirstChild('Fit');
    if (fit && fit.IsA('UIScale')) {
      const targetScale = Ui.screenScale();
      fit.Scale = targetScale * 0.94;
      TweenService.Create(fit, new TweenInfo(0.18, Enum.EasingStyle.Back), {
        Scale: targetScale,
      }).Play();
    }

    // A / E / Enter pasan el texto (y no saltan ni cavan); con las opciones a la vista, A elige
    // la seleccionada (la maneja la selección del mando). 1-4 eligen.
    ContextActionService.BindActionAtPriority(
      'DialogueNext',
      (_action, state, input) => {
        if (optionsFrame.Visible) {
          if (input.KeyCode === Enum.KeyCode.ButtonA) {
            if (isGamepadCursorOn()) {
              return Enum.ContextActionResult.Pass;
            }
            const selected = GuiService.SelectedObject;
            if (selected && selected.IsDescendantOf(optionsFrame)) {
              return Enum.ContextActionResult.Pass;
            }
            if (state === Enum.UserInputState.Begin) {
              const first = optionsFrame.FindFirstChild('Option1');
              if (first && first.IsA('GuiObject')) {
                GuiService.SelectedObject = first;
              } else {
                chooseOption(0);
              }
            }
            return Enum.ContextActionResult.Sink;
          }
          return Enum.ContextActionResult.Sink;
        }
        if (state === Enum.UserInputState.Begin) {
          advanceLine();
        }
        return Enum.ContextActionResult.Sink;
      },
      false,
      3000,
      Enum.KeyCode.ButtonA,
      Enum.KeyCode.E,
      Enum.KeyCode.Return,
    );

    ContextActionService.BindActionAtPriority(
      'DialogueNumbers',
      (_action, state, input) => {
        if (state === Enum.UserInputState.Begin) {
          const index = NUMBER_KEYS.indexOf(input.KeyCode);
          if (index >= 0) {
            chooseOption(index);
          }
        }
        return Enum.ContextActionResult.Pass;
      },
      false,
      3000,
      ...NUMBER_KEYS,
    );

    typeLine(data.lines[0]);
  };

  box.Activated.Connect(advanceLine);

  Remotes.Dialogue.onClient((data) => {
    if (!data || data.lines.size() === 0) {
      close();
      return;
    }
    open(data);
  });

  // Te alejas: se cierra. La flechita salta.
  RunService.Heartbeat.Connect(() => {
    if (!currentDialogue) {
      return;
    }
    arrow.Position = new UDim2(1, -7, 0.5, math.sin(os.clock() * 6) * 3);
    const npcPos = npcWorldPosition(currentDialogue.npc);
    const root = player.Character?.FindFirstChild('HumanoidRootPart');
    if (npcPos && root && root.IsA('BasePart')) {
      if (npcPos.sub(root.Position).Magnitude > MAX_DISTANCE) {
        close();
      }
    }
  });
}
