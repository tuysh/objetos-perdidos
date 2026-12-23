import * as LP from 'common/shared/LowPoly';
import { Colors as C } from 'common/shared/Theme';
import { VIGIL } from 'game/shared/Config';
import * as Coast from './Coast';
import * as Fence from './Fence';
import { buildHouse as House } from './House';
import type { Stage } from './Stage';

// Dos lomas a la vista desde la mesa. La segunda tiene un hueco de 20 x 20
// para que se pueda bajar al vestuario sin atravesar el terreno.
const xAxis = [
  -380,
  VIGIL.west,
  -230,
  -205,
  -185,
  -150,
  -130,
  -110,
  -90,
  -70,
  -50,
  -30,
  -10,
  10,
  30,
  50,
  70,
  90,
  110,
];
const zAxis = [
  -380, -270, -230, -210, -190, -170, -150, -130, -110, -90, -70, -50, -30, -10, 10, 30, 50, 70, 90, 110,
];
const path: Record<number, number> = {
  [-270]: 27,
  [-230]: 27,
  [-210]: 22,
  [-190]: 11,
  [-170]: 3,
  [-150]: 0,
  [-130]: 0,
  [-110]: 2,
};

function height(x: number, z: number) {
  const dx = math.abs(x);
  const dz = math.abs(z);
  if (x >= 70 || z >= 70) {
    return 8;
  }
  if (x < VIGIL.west && z >= -90) {
    return 12 + 4 * math.sin(0.047 * z);
  }
  if (x <= -70 && x >= VIGIL.west && z >= -90) {
    const side = math.max(0, math.abs(z - 10) - 20);
    const back = math.max(0, -x - 205);
    return 8 + side * (0.094 + 0.085 * math.sin(0.047 * x)) + back * 0.082;
  }
  if (dx <= 50 && path[z] !== undefined) {
    return path[z];
  }
  if (dx <= 70 && z >= -90 && z <= -30) {
    if (dx < 20) {
      return 2;
    }
    return z === -30 ? 4 : 8;
  }
  if (dx <= 30 && dz <= 30) {
    return 0;
  }
  const d = math.max(dx, dz);
  return (
    4 +
    3 * math.sin(0.07 * x + 1) +
    5 * math.cos(0.049 * z + x * 0.024) +
    math.max(0, d - 70) * (0.17 + 0.09 * math.sin(0.03 * x + z * 0.05))
  );
}

function meadow(s: Stage) {
  const ground = s.at(CFrame.identity, 'Ground');
  function point(i: number, j: number) {
    const x = xAxis[i - 1];
    const z = zAxis[j - 1];
    return Coast.round(new Vector3(x, height(x, z), z));
  }
  for (let i = 1; i <= xAxis.size() - 1; i++) {
    for (let j = 1; j <= zAxis.size() - 1; j++) {
      if (xAxis[i - 1] === 30 && zAxis[j - 1] === -70) {
        continue;
      }
      const a = point(i, j);
      const b = point(i + 1, j);
      const d = point(i + 1, j + 1);
      const e = point(i, j + 1);
      if (i === xAxis.size() - 1) {
        Coast.cliff(s, b, d);
      }
      if (j === zAxis.size() - 1) {
        Coast.cliff(s, e, d);
      }
      const y = (a.Y + b.Y + d.Y + e.Y) / 4;
      const tint = Color3.fromRGB(88, 162, 67).Lerp(
        Color3.fromRGB(153, 199, 80),
        math.clamp(0.32 + y / 37 + 0.06 * math.cos(i + j), 0, 1),
      );
      const props = ground.props('Meadow', tint, Enum.Material.Grass);
      props.CanCollide = true;
      props.CanQuery = true;
      LP.slab(s.cf.mul(a), s.cf.mul(b), s.cf.mul(d), 1.2, props);
      props.Color = tint.Lerp(C.mint, 0.06);
      LP.slab(s.cf.mul(a), s.cf.mul(d), s.cf.mul(e), 1.2, props);
    }
  }
  Fence.border(s, xAxis, zAxis, height);
  Fence.path(s, height);
}

function cloud(s: Stage, pos: Vector3, size: number, watching: boolean) {
  const center = s.cf.mul(CFrame.lookAt(pos, new Vector3(0, pos.Y * 0.5, 0)));
  const props = s.props('Cloud', Color3.fromRGB(255, 244, 239));
  props.CastShadow = false;
  for (const p of [
    [-0.29, 0, 0.5],
    [0, 0.08, 0.72],
    [0.31, 0.01, 0.47],
  ]) {
    LP.blob(
      center.mul(new CFrame(p[0] * size, p[1] * size, 0)),
      new Vector3(1, 0.55, 0.57).mul(p[2]).mul(size),
      props,
    );
  }
  if (watching) {
    const face = s.at(s.cf.ToObjectSpace(center));
    for (const dir of [-1, 1]) {
      face.blob(
        'Eye',
        new Vector3(0.099 * dir, 0.054, -0.188).mul(size),
        new Vector3(0.074, 0.115, 0.059).mul(size),
        C.ink,
      );
      face.blob(
        'Glint',
        new Vector3(0.099 * dir - 0.009, 0.073, -0.212).mul(size),
        new Vector3(0.021, 0.027, 0.022).mul(size),
        C.paper,
        Enum.Material.Neon,
      );
    }
  }
}

export function build(s: Stage) {
  meadow(s);
  Coast.draw(s);
  House(s, new CFrame(0, path[-230], -230));
  const pList = [
    new Vector3(-129, 60, -155),
    new Vector3(97, 46, -155),
    new Vector3(-37, 72, -210),
    new Vector3(18, 64, 148),
    new Vector3(-179, 56, 68),
    new Vector3(178, 54, 21),
  ];
  for (let i = 1; i <= pList.size(); i++) {
    const p = pList[i - 1];
    cloud(s, p, i === 3 ? 43 : 57, i === 1 || i === 4);
  }
  // Pequeñas margaritas en el llano. Unos pétalos angulares bastan.
  for (let i = 1; i <= 56; i++) {
    const x = 26 * math.sin(i * 13.17);
    const z = 24 * math.cos(i * 7.77);
    if (math.abs(x) < 6) {
      continue;
    }
    const h = 0.28 + 0.12 * math.cos(i);
    s.box('Stem', x, h / 2, z, 0.07, h, 0.07, Color3.fromRGB(77, 142, 68));
    for (let k = 1; k <= 2; k++) {
      s.part(
        'Petals',
        new CFrame(x, h, z).mul(CFrame.Angles(0, i + (k * math.pi) / 2, 0)),
        new Vector3(0.54, 0.07, 0.18),
        C.paper,
      );
    }
    s.box('Pollen', x, h + 0.06, z, 0.18, 0.08, 0.18, C.butter);
  }
}
