// Notas de Sol: la del día (al leerla en la mesa, y una vez al empezar) y la que deja Sol al
// entregarle un objeto (el fragmento "nota_N", con su sonido único de fragmento que da CollectionUi).
// Una hoja de cuaderno un poco torcida, pegada con cinta, con letra a mano. Se cierra con B / A / X.
import { ContextActionService } from '@rbxts/services';
import { isGamepadCursorOn } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { fragmentById, solNoteFragmentId } from 'common/shared/Fragments';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { rules } from 'game/client/Mode';
import { Remotes } from 'game/shared/Remotes';
import { SolNotes } from 'game/shared/story/SolNotes';
import { SystemLines } from 'game/shared/story/SystemLines';

const PAPER_COLOR = Color3.fromRGB(250, 244, 226);
const RULED_LINE_COLOR = Color3.fromRGB(196, 214, 236);
const NOTE_INK_COLOR = Color3.fromRGB(46, 38, 60);
const RULED_LINE_COUNT = 14;
const RULED_LINE_SPACING = 26;
const FIRST_NOTE_DELAY = 4;
// Por encima del modal (que también escucha A), para que A cierre la nota
const FOLD_ACTION_PRIORITY = 3100;

const TAPE_STRIPS: { position: UDim2; rotation: number }[] = [
  { position: UDim2.fromOffset(-12, -8), rotation: -32 },
  { position: new UDim2(1, -60, 0, -10), rotation: 28 },
];

class NoteWindow {
  private readonly sheet: Frame;
  private readonly heading: TextLabel;
  private readonly scroll: ScrollingFrame;
  private readonly body: TextLabel;

  constructor() {
    const gui = Ui.screenGui('NoteUi');
    gui.DisplayOrder = 60;

    this.sheet = this.buildSheet(gui);
    this.drawNotebookLines();
    this.drawTape();
    this.heading = Ui.label(
      {
        Size: new UDim2(1, -110, 0, 34),
        Position: UDim2.fromOffset(52, 14),
        TextXAlignment: Enum.TextXAlignment.Left,
        FontFace: Fonts.hand,
        TextColor3: Colors.rose,
      },
      this.sheet,
    );
    this.scroll = this.buildScroll();
    this.body = Ui.make(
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
      this.scroll,
    );
    this.buildButtons();
  }

  // ---------- Construcción ----------

  private buildSheet(gui: ScreenGui): Frame {
    const sheet = Ui.make(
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
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(470, 470) }, sheet);
    Ui.round(sheet, 6);
    Ui.outline(sheet, Colors.ink, 2);
    Ui.fitToScreen(sheet);
    return sheet;
  }

  // Renglones azules y el margen rosa de un cuaderno.
  private drawNotebookLines() {
    for (let i = 1; i <= RULED_LINE_COUNT; i++) {
      Ui.make(
        'Frame',
        {
          Size: new UDim2(1, -24, 0, 1),
          Position: UDim2.fromOffset(12, 60 + i * RULED_LINE_SPACING),
          BackgroundColor3: RULED_LINE_COLOR,
          BorderSizePixel: 0,
        },
        this.sheet,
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
      this.sheet,
    );
  }

  // Dos tiras de cinta en las esquinas de arriba.
  private drawTape() {
    for (const strip of TAPE_STRIPS) {
      const tape = Ui.make(
        'Frame',
        {
          Size: UDim2.fromOffset(78, 24),
          Position: strip.position,
          Rotation: strip.rotation,
          BackgroundColor3: Colors.butter,
          BackgroundTransparency: 0.25,
          ZIndex: 5,
        },
        this.sheet,
      );
      Ui.make('UIStroke', { Color: Colors.warn, Thickness: 1, Transparency: 0.5 }, tape);
    }
  }

  private buildScroll(): ScrollingFrame {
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
      this.sheet,
    );
    Ui.listLayout(scroll, 14);
    return scroll;
  }

  // "Doblar la nota" al final del texto y una X arriba a la derecha.
  private buildButtons() {
    const foldButton = Ui.button(
      SystemLines.noteClose,
      {
        Name: 'Close',
        Size: UDim2.fromOffset(150, 44),
        LayoutOrder: 2,
        BackgroundColor3: Colors.pink,
        Modal: true,
      },
      this.scroll,
      () => this.close(),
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
      this.sheet,
      () => this.close(),
    );
    Ui.glyphHint(closeButton, Enum.KeyCode.Escape, Enum.KeyCode.ButtonB);
  }

  // ---------- Conexiones ----------

  start() {
    // selectFirst = false: empieza arriba del todo y con mando se baja con cualquiera de los dos
    // sticks o la cruceta sin saltar de golpe al botón del final.
    Ui.registerModal(this.sheet, { selectFirst: false, onBack: () => this.close() });

    this.sheet.GetPropertyChangedSignal('Visible').Connect(() => {
      if (this.sheet.Visible) {
        this.bindFoldKeys();
      } else {
        ContextActionService.UnbindAction('NoteFold');
      }
    });

    Remotes.OpenNote.onClient((info) => {
      const note = info ?? { day: 1 };
      let body = SolNotes.forDay(note);
      if (note.text !== undefined) {
        body = note.text;
      } else if (!rules().storyOn) {
        body = '';
      }
      this.show(SystemLines.noteDay(note.day), body);
    });

    // Al entregar el objeto N: la Nota N de Sol
    Remotes.SolNote.onClient((delivery) => {
      const fragment = fragmentById.get(solNoteFragmentId(delivery));
      if (fragment) {
        this.show(fragment.title, fragment.text);
      }
    });

    // La nota del primer día, al poco de llegar. En duro no hay historia: la de hábitos sale en la mesa.
    task.delay(FIRST_NOTE_DELAY, () => {
      if (rules().storyOn) {
        this.show(SystemLines.noteDay(1), SolNotes.forDay({ day: 1 }));
      }
    });
  }

  // A o Enter doblan la nota (salvo que el cursor virtual del mando esté encendido).
  private bindFoldKeys() {
    ContextActionService.BindActionAtPriority(
      'NoteFold',
      (_action, state, input) => {
        if (state !== Enum.UserInputState.Begin) {
          return Enum.ContextActionResult.Pass;
        }
        if (input.KeyCode === Enum.KeyCode.ButtonA && isGamepadCursorOn()) {
          return Enum.ContextActionResult.Pass;
        }
        Sfx.play('ui.click', { volume: 0.28 });
        this.close();
        return Enum.ContextActionResult.Sink;
      },
      false,
      FOLD_ACTION_PRIORITY,
      Enum.KeyCode.ButtonA,
      Enum.KeyCode.Return,
    );
  }

  private show(heading: string, text: string) {
    Ui.waitForFonts();
    this.heading.Text = heading;
    this.body.Text = text;
    this.scroll.CanvasPosition = Vector2.zero;
    Sfx.play('ui.page', { volume: 0.5 });
    this.sheet.Visible = true;
  }

  private close() {
    this.sheet.Visible = false;
  }
}

export function startNoteUi() {
  new NoteWindow().start();
}
