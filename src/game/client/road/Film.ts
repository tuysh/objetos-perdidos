import { Lighting, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { filmEdge } from '../fx/FilmEdge';
import type { Stage } from 'game/shared/road/Route';

// Fotografía del sueño de 1999. El fondo y el prado ya traen luz de
// Blender. Reservamos el resplandor para los reflejos más brillantes.
// Ajustes de color y óptica (no está en el anexo).
const DISSOLVE = 1.85;
const EDGE_OPACITY = 0.072;
const MORNING = {
  tint: Color3.fromRGB(255, 250, 248),
  fog: Color3.fromRGB(211, 227, 251),
  exposure: 0.025,
  saturation: 0.095,
  contrast: 0.055,
  bloom: 0.13,
  rays: 0.045,
  far: 0.045,
};

const LOOKS: Record<Stage, typeof MORNING> = {
  Room: {
    ...MORNING,
    tint: Color3.fromRGB(255, 241, 229),
    fog: Color3.fromRGB(239, 216, 201),
    exposure: -0.085,
    saturation: 0.035,
    contrast: 0.025,
    bloom: 0.085,
    rays: 0,
    far: 0,
  },
  Wake: { ...MORNING, bloom: 0.16, contrast: 0.03 },
  Road: MORNING,
  Rest: {
    ...MORNING,
    tint: Color3.fromRGB(255, 245, 239),
    fog: Color3.fromRGB(237, 224, 234),
    rays: 0.054,
  },
  Crash: { ...MORNING, tint: Color3.fromRGB(247, 249, 255), saturation: 0, bloom: 0.08, far: 0 },
  Bridge: { ...MORNING, tint: Color3.fromRGB(248, 251, 255), fog: Color3.fromRGB(201, 222, 248) },
  Chase: {
    ...MORNING,
    tint: Color3.fromRGB(239, 245, 255),
    fog: Color3.fromRGB(190, 204, 232),
    exposure: -0.045,
    contrast: 0.085,
    saturation: -0.055,
    bloom: 0.06,
    rays: 0.014,
    far: 0,
  },
  // La silueta de la casa y el relieve de la hierba se leen a más de 500 studs.
  Wall: {
    ...MORNING,
    tint: Color3.fromRGB(255, 252, 253),
    saturation: 0.055,
    bloom: 0.09,
    rays: 0.026,
    far: 0,
  },
};

export class Film {
  private readonly color = new Instance('ColorCorrectionEffect');
  private readonly bloom = new Instance('BloomEffect');
  private readonly rays = new Instance('SunRaysEffect');
  private readonly depth = new Instance('DepthOfFieldEffect');

  start() {
    // El borde se dibuja detrás de los subtítulos y los botones táctiles.
    const gui = Ui.screenGui('RoadFilm', true);
    gui.DisplayOrder = -5;
    for (const angle of [0, 90]) filmEdge(gui, angle).BackgroundTransparency = 1 - EDGE_OPACITY;
    this.color.Parent = Lighting;
    this.bloom.Size = 27;
    this.bloom.Threshold = 1.48;
    this.bloom.Intensity = 0;
    this.bloom.Parent = Lighting;
    this.rays.Spread = 0.76;
    this.rays.Intensity = 0;
    this.rays.Parent = Lighting;
    this.depth.FocusDistance = 40;
    this.depth.InFocusRadius = 100;
    this.depth.NearIntensity = 0;
    this.depth.FarIntensity = 0;
    this.depth.Parent = Lighting;
  }

  // Solo al cambiar de tramo. Roblox interrumpe la interpolación anterior
  // si se vuelve a cruzar el límite antes de que termine.
  enter(stage: Stage, first: boolean) {
    const look = LOOKS[stage];
    const info = new TweenInfo(first ? 0 : DISSOLVE, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut);
    TweenService.Create(Lighting, info, { ExposureCompensation: look.exposure, FogColor: look.fog }).Play();
    TweenService.Create(this.color, info, {
      TintColor: look.tint,
      Contrast: look.contrast,
      Saturation: look.saturation,
    }).Play();
    TweenService.Create(this.bloom, info, { Intensity: look.bloom }).Play();
    TweenService.Create(this.rays, info, { Intensity: look.rays }).Play();
    TweenService.Create(this.depth, info, { FarIntensity: look.far }).Play();
  }
}
