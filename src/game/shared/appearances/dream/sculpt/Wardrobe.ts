import { chalk, copper, gold, ink, ivory, shade, turn } from '../Porcelain';
import { arm, legs } from './Hands';
import { Surface } from './Surface';

const wool = Color3.fromRGB(224, 219, 212);
const satin = Color3.fromRGB(249, 235, 214);
const wine = Color3.fromRGB(98, 40, 49);

function hang(t: number, a: number, bell: boolean, trim: number) {
  const fall = 1 - t;
  const f = a * 15 + 0.58 * math.sin(a * 3) + 0.83 * t;
  const ripple = math.cos(f) + 0.41 * math.sin(2 * f + 0.99 * t);
  const fold = (0.054 + 0.101 * fall) * ripple;
  const flutter = fall * fall * (0.118 * math.cos(3 * a) + 0.072 * math.sin(8 * a + 0.4));
  const radius = bell ? 3.51 - 1.48 * t - 0.92 * t ** 4 : 1.82 - 0.741 * t;
  const drop = bell ? 0.27 + 5.36 * t : 4.35 + 5.21 * t;
  const r = radius + fold + trim;
  return new Vector3(math.sin(a) * r, drop + flutter, math.cos(a) * r * (bell ? 0.95 : 0.806) - fall * 0.19);
}

// Pliegues amplios en la falda de domingo. El bajo y cada cinta siguen el mismo vaivén.
export function skirt(bell: boolean) {
  const m = new Surface();
  const edge = bell ? wine : gold;
  m.grid('Linen', 108, 20, bell ? wool : ivory, (u, v) => hang(v, u * turn, bell, 0));
  for (const t of [0.034, 0.069, 0.917]) {
    m.grid('Braid', 108, 1, t === 0.034 ? edge : satin, (u, v) => hang(t + v * 0.012, u * turn, bell, 0.024));
  }
  for (const t of [0.03, 0.815]) {
    const scale = bell ? 28 : 17;
    m.grid('Lace', scale * 5, 4, chalk, (u, v) => {
      const a = u * turn;
      const lift = math.cos(scale * a);
      const start = t > 0.8 ? 0.82 + 0.087 * math.cos(4 * a) : t;
      const fall = start - (0.047 + 0.021 * lift) * (1 - v);
      return hang(fall, a, bell, 0.049 + 0.014 * math.cos(a * 2 * scale) + 0.09 * (1 - v));
    });
    if (bell) {
      for (let i = 0; i < scale; i++) {
        const a = (i * turn) / scale;
        const height = t > 0.8 ? 0.82 + 0.087 * math.cos(4 * a) : t;
        m.bead('Eyelet', hang(height - 0.036, a, bell, 0.117), 0.037, edge, 0.056);
      }
    }
  }
  // Interior en sombra para que la tela tenga grosor en contrapicado.
  m.grid(
    'Lining',
    108,
    1,
    shade,
    (u, v) => {
      const p = hang(-0.018, u * turn, bell, 0.131);
      return p.Lerp(new Vector3(0, 0.73 + p.Y, 0), v * 0.98);
    },
    true,
    true,
  );
  return m;
}

function sleeves(m: Surface, side: number, bell: boolean) {
  const shoulder = bell ? new Vector3(1.32 * side, 7.44, 0) : new Vector3(1.44 * side, 11.72, 0);
  const elbow = bell ? new Vector3(1.91 * side, 5.69, 0.46) : new Vector3(2.16 * side, 9.47, -0.08);
  const outward = shoulder.sub(elbow).Unit;
  const right = outward.Cross(Vector3.zAxis).Unit;
  const cf = CFrame.fromMatrix(elbow, right, outward);
  const length = shoulder.sub(elbow).Magnitude;
  m.grid('Sleeve', 32, 14, satin, (u, t) => {
    const a = u * turn;
    const body = math.sqrt(math.max(0.001, 1 - ((t - 0.49) / 0.516) ** 2));
    const puff = bell ? 0.64 : 0.412;
    const r = 0.13 + (1 - t) * 0.18 + puff * body * (0.887 + 0.147 * math.cos(8 * a + t));
    return cf.mul(new Vector3(math.sin(a) * r, t * (length + 0.37), math.cos(a) * r));
  });
  m.tube(
    'Trim',
    [
      [elbow, 0.321],
      [elbow.Lerp(shoulder, 0.042), 0.442],
      [elbow.Lerp(shoulder, 0.074), 0.475],
    ],
    18,
    bell ? wine : gold,
  );
}

function bodice(m: Surface, bell: boolean) {
  const waist = bell ? 5.52 : 9.43;
  const length = bell ? 0.828 : 1;
  const torso = new CFrame(0, waist, 0);
  const ratios = [
    [-0.25, 1.19, 0.93],
    [0.21, 1.116, 0.936],
    [1.09, 1.253, 0.951],
    [1.69, 1.479, 0.994],
    [2.12, 1.541, 0.947],
    [2.48, 1.664, 0.82],
    [2.71, 1.42, 0.698],
    [2.97, 0.71, 0.52],
    [3.16, 0.51, 0.443],
  ];
  m.profile(
    'Bodice',
    ratios.map(([y, x, z]): [number, number, number] => [y * length, x * length, z]),
    28,
    bell ? wool : chalk,
    torso,
  );
  m.profile(
    'Sash',
    [
      [-0.17, 1.331 * length, 1.067],
      [0.06, 1.25 * length, 1.051],
      [0.189, 1.223 * length, 1.035],
    ],
    36,
    bell ? wine : gold,
    torso,
  );
  m.profile(
    'Neck',
    [
      [2.81 * length, 0.55, 0.46],
      [3.21 * length, 0.421, 0.419],
      [3.879 * length, 0.472, 0.47],
      [4.55 * length, 0.59, 0.51],
    ],
    18,
    ivory,
    torso,
  );
  m.grid('Collar', 54, 5, bell ? ivory : satin, (u, v) => {
    const a = turn * u;
    const f = math.cos(a * 13);
    const r = 0.51 + (1 - v) * (0.82 + 0.077 * f);
    const y = 3.22 * length - (1 - v) * (0.51 + 0.53 * math.cos(a) ** 2 + f * 0.084);
    return torso.mul(new Vector3(math.sin(a) * r, y, math.cos(a) * r * 0.827));
  });
  for (let i = 0; i < 6; i++) {
    m.bead(
      'Button',
      torso.mul(new Vector3(0, (0.412 + 0.296 * i) * length, 0.995)),
      0.086,
      i === 5 ? copper : gold,
    );
    if (bell) {
      for (const d of [-1, 1]) {
        const at = (t: number) =>
          torso.mul(new Vector3(t * 0.464 * d, (0.39 + 0.296 * i - 0.188 * t) * length, 1 - t * 0.065));
        m.tube(
          'Suture',
          [
            [at(0), 0.018],
            [at(0.63), 0.026],
            [at(1), 0.016],
          ],
          5,
          wine,
        );
      }
    }
  }
  for (const side of [-1, 1]) {
    const pin = torso.mul(new Vector3(1.412 * side * length, 2.47 * length, 0.54));
    m.bead('Pin', pin, 0.128, gold);
    m.tube(
      'Cord',
      [
        [pin, 0.043],
        [torso.mul(new Vector3(0.83 * side, 2.41 * length, 0.982)), 0.035],
        [torso.mul(new Vector3(0.11 * side, 1.99 * length, 1.106)), 0.029],
      ],
      6,
      bell ? wine : gold,
    );
  }
  m.bead('Seal', torso.mul(new Vector3(0, 1.97 * length, 1.099)), 0.152, gold, 0.217);
  m.bead('Gem', torso.mul(new Vector3(0, 1.97 * length, 1.211)), 0.096, ink, 0.157);
}

export function torso(bell: boolean) {
  const m = new Surface();
  bodice(m, bell);
  for (const side of [-1, 1]) {
    sleeves(m, side, bell);
    arm(m, side, bell);
    if (!bell) {
      legs(m, side);
    }
  }
  return m;
}
