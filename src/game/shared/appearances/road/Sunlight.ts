import { Workspace } from '@rbxts/services';
import { point, road, roomOffset, type Stage } from 'game/shared/road/Route';
import { block, lamp, model } from './Parts';

// Fotografía de las vistas 01, 05 y 34. Distancias en studs, opacidad y
// color de luz ambiente a confirmar en móvil (no está en el anexo).
const soft = 'rbxasset://textures/particles/smoke_main.dds';
const cream = Color3.fromRGB(255, 234, 175);
const shade = Color3.fromRGB(25, 24, 64);
const honey = Color3.fromRGB(255, 224, 101);

function wash(screen: SurfaceGui | BillboardGui, color: Color3, alpha: number) {
  screen.LightInfluence = 0;
  const image = new Instance('ImageLabel');
  image.BackgroundTransparency = 1;
  image.Size = UDim2.fromScale(1, 1);
  image.Image = soft;
  image.ImageColor3 = color;
  image.ImageTransparency = alpha;
  image.Parent = screen;
}

// Las manchas descansan sobre una superficie real. Se ocultan al pasar
// un objeto por delante, también con las sombras del motor desactivadas.
function pool(group: Model, cf: CFrame, width: number, length: number, color: Color3, alpha: number) {
  const pad = block(group, 'Pool', cf, new Vector3(width, 0.01, length), color);
  pad.Transparency = 1;
  pad.CastShadow = false;
  pad.CanTouch = false;
  const screen = new Instance('SurfaceGui');
  screen.Face = Enum.NormalId.Top;
  screen.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize;
  screen.CanvasSize = new Vector2(256, 256);
  screen.MaxDistance = 235;
  wash(screen, color, alpha);
  screen.Parent = pad;
}

function halo(group: Model, center: Vector3, width: number, height: number, color: Color3, alpha: number) {
  const source = block(group, 'Glow', new CFrame(center), Vector3.one, color);
  source.Transparency = 1;
  source.CastShadow = false;
  source.CanTouch = false;
  const card = new Instance('BillboardGui');
  card.Size = UDim2.fromScale(width, height);
  card.MaxDistance = 240;
  wash(card, color, alpha);
  card.Parent = source;
  return source;
}

function windowLight(group: Model, offset: Vector3) {
  const window = halo(group, point(-568.32, 182.8, 97.1).add(offset), 18, 13, cream, 0.53);
  halo(group, point(-568.3, 180.7, 99).add(offset), 8.8, 6.4, Color3.fromRGB(255, 250, 221), 0.34);
  lamp(window, Color3.fromRGB(255, 223, 157), 17, 1.14);
  const carpet = new CFrame(point(-576.3, 182.3, 90.152).add(offset));
  pool(group, carpet.mul(CFrame.Angles(0, -0.26, 0)), 10.7, 11, Color3.fromRGB(255, 185, 98), 0.51);
  for (const i of [-1, 0, 1]) {
    const stripe = carpet.mul(new CFrame(i * 0.56, 0.014, i * 2.32)).mul(CFrame.Angles(0, -0.24, 0));
    pool(group, stripe, 11, 2.6, cream, 0.41);
    const start = new Instance('Attachment');
    start.Position = new Vector3(0.57, 0.18, -0.2 + i * 2.7);
    start.Parent = window;
    const tip = new Instance('Attachment');
    tip.Position = new Vector3(-11.68 + i * 0.54, -7.8, 0.8 + i * 2.7);
    tip.Parent = window;
    const shaft = new Instance('Beam');
    shaft.Attachment0 = start;
    shaft.Attachment1 = tip;
    shaft.FaceCamera = true;
    shaft.Width0 = 3.4;
    shaft.Width1 = 4.2;
    shaft.Color = new ColorSequence(cream);
    shaft.Texture = soft;
    shaft.TextureSpeed = 0;
    shaft.TextureMode = Enum.TextureMode.Stretch;
    shaft.TextureLength = 15;
    shaft.LightEmission = 0.46;
    shaft.LightInfluence = 0;
    shaft.Transparency = new NumberSequence(0.69, 1);
    shaft.Parent = window;
  }
  const dust = new Instance('ParticleEmitter');
  dust.Texture = soft;
  dust.Size = new NumberSequence(0.08);
  dust.SpreadAngle = new Vector2(45, 45);
  dust.EmissionDirection = Enum.NormalId.Left;
  dust.Speed = new NumberRange(0.58, 1.8);
  dust.Lifetime = new NumberRange(4, 8);
  dust.Rate = 9;
  dust.LightEmission = 0.7;
  dust.LightInfluence = 0;
  dust.Color = new ColorSequence(cream);
  dust.Transparency = new NumberSequence([
    new NumberSequenceKeypoint(0, 1),
    new NumberSequenceKeypoint(0.4, 0.22),
    new NumberSequenceKeypoint(1, 1),
  ]);
  dust.Parent = window;
}

function bedroom(group: Model, slot: number, open: boolean) {
  const offset = roomOffset(slot);
  halo(group, point(-586, 194.5, 95.6).add(offset), 6.2, 6.2, Color3.fromRGB(255, 201, 117), 0.68);
  halo(group, point(-587.35, 194.32, 95.5).add(offset), 4.6, 4.3, cream, 0.67);
  pool(group, new CFrame(point(-580, 190, 90.135).add(offset)), 15, 19, shade, 0.28);
  pool(group, new CFrame(point(-579, 185.2, 90.137).add(offset)), 13, 4, Color3.fromRGB(19, 10, 9), 0.3);
  if (open) windowLight(group, offset);
}

function morning(group: Model) {
  const sun = Color3.fromRGB(255, 230, 193);
  pool(group, new CFrame(-4, 0.016, -42).mul(CFrame.Angles(0, 0.035, 0)), 26, 89, sun, 0.57);
  pool(group, new CFrame(-5, 0.018, -21), 16, 62, sun, 0.68);
  pool(group, new CFrame(8, 0.017, -11).mul(CFrame.Angles(0, 0.37, 0)), 17, 31, shade, 0.19);
  // El vapor cruza el arcén en distintos planos. Mantener despejado el centro.
  for (const [d, side] of [
    [42, -1],
    [68, 1],
    [177, -1],
    [323, 1],
    [584, -1],
    [737, 1],
  ]) {
    const edge = road(d).PointToWorldSpace(new Vector3(17 * side, 0.3, 0));
    halo(group, edge, 31, 5, Color3.fromRGB(243, 241, 255), 0.46);
  }
}

function garden(group: Model) {
  const ground = (x: number, d: number, yaw: number) =>
    new CFrame(point(x, d, 450.04)).mul(CFrame.Angles(0, yaw, 0));
  pool(group, ground(-8, 2575, 0.31), 82, 73, shade, 0.19);
  pool(group, ground(-10, 2584, 0), 72, 29, shade, 0.16);
  pool(group, ground(-37, 2553, 0.72), 84, 32, shade, 0.61);
  pool(group, ground(32, 2554, 0.54), 92, 38, honey, 0.67);
  pool(group, ground(-35, 2542, 0.51), 94, 19, honey, 0.68);
  halo(group, point(-10, 2581, 473), 68, 59, Color3.fromRGB(255, 228, 189), 0.56);
  halo(group, point(-10, 2581, 473), 28, 24, Color3.fromRGB(255, 241, 206), 0.58);
}

// Solo vive la iluminación local de la zona que se está recorriendo.
export class Sunlight {
  private key = '';
  private group?: Model;

  update(stage: Stage, slot: number, curtains: boolean, height: number) {
    const key =
      stage === 'Room'
        ? 'Room' + slot + (curtains ? 'Open' : 'Closed')
        : stage === 'Wake' || stage === 'Road'
          ? 'Morning'
          : stage === 'Wall' && height > 420
            ? 'Garden'
            : '';
    if (this.key === key) return;
    this.key = key;
    this.group?.Destroy();
    this.group = undefined;
    if (key === '') return;
    const group = model(undefined, 'Sunlight');
    if (stage === 'Room') bedroom(group, slot, curtains);
    else if (key === 'Morning') morning(group);
    else garden(group);
    group.Parent = Workspace;
    this.group = group;
  }
}
