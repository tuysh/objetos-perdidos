// Las ranuras conservan su tamaño de toque. Si no caben entre los pulgares se deslizan en horizontal.
import { inputMode, isTenFoot } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { SLOT_SIZE } from './HotbarSlot';

const GAP = 10;
const STEP = SLOT_SIZE + GAP;
const MARGIN = 9;
const HEIGHT = SLOT_SIZE + MARGIN * 2;
const TOUCH_MIN = 48; // (no está en el anexo)
const TOUCH_EDGE = 96; // espacio del joystick y de salto (no está en el anexo)

export function toolBounds(area: Vector2) {
  const mode = inputMode();
  const touch = mode === 'touch';
  const edge = touch ? math.min(TOUCH_EDGE, area.X * 0.3) : mode === 'gamepad' ? 46 : 10;
  const scale = math.max(Ui.screenScale(), touch ? TOUCH_MIN / SLOT_SIZE : 0);
  const bottom = isTenFoot() ? 12 : 6;
  const height = math.ceil(HEIGHT * scale);
  return { available: area.X - edge * 2, scale, bottom, height };
}

export class ToolStrip {
  readonly slots: Frame;
  private readonly frame: Frame;
  private readonly scroll: ScrollingFrame;
  private readonly zoom: UIScale;
  private readonly count: number;
  private active = -1;

  constructor(gui: ScreenGui, count: number) {
    this.count = count;
    this.frame = Ui.make(
      'Frame',
      {
        Name: 'Tools',
        AnchorPoint: new Vector2(0.5, 1),
        BackgroundTransparency: 1,
      },
      gui,
    );
    this.scroll = Ui.make(
      'ScrollingFrame',
      {
        Name: 'Strip',
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        ScrollingDirection: Enum.ScrollingDirection.X,
        ScrollBarImageColor3: Colors.paper,
        CanvasPosition: Vector2.zero,
        Selectable: false,
        ClipsDescendants: true,
      },
      this.frame,
    );
    this.slots = Ui.make(
      'Frame',
      {
        Name: 'Slots',
        Size: UDim2.fromOffset(this.width(count), HEIGHT),
        BackgroundTransparency: 1,
      },
      this.scroll,
    );
    this.zoom = Ui.make('UIScale', {}, this.slots);
    Ui.padding(this.slots, MARGIN, MARGIN, MARGIN);
    Ui.listLayout(this.slots, GAP, Enum.FillDirection.Horizontal);
    // Los glifos no participan en el orden de las ranuras ni se van con el desplazamiento.
    for (const side of [0, 1]) {
      Ui.glyph(
        undefined,
        side === 0 ? Enum.KeyCode.ButtonL1 : Enum.KeyCode.ButtonR1,
        {
          Size: UDim2.fromOffset(0, 26),
          Position: new UDim2(side, side === 0 ? -4 : 4, 0.5, 0),
          AnchorPoint: new Vector2(1 - side, 0.5),
        },
        this.frame,
      );
    }
    Ui.watchArea(gui, (area) => this.place(area));
  }

  private width(count: number) {
    return count * STEP - GAP + MARGIN * 2;
  }

  private place(area: Vector2) {
    const { available, scale, bottom, height } = toolBounds(area);
    let visible = this.count;
    while (visible > 1 && this.width(visible) * scale > available) visible--;
    const width = math.ceil(this.width(visible) * scale);
    const content = math.ceil(this.width(this.count) * scale);
    this.frame.Position = new UDim2(0.5, 0, 1, -bottom);
    this.frame.Size = UDim2.fromOffset(width, height);
    this.zoom.Scale = scale;
    this.scroll.CanvasSize = UDim2.fromOffset(content, 0);
    this.scroll.ScrollingEnabled = visible < this.count;
    this.scroll.ScrollBarThickness = visible < this.count ? 3 : 0;
    this.reveal();
  }

  select(index: number) {
    if (this.active === index) return;
    this.active = index;
    this.reveal();
  }

  private reveal() {
    const limit = this.scroll.CanvasSize.X.Offset - this.frame.Size.X.Offset;
    let x = this.scroll.CanvasPosition.X;
    if (this.active >= 0) {
      const left = this.active * STEP * this.zoom.Scale;
      const right = left + this.width(1) * this.zoom.Scale;
      x = math.min(left, math.max(x, right - this.frame.Size.X.Offset));
    }
    this.scroll.CanvasPosition = new Vector2(math.clamp(x, 0, math.max(0, limit)), 0);
  }
}
