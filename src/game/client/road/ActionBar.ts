// Acciones del capítulo. El velo y los párpados cubren la pantalla completa, pero los
// mandos se agrupan en el centro para dejar libres el joystick y el salto de Roblox.
import { Workspace } from '@rbxts/services';
import { inputMode, isTenFoot, type InputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';

const keys: Enum.KeyCode[] = [Enum.KeyCode.E, Enum.KeyCode.R, Enum.KeyCode.F, Enum.KeyCode.C, Enum.KeyCode.G];
const pads: Enum.KeyCode[] = [
  Enum.KeyCode.ButtonX,
  Enum.KeyCode.ButtonY,
  Enum.KeyCode.ButtonL2,
  Enum.KeyCode.ButtonB,
  Enum.KeyCode.DPadUp,
];
const names = ['Primary', 'Secondary', 'Blink', 'Tap', 'Join'];
// Mínimo táctil y separación de controles en píxeles (no está en el anexo).
const MIN_HEIGHT = 48;
const GAP = 10;
const SURFACE = Colors.plum.Lerp(Colors.void, 0.52);

export function actionIndex(key: Enum.KeyCode) {
  return math.max(keys.indexOf(key), pads.indexOf(key));
}

function makeButton(gui: ScreenGui, index: number, press: (index: number, input: InputObject) => void) {
  const button = Ui.make(
    'TextButton',
    {
      Name: names[index],
      AnchorPoint: new Vector2(0.5, 0.5),
      BackgroundColor3: SURFACE,
      BackgroundTransparency: 0.18,
      BorderSizePixel: 0,
      FontFace: Fonts.bodyBold,
      TextColor3: Colors.paper,
      TextScaled: true,
      TextWrapped: true,
      AutoButtonColor: false,
      Visible: false,
      Selectable: false,
      ZIndex: 7,
    },
    gui,
  );
  Ui.round(button, 11);
  const outline = Ui.outline(button, Colors.paper, 1.3);
  const padding = Ui.padding(button, 10, 10, 6, 8);
  Ui.make('UITextSizeConstraint', { MaxTextSize: isTenFoot() ? 22 : 18 }, button);
  const key = Ui.glyph(
    keys[index],
    pads[index],
    {
      Name: 'Atajo',
      Size: UDim2.fromOffset(0, isTenFoot() ? 32 : 25),
      AnchorPoint: new Vector2(0.5, 0.5),
      ZIndex: 8,
    },
    button,
  );
  const meter = Ui.make(
    'Frame',
    {
      Name: 'Progreso',
      BackgroundColor3: Colors.paper,
      BackgroundTransparency: 0.75,
      BorderSizePixel: 0,
      Visible: false,
      Interactable: false,
      ZIndex: 8,
    },
    button,
  );
  const fill = Ui.make(
    'Frame',
    {
      Name: 'Avance',
      BackgroundColor3: Colors.butter,
      BorderSizePixel: 0,
      ZIndex: 9,
      Interactable: false,
    },
    meter,
  );
  Ui.round(meter, 2);
  Ui.round(fill, 2);
  button.InputBegan.Connect((input) => {
    if (
      input.UserInputType === Enum.UserInputType.Touch ||
      input.UserInputType === Enum.UserInputType.MouseButton1
    ) {
      press(index, input);
    }
  });
  return { button, outline, padding, key, meter, fill, style: '' };
}

export class ActionBar {
  private readonly buttons: ReturnType<typeof makeButton>[] = [];
  private readonly shade: Frame;
  private bounds?: Vector2;
  private viewport = Vector2.zero;
  private mode?: InputMode;
  private primaryPair = false;
  private blinkPair = false;
  private grip = false;
  private finale = false;

  constructor(gui: ScreenGui, press: (index: number, input: InputObject) => void) {
    this.shade = Ui.make(
      'Frame',
      {
        Name: 'FondoSubtitulo',
        AnchorPoint: new Vector2(0.5, 0.5),
        BackgroundColor3: SURFACE,
        BackgroundTransparency: 0.21,
        BorderSizePixel: 0,
        Interactable: false,
        Visible: false,
        ZIndex: 5,
      },
      gui,
    );
    Ui.round(this.shade, 8);
    for (let i = 0; i < keys.size(); i++) {
      this.buttons.push(makeButton(gui, i, press));
    }
  }

  // La medida real llega después del ajuste de línea y a veces un cuadro
  // después de girar el dispositivo. No alargar el fondo hasta los márgenes.
  private subtitle(caption: TextLabel, finale: boolean) {
    if (finale || caption.Text === '') {
      if (this.shade.Visible) this.shade.Visible = false;
      this.bounds = undefined;
      return;
    }
    const bounds = caption.TextBounds;
    if (bounds === this.bounds) return;
    this.bounds = bounds;
    const visible = bounds.X > 0 && bounds.Y > 0;
    if (this.shade.Visible !== visible) this.shade.Visible = visible;
    if (!visible) return;
    const width = math.min(caption.Size.X.Offset + 12, bounds.X + 32);
    const height = math.min(caption.Size.Y.Offset, bounds.Y) + 12;
    const size = UDim2.fromOffset(width, height);
    if (this.shade.Size !== size) this.shade.Size = size;
  }

  // La posición de una acción no cambia bajo el dedo al empezar a mantenerla.
  layout(
    caption: TextLabel,
    timer: Frame,
    primaryPair: boolean,
    blinkPair: boolean,
    grip: boolean,
    finale: boolean,
  ) {
    const view = Workspace.CurrentCamera?.ViewportSize;
    const mode = inputMode();
    if (!view || view.X < 1 || view.Y < 1) return;
    if (
      view === this.viewport &&
      mode === this.mode &&
      primaryPair === this.primaryPair &&
      blinkPair === this.blinkPair &&
      grip === this.grip &&
      finale === this.finale
    )
      return this.subtitle(caption, finale);
    this.viewport = view;
    this.mode = mode;
    this.primaryPair = primaryPair;
    this.blinkPair = blinkPair;
    this.grip = grip;
    this.finale = finale;
    const { X: w, Y: h } = view;
    const touch = mode === 'touch';
    const wide = w >= h;
    const tv = isTenFoot();
    const side = touch && wide ? math.min(w * 0.19, 160) : 12;
    const bottom = touch && !wide ? math.clamp(h * 0.19, 142, 200) : 16;
    const height = math.clamp(math.floor(h * 0.09), MIN_HEIGHT, tv ? 62 : 50);
    const blink = math.min(h * 0.91, h - bottom - height / 2);
    const primary = finale ? h * 0.72 : math.min(h * 0.78, blink - height - GAP);
    const timerY = primary - height / 2 - 12;
    const available = w - 2 * side;
    const maxWidth = tv ? 300 : 240;
    const captionHeight = math.clamp(h * 0.075, 36, tv ? 68 : 56);
    const captionY = math.min(h * 0.68, timerY - captionHeight / 2 - (grip ? 12 : 0));
    caption.AnchorPoint = new Vector2(0.5, 0.5);
    caption.Size = UDim2.fromOffset(math.min(w * 0.9, tv ? 980 : 780), captionHeight);
    caption.Position = UDim2.fromOffset(w / 2, finale ? primary : captionY);
    this.shade.Position = caption.Position;
    this.bounds = undefined;
    this.subtitle(caption, finale);
    timer.Position = UDim2.fromOffset(w / 2, timerY);
    timer.Size = UDim2.fromOffset(math.min(w * 0.65, 420), 6);

    this.buttons.forEach(({ button, padding, key, meter }, i) => {
      const pair = i < 2 ? primaryPair : i < 4 && blinkPair;
      const limit = i === 4 ? maxWidth * 0.8 : i === 2 && !touch ? maxWidth + 42 : maxWidth;
      const width = math.min(pair ? (available - GAP) / 2 : available, limit);
      const split = pair ? (width + GAP) / 2 : 0;
      const x = i === 4 ? w - width / 2 - (touch && wide ? 60 : 16) : w / 2 + (i % 2 === 0 ? -split : split);
      const y = i === 4 ? math.max(h * 0.125, 52 + height / 2) : i < 2 ? primary : blink;
      button.Position = UDim2.fromOffset(x, y);
      button.Size = UDim2.fromOffset(width, height);
      const reserve = touch ? 10 : i === 4 && mode === 'gamepad' ? (tv ? 90 : 67) : tv ? 51 : 40;
      padding.PaddingLeft = new UDim(0, reserve);
      key.Visible = !touch;
      key.Position = new UDim2(0, -reserve / 2 + 1, 0.5, 1);
      meter.Position = new UDim2(0, 12 - reserve, 1, 1);
      meter.Size = new UDim2(1, reserve - 14, 0, 3);
    });
  }

  hide(index: number) {
    const button = this.buttons[index].button;
    if (button.Visible) button.Visible = false;
  }

  show(index: number, text: string, highlight: boolean, accent: boolean, progress?: number) {
    const item = this.buttons[index];
    const { button, outline, meter, fill } = item;
    if (!button.Visible) button.Visible = true;
    if (button.Text !== text) button.Text = text;
    const style = highlight ? 'grip' : accent ? 'accent' : 'normal';
    if (item.style !== style) {
      item.style = style;
      button.BackgroundColor3 = highlight ? Colors.butter : SURFACE;
      button.BackgroundTransparency = highlight ? 0.04 : 0.18;
      button.TextColor3 = highlight ? Colors.void : accent ? Colors.butter : Colors.paper;
      outline.Color = highlight ? Colors.ink : accent ? Colors.butter : Colors.paper;
      outline.Transparency = highlight ? 0 : accent ? 0.22 : 0.66;
    }
    meter.Visible = progress !== undefined;
    if (progress !== undefined) {
      fill.Size = UDim2.fromScale(math.clamp(progress, 0, 1), 1);
      fill.BackgroundColor3 = progress >= 1 ? Colors.mint : Colors.butter;
    }
  }
}
