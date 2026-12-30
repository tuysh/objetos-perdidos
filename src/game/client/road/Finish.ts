import { AssetService } from '@rbxts/services';
import { type finishes } from './baked/finishes/Catalog';
import { readImage } from './Resources';
import { type Drawing, sculpt } from './Sculpt';

type Sample = (typeof finishes)[number]['finish'];
// Radio de las copias de primer plano en studs (no está en el anexo).
const ENTER = 36;
const LEAVE = 46;
// Canal verde de la madera de referencia en LadderData y mínimo de sombra (no está en el anexo).
const ASH_GREEN = 184 / 255;
const MIN_LIGHT = 0.45;

function uniform(value: number, images: EditableImage[]) {
  const pixel = AssetService.CreateEditableImage({ Size: Vector2.one });
  assert(pixel);
  images.push(pixel);
  const data = buffer.create(4);
  buffer.fill(data, 0, value, 3);
  buffer.writeu8(data, 3, 255);
  pixel.WritePixelsBuffer(Vector2.zero, Vector2.one, data);
  return Content.fromObject(pixel);
}

// Un GLB horneado por forma. El prototipo sin padre comparte malla e imágenes
// con sus copias. La pieza de apoyo conserva su colisión y su transformación.
export class Finish {
  private readonly images: EditableImage[] = [];
  private readonly sources = new Set<BasePart>();
  private readonly copies = new Map<BasePart, { skin: MeshPart; alpha: number }>();
  private template?: MeshPart;

  build(sample: Sample, current: () => boolean, drawings: Drawing[]) {
    const color = readImage(512, sample.color, this.images);
    sculpt(sample.geometry, Enum.Material.SmoothPlastic, Vector3.zero, drawings, current, color, 'atlas');
    assert(current());
    const template = drawings[0].part!;
    template.Name = 'Lunarc_' + sample.name;
    this.template = template;
    const extra: EditableImage[] = [];
    const [ok] = pcall(() => {
      const surface = AssetService.CreateSurfaceAppearanceAsync({
        ColorMap: color,
        NormalMap: readImage(256, sample.normal, extra),
        RoughnessMap: typeIs(sample.roughness, 'number')
          ? uniform(sample.roughness, extra)
          : readImage(256, sample.roughness, extra),
        MetalnessMap: uniform(sample.metalness, extra),
      });
      assert(surface);
      surface.Parent = template;
    });
    // Si faltan recursos para PBR se conserva el mapa de color en la misma UV.
    for (const image of extra) {
      if (ok) this.images.push(image);
      else image.Destroy();
    }
  }

  track(part: BasePart) {
    this.sources.add(part);
  }

  update(parent: Instance, pos: Vector3) {
    for (const original of this.sources) {
      const copy = this.copies.get(original);
      const exists = original.Parent === parent;
      if (!exists) this.sources.delete(original);
      const near = exists && pos.sub(original.CFrame.Position).Magnitude < (copy ? LEAVE : ENTER);
      if (copy) {
        if (!near) {
          original.LocalTransparencyModifier = copy.alpha;
          copy.skin.Destroy();
          this.copies.delete(original);
        }
      } else if (near) {
        const skin = this.template!.Clone();
        skin.Size = original.Size;
        skin.CFrame = original.CFrame;
        // Mantener la sombra de la nube que ya modula cada pieza de fresno.
        if (original.Material === Enum.Material.Wood && parent.Name === 'Ladder') {
          const light = math.clamp(original.Color.G / ASH_GREEN, MIN_LIGHT, 1);
          const painted = skin.FindFirstChildOfClass('SurfaceAppearance') ?? skin;
          painted.Color = new Color3(light, light, light);
        }
        skin.Parent = parent;
        this.copies.set(original, { skin, alpha: original.LocalTransparencyModifier });
        original.LocalTransparencyModifier = 1;
      }
    }
  }

  release() {
    for (const [part, copy] of this.copies) {
      part.LocalTransparencyModifier = copy.alpha;
      copy.skin.Destroy();
    }
    this.copies.clear();
    this.sources.clear();
  }

  releaseImages() {
    for (const image of this.images) image.Destroy();
    this.images.clear();
  }
}
