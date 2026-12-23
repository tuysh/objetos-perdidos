import { eye } from './GlassEye';
import {
  chalk,
  copper,
  fabric,
  gold,
  hand,
  ink,
  ivory,
  joint,
  limb,
  neon,
  oval,
  shade,
  turn,
} from './Porcelain';
import type { Stage } from './Stage';
import { eclipse, wing } from './Wings';

const hem = Color3.fromRGB(236, 219, 172);

function robe(s: Stage) {
  oval(s, 'Chest', new CFrame(0, 10.8, 0), new Vector3(3.45, 3.75, 1.87), ivory, fabric);
  oval(s, 'Waist', new CFrame(0, 9.08, 0), new Vector3(2.45, 3.82, 1.62), chalk, fabric);
  oval(s, 'Tunic', new CFrame(0, 7.09, 0), new Vector3(3.13, 5.91, 2.11), ivory, fabric);
  oval(s, 'Underskirt', new CFrame(0, 5.88, 0), new Vector3(3.45, 3.47, 2.62), shade, fabric);
  for (let i = 0; i < 18; i++) {
    const angle = (i * turn) / 18;
    const pleat = s.at(CFrame.Angles(0, angle, 0));
    const h = 4.41 + 0.081 * math.cos(i * 3);
    const radius = 1.48 + 0.26 * math.cos(angle * 2 + math.pi);
    const a = new Vector3(0, 9.68, radius * 0.55);
    const b = new Vector3(0, h, radius);
    const tilt = math.atan2(b.Z - a.Z, a.Y - b.Y);
    const fall = new CFrame(a.Lerp(b, 0.5)).mul(CFrame.Angles(-tilt, 0, 0));
    pleat.part('Linen', fall, new Vector3(radius * 0.42, a.sub(b).Magnitude, 0.19), ivory, false, fabric);
    limb(pleat, 'Pleat', a, b, 0.61, i % 2 === 0 ? ivory : chalk, fabric);
    oval(pleat, 'Hem', new CFrame(b), new Vector3(0.79, 0.27, 0.59), hem, fabric);
    if (i % 3 === 0) {
      pleat.beam('Seam', a.add(new Vector3(0, 0, 0.302)), b.add(new Vector3(0, 0, 0.32)), 0.036, gold);
    }
  }
  oval(s, 'Girdle', new CFrame(0, 9.34, 0), new Vector3(2.73, 0.46, 2.42), gold);
  for (const side of [-1, 1]) {
    const shoulder = new Vector3(1.62 * side, 11.84, 0);
    const elbow = new Vector3(2.19 * side, 9.55, -0.14);
    const wrist = new Vector3(2.04 * side, 7.47, 0.71);
    limb(s, 'Sleeve', shoulder, elbow, 0.84, ivory, fabric);
    oval(s, 'Mantle', new CFrame(shoulder), new Vector3(1.23, 1.36, 1.08), chalk);
    limb(s, 'Forearm', elbow, wrist, 0.52, ivory);
    oval(s, 'Bangle', new CFrame(wrist), new Vector3(0.47, 0.21, 0.49), gold);
    hand(s.at(new CFrame(side * 2.04, 7.17, 0.75).mul(CFrame.Angles(0.12, 0, 0.079 * side))), side, 1.49);
    const hip = new Vector3(side * 0.66, 5.27, 0);
    const ankle = new Vector3(0.39 * side, 1.57, 0.31 * side);
    limb(s, 'Shin', hip, ankle, 0.62, ivory);
    limb(s, 'Foot', ankle, ankle.add(new Vector3(0, -0.79, 0.46)), 0.44, chalk);
    for (let i = 0; i < 5; i++) {
      const offset = side * (0.138 - i * 0.079);
      const toe = ankle.add(new Vector3(offset, -0.83 + 0.04 * i, 0.49 - 0.03 * i));
      limb(s, 'Toe', toe.add(new Vector3(0, 0.19, -0.12)), toe, 0.105, ivory);
    }
    const middle = new Vector3(side * 0.97, 11.23, 0.88);
    s.beam('Chain', shoulder.add(new Vector3(0, 0, 0.58)), middle, 0.063, gold);
    s.beam('Chain', middle, new Vector3(0, 10.52, 1.07), 0.063, gold);
  }
  for (let i = 0; i < 5; i++) {
    oval(
      s,
      'Pearl',
      new CFrame(0, 10.42 - i * 0.33, 1.076),
      new Vector3(0.18, 0.22, 0.15),
      i === 0 ? copper : gold,
    );
  }
}

export function sentinel(s: Stage) {
  eclipse(s.at(new CFrame(0, 14.22, -3.02), 'Eclipse'));
  const body = joint(s, CFrame.identity, 'Bearer');
  const cloth = body.at(CFrame.identity, 'Paper');
  robe(cloth);
  oval(cloth, 'Neck', new CFrame(0, 12.84, 0), new Vector3(1.04, 2.13, 1.01), ivory);
  const wings = [wing(s, -1), wing(s, 1)];
  const head = joint(s, new CFrame(0, 14.34, 0.2), 'Mask');
  oval(head, 'Porcelain', CFrame.identity, new Vector3(2.23, 3.27, 1.95), chalk);
  for (const side of [-1, 1]) {
    oval(head, 'Cheek', new CFrame(side * 0.64, -0.02, 0.535), new Vector3(0.84, 2.42, 0.765), ivory);
    for (let i = 0; i <= 3; i++) {
      const y = -0.7 - i * 0.26;
      const x = side * (0.39 - i * 0.051);
      const a = new Vector3(x, y, 0.97 - i * 0.104);
      const b = new Vector3(x + 0.06 * side, y - 0.24, 0.89 - i * 0.123);
      head.beam('Crack', a, b, 0.047, i % 2 === 0 ? ink : gold);
    }
    const tear = new Vector3(side * 0.41, -2.49, 0.775);
    head.beam('Lacrimal', new Vector3(side * 0.41, -0.68, 0.986), tear, 0.053, copper);
    oval(head, 'Drop', new CFrame(tear), new Vector3(0.14, 0.38, 0.14), ink);
  }
  const lens = head.at(new CFrame(0, 0.09, 0.975).mul(CFrame.Angles(0, 0, math.pi / 2)));
  const gaze = eye(lens, 0.624, ivory, true);
  const glow = s.box('Aura', 0, 13.17, 1.36, 0.17, 0.18, 0.15, shade, false, neon);
  glow.Transparency = 1;
  s.lamp(glow, ivory, 20, 0.84);
  return { body, wings, head, lens, gaze };
}
