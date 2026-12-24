// El color se aplica al mundo. La viñeta deja el centro de la imagen y los controles libres.
import { Lighting, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { DREAM, DREAM_DAYLIGHT, type DreamFilm } from 'game/shared/Config';
import type { SceneId } from 'game/shared/dream/Map';
import { album } from 'game/shared/story/Dream';
import { Daylight } from './Daylight';

const white = Color3.fromRGB(255, 255, 255);
const tapeTint = Color3.fromRGB(255, 245, 235);
const nextStock: Record<DreamFilm, DreamFilm> = { print: 'soft', soft: 'tape', tape: 'off', off: 'print' };
const label: Record<DreamFilm, string> = {
  print: album.rich,
  soft: album.soft,
  tape: album.tape,
  off: album.off,
};

// El blanco de una nube y el de los azulejos dejan margen para los reflejos.
// El Parque conserva el negro levantado para distinguir las pupilas.
const daylight = {
  tint: Color3.fromRGB(246, 248, 252),
  contrast: 0.018,
  color: 0.102,
  lift: -0.012,
  glow: 0.055,
  specular: 0.12,
};
const shore = {
  tint: Color3.fromRGB(240, 248, 251),
  contrast: 0.016,
  color: 0.115,
  lift: -0.01,
  glow: 0.048,
  specular: 0.16,
};
const dusk = {
  tint: Color3.fromRGB(255, 243, 252),
  contrast: 0.016,
  color: 0.089,
  lift: 0.052,
  glow: 0.186,
  specular: 0.28,
};
const paper = {
  tint: Color3.fromRGB(255, 247, 233),
  contrast: 0.061,
  color: 0.064,
  lift: 0.021,
  glow: 0.233,
  specular: 0.16,
};
const roomTone: Record<SceneId, typeof paper> = {
  Field: daylight,
  Hall: paper,
  Pool: shore,
  School: paper,
  Park: dusk,
  Gallery: paper,
  Party: dusk,
  Station: dusk,
  Beach: shore,
  Bedroom: paper,
};

// Un solo dibujo estático por franja, sin ruido ni temblor. No interviene
// el controlador VHS de supervivencia, que escucha a la criatura y al alcantarillado.
function interlace(gui: ScreenGui) {
  const lines = Ui.make(
    'Frame',
    {
      Name: 'Scanlines',
      Size: UDim2.fromScale(1, 1),
      BackgroundTransparency: 1,
      Active: false,
      Interactable: false,
    },
    gui,
  );
  const points = [new NumberSequenceKeypoint(0, 1)];
  for (let i = 0; i < 6; i++) {
    const y = (i + 0.5) / 6;
    points.push(
      new NumberSequenceKeypoint(y - 0.04, 1),
      new NumberSequenceKeypoint(y, 0),
      new NumberSequenceKeypoint(y + 0.04, 1),
    );
  }
  points.push(new NumberSequenceKeypoint(1, 1));
  const stripe = new NumberSequence(points);
  const bands = math.clamp(math.round((Workspace.CurrentCamera?.ViewportSize.Y ?? 720) / 27), 14, 43);
  for (let i = 0; i < bands; i++) {
    const band = Ui.make(
      'Frame',
      {
        Name: 'Band',
        Size: UDim2.fromScale(1, 1 / bands),
        Position: UDim2.fromScale(0, i / bands),
        BackgroundColor3: Colors.night,
        BackgroundTransparency: 0.883,
        BorderSizePixel: 0,
        Active: false,
        Interactable: false,
      },
      lines,
    );
    Ui.make('UIGradient', { Rotation: 90, Transparency: stripe }, band);
  }
  return lines;
}

function edge(gui: ScreenGui, degrees: number) {
  const frame = Ui.make(
    'Frame',
    {
      Name: 'PaperEdge',
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: Colors.night,
      BorderSizePixel: 0,
      Active: false,
      Interactable: false,
    },
    gui,
  );
  Ui.make(
    'UIGradient',
    {
      Rotation: degrees,
      Transparency: new NumberSequence([
        new NumberSequenceKeypoint(0, 0),
        new NumberSequenceKeypoint(0.11, 0.76),
        new NumberSequenceKeypoint(0.29, 1),
        new NumberSequenceKeypoint(0.71, 1),
        new NumberSequenceKeypoint(0.89, 0.76),
        new NumberSequenceKeypoint(1, 0),
      ]),
    },
    frame,
  );
  return frame;
}

export class Film {
  readonly daylight = new Daylight();
  private readonly originalSpecular = Lighting.EnvironmentSpecularScale;
  private readonly grade = new Instance('ColorCorrectionEffect');
  private readonly glow = new Instance('BloomEffect');
  private readonly lens = new Instance('DepthOfFieldEffect');
  private readonly gui = Ui.screenGui('DreamFilm', true);
  private readonly edges = [edge(this.gui, 0), edge(this.gui, 90)];
  private room: SceneId = 'Field';
  private stock = DREAM.film;
  private lines?: Frame;
  private paused = false;

  constructor() {
    this.gui.DisplayOrder = -5;
    this.lens.NearIntensity = 0;
    this.apply();
    for (const effect of [this.grade, this.glow, this.lens]) {
      effect.Name = `DreamFilm${effect.ClassName}`;
      effect.Parent = Lighting;
    }
  }

  label() {
    return label[this.stock];
  }

  cycle() {
    this.stock = nextStock[this.stock];
    this.apply();
    return this.label();
  }

  enter(room: SceneId) {
    this.room = room;
    this.daylight.enter(room);
    this.paused = false;
    this.apply();
  }

  pause() {
    this.paused = true;
    this.apply();
  }

  private apply() {
    const tape = this.stock === 'tape' && !this.paused;
    const on = this.stock !== 'off' && !this.paused;
    const k = this.stock === 'soft' ? 0.5 : 1;
    const tone = roomTone[this.room];
    this.gui.Enabled = on;
    this.grade.Enabled = on;
    this.glow.Enabled = on && !tape;
    this.lens.Enabled = on;
    if (tape && !this.lines) {
      this.lines = interlace(this.gui);
    }
    if (this.lines) {
      this.lines.Visible = tape;
    }
    for (const edge of this.edges) {
      edge.BackgroundTransparency = 1 - (tape ? 0.266 : 0.155 * k);
    }
    this.grade.TintColor = tape ? tapeTint : white.Lerp(tone.tint, k);
    this.grade.Contrast = tape ? 0.1 : tone.contrast * k;
    this.grade.Saturation = tape ? -0.1 : tone.color * k;
    this.grade.Brightness = tape ? 0 : tone.lift * k;
    this.glow.Intensity = tone.glow * k;
    const day = this.daylight.active();
    this.glow.Size = day ? DREAM_DAYLIGHT.bloomSize : 27;
    this.glow.Threshold = day ? DREAM_DAYLIGHT.bloomThreshold : 1.34;
    // La base del juego deja a cero los reflejos ambientales. Reservar un
    // brillo corto para el latón y el vidrio sin teñir los paneles del álbum.
    const base = this.originalSpecular;
    Lighting.EnvironmentSpecularScale = on && !tape ? base + (tone.specular - base) * k : base;
    // El frente se mantiene nítido, también con la cinta. La casa sigue legible desde la mesa.
    this.lens.FocusDistance = this.room === 'Field' ? 67 : 34;
    this.lens.InFocusRadius = this.lens.FocusDistance + 10;
    const far = tone === dusk ? 0.071 : 0.101;
    this.lens.FarIntensity = tape ? 0.134 : far * k;
  }
}
