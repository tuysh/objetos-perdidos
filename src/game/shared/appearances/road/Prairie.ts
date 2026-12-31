import { slab } from 'common/shared/LowPoly';
import { east, fence, hill, metre, north, opening } from 'game/shared/road/Hills';
import { collider, model } from './Parts';

// La geometría de apoyo es compartida. Cada cámara revela el césped al
// cambiar de mapa. Los límites y las casas no dependen de la API de mallas.
function guard(parent: Model, name: string, a: Vector3, b: Vector3) {
  const half = a.Lerp(b, 0.5).add(Vector3.yAxis.mul(4));
  collider(
    parent,
    name,
    CFrame.lookAt(half, half.add(b.sub(a))),
    new Vector3(0.46, 17, a.sub(b).Magnitude + 0.05),
  );
}

export function prairie(parent: Model) {
  const group = model(undefined, 'ElOtroLado');
  const ground = model(group, 'Relieve');
  const grid = north.map((y) => east.map((x) => hill(x, y)));
  let start = os.clock();
  for (let j = 1; j < north.size(); j++) {
    if (os.clock() - start > 0.004) {
      task.wait();
      start = os.clock();
    }
    for (let i = 1; i < east.size(); i++) {
      const a = grid[j - 1][i - 1],
        b = grid[j - 1][i],
        c = grid[j][i - 1],
        d = grid[j][i];
      const physical = east[i] > -fence && north[j - 1] < 305;
      const props = {
        Name: 'Hierba',
        Parent: ground,
        Color: Color3.fromRGB(100, 143, 53),
        Transparency: 1,
        Material: Enum.Material.Grass,
        CanCollide: physical,
        CanQuery: physical,
      };
      slab(a, b, c, 0.7, props);
      slab(b, d, c, 0.7, props);
    }
  }
  const limits = model(group, 'Limites');
  // Los dos extremos del carril se prolongan hasta las barreras para
  // que nadie pueda rodear los postes por la cornisa o el porche.
  for (const side of [-1, 1]) {
    const x = side * fence;
    const post = (y: number) => hill(x, y);
    for (let j = 1; j < north.size() && north[j - 1] < 248; j++) {
      const a = north[j - 1],
        b = north[j];
      if (side === -1 || b <= opening[0] || a >= opening[1]) guard(limits, 'Valla', post(a), post(b));
      else {
        if (a < opening[0]) guard(limits, 'Valla', post(a), post(opening[0]));
        if (b > opening[1]) guard(limits, 'Valla', post(opening[1]), post(b));
      }
    }
  }
  guard(limits, 'Porche', hill(-fence, 248), hill(fence, 248));
  guard(limits, 'Cornisa', hill(-fence, 0), hill(fence, 0));
  const bound = (x: number, y: number, w: number, d: number) => {
    collider(limits, 'Linde', new CFrame(hill(x, y)), new Vector3(w * metre, 700, d * metre));
  };
  bound(322, 152, 0.15, 310);
  bound(162, 305, 319, 0.15);
  bound(162, 8, 319, 0.15);
  bound(fence, 277, 0.15, 60);
  group.Parent = parent;
  return group;
}
