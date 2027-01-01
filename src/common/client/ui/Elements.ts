// Piezas de la interfaz con el tema (docs/direccion-arte.md, sección 8): texto, tarjetas de papel,
// botones gorditos con sonido, iconos dibujados, glifos de teclas y filas de lista.
// Los símbolos de texto (✦ ♥ ⌂ ✕ ▲…) no están en las fuentes del tema y en consola salen como []:
// aquí solo hay letras, números y puntuación; los iconos se dibujan con marcos (icon()).
import { Players, TweenService } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts, TextSizes, textColorOn } from 'common/shared/Theme';
import { glyphFor, InputModeChanged, rumble } from '../Input';
import { reducedMotion } from './Scale';

export type Props<T extends keyof CreatableInstances> = Partial<
  WritableInstanceProperties<CreatableInstances[T]>
>;

// Crea una instancia con sus propiedades y, al final, su padre.
export function make<T extends keyof CreatableInstances>(
  className: T,
  props: Props<T> = {},
  parent?: Instance,
): CreatableInstances[T] {
  const instance = new Instance(className);
  for (const [key, value] of pairs(props)) {
    (instance as unknown as Record<string, unknown>)[key as string] = value;
  }
  if (parent) {
    instance.Parent = parent;
  }
  return instance;
}

// Esquinas redondas: `scale` 0.5 = círculo.
export function round(target: GuiObject, pixels = 0, scale = 0): UICorner {
  return make('UICorner', { CornerRadius: new UDim(scale, pixels) }, target);
}

export function outline(target: GuiObject, color = Colors.ink, thickness = 2): UIStroke {
  return make(
    'UIStroke',
    {
      Color: color,
      Thickness: thickness,
      ApplyStrokeMode: Enum.ApplyStrokeMode.Border,
    },
    target,
  );
}

export function padding(target: GuiObject, left: number, right = left, top = 0, bottom = top): UIPadding {
  return make(
    'UIPadding',
    {
      PaddingLeft: new UDim(0, left),
      PaddingRight: new UDim(0, right),
      PaddingTop: new UDim(0, top),
      PaddingBottom: new UDim(0, bottom),
    },
    target,
  );
}

export function listLayout(
  target: GuiObject,
  gap = 6,
  direction: Enum.FillDirection = Enum.FillDirection.Vertical,
): UIListLayout {
  return make(
    'UIListLayout',
    {
      Padding: new UDim(0, gap),
      FillDirection: direction,
      SortOrder: Enum.SortOrder.LayoutOrder,
    },
    target,
  );
}

// `overlay`: cubre toda la pantalla (también los bordes del móvil).
export function screenGui(name: string, overlay = false): ScreenGui {
  const gui = make('ScreenGui', { Name: name, ResetOnSpawn: false });
  if (overlay) {
    gui.IgnoreGuiInset = true;
    gui.ScreenInsets = Enum.ScreenInsets.None;
  }
  gui.Parent = Players.LocalPlayer.WaitForChild('PlayerGui');
  return gui;
}

// Texto con el tema: tinta, Nunito, sin fondo y escalado (lo que venga en props gana).
export function label(props: Props<'TextLabel'>, parent?: Instance): TextLabel {
  return make(
    'TextLabel',
    {
      BackgroundTransparency: 1,
      TextColor3: Colors.ink,
      FontFace: Fonts.body,
      TextScaled: true,
      ...props,
    },
    parent,
  );
}

// Tarjeta de papel con contorno de tinta.
export function card(props: Props<'Frame'>, parent?: Instance): Frame {
  const frame = make(
    'Frame',
    {
      BackgroundColor3: Colors.paper,
      BorderSizePixel: 0,
      ...props,
    },
    parent,
  );
  round(frame, 12);
  outline(frame);
  return frame;
}

export function money(amount: number): string {
  return `$${math.floor(amount)}`;
}

// Iconos ------------------------------------------------------------------------------------

export type IconKind =
  | 'sparkle'
  | 'diamond'
  | 'dot'
  | 'heart'
  | 'house'
  | 'arrow'
  | 'bag'
  | 'book'
  | 'ghost'
  | 'close';

// Icono dibujado con marcos, centrado en su Position (AnchorPoint 0.5), de `size` px.
export function icon(kind: IconKind, size: number, color: Color3, parent?: Instance): Frame {
  const root = make('Frame', {
    Name: 'Icon',
    Size: UDim2.fromOffset(size, size),
    AnchorPoint: new Vector2(0.5, 0.5),
    BackgroundTransparency: 1,
    Interactable: false,
  });
  // una pieza, en fracciones del icono; `roundness` = radio de las esquinas (0.5 = círculo)
  const piece = (w: number, h: number, x: number, y: number, rotation = 0, roundness?: number) => {
    const frame = make(
      'Frame',
      {
        Size: UDim2.fromScale(w, h),
        Position: UDim2.fromScale(x, y),
        AnchorPoint: new Vector2(0.5, 0.5),
        Rotation: rotation,
        BackgroundColor3: color,
        BorderSizePixel: 0,
      },
      root,
    );
    if (roundness !== undefined) {
      round(frame, 0, roundness);
    }
    return frame;
  };
  if (kind === 'sparkle') {
    piece(0.16, 1, 0.5, 0.5, 0, 0.5);
    piece(1, 0.16, 0.5, 0.5, 0, 0.5);
    piece(0.42, 0.42, 0.5, 0.5, 45);
  } else if (kind === 'diamond') {
    piece(0.68, 0.68, 0.5, 0.5, 45);
  } else if (kind === 'dot') {
    piece(0.8, 0.8, 0.5, 0.5, 0, 0.5);
  } else if (kind === 'heart') {
    piece(0.5, 0.5, 0.32, 0.36, 0, 0.5);
    piece(0.5, 0.5, 0.68, 0.36, 0, 0.5);
    piece(0.5, 0.5, 0.5, 0.56, 45);
  } else if (kind === 'house') {
    piece(0.5, 0.5, 0.5, 0.38, 45); // el techo: la mitad de arriba de un rombo
    piece(0.62, 0.42, 0.5, 0.7);
  } else if (kind === 'arrow') {
    piece(0.55, 0.55, 0.5, 0.42, 45);
    piece(0.3, 0.45, 0.5, 0.72);
  } else if (kind === 'book') {
    // Dos páginas, con una ligera inclinación hacia el lomo y una cinta de lectura.
    piece(0.43, 0.7, 0.24, 0.49, -5, 0.12);
    piece(0.43, 0.7, 0.76, 0.49, 5, 0.12);
    piece(0.12, 0.36, 0.79, 0.29, 5).BackgroundColor3 = Colors.butter;
  } else if (kind === 'ghost') {
    piece(0.78, 0.78, 0.5, 0.43, 0, 0.5);
    piece(0.78, 0.4, 0.5, 0.6);
    for (let i = 0; i < 3; i++) piece(0.26, 0.3, 0.24 + i * 0.26, 0.78, 0, 0.5);
    piece(0.11, 0.19, 0.38, 0.4, 0, 0.5).BackgroundColor3 = Colors.plum;
    piece(0.11, 0.19, 0.62, 0.4, 0, 0.5).BackgroundColor3 = Colors.plum;
  } else if (kind === 'bag') {
    const handle = piece(0.44, 0.4, 0.5, 0.3, 0, 0.5);
    handle.BackgroundTransparency = 1;
    make(
      'UIStroke',
      {
        Color: color,
        Thickness: math.max(1.5, size * 0.1),
      },
      handle,
    );
    piece(0.8, 0.56, 0.5, 0.66, 0, 0.2);
  } else {
    piece(0.16, 0.95, 0.5, 0.5, 45, 0.5);
    piece(0.16, 0.95, 0.5, 0.5, -45, 0.5);
  }
  root.Parent = parent;
  return root;
}

// Cambia el color (y, si se da, la transparencia) de un icono.
export function tintIcon(target: Instance, color: Color3, transparency?: number) {
  for (const frame of target.GetChildren()) {
    if (!frame.IsA('Frame')) {
      continue;
    }
    const stroke = frame.FindFirstChildOfClass('UIStroke');
    frame.BackgroundColor3 = color;
    if (transparency !== undefined) {
      frame.BackgroundTransparency = stroke ? 1 : transparency;
    }
    if (stroke) {
      stroke.Color = color;
      stroke.Transparency = transparency ?? 0;
    }
  }
}

// Glifos: la tecla o el botón del mando que corresponde (se ocultan en táctil) -------------

// `props.Size.Y` es el alto del glifo (28 px por defecto).
export function glyph(
  key: Enum.KeyCode | undefined,
  gamepadButton: Enum.KeyCode | undefined,
  props: Props<'Frame'> = {},
  parent?: Instance,
): Frame {
  const frame = make('Frame', {
    Name: 'Glyph',
    Size: UDim2.fromOffset(28, 28),
    AutomaticSize: Enum.AutomaticSize.X,
    BackgroundColor3: Colors.paper,
    BorderSizePixel: 0,
    Interactable: false,
    ...props,
  });
  const height = frame.Size.Y.Offset;
  round(frame, 7);
  const stroke = make('UIStroke', { Color: Colors.ink, Thickness: 1.5 }, frame);
  make('UISizeConstraint', { MinSize: new Vector2(height, height) }, frame);
  const text = label(
    {
      Size: UDim2.fromOffset(0, height),
      AutomaticSize: Enum.AutomaticSize.X,
      TextScaled: false,
      TextSize: math.floor(height * 0.55),
      FontFace: Fonts.bodyBold,
    },
    frame,
  );
  padding(text, 6);
  const image = make(
    'ImageLabel',
    {
      Size: UDim2.fromOffset(height, height),
      BackgroundTransparency: 1,
      Visible: false,
    },
    frame,
  );
  const update = () => {
    const current = glyphFor(key, gamepadButton);
    frame.Visible = current.text !== undefined || current.image !== undefined;
    image.Visible = current.image !== undefined;
    text.Visible = current.image === undefined;
    image.Image = current.image ?? '';
    text.Text = current.text ?? '';
    frame.BackgroundTransparency = current.image !== undefined ? 1 : 0;
    stroke.Enabled = current.image === undefined;
  };
  update();
  const connection = InputModeChanged.connect(update);
  frame.Destroying.Connect(() => connection.disconnect());
  frame.Parent = parent;
  return frame;
}

// Glifo a la izquierda de un botón (opciones del diálogo, votos).
export function glyphHint(target: GuiObject, key?: Enum.KeyCode, gamepadButton?: Enum.KeyCode): Frame {
  return glyph(
    key,
    gamepadButton,
    {
      Size: UDim2.fromOffset(0, 24),
      AnchorPoint: new Vector2(1, 0.5),
      Position: new UDim2(0, -6, 0.5, 0),
      ZIndex: target.ZIndex + 1,
    },
    target,
  );
}

// Botones ----------------------------------------------------------------------------------

// Marco de selección del mando (en vez del azul de Roblox): un borde rosa.
export const SELECTION_FRAME = make('Frame', {
  Name: 'Selection',
  Size: new UDim2(1, 10, 1, 10),
  Position: UDim2.fromOffset(-5, -5),
  BackgroundTransparency: 1,
});
round(SELECTION_FRAME, 14);
make('UIStroke', { Color: Colors.rose, Thickness: 3 }, SELECTION_FRAME);

let lastHoverSound = 0;

function pressTo(scale: UIScale, value: number) {
  if (reducedMotion()) {
    scale.Scale = 1;
    return;
  }
  TweenService.Create(scale, new TweenInfo(0.09, Enum.EasingStyle.Quad), { Scale: value }).Play();
}

// Botón gordito con contorno de tinta. `props` sobreescribe (Size, Position, BackgroundColor3…).
// Suena al pasar por encima, al elegirlo con el mando y al hacer clic.
export function button(
  text: string,
  props: Props<'TextButton'>,
  parent: Instance | undefined,
  onClick: () => void,
): TextButton {
  const color = props.BackgroundColor3 ?? Colors.rose;
  const target = make(
    'TextButton',
    {
      TextColor3: textColorOn(color),
      FontFace: Fonts.bodyBold,
      TextScaled: true,
      Active: true,
      Selectable: true,
      ...props,
      Text: text,
      BackgroundColor3: color,
      AutoButtonColor: false,
      SelectionImageObject: SELECTION_FRAME,
    },
    parent,
  );
  round(target, 10);
  outline(target);
  // Sombra suave abajo: el botón parece un caramelo con canto
  make(
    'UIGradient',
    {
      Color: new ColorSequence([
        new ColorSequenceKeypoint(0, new Color3(1, 1, 1)),
        new ColorSequenceKeypoint(0.72, new Color3(1, 1, 1)),
        new ColorSequenceKeypoint(1, Color3.fromRGB(214, 200, 212)),
      ]),
      Rotation: 90,
    },
    target,
  );
  make('UITextSizeConstraint', { MaxTextSize: 24, MinTextSize: 10 }, target);
  padding(target, 8, 8, 3);
  const scale = make('UIScale', {}, target);
  target.MouseEnter.Connect(() => {
    pressTo(scale, 1.04);
    if (os.clock() - lastHoverSound > 0.05) {
      lastHoverSound = os.clock();
      Sfx.play('ui.hover', { volume: 0.25, vary: 0.05 });
    }
  });
  target.MouseLeave.Connect(() => pressTo(scale, 1));
  target.MouseButton1Down.Connect(() => pressTo(scale, 0.95));
  target.MouseButton1Up.Connect(() => pressTo(scale, 1));
  target.SelectionGained.Connect(() => {
    pressTo(scale, 1.05);
    Sfx.play('ui.select', { volume: 0.3, vary: 0.04 });
    rumble(0.08, 0.025);
  });
  target.SelectionLost.Connect(() => pressTo(scale, 1));
  target.Activated.Connect(() => {
    Sfx.play('ui.click', { volume: 0.45, vary: 0.04 });
    rumble(0.18, 0.045);
    onClick();
  });
  return target;
}

// Botón invisible encima de algo (una ranura, el minimapa): seleccionable con el mando.
export function clickArea(parent: GuiObject, onClick: () => void, zIndex = 5): TextButton {
  const area = make(
    'TextButton',
    {
      Text: '',
      Size: UDim2.fromScale(1, 1),
      BackgroundTransparency: 1,
      AutoButtonColor: false,
      ZIndex: zIndex,
      Selectable: true,
      SelectionImageObject: SELECTION_FRAME,
    },
    parent,
  );
  area.Activated.Connect(onClick);
  return area;
}

// Filas de lista (tienda, colección, modificadores) ----------------------------------------

export interface RowOptions {
  title: string;
  description?: string;
  onDescription?: (label: TextLabel) => void; // Para actualizar el texto sin sustituir el botón de la fila.
  dim?: boolean; // apagada: algo que no tienes o no se puede
  height?: number;
  grow?: boolean; // La altura es un mínimo. Reserva todas las líneas al estrechar la pantalla.
  order?: number;
  richText?: boolean;
  action?: {
    text: string;
    color?: Color3;
    name?: string;
    onClick: () => void;
  };
}

// Título, descripción y un botón opcional. Sin botón, la fila misma es un TextButton
// seleccionable con el marco rosa: así la cruceta recorre y desplaza toda la lista.
export function row(parent: Instance, options: RowOptions): GuiObject {
  const height = options.height ?? 58;
  const order = options.order ?? 0;
  const background = options.dim ? Colors.paperDim : new Color3(1, 1, 1);
  const frame: GuiObject = options.action
    ? make('Frame', { Active: true })
    : make('TextButton', {
        Text: '',
        AutoButtonColor: false,
        Selectable: true,
        SelectionImageObject: SELECTION_FRAME,
      });
  frame.Name = `Row_${order}`;
  frame.Size = new UDim2(1, 0, 0, height);
  frame.LayoutOrder = order;
  frame.BackgroundColor3 = background;
  frame.BorderSizePixel = 0;
  frame.Parent = parent;
  const stroke = make(
    'UIStroke',
    {
      Color: Colors.inkSoft,
      Thickness: 1.5,
      Transparency: 0.45,
      ApplyStrokeMode: Enum.ApplyStrokeMode.Border,
    },
    frame,
  );
  round(frame, 10);
  if (!options.action) {
    frame.SelectionGained.Connect(() => {
      stroke.Color = Colors.rose;
      stroke.Transparency = 0;
      Sfx.play('ui.select', { volume: 0.22, vary: 0.04 });
      rumble(0.05, 0.02);
    });
    frame.SelectionLost.Connect(() => {
      stroke.Color = Colors.inkSoft;
      stroke.Transparency = 0.45;
    });
  }
  const textWidth = options.action ? new UDim(0.74, -26) : new UDim(1, -20);
  const described = options.description !== undefined && options.description !== '';
  const title = label(
    {
      Text: options.title,
      RichText: options.richText === true,
      Size: new UDim2(textWidth, new UDim(0, 24)),
      Position: described ? UDim2.fromOffset(10, 5) : new UDim2(0, 10, 0.5, -12),
      TextXAlignment: Enum.TextXAlignment.Left,
      FontFace: Fonts.bodyBold,
      TextColor3: options.dim ? Colors.inkSoft : Colors.ink,
    },
    frame,
  );
  make('UITextSizeConstraint', { MaxTextSize: 20 }, title);
  if (described) {
    const description = label(
      {
        Text: options.description,
        Size: new UDim2(textWidth, new UDim(1, -33)),
        Position: UDim2.fromOffset(10, 29),
        TextScaled: false,
        TextSize: TextSizes.small,
        TextWrapped: true,
        TextXAlignment: Enum.TextXAlignment.Left,
        TextYAlignment: Enum.TextYAlignment.Top,
        TextColor3: Colors.inkSoft,
      },
      frame,
    );
    if (options.grow) {
      frame.AutomaticSize = Enum.AutomaticSize.Y;
      description.Size = new UDim2(textWidth, new UDim(0, 0));
      description.AutomaticSize = Enum.AutomaticSize.Y;
      padding(description, 0, 0, 0, 7);
    }
    options.onDescription?.(description);
  }
  if (options.action) {
    button(
      options.action.text,
      {
        Name: options.action.name ?? `Action_${order}`,
        Size: new UDim2(0.26, 0, 0, math.min(48, height - 10)),
        Position: new UDim2(1, -10, 0.5, 0),
        AnchorPoint: new Vector2(1, 0.5),
        BackgroundColor3: options.action.color ?? Colors.mint,
      },
      frame,
      options.action.onClick,
    );
  }
  return frame;
}

// Encabezado de una lista (título de sección).
export function listHeader(
  parent: Instance,
  text: string,
  order: number,
  color = Colors.inkSoft,
  font = Fonts.bodyBold,
): TextLabel {
  return label(
    {
      Text: text,
      Size: new UDim2(1, 0, 0, 24),
      LayoutOrder: order,
      TextXAlignment: Enum.TextXAlignment.Left,
      FontFace: font,
      TextColor3: color,
    },
    parent,
  );
}

// Borra lo que haya dentro de una lista (sin tocar su UIListLayout ni su UIPadding).
export function clearList(list: Instance) {
  for (const child of list.GetChildren()) {
    if (child.IsA('GuiObject')) {
      child.Destroy();
    }
  }
}

// Cuatro bordes negros que se oscurecen hacia dentro (la vista "se cierra"). `depth` es cuánto
// entra cada uno en la pantalla (0.3 = 30 %). Empiezan invisibles: se oscurecen bajando su
// BackgroundTransparency.
export function darkEdges(parent: Instance, depth: number): Frame[] {
  const far = 1 - depth;
  const edges: { position: UDim2; size: UDim2; rotation: number }[] = [
    { position: UDim2.fromScale(0, 0), size: UDim2.fromScale(depth, 1), rotation: 0 },
    { position: UDim2.fromScale(far, 0), size: UDim2.fromScale(depth, 1), rotation: 180 },
    { position: UDim2.fromScale(0, 0), size: UDim2.fromScale(1, depth), rotation: 90 },
    { position: UDim2.fromScale(0, far), size: UDim2.fromScale(1, depth), rotation: 270 },
  ];
  return edges.map((edge) => {
    const frame = make(
      'Frame',
      {
        Position: edge.position,
        Size: edge.size,
        BackgroundColor3: new Color3(0, 0, 0),
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Active: false,
      },
      parent,
    );
    make('UIGradient', { Rotation: edge.rotation, Transparency: new NumberSequence(0, 1) }, frame);
    return frame;
  });
}
