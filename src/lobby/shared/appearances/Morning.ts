// Fondo local de la parada. La nube de abajo usa el mismo vapor nativo de la carretera.
import * as LowPoly from 'common/shared/LowPoly';
import { ROAD_WIDTH } from 'lobby/shared/Config';
import { block, IVORY, model, YELLOW } from './Parts';

const SMOKE = 'rbxasset://textures/particles/smoke_main.dds';
const SUN = Color3.fromRGB(255, 249, 230);
const SHADE = Color3.fromRGB(190, 208, 238);
const LEAVES = [Color3.fromRGB(109, 145, 69), Color3.fromRGB(146, 169, 78), Color3.fromRGB(86, 125, 60)];

// Extensión en studs de los bancos de vapor (no está en el anexo).
// Por debajo del arcén se pisan unos a otros. Arriba dejan huecos de cielo.
const BANKS = [
  [-73, 7, -44, 74],
  [-26, 1, -64, 58],
  [20, -8, -58, 54],
  [62, 12, -72, 99],
  [-42, -7, 69, 76],
  [7, 6, 88, 86],
  [64, 0, 58, 64],
  [-98, 1, 8, 65],
  [106, -3, 12, 78],
  [-29, -8, -28, 46],
  [16, -7, -38, 62],
  [36, -9, 45, 56],
  [-12, -8, 39, 56],
];

function vapor(parent: Model, x: number, y: number, z: number, width: number) {
  const anchor = block(parent, 'Vapor', new CFrame(x, y, z), Vector3.one, IVORY);
  anchor.Transparency = 1;
  anchor.CastShadow = false;
  const screen = new Instance('BillboardGui');
  screen.Size = UDim2.fromScale(width, width * 0.64);
  screen.LightInfluence = 0;
  screen.Parent = anchor;
  const high = x > 0 ? 0.38 : 0.62;
  for (const [u, v, w, h] of [
    [0.5, 0.66, 1, 0.65],
    [1 - high, 0.49, 0.68, 0.7],
    [high, 0.42, 0.64, 0.83],
  ]) {
    const puff = new Instance('ImageLabel');
    puff.Image = SMOKE;
    puff.BackgroundTransparency = 1;
    puff.AnchorPoint = new Vector2(0.5, 0.5);
    puff.Position = UDim2.fromScale(u, v);
    puff.Size = UDim2.fromScale(w, h);
    const light = new Instance('UIGradient');
    light.Color = new ColorSequence(SUN, SHADE);
    light.Rotation = 90;
    light.Parent = puff;
    puff.Parent = screen;
  }
}

function grass(parent: Model, x: number, z: number, flower: boolean) {
  for (const side of [-1, 0, 1]) {
    const foot = new Vector3(x + side * 0.11, -0.06, z);
    const tip = foot.add(new Vector3(side * 0.26 + 0.12, 0.57 + 0.19 * math.sin(x + side * 2), side * 0.16));
    const half = new Vector3(0.09, 0, 0.05 * side);
    LowPoly.triangle(foot.sub(half), foot.add(half), tip, {
      Color: LEAVES[side + 1],
      Parent: parent,
      CastShadow: false,
    });
  }
  if (!flower) {
    return;
  }
  const head = new CFrame(x, 0.79, z).mul(CFrame.Angles(-0.4, 0.6 * math.sin(x), 0));
  block(parent, 'Stem', new CFrame(x, 0.36, z), new Vector3(0.04, 0.82, 0.04), LEAVES[2]);
  for (let i = 0; i < 5; i++) {
    const petal = head.mul(CFrame.Angles(0, 0, i * math.pi * 0.4)).mul(new CFrame(0, 0.15, 0));
    block(parent, 'Petal', petal, new Vector3(0.17, 0.27, 0.08), IVORY).Shape = Enum.PartType.Ball;
  }
  block(parent, 'Pollen', head, Vector3.one.mul(0.22), YELLOW).Shape = Enum.PartType.Ball;
}

export function morning(parent: Instance) {
  const vista = model(parent, 'Morning');
  for (const [x, y, z, width] of BANKS) {
    vapor(vista, x, y, z, width);
  }
  for (let i = 0; i < 49; i++) {
    const x = i * 1.89 - 45;
    const z = 0.64 * math.sin(i * 5);
    if (math.abs(x) > 11) {
      grass(vista, x, -1.2 + z, i % 6 === 0);
    }
    grass(vista, x, ROAD_WIDTH + 1.6 + z, i % 7 === 0);
  }
}
