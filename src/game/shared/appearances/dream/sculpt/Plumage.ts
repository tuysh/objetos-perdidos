import { chalk, copper, gold, ink, ivory, shade, turn } from '../Porcelain';
import { type Ring, Surface } from './Surface';

const down = Color3.fromRGB(216, 217, 221);
const ochre = Color3.fromRGB(235, 207, 139);
const frost = Color3.fromRGB(233, 237, 242);

// La médula curva sostiene dos barbas desiguales. Las muescas interrumpen
// la silueta solo en las plumas más largas.
function feather(
  m: Surface,
  start: Vector3,
  tip: Vector3,
  dir: number,
  width: number,
  tint: Color3,
  n: number,
  outer: boolean,
) {
  const up = tip.sub(start).Unit;
  const lateral = up.Cross(Vector3.zAxis).Unit;
  const face = lateral.Cross(up);
  function axis(t: number) {
    const curve = math.sin(t * math.pi);
    return start
      .Lerp(tip, t)
      .add(lateral.mul(dir * curve * width * 0.35))
      .add(face.mul(curve * 0.26));
  }
  m.grid(outer ? 'Flight' : 'Covert', 8, outer ? 20 : 10, tint, (u, t) => {
    const edge = math.sin(u * turn);
    const front = math.cos(u * turn);
    const point = math.max(0.008, math.sin(t * math.pi));
    const blade = point ** (outer ? 0.68 : 0.47) * (1.34 - 0.69 * t);
    const torn = outer && t > 0.52 && (math.round(t * 20) * 3 + n) % 7 === 0;
    const notch = torn && edge * dir > 0 ? 0.59 : 1;
    const x = edge * blade * width * notch * (1 - 0.18 * edge * dir);
    const z = blade * (front * 0.109 - edge * edge * 0.139);
    return axis(t).add(lateral.mul(x)).add(face.mul(z));
  });
  if (outer) {
    const path: Ring[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = 0.25 + k * 0.087;
      path.push([axis(t).add(face.mul(0.121 * math.sin(t * math.pi) ** 0.5)), 0.042 * (1 - t) + 0.008]);
    }
    m.tube('Rachis', path, 5, ochre);
    for (let j = 1; j <= 3; j++) {
      const t = j * 0.106 + 0.285;
      const a = axis(t).add(face.mul(0.134));
      const b = axis(t + 0.107)
        .add(lateral.mul(dir * width * 0.575))
        .add(face.mul(0.044));
      m.tube(
        'Barb',
        [
          [a, 0.012],
          [a.Lerp(b, 0.65).add(face.mul(0.025)), 0.021],
          [b, 0.008],
        ],
        4,
        ivory,
      );
    }
  }
}

export function flight(side: number) {
  const m = new Surface();
  const p = (x: number, y: number, z: number) => new Vector3(side * x, y, z);
  m.tube(
    'Mantle',
    [
      [p(-0.36, -0.26, 0), 0.21],
      [p(0.41, 0.23, 0.07), 0.856],
      [p(1.97, 1.16, 0.095), 0.913],
      [p(2.76, 2.43, -0.071), 0.763],
      [p(3.74, 4.41, -0.46), 0.114],
    ],
    14,
    ivory,
  );
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const a = p(3.04 - 2.82 * t, 3.86 - 4.41 * t, -0.68 + 0.48 * t);
    const b = p(
      7.349 + 1.438 * math.sin(t * 4.79) - 5.19 * t * t,
      9.42 - 13.86 * t + 1.46 * t * t,
      -1.48 + 1.645 * t,
    );
    feather(m, a, b, side, 0.994 - 0.404 * t, (i % 2 === 0 ? chalk : frost).Lerp(shade, t * 0.21), i, true);
  }
  for (let row = 0; row < 3; row++) {
    const count = 11 - row;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const a = p(2.146 - 2.09 * t, 1.93 - 2.053 * t, 0.071 + row * 0.254);
      const b = p(
        (5.273 - 3.37 * t + 1.49 * math.sin(3.91 * t)) * (1 - row * 0.127),
        6.87 - 10.34 * t + row * (2.91 * t - 1.429),
        0.091 + 0.204 * row,
      );
      const tint = (row % 2 === 0 ? ivory : down).Lerp(chalk, 0.24 * math.cos(9 * i) + 0.3);
      feather(m, a, b, side, 0.919 - row * 0.146, tint, i, false);
    }
  }
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const pt = p(0.77 + 2.061 * t, 0.18 + 2.514 * t * t, 1.12 - 0.24 * t);
    m.bead('QuillSeal', pt, 0.148, gold, 0.185);
    m.bead('Seed', pt.add(new Vector3(0, 0, 0.097)), 0.093, i === 0 ? copper : ink, 0.123);
  }
  return m;
}

export function corolla() {
  const m = new Surface();
  m.profile(
    'Seedhead',
    [
      [-1.47, 0.26, 0.28],
      [-1.28, 0.991, 0.71],
      [-0.84, 1.36, 1.06],
      [0, 1.62, 1.18],
      [0.96, 1.289, 1.021],
      [1.33, 0.869, 0.61],
      [1.46, 0.18, 0.24],
    ],
    24,
    ink,
    new CFrame(0, 0, -0.11),
  );
  for (let tier = 0; tier < 2; tier++) {
    const count = 21 - tier * 3;
    for (let i = 0; i < count; i++) {
      const cf = CFrame.Angles(0, 0, (turn * (i + tier * 0.37)) / count + 0.029 * math.sin(i * 2));
      const length = 2.523 + math.sin(i * 5.47) * 0.206 - tier * 0.61;
      const bend = 0.44 * math.sin(i * 3.33) + tier * 0.12;
      const tint = tier === 1 ? chalk : ivory.Lerp(shade, 0.19 + 0.12 * math.cos(i));
      function surface(t: number, edge: number, front: number) {
        const bell = math.max(0.012, math.sin(t * math.pi)) ** 0.46;
        const x = edge * (0.28 + t * 0.27) * bell + t * t * math.cos(i * 7) * 0.18;
        const y = 0.89 + t * length - 0.083 * (1 - math.abs(edge)) * t ** 13;
        const z =
          0.17 +
          tier * 0.5 +
          front * bell * 0.061 +
          0.14 * edge * edge +
          0.175 * math.sin(3 * t) +
          t * t * bend;
        return cf.mul(new Vector3(x, y, z));
      }
      m.grid('Petal', 10, 11, tint, (u, t) => surface(t, math.sin(turn * u), math.cos(turn * u)));
      const vein: Ring[] = [];
      for (let k = 1; k < 7; k++) {
        vein.push([surface(k / 7, 0, 1.096), 0.028 - k * 0.003]);
      }
      m.tube('Vein', vein, 5, down);
    }
  }
  for (let i = 0; i < 31; i++) {
    const a = (turn * i) / 31;
    m.bead(
      'Anther',
      new Vector3(1.514 * math.sin(a), 1.291 * math.cos(a), 0.79),
      0.139,
      i % 3 === 0 ? ochre : gold,
      0.171,
    );
  }
  for (const side of [-1, 1]) {
    const b = new Vector3(side * 0.866, -1.836, 1.15);
    m.tube(
      'Tear',
      [
        [new Vector3(side * 1.07, -0.421, 1.27), 0.062],
        [new Vector3(side * 0.87, -0.961, 1.339), 0.057],
        [b, 0.026],
      ],
      8,
      copper,
    );
    m.bead('Tear', b, 0.094, copper, 0.178);
  }
  return m;
}
