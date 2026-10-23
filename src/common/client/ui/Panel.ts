// Ventanas de papel y pestañas (docs/direccion-arte.md, sección 8).
import { Colors, Fonts } from 'common/shared/Theme';
import { InputModeChanged, inputMode } from '../Input';
import { button, glyph, label, make, outline, padding, round } from './Elements';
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
      Size: UDim2.fromScale(0.92, 0.86),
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
  fitToScreen(frame);
  registerModal(frame, options);
  return { frame, body };
}

// La barra de arriba: el título a la izquierda y, a la derecha, B (con mando) y la X que cierra.
function addTitleBar(frame: Frame, title: string) {
  const bar = make(
    'Frame',
    {
      Name: 'TitleBar',
      Size: new UDim2(1, -14, 0, 42),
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
      Size: new UDim2(1, -110, 1, -10),
      Position: UDim2.fromOffset(14, 5),
      TextXAlignment: Enum.TextXAlignment.Left,
      FontFace: Fonts.title,
    },
    bar,
  );
  make('UITextSizeConstraint', { MaxTextSize: 26 }, titleLabel);

  button(
    'X',
    {
      Name: 'Close',
      Size: UDim2.fromOffset(42, 32),
      Position: new UDim2(1, -6, 0.5, 0),
      AnchorPoint: new Vector2(1, 0.5),
      BackgroundColor3: Colors.rose,
      Modal: true, // con la cámara en primera persona, libera el ratón
      SelectionOrder: 100, // con mando se elige antes el contenido
      ZIndex: 3,
    },
    bar,
    () => {
      frame.Visible = false;
    },
  );
  glyph(
    undefined,
    Enum.KeyCode.ButtonB,
    { Size: UDim2.fromOffset(0, 26), AnchorPoint: new Vector2(1, 0.5), Position: new UDim2(1, -54, 0.5, 0) },
    bar,
  );
}

// La lista bajo el título (crece hacia abajo y se desplaza).
function addScrollingBody(frame: Frame): ScrollingFrame {
  const body = make(
    'ScrollingFrame',
    {
      Name: 'Body',
      Size: new UDim2(1, -22, 1, -64),
      Position: UDim2.fromOffset(11, 56),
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
  const wrap = make(
    'Frame',
    {
      Name: 'Tabs',
      Size: new UDim2(1, 0, 0, 40),
      BackgroundTransparency: 1,
      LayoutOrder: order,
    },
    parent,
  );
  const bar = make(
    'Frame',
    {
      Name: 'TabButtons',
      BackgroundTransparency: 1,
    },
    wrap,
  );
  const placeBar = () => {
    const inset = inputMode() === 'gamepad' ? 34 : 0;
    bar.Size = new UDim2(1, -inset * 2, 1, 0);
    bar.Position = UDim2.fromOffset(inset, 0);
  };
  placeBar();
  const connection = InputModeChanged.connect(placeBar);
  wrap.Destroying.Connect(() => connection.disconnect());
  make(
    'UIListLayout',
    {
      FillDirection: Enum.FillDirection.Horizontal,
      Padding: new UDim(0, 6),
      VerticalAlignment: Enum.VerticalAlignment.Center,
      SortOrder: Enum.SortOrder.LayoutOrder,
    },
    bar,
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
  items.forEach((item, i) => {
    button(
      item.label,
      {
        Name: `tab_${item.id}`,
        Size: new UDim2(1 / items.size(), -6, 1, -4),
        LayoutOrder: i,
        SelectionOrder: 50,
        BackgroundColor3: item.id === current ? Colors.rose : Colors.lavender,
      },
      bar,
      () => onSelect(item.id),
    );
  });
  registerTabs(
    owner,
    items.map((item) => item.id),
    current,
    onSelect,
  );
  return wrap;
}
