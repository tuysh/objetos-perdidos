// El color se aplica al mundo. La viñeta deja el centro de la imagen y los controles libres.
import { Lighting } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { DREAM } from 'game/shared/Config';
import type { SceneId } from 'game/shared/dream/Map';
import { album } from 'game/shared/story/Dream';

const white = Color3.fromRGB(255, 255, 255);
const ivory = Color3.fromRGB(255, 246, 233);
const sky = Color3.fromRGB(241, 249, 255);
const blueHour = Color3.fromRGB(248, 235, 255);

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
  private readonly grade = new Instance('ColorCorrectionEffect');
  private readonly glow = new Instance('BloomEffect');
  private readonly lens = new Instance('DepthOfFieldEffect');
  private readonly gui = Ui.screenGui('DreamFilm', true);
  private readonly edges = [edge(this.gui, 0), edge(this.gui, 90)];
  private room: SceneId = 'Field';
  private amount = DREAM.film;
  private paused = false;

  constructor() {
    this.gui.DisplayOrder = -5;
    this.glow.Size = 27;
    this.glow.Threshold = 1.34;
    this.lens.NearIntensity = 0;
    this.apply();
    for (const effect of [this.grade, this.glow, this.lens]) {
      effect.Name = `DreamFilm${effect.ClassName}`;
      effect.Parent = Lighting;
    }
  }

  label() {
    if (this.amount === 1) {
      return album.rich;
    }
    return this.amount > 0 ? album.soft : album.off;
  }

  cycle() {
    this.amount = this.amount > 0 ? this.amount - 0.5 : 1;
    this.apply();
    return this.label();
  }

  enter(room: SceneId) {
    this.room = room;
    this.paused = false;
    this.apply();
  }

  pause() {
    this.paused = true;
    this.apply();
  }

  private apply() {
    const k = this.paused ? 0 : this.amount;
    const day = this.room === 'Field' || this.room === 'Pool' || this.room === 'Beach';
    const night = this.room === 'Station' || this.room === 'Park' || this.room === 'Party';
    this.gui.Enabled = k > 0;
    this.grade.Enabled = k > 0;
    this.glow.Enabled = k > 0;
    this.lens.Enabled = k > 0;
    for (const edge of this.edges) {
      edge.BackgroundTransparency = 1 - 0.155 * k;
    }
    const inside = night ? blueHour : ivory;
    this.grade.TintColor = white.Lerp(day ? sky : inside, k);
    this.grade.Contrast = (night ? 0.048 : 0.092) * k;
    this.grade.Saturation = (day ? 0.23 : 0.09) * k;
    this.grade.Brightness = (night ? 0.042 : 0.012) * k;
    this.glow.Intensity = (night ? 0.23 : 0.32) * k;
    // El desenfoque empieza detrás del objeto de interacción, incluso con la cámara alejada.
    this.lens.FocusDistance = this.room === 'Field' ? 57 : 30;
    this.lens.InFocusRadius = this.lens.FocusDistance + 10;
    this.lens.FarIntensity = (night ? 0.085 : 0.13) * k;
  }
}
