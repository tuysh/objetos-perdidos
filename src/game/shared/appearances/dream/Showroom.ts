// Al contar los maniquíes desde el trípode hay una persona de más.
import { Colors as C } from 'common/shared/Theme';
import { chalk, fabric, gold, hoop, ink, ivory, limb, neon, oval, poppy, shade } from './Porcelain';
import { camera, extend, tubes } from './SideRoom';
import type { Stage } from './Stage';

const damask = Color3.fromRGB(156, 86, 104);
const burgundy = Color3.fromRGB(82, 38, 65);
const shell = Color3.fromRGB(244, 188, 177);
const glass = Color3.fromRGB(98, 143, 151);

function dress(s: Stage, bride: boolean) {
  oval(s, 'Bodice', new CFrame(0, 5.26, 0), new Vector3(2.21, 2.69, 1.41), ivory, fabric);
  oval(s, 'Hip', new CFrame(0, 3.12, 0), new Vector3(2.36, 2.66, 1.73), chalk, fabric);
  for (const d of [-1, 1]) {
    const shoulder = new Vector3(d * 1.03, 6.11, 0);
    const elbow = new Vector3(d * 1.42, 4.77, 0.27);
    const wrist = bride ? new Vector3(0, 4.1 + d * 0.16, 1.06) : new Vector3(d * 1.63, 3.21, 0.52);
    limb(s, 'Sleeve', shoulder, elbow, 0.74, ivory);
    limb(s, 'Arm', elbow, wrist, 0.4, shade);
    oval(s, 'Hand', new CFrame(wrist), new Vector3(0.48, 0.58, 0.29), ivory);
    oval(s, 'Puff', new CFrame(shoulder), new Vector3(1.12, 1.13, 1.01), chalk, fabric);
  }
  for (let i = 0; i < 5; i++) {
    oval(s, 'Button', new CFrame(0, 4.91 + i * 0.27, 0.69), new Vector3(0.13, 0.132, 0.14), gold);
  }
  for (let i = 0; i < 10; i++) {
    const side = s.at(CFrame.Angles(0, (math.pi * i) / 5, 0));
    const pos = new CFrame(0, 1.91, 1.26).mul(CFrame.Angles(-0.32, 0, 0));
    oval(side, 'Pleat', pos, new Vector3(1.62, 4.51, 1.25), i % 2 === 0 ? ivory : chalk, fabric);
  }
  oval(s, 'Sash', new CFrame(0, 4.39, 0), new Vector3(1.96, 0.44, 1.47), bride ? poppy : shell, fabric);
  oval(s, 'Neck', new CFrame(0, 6.76, 0), new Vector3(0.67, 1.41, 0.72), shade);
  oval(s, 'Mask', new CFrame(0, 7.86, 0), new Vector3(1.73, 2.26, 1.74), bride ? ink : ivory);
  oval(s, 'Veil', new CFrame(0, 6.49, -0.94), new Vector3(3.61, 5.56, 1.64), chalk, fabric).Transparency =
    0.36;
  if (bride) {
    for (let i = 0; i < 16; i++) {
      const pleat = s.at(CFrame.Angles(0, (i * math.pi) / 8, 0));
      oval(pleat, 'Hem', new CFrame(0, 0.22, 1.92), new Vector3(0.92, 0.66, 1.22), ivory, fabric);
      oval(pleat, 'Pearl', new CFrame(0, 0.49, 2.39), new Vector3(0.14, 0.18, 0.12), gold);
    }
    oval(s, 'Eye', new CFrame(0, 7.96, 0.72), new Vector3(1.49, 0.75, 0.66), ivory, neon);
    oval(s, 'Iris', new CFrame(0, 7.96, 1.02), new Vector3(0.69, 0.7, 0.24), glass);
    oval(s, 'Pupil', new CFrame(0, 7.96, 1.16), new Vector3(0.47, 0.56, 0.17), ink);
    oval(s, 'Gleam', new CFrame(0.1, 8.09, 1.25), new Vector3(0.18, 0.18, 0.14), chalk, neon);
    for (let i = -4; i <= 4; i++) {
      const fold = s.at(new CFrame(0, 7.89, 0).mul(CFrame.Angles(0, 0, i * 0.51)));
      oval(fold, 'Blossom', new CFrame(0, 1.28, 0), new Vector3(0.67, 1.28, 0.94), chalk, fabric);
    }
  }
}

function fittings(s: Stage) {
  for (const d of [-1, 1]) {
    const wall = s.at(new CFrame(d * 32.6, 0, -33).mul(CFrame.Angles(0, (-d * math.pi) / 2, 0)));
    for (let i = -2; i <= 2; i++) {
      const panel = wall.at(new CFrame(i * 12, 0, 0));
      panel.box('Frame', 0, 6.21, 0, 9.21, 11.63, 0.76, gold, true);
      panel.box('Mirror', 0, 6.21, 0.44, 8.62, 11.07, 0.19, glass).Reflectance = 0.21;
      for (const k of [-1, 1]) {
        panel.box('Strip', k * 4.34, 6.21, 0.56, 0.22, 10.98, 0.29, shell, false, neon);
      }
      if (i % 2 === 0) {
        const pedestal = panel.at(new CFrame(0, 0, 5.4));
        oval(pedestal, 'Base', new CFrame(0, 0.27, 0), new Vector3(7.56, 1.1, 7.56), burgundy);
        dress(pedestal.at(new CFrame(0, 0.86, 0), 'Doll'), false);
      }
    }
    const seat = s.at(new CFrame(12.7 * d, 0, -24));
    seat.box('Cushion', 0, 1.79, 0, 4.27, 1.17, 16.7, shell, true, fabric);
    seat.box('Skirt', 0, 0.68, 0, 3.68, 1.36, 15.81, burgundy, true);
    seat.box('Braid', 0, 1.16, 0, 4.36, 0.13, 16.92, gold);
  }
}

export function showroom(room: Stage, paint: Color3) {
  const s = extend(room, 'Gallery', {
    side: 1,
    wall: 35,
    span: 58,
    z: -16,
    top: 29,
    spacing: 16,
    gap: 12,
    width: 66,
    depth: 66,
    height: 14,
    paint,
    lining: damask,
    floor: ivory,
    material: Enum.Material.Marble,
  });
  tubes(s, 13.44, [10, 32, 53], 18, C.pink);
  fittings(s);
  s.box('Velvet', 0, 0.05, -32, 10, 0.064, 64, burgundy, false, fabric);
  for (const d of [-1, 1]) {
    s.box('Pipe', 4.87 * d, 0.097, -32, 0.11, 0.04, 64, gold);
  }
  for (let j = -8; j <= 8; j++) {
    oval(
      s,
      'Backdrop',
      new CFrame(j * 3.18, 7, -65.39),
      new Vector3(3.87, 27, 3.19),
      j % 2 === 0 ? burgundy : damask,
      fabric,
    );
  }
  const dais = s.at(new CFrame(0, 0, -56));
  dais.box('Podium', 0, 0.54, 0, 18, 1.08, 9, damask, true);
  dais.box('Edge', 0, 0.87, 4.52, 18.12, 0.11, 0.12, gold);
  hoop(dais.at(new CFrame(0, 6.44, -3.37)), 5.97, 0.39, gold, 32);
  const light = dais.box('Spot', 0, 13.71, 2, 5.76, 0.54, 3.18, ivory, false, neon);
  dais.lamp(light, C.peach, 21, 2, Enum.NormalId.Bottom);
  dress(dais.detail('EvidenceGallery', new CFrame(0, 1.11, 0)), true);
  camera(s, 'Gallery', new Vector3(0, 0, -38), new Vector3(0, 6.17, -56));
}
