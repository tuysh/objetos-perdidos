// Las mismas puntadas de la máscara ahora cierran un vestido de domingo.
import * as LP from 'common/shared/LowPoly';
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
  lining,
  oval,
  poppy,
  shade,
  turn,
} from './Porcelain';
import type { Stage } from './Stage';

const veil = Color3.fromRGB(226, 220, 209);
const milk = Color3.fromRGB(254, 244, 224);
const cloth = Color3.fromRGB(172, 171, 177);
const ribbon = Color3.fromRGB(95, 48, 59);

function dress(s: Stage) {
  const rings = [
    [0.29, 3.47, 1.24, 3.24],
    [1.24, 3.24, 3.43, 2.57],
    [3.43, 2.57, 5.58, 1.12],
  ];
  for (const [low, r, high, waist] of rings) {
    LP.frustum(
      s.cf.mul(new CFrame(0, (high + low) / 2, 0)),
      18,
      r,
      waist,
      high - low,
      s.props('Underskirt', veil, fabric),
    );
  }
  for (let i = 0; i < 28; i++) {
    const a = (turn * i) / 28;
    const around = s.at(CFrame.Angles(0, a, 0));
    const fullness = 0.14 * math.sin(9 * a);
    const length = 0.11 * math.cos(8 * a);
    const A = new Vector3(0, 5.48, 1.17);
    const B = new Vector3(0, 3.43, 2.53 + fullness);
    const C = new Vector3(0, 0.66 + length, 3.4 + fullness);
    const tint = i % 3 === 0 ? veil : milk;
    limb(around, 'Gather', A, B, 0.39, tint, fabric);
    limb(around, 'Pleat', B, C, 0.41, tint, fabric);
    const hem = new CFrame(0, 0.72 + length, 3.49);
    around.part('Ribbon', hem, new Vector3(0.87, 0.066, 0.254), ribbon, false, fabric);
    oval(around, 'Lace', new CFrame(0, 0.51 + length, 3.42), new Vector3(0.91, 0.47, 0.37), ivory, fabric);
    oval(around, 'Eyelet', new CFrame(0, 0.48 + length, 3.599), new Vector3(0.17, 0.139, 0.056), lining);
    const train = 1.7 + math.abs(math.sin(a * 2)) * 1.33;
    const radius = 3.73 - train * 0.305;
    oval(
      around,
      'Lappet',
      new CFrame(0, train, radius).mul(CFrame.Angles(-0.39, 0, 0)),
      new Vector3(0.81, 0.45, 0.25),
      cloth,
      fabric,
    );
    oval(around, 'Eyelet', new CFrame(0, train, radius + 0.13), new Vector3(0.127, 0.16, 0.075), ribbon);
  }
  oval(s, 'Petticoat', new CFrame(0, 0.32, 0), new Vector3(6.92, 0.52, 6.92), cloth, fabric);
}

function bodice(s: Stage) {
  oval(s, 'Bodice', new CFrame(0, 6.36, 0), new Vector3(2.69, 3.53, 2.18), veil, fabric);
  oval(s, 'Sash', new CFrame(0, 5.51, 0), new Vector3(2.71, 0.6, 2.36), ribbon, fabric);
  oval(s, 'Neck', new CFrame(0, 8.2, 0), new Vector3(1.02, 2.17, 1.02), ivory);
  for (let i = 0; i < 14; i++) {
    const around = s.at(CFrame.Angles(0, (turn * i) / 14, 0));
    oval(
      around,
      'Ruff',
      new CFrame(0, 7.95, 0.66).mul(CFrame.Angles(0.64, 0, 0)),
      new Vector3(0.61, 1.16, 0.36),
      chalk,
      fabric,
    );
  }
  for (let i = 0; i < 5; i++) {
    const y = 7.41 - i * 0.33;
    const z = 1.12 - 0.095 * (y - 6.48) ** 2;
    oval(s, 'Button', new CFrame(0, y, z), new Vector3(0.16, 0.16, 0.13), copper);
    for (const side of [-1, 1]) {
      s.beam(
        'CrossStitch',
        new Vector3(side * 0.16, y, z),
        new Vector3(side * 0.52, y - 0.27, z - 0.04),
        0.056,
        gold,
      );
    }
  }
}

function sleeve(s: Stage, side: number) {
  const shoulder = new Vector3(1.35 * side, 7.41, 0);
  const elbow = new Vector3(1.96 * side, 5.81, 0.35);
  const wrist = new Vector3(0.69 * side, 4.85, 1.71);
  limb(s, 'LegOfMutton', shoulder, elbow, 1.24, veil, fabric);
  for (let i = 0; i < 7; i++) {
    const fold = new Vector3(side * (0.52 * math.cos(i * 0.79)), 0, 0.51 * math.sin(i * 0.79));
    limb(s, 'Puff', shoulder.add(fold), elbow.add(fold.mul(0.59)), 0.41, ivory, fabric);
  }
  limb(s, 'Glove', elbow, wrist, 0.62, ivory, fabric);
  const cuff = s.at(CFrame.lookAt(wrist, elbow));
  for (let i = 0; i < 9; i++) {
    const knot = cuff.at(CFrame.Angles(0, 0, (i * turn) / 9));
    oval(knot, 'Cuff', new CFrame(0, 0.34, 0.08), new Vector3(0.34, 0.26, 0.53), chalk, fabric);
  }
  const palm = s.at(
    new CFrame(side * 0.41, 4.67, 2 + side * 0.18).mul(CFrame.Angles(-0.36, 0, -side * 0.94)),
  );
  hand(palm, side, 0.92);
}

function daisy(s: Stage) {
  oval(s, 'Calyx', new CFrame(0, 0, -0.29), new Vector3(3.1, 3.03, 2.42), lining);
  for (let i = 0; i < 22; i++) {
    const base = s.at(CFrame.Angles(0, 0, (turn * i) / 22));
    const length = 2.06 + 0.32 * math.sin(7.4 * i);
    const tint = i % 2 === 0 ? ivory : veil;
    const tilt = new CFrame(0, 2.04, 0).mul(CFrame.Angles(0.28 * math.cos(i * 3), 0, 0.076 * math.sin(i)));
    oval(base, 'RayFloret', tilt, new Vector3(0.76, length, 0.29), tint, fabric);
    oval(base, 'Midrib', tilt.mul(new CFrame(0, 0, 0.116)), new Vector3(0.049, length * 0.73, 0.065), shade);
    const petal = base.at(CFrame.Angles(0, 0, math.pi / 22));
    oval(
      petal,
      'Petal',
      new CFrame(0, 1.64, 0.37).mul(CFrame.Angles(0.24, 0, 0.041)),
      new Vector3(0.59, 1.58 + 0.32 * math.cos(i * 7), 0.24),
      chalk,
      fabric,
    );
    oval(base, 'Pollen', new CFrame(0, 1.41, 0.69), new Vector3(0.23, 0.34, 0.28), gold);
  }
  oval(s, 'Seed', new CFrame(0, 0, 0.41), new Vector3(3.26, 2.85, 1.18), ink);
  for (const side of [-1, 1]) {
    const a = new Vector3(1.07 * side, -0.48, 1.42);
    const b = new Vector3(0.89 * side, -1.89, 1.17);
    limb(s, 'Root', a, b, 0.086, copper);
    oval(s, 'RedDrop', new CFrame(b), new Vector3(0.16, 0.32, 0.16), poppy);
  }
}

export function gardener(s: Stage) {
  const body = joint(s, CFrame.identity, 'Sitter');
  const dressForm = body.at(CFrame.identity, 'Paper');
  dress(dressForm);
  bodice(dressForm);
  for (const side of [-1, 1]) {
    sleeve(dressForm, side);
  }
  const head = joint(s, new CFrame(0, 10.49, 0.21), 'Daisy');
  daisy(head.at(CFrame.identity, 'Paper'));
  const lens = head.at(new CFrame(0, 0, 0.95));
  const gaze = eye(lens, 1, Color3.fromRGB(166, 93, 87), false);
  return { body, head, lens, gaze, wings: [] as Stage[] };
}
