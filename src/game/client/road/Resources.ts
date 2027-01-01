import { AssetService, Lighting } from '@rbxts/services';
import { daylight } from './baked/Daylight';

// La firma generada aún devuelve unknown. Roblox entrega (resultado, contenido).
interface ContentService {
  CreateDataModelContentAsync(content: Content): LuaTuple<[Enum.CreateContentResult, Content]>;
}

// Solo para superficies terminadas. Si el dispositivo rechaza la conversión,
// el dueño conserva el recurso editable hasta que salga de la zona.
export function freezeContent(source: Content) {
  const service = AssetService as unknown as ContentService;
  const [ok, result, content] = pcall(() => service.CreateDataModelContentAsync(source));
  if (ok && result === Enum.CreateContentResult.Success) return content;
  return undefined;
}

// Los índices generados solo nombran módulos de datos de su propia carpeta.
// Abrir cada página cuando su tramo necesita la textura o la geometría.
export interface Page {
  source: LuaSourceContainer;
  name: string;
}

function loadPage({ source, name }: Page) {
  const module = source.Parent?.FindFirstChild(name);
  assert(module?.IsA('ModuleScript'), name);
  const data = (require(module) as Record<string, unknown>)[name];
  assert(typeIs(data, 'string'), name);
  return data;
}

// Las páginas se guardan separadas para respetar el límite de cada ModuleScript.
// Un único bloque Zstd por malla o imagen evita mantener el atlas entero descomprimido.
export function unpackPage(pages: Page[]) {
  const codec = game.GetService('EncodingService');
  const binary = codec.Base64Decode(buffer.fromstring(pages.map(loadPage).join('')));
  return codec.DecompressBuffer(binary, Enum.CompressionAlgorithm.Zstd);
}

export function readImage(side: number, data: Page[], images: EditableImage[], height = side) {
  const size = new Vector2(side, height);
  const image = AssetService.CreateEditableImage({ Size: size });
  assert(image);
  images.push(image);
  const rgba = unpackPage(data);
  assert(buffer.len(rgba) === side * height * 4);
  image.WritePixelsBuffer(Vector2.zero, size, rgba);
  return Content.fromObject(image);
}

// El cielo y las texturas del suelo duran muchos fotogramas. Liberar cada
// imagen antes de abrir la siguiente deja sitio para el espejo y la cornisa.
function staticImage(side: number, data: Page[], images: EditableImage[], height = side) {
  const source = readImage(side, data, images, height);
  const fixed = freezeContent(source);
  if (!fixed) return source;
  images.pop()!.Destroy();
  return fixed;
}

const side = 640;
export function installDaylight() {
  const images: EditableImage[] = [];
  const sky = new Instance('Sky');
  sky.Name = 'La mañana suspendida';
  sky.CelestialBodiesShown = false;
  sky.StarCount = 0;
  const read = (data: Page[]) => {
    const content = staticImage(side, data, images);
    task.wait();
    return content;
  };
  // Preparar las seis caras antes del cambio. El sol ya está en la exposición de Cycles.
  const [ok] = pcall(() => {
    // Roblox mira el cubo desde dentro. Un cuarto de vuelta alinea ambos
    // polos de Cycles sin rotar sus píxeles ni duplicar los búferes.
    sky.SkyboxOrientation = new Vector3(0, -90, 0);
    sky.SkyboxRightContent = read(daylight.Front);
    sky.SkyboxFrontContent = read(daylight.Right);
    sky.SkyboxLeftContent = read(daylight.Back);
    sky.SkyboxBackContent = read(daylight.Left);
    sky.SkyboxUpContent = read(daylight.Up);
    sky.SkyboxDownContent = read(daylight.Down);
    const previous = Lighting.FindFirstChildOfClass('Sky');
    sky.Parent = Lighting;
    previous?.Destroy();
  });
  const release = () => {
    sky.Destroy();
    for (const image of images) image.Destroy();
    images.clear();
  };
  if (ok) return release;
  release();
  return undefined;
}

// Una sola imagen por material, aunque estén cargados a la vez dos sectores
// de carretera o ambos vanos del puente. Se libera al salir del último sector.
export class Tile {
  private readonly images: EditableImage[] = [];
  private content?: Content;
  private users = 0;

  constructor(
    private readonly side: number,
    private readonly pages: Page[],
    private readonly height = side,
  ) {}

  acquire() {
    if (!this.content) {
      const [ok, texture] = pcall(() => staticImage(this.side, this.pages, this.images, this.height));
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
