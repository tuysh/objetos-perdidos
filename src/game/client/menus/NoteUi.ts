// Notas de Sol: la del día (al leerla en la mesa) y la que deja Sol al entregarle un objeto
// (el fragmento "nota_N", con su sonido único de fragmento que da CollectionUi).
// Una hoja de papel un poco torcida, pegada con cinta, con letra a mano. Se cierra con B / A / X.
import { ContextActionService } from '@rbxts/services';
import { isGamepadCursorOn } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { fragmentById, solNoteFragmentId } from 'common/shared/Fragments';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'game/shared/Remotes';
import { SolNotes } from 'game/shared/story/SolNotes';
import { SystemLines } from 'game/shared/story/SystemLines';

const PAPER_COLOR = Color3.fromRGB(250, 244, 226);
const LINE_COLOR = Color3.fromRGB(196, 214, 236);
const NOTE_INK_COLOR = Color3.fromRGB(46, 38, 60);

const TAPE_CORNERS: Array<{
  position: UDim2;
  rotation: number;
}> = [
  {
    position: UDim2.fromOffset(-12, -8),
    rotation: -32,
  },
  {
    position: new UDim2(1, -60, 0, -10),
    rotation: 28,
  },
];

export function startNoteUi() {
  const gui = Ui.screenGui('NoteUi');
  gui.DisplayOrder = 60;

  const frame = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(0.9, 0.84),
      Position: UDim2.fromScale(0.5, 0.5),
      AnchorPoint: new Vector2(0.5, 0.5),
      BackgroundColor3: PAPER_COLOR,
      Rotation: -1.5,
      Active: true,
      Visible: false,
    },
    gui,
  );
  Ui.make(
    'UISizeConstraint',
    {
      MaxSize: new Vector2(470, 470),
    },
    frame,
  );
  Ui.round(frame, 6);
  Ui.outline(frame, Colors.ink, 2);
  Ui.fitToScreen(frame);

  // Renglones de cuaderno y dos tiras de cinta en las esquinas
  for (let i = 1; i <= 14; i++) {
    Ui.make(
      'Frame',
      {
        Size: new UDim2(1, -24, 0, 1),
        Position: UDim2.fromOffset(12, 60 + i * 26),
        BackgroundColor3: LINE_COLOR,
        BorderSizePixel: 0,
      },
      frame,
    );
  }
  Ui.make(
    'Frame',
    {
      Size: new UDim2(0, 2, 1, -10),
      Position: UDim2.fromOffset(40, 5),
      BackgroundColor3: Colors.pink,
      BorderSizePixel: 0,
    },
    frame,
  );
  for (const corner of TAPE_CORNERS) {
    const tape = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(78, 24),
        Position: corner.position,
        Rotation: corner.rotation,
        BackgroundColor3: Colors.butter,
        BackgroundTransparency: 0.25,
        ZIndex: 5,
      },
      frame,
    );
    Ui.make(
      'UIStroke',
      {
        Color: Colors.warn,
        Thickness: 1,
        Transparency: 0.5,
      },
      tape,
    );
  }

  const heading = Ui.label(
    {
      Size: new UDim2(1, -110, 0, 34),
      Position: UDim2.fromOffset(52, 14),
      TextXAlignment: Enum.TextXAlignment.Left,
      FontFace: Fonts.hand,
      TextColor3: Colors.rose,
    },
    frame,
  );

  const scroll = Ui.make(
    'ScrollingFrame',
    {
      Size: new UDim2(1, -72, 1, -70),
      Position: UDim2.fromOffset(52, 56),
      BackgroundTransparency: 1,
      BorderSizePixel: 0,
      ScrollBarThickness: 6,
      ScrollBarImageColor3: Colors.rose,
      AutomaticCanvasSize: Enum.AutomaticSize.Y,
      CanvasSize: new UDim2(),
      Active: true,
      Selectable: false,
    },
    frame,
  );
  Ui.listLayout(scroll, 14);

  const bodyLabel = Ui.make(
    'TextLabel',
    {
      Size: new UDim2(1, -8, 0, 0),
      AutomaticSize: Enum.AutomaticSize.Y,
      BackgroundTransparency: 1,
      Text: '',
      RichText: true,
      TextColor3: NOTE_INK_COLOR,
      FontFace: Fonts.hand,
      TextSize: 23,
      TextWrapped: true,
      TextXAlignment: Enum.TextXAlignment.Left,
      TextYAlignment: Enum.TextYAlignment.Top,
    },
    scroll,
  );

  const close = () => {
    frame.Visible = false;
  };

  const foldButton = Ui.button(
    SystemLines.noteClose,
    {
      Name: 'Close',
      Size: UDim2.fromOffset(150, 44),
      LayoutOrder: 2,
      BackgroundColor3: Colors.pink,
      Modal: true,
    },
    scroll,
    close,
  );
  Ui.glyphHint(foldButton, Enum.KeyCode.Return, Enum.KeyCode.ButtonA);

  const closeButton = Ui.button(
    'X',
    {
      Size: UDim2.fromOffset(40, 34),
      Position: new UDim2(1, -10, 0, 12),
      AnchorPoint: new Vector2(1, 0),
      BackgroundColor3: Colors.rose,
      SelectionOrder: 100,
      ZIndex: 6,
    },
    frame,
    close,
  );
  Ui.glyphHint(closeButton, Enum.KeyCode.Escape, Enum.KeyCode.ButtonB);

  // selectFirst = false: empieza arriba del todo y en mando se baja con cualquiera de los dos
  // sticks o la cruceta sin saltar de golpe al botón del final.
  Ui.registerModal(frame, {
    selectFirst: false,
    onBack: close,
  });

  frame.GetPropertyChangedSignal('Visible').Connect(() => {
    if (frame.Visible) {
      ContextActionService.BindActionAtPriority(
        'NoteFold',
        (_action, state, input) => {
          if (state !== Enum.UserInputState.Begin) {
            return Enum.ContextActionResult.Pass;
          }
          if (input.KeyCode === Enum.KeyCode.ButtonA && isGamepadCursorOn()) {
            return Enum.ContextActionResult.Pass;
          }
          Sfx.play('ui.click', {
            volume: 0.28,
          });
          close();
          return Enum.ContextActionResult.Sink;
        },
        false,
        3100,
        Enum.KeyCode.ButtonA,
        Enum.KeyCode.Return,
      );
    } else {
      ContextActionService.UnbindAction('NoteFold');
    }
  });

  const showNote = (headText: string, text: string) => {
    Ui.waitForFonts();
    heading.Text = headText;
    bodyLabel.Text = text;
    scroll.CanvasPosition = Vector2.zero;
    Sfx.play('ui.page', {
      volume: 0.5,
    });
    frame.Visible = true;
  };

  Remotes.OpenNote.onClient((info) => {
    const day = info?.day ?? 1;
    showNote(
      SystemLines.noteDay(day),
      SolNotes.forDay(
        info ?? {
          day: 1,
        },
      ),
    );
  });

  // Al entregar el objeto N: la Nota N de Sol
  Remotes.SolNote.onClient((delivery) => {
    const fragment = fragmentById.get(solNoteFragmentId(delivery));
    if (fragment) {
      showNote(fragment.title, fragment.text);
    }
  });

  task.delay(4, () => {
    showNote(
      SystemLines.noteDay(1),
      SolNotes.forDay({
        day: 1,
      }),
    );
  });
}
