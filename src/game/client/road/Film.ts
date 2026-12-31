import { Colors } from 'common/shared/Theme';
import { AssetService, GuiService, Lighting, TweenService, VRService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { filmEdge } from '../fx/FilmEdge';
import type { Stage } from 'game/shared/road/Route';

// Fotografía del sueño de 1999. El fondo y el prado ya traen luz de
// Blender. Reservamos el resplandor para los reflejos más brillantes.
// Ajustes de color y óptica (no está en el anexo).
const DISSOLVE = 1.85;
const EDGE_OPACITY = 0.096;
const MORNING = {
  tint: Color3.fromRGB(255, 248, 245),
  lift: 0.026,
  fog: Color3.fromRGB(211, 227, 251),
  exposure: 0.11,
  saturation: -0.015,
  contrast: 0.006,
  bloom: 0.13,
  rays: 0.045,
  far: 0.045,
};

const LOOKS: Record<Stage, typeof MORNING> = {
  Room: {
    ...MORNING,
    tint: Color3.fromRGB(255, 246, 236),
    fog: Color3.fromRGB(239, 216, 201),
    exposure: -0.42,
    lift: 0.016,
    saturation: -0.115,
    contrast: 0.018,
    bloom: 0.085,
    rays: 0,
    far: 0,
  },
  Wake: { ...MORNING, bloom: 0.16, contrast: -0.008 },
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
    lift: 0.009,
    contrast: 0.085,
    saturation: -0.055,
    bloom: 0.06,
    rays: 0.014,
    far: 0,
  },
  // La silueta de la casa y el relieve de la hierba se leen a más de 500 studs.
  Hills: {
    ...MORNING,
    fog: Color3.fromRGB(166, 208, 237),
    tint: Color3.fromRGB(255, 251, 240),
    contrast: 0.045,
    saturation: 0.09,
    far: 0,
  },
  Wall: {
    ...MORNING,
    tint: Color3.fromRGB(255, 250, 245),
    fog: Color3.fromRGB(236, 234, 252),
    lift: 0.022,
    contrast: 0.02,
    saturation: 0.135,
    bloom: 0.09,
    rays: 0.026,
    far: 0,
  },
};

// Una sola muestra de grano sin animar, bajo las pistas. Si la API está
// deshabilitada se mantienen la corrección de color y la viñeta.
const GRAIN_SIDE = 160;
function grain(gui: ScreenGui) {
  const size = new Vector2(GRAIN_SIDE, GRAIN_SIDE);
  const [ok, image] = pcall(() => AssetService.CreateEditableImage({ Size: size }));
  if (!ok || !image) return;
  const random = new Random(1999);
  const pixels = buffer.create(GRAIN_SIDE * GRAIN_SIDE * 4);
  for (let at = 0; at < buffer.len(pixels); at += 4) {
    buffer.fill(pixels, at, random.NextInteger(0, 255), 3);
    buffer.writeu8(pixels, at + 3, 255);
  }
  image.WritePixelsBuffer(Vector2.zero, size, pixels);
  const texture = new Instance('ImageLabel');
  texture.Name = 'Grain';
  texture.Size = UDim2.fromScale(1, 1);
  texture.BackgroundTransparency = 1;
  texture.ImageTransparency = 0.958;
  texture.Interactable = false;
  texture.Active = false;
  texture.ScaleType = Enum.ScaleType.Tile;
  texture.TileSize = UDim2.fromOffset(194, 194);
  texture.ImageContent = Content.fromObject(image);
  texture.Parent = gui;
  gui.Destroying.Once(() => image.Destroy());
}

function shadows(gui: ScreenGui) {
  const tone = new Instance('Frame');
  tone.Name = 'Shadows';
  tone.BackgroundColor3 = Color3.fromRGB(109, 121, 207);
  tone.BackgroundTransparency = 0.939;
  tone.BorderSizePixel = 0;
  tone.Size = UDim2.fromScale(1, 1);
  tone.Interactable = false;
  tone.Active = false;
  const gradient = new Instance('UIGradient');
  gradient.Rotation = 90;
  gradient.Transparency = new NumberSequence([
    new NumberSequenceKeypoint(0, 1),
    new NumberSequenceKeypoint(0.46, 0.95),
    new NumberSequenceKeypoint(1, 0),
  ]);
  gradient.Parent = tone;
  tone.Parent = gui;
}

export class Film {
  private readonly color = new Instance('ColorCorrectionEffect');
  private readonly bloom = new Instance('BloomEffect');
  private readonly rays = new Instance('SunRaysEffect');
  private readonly depth = new Instance('DepthOfFieldEffect');

  private readonly fog = new Instance('Frame');
  private readonly wisps: ImageLabel[] = [];

  // El cielo de Blender está fuera del alcance de FogEnd. Cubrirlo con
  // vapor del color del fundido de retorno, por debajo de los controles.
  private buildMist(gui: ScreenGui) {
    this.fog.Name = 'InCloud';
    this.fog.Size = UDim2.fromScale(1, 1);
    this.fog.BackgroundColor3 = Colors.paper;
    this.fog.BackgroundTransparency = 1;
    this.fog.BorderSizePixel = 0;
    this.fog.Interactable = false;
    this.fog.Active = false;
    this.fog.Visible = false;
    this.fog.Parent = gui;
    for (const color of [Colors.sky.Lerp(Colors.paper, 0.55), Colors.paper]) {
      const image = new Instance('ImageLabel');
      image.Size = UDim2.fromScale(1.9, 2.2);
      image.AnchorPoint = new Vector2(0.5, 0.5);
      image.BackgroundTransparency = 1;
      image.Image = 'rbxasset://textures/particles/smoke_main.dds';
      image.ImageColor3 = color;
      image.Interactable = false;
      image.Parent = this.fog;
      this.wisps.push(image);
    }
  }

  immerse(depth: number, now: number) {
    if (depth <= 0) {
      if (this.fog.Visible) this.fog.Visible = false;
      return;
    }
    this.fog.Visible = true;
    this.fog.BackgroundTransparency = 1 - 0.92 * depth ** 4;
    const t = GuiService.ReducedMotionEnabled || VRService.VREnabled ? 0 : now;
    for (let i = 0; i < this.wisps.size(); i++) {
      const wisp = this.wisps[i];
      const phase = t * (0.62 + 0.22 * i) + i * math.pi;
      wisp.Position = UDim2.fromScale(0.56 + 0.48 * math.cos(phase), 0.55 + 0.22 * math.sin(phase));
      wisp.ImageTransparency = 1 - 0.65 * depth ** 2 * (1 - depth ** 3);
    }
  }

  start() {
    // Al sincronizar sobre la plantilla de Studio quedan sus filtros activos.
    // Desactivarlos solo en el cliente del capítulo evita sumar dos exposiciones.
    for (const effect of Lighting.GetChildren()) {
      if (effect.IsA('BloomEffect') || effect.IsA('SunRaysEffect') || effect.IsA('DepthOfFieldEffect')) {
        effect.Enabled = false;
      }
    }
    // El borde se dibuja detrás de los subtítulos y los botones táctiles.
    const gui = Ui.screenGui('RoadFilm', true);
    gui.DisplayOrder = -5;
    for (const angle of [0, 90]) filmEdge(gui, angle).BackgroundTransparency = 1 - EDGE_OPACITY;
    shadows(gui);
    this.buildMist(gui);
    task.defer(() => grain(gui));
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
      Brightness: look.lift,
      Contrast: look.contrast,
      Saturation: look.saturation,
    }).Play();
    TweenService.Create(this.bloom, info, { Intensity: look.bloom }).Play();
    TweenService.Create(this.rays, info, { Intensity: look.rays }).Play();
    TweenService.Create(this.depth, info, { FarIntensity: look.far }).Play();
  }
}
