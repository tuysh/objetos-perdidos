import { ink, ivory } from '../Porcelain';
import { type Ring, Surface } from './Surface';

const flesh = Color3.fromRGB(170, 97, 82);
const fringe = Color3.fromRGB(73, 42, 43);

// La pestaña y el pliegue se apoyan en meridianos de la misma bóveda.
// Al cerrar, el borde de atrás aún envuelve la esclerótica por ambos lados.
export const shutAngle = 0.836;
export function mantle(t: number, v: number, side: number) {
  const span = math.sqrt(1 - 0.974 * t * t);
  const theta = 0.077 * t + side * (shutAngle - 0.009 + 1.459 * v);
  const fold = 0.046 * math.sin(v * math.pi * 5.7) * (1 - v) - 0.105 * v * v;
  const arc = span * (1.053 + fold);
  return new Vector3(1.476 * t, arc * math.sin(theta), arc * math.cos(theta));
}

export function lid(side: number, r: number, porcelain: boolean) {
  const m = new Surface();
  const tint = porcelain ? ivory : flesh;
  function point(t: number, v: number) {
    return mantle(t, v, side).mul(r);
  }
  m.grid('Lid', 32, 16, tint, (u, v) => point(2 * u - 1, v), false, side < 0);
  m.grid(
    'Rim',
    32,
    3,
    porcelain ? fringe : ink,
    (u, v) => point(2 * u - 1, v * 0.049).add(new Vector3(0, 0, (0.025 + 0.027 * math.sin(v * math.pi)) * r)),
    false,
    side < 0,
  );
  // Dos pliegues comparten una fina línea de humedad con el blanco.
  m.grid(
    'TearFilm',
    42,
    3,
    Color3.fromRGB(211, 152, 136),
    (u, v) => {
      const arc = point(2 * u - 1, 0);
      return arc.add(
        new Vector3(0, -side * (0.007 + v * 0.034), 0.016 + 0.019 * math.sin(math.pi * v)).mul(r),
      );
    },
    false,
    side > 0,
  );
  for (let n = 0; n < 2; n++) {
    m.grid(
      'Crease',
      40,
      2,
      tint.Lerp(fringe, 0.17),
      (u, v) => {
        const depth = (n === 0 ? 0.198 : 0.375) + 0.022 * v + 0.035 * math.cos(5 * u + n);
        return point(1.84 * u - 0.92, depth).add(new Vector3(0, 0, 0.005 * r));
      },
      false,
      side < 0,
    );
  }
  const n = side === 1 ? 37 : 24;
  for (let i = 1; i < n; i++) {
    const t = (2 * (i + 0.237 * math.sin(7.71 * i))) / n - 1;
    const base = point(t, 0.016).add(new Vector3(0, 0, 0.025 * r));
    const length = r * (side === 1 ? 0.293 : 0.124) * (1 + 0.35 * math.cos(i * 19.83));
    const path: Ring[] = [];
    for (let j = 0; j <= 4; j++) {
      const v = j / 4;
      const offset = new Vector3(
        (t * 0.58 + math.sin(i * 8.63) * 0.17) * v,
        side * (v * v * 0.72 - 0.126 * v),
        v * (0.914 - 0.21 * v * v),
      );
      path.push([base.add(offset.mul(length)), (0.014 - 0.012 * v) * r]);
    }
    m.tube('Lash', path, 5, ink);
  }
  return m;
}

// Dos anillos de pigmento. Las fibras se abren y se retuercen al alejarse de la pupila.
// La pupila permanece separada para contraerse cuando el jugador se acerca.
export function flecks(r: number, amber: boolean) {
  const m = new Surface();
  const count = 242;
  const bands = 16;
  const dark = amber ? Color3.fromRGB(54, 22, 22) : Color3.fromRGB(16, 32, 44);
  const bright = amber ? Color3.fromRGB(238, 187, 83) : Color3.fromRGB(134, 182, 169);
  m.grid('Pigment', count, bands, ink, (u, v) => {
    const phase = u * math.pi * 2;
    const a = phase + 0.057 * math.sin(4.17 * v + 1.91) + 0.0026 * math.cos(71 * phase + 9 * v);
    const ring = 0.28 + 0.549 * v + 0.027 * math.sin(math.pi * v) * math.sin(phase * 28);
    return new Vector3(
      math.sin(a) * ring,
      math.cos(a) * ring,
      0.17 - 0.104 * v * v + 0.013 * math.sin(v * 16 + phase * 41),
    ).mul(r);
  });
  for (let i = 0; i <= 15; i++) {
    m.colors.push(dark.Lerp(bright, i / 15));
  }
  const honey = m.colors.push(Color3.fromRGB(192, 126, 57)) - 1;
  for (let i = 0; i < count; i++) {
    const base = 0.39 + 0.19 * math.sin(i * 11.251) + 0.163 * math.sin(23 * i) + 0.091 * math.sin(i * 1.173);
    const start = math.round(5.4 + 1.26 * math.sin(i * 1.27) + 0.61 * math.cos(i * 0.214));
    for (let j = 0; j < bands; j++) {
      const light = j === start ? 0.269 : 0.117 * math.cos(j * 1.35 + i * 9.3);
      const k = math.clamp(base + light - 0.16 * math.max(j - 11, 0), 0, 1);
      const fleck = j === start && math.cos(7.3 * i) > 0.46;
      const tint = fleck ? honey : 1 + math.round(k * 15);
      m.paint[j * count + i] = j === bands - 1 ? 0 : tint;
    }
  }
  return m;
}
