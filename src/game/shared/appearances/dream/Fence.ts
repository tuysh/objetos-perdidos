import { Colors as C } from 'common/shared/Theme';
import { VIGIL } from 'game/shared/Config';
import type { Stage } from './Stage';

// Malla de alambre en el Campo. Los postes continúan por la ladera lejana.
const up = new Vector3(0, 1, 0);
const paint = Color3.fromRGB(233, 230, 217);
const wood = Color3.fromRGB(218, 206, 191);

function panel(s: Stage, a: Vector3, b: Vector3) {
  const mid = a.add(b).div(2);
  const horizontal = new Vector3(b.X - a.X, 0, b.Z - a.Z);
  const pose = CFrame.lookAt(mid.add(up.mul(5.4)), mid.add(up.mul(5.4)).add(horizontal));
  const h = 13 + math.abs(a.Y - b.Y);
  s.part('FencePanel', pose, new Vector3(0.3, h, horizontal.Magnitude + 0.06), C.paper, true).Transparency =
    1;
}

function strand(s: Stage, a: Vector3, b: Vector3) {
  panel(s, a, b);
  const posts = math.max(1, math.ceil(b.sub(a).Magnitude / 11));
  for (let i = 0; i <= posts - 1; i++) {
    const p = a.Lerp(b, i / posts);
    s.part('Post', new CFrame(p.add(up.mul(3.69))), new Vector3(0.42, 7.85, 0.42), paint);
  }
  for (let i = 0; i <= 6; i++) {
    const y = up.mul(0.43 + 1.12 * i);
    s.beam('Wire', a.add(y), b.add(y), i === 6 ? 0.09 : 0.045, paint).CastShadow = false;
  }
  if (a.X >= VIGIL.west && a.Z >= -150) {
    const n = math.ceil(b.sub(a).Magnitude / 1.35);
    for (let i = 1; i <= n - 1; i++) {
      const p = a.Lerp(b, i / n).add(up.mul(3.74));
      s.part('Wire', new CFrame(p), new Vector3(0.043, 6.85, 0.043), paint).CastShadow = false;
    }
  }
}

export function border(s: Stage, xAxis: number[], zAxis: number[], height: (x: number, z: number) => number) {
  function west(z: number) {
    return new Vector3(VIGIL.west, height(VIGIL.west, z), z);
  }
  for (let i = 2; i <= zAxis.size(); i++) {
    strand(s, west(zAxis[i - 2]), west(zAxis[i - 1]));
  }
  strand(s, west(110), west(116));
  function north(x: number) {
    return new Vector3(x, height(x, -110), -110);
  }
  for (let i = 2; i <= xAxis.size(); i++) {
    const x1 = xAxis[i - 2];
    const x2 = xAxis[i - 1];
    if (x1 === -10) {
      strand(s, north(x1), north(-6));
      strand(s, north(6), north(x2));
      const door = s.detail('Latch');
      strand(door, north(-6), north(6));
      for (const x of [-6, 0, 6]) {
        door.box('Bar', x, 5.76, -110, 0.45, 7.52, 0.44, paint);
      }
      door.box('Lock', 0, 5.8, -109.61, 1.38, 1.53, 0.47, C.butter);
      door.box('Keyhole', 0, 5.86, -109.34, 0.29, 0.64, 0.07, C.ink);
      door.action('Lock', 0, 5.6, -109.38);
    } else {
      strand(s, north(x1), north(x2));
    }
  }
}

// Al desaparecer el candado se ve la pasarela. Cada tramo tiene la inclinación
// del mismo par de vértices que sostiene el terreno. La última tabla toca el umbral.
export function path(s: Stage, height: (x: number, z: number) => number) {
  const path = s.detail('LastPath');
  for (let z = -110; z >= -210; z -= 20) {
    const a = new Vector3(0, height(0, z), z);
    const b = new Vector3(0, height(0, z - 20), z - 20);
    const length = a.sub(b).Magnitude;
    for (let i = 1; i <= 10; i++) {
      const p = a.Lerp(b, (i - 0.5) / 10);
      const cf = CFrame.lookAt(p, b);
      const tint = i % 2 === 0 ? wood : paint;
      path.part('Plank', cf, new Vector3(11.84, 0.22, length / 10 + 0.026), tint, true, Enum.Material.Wood);
    }
    for (const dir of [-1, 1]) {
      const offset = new Vector3(6 * dir, 0, 0);
      panel(path, a.add(offset), b.add(offset));
      for (let k = 0; k <= 4; k++) {
        const p = a
          .Lerp(b, k / 5)
          .add(offset)
          .add(up.mul(2));
        path.part('Picket', new CFrame(p), new Vector3(0.44, 4.31, 0.44), paint);
      }
      for (const h of [1.26, 2.58, 4.03]) {
        const d = offset.add(up.mul(h));
        path.beam('Rail', a.add(d), b.add(d), 0.36, paint);
      }
    }
  }
}
