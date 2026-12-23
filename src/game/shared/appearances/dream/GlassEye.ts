// El frente de todas las figuras mira a +Z. El iris se mueve dentro de la cuenca.
// Los dos brillos se quedan en la córnea, por delante de la pupila móvil.
import { chalk, copper, gold, ink, ivory, joint, limb, neon, oval, shade, turn } from './Porcelain';
import type { Stage } from './Stage';
import { mantle } from './sculpt/Lids';

const pupil = Color3.fromRGB(6, 5, 12);
const deep = Color3.fromRGB(19, 46, 55);
const pale = Color3.fromRGB(106, 151, 144);
const vein = Color3.fromRGB(156, 62, 72);
const wet = Color3.fromRGB(230, 154, 139);

function eyelid(s: Stage, side: number, tint: Color3, r: number, small: boolean) {
  const pivot = joint(s, CFrame.identity, 'Lid');
  const layer = pivot.at(CFrame.identity, 'Paper');
  const n = small ? 6 : 14;
  for (let i = 0; i < n; i++) {
    const t = (2 * i + 1) / n - 1;
    const a = mantle(t - 1 / n, 0, side).mul(r);
    const b = mantle(t + 1 / n, 0, side).mul(r);
    const edge = a.Lerp(b, 0.5);
    const v = math.sqrt(1 - t * t);
    for (let fold = 0; fold < 2; fold++) {
      const root = mantle(t, fold * 0.5, side).mul(r);
      const tip = mantle(t, (fold + 1) * 0.5, side).mul(r);
      const cf = CFrame.lookAt(root.Lerp(tip, 0.5), tip);
      oval(
        layer,
        'LidSkin',
        cf,
        new Vector3(small ? 0.971 : 0.464, 0.285, 0.946 * v + 0.126).mul(r),
        tint.Lerp(ink, 0.18 * (1 - v)),
      );
    }
    limb(layer, 'Liner', a, b, 0.092 * r, ink);
    if (side > 0) {
      limb(
        layer,
        'Lash',
        edge,
        edge.add(new Vector3(t * 0.22, 0.07 + 0.19 * v, 0.21).mul(r)),
        0.034 * r,
        ink,
      );
    }
  }
  return pivot;
}

// Las ramas siguen la curvatura de la esclerótica y se afinan cerca del limbo.
function vessels(s: Stage, r: number, small: boolean) {
  const density = small ? 0 : 1;
  const steps = small ? 3 : 7;
  function point(x: number, y: number) {
    const h = math.max(0.002, 1 - (x / 1.36) ** 2 - (y / 0.885) ** 2);
    return new Vector3(x, y, 0.073 + 0.325 * math.sqrt(h)).mul(r);
  }
  for (const d of [-1, 1]) {
    for (let i = -density; i <= density; i++) {
      const phase = i + 2.21 * d;
      let previous = point(1.324 * d, 0.117 * i);
      for (let j = 1; j <= steps; j++) {
        const v = j / steps;
        const x = d * (1.324 - 0.51 * v);
        const y =
          i * (0.112 + 0.18 * v) + 0.027 * math.sin(7.2 * v + phase) + 0.012 * math.cos(3.1 * i + 19 * v);
        const endPoint = point(x, y);
        const tint = vein.Lerp(ivory, 0.27 + v * 0.39);
        s.beam('Vein', previous, endPoint, r * (small ? 0.023 : 0.012 - 0.008 * v), tint).CastShadow = false;
        if (!small && (j === 4 || j === 2)) {
          const side = j === 4 ? 1 : -1;
          const fork = point(x - 0.064 * d, y + 0.032 * side);
          const tip = point(x - 0.128 * d, y + 0.099 * side);
          s.beam('Capillary', endPoint, fork, 0.006 * r, tint).CastShadow = false;
          s.beam('Capillary', fork, tip, 0.004 * r, tint.Lerp(ivory, 0.31)).CastShadow = false;
        }
        previous = endPoint;
      }
    }
    oval(
      s,
      'Caruncle',
      new CFrame(new Vector3(1.289 * d, -0.037, 0.213).mul(r)),
      new Vector3(0.223, 0.149, 0.165).mul(r),
      wet,
    );
  }
}

export function eye(s: Stage, r: number, lid: Color3, amber: boolean, small = false) {
  function disc(
    parent: Stage,
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: Color3,
  ) {
    return oval(parent, name, new CFrame(x * r, y * r, z * r), new Vector3(w, h, d).mul(r), c);
  }
  disc(s, 'Orbit', 0, 0, -0.12, 3.02, 2.12, 0.71, ink);
  disc(s, 'TearDuct', 0, -0.035, -0.025, 2.91, 1.96, 0.69, wet);
  disc(s, 'Sclera', 0, 0, 0.07, 2.72, 1.77, 0.65, ivory);
  vessels(s, r, small);
  const iris = joint(s, new CFrame(0, 0, 0.38 * r), 'Iris');
  const paper = iris.at(CFrame.identity, 'Paper');
  disc(paper, 'Limbus', 0, 0, 0, 1.63, 1.63, 0.18, ink);
  disc(paper, 'Pigment', 0, 0, 0.054, 1.51, 1.51, 0.144, amber ? copper : deep);
  const strands = small ? 11 : 50;
  for (let i = 0; i < strands; i++) {
    const t = (i * turn) / strands + 0.033 * math.sin(12 * i);
    const width = i % 3 === 0 ? 0.036 : 0.067;
    const tint = amber ? gold : pale;
    const ray = CFrame.Angles(0, 0, t).mul(new CFrame(0, (0.55 + 0.05 * math.sin(1.88 * i)) * r, 0.139 * r));
    oval(
      paper,
      'Fiber',
      ray,
      new Vector3(small ? 0.108 : width, 0.31 + 0.11 * math.sin(i * 7.85), 0.041).mul(r),
      tint.Lerp(ink, 0.23 + (0.4 * (i % 4)) / 3),
    );
  }
  disc(paper, 'InnerRing', 0, 0, 0.077, 1.07, 1.07, 0.091, amber ? gold : shade);
  const aperture = disc(iris, 'Pupil', 0, 0, 0.17, 0.93, 0.93, 0.16, pupil);
  const coat = disc(s, 'Cornea', 0, 0, 0.433, 1.97, 1.68, 0.56, chalk);
  coat.Transparency = 0.953;
  coat.Reflectance = 0.078;
  coat.CastShadow = false;
  for (const [x, y, w] of [
    [-0.27, 0.336, 0.128],
    [-0.095, 0.43, 0.049],
    [0.48, -0.3, 0.046],
  ]) {
    oval(s, 'Catchlight', new CFrame(x * r, y * r, 0.713 * r), new Vector3(w, w, 0.048).mul(r), chalk, neon);
  }
  const lids = [-1, 1].map((side) => eyelid(s, side, lid, r, small));
  return { iris, aperture, lids, r };
}

export type GlassEye = ReturnType<typeof eye>;
