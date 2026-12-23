// El tendedero que el huésped ha visto en el suelo continúa tras las puertas del hotel.
import { Colors as C } from 'common/shared/Theme';
import { wings } from 'game/shared/story/Vigil';
import { chalk, fabric, gold, hoop, ink, ivory, neon, oval, poppy, shade } from './Porcelain';
import { camera, extend, tubes } from './SideRoom';
import type { Stage } from './Stage';

const enamel = Color3.fromRGB(172, 206, 198);
const pool = Color3.fromRGB(48, 78, 92);
const nickel = Enum.Material.Metal;

function washer(s: Stage, n: number) {
  s.box('Enamel', 0, 3.36, 0, 6.96, 6.72, 5.38, enamel, true, nickel);
  s.box('Lid', 0, 6.01, 2.71, 6.76, 1.12, 0.18, ivory);
  s.box('Coin', -1.64, 6.04, 2.82, 2.43, 0.32, 0.09, ink);
  const disc = s.at(new CFrame(0, 2.96, 2.74));
  oval(disc, 'Trim', CFrame.identity, new Vector3(4.72, 4.72, 0.51), shade, nickel);
  oval(disc, 'Glass', new CFrame(0, 0, 0.13), new Vector3(4.22, 4.22, 0.55), pool);
  const drum = disc.at(CFrame.Angles(0, 0, n * 0.79));
  oval(drum, 'Foam', new CFrame(0, -0.89, 0.36), new Vector3(2.74, 0.85, 0.135), enamel);
  oval(disc, 'Glint', new CFrame(1, 0.92, 0.37), new Vector3(0.67, 0.41, 0.14), chalk);
  s.box('Pilot', 1, 6, 2.84, 0.41, 0.19, 0.1, n === 0 ? poppy : C.butter, false, neon);
  oval(s, 'Dial', new CFrame(2.35, 6, 2.92), new Vector3(0.84, 0.84, 0.39), shade, nickel);
}

function wash(s: Stage, center: boolean) {
  for (let j = -2; j <= 2; j++) {
    const sheet = s.part(
      'Cotton',
      new CFrame(j * 1.33, 0, (math.abs(j) % 2) * 0.17).mul(CFrame.Angles(0, j % 2 !== 0 ? -0.13 : 0.13, 0)),
      new Vector3(1.41, 6.96 - 0.021 * j * j, 0.14),
      j % 2 === 0 ? chalk : ivory,
      false,
      fabric,
    );
    sheet.CastShadow = true;
  }
  for (const dir of [-1, 1]) {
    s.box('Pin', dir * 2.78, 3.59, 0, 0.27, 0.97, 0.53, gold);
  }
  if (!center) {
    return;
  }
  const key = s.detail('EvidenceHall', new CFrame(0, 0.62, 0.36).mul(CFrame.Angles(0, 0, -0.27)));
  hoop(key, 0.76, 0.22, gold, 14);
  key.box('Key', 0, -1.76, 0, 0.26, 2.2, 0.28, gold);
  for (const y of [-2.7, -2.17]) {
    key.box('Tooth', 0.35, y, 0, 0.79, 0.28, 0.28, gold);
  }
  const card = key.box('Tag', 1.46, -0.61, 0, 2.26, 1.14, 0.18, poppy);
  key.sign(card, wings.trunk, ivory, Enum.NormalId.Back);
}

export const hallSpacing = 24;
export const hallGap = 9.4;
export function laundry(room: Stage, paint: Color3) {
  const s = extend(room, 'Hall', {
    side: -1,
    wall: 9,
    span: 56,
    top: 12,
    spacing: hallSpacing,
    gap: hallGap,
    width: 76,
    depth: 54,
    height: 12,
    paint,
    lining: enamel,
    floor: ivory,
    material: Enum.Material.Marble,
  });
  tubes(s, 11.5, [8, 26, 42], 16, C.butter);
  for (let x = -6; x <= 6; x++) {
    s.box('Lino', 6 * x, 0.02, -27, 0.09, 0.03, 54, enamel);
  }
  for (let j = 1; j <= 8; j++) {
    s.box('Lino', 0, 0.02, -6 * j, 76, 0.03, 0.09, enamel);
  }
  for (const d of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      washer(
        s.at(new CFrame(35.24 * d, 0, -26 + 7.07 * i).mul(CFrame.Angles(0, (-d * math.pi) / 2, 0)), 'Drum'),
        i,
      );
    }
    const bench = s.at(new CFrame(d * 14, 0, -19));
    bench.box('Bench', 0, 1.92, 0, 3.6, 0.46, 14, gold, true, Enum.Material.Wood);
    for (const z of [-5.72, 5.72]) {
      bench.box('Legs', 0, 0.88, z, 3, 1.76, 0.28, pool, true);
    }
    for (let i = 0; i < 3; i++) {
      bench.box(
        'Fold',
        0.01 * i,
        2.37 + 0.45 * i,
        4.3,
        2.8,
        0.45,
        2.33,
        i === 1 ? poppy : chalk,
        false,
        fabric,
      );
    }
  }
  for (const z of [-48, -34]) {
    s.box('Line', 0, 9, z, 76, 0.085, 0.09, ink);
    for (let i = -2; i <= 2; i++) {
      const center = i === 0 && z === -48;
      if (i === 0 && !center) {
        continue;
      }
      wash(s.at(new CFrame(12 * i, 5.51, z).mul(CFrame.Angles(0, 0.088 * (i % 2), 0)), 'Sheet'), center);
    }
  }
  const light = s.box('Daylight', 0, 5, -53.8, 19.5, 8, 0.19, C.butter, false, neon);
  s.lamp(light, ivory, 20, 1.7, Enum.NormalId.Back);
  camera(s, 'Hall', new Vector3(0, 0, -32), new Vector3(0, 5.2, -48));
}
