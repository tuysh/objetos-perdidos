import { Lighting, Workspace } from '@rbxts/services';
import { movingShade, nativePorch, picture, porch } from 'game/shared/appearances/road/Cornice';
import { model } from 'game/shared/appearances/road/Parts';
import { framing } from 'game/shared/road/Framing';
import { horizon } from './baked/Horizon';
import { readImage } from './Resources';

// En la toma 34 Studio recorta los SurfaceGui lejanos incluso con MaxDistance
// suficiente. Acercar cada plano a la óptica reduciendo también su tamaño
// conserva el encuadre. Al caminar se recuperan la profundidad y el paralaje.
// Factores de proyección (no está en el anexo).
const PROJECTION: Partial<Record<string, { distance: number; width: number; height: number }>> = {
  DistantHouse: { distance: 0.58, width: 1, height: 1 },
  FirstLight: { distance: 0.58, width: 1, height: 1 },
  CloudBanks: { distance: 0.45, width: 1.15, height: 1.25 },
  CloudSea: { distance: 0.45, width: 1.65, height: 1.6 },
};

// El miraje se prepara dentro de la niebla, sin incluir el cielo de fondo
// en la misma reserva de memoria. Cada vista tiene una alternativa independiente.
export class Mirage {
  private ridge?: Model;
  private shade?: (time: number) => void;
  private veil?: ImageLabel;
  private edges?: ImageLabel;
  private sunrise?: ImageLabel;
  private readonly images: EditableImage[] = [];
  private readonly banks: ImageLabel[] = [];
  private readonly originals = new Map<BasePart, { frame: CFrame; size: Vector3 }>();

  private framePanorama(group: Model, panorama: boolean) {
    if (!panorama) {
      for (const [card, original] of this.originals) {
        card.CFrame = original.frame;
        card.Size = original.size;
      }
      this.originals.clear();
      return;
    }
    for (const card of group.GetChildren()) {
      const scale = PROJECTION[card.Name];
      if (!scale || !card.IsA('BasePart') || this.originals.has(card)) continue;
      const size = card.Size;
      this.originals.set(card, { frame: card.CFrame, size });
      const { distance, width, height } = scale;
      card.CFrame = card.CFrame.add(framing.wall.origin.sub(card.CFrame.Position).mul(1 - distance));
      card.Size = new Vector3(size.X * distance * width, size.Y * distance * height, size.Z);
    }
  }

  // Los lados de la vista horizontal quedan fuera del original vertical.
  // Fundir las caras del cielo detrás del vapor sin crear imágenes nuevas.
  private horizon(parent: Model, sky: Sky) {
    const { card, screen } = picture('CloudBanks', 2048, 2485, 270, 1280, 1.6);
    for (const side of [0, 1]) {
      const bank = new Instance('ImageLabel');
      bank.BackgroundTransparency = 1;
      bank.Size = UDim2.fromScale(0.5, 1);
      bank.Position = UDim2.fromScale(0.5 * side, 0);
      // Caras oeste y este tras el giro del cubo en installDaylight.
      bank.ImageContent = side === 0 ? sky.SkyboxBackContent : sky.SkyboxFrontContent;
      const gradient = new Instance('UIGradient');
      gradient.Rotation = side === 0 ? 180 : 0;
      gradient.Transparency = new NumberSequence([
        new NumberSequenceKeypoint(0, 1),
        new NumberSequenceKeypoint(0.18, 1),
        new NumberSequenceKeypoint(0.265, 0.85),
        new NumberSequenceKeypoint(0.42, 0),
        new NumberSequenceKeypoint(1, 0),
      ]);
      gradient.Parent = bank;
      bank.Parent = screen;
      this.banks.push(bank);
    }
    card.Parent = parent;
  }

  private project(parent: Model, kind: keyof typeof horizon) {
    const { card, screen } =
      kind === 'Porch'
        ? porch()
        : kind === 'Dawn'
          ? picture('FirstLight', 1440, 2524.59, 630.028, 1024, 4)
          : kind === 'Edges'
            ? picture('OuterClouds', 2048, 2484.24, 70, 1024, 8 / 3)
            : picture('Crosswind', 768, 2484, 70, 768);
    const [ok, label] = pcall(() => {
      const layer = new Instance('ImageLabel');
      layer.Size = UDim2.fromScale(1, 1);
      layer.BackgroundTransparency = 1;
      layer.Parent = screen;
      layer.ImageContent = readImage(screen.CanvasSize.X, horizon[kind], this.images, screen.CanvasSize.Y);
      return layer;
    });
    if (!ok) {
      card.Destroy();
      if (kind === 'Porch') nativePorch().Parent = parent;
      return;
    }
    card.Parent = parent;
    if (kind === 'Veil' || kind === 'Edges') {
      // Conservar el mar al pie de la carretera. Por encima de 115 studs
      // el horneado ya contenía los dos bancos, ahora móviles en el mundo.
      const cut = new Instance('UIGradient');
      cut.Rotation = 90;
      cut.Transparency = new NumberSequence([
        new NumberSequenceKeypoint(0, 1),
        new NumberSequenceKeypoint(0.445, 1),
        new NumberSequenceKeypoint(0.51, 0),
        new NumberSequenceKeypoint(1, 0),
      ]);
      cut.Parent = label;
    }
    if (kind === 'Veil') this.veil = label;
    if (kind === 'Edges') this.edges = label;
    if (kind === 'Dawn') this.sunrise = label;
  }

  update(near: boolean, visible: boolean, pos: Vector3, panorama = false) {
    if (!near) {
      if (!this.ridge) return;
      this.ridge.Destroy();
      this.ridge = undefined;
      this.shade = undefined;
      this.veil = undefined;
      this.edges = undefined;
      this.sunrise = undefined;
      for (const image of this.images) image.Destroy();
      this.images.clear();
      this.banks.clear();
      this.originals.clear();
      return;
    }
    if (!this.ridge) {
      const group = model(undefined, 'Cornice');
      this.ridge = group;
      this.shade = movingShade(group);
      task.defer(() => {
        for (const kind of ['Porch', 'Veil', 'Dawn', 'Edges'] as const) {
          if (group !== this.ridge) return;
          this.project(group, kind);
          task.wait();
        }
        if (group !== this.ridge) return;
        // Cerrar el mar de nubes bajo la carretera con la cara inferior
        // del mismo cielo. No hace falta reservar una segunda imagen.
        const sky = Lighting.FindFirstChildOfClass('Sky');
        if (sky?.Name === 'La mañana suspendida') {
          this.horizon(group, sky);
          // El borde bajo de Crosswind está en 70 - 768/2. Mantener
          // la superficie detrás evita una franja blanca sobre los cúmulos.
          const { card, screen } = picture('CloudSea', 1500, 2340, -315, 640);
          card.CFrame = card.CFrame.mul(CFrame.Angles(-math.pi / 2, 0, 0));
          const sea = new Instance('ImageLabel');
          sea.BackgroundTransparency = 1;
          sea.Size = UDim2.fromScale(1, 1);
          sea.ImageContent = sky.SkyboxDownContent;
          const edge = new Instance('UIGradient');
          edge.Rotation = 90;
          edge.Transparency = new NumberSequence([
            new NumberSequenceKeypoint(0, 1),
            new NumberSequenceKeypoint(0.32, 1),
            new NumberSequenceKeypoint(0.6, 0),
            new NumberSequenceKeypoint(1, 0),
          ]);
          edge.Parent = sea;
          sea.Parent = screen;
          card.Parent = group;
        }
      });
    }
    const parent = visible ? Workspace : undefined;
    if (this.ridge.Parent !== parent) this.ridge.Parent = parent;
    this.framePanorama(this.ridge, panorama);
    if (visible) this.shade?.(os.clock());
    // El jugador cruza el plano que contiene el banco de nubes antes de
    // llegar al primer peldaño. Desvanecerlo evita ver el dorso de la lámina.
    if (this.sunrise) this.sunrise.ImageTransparency = math.clamp((108 - (pos.Z + 2524)) / 76, 0, 1);
    const fade = math.clamp((58 - (pos.Z + 2484)) / 48, 0, 1);
    if (this.veil) this.veil.ImageTransparency = fade;
    if (this.edges) this.edges.ImageTransparency = fade;
    for (const bank of this.banks) bank.ImageTransparency = fade;
  }
}
