// El detector: una barra sobre la barra de herramientas que se llena cuanto más cerca estás de algo,
// de color según la rareza (desde el nivel 2), y un pitido más rápido y agudo cuanto más cerca.
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import type { DetectorReading } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { watchFooter } from '../Footer';
import { TIER_COLORS, tierColor } from './TierColors';

export class DetectorBar {
  private readonly card: Frame;
  private readonly fill: Frame;
  // 0 = nada cerca, 1 = encima
  private intensity = 0;
  private tier: string | undefined;

  constructor(gui: ScreenGui) {
    this.card = Ui.card(
      {
        Size: UDim2.fromOffset(240, 30),
        Name: 'Detector',
        AnchorPoint: new Vector2(0.5, 1),
        Visible: false,
      },
      gui,
    );
    Ui.fitToScreen(this.card);
    watchFooter(gui, ({ bottom }) => {
      this.card.Position = new UDim2(0.5, 0, 1, -bottom);
    });
    Ui.label(
      {
        Text: SystemLines.hud.detector,
        Size: UDim2.fromOffset(80, 30),
        Position: UDim2.fromOffset(10, 0),
        TextXAlignment: Enum.TextXAlignment.Left,
        FontFace: Fonts.bodyBold,
      },
      this.card,
    );

    const track = Ui.make(
      'Frame',
      {
        Size: new UDim2(1, -104, 0, 12),
        Position: new UDim2(0, 92, 0.5, 0),
        AnchorPoint: new Vector2(0, 0.5),
        BackgroundColor3: Colors.paperDim,
      },
      this.card,
    );
    Ui.round(track, 0, 1);
    this.fill = Ui.make(
      'Frame',
      { Size: UDim2.fromScale(0, 1), BackgroundColor3: TIER_COLORS.common, BorderSizePixel: 0 },
      track,
    );
    Ui.round(this.fill, 0, 1);
  }

  setReading(reading: DetectorReading) {
    // `>= 0` también descarta NaN
    this.intensity = reading.intensity >= 0 ? math.min(reading.intensity, 1) : 0;
    this.tier = reading.tier !== undefined && reading.tier in TIER_COLORS ? reading.tier : undefined;
    this.card.Visible = this.intensity > 0;
    this.fill.Size = UDim2.fromScale(this.intensity, 1);
    this.fill.BackgroundColor3 = tierColor(this.tier);
  }

  // Hilo que pita para siempre. Con algo de Sol cerca, el pitido es más grave y el mando vibra fuerte.
  startBeeping() {
    task.spawn(() => {
      for (;;) {
        if (this.intensity <= 0) {
          task.wait(0.2);
          continue;
        }
        const isLostItem = this.tier === 'lost';
        const baseSpeed = isLostItem ? 0.75 : 0.95;
        Sfx.play('detector', { volume: 0.35, speed: baseSpeed + this.intensity * 0.6 });
        if (this.intensity >= 0.35) {
          rumble(this.intensity * 0.22, 0.04, isLostItem);
        }
        task.wait(1.2 - this.intensity);
      }
    });
  }
}
