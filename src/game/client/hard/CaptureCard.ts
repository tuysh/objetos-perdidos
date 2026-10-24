// Tarjeta de «cómo te encontró» al morir (docs/modo-dificil.md, sección 11). Se cierra sola.
// La pantalla final dibuja la misma ruta por su cuenta: al llegar, esta tarjeta se quita.
import { ContextActionService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, Fonts, TextSizes } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { type HardFinalInfo, Remotes } from 'game/shared/Remotes';

const H = Config.HardMode;
const BOX = 140;
const ACTION = 'HardCaptureClose';

class CaptureCard {
  private readonly card: Frame;
  private readonly line: TextLabel;
  private readonly learned: TextLabel;
  private readonly map: Frame;
  private token = 0;

  constructor() {
    const gui = Ui.screenGui('HardCapture', true);
    gui.DisplayOrder = 200;
    this.card = Ui.card(
      {
        Name: 'Capture',
        Size: UDim2.fromOffset(360, 280),
        Position: UDim2.fromScale(0.5, 0.62),
        AnchorPoint: new Vector2(0.5, 0.5),
        Visible: false,
        BackgroundColor3: Colors.plum,
      },
      gui,
    );
    this.line = Ui.label(
      {
        Size: new UDim2(1, -24, 0, 48),
        Position: UDim2.fromOffset(12, 12),
        FontFace: Fonts.title,
        TextColor3: Colors.paper,
        TextSize: TextSizes.body,
        TextWrapped: true,
        TextXAlignment: Enum.TextXAlignment.Left,
        TextYAlignment: Enum.TextYAlignment.Top,
      },
      this.card,
    );
    this.map = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(BOX, BOX),
        Position: new UDim2(0.5, 0, 0, 68),
        AnchorPoint: new Vector2(0.5, 0),
        BackgroundColor3: Colors.night,
        BorderSizePixel: 0,
      },
      this.card,
    );
    this.learned = Ui.label(
      {
        Size: new UDim2(1, -24, 0, 48),
        Position: new UDim2(0, 12, 1, -56),
        FontFace: Fonts.body,
        TextColor3: Colors.paperDim,
        TextSize: TextSizes.small,
        TextWrapped: true,
        TextXAlignment: Enum.TextXAlignment.Left,
      },
      this.card,
    );
  }

  start() {
    Remotes.HardCapture.onClient((info) => this.show(info));
    Remotes.Final.onClient(() => this.hide());
  }

  private show(info: HardFinalInfo) {
    Ui.waitForFonts();
    this.token += 1;
    const token = this.token;
    this.line.Text = info.line ?? '';
    this.learned.Text = info.learned !== undefined && info.learned.size() > 0 ? info.learned.join(', ') : '';
    this.draw(info.route);
    this.card.Visible = true;
    this.bindClose();
    task.delay(H.CAPTURE_CARD_SECONDS, () => {
      if (token === this.token) {
        this.hide();
      }
    });
  }

  private hide() {
    this.token += 1;
    this.card.Visible = false;
    ContextActionService.UnbindAction(ACTION);
  }

  private bindClose() {
    ContextActionService.BindActionAtPriority(
      ACTION,
      (_name, state, input) => {
        if (state !== Enum.UserInputState.Begin) {
          return Enum.ContextActionResult.Pass;
        }
        if (input.KeyCode !== Enum.KeyCode.ButtonB && input.KeyCode !== Enum.KeyCode.B) {
          return Enum.ContextActionResult.Pass;
        }
        this.hide();
        return Enum.ContextActionResult.Sink;
      },
      false,
      Enum.ContextActionPriority.High.Value,
    );
  }

  private draw(points: Vector2[] | undefined) {
    this.map.ClearAllChildren();
    if (points === undefined || points.size() < 2) {
      return;
    }
    drawRoute(this.map, points, BOX);
  }
}

// Línea entre puntos, escalada a la caja. Los tres puntos (inicio, medio, fin) van más gruesos.
export function drawRoute(parent: Frame, points: Vector2[], box: number) {
  let minX = math.huge;
  let minY = math.huge;
  let maxX = -math.huge;
  let maxY = -math.huge;
  for (const point of points) {
    minX = math.min(minX, point.X);
    minY = math.min(minY, point.Y);
    maxX = math.max(maxX, point.X);
    maxY = math.max(maxY, point.Y);
  }
  const span = math.max(maxX - minX, maxY - minY, 1);
  const pad = 10;
  const inner = box - pad * 2;
  const at = (point: Vector2) =>
    new Vector2(pad + ((point.X - minX) / span) * inner, pad + ((point.Y - minY) / span) * inner);
  for (let index = 1; index < points.size(); index++) {
    const a = at(points[index - 1]);
    const b = at(points[index]);
    const dx = b.X - a.X;
    const dy = b.Y - a.Y;
    Ui.make(
      'Frame',
      {
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromOffset((a.X + b.X) / 2, (a.Y + b.Y) / 2),
        Size: UDim2.fromOffset(math.max(math.sqrt(dx * dx + dy * dy), 1), 2),
        Rotation: math.deg(math.atan2(dy, dx)),
        BackgroundColor3: Colors.rose,
        BorderSizePixel: 0,
      },
      parent,
    );
  }
  const marks = [0, math.floor(points.size() / 2), points.size() - 1];
  for (const index of marks) {
    const point = at(points[index]);
    Ui.make(
      'Frame',
      {
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromOffset(point.X, point.Y),
        Size: UDim2.fromOffset(6, 6),
        BackgroundColor3: Colors.paper,
        BorderSizePixel: 0,
      },
      parent,
    );
  }
}

export function startCaptureCard() {
  new CaptureCard().start();
}
