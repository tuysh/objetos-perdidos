// La carta del mazo (docs/diseno-loop.md, sección 6): al amanecer (o al atardecer, si es de
// noche) entra una carta de papel por la derecha con el nombre del evento y su rumor. Nunca la
// explicación. A los 7 s se va.
import { TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { type EventCardInfo, Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';
import { SystemLines } from 'game/shared/story/SystemLines';

const SECONDS_ON_SCREEN = 7;
const HIDDEN_POSITION = new UDim2(1, 380, 0, 150);
const SHOWN_POSITION = new UDim2(1, -16, 0, 150);

class EventCard {
  private readonly card: Frame;
  private readonly sticker: Frame;
  private readonly kindLabel: TextLabel;
  private readonly nameLabel: TextLabel;
  private readonly rumorLabel: TextLabel;
  // Cada carta nueva sube este número: así la salida de la anterior no se lleva esta.
  private showToken = 0;

  constructor() {
    const gui = Ui.screenGui('EventCardUi');
    gui.DisplayOrder = 110;

    this.card = Ui.card(
      {
        Size: UDim2.fromOffset(350, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
        AnchorPoint: new Vector2(1, 0),
        Position: HIDDEN_POSITION,
        Rotation: 2,
        Visible: false,
      },
      gui,
    );
    Ui.fitToScreen(this.card);

    // La etiqueta de arriba: "CARTA DEL DÍA" o "CARTA DE LA NOCHE"
    this.sticker = Ui.card(
      {
        Size: UDim2.fromOffset(0, 26),
        AutomaticSize: Enum.AutomaticSize.X,
        Position: UDim2.fromOffset(12, -13),
        BackgroundColor3: Colors.rose,
        ZIndex: 3,
      },
      this.card,
    );
    this.kindLabel = Ui.label(
      {
        Size: UDim2.fromOffset(0, 26),
        AutomaticSize: Enum.AutomaticSize.X,
        TextScaled: false,
        TextSize: 16,
        FontFace: Fonts.title,
        TextColor3: Colors.paper,
        ZIndex: 3,
      },
      this.sticker,
    );
    Ui.padding(this.kindLabel, 10, 10);

    const content = Ui.make(
      'Frame',
      { Size: new UDim2(1, 0, 0, 0), AutomaticSize: Enum.AutomaticSize.Y, BackgroundTransparency: 1 },
      this.card,
    );
    Ui.padding(content, 16, 16, 20, 14);
    Ui.listLayout(content, 4);

    this.nameLabel = Ui.label(
      {
        Size: new UDim2(1, 0, 0, 34),
        LayoutOrder: 1,
        TextXAlignment: Enum.TextXAlignment.Left,
        FontFace: Fonts.title,
      },
      content,
    );
    this.rumorLabel = Ui.label(
      {
        Size: new UDim2(1, 0, 0, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
        LayoutOrder: 2,
        TextXAlignment: Enum.TextXAlignment.Left,
        TextYAlignment: Enum.TextYAlignment.Top,
        TextScaled: false,
        TextSize: 20,
        TextWrapped: true,
        FontFace: Fonts.hand,
        TextColor3: Colors.inkSoft,
      },
      content,
    );
  }

  start() {
    Remotes.EventCard.onClient((info) => this.show(info));
  }

  private show(info: EventCardInfo) {
    const copy = EventCopy.cards[info.id] ?? HardEventCopy.cards[info.id];
    if (!copy) {
      return;
    }
    Ui.waitForFonts(); // la carta se mide con su fuente de verdad, no con la de respaldo
    this.showToken += 1;
    const myToken = this.showToken;

    const isNightCard = info.kind === 'night';
    this.kindLabel.Text = isNightCard ? SystemLines.eventCard.night : SystemLines.eventCard.day;
    this.sticker.BackgroundColor3 = isNightCard ? Colors.plum : Colors.rose;
    this.nameLabel.Text = copy.name;
    this.rumorLabel.Text = copy.rumor;
    this.card.Visible = true;
    this.card.Position = HIDDEN_POSITION;

    Sfx.play('ui.card', { volume: 0.6 });
    TweenService.Create(this.card, new TweenInfo(0.7, Enum.EasingStyle.Back), {
      Position: SHOWN_POSITION,
    }).Play();
    task.delay(SECONDS_ON_SCREEN, () => {
      if (this.showToken === myToken) {
        TweenService.Create(this.card, new TweenInfo(0.5), { Position: HIDDEN_POSITION }).Play();
      }
    });
  }
}

export function startEventCardUi() {
  new EventCard().start();
}
