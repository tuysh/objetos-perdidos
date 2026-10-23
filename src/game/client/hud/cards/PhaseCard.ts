// Tarjeta de arriba al centro: sol o luna, DÍA/NOCHE N, el reloj y el tiempo que queda.
// Debajo cuelga una tirita rosa con la carta del día y las condiciones de la noche.
import { Lighting, Workspace } from '@rbxts/services';
import { isTenFoot } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { EventCopy } from 'game/shared/story/EventCopy';
import { SystemLines } from 'game/shared/story/SystemLines';
import { readWorld } from 'game/shared/WorldState';

const HUD_LINES = SystemLines.hud;
const DUSK_SUN_COLOR = Color3.fromRGB(255, 150, 120);

// La hora del juego como "21:05".
function formatClockTime(): string {
  const time = Lighting.ClockTime;
  const hours = math.floor(time);
  const minutes = math.floor((time % 1) * 60);
  return string.format('%d:%02d', hours, minutes);
}

function secondsUntilPhaseEnds(): number {
  const phaseEnds = readWorld('PhaseEnds');
  if (phaseEnds === undefined) {
    return 0;
  }
  return math.max(0, math.floor(phaseEnds - Workspace.GetServerTimeNow()));
}

export class PhaseCard {
  private readonly card: Frame;
  private readonly sun: Frame;
  private readonly moon: Frame;
  private readonly title: TextLabel;
  private readonly clock: TextLabel;
  private readonly infoCard: Frame;
  private readonly info: TextLabel;

  constructor(gui: ScreenGui) {
    this.card = Ui.card(
      {
        Size: UDim2.fromOffset(330, 58),
        Position: new UDim2(0.5, 0, 0, isTenFoot() ? 14 : 8),
        AnchorPoint: new Vector2(0.5, 0),
      },
      gui,
    );
    Ui.fitToScreen(this.card);

    this.sun = this.buildSun();
    this.moon = this.buildMoon();
    this.title = Ui.label(
      {
        Size: new UDim2(1, -66, 0, 28),
        Position: UDim2.fromOffset(56, 6),
        FontFace: Fonts.title,
        TextXAlignment: Enum.TextXAlignment.Left,
      },
      this.card,
    );
    this.clock = Ui.label(
      {
        Size: new UDim2(1, -66, 0, 16),
        Position: UDim2.fromOffset(56, 35),
        FontFace: Fonts.bodyBold,
        TextXAlignment: Enum.TextXAlignment.Left,
        TextColor3: Colors.inkSoft,
      },
      this.card,
    );

    this.infoCard = Ui.card(
      {
        Size: new UDim2(1, 20, 0, 26),
        Position: new UDim2(0.5, 0, 1, 8),
        AnchorPoint: new Vector2(0.5, 0),
        BackgroundColor3: Colors.pink,
        Visible: false,
      },
      this.card,
    );
    this.info = Ui.label(
      { Size: new UDim2(1, -16, 1, -6), Position: UDim2.fromOffset(8, 3), FontFace: Fonts.bodyBold },
      this.infoCard,
    );
  }

  private buildSun(): Frame {
    const sun = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(30, 30),
        Position: new UDim2(0, 14, 0.5, 0),
        AnchorPoint: new Vector2(0, 0.5),
        BackgroundColor3: Colors.butter,
      },
      this.card,
    );
    Ui.round(sun, 0, 0.5);
    Ui.outline(sun, Colors.ink, 2);
    return sun;
  }

  // Un círculo claro con otro del color de la noche encima: una luna mordida.
  private buildMoon(): Frame {
    const moon = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(30, 30),
        Position: new UDim2(0, 14, 0.5, 0),
        AnchorPoint: new Vector2(0, 0.5),
        BackgroundColor3: Colors.moon,
        Visible: false,
      },
      this.card,
    );
    Ui.round(moon, 0, 0.5);
    const bite = Ui.make(
      'Frame',
      { Size: UDim2.fromOffset(24, 24), Position: UDim2.fromOffset(11, -3), BackgroundColor3: Colors.night },
      moon,
    );
    Ui.round(bite, 0, 0.5);
    return moon;
  }

  refresh() {
    const isNight = readWorld('Phase') === 'Night';
    const isDusk = readWorld('Dusk') === true;
    const day = readWorld('DayNumber') ?? 1;

    // El papel se oscurece de noche y se entibia al atardecer
    if (isNight) {
      this.card.BackgroundColor3 = Colors.night;
    } else if (isDusk) {
      this.card.BackgroundColor3 = Colors.peach;
    } else {
      this.card.BackgroundColor3 = Colors.paper;
    }

    const phaseTitle = isNight ? HUD_LINES.night(day) : HUD_LINES.day(day);
    this.title.Text = isDusk ? `${phaseTitle}  ·  ${HUD_LINES.dusk}` : phaseTitle;
    this.title.TextColor3 = isNight ? Colors.moon : Colors.ink;

    const secondsLeft = secondsUntilPhaseEnds();
    const minutesLeft = math.floor(secondsLeft / 60);
    this.clock.Text = string.format('%s   ·   %d:%02d', formatClockTime(), minutesLeft, secondsLeft % 60);
    this.clock.TextColor3 = isNight ? Colors.lavender : Colors.inkSoft;

    this.sun.Visible = !isNight;
    this.sun.BackgroundColor3 = isDusk ? DUSK_SUN_COLOR : Colors.butter;
    this.moon.Visible = isNight;

    this.refreshInfo();
  }

  // La carta del día y las condiciones de la noche, separadas por un punto.
  private refreshInfo() {
    const parts: string[] = [];

    const dayEvent = readWorld('DayEvent');
    const eventCard = dayEvent !== undefined ? EventCopy.cards[dayEvent] : undefined;
    if (eventCard) {
      parts.push(eventCard.name);
    }

    const nightConditions = readWorld('NightModText');
    if (nightConditions !== undefined && nightConditions !== '') {
      parts.push(nightConditions);
    }

    this.info.Text = parts.join('   ·   ');
    this.infoCard.Visible = parts.size() > 0;
  }
}
