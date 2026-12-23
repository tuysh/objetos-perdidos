// La piel cambia de color en el borde enrollado. Cada resto del velo sale de
// un punto de esa misma piel, de modo que los copos siguen la caída del sombrero.
import { chalk, ivory, turn } from '../Porcelain';
import { Surface } from './Surface';

const flesh = Color3.fromRGB(221, 176, 137);
const blush = Color3.fromRGB(248, 215, 175);
const ochre = Color3.fromRGB(186, 125, 86);
const vermilion = Color3.fromRGB(213, 41, 24);
const wine = Color3.fromRGB(122, 19, 34);
const peach = Color3.fromRGB(249, 123, 57);

function spread(a: number) {
  return 1 + 0.022 * math.sin(4 * a) + 0.013 * math.sin(7 * a - 0.35) + 0.007 * math.sin(17 * a + 1.31);
}

function fray(a: number) {
  return 0.084 * math.cos(3 * a + 1.71) + 0.019 * math.sin(9 * a) + 0.014 * math.cos(39 * a);
}

export function skin(a: number, v: number) {
  const t = -0.14 + 1.694 * v;
  const width = math.cos(t);
  const ridge = 0.009 * math.sin(68 * a + 1.29 * width) * width ** 14;
  const r = width * (spread(a) + ridge);
  const x = 2.64 * math.sin(a) * r + 0.19 * v;
  const y = -0.254 + 1.92 * math.sin(t) + fray(a) * width ** 3;
  const z = 2.43 * math.cos(a) * r - 0.081 * v;
  // Órbita excavada en el sombrero para que se vea el pliegue de lagrimal a lagrimal.
  const depth = z > 0 ? 0.479 * math.exp(-((x / 1.28) ** 4 + ((y - 0.194) / 0.88) ** 4)) : 0;
  return new Vector3(x, y, z - depth);
}

function scales(m: Surface) {
  for (let i = 0; i < 63; i++) {
    const a = i * 2.39996;
    const t = 0.12 + 0.77 * (1 - math.sqrt(1 - (i + 0.23) / 63));
    const center = skin(a, t);
    if (center.Z > 0 && math.abs(center.X) < 1.43 && center.Y < 1.33) {
      continue;
    }
    const x = skin(a + 0.009, t).sub(skin(a - 0.009, t)).Unit;
    const y = skin(a, t + 0.009).sub(skin(a, t - 0.009)).Unit;
    const normal = x.Cross(y).Unit;
    const size = 0.082 + 0.19 * (0.51 + 0.48 * math.sin(15.89 * i));
    m.grid('Velum', 10, 5, i % 3 === 0 ? ivory : chalk, (u, v) => {
      const w =
        0.04 +
        math.cos(1.56 * v) * (0.91 + 0.17 * math.cos(3 * u * turn + i) + 0.13 * math.sin(6 * u * turn));
      const h = 0.57 * v + 0.09 * math.sin(u * turn * 5) * v * (1 - v) - 0.13;
      return center
        .add(x.mul(size * w * math.cos(turn * u)))
        .add(y.mul(size * w * 0.76 * math.sin(turn * u)))
        .add(normal.mul(h * size));
    });
  }
}

export function pileus() {
  const m = new Surface();
  const n = 168,
    rings = 24;
  m.grid('Pileus', n, rings, vermilion, (u, v) => skin(u * turn, v));
  for (let i = 0; i < 23; i++) {
    const k = i / 22;
    m.colors.push(k < 0.52 ? wine.Lerp(vermilion, k / 0.52) : vermilion.Lerp(peach, (k - 0.52) / 0.48));
  }
  for (let i = 0; i < n; i++) {
    const a = (i * turn) / n;
    const tone = 0.034 * math.sin(a * 67) + 0.037 * math.sin(a * 37) + 0.029 * math.sin(a * 17);
    for (let j = 0; j < rings; j++) {
      const v = (j + 0.5) / rings;
      const edge = math.max(0, 1 - 5 * v);
      const spot = 0.053 * math.sin(a * 8 + v * 17) + 0.071 * math.cos(a * 3 + v * 8.3);
      const k = 0.49 + 0.33 * edge - 0.169 * v + edge * tone + (1 - v) * (tone + spot);
      m.paint[i + j * n] = 1 + math.round(22 * math.clamp(k, 0, 1));
    }
  }
  const crown = skin(0, 1);
  m.bead('Crown', crown.sub(new Vector3(0, 0.022, 0)), 0.119, wine, 0.041);
  scales(m);
  // Placas satélite pequeñas de borde quebrado.
  for (let i = 0; i < 58; i++) {
    const a = i * 2.39996 + 0.12;
    const v = 0.134 + 0.71 * (1 - math.sqrt(1 - (i + 0.65) / 58));
    const p = skin(a, v);
    if (p.Z > 0 && math.abs(p.X) < 1.29 && p.Y < 1.28) {
      continue;
    }
    m.bead('Fleck', p, 0.041 + 0.025 * math.sin(12 * i), ivory, 0.058);
  }
  return m;
}

export function lamellae() {
  const m = new Surface();
  const n = 84;
  function pore(a: number, t: number) {
    const lip = skin(a, 0);
    const c = new Vector3(0, -0.17, 0);
    return c.Lerp(lip, t).sub(new Vector3(0, 0.031 * math.sin(t * math.pi), 0));
  }
  m.grid('Flesh', n * 2, 5, flesh, (u, v) => pore(turn * u, 0.13 + 0.87 * v));
  for (let i = 0; i < n; i++) {
    const first = i % 2 === 0 ? 0.17 : 0.46 + 0.11 * math.sin(14.1 * i);
    const a = (turn * i) / n;
    const tint = i % 3 === 0 ? ivory : blush;
    m.grid(
      'Lamella',
      5,
      9,
      tint,
      (u, v) => {
        const t = first + (0.991 - first) * v;
        const theta = a + (u - 0.5) * 0.041 + 0.014 * math.sin(4 * v + 0.48 * math.sin(i));
        const p = pore(theta, t);
        const depth = 0.019 + 0.246 * math.sin(v * math.pi) ** 0.71;
        const sag = depth * (0.27 + 0.73 * math.sin(u * math.pi));
        return p.sub(new Vector3(0, sag, 0));
      },
      false,
    );
    m.bead('Fleck', pore(a, 0.991), 0.032, i % 3 === 0 ? ochre : ivory, 0.061);
  }
  return m;
}
