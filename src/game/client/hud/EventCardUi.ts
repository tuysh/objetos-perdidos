// La carta del mazo (docs/diseno-loop.md, sección 6): al amanecer (o al atardecer, si es de
// noche) entra una carta de papel con el nombre del evento y su rumor. Nunca la explicación.
import { TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { SystemLines } from 'game/shared/story/SystemLines';

const SHOW_SECONDS = 7;
const OUT_POSITION = new UDim2(1, 380, 0, 150);
const IN_POSITION = new UDim2(1, -16, 0, 150);

export function startEventCardUi() {
  const gui = Ui.screenGui('EventCardUi');
  gui.DisplayOrder = 110;

  const card = Ui.card(
    {
      Size: UDim2.fromOffset(350, 0),
      AutomaticSize: Enum.AutomaticSize.Y,
      AnchorPoint: new Vector2(1, 0),
      Position: OUT_POSITION,
      Rotation: 2,
      Visible: false,
    },
    gui,
  );
  Ui.fitToScreen(card);

  const sticker = Ui.card(
    {
      Size: UDim2.fromOffset(0, 26),
      AutomaticSize: Enum.AutomaticSize.X,
      Position: UDim2.fromOffset(12, -13),
      BackgroundColor3: Colors.rose,
      ZIndex: 3,
    },
    card,
  );
  const kindLabel = Ui.label(
    {
      Size: UDim2.fromOffset(0, 26),
      AutomaticSize: Enum.AutomaticSize.X,
      TextScaled: false,
      TextSize: 16,
      FontFace: Fonts.title,
      TextColor3: Colors.paper,
      ZIndex: 3,
    },
    sticker,
  );
  Ui.padding(kindLabel, 10, 10);

  const content = Ui.make(
    'Frame',
    {
      Size: new UDim2(1, 0, 0, 0),
      AutomaticSize: Enum.AutomaticSize.Y,
      BackgroundTransparency: 1,
    },
    card,
  );
  Ui.padding(content, 16, 16, 20, 14);
  Ui.listLayout(content, 4);

  const nameLabel = Ui.label(
    {
      Size: new UDim2(1, 0, 0, 34),
      LayoutOrder: 1,
      TextXAlignment: Enum.TextXAlignment.Left,
      FontFace: Fonts.title,
    },
    content,
  );
  const rumorLabel = Ui.label(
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

  let token = 0;
  Remotes.EventCard.onClient((data) => {
    const copy = EventCopy.cards[data.id];
    if (!copy) {
      return;
    }

    Ui.waitForFonts(); // la carta se mide con su fuente de verdad, no con la de respaldo
    token += 1;
    const currentToken = token;

    kindLabel.Text =
      data.kind === 'night'
        ? SystemLines.eventCard.night
        : SystemLines.eventCard.day;
    sticker.BackgroundColor3 =
      data.kind === 'night' ? Colors.plum : Colors.rose;
    nameLabel.Text = copy.name;
    rumorLabel.Text = copy.rumor;
    card.Visible = true;
    card.Position = OUT_POSITION;

    Sfx.play('ui.card', {
      volume: 0.6,
    });
    TweenService.Create(card, new TweenInfo(0.7, Enum.EasingStyle.Back), {
      Position: IN_POSITION,
    }).Play();
    task.delay(SHOW_SECONDS, () => {
      if (token === currentToken) {
        TweenService.Create(card, new TweenInfo(0.5), {
          Position: OUT_POSITION,
        }).Play();
      }
    });
  });
}
