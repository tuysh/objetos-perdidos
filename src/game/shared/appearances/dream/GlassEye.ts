// El frente de todas las figuras mira a +Z. El iris se mueve dentro de la cuenca.
// Los dos brillos se quedan en la córnea, por delante de la pupila móvil.
import { chalk, copper, gold, ink, ivory, joint, limb, neon, oval, shade, turn } from './Porcelain';
import type { Stage } from './Stage';

const pupil = Color3.fromRGB(6, 5, 12);
const deep = Color3.fromRGB(19, 46, 55);
const pale = Color3.fromRGB(106, 151, 144);
const vein = Color3.fromRGB(183, 86, 81);
const wet = Color3.fromRGB(230, 154, 139);

function eyelid(s: Stage, side: number, tint: Color3, r: number) {
  const pivot = joint(s, CFrame.identity, 'Lid');
  const layer = pivot.at(CFrame.identity, 'Paper');
  const n = 14;
  function lip(t: number) {
    const arch = math.sqrt(math.max(0, 1 - t * t));
    return new Vector3(1.405 * t, 0.035 * t + side * (0.065 + 0.72 * arch), 0.24 + 0.51 * arch).mul(r);
  }
  for (let i = 0; i < n; i++) {
    const a = lip((2 * i) / n - 1);
    const b = lip((2 * (i + 1)) / n - 1);
    const t = (2 * i + 1) / n - 1;
    const v = math.sqrt(1 - t * t);
    const edge = a.Lerp(b, 0.5);
    const fold = edge.add(new Vector3(0, side * v * 0.56, -0.53 * v).mul(r));
    const cf = CFrame.lookAt(edge.Lerp(fold, 0.5), fold);
    oval(
      layer,
      'LidSkin',
      cf,
      new Vector3(0.359, 0.259, 0.86 * v + 0.13).mul(r),
      tint.Lerp(ink, 0.18 * (1 - v)),
    );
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

export function eye(s: Stage, r: number, lid: Color3, amber: boolean) {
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
  for (const dir of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const a = new Vector3(1.26 * dir, 0.19 * i, 0.191).mul(r);
      const b = new Vector3(1.12 * dir, 0.22 * i - 0.035, 0.26).mul(r);
      const c = new Vector3(0.94 * dir, 0.31 * i + 0.022, 0.316).mul(r);
      s.beam('Vein', a, b, 0.015 * r, vein);
      s.beam('Capillary', b, c, 0.012 * r, vein);
    }
  }
  const iris = joint(s, new CFrame(0, 0, 0.38 * r), 'Iris');
  const paper = iris.at(CFrame.identity, 'Paper');
  disc(paper, 'Limbus', 0, 0, 0, 1.63, 1.63, 0.18, ink);
  disc(paper, 'Pigment', 0, 0, 0.054, 1.51, 1.51, 0.144, amber ? copper : deep);
  for (let i = 0; i < 50; i++) {
    const t = (i * turn) / 50 + 0.033 * math.sin(12 * i);
    const fine = i % 3 === 0;
    const tint = amber ? gold : pale;
    const ray = CFrame.Angles(0, 0, t).mul(new CFrame(0, (0.55 + 0.05 * math.sin(1.88 * i)) * r, 0.139 * r));
    oval(
      paper,
      'Fiber',
      ray,
      new Vector3(fine ? 0.036 : 0.067, 0.31 + 0.11 * math.sin(i * 7.85), 0.041).mul(r),
      tint.Lerp(ink, 0.23 + (0.4 * (i % 4)) / 3),
    );
  }
  disc(paper, 'InnerRing', 0, 0, 0.077, 1.07, 1.07, 0.091, amber ? gold : shade);
  const aperture = disc(iris, 'Pupil', 0, 0, 0.17, 0.93, 0.93, 0.16, pupil);
  for (const [x, y, w] of [
    [-0.27, 0.336, 0.186],
    [-0.095, 0.43, 0.073],
    [0.48, -0.3, 0.046],
  ]) {
    oval(s, 'Catchlight', new CFrame(x * r, y * r, 0.669 * r), new Vector3(w, w, 0.048).mul(r), chalk, neon);
  }
  const lids = [-1, 1].map((side) => eyelid(s, side, lid, r));
  return { iris, aperture, lids, r };
}

export type GlassEye = ReturnType<typeof eye>;
