import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';

// El desenfoque del mundo no afecta al HUD. Los bordes de los párpados
// llevan su propia penumbra, incluso en calidad gráfica baja.
const STRIPS = 48;
const edge = new NumberSequence([
  new NumberSequenceKeypoint(0, 0),
  new NumberSequenceKeypoint(0.84, 0),
  new NumberSequenceKeypoint(0.89, 0.08),
  new NumberSequenceKeypoint(0.94, 0.55),
  new NumberSequenceKeypoint(1, 1),
]);

function lid(parent: Frame, lower: boolean) {
  const panel = Ui.make(
    'Frame',
    {
      BackgroundColor3: Colors.void,
      BorderSizePixel: 0,
      Size: UDim2.fromScale(1, 1),
      AnchorPoint: new Vector2(0, lower ? 0 : 1),
      ZIndex: 3,
    },
    parent,
  );
  Ui.make('UIGradient', { Rotation: lower ? -90 : 90, Transparency: edge }, panel);
  return panel;
}

export class Eyelids {
  private readonly strips: { upper: Frame; lower: Frame; arc: number }[] = [];
  private readonly mask: Frame;
  private previous = -1;

  constructor(gui: ScreenGui) {
    this.mask = Ui.make(
      'Frame',
      {
        Name: 'Eyelids',
        BackgroundColor3: Colors.void,
        BorderSizePixel: 0,
        BackgroundTransparency: 1,
        Size: UDim2.fromScale(1, 1),
        ZIndex: 3,
      },
      gui,
    );
    for (let i = 0; i < STRIPS; i++) {
      const x = (i + 0.5) / STRIPS;
      const column = Ui.make(
        'Frame',
        {
          Position: UDim2.fromScale(i / STRIPS, 0),
          Size: UDim2.fromScale(1 / STRIPS, 1),
          BackgroundTransparency: 1,
          ZIndex: 3,
        },
        this.mask,
      );
      const arc = math.sqrt(1 - ((x - 0.48) / 0.72) ** 2);
      this.strips.push({ upper: lid(column, false), lower: lid(column, true), arc });
    }
  }

  open(amount: number) {
    if (this.previous === amount) return;
    this.previous = amount;
    this.mask.Visible = amount < 1;
    if (!this.mask.Visible) return;
    this.mask.BackgroundTransparency = amount <= 0.001 ? 0 : 1;
    // El superior recorre más distancia. Al cerrar se solapan las dos
    // zonas opacas para que nunca se vea el traslado a la carretera.
    const middle = 0.655 - amount * 0.155;
    for (const { upper, lower, arc } of this.strips) {
      const gap = amount * (0.69 * arc + 0.16) - 0.16;
      upper.Position = UDim2.fromScale(0, middle - gap);
      lower.Position = UDim2.fromScale(0, middle + gap);
    }
  }
}
