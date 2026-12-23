// La ficha de préstamo parece una plana de caligrafía al trasluz.
import { Colors as C, Fonts } from 'common/shared/Theme';
import { wings } from 'game/shared/story/Vigil';
import { chalk, gold, ink, ivory, neon, poppy } from './Porcelain';
import { camera, extend, tubes } from './SideRoom';
import type { Stage } from './Stage';

const oak = Color3.fromRGB(116, 68, 50);
const back = Color3.fromRGB(50, 32, 36);
const sage = Color3.fromRGB(91, 130, 109);
const cover = [poppy, sage, C.butter, C.sky, oak];
const wood = Enum.Material.Wood;
const spine = Enum.Material.Leather;

function shelves(s: Stage, seed: number) {
  s.box('Case', 0, 9, -0.34, 19, 18, 3, back, true, wood);
  for (const x of [-9.31, 0, 9.31]) {
    s.box('Post', x, 9, 0, 0.31, 18, 3.34, oak);
  }
  for (let i = 0; i < 6; i++) {
    const y = i * 3;
    s.box('Shelf', 0, y + 0.22, 1.35, 19, 0.29, 1.13, oak);
    for (const d of [-1, 1]) {
      const n = (seed + i * 7 + d * 3 + 14) % 5;
      s.box('Set', d * 4.71, y + 1.41, 1.37, 8.79, 2.14, 0.52, cover[n], false, spine);
      s.box('Foil', d * 4.71, y + 0.83, 1.67, 8.79, 0.11, 0.12, gold);
      for (let k = 0; k < 3; k++) {
        const h = 1.84 + 0.12 * ((k + i + n) % 6);
        s.box(
          'Book',
          d * (1.02 + 2.79 * k + n * 0.41),
          y + 0.36 + h / 2,
          1.56,
          0.69 + k * 0.28,
          h,
          0.47,
          cover[(n + k + 1) % 5],
          false,
          spine,
        );
      }
    }
  }
}

function signing(s: Stage) {
  s.box('Stand', 0, 2.04, 0, 9.6, 4.08, 3.81, oak, true, wood);
  s.box('Ledge', 0, 4.22, 0, 10.7, 0.41, 5.14, sage, true, wood);
  const card = s.at(new CFrame(0, 7.09, 0).mul(CFrame.Angles(-0.29, 0, 0)));
  card.box('Index', 0, 0, 0, 6.94, 5.84, 0.22, ivory);
  for (let i = -2; i <= 1; i++) {
    card.box('Rule', 0, i * 0.91 - 0.18, 0.121, 6.05, 0.056, 0.038, sage);
  }
  const tab = card.box('Loan', 0, 2, 0.15, 6.12, 1.17, 0.08, sage);
  card.sign(tab, wings.card, chalk, Enum.NormalId.Back);
  const evidence = card.detail('EvidenceSchool');
  for (let i = 0; i <= 2; i++) {
    const name = evidence.box('Ink', 0.89 - 0.18 * i, 0.28 - 0.91 * i, 0.165, 3.74, 0.88, 0.032, ivory);
    evidence.sign(name, wings.name, i === 2 ? poppy : ink, Enum.NormalId.Back, Fonts.hand);
  }
  for (const d of [-1, 1]) {
    const globe = s.box('Emerald', 4.6 * d, 5.86, 1.41, 1.45, 0.57, 0.83, sage, false, neon);
    s.lamp(globe, C.butter, 10, 1.51);
    s.box('Stem', 4.6 * d, 5.1, 1.41, 0.14, 1.44, 0.16, gold);
  }
}

function flying(s: Stage, n: number) {
  const angle = n * 2.4;
  const pose = new CFrame(10.3 * math.cos(angle), 9.62 + n * 0.64, 7 * math.sin(angle)).mul(
    CFrame.Angles(0.63, angle, 0.28),
  );
  const book = s.at(pose, 'Folio');
  for (const d of [-1, 1]) {
    const page = book.at(CFrame.Angles(0, 0, 0.51 * d));
    page.box('Cover', d * 0.91, 0, 0, 1.86, 0.19, 2.65, cover[n % 5], false, spine);
    page.box('Pages', d * 0.88, 0.22, 0, 1.69, 0.33, 2.46, ivory);
  }
}

export const shelfGap = 10;
export const shelfSpacing = 24;
export function library(room: Stage) {
  const s = extend(room, 'School', {
    side: -1,
    wall: 37,
    span: 46,
    top: 21,
    spacing: shelfSpacing,
    gap: shelfGap,
    width: 76,
    depth: 56,
    height: 18,
    paint: C.paper,
    lining: sage,
    floor: oak,
    material: Enum.Material.WoodPlanks,
  });
  tubes(s, 17.42, [9, 30, 48], 18, C.butter);
  for (const d of [-1, 1]) {
    for (const z of [-15, -34]) {
      const wall = s.at(new CFrame(d * 36.41, 0, z).mul(CFrame.Angles(0, (-d * math.pi) / 2, 0)));
      shelves(wall, z === -15 ? 2 : 4);
    }
    const post = s.at(new CFrame(d * 14, 0, -19));
    post.box('Case', 0, 8.9, 0, 5, 17.8, 21, oak, true, wood);
    for (let i = 0; i <= 5; i++) {
      post.box('Shelf', 0, i * 3 + 0.46, 0, 5.34, 0.56, 21.27, back);
      post.box('Files', 0, i * 3 + 1.71, 0, 5.21, 2.12, 20.76, cover[i % 5]);
    }
    for (const side of [-1, 1]) {
      const face = post.at(new CFrame(0, 0, 10.64 * side).mul(CFrame.Angles(0, side === 1 ? 0 : math.pi, 0)));
      const plate = face.box('Index', 0, 6.52, 0.03, 4.45, 1.15, 0.16, ivory);
      face.sign(plate, wings.card, ink, Enum.NormalId.Back);
      for (const row of [1, 2, 3, 4]) {
        for (const k of [-1, 1]) {
          face.box('Drawer', 1.11 * k, 1.33 * row - 0.02, 0.08, 2.12, 1.24, 0.18, oak);
          face.box('Notch', 1.11 * k, 1.33 * row - 0.06, 0.29, 0.7, 0.17, 0.28, gold);
        }
      }
    }
    for (let k = -3; k <= 3; k++) {
      post.box('Slat', 0, 8.9, k * 3.39, 5.24, 17.8, 0.19, oak);
    }
  }
  s.box('Runner', 0, 0.044, -29, 14, 0.071, 54, sage, false, Enum.Material.Fabric);
  for (const d of [-1, 1]) {
    s.box('Edge', 6.51 * d, 0.089, -29, 0.24, 0.031, 54, gold);
  }
  for (let i = 0; i < 12; i++) {
    const sheet = s.at(
      new CFrame(math.sin(2.2 * i) * 4, 0.142, -8 - 1.87 * i).mul(CFrame.Angles(0, 0.92 * i, 0)),
    );
    sheet.box('Page', 0, 0, 0, 1.58, 0.039, 2.45, ivory);
    sheet.box('Stamp', 0, 0.025, -0.79, 1.23, 0.032, 0.35, i === 11 ? poppy : sage);
  }
  const light = s.box('Light', 0, 8, -55.76, 35, 14, 0.28, C.butter, false, neon);
  s.lamp(light, C.peach, 30, 1.5, Enum.NormalId.Back);
  for (const i of [-2, -1, 0, 1, 2]) {
    s.box('Divider', 7 * i, 8, -55.38, 0.41, 14.5, 0.42, oak);
  }
  signing(s.at(new CFrame(0, 0, -46)));
  for (let i = 0; i < 11; i++) {
    flying(s.at(new CFrame(0, 0, -37)), i);
  }
  camera(s, 'School', new Vector3(0, 0, -33), new Vector3(0, 6.8, -46));
}
