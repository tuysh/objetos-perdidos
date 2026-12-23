import * as LP from 'common/shared/LowPoly';
import { chalk, gold, hoop, ink, ivory, joint, limb, lining, neon, oval, shade, turn } from './Porcelain';
import type { Stage } from './Stage';

const wax = Color3.fromRGB(249, 237, 181);
const pearl = Color3.fromRGB(219, 224, 235);
const penumbra = Color3.fromRGB(58, 53, 83);

// La sombra de la estrella no sigue la inclinación de la cara.
export function eclipse(s: Stage) {
  for (let i = 0; i < 4; i++) {
    const ray = s.at(CFrame.Angles(0, 0, (i * turn) / 4));
    const reach = i === 0 ? 11.7 : 9.25;
    const length = i === 2 ? 6.5 : reach;
    for (const side of [-1, 1]) {
      const props = ray.props('Umbra', ink);
      props.CastShadow = false;
      LP.triangle(
        ray.cf.Position,
        ray.cf.mul(new Vector3(2.65 * side, 2.32, 0)),
        ray.cf.mul(new Vector3(0, length, 0)),
        props,
      );
    }
    ray.box('Ray', 0, length * 0.5, 0.17, 0.044, length * 0.9, 0.05, gold, false, neon);
  }
  oval(s, 'Corona', new CFrame(0, 0, -0.16), new Vector3(8.5, 8.5, 0.18), penumbra).Transparency = 0.69;
  oval(s, 'BlackSun', CFrame.identity, new Vector3(6.74, 6.74, 0.32), ink).CastShadow = false;
  hoop(s.at(new CFrame(0, 0, 0.24)), 3.38, 0.071, wax, 32);
  hoop(s.at(new CFrame(0, 0, 0.26)), 2.68, 0.048, gold);
  for (let i = 0; i < 16; i++) {
    const point = s.at(CFrame.Angles(0, 0, (turn * i) / 16));
    point.box('Hour', 0, 2.96, 0.3, 0.033, i % 4 === 0 ? 0.57 : 0.22, 0.053, ivory, false, neon);
  }
}

function primary(s: Stage, a: Vector3, tip: Vector3, width: number, tint: Color3, side: number) {
  const length = tip.sub(a).Magnitude;
  const up = tip.sub(a).Unit;
  const across = up.Cross(Vector3.zAxis).Unit;
  const quill = s.at(CFrame.fromMatrix(a, across, up, across.Cross(up)));
  const vane = quill.props('Vane', tint);
  vane.CastShadow = false;
  LP.triangle(
    quill.cf.mul(new Vector3(-width * 0.49, length * 0.31, 0)),
    quill.cf.mul(new Vector3(width * 0.49, length * 0.31, 0)),
    quill.cf.mul(new Vector3(0, length, 0)),
    vane,
  );
  oval(quill, 'Plume', new CFrame(0, length * 0.32, 0), new Vector3(width, length * 0.71, 0.29), tint);
  const core = quill.box('Quill', 0, length * 0.51, 0.14, 0.052, length * 0.79, 0.069, wax, false, neon);
  core.CastShadow = false;
  for (let i = 0; i < 3; i++) {
    const y = length * (0.43 + i * 0.078);
    quill.beam(
      'Barb',
      new Vector3(0, y, 0.152),
      new Vector3(side * width * (0.32 - i * 0.037), y + 0.28, 0.127),
      0.027,
      pearl,
    ).CastShadow = false;
  }
}

// Cada ala se mueve en bloque desde el hombro. Las primarias terminan en punta.
// Las dos hileras de coberteras solapan la raíz como tejas.
export function wing(s: Stage, side: number) {
  const pivot = joint(s, new CFrame(side * 1.09, 11.61, -0.76), 'Wing');
  const arm = pivot.at(CFrame.identity, 'Paper');
  function point(x: number, y: number, z: number) {
    return new Vector3(x * side, y, z);
  }
  limb(arm, 'Shoulder', point(0, -0.61, 0), point(2.38, 1.1, 0), 1.86, shade);
  limb(arm, 'Elbow', point(1.88, 0.63, 0), point(3.91, 4.58, -0.36), 1.63, ivory);
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const root = point(3.28 - 2.9 * t, 3.24 - 4.04 * t, -0.49 + 0.41 * t);
    const tip = point(
      7.41 + 1.13 * math.sin(t * math.pi * 1.55) - 5.15 * t * t,
      8.94 - 13 * t + 1.48 * t * t,
      -1.54 + 1.9 * t,
    );
    const color = (i % 2 === 0 ? chalk : ivory).Lerp(shade, 0.23 * t);
    primary(arm, root, tip, 1.65 - 0.54 * t, color, side);
  }
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i <= 8 - row; i++) {
      const t = i / (8 - row);
      const root = point(1.89 - 1.76 * t, 1.29 - 1.71 * t, 0.18 + row * 0.41);
      const tip = point(
        4.25 - 1.03 * row + 1.13 * math.sin(math.pi * t) - 2.39 * t,
        6.41 - 9.38 * t - row * (1.75 - 2.44 * t),
        0.04 + row * 0.39,
      );
      const tint = row === 0 ? pearl.Lerp(shade, t * 0.54) : ivory.Lerp(wax, 0.47 * t);
      limb(arm, 'Covert', root, tip, 0.99 - 0.29 * t, tint);
    }
  }
  for (let i = 0; i < 5; i++) {
    const p = point(1.07 + 0.506 * i, 0.29 + i * i * 0.15, 0.96 - i * 0.083);
    oval(arm, 'GiltBead', new CFrame(p), new Vector3(0.21, 0.29, 0.17), i === 0 ? lining : gold);
  }
  return pivot;
}
