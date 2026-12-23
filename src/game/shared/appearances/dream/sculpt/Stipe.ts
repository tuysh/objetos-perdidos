import { ivory, turn } from '../Porcelain';
import { type Ring, Surface } from './Surface';

const wheat = Color3.fromRGB(227, 197, 149);
const earth = Color3.fromRGB(126, 82, 59);
const wax = Color3.fromRGB(247, 234, 209);

function shaft(a: number, v: number) {
  const y = -0.054 + 3.23 * v;
  const waist = 0.419 + 0.305 * math.exp(-((v - 0.115) ** 2) * 27) + 0.049 * v * v;
  const veins = 0.019 * math.cos(a * 16 + 2.21 * v) + 0.008 * math.sin(29 * a - 5 * v);
  const x = math.sin(a) * (waist + veins) + 0.135 * math.sin(3.65 * v) - 0.054;
  return new Vector3(x, y, math.cos(a) * (waist * 1.054 + veins));
}

function strings(m: Surface) {
  for (let i = 0; i < 36; i++) {
    const a = (i * turn) / 36;
    const k = i % 3;
    const path: Ring[] = [];
    for (let j = 0; j <= 6; j++) {
      const u = j / 6;
      const v = 0.13 + u * (0.29 + 0.15 * math.cos(i * 1.5));
      const p = shaft(a + 0.16 * u + 0.012 * math.sin(j + i), v);
      path.push([p, 0.005 + 0.018 * (1 - u)]);
    }
    m.tube('Suture', path, 4, k === 0 ? wheat : ivory);
  }
}

function roots(m: Surface) {
  for (let i = 0; i < 19; i++) {
    const a = (turn * i) / 19;
    const scale = 1.3 + 0.51 * math.cos(11.35 * i);
    const cord: Ring[] = [];
    for (let j = 0; j <= 8; j++) {
      const v = j / 8;
      const w = a + 0.18 * math.sin(7.2 * v + i);
      const y = 0.045 + 0.41 * (1 - v) ** 4 + 0.038 * math.sin(i + 7.2 * v);
      const p = new Vector3(math.sin(w) * (0.51 + v * scale), y, math.cos(w) * (0.51 + v * scale));
      cord.push([p, 0.093 * (1 - v) + 0.009]);
    }
    m.tube('Mycelium', cord, 6, i % 3 === 0 ? earth : wheat);
  }
}

function ruff(m: Surface) {
  // Las dos vueltas de la falda dejan ver el borde roto del velo parcial.
  for (let i = 0; i < 2; i++) {
    const k = i === 0 ? 1 : 0.74;
    m.grid('Annulus', 134, 8, i === 0 ? wax : wheat, (u, v) => {
      const a = u * turn;
      const flute = math.sin(a * 22 + 1.83 * v) + 0.37 * math.sin(a * 35 + v);
      const t = 1 - v;
      const r = 0.41 + t * k * (0.63 + 0.092 * flute + 0.11 * math.sin(5 * a));
      const y = 2.42 - 0.19 * i - t * (0.534 + 0.13 * math.sin(a * 6)) - t ** 5 * math.abs(flute * 0.18);
      return new Vector3(math.sin(a) * r + 0.036, y, math.cos(a) * r);
    });
  }
  m.grid('Volva', 104, 9, wheat, (u, v) => {
    const a = u * turn;
    const r = 0.604 + 0.226 * math.sin(2.14 * v) + 0.045 * math.cos(a * 11);
    const h = 0.69 + 0.2 * math.cos(a * 5) + 0.111 * math.sin(11 * a);
    return new Vector3(math.sin(a) * r, v * h - 0.11, math.cos(a) * r);
  });
}

export function stipe() {
  const m = new Surface();
  m.grid('Stipe', 72, 17, ivory, (u, v) => shaft(u * turn, v));
  strings(m);
  roots(m);
  ruff(m);
  return m;
}
