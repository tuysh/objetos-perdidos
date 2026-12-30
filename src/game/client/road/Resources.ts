import { AssetService, Lighting } from '@rbxts/services';
import { daylight } from './baked/Daylight';

// Las páginas se guardan separadas para respetar el límite de cada ModuleScript.
// Un único bloque Zstd por malla o imagen evita mantener el atlas entero descomprimido.
export function unpackPage(pages: string[]) {
  const codec = game.GetService('EncodingService');
  const binary = codec.Base64Decode(buffer.fromstring(pages.join('')));
  return codec.DecompressBuffer(binary, Enum.CompressionAlgorithm.Zstd);
}

export function readImage(side: number, data: string[], images: EditableImage[], height = side) {
  const size = new Vector2(side, height);
  const image = AssetService.CreateEditableImage({ Size: size });
  assert(image);
  images.push(image);
  const rgba = unpackPage(data);
  assert(buffer.len(rgba) === side * height * 4);
  image.WritePixelsBuffer(Vector2.zero, size, rgba);
  return Content.fromObject(image);
}

const side = 640;
export function installDaylight() {
  const images: EditableImage[] = [];
  const sky = new Instance('Sky');
  sky.Name = 'La mañana suspendida';
  sky.CelestialBodiesShown = false;
  sky.StarCount = 0;
  const read = (data: string[]) => {
    const content = readImage(side, data, images);
    task.wait();
    return content;
  };
  // Preparar las seis caras antes del cambio. El sol ya está en la exposición de Cycles.
  const [ok] = pcall(() => {
    sky.SkyboxFrontContent = read(daylight.Front);
    sky.SkyboxRightContent = read(daylight.Right);
    sky.SkyboxBackContent = read(daylight.Back);
    sky.SkyboxLeftContent = read(daylight.Left);
    sky.SkyboxUpContent = read(daylight.Up);
    sky.SkyboxDownContent = read(daylight.Down);
    const previous = Lighting.FindFirstChildOfClass('Sky');
    sky.Parent = Lighting;
    previous?.Destroy();
  });
  if (!ok) {
    sky.Destroy();
    for (const image of images) image.Destroy();
  }
  return ok;
}

// Una sola imagen por material, aunque estén cargados a la vez dos sectores
// de carretera o ambos vanos del puente. Se libera al salir del último sector.
export class Tile {
  private readonly images: EditableImage[] = [];
  private content?: Content;
  private users = 0;

  constructor(
    private readonly side: number,
    private readonly pages: string[],
    private readonly height = side,
  ) {}

  acquire() {
    if (!this.content) {
      const [ok, texture] = pcall(() => readImage(this.side, this.pages, this.images, this.height));
      if (!ok) {
        this.clear();
        return;
      }
      this.content = texture;
    }
    this.users++;
    return this.content;
  }

  release() {
    if (--this.users === 0) this.clear();
  }

  private clear() {
    for (const image of this.images) image.Destroy();
    this.images.clear();
    this.content = undefined;
  }
}
