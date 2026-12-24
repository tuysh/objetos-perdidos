// Los charcos nacen dentro de la taquilla. El vaso de la piscina continúa seco.
import { Colors as C } from 'common/shared/Theme';
import { wings } from 'game/shared/story/Vigil';
import { enamel, fabric, gold, ink, ivory, neon, oval, poppy, shade } from './Porcelain';
import { camera, extend, tubes } from './SideRoom';
import type { Stage } from './Stage';

const glaze = Color3.fromRGB(160, 203, 205);
const cobalt = Color3.fromRGB(36, 78, 119);
const blue = Color3.fromRGB(67, 142, 165);
const wet = Color3.fromRGB(79, 176, 188);
const nickel = Enum.Material.Metal;

function cabinet(s: Stage, limit: number, main = false) {
  s.box('Case', 0, 4.74, 0, 9.4 * limit, 9.48, 4.55, cobalt, true, nickel);
  s.box('Lintel', 0, 9.52, 0, 9.4 * limit, 0.32, 4.7, shade);
  for (let i = 0; i < limit * 2; i++) {
    const x = (i - limit + 0.5) * 4.7;
    const towel = main && i === limit;
    const cell = s.at(new CFrame(x, 0, 2.31));
    if (!main) {
      // La otra cara del banco queda de frente al venir de las duchas.
      s.box('Access', x, 4.82, -2.3, 4.58, 9.11, 0.16, i % 2 === 0 ? glaze : blue, false, nickel);
      s.box('Handle', x + 1.62, 4.43, -2.43, 0.32, 1.14, 0.19, cobalt);
      for (const y of [7.8, 8.29]) {
        s.box('Vent', x, y, -2.412, 2.7, 0.21, 0.09, cobalt);
      }
      s.box('Tag', x, 6.39, -2.44, 1.28, 0.53, 0.12, ivory);
    }
    if (towel) {
      cell.box('Hollow', 0, 4.85, 0, 4.56, 8.96, 0.12, ink);
      const tag = cell.box('Number', 0, 8.23, 0.11, 3.2, 1.32, 0.08, ivory);
      cell.sign(tag, wings.trunk, ink, Enum.NormalId.Back);
      const open = cell.at(
        new CFrame(2.29, 0, 0).mul(CFrame.Angles(0, 1.48, 0)).mul(new CFrame(-2.25, 0, 0)),
      );
      open.box('Front', 0, 4.85, 0, 4.56, 8.96, 0.17, blue, true, nickel);
      const cloth = cell.detail('EvidencePool');
      cloth.box('Towel', 0, 4.41, 0.31, 3.2, 5.28, 0.56, ivory, false, fabric);
      for (const y of [2.3, 2.67, 6.46]) {
        cloth.box('Stripe', 0, y, 0.62, 3.21, 0.22, 0.083, poppy);
      }
      for (let n = 0; n < 5; n++) {
        const y = 0.23 + ((n * 0.79) % 1.42);
        oval(cloth, 'Drop', new CFrame(0.62 * (n - 2), y, 0.56), new Vector3(0.11, 0.32, 0.11), wet, neon);
      }
    } else {
      cell.box('Front', 0, 4.85, 0, 4.56, 8.96, 0.17, i % 2 === 0 ? blue : glaze, false, nickel);
      cell.box('Keyhole', -1.53, 4.5, 0.15, 0.48, 1.24, 0.23, cobalt);
      for (const y of [7.54, 7.99, 8.44]) {
        cell.box('Vent', 0, y, 0.101, 2.4, 0.16, 0.075, cobalt);
      }
    }
  }
}

function shower(s: Stage, n: number) {
  s.box('Divider', -5, 4.54, 0, 0.38, 9, 10.7, glaze, true);
  s.box('Rod', 0, 8.99, 5.18, 10, 0.11, 0.14, shade, false, nickel);
  s.box('Pipe', 0, 8, -3.8, 0.26, 0.26, 3.4, cobalt, false, nickel);
  oval(s, 'Rose', new CFrame(0, 7.78, -2.15), new Vector3(2.12, 0.6, 2.12), shade, nickel);
  s.box('Grid', 0, 0.05, -2.15, 1.29, 0.059, 1.29, cobalt);
  for (let j = 0; j < 5; j++) {
    const d = n % 2 === 0 ? 1 : -1;
    const x = d * (4.16 - j * (n === 1 ? 1.66 : 0.76));
    const curtain = s.box(
      'Curtain',
      x,
      5,
      5.17 + 0.19 * (j % 2),
      n === 1 ? 1.72 : 0.84,
      7.68,
      0.16,
      j % 2 === 0 ? ivory : glaze,
      false,
      fabric,
    );
    curtain.Transparency = 0.17;
  }
  if (n === 1) {
    s.box('Shadow', 0, 4.14, 4.98, 2.33, 5.91, 0.09, cobalt);
    oval(s, 'Face', new CFrame(0, 7.02, 5), new Vector3(1.91, 2.23, 0.12), cobalt);
  }
}

export function showers(room: Stage, paint: Color3) {
  const s = extend(room, 'Pool', {
    side: 1,
    wall: 40,
    span: 48,
    y: 6,
    top: 33,
    spacing: 21,
    gap: 10.5,
    width: 72,
    depth: 66,
    height: 18,
    paint,
    lining: glaze,
    floor: enamel,
    material: Enum.Material.Marble,
  });
  tubes(s, 17.38, [10, 32, 54], 17, C.moon);
  for (let i = -11; i <= 11; i++) {
    s.box('Grout', i * 3, 0.013, -33, 0.072, 0.018, 66, glaze);
  }
  for (let i = 1; i < 22; i++) {
    s.box('Grout', 0, 0.013, -i * 3, 72, 0.018, 0.072, glaze);
  }
  for (const side of [-1, 1]) {
    const row = s.at(new CFrame(side * 30.65, 0, -33).mul(CFrame.Angles(0, (-side * math.pi) / 2, 0)));
    for (let i = -2; i <= 2; i++) {
      shower(row.at(new CFrame(i * 10, 0, 0), 'Shower'), i);
    }
    row.box('Divider', 25, 4.54, 0, 0.38, 9, 10.7, glaze, true);
    row.box('Top', 0, 10.65, 4.85, 50, 0.69, 1.51, cobalt);
    const glow = row.box('Fluorescent', 0, 10, 4.85, 49, 0.55, 0.75, C.sky, false, neon);
    row.lamp(glow, C.sky, 24, 1.68, Enum.NormalId.Bottom);
    cabinet(s.at(new CFrame(10 * side, 0, -24).mul(CFrame.Angles(0, (-side * math.pi) / 2, 0))), 3);
    const seat = s.at(new CFrame(13 * side, 0, -48));
    seat.box('Bench', 0, 2, 0, 14, 0.52, 3.12, gold, true, Enum.Material.WoodPlanks);
    for (const x of [-5.2, 5.2]) {
      seat.box('Bracket', x, 0.94, 0, 0.38, 1.88, 3.07, cobalt, true);
    }
  }
  const last = s.at(new CFrame(-2.35, 0, -63.62));
  cabinet(last, 4, true);
  for (let n = 0; n < 10; n++) {
    const pos = new CFrame(math.sin(1.6 * n) * 1.8, 0.061, -60 + n * 3.23);
    oval(s, 'Puddle', pos, new Vector3(7.4 - 0.41 * n, 0.064, 4.93), wet).Reflectance = 0.18;
  }
  const lamp = s.box('Light', 0, 12, -61, 18, 0.33, 2, C.moon, false, neon);
  s.lamp(lamp, C.moon, 26, 1.8, Enum.NormalId.Bottom);
  camera(s, 'Pool', new Vector3(0, 0, -42), new Vector3(0, 4.5, -61));
}
