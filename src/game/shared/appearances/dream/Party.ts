import * as F from 'common/shared/appearances/Furniture';
import * as LP from 'common/shared/LowPoly';
import { Colors as C } from 'common/shared/Theme';
import * as Copy from 'game/shared/story/Dream';
import * as Gate from './Gate';
import type { Stage } from './Stage';
import { theatre } from './Theatre';

const colors = [C.pink, C.mint, C.butter, C.sky, C.rose];
const neon = Enum.Material.Neon;

function garland(s: Stage, z: number) {
  function point(i: number) {
    return new Vector3(i * 3, 15 + i * i * 0.045, z);
  }
  for (let i = -12; i <= 11; i++) {
    const a = point(i);
    const b = point(i + 1);
    s.beam('Cord', a, b, 0.087, C.inkSoft);
    LP.triangle(
      s.cf.mul(a),
      s.cf.mul(b),
      s.cf.mul(
        a
          .add(b)
          .div(2)
          .sub(new Vector3(0, 2.7, 0)),
      ),
      s.props('Flag', colors[i % 5]),
    );
  }
}

// Octógonos de seis piezas, incluso vistos desde arriba.
function layer(
  s: Stage,
  name: string,
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  color: Color3,
) {
  const pose = s.cf.mul(new CFrame(x, y, z)).mul(CFrame.Angles(math.pi / 2, 0, 0));
  LP.bevelBox(pose, new Vector3(radius * 2, radius * 2, height), radius * 0.58, s.props(name, color));
}

function supper(s: Stage) {
  s.box('Table', 0, 3.95, 0, 14, 0.4, 34, C.paper, true);
  for (const side of [-1, 1]) {
    for (const z of [-15, 15]) {
      s.box('Leg', 6 * side, 1.97, z, 0.53, 3.94, 0.53, C.inkSoft, true);
    }
    s.box('Lace', 6.93 * side, 3.56, 0, 0.24, 1.27, 34, C.pink);
    for (let i = -2; i <= 2; i++) {
      const x = side * 9.44;
      const z = i * 6.5;
      if (i === 0 && side !== (s.variant === 0 ? -1 : 1)) {
        continue;
      }
      const chair = new CFrame(x, 0, z).mul(CFrame.Angles(0, (side * math.pi) / 2, 0));
      F.chair(s.cf.mul(chair), i === 0 ? C.rose : C.mint, s.parent);
      if (i === 0) {
        s.action('Chair', x, 2.98, z, 5);
        s.view('Chair', new Vector3(x - 1.39 * side, 2.23, 0), new Vector3(0, 0, 0));
        s.object(
          'Caja',
          new CFrame(5.41 * side, 0.1, 0).mul(CFrame.Angles(0, (-side * math.pi) / 2, 0)),
          2.42,
        );
      } else {
        layer(s, 'Plate', 5 * side, 4.23, z, 1.2, 0.13, C.sky);
        s.box('Cake', 5 * side, 4.64, z, 0.84, 0.8, 1, C.peach);
        s.box('Icing', 5 * side, 5.05, z, 0.94, 0.12, 1.1, C.rose);
      }
    }
  }
  for (let i = 1; i <= 3; i++) {
    const radius = 3.8 - 0.68 * i;
    layer(s, 'Cake', 0, 3.56 + 1.2 * i, 0, radius, 1.2, C.peach);
    layer(s, 'Frosting', 0, 4.1 + 1.2 * i, 0, radius + 0.09, 0.42, C.pink);
  }
  s.box('Candle', 0, 8.78, 0, 0.47, 1.73, 0.47, C.mint);
  const flame = s.box('Flame', 0, 10.05, 0, 0.31, 0.84, 0.33, C.butter, false, neon);
  s.lamp(flame, C.butter, 19, 2.35);
}

export function buildParty(s: Stage) {
  theatre(s);
  s.box('Carpet', 0, -0.5, 0, 74, 1, 94, Color3.fromRGB(118, 70, 131), true, Enum.Material.Fabric);
  s.box('Ceiling', 0, 24.5, 0, 74, 1, 94, C.plum, true);
  for (const dir of [-1, 1]) {
    if (dir < 0) {
      s.box('Wall', 37.5 * dir, 12, 0, 1, 24, 95, C.lavender, true);
    }
    s.box('Wall', 0, 12, 47.5 * dir, 74, 24, 1, C.pink, true);
    for (const z of [-35, -9, 17, 39]) {
      const lamp = s.box('Light', dir * 19, 22, z, 5, 0.53, 5, C.peach, false, neon);
      s.lamp(lamp, z > 0 ? C.pink : C.sky, 34, 1.36, Enum.NormalId.Bottom);
    }
    for (let i = 1; i <= 10; i++) {
      const x = dir * (15.71 + 14 * math.sin(i * 0.28));
      const z = 34 * math.cos(i * 1.71);
      s.part(
        'Confetti',
        new CFrame(x, 0.04, z).mul(CFrame.Angles(0, i, 0)),
        new Vector3(1.85, 0.04, 0.7),
        colors[i % 5],
      );
    }
    s.box('Present', -8 * dir, 4.83, 43, 8.94, 9.66, 7.3, C.peach, true);
    s.box('Ribbon', -8 * dir, 4.83, 39.26, 1.32, 9.66, 0.28, C.rose);
  }
  s.box('GiantTable', 0, 9.63, 43, 26, 0.74, 8, C.paper, true);
  for (let z = -25; z <= 25; z += 25) {
    garland(s, z);
  }
  supper(s);
  const card = s.box('Birthday', 0, 17, -46.31, 28, 3.75, 0.2, C.paper);
  s.sign(card, Copy.sign.cake, C.rose, Enum.NormalId.Back);
  for (let i = 0; i <= 18; i++) {
    const a = (i * math.pi) / 18;
    s.blob(
      'Balloon',
      new Vector3(8 * math.cos(a), 2 + 10 * math.sin(a), -42 + 0.52 * (i % 2)),
      new Vector3(3.51, 4.08, 3.41),
      colors[i % 5],
    );
  }
  Gate.draw(s, 'near', new CFrame(0, 0, 46.24), 'linen', C.peach);
  Gate.draw(s, 'far', new CFrame(0, 0, -46.24).mul(CFrame.Angles(0, math.pi, 0)), 'open', C.butter);
  Gate.draw(s, 'cross', new CFrame(-36.2, 0, 0).mul(CFrame.Angles(0, -math.pi / 2, 0)), 'velvet', C.rose);
}
