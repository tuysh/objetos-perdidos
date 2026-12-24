import { Colors as C } from 'common/shared/Theme';
import * as Items from 'game/shared/appearances/Items';
import { DREAM } from 'game/shared/Config';
import { WorldCopy as Copy } from 'game/shared/story/WorldCopy';
import * as Gate from './Gate';
import * as Hills from './Hills';
import { finishDesk, firstPrint } from './Keepsake';
import { buildOrchard } from './Orchard';
import { oval } from './Porcelain';
import type { Stage } from './Stage';

const wood = Color3.fromRGB(153, 89, 65);

function clothesline(s: Stage) {
  const frame = new CFrame(-40, 8, -60).mul(CFrame.Angles(0, math.pi, 0));
  const rack = s.at(frame, 'Laundry');
  for (const dir of [-1, 1]) {
    rack.box('Post', 14 * dir, 4.9, 0, 0.38, 10.5, 0.38, wood, true);
    rack.box('Cap', 14 * dir, 10.2, 0, 0.64, 0.3, 0.64, C.paper);
    rack.beam('Line', new Vector3(0, 8.7, 0), new Vector3(14 * dir, 9.7, 0), 0.088, C.ink);
    for (let i = 1; i <= 2; i++) {
      const wide = i === 1 ? 4.35 : 3.6;
      const height = i === 1 ? 6 : 4.3;
      const wash = rack.at(
        new CFrame((i * 4.9 + 0.9) * dir, 8.7 + i * 0.35, 0).mul(CFrame.Angles(0, 0, dir * 0.07)),
      );
      for (let j = 1; j <= 5; j++) {
        const tint = dir === 1 ? C.sky : C.peach;
        const color = i === 1 ? C.paper : tint;
        const p = wash.box(
          'Sheet',
          ((j - 3) * wide) / 5,
          -height / 2,
          0.05 * (j % 2),
          wide / 5 + 0.015,
          height,
          0.09,
          color.Lerp(C.ink, (j % 2) * 0.07),
        );
        p.SetAttribute('Flutter', j + dir);
      }
      for (const r of [-1, 1]) {
        wash.box('Pin', r * wide * 0.39, 0.05, -0.11, 0.21, 0.64, 0.33, C.butter);
      }
    }
  }
  // Hay una segunda almohada solo después de devolver la fotografía.
  const shelfList = [rack, rack.detail('ExtraPillow')];
  for (let i = 1; i <= shelfList.size(); i++) {
    const shelf = shelfList[i - 1];
    const x = i === 1 ? -10.6 : 10.6;
    shelf.box('Pillow', x, 3.3, -0.4, 3.4, 2.1, 0.67, C.paper);
    shelf.box('Stripe', x - 1.12, 3.3, -0.75, 0.27, 2.1, 0.04, C.rose);
  }
  Gate.draw(s, 'line', frame, 'linen', C.paper);
}

// Un reloj demasiado grande para una escalera tan pequeña. Desde la mesa se
// reconoce la entrada sobre la hierba, incluso con una copia colgada delante.
function stairClock(s: Stage) {
  const arch = s.at(new CFrame(40, 8, -52.2).mul(CFrame.Angles(0, -0.31, 0)), 'StairClock');
  const enamel = Color3.fromRGB(54, 113, 135);
  for (const side of [-1, 1]) {
    arch.box('Post', 6.32 * side, 5.43, 0, 0.72, 10.86, 0.69, enamel);
    arch.box('Tile', 6.32 * side, 5.43, 0.35, 0.19, 10.86, 0.26, C.sky);
  }
  arch.box('Lintel', 0, 10.91, 0, 13.33, 0.59, 0.69, enamel);
  for (let i = -3; i <= 3; i++) {
    const flag = arch.at(new CFrame(1.83 * i, 10.21, 0).mul(CFrame.Angles(0, 0.05 * i, 0.05 * i)));
    flag.box(
      'Flag',
      0,
      -0.62,
      0,
      1.67,
      2.01,
      0.19,
      i % 2 === 0 ? C.paper : enamel,
      false,
      Enum.Material.Fabric,
    );
  }
  const clock = arch.at(new CFrame(0, 11.73, 0.42));
  oval(clock, 'Back', CFrame.identity, new Vector3(4.94, 4.94, 0.65), C.ink);
  oval(clock, 'Face', new CFrame(0, 0, 0.22), new Vector3(4.46, 4.46, 0.53), C.paper);
  for (let i = 0; i < 12; i++) {
    const hour = clock.at(CFrame.Angles(0, 0, (math.pi * i) / 6));
    hour.box('Mark', 0, 1.87, 0.43, 0.11, i % 3 === 0 ? 0.41 : 0.2, 0.09, C.ink);
  }
  clock.part(
    'Hour',
    CFrame.Angles(0, 0, -0.148).mul(new CFrame(0.57, 0, 0.52)),
    new Vector3(1.26, 0.21, 0.18),
    C.ink,
  );
  clock.part(
    'Minute',
    CFrame.Angles(0, 0, -0.209).mul(new CFrame(0.78, 0, 0.64)),
    new Vector3(1.85, 0.14, 0.136),
    C.rose,
  );
  oval(clock, 'Axle', new CFrame(0, 0, 0.72), new Vector3(0.28, 0.28, 0.12), C.ink);
}

function stairwell(s: Stage) {
  stairClock(s);
  const tile = Color3.fromRGB(95, 182, 205);
  const base = s.at(new CFrame(40, 8, -50), 'Below');
  // Encaja con el hueco de Hills. Los laterales son césped a la altura de la loma.
  for (const dir of [-1, 1]) {
    const x = dir * 7;
    base.box('Lawn', x, -3.6, -10, 6, 7.2, 20, Color3.fromRGB(151, 202, 77), true);
    base.box('Lip', dir * 4.4, 0.08, -10, 1, 0.16, 20, C.paper, true);
    base.box('Ceramic', dir * 4, -3.2, -10, 0.18, 6.4, 20, tile, true);
    for (let i = 1; i <= 5; i++) {
      base.box('Grout', dir * 3.9, -i, -10, 0.04, 0.075, 20, C.sky);
    }
    for (let i = 1; i <= 3; i++) {
      const z = -1 - (i - 1) * 5;
      base.box('Rail', dir * 4.25, 1.63, z, 0.18, 3.2, 0.18, C.paper, true, Enum.Material.Metal);
    }
    base.box('Rail', dir * 4.25, 3.21, -6, 0.22, 0.22, 10.4, C.paper, true, Enum.Material.Metal);
  }
  for (let i = 1; i <= 10; i++) {
    const y = -0.64 * i;
    base.box('Step', 0, y - 0.42, 0.5 - i, 8, 0.84, 1, C.sky, true);
    base.box('Lip', 0, y + 0.015, 0.91 - i, 8, 0.05, 0.13, C.paper);
  }
  base.box('Landing', 0, -6.9, -15, 8, 1, 10, C.sky, true);
  base.box('Wall', 0, -2.6, -19.9, 8, 9, 0.2, tile, true);
  base.box('Awning', 0, 2.27, -19.3, 9, 0.47, 3, C.paper, true);
  Gate.draw(s, 'stairs', new CFrame(40, 1.6, -69.1).mul(CFrame.Angles(0, math.pi, 0)), 'curtain', C.sky);
}

function tableOfSol(s: Stage) {
  s.box('Desk', 0, 2.52, 0, 7, 0.38, 3.3, wood, true, Enum.Material.WoodPlanks);
  s.box('Cloth', 0, 2.73, 0, 3.6, 0.05, 3.36, C.butter);
  for (const x of [-3, 3]) {
    for (const z of [-1.26, 1.26]) {
      s.box('Leg', x, 1.2, z, 0.32, 2.4, 0.32, wood, true, Enum.Material.Wood);
    }
  }
  const plaque = s.box('Drawer', 0, 1.93, 1.61, 3.4, 0.96, 0.3, C.paper);
  s.sign(plaque, Copy.refuge.sellSign, C.ink, Enum.NormalId.Back);
  Items.build(
    'Foto',
    s.cf.mul(new CFrame(0.9, 2.78, -0.44)).mul(CFrame.Angles(0, math.pi, 0)),
    1.55,
    s.parent,
  );
  s.part(
    'Note',
    new CFrame(-0.65, 2.79, 0).mul(CFrame.Angles(0, 0.27, 0)),
    new Vector3(1.57, 0.06, 2.1),
    C.paper,
  );
  for (let i = 1; i <= 5; i++) {
    s.part(
      'Ink',
      new CFrame(-0.65, 2.83, 0).mul(CFrame.Angles(0, 0.27, 0)).mul(new CFrame(0, 0, i * 0.23 - 0.8)),
      new Vector3(1 + (i % 2) * 0.3, 0.02, 0.04),
      C.inkSoft,
    );
  }
  Items.build('Vela', s.cf.mul(new CFrame(2.83, 2.75, 0.54)), 1.46, s.parent);
  finishDesk(s);
  s.action('Table', 0, 3.3, 0.6, 8);
  s.action('Eco', -8, 2, -2);
}

export function buildField(s: Stage) {
  Hills.build(s);
  buildOrchard(s);
  clothesline(s);
  stairwell(s);
  tableOfSol(s);
  firstPrint(s);
  s.spawn = s.cf.mul(new CFrame(0, 0, DREAM.fieldSpawn));
}
