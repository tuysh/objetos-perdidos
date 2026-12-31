// El talón de la parada lleva la hora del reloj y el amanecer de la pantalla de carga.
import * as Ui from 'common/client/ui';
import type { Destination } from 'common/shared/GameMode';
import { Colors, Fonts } from 'common/shared/Theme';
import { Story } from 'lobby/shared/Story';

const INKS: Record<Destination, Color3> = { dream: Colors.butter, normal: Colors.mint, hard: Colors.pink };
const TEAR = 0.79;
const CENTER = (1 + TEAR) / 2;

// Medio disco y un reflejo en tres trazos. El sol se recorta en su propio marco.
function dawn(ticket: Frame, color: Color3) {
  const sky = Ui.make(
    'Frame',
    {
      Name: 'Sunrise',
      Position: UDim2.fromScale(CENTER, 0.22),
      AnchorPoint: new Vector2(0.5, 1),
      Size: UDim2.fromScale(0.15, 0.18),
      BackgroundTransparency: 1,
      ClipsDescendants: true,
      Interactable: false,
    },
    ticket,
  );
  const sun = Ui.icon('dot', 30, color, sky);
  sun.Position = UDim2.fromScale(0.5, 1);
  for (let i = 0; i <= 2; i++) {
    const horizon = Ui.make(
      'Frame',
      {
        Size: new UDim2(0.14 - i * 0.04, 0, 0, i === 0 ? 2 : 1),
        Position: new UDim2(CENTER, 0, 0.22, 1 + i * 3),
        AnchorPoint: new Vector2(0.5, 0),
        BackgroundColor3: color,
        BorderSizePixel: 0,
      },
      ticket,
    );
    Ui.round(horizon, 1);
  }
  Ui.icon('sparkle', 8, Colors.paper, ticket).Position = UDim2.fromScale(0.955, 0.115);
  Ui.icon('dot', 4, Colors.lavender, ticket).Position = UDim2.fromScale(0.838, 0.155);
}

function stub(ticket: Frame, ink: Color3) {
  for (let i = 0; i <= 10; i++) {
    const edge = i === 0 || i === 10;
    const hole = Ui.icon('dot', edge ? 18 : 4, edge ? Colors.paper : Colors.lavender, ticket);
    hole.Position = UDim2.fromScale(TEAR, i / 10);
  }
  dawn(ticket, ink);
  const route = Ui.label(
    {
      Name: 'Route',
      Text: Story.route,
      Size: UDim2.fromScale(0.165, 0.42),
      Position: UDim2.fromScale(CENTER, 0.55),
      AnchorPoint: new Vector2(0.5, 0.5),
      FontFace: Fonts.title,
      TextColor3: ink,
    },
    ticket,
  );
  Ui.make('UITextSizeConstraint', { MaxTextSize: 46 }, route);
  const time = Ui.label(
    {
      Name: 'Clock',
      Text: Story.clock,
      Size: UDim2.fromScale(0.17, 0.185),
      Position: UDim2.fromScale(CENTER, 0.847),
      AnchorPoint: new Vector2(0.5, 0.5),
      FontFace: Fonts.typewriter,
      TextColor3: Colors.moon,
    },
    ticket,
  );
  Ui.make('UITextSizeConstraint', { MaxTextSize: 18 }, time);
}

export function ticketFace(list: ScrollingFrame, mode: Destination, height: number): Frame {
  const info = Story.modes[mode];
  const ink = INKS[mode];
  const ticket = Ui.card(
    {
      Name: 'Destination',
      Size: new UDim2(1, 0, 0, height),
      LayoutOrder: 1,
      BackgroundColor3: Colors.paper,
    },
    list,
  );
  Ui.make(
    'UIGradient',
    {
      Rotation: 25,
      Color: new ColorSequence([
        new ColorSequenceKeypoint(0, Colors.night),
        new ColorSequenceKeypoint(0.67, Colors.plum),
        new ColorSequenceKeypoint(1, Colors.plum.Lerp(ink, 0.26)),
      ]),
    },
    ticket,
  );
  stub(ticket, ink);
  const heading = Ui.label(
    {
      Name: 'Heading',
      Text: info.title,
      Position: new UDim2(0, 14, 0.07, 0),
      Size: new UDim2(TEAR, -28, 0.29, 0),
      FontFace: Fonts.title,
      TextColor3: ink,
    },
    ticket,
  );
  Ui.make('UITextSizeConstraint', { MaxTextSize: 30 }, heading);
  const detail = Ui.label(
    {
      Name: 'Detail',
      Text: info.desc,
      Position: new UDim2(0, 14, 0.395, 0),
      Size: new UDim2(TEAR, -28, 0.51, 0),
      TextColor3: Colors.paper,
      TextWrapped: true,
    },
    ticket,
  );
  Ui.make('UITextSizeConstraint', { MaxTextSize: 19 }, detail);
  return ticket;
}
