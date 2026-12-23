import { chalk, copper, gold, ivory, lining, shade } from '../Porcelain';
import type { Ring, Surface } from './Surface';

const porcelain = Color3.fromRGB(241, 227, 202);
const nailBed = Color3.fromRGB(202, 154, 137);

function phalanges(m: Surface, cf: CFrame, side: number, held: boolean) {
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.147 * side;
    const length = (held ? 0.92 : 1.36) * [0.92, 1, 0.93, 0.73][i];
    const width = (i === 3 ? 0.79 : 1) * 0.083;
    const curl = held ? 0.26 : 0.17 + 0.13 * i;
    const point = (t: number) =>
      cf.mul(
        new Vector3(
          x * (1 + t * 0.31) - side * 0.048 * t * t,
          -0.27 - t * length,
          0.052 * math.sin(4 * t) - curl * t * t * t,
        ),
      );
    const rings: Ring[] = [];
    for (const [t, w] of [
      [0, 1.09],
      [0.19, 0.96],
      [0.36, 0.92],
      [0.45, 1.06],
      [0.56, 0.83],
      [0.73, 0.79],
      [0.8, 0.88],
      [0.91, 0.73],
      [0.98, 0.54],
      [1, 0.08],
    ]) {
      rings.push([point(t), w * width, w * width * 0.89]);
    }
    m.tube('Finger', rings, 8, porcelain, cf.ZVector);
    const p = point(0.87);
    const axis = point(0.97).sub(point(0.8)).Unit;
    const normal = axis.Cross(cf.XVector).Unit;
    const root = p.add(normal.mul(0.051));
    m.tube(
      'Nail',
      [
        [root.sub(axis.mul(0.087)), 0.01, 0.01],
        [root, 0.054, 0.017],
        [root.add(axis.mul(0.105)), 0.037, 0.012],
        [root.add(axis.mul(0.136)), 0.006, 0.006],
      ],
      6,
      nailBed,
      normal,
    );
    if (i === 2) {
      const knot = point(0.23);
      m.tube(
        'Ring',
        [
          [knot.sub(axis.mul(0.039)), 0.079],
          [knot, 0.097],
          [knot.add(axis.mul(0.044)), 0.072],
        ],
        10,
        gold,
        normal,
      );
    }
  }
}

function hand(m: Surface, cf: CFrame, side: number, held: boolean) {
  m.profile(
    'Palm',
    [
      [-0.439, 0.09, 0.05],
      [-0.36, 0.273, 0.117],
      [-0.24, 0.325, 0.142],
      [-0.06, 0.313, 0.174],
      [0.17, 0.23, 0.157],
      [0.34, 0.175, 0.144],
      [0.46, 0.13, 0.129],
    ],
    12,
    porcelain,
    cf,
  );
  const thumb: Ring[] = [];
  for (const [x, y, z, r] of [
    [-0.12, 0.14, -0.04, 0.139],
    [-0.21, 0, -0.084, 0.14],
    [-0.34, -0.1, -0.08, 0.108],
    [-0.387, -0.24, -0.101, 0.096],
    [-0.395, -0.31, -0.106, 0.113],
    [-0.42, -0.47, -0.169, 0.078],
    [-0.407, -0.535, -0.188, 0.017],
  ]) {
    thumb.push([cf.mul(new Vector3(x * side, y, z)), r]);
  }
  m.tube('Thumb', thumb, 9, porcelain, cf.ZVector);
  phalanges(m, cf, side, held);
  for (const x of [-0.15, 0, 0.15]) {
    m.tube(
      'Tendon',
      [
        [cf.mul(new Vector3(x, -0.25, 0.122)), 0.018],
        [cf.mul(new Vector3(x * 0.61, -0.08, 0.173)), 0.025],
        [cf.mul(new Vector3(x * 0.42, 0.26, 0.133)), 0.008],
      ],
      5,
      ivory,
      cf.ZVector,
    );
  }
  const mark = cf.mul(new Vector3(0, -0.067, 0.172));
  m.bead('Breach', mark, 0.074, copper, 0.112);
  m.bead('Splinter', mark.add(cf.ZVector.mul(0.054)), 0.037, gold, 0.068);
}

export function legs(m: Surface, side: number) {
  const foot = new CFrame(side * 0.396, 1.42, 0.27 * side).mul(
    CFrame.Angles(0.07, side * 0.13, -0.09 * side),
  );
  m.profile(
    'Ankle',
    [
      [-0.83, 0.094, 0.031, 0.511],
      [-0.71, 0.238, 0.175, 0.457],
      [-0.57, 0.234, 0.213, 0.36],
      [-0.26, 0.181, 0.26, 0.235],
      [-0.11, 0.172, 0.29, 0.08],
      [0.028, 0.2, 0.28, -0.023],
      [0.19, 0.199, 0.235],
      [0.36, 0.159, 0.182],
      [0.76, 0.183, 0.196],
      [1.42, 0.292, 0.31, -0.042],
      [1.97, 0.303, 0.336, -0.099],
      [2.54, 0.244, 0.285],
      [3.07, 0.324, 0.291, 0.133],
      [3.25, 0.369, 0.357, 0.1],
      [4.14, 0.421, 0.48],
    ],
    14,
    ivory,
    foot,
  );
  for (let i = 0; i < 5; i++) {
    const toe = foot.mul(new CFrame((i - 2) * 0.09 * side, -0.72 + 0.035 * i, 0.486 - 0.026 * i));
    m.profile(
      'Toe',
      [
        [-0.201, 0.011, 0.016, 0.094],
        [-0.172, 0.052, 0.076, 0.059],
        [-0.115, 0.057, 0.088, 0.032],
        [0.013, 0.064, 0.112],
        [0.093, 0.046, 0.07],
      ],
      7,
      porcelain,
      toe,
    );
  }
}

export function arm(m: Surface, side: number, held: boolean) {
  const elbow = held ? new Vector3(1.91 * side, 5.77, 0.45) : new Vector3(side * 2.11, 9.62, -0.11);
  const frame = held
    ? new CFrame(0.421 * side, 4.695, 2.055 + side * 0.204).mul(CFrame.Angles(-0.41, 0.08, -0.94 * side))
    : new CFrame(2.099 * side, 7.22, 0.741).mul(CFrame.Angles(-0.17, 0.12, 0.091 * side));
  const wrist = frame.mul(new Vector3(0, 0.34, 0));
  const shoulder = held ? new Vector3(1.275 * side, 7.46, 0) : new Vector3(1.397 * side, 11.74, 0);
  const path: Ring[] = [];
  for (const [u, r] of [
    [-0.09, 0.05],
    [0, 0.428],
    [0.13, 0.461],
    [0.31, 0.404],
    [0.58, 0.32],
    [0.87, 0.255],
    [1, 0.272],
  ]) {
    path.push([shoulder.Lerp(elbow, u), r, r * 1.04]);
  }
  for (const [u, r] of [
    [0.12, 0.274],
    [0.24, 0.296],
    [0.49, 0.239],
    [0.77, 0.161],
    [0.901, 0.153],
    [0.976, 0.179],
    [1.07, 0.162],
  ]) {
    path.push([elbow.Lerp(wrist, u), r, r * 0.91]);
  }
  m.tube('Arm', path, 12, ivory);
  hand(m, frame, side, held);
  if (held) {
    m.tube(
      'Cuff',
      [
        [wrist.Lerp(elbow, 0.186), 0.19],
        [wrist.Lerp(elbow, 0.097), 0.295],
        [wrist, 0.348],
      ],
      16,
      chalk,
    );
    for (let i = 0; i < 9; i++) {
      const cf = frame.mul(CFrame.Angles(0, (math.pi * i * 2) / 9, 0));
      m.bead('Lace', cf.mul(new Vector3(0, 0.29, 0.29)), 0.123, shade, 0.145);
    }
  } else {
    m.tube(
      'Bangle',
      [
        [wrist.Lerp(elbow, -0.012), 0.18],
        [wrist.Lerp(elbow, 0.027), 0.221],
        [wrist.Lerp(elbow, 0.052), 0.175],
      ],
      18,
      gold,
    );
    m.bead('Clasp', wrist.add(new Vector3(0, 0.054, 0.189)), 0.068, lining);
  }
}
