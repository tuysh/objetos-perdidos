// Filtro VHS encima de todo: color, desenfoque, líneas, viñeta, ruido, banda de tracking, cortes
// y el texto de la cámara (PLAY y la fecha).
// La estática sube con los atributos locales "Static" (alcantarilla) y "StaticCreature" (criatura
// cerca) del jugador, y un poco con el evento Estática: más ruido, bandas, temblor, tinte rojo y cortes.
import { Lighting, Players, RunService, Workspace } from '@rbxts/services';
import { isTenFoot } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Fonts } from 'common/shared/Theme';
import { readPlayer, readWorld } from 'game/shared/WorldState';

const BASE_TINT = Color3.fromRGB(255, 245, 235);
const RED_TINT = Color3.fromRGB(255, 165, 155);
const BLACK = new Color3(0, 0, 0);
const NOISE_GRAY = new Color3(0.05, 0.05, 0.05);
const STATIC_DURING_EVENT = 0.22;
const NOISE_REFRESH_SECONDS = 0.07;
const PLAY_POSITION = UDim2.fromOffset(24, 20);
const CLOCK_POSITION = new UDim2(1, -364, 1, -50);
// La cinta empieza a las 3:17 (la hora de la llamada)
const TAPE_START_MINUTES = 3 * 60 + 17;

// Todo lo del filtro deja pasar los clics.
function makeOverlay(props: Ui.Props<'Frame'>, parent: Instance): Frame {
  return Ui.make('Frame', { ...props, Active: false, Interactable: false, BorderSizePixel: 0 }, parent);
}

function makeOsdLabel(props: Ui.Props<'TextLabel'>, parent: Instance): TextLabel {
  return Ui.make(
    'TextLabel',
    {
      ...props,
      BackgroundTransparency: 1,
      TextColor3: new Color3(1, 1, 1),
      TextTransparency: 0.15,
      TextStrokeTransparency: 0.4,
      FontFace: Fonts.pixel,
      TextSize: 18,
      Active: false,
      Interactable: false,
    },
    parent,
  );
}

// 0 = imagen limpia, 1 = estática total.
function currentStatic(): number {
  const player = Players.LocalPlayer;
  const eventStatic = readWorld('DayEvent') === 'Estatica' ? STATIC_DURING_EVENT : 0;
  const sewerStatic = readPlayer(player, 'Static') ?? 0;
  const creatureStatic = readPlayer(player, 'StaticCreature') ?? 0;
  return math.clamp(math.max(sewerStatic, creatureStatic, eventStatic), 0, 1);
}

class VhsFilter {
  private readonly colorCorrection: ColorCorrectionEffect;
  private readonly gui: ScreenGui;
  private readonly scanlines: Frame;
  private readonly noise: Frame;
  private readonly trackingBand: Frame;
  private readonly tear: Frame;
  private readonly playLabel: TextLabel;
  private readonly clockLabel: TextLabel;

  private scanlineCount = 0;
  private viewportConnection: RBXScriptConnection | undefined;
  private readonly startedAt = os.clock();
  private lastStatic = 0;
  private nextNoiseAt = 0;
  private tearEndsAt = 0;
  private bandStartedAt: number | undefined;
  private nextBandAt = os.clock() + math.random(8, 20);
  private lastClockSecond = -1;

  constructor() {
    this.colorCorrection = Ui.make(
      'ColorCorrectionEffect',
      { Name: 'VhsColor', Contrast: 0.1, Saturation: -0.1, TintColor: BASE_TINT },
      Lighting,
    );
    Ui.make('BlurEffect', { Name: 'VhsBlur', Size: 1.5 }, Lighting);

    this.gui = Ui.screenGui('Vhs', true);
    this.gui.DisplayOrder = 100;

    this.scanlines = makeOverlay({ Size: UDim2.fromScale(1, 1), BackgroundTransparency: 1 }, this.gui);
    this.buildVignette();
    this.noise = makeOverlay(
      { Size: UDim2.fromScale(1, 1), BackgroundColor3: NOISE_GRAY, BackgroundTransparency: 0.96 },
      this.gui,
    );
    this.trackingBand = makeOverlay(
      {
        Size: UDim2.fromScale(1, 0.035),
        Position: UDim2.fromScale(0, -0.1),
        BackgroundColor3: Color3.fromRGB(235, 235, 245),
        BackgroundTransparency: 0.88,
        Visible: false,
      },
      this.gui,
    );
    this.tear = this.buildTear();
    this.playLabel = makeOsdLabel(
      {
        Text: 'PLAY',
        Size: UDim2.fromOffset(160, 30),
        Position: PLAY_POSITION,
        TextXAlignment: Enum.TextXAlignment.Left,
      },
      this.gui,
    );
    this.clockLabel = makeOsdLabel(
      {
        Size: UDim2.fromOffset(340, 30),
        Position: CLOCK_POSITION,
        TextXAlignment: Enum.TextXAlignment.Right,
      },
      this.gui,
    );
  }

  // ---------- Construcción ----------

  // Bordes oscuros que se aclaran hacia el centro.
  private buildVignette() {
    const edges: { size: UDim2; position: UDim2; rotation: number }[] = [
      { size: new UDim2(1, 0, 0.18, 0), position: UDim2.fromScale(0, 0), rotation: 90 },
      { size: new UDim2(1, 0, 0.18, 0), position: UDim2.fromScale(0, 0.82), rotation: 270 },
      { size: new UDim2(0.12, 0, 1, 0), position: UDim2.fromScale(0, 0), rotation: 0 },
      { size: new UDim2(0.12, 0, 1, 0), position: UDim2.fromScale(0.88, 0), rotation: 180 },
    ];
    for (const edge of edges) {
      const frame = makeOverlay(
        { Size: edge.size, Position: edge.position, BackgroundColor3: BLACK },
        this.gui,
      );
      Ui.make('UIGradient', { Rotation: edge.rotation, Transparency: new NumberSequence(0.45, 1) }, frame);
    }
  }

  // Corte: una franja con rayas que simula un pedazo de la imagen corrido de lado.
  private buildTear(): Frame {
    const tear = makeOverlay(
      {
        Size: UDim2.fromScale(1.2, 0.06),
        BackgroundColor3: Color3.fromRGB(200, 190, 190),
        BackgroundTransparency: 0.6,
        Visible: false,
      },
      this.gui,
    );
    Ui.make(
      'UIGradient',
      {
        Transparency: new NumberSequence([
          new NumberSequenceKeypoint(0, 0.2),
          new NumberSequenceKeypoint(0.3, 0.9),
          new NumberSequenceKeypoint(0.31, 0.1),
          new NumberSequenceKeypoint(0.7, 0.7),
          new NumberSequenceKeypoint(0.71, 0.2),
          new NumberSequenceKeypoint(1, 0.8),
        ]),
      },
      tear,
    );
    return tear;
  }

  // Una línea oscura cada ~3 px de alto de pantalla (en consola/TV menos densas, para ahorrar).
  private rebuildScanlines() {
    const isTv = isTenFoot();
    const spacing = isTv ? 6 : 3;
    const maxLines = isTv ? 140 : 300;
    const viewportHeight = Workspace.CurrentCamera?.ViewportSize.Y ?? 750;
    const count = math.clamp(math.floor(viewportHeight / spacing), 60, maxLines);
    if (count === this.scanlineCount) {
      return;
    }

    this.scanlineCount = count;
    this.scanlines.ClearAllChildren();
    for (let i = 0; i < count; i++) {
      makeOverlay(
        {
          Size: new UDim2(1, 0, 0, 1),
          Position: UDim2.fromScale(0, i / count),
          BackgroundColor3: BLACK,
          BackgroundTransparency: 0.85,
        },
        this.scanlines,
      );
    }
  }

  // ---------- Conexiones ----------

  start() {
    // Las líneas dependen del alto de la pantalla: se rehacen si cambia la cámara o su tamaño
    const watchCamera = () => {
      this.viewportConnection?.Disconnect();
      this.viewportConnection = Workspace.CurrentCamera?.GetPropertyChangedSignal('ViewportSize').Connect(
        () => this.rebuildScanlines(),
      );
      this.rebuildScanlines();
    };
    Workspace.GetPropertyChangedSignal('CurrentCamera').Connect(watchCamera);
    watchCamera();

    RunService.Heartbeat.Connect(() => this.update());
  }

  private update() {
    const now = os.clock();
    const staticLevel = currentStatic();
    this.updateNoise(now, staticLevel);
    this.updateStaticTint(staticLevel);
    this.shakeOsd(staticLevel);
    this.updateTear(now, staticLevel);
    this.updateClock(now);
    this.updateTrackingBand(now, staticLevel);
  }

  // El grano parpadea; con estática, más denso y de gris al azar.
  private updateNoise(now: number, staticLevel: number) {
    if (staticLevel <= 0 && now < this.nextNoiseAt) {
      return;
    }
    this.nextNoiseAt = now + NOISE_REFRESH_SECONDS;
    const flicker = math.random() * (0.04 + 0.2 * staticLevel);
    this.noise.BackgroundTransparency = 0.94 - 0.39 * staticLevel + flicker;
    if (staticLevel > 0) {
      const gray = math.random() * 0.5 * staticLevel;
      this.noise.BackgroundColor3 = new Color3(gray, gray, gray);
    }
  }

  // La imagen se tiñe de rojo con la estática; al volver a 0 todo vuelve a su lugar.
  private updateStaticTint(staticLevel: number) {
    if (staticLevel === this.lastStatic) {
      return;
    }
    this.lastStatic = staticLevel;
    this.colorCorrection.TintColor = BASE_TINT.Lerp(RED_TINT, staticLevel);
    if (staticLevel === 0) {
      this.noise.BackgroundColor3 = NOISE_GRAY;
      this.playLabel.Position = PLAY_POSITION;
      this.clockLabel.Position = CLOCK_POSITION;
    }
  }

  // El texto de la cámara tiembla de lado.
  private shakeOsd(staticLevel: number) {
    if (staticLevel <= 0 || math.random() >= staticLevel) {
      return;
    }
    const jitter = (math.random() - 0.5) * 24 * staticLevel;
    this.playLabel.Position = PLAY_POSITION.add(UDim2.fromOffset(jitter, 0));
    this.clockLabel.Position = CLOCK_POSITION.add(UDim2.fromOffset(-jitter, 0));
  }

  // Un corte aparece de vez en cuando (más seguido con estática), tiembla un instante y se va.
  private updateTear(now: number, staticLevel: number) {
    if (now < this.tearEndsAt) {
      const sideways = (math.random() - 0.5) * 80 * staticLevel;
      this.tear.Position = new UDim2(-0.1, sideways, this.tear.Position.Y.Scale, 0);
    } else if (this.tear.Visible) {
      this.tear.Visible = false;
    } else if (math.random() < staticLevel * 0.03) {
      this.tearEndsAt = now + 0.06 + math.random() * 0.15;
      this.tear.Size = UDim2.fromScale(1.2, 0.02 + math.random() * 0.1);
      this.tear.Position = UDim2.fromScale(-0.1, math.random() * 0.9);
      this.tear.Visible = true;
    }
  }

  // "AM 03:17  OCT.18 1996": la cinta avanza un minuto por cada segundo real.
  private updateClock(now: number) {
    const elapsedSeconds = math.floor(now - this.startedAt);
    if (elapsedSeconds === this.lastClockSecond) {
      return;
    }
    this.lastClockSecond = elapsedSeconds;
    const tapeMinutes = TAPE_START_MINUTES + elapsedSeconds;
    const hours = math.floor(tapeMinutes / 60) % 12;
    this.clockLabel.Text = string.format('AM %02d:%02d  OCT.18 1996', hours, tapeMinutes % 60);
  }

  // La banda clara que baja por la pantalla cada 8-20 s (con mucha estática, sin parar y más rápido).
  private updateTrackingBand(now: number, staticLevel: number) {
    if (this.bandStartedAt === undefined) {
      if (now >= this.nextBandAt || staticLevel > 0.3) {
        this.bandStartedAt = now;
        this.trackingBand.Visible = true;
      }
      return;
    }
    const crossingSeconds = 1.2 / (1 + 2 * staticLevel);
    const progress = (now - this.bandStartedAt) / crossingSeconds;
    if (progress >= 1) {
      this.bandStartedAt = undefined;
      this.trackingBand.Visible = false;
      this.nextBandAt = now + math.random(8, 20);
    } else {
      this.trackingBand.Position = UDim2.fromScale(0, -0.05 + progress * 1.1);
    }
  }
}

export function startVhs() {
  new VhsFilter().start();
}
