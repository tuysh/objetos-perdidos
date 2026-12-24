import * as LP from 'common/shared/LowPoly';
import { Colors as C } from 'common/shared/Theme';
import { VIGIL } from 'game/shared/Config';
import * as Copy from 'game/shared/story/Dream';
import { oval } from './Porcelain';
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

// Cada banco recibe luz de perla arriba y guarda un hueco malva al nivel del mar.
// Los más próximos se rompen en jirones antes de ocultar la pared del acantilado.
function banks(s: Stage) {
  const base = Color3.fromRGB(155, 179, 215);
  const shadow = Color3.fromRGB(123, 142, 181);
  const top = Color3.fromRGB(229, 232, 230);
  s.box('CloudSea', 0, -18, 0, 1200, 10, 1200, base).CastShadow = false;
  const fringe = s.at(CFrame.identity, 'Banks');
  function mist(cf: CFrame, w: number, h: number, d: number, tint: Color3) {
    oval(fringe, 'CloudBank', cf, new Vector3(w, h, d), tint).CastShadow = false;
  }
  for (const side of [0, 1]) {
    const west = side === 0 ? VIGIL.west - 48 : -262;
    for (const step of [19, 38, 62, 106]) {
      for (let i = math.floor(west / step); i <= math.ceil(184 / step); i++) {
        const seed = i * 5.731 + side * 1.93 + step * 0.391;
        const x = step * (i + 0.16 * math.cos(seed * 4));
        const depth = 103 + (step / 19) ** 1.49 * 16 + 7 * math.cos(seed * 2.83);
        const y = -14.6 + 2.47 * math.sin(7.09 * seed);
        const pos = side === 0 ? new Vector3(x, y, depth) : new Vector3(depth, y, x);
        const cf = new CFrame(pos).mul(CFrame.Angles(0, seed, 0));
        const color = base.Lerp(top, 0.368 + 0.24 * math.sin(seed));
        mist(cf, 2.46 * step, 18.9 + 2.61 * math.cos(seed), 1.94 * step, color);
        const n = step < 40 ? 4 : 2;
        for (let j = 0; j < n; j++) {
          const arm = cf.mul(CFrame.Angles(0, j * 2.4, 0));
          const puff = arm.mul(new CFrame(0, 6.5 + 1.84 * math.sin(seed * 3.42 + j), 0.58 * step));
          const tint = color.Lerp(top, 0.55 + 0.39 * math.sin(seed + j * 2.1));
          mist(
            puff,
            (1.14 + 0.32 * math.sin(seed + j)) * step,
            10.6 + 3.43 * math.cos(seed + j),
            1.13 * step,
            tint,
          );
        }
        if (step === 19) {
          mist(cf.mul(new CFrame(13, 7.32, -4)), 18.61, 5.83, 11.77, shadow.Lerp(top, 0.61));
          mist(cf.mul(new CFrame(-3, 9.89, 5)), 17.77, 7.61, 14.93, top);
        }
      }
    }
  }
}

export function draw(s: Stage) {
  road(s);
  banks(s);
}
