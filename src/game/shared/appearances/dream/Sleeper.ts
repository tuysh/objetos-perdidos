import { Colors as C } from 'common/shared/Theme';
import { limb } from './Porcelain';
import type { Stage } from './Stage';
// Miniatura sin rig. Avatar.paint aplica los mismos tonos y el peinado del soñador.

export function buildSleeper(room: Stage, index: number, count: number) {
  const x = (index - (count + 1) / 2) * 1.94;
  const turn = count === 1 ? 0.68 : 0.12 * math.cos(index * 3);
  const bed = room.at(new CFrame(x, 0, -17.44).mul(CFrame.Angles(0, turn, 0)), 'Sleeper');
  function paint(part: BasePart, key: string, style?: string) {
    part.SetAttribute('Paint', key);
    if (style) {
      part.SetAttribute('HairStyle', style);
      part.Transparency = 1;
    }
  }
  bed.box('Pillow', 0, -0.71, 0, 1.57, 0.32, 1.19, C.paper);
  paint(bed.box('Hair', 0, -0.22, 0, 1.17, 0.73, 1.05, C.inkSoft), 'hair');
  paint(bed.box('Face', 0, 0.05, -0.083, 1, 0.45, 0.91, C.peach), 'skin');
  paint(bed.box('Fringe', 0, 0.26, 0.37, 1.12, 0.19, 0.34, C.inkSoft), 'hair');
  paint(bed.box('Bun', 0, -0.05, 0.68, 0.6, 0.59, 0.49, C.inkSoft), 'hair', 'bun');
  paint(
    bed.part(
      'Sprout',
      new CFrame(0.12, 0.24, 0.61).mul(CFrame.Angles(0, 0.65, 0)),
      new Vector3(0.16, 0.17, 0.37),
      C.inkSoft,
    ),
    'hair',
    'sprout',
  );
  paint(bed.box('Pajamas', 0, -0.47, -1.21, 1.01, 0.86, 1.44, C.pink), 'pj');
  bed.part(
    'Star',
    new CFrame(0, -0.021, -1.17).mul(CFrame.Angles(0, math.pi / 4, 0)),
    new Vector3(0.24, 0.05, 0.24),
    C.butter,
  );
  for (const dir of [-1, 1]) {
    paint(bed.box('Tail', 0.64 * dir, -0.06, 0.12, 0.37, 0.42, 0.43, C.inkSoft), 'hair', 'pigtails');
    const eye = bed.at(new CFrame(dir * 0.215, 0.289, -0.066));
    for (let j = -2; j < 2; j++) {
      const corner = (i: number) => new Vector3(dir * 0.056 * i, 0, 0.012 * i * i - 0.024);
      limb(eye, 'Rest', corner(j), corner(j + 1), 0.036, C.ink);
    }
    limb(eye, 'Lash', new Vector3(dir * 0.094, 0, 0.008), new Vector3(dir * 0.154, 0, -0.039), 0.021, C.ink);
    bed.box('Cheek', dir * 0.354, 0.294, -0.19, 0.137, 0.043, 0.09, C.pink);
    paint(bed.box('Sleeve', dir * 0.67, -0.54, -1.13, 0.32, 0.58, 1.13, C.pink), 'pj');
    paint(bed.box('Hand', dir * 0.67, -0.54, -1.82, 0.3, 0.32, 0.32, C.peach), 'skin');
    paint(bed.box('Leg', dir * 0.265, -0.55, -2.51, 0.47, 0.66, 1.26, C.mint), 'pants');
    paint(bed.box('Slipper', dir * 0.265, -0.39, -3.14, 0.48, 0.94, 0.39, C.paper), 'slipper');
    for (const ear of [-0.1, 0.1]) {
      paint(bed.box('Ear', dir * 0.265 + ear, 0.04, -2.93, 0.092, 0.09, 0.28, C.paper), 'slipper');
    }
  }
  return bed.parent;
}
