// Tarjeta de arriba a la derecha: vida (la barra de Roblox está apagada), grietas y racha.
import { Players } from '@rbxts/services';
import { isTenFoot } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { SystemLines } from 'game/shared/story/SystemLines';
import { readPlayer } from 'game/shared/WorldState';

const HUD_LINES = SystemLines.hud;
// Con menos vida que esto la barra se pone roja y el corazón parpadea.
const LOW_HEALTH = 0.3;

function healthFraction(): number {
  const humanoid = Players.LocalPlayer.Character?.FindFirstChildOfClass('Humanoid');
  if (!humanoid || humanoid.MaxHealth <= 0) {
    return 0;
  }
  return math.clamp(humanoid.Health / humanoid.MaxHealth, 0, 1);
}

export class VitalsCard {
  private readonly heart: Frame;
  private readonly healthFill: Frame;
  private readonly cracksRow: Frame;
  private readonly streak: TextLabel;
  // "grietas/máximo" que se dibujó la última vez: solo se redibuja si cambia.
  private drawnCracks = '';

  constructor(gui: ScreenGui) {
    const card = Ui.card(
      {
        Size: UDim2.fromOffset(210, 62),
        Position: isTenFoot() ? new UDim2(1, -24, 0, 16) : new UDim2(1, -10, 0, 10),
        AnchorPoint: new Vector2(1, 0),
      },
      gui,
    );
    Ui.fitToScreen(card);

    this.heart = Ui.icon('heart', 22, Colors.rose, card);
    this.heart.Position = UDim2.fromOffset(21, 18);
    this.healthFill = this.buildHealthBar(card);
    this.cracksRow = this.buildCracksRow(card);
    this.streak = Ui.label(
      {
        Size: new UDim2(0.5, -8, 0, 18),
        Position: new UDim2(0.5, 0, 0, 36),
        TextXAlignment: Enum.TextXAlignment.Right,
        TextColor3: Colors.inkSoft,
        FontFace: Fonts.bodyBold,
      },
      card,
    );
  }

  private buildHealthBar(card: Frame): Frame {
    const bar = Ui.make(
      'Frame',
      {
        Size: new UDim2(1, -52, 0, 14),
        Position: UDim2.fromOffset(40, 11),
        BackgroundColor3: Colors.paperDim,
      },
      card,
    );
    Ui.round(bar, 0, 1);
    Ui.outline(bar, Colors.ink, 1.5);

    const fill = Ui.make(
      'Frame',
      { Size: UDim2.fromScale(1, 1), BackgroundColor3: Colors.rose, BorderSizePixel: 0 },
      bar,
    );
    Ui.round(fill, 0, 1);
    return fill;
  }

  private buildCracksRow(card: Frame): Frame {
    const row = Ui.make(
      'Frame',
      { Size: new UDim2(0.5, -8, 0, 22), Position: UDim2.fromOffset(10, 34), BackgroundTransparency: 1 },
      card,
    );
    Ui.make(
      'UIListLayout',
      {
        FillDirection: Enum.FillDirection.Horizontal,
        Padding: new UDim(0, 3),
        VerticalAlignment: Enum.VerticalAlignment.Center,
        SortOrder: Enum.SortOrder.LayoutOrder,
      },
      row,
    );
    return row;
  }

  refresh() {
    const player = Players.LocalPlayer;

    const health = healthFraction();
    const isLow = health < LOW_HEALTH;
    const heartBlinkOn = os.clock() % 0.6 < 0.3;
    this.healthFill.Size = UDim2.fromScale(health, 1);
    this.healthFill.BackgroundColor3 = isLow ? Colors.danger : Colors.rose;
    Ui.tintIcon(this.heart, isLow && heartBlinkOn ? Colors.danger : Colors.rose);

    const cracks = readPlayer(player, 'Grietas') ?? 0;
    const maxCracks = math.max(1, readPlayer(player, 'GrietasMax') ?? 0);
    this.drawCracks(cracks, maxCracks);

    this.streak.Text = HUD_LINES.streak(readPlayer(player, 'Streak') ?? 0);
  }

  // Un rombo por grieta posible; los que aún no tienes, apagados.
  private drawCracks(cracks: number, maxCracks: number) {
    const key = `${cracks}/${maxCracks}`;
    if (key === this.drawnCracks) {
      return;
    }
    this.drawnCracks = key;

    for (const child of this.cracksRow.GetChildren()) {
      if (child.IsA('GuiObject')) {
        child.Destroy();
      }
    }
    for (let i = 1; i <= maxCracks; i++) {
      const diamond = Ui.icon('diamond', 14, Colors.rose, this.cracksRow);
      diamond.LayoutOrder = i;
      if (i > cracks) {
        Ui.tintIcon(diamond, Colors.inkSoft, 0.65);
      }
    }
  }
}
