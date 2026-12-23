import * as LP from 'common/shared/LowPoly';
import { Colors as C } from 'common/shared/Theme';
import * as Copy from 'game/shared/story/Dream';
import type { Stage } from './Stage';
// La carretera bordea el último trozo de hierba. La espuma blanca queda por debajo
// del camino. Se puede dar un paso al vacío y el servidor se encarga del regreso.

// Los últimos vértices del terreno se comparten con la pared del acantilado.
export function round(p: Vector3) {
  if (p.Z === 110 && p.X < 70) {
    return p.add(new Vector3(0, 0, 5.22 * math.sin(0.05 * p.X + 0.91)));
  }
  if (p.X < 70 || p.Z < 70) {
    return p;
  }
  const pivot = new Vector3(55, p.Y, 55);
  return pivot.add(p.sub(pivot).Unit.mul(math.max(p.X, p.Z) - 55));
}

export function cliff(s: Stage, a: Vector3, b: Vector3) {
  function face(p: Vector3, q: Vector3, r: Vector3, t: Vector3, color: Color3) {
    const props = s.props('Bluff', color);
    LP.triangle(s.cf.mul(p), s.cf.mul(q), s.cf.mul(r), props);
    LP.triangle(s.cf.mul(q), s.cf.mul(r), s.cf.mul(t), props);
  }
  function foot(p: Vector3) {
    const pull = new Vector3(math.max(0, p.X - 55), 0, math.max(0, p.Z - 55)).Unit;
    return p.sub(new Vector3(0, 49, 0)).sub(pull.mul(2 + math.sin(p.X + p.Z)));
  }
  const c = a.sub(new Vector3(0, 1.5, 0));
  const d = b.sub(new Vector3(0, 1.5, 0));
  face(a, b, c, d, Color3.fromRGB(128, 174, 79));
  face(c, d, foot(a), foot(b), Color3.fromRGB(103, 113, 148));
}

function road(s: Stage) {
  let lastA: Vector3 | undefined;
  let lastB: Vector3 | undefined;
  function section(mid: Vector3, across: Vector3) {
    const a = mid.add(across.mul(7.5));
    const b = mid.sub(across.mul(7.5));
    if (lastA && lastB) {
      const p = s.props('Asphalt', Color3.fromRGB(128, 122, 135), Enum.Material.Asphalt);
      p.CanQuery = true;
      LP.slab(s.cf.mul(a), s.cf.mul(b), s.cf.mul(lastA), 0.17, p);
      LP.slab(s.cf.mul(b), s.cf.mul(lastA), s.cf.mul(lastB), 0.17, p);
      for (const t of [0.026, 0.49, 0.51, 0.974]) {
        const edge = t < 0.1 || t > 0.9;
        s.beam('Paint', a.Lerp(b, t), lastA.Lerp(lastB, t), edge ? 0.18 : 0.11, edge ? C.paper : C.butter);
      }
    }
    lastA = a;
    lastB = b;
  }
  const y = 8.066;
  section(new Vector3(-380, y, 88), new Vector3(0, 0, 1));
  for (let i = -12; i <= 0; i++) {
    const x = 40 + i * 16;
    section(new Vector3(x, y, 88 + 5.8 * math.sin((math.pi * i) / 9) ** 2), new Vector3(0, 0, 1));
  }
  for (let i = 1; i <= 14; i++) {
    const a = (i * math.pi) / 28;
    const dir = new Vector3(math.sin(a), 0, math.cos(a));
    section(new Vector3(40, y, 40).add(dir.mul(48)), dir);
  }
  section(new Vector3(88, y, -380), new Vector3(1, 0, 0));
  const sign = s.at(new CFrame(22, 8, 99).mul(CFrame.Angles(0, -1.43, 0)));
  sign.box('Post', 0, 4.22, 0, 0.26, 8.44, 0.26, C.inkSoft, true, Enum.Material.Metal);
  sign.box('Trim', 0, 7.71, -0.18, 3.84, 4.34, 0.22, C.ink);
  const panel = sign.box('Drop', 0, 7.71, -0.31, 3.51, 4.01, 0.1, C.paper);
  s.sign(panel, Copy.sign.drop, C.ink);
  const back = sign.box('Drop', 0, 7.71, 0.13, 3.51, 4.01, 0.1, C.paper);
  s.sign(back, Copy.sign.drop, C.ink, Enum.NormalId.Back);
}

function banks(s: Stage) {
  const base = Color3.fromRGB(207, 221, 253);
  s.box('CloudSea', 0, -18, 0, 1200, 10, 1200, base).CastShadow = false;
  for (let i = 0; i <= 1; i++) {
    function point(x: number, y: number, z: number) {
      return s.cf.mul(new CFrame(i === 0 ? new Vector3(x, y, z) : new Vector3(z, y, x)));
    }
    for (let row = 1; row <= 3; row++) {
      const step = [20, 36, 62][row - 1];
      for (let j = -math.ceil(160 / step); j <= math.ceil(135 / step); j++) {
        const x = j * step;
        const depth = 111 + step * (row - 0.63) + 6 * math.sin(j * 7.4);
        const h = -14 + 3 * math.cos(j * 8.93 + row);
        const col = base.Lerp(C.paper, 0.58 + 0.31 * math.sin(j * 17 + row));
        const p = s.props('CloudBank', col);
        p.CastShadow = false;
        const cf = point(x, h, depth).mul(CFrame.Angles(0, j, 0));
        LP.blob(cf, new Vector3(1.97 * step, 20 + 5 * math.cos(j), 1.81 * step), p, { openBottom: true });
        if (row === 1) {
          LP.blob(cf.mul(new CFrame(-7, 6, 1)), new Vector3(19, 13, 23), p, {
            detail: 'octa',
            openBottom: true,
          });
        }
      }
    }
  }
}

export function draw(s: Stage) {
  road(s);
  banks(s);
}
