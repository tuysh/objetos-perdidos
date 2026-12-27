import { Lighting, Workspace } from '@rbxts/services';
import { nativeClouds, nativePorch, picture, porch } from 'game/shared/appearances/road/Cornice';
import { model } from 'game/shared/appearances/road/Parts';
import { horizon } from './baked/Horizon';
import { readImage } from './Resources';

// El miraje se prepara dentro de la niebla, sin incluir el cielo de fondo
// en la misma reserva de memoria. Cada vista tiene una alternativa independiente.
export class Mirage {
  private ridge?: Model;
  private veil?: ImageLabel;
  private edges?: ImageLabel;
  private sunrise?: ImageLabel;
  private readonly images: EditableImage[] = [];
  private readonly banks: ImageLabel[] = [];

  // Los lados de la vista horizontal quedan fuera del original vertical.
  // Fundir las caras del cielo detrás del vapor sin crear imágenes nuevas.
  private horizon(parent: Model, sky: Sky) {
    const { card, screen } = picture('CloudBanks', 2048, 2485, 270, 1280, 1.6);
    for (const side of [0, 1]) {
      const bank = new Instance('ImageLabel');
      bank.BackgroundTransparency = 1;
      bank.Size = UDim2.fromScale(0.5, 1);
      bank.Position = UDim2.fromScale(0.5 * side, 0);
      bank.ImageContent = side === 0 ? sky.SkyboxLeftContent : sky.SkyboxRightContent;
      const gradient = new Instance('UIGradient');
      gradient.Rotation = side === 0 ? 180 : 0;
      gradient.Transparency = new NumberSequence([
        new NumberSequenceKeypoint(0, 1),
        new NumberSequenceKeypoint(0.235, 1),
        new NumberSequenceKeypoint(0.313, 0.844),
        new NumberSequenceKeypoint(0.47, 0.156),
        new NumberSequenceKeypoint(0.548, 0),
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
      if (kind === 'Dawn' || kind === 'Edges') return;
      const fallback = kind === 'Porch' ? nativePorch() : nativeClouds();
      fallback.Parent = parent;
      return;
    }
    card.Parent = parent;
    if (kind === 'Veil') this.veil = label;
    if (kind === 'Edges') this.edges = label;
    if (kind === 'Dawn') this.sunrise = label;
  }

  update(near: boolean, visible: boolean, pos: Vector3) {
    if (!near) {
      if (!this.ridge) return;
      this.ridge.Destroy();
      this.ridge = undefined;
      this.veil = undefined;
      this.edges = undefined;
      this.sunrise = undefined;
      for (const image of this.images) image.Destroy();
      this.images.clear();
      this.banks.clear();
      return;
    }
    if (!this.ridge) {
      const group = model(undefined, 'Cornice');
      this.ridge = group;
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
          sea.Parent = screen;
          card.Parent = group;
        }
      });
    }
    const parent = visible ? Workspace : undefined;
    if (this.ridge.Parent !== parent) this.ridge.Parent = parent;
    // El jugador cruza el plano que contiene el banco de nubes antes de
    // llegar al primer peldaño. Desvanecerlo evita ver el dorso de la lámina.
    if (this.sunrise) this.sunrise.ImageTransparency = math.clamp((108 - (pos.Z + 2524)) / 76, 0, 1);
    const fade = math.clamp((58 - (pos.Z + 2484)) / 48, 0, 1);
    if (this.veil) this.veil.ImageTransparency = fade;
    if (this.edges) this.edges.ImageTransparency = fade;
    for (const bank of this.banks) bank.ImageTransparency = fade;
  }
}
