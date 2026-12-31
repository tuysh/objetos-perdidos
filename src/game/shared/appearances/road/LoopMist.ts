import { ROAD } from 'game/shared/Config';
import { point, road } from 'game/shared/road/Route';
import { paintVapor } from './CloudField';
import { block, model } from './Parts';

// Ajustes de fotografía en studs y segundos (no están en el anexo).
const APPROACH = 44;
const RANGE = 310;
const light = Color3.fromRGB(255, 249, 241);
const shade = Color3.fromRGB(196, 213, 238);

function ease(value: number) {
  const t = math.clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

function smoke(parent: BillboardGui | SurfaceGui, color: Color3) {
  const image = new Instance('ImageLabel');
  image.Image = 'rbxasset://textures/particles/smoke_main.dds';
  image.ImageColor3 = color;
  image.ImageTransparency = 1;
  image.BackgroundTransparency = 1;
  image.Size = UDim2.fromScale(1, 1);
  image.Parent = parent;
  return image;
}

function ground(parent: Model) {
  const pin = block(parent, 'GroundMist', CFrame.identity, new Vector3(31, 0.02, 44), light);
  pin.Transparency = 1;
  pin.CastShadow = false;
  const surface = new Instance('SurfaceGui');
  surface.Face = Enum.NormalId.Top;
  surface.LightInfluence = 0.01;
  surface.MaxDistance = RANGE + 50;
  surface.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize;
  surface.CanvasSize = new Vector2(256, 256);
  surface.Parent = pin;
  return { pin, image: smoke(surface, Color3.fromRGB(210, 222, 248)) };
}

// Dos ritmos independientes. La base se arrastra sobre las líneas de pintura
// mientras las crestas se deshacen más despacio detrás del guardarraíl.
function wisp(parent: Model, i: number) {
  const low = i < 8;
  const pin = block(parent, low ? 'Drift' : 'Crown', CFrame.identity, Vector3.one, light);
  pin.Transparency = 1;
  pin.CastShadow = false;
  const card = new Instance('BillboardGui');
  const width = low ? 22 + 3 * (i % 4) : 32 + 4 * (i % 5);
  card.Size = UDim2.fromScale(width, width * (low ? 0.32 : 0.79));
  card.MaxDistance = RANGE + 50;
  card.LightInfluence = 0.04;
  const image = smoke(card, light.Lerp(shade, low ? 0.43 : 0.09 * (i % 4)));
  // El vapor se disuelve antes de que la imagen vertical corte el asfalto.
  const gradient = new Instance('UIGradient');
  gradient.Rotation = 90;
  gradient.Transparency = new NumberSequence([
    new NumberSequenceKeypoint(0, 0),
    new NumberSequenceKeypoint(0.39, 0),
    new NumberSequenceKeypoint(0.56, 0.25),
    new NumberSequenceKeypoint(0.72, 1),
    new NumberSequenceKeypoint(1, 1),
  ]);
  gradient.Parent = image;
  card.Parent = pin;
  return { pin, image, low, minHeight: card.Size.Y.Scale * 0.25, phase: i * 2.39996 };
}

export class LoopMist {
  private readonly floor: ReturnType<typeof ground>[] = [];
  private readonly layers: ReturnType<typeof wisp>[] = [];
  private readonly entry = -road(ROAD.exitDistance).Z;
  private visible = false;

  constructor(parent: Model) {
    const bank = model(parent, 'LoopMist');
    for (let i = 0; i < 3; i++) this.floor.push(ground(bank));
    for (let i = 0; i < 20; i++) this.layers.push(wisp(bank, i));
  }

  // Las hebras y crestas de la recta comparten la imagen del resto del cielo.
  // Se conserva el humo difuso en el suelo y como reserva sin imágenes editables.
  useAtlas(atlas: Content) {
    const trails = ['W1', 'W2', 'W3', 'W4'] as const;
    const crests = ['B1', 'B3', 'B2', 'B4'] as const;
    for (let i = 0; i < this.layers.size(); i++) {
      const { image, low } = this.layers[i];
      const shapes = low ? trails : crests;
      paintVapor(image, atlas, shapes[i % shapes.size()]);
    }
  }

  update(now: number, d: number, pos: Vector3, returning: boolean, routeOpen: boolean) {
    const remaining = ROAD.exitDistance - d;
    const range = ease((RANGE - math.abs(remaining)) / 65);
    if (range === 0 && !this.visible) return 0;
    this.visible = range > 0;
    // El frente avanza y retrocede unos studs. El núcleo sigue cubriendo
    // el punto de regreso incluso durante una pausa del viento.
    const gust = math.sin(now * 0.39) + 0.45 * math.sin(now * 0.91);
    // Despejar también por detrás si la posición replicada salta al
    // estacionamiento antes de que el servidor confirme el punto de control.
    const approach = ease(1 - remaining / APPROACH) * ease((remaining + 15) / 12);
    const lane = routeOpen ? ease((pos.X - ROAD.exitX + 0.3) / (1.2 + 6 * (1 - approach))) : 1;
    const depth = returning ? lane * approach : 0;
    for (let i = 0; i < this.floor.size(); i++) {
      const { pin, image } = this.floor[i];
      const x = ROAD.exitX + 11 + 4 * math.cos(now * 0.46 + 2 * i);
      const z = this.entry - 8 + 11 * i - 3 * gust;
      pin.CFrame = new CFrame(point(x, z, 0.11 + 0.02 * i));
      image.ImageTransparency = 1 - range * (0.52 + 0.19 * depth);
    }
    for (let i = 0; i < this.layers.size(); i++) {
      const { pin, image, low, phase, minHeight } = this.layers[i];
      const wave = now * (low ? 0.54 : 0.31) + phase;
      const wind = math.sin(wave);
      const x = low ? 13 + 8 * wind : 7 + (i % 4) * 5.4 + 3.8 * wind;
      const z = low
        ? 6 - 3 * (i % 4) - 5 * gust - 12 * depth
        : 8 + (i % 3) * 10 + 3 * math.cos(wave) - 4 * gust;
      const height = low ? 2.1 + 1.1 * math.cos(wave * 1.3) : 6 + (i % 3) * 4 + 2.8 * math.sin(wave * 0.83);
      const center = point(ROAD.exitX + x, this.entry + z, math.max(minHeight, height));
      pin.CFrame = new CFrame(center);
      // Desvanecer cada jirón antes de que su plano cruce los ojos.
      const near = ease((pos.sub(center).Magnitude - 4) / 11);
      const opacity = low ? 0.3 + 0.14 * math.cos(wave) + 0.22 * depth : 0.68 + 0.12 * wind;
      image.ImageTransparency = 1 - range * near * opacity;
    }
    return depth;
  }
}
