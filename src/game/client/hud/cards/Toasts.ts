// Avisos breves sobre la barra de herramientas: tarjetitas que crecen, duran unos segundos y se van.
import { TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, TextSizes } from 'common/shared/Theme';
import { watchFooter } from '../Footer';

const SECONDS_ON_SCREEN = 4.5;
const MAX_VISIBLE = 4;

export class Toasts {
  private readonly list: Frame;
  private shownCount = 0;
  private limit = MAX_VISIBLE;

  constructor(gui: ScreenGui) {
    this.list = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(420, 220),
        Name: 'Toasts',
        AnchorPoint: new Vector2(0.5, 1),
        BackgroundTransparency: 1,
        Interactable: false,
      },
      gui,
    );
    Ui.fitToScreen(this.list);
    watchFooter(gui, ({ bottom, scale, area }) => {
      const y = bottom + math.ceil(30 * scale) + 8;
      const width = math.min(420, math.floor((area.X - 22) / scale));
      this.list.Size = UDim2.fromOffset(width, 220);
      this.list.Position = new UDim2(0.5, 0, 1, -y);
      this.limit = math.clamp(math.floor((area.Y - y - 125 * scale) / (58 * scale)), 1, MAX_VISIBLE);
      this.removeOldest();
    });
    Ui.make(
      'UIListLayout',
      {
        VerticalAlignment: Enum.VerticalAlignment.Bottom,
        SortOrder: Enum.SortOrder.LayoutOrder,
        Padding: new UDim(0, 6),
      },
      this.list,
    );
  }

  // `accent` pinta la tira de la izquierda.
  show(text: string, accent: Color3 = Colors.lavender) {
    Ui.waitForFonts();
    this.shownCount += 1;

    const card = Ui.card(
      { Size: new UDim2(1, 0, 0, 0), AutomaticSize: Enum.AutomaticSize.Y, LayoutOrder: this.shownCount },
      this.list,
    );
    Ui.make('Frame', { Size: new UDim2(0, 6, 1, 0), BackgroundColor3: accent, BorderSizePixel: 0 }, card);
    const label = Ui.label(
      {
        Text: text,
        Size: new UDim2(1, -24, 0, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
        Position: UDim2.fromOffset(16, 0),
        TextScaled: false,
        TextSize: TextSizes.body,
        TextWrapped: true,
        TextXAlignment: Enum.TextXAlignment.Left,
      },
      card,
    );
    Ui.padding(label, 0, 0, 7, 7);

    this.animate(card);
    this.removeOldest();
  }

  // Crece al aparecer y se encoge hasta desaparecer.
  private animate(card: Frame) {
    if (Ui.reducedMotion()) {
      task.delay(SECONDS_ON_SCREEN, () => {
        if (card.Parent) card.Destroy();
      });
      return;
    }
    const scale = Ui.make('UIScale', { Scale: 0.85 }, card);
    TweenService.Create(scale, new TweenInfo(0.2, Enum.EasingStyle.Back), { Scale: 1 }).Play();
    task.delay(SECONDS_ON_SCREEN, () => {
      if (!card.Parent) return;
      if (Ui.reducedMotion()) {
        card.Destroy();
        return;
      }
      const shrink = TweenService.Create(scale, new TweenInfo(0.15), { Scale: 0 });
      shrink.Completed.Once(() => card.Destroy());
      shrink.Play();
    });
  }

  private removeOldest() {
    const cards = this.list.GetChildren().filter((child): child is Frame => child.IsA('Frame'));
    for (let i = 0; i < cards.size() - this.limit; i++) {
      cards[i].Destroy();
    }
  }
}
