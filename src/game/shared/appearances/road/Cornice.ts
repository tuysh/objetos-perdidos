import { foot, point } from 'game/shared/road/Route';
import { assemble, block, model } from './Parts';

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

// Los mismos dos bancos que quedan a los lados de la escalera en la toma 34.
const vapor = [
  [-248, 2478, 214, 174, 84],
  [-210, 2486, 217, 207, 56],
  [-154, 2477, 187, 132, 40],
  [-128, 2486, 180, 144, 37],
  [-87, 2476, 169, 108, 20],
  [-217, 2493, 145, 139, 37],
  [203, 2488, 278, 174, 92],
  [145, 2488, 271, 130, 58],
  [162, 2480, 273, 179, 36],
  [86, 2482, 216, 112, 39],
  [84, 2488, 218, 73, 23],
  [125, 2500, 231, 96, 28],
];

export function nativeClouds() {
  const group = model(undefined, 'WallClouds');
  const rng = new Random(34);
  for (const [x, y, z, width, height] of vapor) {
    const puff = block(group, 'Wisp', new CFrame(point(x, y, z)), Vector3.one, new Color3(1, 1, 1));
    puff.Transparency = 1;
    puff.CastShadow = false;
    const gui = new Instance('BillboardGui');
    gui.Size = UDim2.fromScale(width * 1.32, height * 1.68);
    gui.LightInfluence = 0.08;
    gui.MaxDistance = 600;
    for (let i = 0; i < 4; i++) {
      const mist = new Instance('ImageLabel');
      mist.Image = 'rbxasset://textures/particles/smoke_main.dds';
      mist.BackgroundTransparency = 1;
      mist.ImageTransparency = 0.19;
      mist.ImageColor3 = i === 0 ? Color3.fromRGB(168, 193, 228) : new Color3(1, 1, 1);
      mist.Position = UDim2.fromScale(
        rng.NextNumber(-0.06, 0.44),
        i === 0 ? 0.17 : rng.NextNumber(-0.2, 0.08),
      );
      mist.Size = UDim2.fromScale(0.71, 0.9);
      mist.Rotation = rng.NextNumber(-12, 12);
      mist.Parent = gui;
    }
    gui.Parent = puff;
  }
  return group;
}
