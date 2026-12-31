import { GuiService, VRService, Workspace } from '@rbxts/services';
import { eyes, fps } from './baked/Awakening';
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

// Último parpadeo de Despertar.blend, antes de entregar el control.
// El fotograma de ojos cerrados se prolonga mientras dure la pulsación.
const START = 448;
const SHUT = 451;
const RELEASE = 453;
const FOCUSED = 483;

function blinkTrack() {
  const rows = eyes.split('\n');
  const track: { aperture: number; blur: number }[] = [];
  for (let frame = START; frame <= FOCUSED; frame++) {
    const row = rows[frame].split(' ');
    track.push({ aperture: tonumber(row[10])!, blur: tonumber(row[11])! });
  }
  return track;
}

export class Eyelids {
  private readonly track = blinkTrack();
  private readonly blur = new Instance('BlurEffect');
  private started?: number;
  private reopen = math.huge;
  private from = 1;
  private fromBlur = 0;
  private readonly strips: { upper: Frame; lower: Frame; arc: number }[] = [];
  private readonly mask: Frame;
  private previous = -1;

  constructor(gui: ScreenGui) {
    this.blur.Name = 'BlinkFocus';
    this.blur.Size = 0;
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

  close(now: number) {
    this.started = now;
    this.reopen = math.huge;
    this.from = this.previous < 0 ? 1 : this.previous;
    this.fromBlur = this.blur.Size;
  }

  hold(now: number) {
    // Mantener la muestra cerrada aun al perder el foco o soltar el botón.
    this.started = now - (RELEASE - START) / fps;
    this.reopen = math.huge;
    this.open(0);
  }

  release(now: number) {
    // Hasta un toque entre dos cuadros recorre el cierre completo.
    if (this.started !== undefined) this.reopen = math.max(now, this.started + (RELEASE - START) / fps);
  }

  reset(aperture = 1) {
    this.started = undefined;
    if (this.blur.Parent) {
      this.blur.Parent = undefined;
      this.blur.Size = 0;
    }
    this.open(aperture);
  }

  update(now: number) {
    if (this.started === undefined) return this.open(1);
    const frame =
      now < this.reopen
        ? math.min(RELEASE, START + (now - this.started) * fps)
        : RELEASE + (now - this.reopen) * fps;
    if (frame >= FOCUSED) return this.reset();
    const i = math.floor(frame);
    const a = this.track[i - START],
      b = this.track[i - START + 1];
    const t = frame - i;
    let aperture = a.aperture + (b.aperture - a.aperture) * t;
    let blur = a.blur + (b.blur - a.blur) * t;
    if (frame < SHUT) {
      // Enlazar otra pulsación con la apertura y el enfoque que se ven ahora.
      aperture *= this.from / this.track[0].aperture;
      blur += ((this.fromBlur - this.track[0].blur) * (SHUT - frame)) / (SHUT - START);
    }
    this.open(aperture);
    const cam = GuiService.ReducedMotionEnabled || VRService.VREnabled ? undefined : Workspace.CurrentCamera;
    this.blur.Size = cam ? blur : 0;
    if (this.blur.Parent !== cam) this.blur.Parent = cam;
  }

  private open(amount: number) {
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
