// Ventanas de papel y pestañas (docs/direccion-arte.md, sección 8).
import { Colors, Fonts } from 'common/shared/Theme';
import { InputModeChanged, inputMode } from '../Input';
import { button, glyph, icon, label, make, outline, padding, round } from './Elements';
import { type ModalOptions, registerModal, registerTabs } from './Modals';
import { fitToScreen } from './Scale';

export interface Panel {
  frame: Frame;
  body: ScrollingFrame; // la lista bajo el título
}

// Ventana de papel con barra de título rosa→lavanda y botón X (B con mando). Centrada, 92 % × 86 %
// de la pantalla con tope `maxSize`. Ya es modal: se abre con frame.Visible = true.
export function panel(
  gui: ScreenGui,
  title: string,
  maxSize = new Vector2(460, 440),
  options?: ModalOptions,
): Panel {
  const frame = make(
    'Frame',
    {
      Name: 'Panel',
      Position: UDim2.fromScale(0.5, 0.5),
      AnchorPoint: new Vector2(0.5, 0.5),
      BackgroundColor3: Colors.paper,
      BorderSizePixel: 0,
      Active: true,
      Visible: false,
    },
    gui,
  );
  make('UISizeConstraint', { MaxSize: maxSize }, frame);
  round(frame, 18);
  outline(frame, Colors.ink, 2.5);

  addTitleBar(frame, title);
  const body = addScrollingBody(frame);
  fitToScreen(frame, new Vector2(0.92, 0.86));
  registerModal(frame, options);
  return { frame, body };
}

// La barra de arriba: el título a la izquierda y, a la derecha, B (con mando) y la X que cierra.
function addTitleBar(frame: Frame, title: string) {
  const bar = make(
    'Frame',
    {
      Name: 'TitleBar',
      Size: new UDim2(1, -14, 0, 56),
      Position: UDim2.fromOffset(7, 7),
      BackgroundColor3: new Color3(1, 1, 1),
      BorderSizePixel: 0,
    },
    frame,
  );
  round(bar, 12);
  make('UIGradient', { Color: new ColorSequence(Colors.pink, Colors.lavender) }, bar);
  outline(bar, Colors.ink, 1.5);

  const titleLabel = label(
    {
      Name: 'Title',
      Text: title,
      Size: new UDim2(1, -114, 1, -10),
      Position: UDim2.fromOffset(14, 5),
      TextXAlignment: Enum.TextXAlignment.Left,
      FontFace: Fonts.title,
    },
    bar,
  );
  make('UITextSizeConstraint', { MaxTextSize: 26 }, titleLabel);

  const close = button(
    '',
    {
      Name: 'Close',
      Size: UDim2.fromOffset(50, 46),
      Position: new UDim2(1, -6, 0.5, 0),
      AnchorPoint: new Vector2(1, 0.5),
      BackgroundColor3: Colors.pink,
      Modal: true, // con la cámara en primera persona, libera el ratón
      SelectionOrder: 100, // con mando se elige antes el contenido
      ZIndex: 3,
    },
    bar,
    () => {
      frame.Visible = false;
    },
  );
  icon('close', 26, Colors.ink, close).Position = UDim2.fromScale(0.5, 0.5);
  glyph(
    undefined,
    Enum.KeyCode.ButtonB,
    { Size: UDim2.fromOffset(0, 26), AnchorPoint: new Vector2(1, 0.5), Position: new UDim2(1, -64, 0.5, 0) },
    bar,
  );
}

// La lista bajo el título (crece hacia abajo y se desplaza).
function addScrollingBody(frame: Frame): ScrollingFrame {
  const body = make(
    'ScrollingFrame',
    {
      Name: 'Body',
      Size: new UDim2(1, -22, 1, -78),
      Position: UDim2.fromOffset(11, 70),
      BackgroundTransparency: 1,
      BorderSizePixel: 0,
      ScrollBarThickness: 6,
      ScrollBarImageColor3: Colors.rose,
      ScrollingDirection: Enum.ScrollingDirection.Y,
      AutomaticCanvasSize: Enum.AutomaticSize.Y,
      CanvasSize: new UDim2(),
      Active: true,
      Selectable: false,
    },
    frame,
  );
  padding(body, 4, 8, 4, 8);
  return body;
}

export interface TabDefinition {
  id: string;
  label: string;
}

// Medidas de los separadores y del espacio para los glifos de consola (no está en el anexo).
const TAB_HEIGHT = 50;
const TAB_GAP = 8;
const TAB_INSET = 34;
const TAB_WIDTH = 88;

function arrangeTabs(wrap: Frame, bar: Frame, buttons: TextButton[]) {
  let width = 0;
  const arrange = () => {
    const inset = inputMode() === 'gamepad' ? TAB_INSET : 0;
    bar.Size = new UDim2(1, -inset * 2, 1, 0);
    bar.Position = UDim2.fromOffset(inset, 0);
    const count = buttons.size();
    // El billete y la tienda caben en tres columnas. Los álbumes y las tablas admiten dos filas.
    const split = count > 3 && width - inset * 2 < count * TAB_WIDTH;
    const first = split ? math.ceil(count / 2) : count;
    wrap.Size = new UDim2(1, 0, 0, split ? TAB_HEIGHT * 2 + TAB_GAP : TAB_HEIGHT);
    buttons.forEach((tab, i) => {
      const second = i >= first;
      const columns = second ? count - first : first;
      const column = second ? i - first : i;
      const y = second ? TAB_HEIGHT + TAB_GAP : 0;
      tab.Position = new UDim2((column + 0.5) / columns, 0, 0, y + TAB_HEIGHT / 2);
      tab.Size = new UDim2(1 / columns, -TAB_GAP, 0, TAB_HEIGHT);
    });
  };
  wrap.GetPropertyChangedSignal('AbsoluteSize').Connect(() => {
    if (width === wrap.AbsoluteSize.X) return;
    width = wrap.AbsoluteSize.X;
    arrange();
  });
  const connection = InputModeChanged.connect(arrange);
  wrap.Destroying.Connect(() => connection.disconnect());
  arrange();
}

// Pestañas como separadores de carpeta. LB / RB las cambian mientras `owner` esté arriba (con sus
// glifos a los lados en mando).
export function tabs(
  parent: Instance,
  owner: GuiObject,
  items: TabDefinition[],
  current: string,
  onSelect: (id: string) => void,
  order = 0,
): Frame {
  const wrap = make('Frame', {
    Name: 'Tabs',
    Size: new UDim2(1, 0, 0, TAB_HEIGHT),
    BackgroundTransparency: 1,
    LayoutOrder: order,
  });
  const bar = make(
    'Frame',
    {
      Name: 'TabButtons',
      BackgroundTransparency: 1,
    },
    wrap,
  );
  glyph(
    undefined,
    Enum.KeyCode.ButtonL1,
    {
      Size: UDim2.fromOffset(0, 24),
      Position: new UDim2(0, 0, 0.5, 0),
      AnchorPoint: new Vector2(0, 0.5),
    },
    wrap,
  );
  glyph(
    undefined,
    Enum.KeyCode.ButtonR1,
    {
      Size: UDim2.fromOffset(0, 24),
      Position: new UDim2(1, 0, 0.5, 0),
      AnchorPoint: new Vector2(1, 0.5),
    },
    wrap,
  );
  const buttons = items.map((item, i) => {
    const active = item.id === current;
    const tab = button(
      item.label,
      {
        Name: `tab_${item.id}`,
        AnchorPoint: new Vector2(0.5, 0.5),
        LayoutOrder: i,
        SelectionOrder: 50,
        BackgroundColor3: active ? Colors.pink : Colors.lavender.Lerp(Colors.paper, 0.35),
      },
      bar,
      () => onSelect(item.id),
    );
    const pad = tab.FindFirstChildOfClass('UIPadding');
    if (pad) {
      pad.PaddingLeft = new UDim(0, 4);
      pad.PaddingRight = new UDim(0, 4);
    }
    const limit = tab.FindFirstChildOfClass('UITextSizeConstraint');
    if (limit) limit.MaxTextSize = 19;
    if (active) {
      const line = make(
        'Frame',
        {
          Name: 'Current',
          AnchorPoint: new Vector2(0.5, 1),
          Position: new UDim2(0.5, 0, 1, -2),
          Size: new UDim2(0.48, 0, 0, 3),
          BackgroundColor3: Colors.plum,
          BorderSizePixel: 0,
          Interactable: false,
        },
        tab,
      );
      round(line, 2);
    }
    return tab;
  });
  arrangeTabs(wrap, bar, buttons);
  wrap.Parent = parent;
  registerTabs(
    owner,
    items.map((item) => item.id),
    current,
    onSelect,
  );
  return wrap;
}
