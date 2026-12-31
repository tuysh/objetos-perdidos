import { foot, point } from 'game/shared/road/Route';
import { assemble, block } from './Parts';

// Plano del portal original. Está por detrás del borde, de modo que la
// perspectiva de la propia pared recorta la casa al acercarse a la escalera.
export function picture(name: string, size: number, y: number, z: number, pixels: number, aspect = 1) {
  const card = block(
    undefined,
    name,
    new CFrame(point(foot.X, y, z)),
    new Vector3(size, size / aspect, 0.04),
    new Color3(1, 1, 1),
  );
  card.Transparency = 1;
  card.CastShadow = false;
  const screen = new Instance('SurfaceGui');
  screen.Face = Enum.NormalId.Back;
  screen.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize;
  screen.CanvasSize = new Vector2(pixels, pixels / aspect);
  screen.MaxDistance = 830;
  screen.LightInfluence = 0.06;
  screen.Parent = card;
  return { card, screen };
}

export function porch() {
  return picture('DistantHouse', 96, 2524.354, 471.028, 384);
}

// Vista auxiliar para equipos sin imágenes editables. La cámara mira desde
// el otro extremo del portal y solo ve una copia local de la fachada.
export function nativePorch() {
  const { card, screen } = porch();
  const window = new Instance('ViewportFrame');
  window.Size = UDim2.fromScale(1, 1);
  window.BackgroundTransparency = 1;
  window.LightDirection = new Vector3(-0.688, -0.588, -0.425);
  window.Ambient = Color3.fromRGB(173, 181, 204);
  window.LightColor = Color3.fromRGB(255, 240, 208);
  const view = new Instance('Camera');
  view.FieldOfView = math.deg(2 * math.atan((48 * 0.585) / 349.74));
  view.CFrame = new CFrame(point(foot.X, 2174.814, 451.38));
  view.Parent = window;
  window.CurrentCamera = view;
  // Desplazamiento vertical de la óptica de la toma 34.
  window.Position = UDim2.fromScale(0, 20 / 96);
  screen.ClipsDescendants = true;
  assemble(window, 'House');
  window.Parent = screen;
  return card;
}

// Sobre la hierba solo cae la sombra. Las crestas y hebras se dibujan
// en CloudField tanto con el atlas VDB como con las texturas nativas.
export function movingShade(parent: Model) {
  const { card, screen } = picture('CloudShade', 1024, 2522.73, 211, 1024, 2);
  screen.LightInfluence = 0;
  const wisps: ImageLabel[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const shade = new Instance('ImageLabel');
      shade.AnchorPoint = new Vector2(0.5, 0.5);
      shade.BackgroundTransparency = 1;
      shade.Image = 'rbxasset://textures/particles/smoke_main.dds';
      shade.ImageColor3 = Color3.fromRGB(13, 37, 34);
      shade.ImageTransparency = 0.82;
      shade.Size = UDim2.fromScale(0.26 - i * 0.034, 0.24 - i * 0.024);
      shade.Rotation = -side * 18;
      shade.Parent = screen;
      wisps.push(shade);
    }
  }
  card.Parent = parent;
  return (time: number) => {
    for (let i = 0; i < wisps.size(); i++) {
      const j = i % 4;
      const side = i < 4 ? -1 : 1;
      const x = side * (190 - 39 * j);
      const a = time * (0.065 + 0.013 * j) + 0.004 * x + 0.25 * j;
      wisps[i].Position = UDim2.fromScale(
        0.5 + (x - 39 + 18 * math.sin(a)) / 1024,
        0.5 + (69 - side * 30 + 14 * j - 4.68 * math.sin(1.7 * a)) / 512,
      );
    }
  };
}
