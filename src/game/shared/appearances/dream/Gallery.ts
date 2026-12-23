import * as F from 'common/shared/appearances/Furniture';
import { Colors as C } from 'common/shared/Theme';
import * as Copy from 'game/shared/story/Dream';
import * as Gate from './Gate';
import { showroom } from './Showroom';
import type { Stage } from './Stage';

const metal = Enum.Material.Metal;
const neon = Enum.Material.Neon;
const teal = Color3.fromRGB(36, 103, 124);
const glass = Color3.fromRGB(87, 150, 161);
const chrome = C.inkSoft;

function jeweller(s: Stage) {
  const dir = s.variant === 0 ? 1 : -1;
  const wall = s.at(new CFrame(-34, 0, 0).mul(CFrame.Angles(0, -math.pi / 2, 0)));
  const sign = wall.box('Shop', 0, 13, 0, 16, 2.44, 0.6, C.rose, false, neon);
  wall.sign(sign, Copy.sign.shop, C.ink);
  for (const x of [-14, 0, 14]) {
    wall.box('Mirror', x, 6, -0.52, 13.7, 10.81, 0.36, glass, true);
    wall.box('Display', x, 1.34, -2.12, 12.5, 2.68, 3.5, teal, true);
    wall.box('Ledge', x, 2.76, -2.15, 12.8, 0.17, 3.61, C.mint, false, neon);
    for (const a of [-1, 1]) {
      wall.part(
        'Shine',
        new CFrame(x + 4 * a, 7, -0.74).mul(CFrame.Angles(0, 0, -0.41)),
        new Vector3(0.29, 6, 0.09),
        C.sky,
      );
    }
  }
  const figure = wall.at(new CFrame(0, 4.4, -0.92), 'Reflection');
  figure.box('Head', 0, 2, 0, 1.6, 1.5, 0.28, C.plum);
  figure.box('Torso', 0, 0, 0, 1.78, 2.64, 0.24, C.plum);
  for (const a of [-1, 1]) {
    figure.box('Arm', 1.14 * a, 0, 0, 0.45, 2.4, 0.17, C.plum);
  }
  figure.parent.SetAttribute('Reflection', dir);
  // Basta con parar. Las huellas miran al cristal de la vitrina central.
  s.still = wall.cf.mul(new CFrame(0, 0, -7.45));
  const plate = wall.box('Plate', 0, 1.49, -3.95, 8.7, 1.62, 0.18, C.plum);
  wall.sign(plate, Copy.sign.wait, C.paper);
  for (const side of [-1, 1]) {
    const foot = wall.at(new CFrame(side * 0.77, 0.04, -7.45).mul(CFrame.Angles(0, 0.13 * side, 0)));
    foot.box('Heel', 0, 0, -0.68, 0.82, 0.05, 0.53, C.plum);
    foot.box('Sole', 0, 0, 0.39, 1.04, 0.05, 1.27, C.plum);
    foot.box('Toe', 0, 0, 1.09, 0.72, 0.05, 0.24, C.plum);
  }
  wall.view('Reflection', new Vector3(dir * 4, 5, -14), new Vector3(dir * 7, 4, 0));
  wall.box('Cushion', dir * 14, 3.1, -2.3, 3.3, 0.5, 2.4, C.rose);
  wall.object('Anillo', new CFrame(dir * 14, 3.38, -2.28), 2.6);
}

function escalator(s: Stage) {
  for (let i = 1; i <= 26; i++) {
    const z = 2 - 1.14 * i;
    const y = 0.55 * i;
    s.box('Riser', 18, y / 2, z, 9, y, 1.14, chrome, true, metal);
    s.box('Stripe', 18, y + 0.033, z + 0.5, 9, 0.067, 0.13, C.butter);
  }
  for (const x of [13.35, 22.65]) {
    const side = new CFrame(x, 7.29, -13.4).mul(CFrame.Angles(0.45, 0, 0));
    s.part('Panel', side, new Vector3(0.53, 6, 33), teal, true);
    s.part('Rail', side.mul(new CFrame(0, 3, 0)), new Vector3(0.67, 0.21, 33), C.ink, true);
  }
  s.box('Landing', 18, 13.81, -33, 10, 1, 10, teal, true);
  const closed = s.box('Sign', 18, 17.31, -38, 12, 6, 0.6, C.paper, true);
  s.sign(closed, Copy.sign.hours, C.rose, Enum.NormalId.Back);
}

export function buildGallery(s: Stage) {
  showroom(s, teal);
  s.box('Floor', 0, -0.53, 0, 70, 1, 116, C.paper, true, Enum.Material.Marble);
  for (let i = -5; i <= 5; i++) {
    for (let j = -9; j <= 9; j++) {
      if ((i + j) % 2 === 0) {
        s.box('Tile', i * 6, -0.018, j * 6, 6, 0.05, 6, C.sky);
      }
    }
  }
  s.box('Roof', 0, 29, 0, 70, 1, 116, C.sky, true);
  for (const dir of [-1, 1]) {
    s.box('Wall', 0, 14, 58.5 * dir, 71, 30, 1, teal, true);
    if (dir < 0) {
      s.box('Wall', 35.5 * dir, 14, 0, 1, 30, 116, teal, true);
    }
    s.box('Balcony', 31 * dir, 16, 0, 8, 1.7, 116, C.paper, true);
    s.box('Tube', 27 * dir, 15.98, 0, 0.19, 0.77, 116, C.pink, false, neon);
    for (let i = -3; i <= 3; i++) {
      const z = 16 * i;
      if ((dir > 0 && i % 2 !== 0) || (dir < 0 && math.abs(i) > 1)) {
        for (let y = 0; y <= 12; y++) {
          s.box('Shutter', 34.64 * dir, y + 0.57, z, 0.63, 0.9, 14, chrome, true, metal);
        }
      }
      s.box('Pillar', 32 * dir, 8, z - 7.8, 2, 16, 1.32, C.paper, true);
    }
    for (const z of [33, -36]) {
      F.plant(s.cf.mul(new CFrame(9 * dir, 0, z)), teal, C.ok, s.parent);
    }
  }
  for (let z = -48; z <= 48; z += 16) {
    s.box('Truss', 0, 27, z, 70, 3, 1.5, teal);
    const glassRoof = s.box('Light', 0, 28.3, z, 18, 0.55, 14, C.mint, false, neon);
    s.lamp(glassRoof, z % 32 === 0 ? C.sky : C.pink, 43, 1.2, Enum.NormalId.Bottom);
  }
  jeweller(s);
  escalator(s);
  for (let y = 9; y <= 15; y++) {
    s.box('Shutter', 0, y, 56.84, 11, 0.9, 0.56, chrome, true, metal);
  }
  Gate.draw(s, 'near', new CFrame(0, 0, 57.17), 'open', chrome);
  Gate.draw(s, 'far', new CFrame(0, 0, -57.17).mul(CFrame.Angles(0, math.pi, 0)), 'doors', C.sky);
  const booth = new CFrame(34.13, 0, 32).mul(CFrame.Angles(0, math.pi / 2, 0));
  const frame = s.at(booth);
  const label = frame.box('Sign', 0, 10, 0, 9, 2, 0.64, C.paper);
  s.sign(label, Copy.sign.photo, C.rose);
  for (const x of [-4.24, 4.24]) {
    frame.box('Booth', x, 4.7, -1.7, 1.18, 9.4, 4.5, C.rose, true);
  }
  Gate.draw(s, 'cross', booth, 'velvet', C.rose);
  if (!s.routes.cross) {
    frame.box('PhotoStrip', 0, 2.41, -0.39, 1.51, 4.2, 0.09, C.paper);
    for (let i = 1; i <= 3; i++) {
      frame.box('Print', 0, i * 1.23, -0.45, 1.32, 1.06, 0.06, C.ink);
      frame.box('Candle', 0, i * 1.23, -0.51, 0.13, 0.6, 0.07, C.butter, false, neon);
    }
  }
}
