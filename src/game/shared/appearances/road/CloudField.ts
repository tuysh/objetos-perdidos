import { formations, tiles, type Layer } from 'game/shared/road/CloudData';
import { distance, point, road } from 'game/shared/road/Route';
import { block, model } from './Parts';

type Shape = keyof typeof tiles;
type Band = Layer | 'shelf' | 'tower' | 'mist' | 'upper' | 'sedan' | 'crosswind' | 'cirrus';

// Distancia útil en studs, opacidad y recorrido de la brisa (no está en el anexo).
const bands = {
  deep: { range: 490, opacity: 0.94, wind: 8 },
  sea: { range: 350, opacity: 0.93, wind: 6 },
  shadow: { range: 152, opacity: 0.88, wind: 2 },
  shelf: { range: 615, opacity: 0.94, wind: 12 },
  bank: { range: 475, opacity: 0.98, wind: 7 },
  foam: { range: 242, opacity: 0.86, wind: 5 },
  ribbon: { range: 220, opacity: 0.93, wind: 8 },
  drift: { range: 215, opacity: 0.63, wind: 11 },
  tower: { range: 780, opacity: 0.96, wind: 16 },
  mist: { range: 116, opacity: 0.76, wind: 6 },
  upper: { range: 166, opacity: 0.9, wind: 7 },
  crosswind: { range: 585, opacity: 0.88, wind: 18 },
  cirrus: { range: 228, opacity: 0.55, wind: 78 },
  sedan: { range: 222, opacity: 0.95, wind: 4 },
};
const WHITE = new Color3(1, 1, 1);
const SHADE = Color3.fromRGB(197, 215, 241);
const SOFT_EDGE = 0.29;
const SECTOR_STEP = 20;
const WIND_MARGIN = 24;
const RIBBON_BREEZE = 0.14;
const BREEZE = 0.032;
const VANISH = 0.004;
const SMOKE = 'rbxasset://textures/particles/smoke_main.dds';
const NEAR_FADE = 12;
const POLE_FADE = 6;
const UP = CFrame.Angles(-math.pi / 2, 0, 0);
const DOWN = CFrame.Angles(math.pi / 2, 0, 0);

// Centros fuera del eje de la calzada para mantener libre el disco solar.
// Las dos siluetas verticales enlazan el mar de nubes con las torres del horizonte.
const towers = [
  [-348, 267, 30, 183],
  [370, 530, 20, 255],
  [-395, 860, 16, 226],
  [380, 1185, 4, 148],
  [-314, 1440, 11, 183],
  [418, 1860, 14, 226],
  [-372, 2055, 25, 241],
];

// Los dos flancos de la curva se ven de canto desde la toma 07. Al separar
// estas crestas de sus bancos se sigue viendo el azul bajo la parada.
const accents: [Band, Shape, number, number, number, number, number][] = [
  ['bank', 'B2', -66, 374, 6, 83, 41],
  ['bank', 'B6', -113, 533, 4, 161, 74],
  ['bank', 'B3', 102, 467, -5, 92, 62],
  ['bank', 'B4', 66, 325, -9, 72, 34],
  ['foam', 'B5', 46, 303, -13, 45, 21],
  ['ribbon', 'W2', 14, 371, 3.4, 61, 7],
  ['ribbon', 'W1', 22, 350, 4.5, 39, 8.5],
  // Dos distancias en la curva. Dejar una abertura entre la nube y la parada.
  ['drift', 'W3', 24, 272, 2.6, 39, 4.8],
  ['foam', 'B5', -44, 307, -10, 73, 34],
  ['bank', 'A4', -135, 486, 18, 114, 115],
  ['bank', 'B3', 108, 505, -13, 102, 66],
  ['drift', 'W4', 41, 385, 2.7, 68, 6],
  // Tras el guardarraíl roto, sucesión de crestas a la derecha del espejo.
  ['foam', 'B6', 43, 1162, -8, 81, 36],
  ['bank', 'B1', 75, 1190, 2, 96, 51],
  ['bank', 'B5', 64, 1296, -4, 87, 41],
  ['drift', 'W1', -28, 1160, 1.9, 48, 4],
  // La base fría queda al fondo, los copos iluminados a diferentes
  // profundidades y el vapor más fino se desprende hacia el centro.
  ['crosswind', 'B6', -185, 2496, 186, 181, 55],
  ['crosswind', 'B1', -195, 2464, 195, 124, 72],
  ['crosswind', 'B3', -145, 2451, 170, 112, 44],
  ['crosswind', 'B5', -101, 2437, 156, 79, 32],
  ['crosswind', 'W1', -86, 2418, 143, 92, 19],
  ['crosswind', 'W2', -161, 2468, 122, 82, 21],
  ['crosswind', 'B2', 173, 2494, 257, 169, 67],
  ['crosswind', 'B4', 158, 2468, 258, 118, 78],
  ['crosswind', 'B3', 113, 2456, 226, 106, 41],
  ['crosswind', 'B6', 76, 2440, 213, 83, 32],
  ['crosswind', 'W4', 64, 2418, 192, 80, 17],
  ['crosswind', 'W3', 115, 2436, 197, 82, 21],
  ['bank', 'B3', 62, 2375, -8, 78, 45],
  ['bank', 'B2', -73, 2422, -7, 74, 43],
];

interface Cloud {
  band: Band;
  origin: Vector3;
  phase: number;
  part: Part;
  images: ImageLabel[];
  horizontal: boolean;
}

// Incluso sin permiso para usar EditableImage se distinguen la base azul,
// el cuerpo y las crestas. Cada grupo se funde a la vez en los dos modos.
function nativeVapor(screen: SurfaceGui, shape: Shape, tint: Color3) {
  const trail = shape.sub(1, 1) === 'W';
  const images: ImageLabel[] = [];
  const high = shape === 'B1' || shape === 'B4' || shape === 'A2' ? 0.37 : 0.63;
  const lobes = trail
    ? [
        [0.38, 0.55, 0.72, 0.67],
        [0.63, 0.44, 0.75, 0.78],
      ]
    : [
        [0.5, 0.64, 1, 0.72],
        [1 - high, 0.48, 0.72, 0.75],
        [high, 0.4, 0.66, 0.8],
      ];
  for (const [x, y, w, h] of lobes) {
    const puff = new Instance('ImageLabel');
    puff.AnchorPoint = new Vector2(0.5, 0.5);
    puff.Position = UDim2.fromScale(x, y);
    puff.Size = UDim2.fromScale(w, h);
    puff.BackgroundTransparency = 1;
    puff.Image = SMOKE;
    puff.ImageColor3 = tint;
    const light = new Instance('UIGradient');
    light.Rotation = 90;
    light.Color = new ColorSequence(WHITE, trail ? Color3.fromRGB(227, 237, 255) : SHADE);
    light.Parent = puff;
    puff.Parent = screen;
    images.push(puff);
  }
  return images;
}

export function paintVapor(image: ImageLabel, atlas: Content, shape: Shape) {
  const [x, y, width, height] = tiles[shape];
  image.ImageContent = atlas;
  image.ImageRectOffset = new Vector2(x, y);
  image.ImageRectSize = new Vector2(width, height);
}

function paint(part: Part, shape: Shape, tint: Color3, atlas?: Content) {
  const [, , width, height] = tiles[shape];
  const screen = new Instance('SurfaceGui');
  screen.Face = Enum.NormalId.Back;
  screen.LightInfluence = 0;
  screen.AlwaysOnTop = false;
  screen.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize;
  screen.CanvasSize = new Vector2(width, height);
  screen.Parent = part;
  if (!atlas) return nativeVapor(screen, shape, tint);
  const cloud = new Instance('ImageLabel');
  cloud.BackgroundTransparency = 1;
  cloud.Size = UDim2.fromScale(1, 1);
  paintVapor(cloud, atlas, shape);
  cloud.ImageColor3 = tint;
  cloud.Parent = screen;
  return [cloud];
}

// La cara superior se inclina hacia quien mira desde el arcén. El eje de
// giro está en el suelo, así no da media vuelta al pasar justo por encima.
function surface(offset: Vector3, width: number) {
  const axis = Vector3.yAxis.Cross(offset);
  const reach = axis.Magnitude;
  if (reach < 0.01) return UP;
  const angle = math.atan2(reach, offset.Y);
  const tilt = math.min(angle * 0.54, (offset.Y * 1.6) / width);
  return CFrame.fromAxisAngle(axis.Unit, tilt).mul(UP);
}

function smooth(t: number) {
  const u = math.clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

export class CloudField {
  private readonly banks = model(undefined, 'Banks');
  private readonly curtain = model(undefined, 'Curtain');
  private readonly clouds: Cloud[] = [];
  private readonly nearby: Cloud[] = [];
  private last?: Vector3;

  constructor(
    private readonly parent: Model,
    private readonly atlas?: Content,
  ) {
    for (const [layer, shape, x, y, z, width, depth, height] of formations) {
      const horizontal = layer === 'sea' || layer === 'deep' || layer === 'shadow';
      const origin = point(x, y, z);
      this.add(layer, shape, origin, width, horizontal ? depth : height, horizontal);
      // Un segundo pliegue a media distancia del arcén alcanza la rasante.
      if (layer === 'bank') {
        const axis = road(distance(origin)).Position.X;
        const shoulder = axis + (x - axis) * 0.52;
        const crest = math.min(51, height * 0.58);
        const plume = shape === 'B3' || shape === 'B1' ? 'B4' : 'B5';
        this.add('foam', plume, point(shoulder, y + depth * 0.25, -crest / 2), width * 0.68, crest);
      }
      // Los estratos profundos vistos de perfil necesitan un frente visible.
      if (layer === 'deep') {
        const side = math.sin(y * 0.009);
        this.add('shelf', 'B6', point(x - 192 + 56 * side, y - 49, -88), width * 1.24, height * 0.81);
        this.add('shelf', 'B3', point(x + 193 + 52 * side, y + 61, -115), width * 1.12, height * 0.9);
      }
    }
    for (const [i, entry] of pairs(towers)) {
      const [x, y, z, width] = entry;
      this.add('tower', i % 3 === 0 ? 'A2' : 'A4', point(x, y, z), width, width * 1.08);
      this.add('tower', i % 2 === 0 ? 'B1' : 'B3', point(x * 0.83, y - 45, -37), width * 1.66, width * 0.64);
    }
    for (const [band, shape, x, y, z, width, height] of accents) {
      this.add(band, shape, point(x, y, z), width, height);
    }
    // Los filamentos altos pasan por encima de la carretera. Vistos
    // desde abajo muestran el reverso iluminado sin girar sobre el jugador.
    for (const d of [122, 441, 746, 1107, 1438, 1795, 2040]) {
      const center = road(d).Position;
      this.add('cirrus', d % 2 === 0 ? 'W1' : 'W4', center.add(new Vector3(0, 67 + (d % 25), 0)), 146, 64);
    }
    this.add('sedan', 'B3', point(-55, 22, -28), 90, 41);
    for (const side of [-1, 1]) {
      this.add('mist', 'B6', point(-11 + side * 26, 2316, 3), 75, 49);
      this.add('mist', 'W2', point(-11 + side * 12, 2316 + side * 17, 5), 69, 16);
      this.add('upper', 'B1', point(-11 + side * 56, 2468, 311 + side * 14), 167, 64);
      this.add('upper', 'W3', point(-11 + side * 22, 2505, 310 + side * 23), 109, 23);
    }
  }

  private add(band: Band, shape: Shape, origin: Vector3, width: number, height: number, horizontal = false) {
    const size = new Vector3(width, height, 0.04);
    const part = block(undefined, band, new CFrame(origin), size, WHITE);
    part.Transparency = 1;
    part.CastShadow = false;
    let tint = WHITE;
    if (band === 'shadow') tint = SHADE;
    if (band === 'crosswind') tint = WHITE.Lerp(SHADE, smooth((-origin.Z - 2440) / 60) * 0.7);
    if (band === 'deep') tint = WHITE.Lerp(SHADE, 0.46);
    const images = paint(part, shape, tint, this.atlas);
    const phase = this.clouds.size() * 2.4;
    this.clouds.push({ band, origin, phase, part, images, horizontal });
  }

  // Se retiran del mundo las superficies lejanas. Las mismas instancias sirven
  // al volver o reaparecer y ninguna participa en colisiones ni consultas.
  private select(eye: Vector3) {
    if (this.last && eye.sub(this.last).Magnitude < SECTOR_STEP) return;
    this.last = eye;
    this.nearby.clear();
    for (const cloud of this.clouds) {
      const { band, origin, part } = cloud;
      const margin = math.max(WIND_MARGIN, bands[band].wind * 1.1);
      if (eye.sub(origin).Magnitude <= bands[band].range + SECTOR_STEP + margin) {
        this.nearby.push(cloud);
      } else if (part.Parent) part.Parent = undefined;
    }
  }

  update(now: number, eye: Vector3 | undefined, panorama: boolean) {
    const parent = eye ? this.parent : undefined;
    if (this.banks.Parent !== parent) this.banks.Parent = parent;
    const mist = panorama ? undefined : parent;
    if (this.curtain.Parent !== mist) this.curtain.Parent = mist;
    if (!eye) return;
    this.select(eye);
    for (const cloud of this.nearby) {
      const { band, origin, part, phase, horizontal } = cloud;
      const { wind, range, opacity } = bands[band];
      const low = band === 'ribbon' || band === 'drift';
      const overhead = band === 'cirrus';
      const high = band === 'crosswind';
      const depth = (origin.Z + 2496) / 78;
      const a = high
        ? now * (0.065 + 0.052 * depth) + origin.X * 0.004 + depth
        : now * (low ? RIBBON_BREEZE : BREEZE) + phase;
      const drift = wind * math.sin(a);
      const rise = band === 'sedan' ? 0 : wind * (high ? 0.26 : 0.11) * math.sin(1.7 * a);
      // Mantener el centro de las hebras por encima del asfalto.
      const height = low ? math.max(part.Size.Y * 0.31, origin.Y + rise) : origin.Y + rise;
      const center = new Vector3(origin.X + drift, height, origin.Z + wind * 0.3 * math.cos(a));
      const offset = eye.sub(center);
      const distance = offset.Magnitude;
      const edge = smooth((range - distance) / (range * SOFT_EDGE));
      // Se disuelven al pasar por el centro. En los frentes verticales, antes
      // de que el eje de la cámara coincida con la vertical y gire la silueta.
      const reach = overhead
        ? -offset.Y
        : horizontal
          ? offset.Y
          : math.sqrt(offset.X * offset.X + offset.Z * offset.Z);
      // Una hebra ancha a la altura de los ojos debe perderse antes de
      // ocultar el carril. Los bancos del desvío tienen su propio fundido.
      const fade = low ? math.max(NEAR_FADE, part.Size.X * 0.52) : NEAR_FADE;
      // Las hebras respiran a distinta velocidad. El eje libre y la
      // separación del muro se mantienen incluso con el viento al máximo.
      const density = high ? 0.83 + 0.15 * math.sin(2 * a + phase) : 1;
      const alpha = density * opacity * edge * smooth((distance - 3) / fade) * smooth(reach / POLE_FADE);
      if (alpha < VANISH) {
        if (part.Parent) part.Parent = undefined;
        continue;
      }
      // Al girar la cabeza sin caminar, la nube sigue en el mismo punto del mundo.
      const rotation = overhead
        ? DOWN
        : horizontal
          ? surface(offset, part.Size.X)
          : CFrame.lookAt(eye, center).Rotation;
      const roll = high ? 0.08 * math.sin(a + phase) + math.sign(origin.X) * 0.11 : 0;
      part.CFrame = high ? rotation.mul(CFrame.Angles(0, 0, roll)).add(center) : rotation.add(center);
      for (const image of cloud.images) {
        if (math.abs(1 - image.ImageTransparency - alpha) > VANISH) image.ImageTransparency = 1 - alpha;
      }
      if (!part.Parent) part.Parent = band === 'mist' ? this.curtain : this.banks;
    }
  }
}
