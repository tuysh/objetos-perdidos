import { Colors as C } from 'common/shared/Theme';
import * as Gate from './Gate';
import { glasshouse } from './Glasshouse';
import type { Stage } from './Stage';

const rubber = Color3.fromRGB(65, 131, 124);
const rust = Color3.fromRGB(188, 74, 71);
const bark = Color3.fromRGB(114, 76, 70);
const neon = Enum.Material.Neon;

function swings(s: Stage) {
  s.box('Mat', 0, 0.058, 1, 37, 0.1, 21, Color3.fromRGB(78, 106, 142));
  for (const dir of [-1, 1]) {
    for (const z of [-5, 5]) {
      s.beam('Strut', new Vector3(16 * dir, 0, z), new Vector3(dir * 16, 14, 0), 0.62, rust);
    }
  }
  s.box('Beam', 0, 14, 0, 34, 0.67, 0.74, C.butter);
  const pick = s.variant === 0 ? -10 : 10;
  for (let x = -10; x <= 10; x += 10) {
    for (const dir of [-1, 1]) {
      s.box('Chain', x + 1.74 * dir, 8, 0, 0.12, 12, 0.12, C.ink);
    }
    s.box('Swing', x, 2, 0, 3.96, 0.34, 1.87, C.butter, true);
    const shadow = s.box('SwingShade', x, 0.145, -4, 4, 0.04, 2, C.night);
    if (x === pick) {
      shadow.SetAttribute('Sway', true);
      s.action('Swing', x, 2.65, 0, 5);
      s.view('Swing', new Vector3(x, 4.7, 0), new Vector3(x * 1.2, 2, -22));
    } else {
      s.action(`Rest${x / 10 + 2}`, x, 2.65, 0, 5);
    }
  }
  for (const x of [-12, 12]) {
    const tree = s.at(new CFrame(x, 0, -24), 'Tree');
    tree.box('Trunk', 0, 10, 0, 4, 20, 4, bark, true);
    for (let i = 1; i <= 5; i++) {
      const a = i * math.pi * 0.4;
      tree.beam('Root', new Vector3(0, 2, 0), new Vector3(5 * math.sin(a), 0, 5 * math.cos(a)), 1.2, bark);
      tree.blob(
        'Leaves',
        new Vector3(5 * math.sin(a), 20 + math.sin(2 * a) * 3, 5 * math.cos(a)),
        new Vector3(18, 16, 16),
        i % 2 === 0 ? C.ok : rubber,
      );
    }
    if (x * pick > 0) {
      tree.object('Reloj', new CFrame(1.7, 0.07, 3.15).mul(CFrame.Angles(0, math.pi, 0)), 2.4);
    }
  }
}

function perimeter(s: Stage) {
  s.box('Rubber', 0, -0.5, 0, 96, 1, 96, rubber, true, Enum.Material.Rubber);
  s.box('Town', 0, -1.72, 0, 480, 2, 480, C.inkSoft);
  for (let i = 1; i <= 4; i++) {
    const face = s.at(CFrame.Angles(0, (math.pi / 2) * i, 0));
    const spans = i === 1 ? [-32, 32] : [0];
    for (const x of spans) {
      const width = i === 1 ? 32 : 96;
      face.box('Fence', x, 6, 47.69, width, 12, 0.51, C.moon, true).Transparency = 1;
      for (const y of [0.85, 4.25]) {
        face.box('Fence', x, y, 47.75, width, 0.2, 0.3, C.ink);
      }
    }
    for (let k = -12; k <= 12; k++) {
      if (i === 1 && math.abs(k) < 4) {
        continue;
      }
      face.box('Post', k * 4, 2.45, 47.7, 0.21, 4.9, 0.26, C.ink);
    }
    for (let j = -2; j <= 2; j++) {
      const h = 32 + ((i + j) % 3) * 12;
      const x = j * 36;
      const distance = i === 1 ? 179 : 99;
      face.box('Block', x, h / 2, distance, 32, h, 38, C.inkSoft);
      for (let k = 0; k <= 2; k++) {
        for (let row = 1; row <= 4; row++) {
          const lit = (row * k + i + j) % 5 === 0;
          face.box(
            'Window',
            x + (k - 1) * 8,
            h - 6 * row,
            distance - 19.1,
            4,
            3.7,
            0.28,
            lit ? C.butter : C.night,
            false,
            lit ? neon : undefined,
          );
        }
      }
    }
  }
}

export function buildPark(s: Stage) {
  perimeter(s);
  glasshouse(s);
  swings(s);
  for (const dir of [-1, 1]) {
    const x = dir * 27;
    s.box('Pole', x, 11, 11, 0.45, 22, 0.45, C.ink, true);
    const bulb = s.box('Lamp', x, 21.8, 11, 3, 1.65, 3, C.peach, false, neon);
    s.lamp(bulb, C.peach, 41, 2.1);
    s.box('Slat', dir * 33, 1.94, -7, 2.6, 0.46, 12, bark, true);
    for (const z of [-12, -2]) {
      s.box('Leg', dir * 33, 0.91, z, 1.84, 1.8, 0.43, C.ink, true);
    }
  }
  const roof = s.box('Hut', 20, 9.91, -42, 17, 1.26, 12, bark, true);
  s.lamp(roof, C.butter, 21, 1.45, Enum.NormalId.Bottom);
  for (const dir of [-1, 1]) {
    s.box('Post', 20 + dir * 7, 4.71, -37, 1, 9.42, 1, bark, true);
    s.box('Tube', -16 + dir * 4.7, 4.56, 41, 2.3, 9.4, 12, rust, true);
  }
  s.box('Slide', -16, 9.73, 41, 12, 1.11, 12, C.butter, true);
  const chute = s.at(CFrame.lookAt(new Vector3(-29, 5.14, 40), new Vector3(-38, 0.53, 40)));
  chute.box('Chute', 0, 0, 0, 5, 0.43, 20, C.butter);
  for (const x of [-2.5, 2.5]) {
    chute.box('Rim', x, 0.46, 0, 0.39, 1.33, 20, rust);
  }
  s.box('Tail', -39, 0.33, 40, 4, 0.51, 5, C.butter);
  const sky = s.box('Lamp', 0, 13.5, 0, 2.4, 0.37, 0.77, C.butter, false, neon);
  s.lamp(sky, C.butter, 28, 1.64, Enum.NormalId.Bottom);
  Gate.draw(s, 'near', new CFrame(-16, 0, 46.84), 'open', C.butter);
  Gate.draw(s, 'far', new CFrame(20, 0, -46.84).mul(CFrame.Angles(0, math.pi, 0)), 'open', bark);
  Gate.draw(s, 'cross', new CFrame(-46.84, 0, 0).mul(CFrame.Angles(0, -math.pi / 2, 0)), 'open', C.ink);
}
