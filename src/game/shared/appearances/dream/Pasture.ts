// Ramilletes junto a los pies. El centro del prado queda abierto para que
// el contraste con las flores del invernadero se lea al volver al Campo.
import { chalk, gold, limb, oval, turn } from './Porcelain';
import type { Stage } from './Stage';

const stem = Color3.fromRGB(65, 107, 51);
const dark = Color3.fromRGB(52, 96, 38);
const straw = Color3.fromRGB(184, 198, 93);
const sun = Color3.fromRGB(253, 211, 88);

export function tuft(s: Stage, size: number, seed: number, count = 6) {
  for (let i = 0; i < count; i++) {
    const n = i * 2.39996 + seed;
    const h = size * (0.52 + 0.43 * math.sin(n * 7.74) ** 2);
    const a = CFrame.Angles(0, n, 0).mul(new CFrame(0, h * 0.32, 0.17 * h));
    const cf = a.mul(CFrame.Angles(0.36 + 0.65 * math.sin(n * 1.31) ** 2, 0, 0.23 * math.cos(n)));
    const hue = dark.Lerp(straw, 0.29 + 0.48 * math.sin(n) ** 2);
    oval(s, 'Blade', cf, new Vector3(0.162 * h, 1.26 * h, 0.044 * h), hue, Enum.Material.LeafyGrass);
  }
}

function daisy(s: Stage, seed: number, tall: boolean) {
  const height = (tall ? 0.68 : 0.322) + 0.193 * math.cos(seed);
  const head = new Vector3(0.128 * math.sin(seed), height, 0.12 * math.cos(seed));
  limb(s, 'Stem', new Vector3(0, -0.073, 0), head, 0.035, stem);
  const pose = new CFrame(head)
    .mul(CFrame.Angles(0, seed * 1.27, 0))
    .mul(CFrame.Angles(math.rad(-25), 0, math.rad(13)));
  for (let i = 0; i < 4; i++) {
    const petal = pose.mul(CFrame.Angles(0, (turn * i) / 8, 0));
    oval(s, 'Floret', petal, new Vector3(0.165, 0.091, 0.593 + 0.066 * math.sin(i + seed)), chalk);
  }
  oval(
    s,
    'Pollen',
    pose.mul(new CFrame(0, 0.047, 0)),
    new Vector3(0.177, 0.113, 0.177),
    seed > 32 ? gold : sun,
  );
}

export function pasture(s: Stage) {
  const turf = s.at(CFrame.identity, 'Pasture');
  for (let i = 1; i <= 64; i++) {
    const x = 26 * math.sin(i * 13.17);
    const z = 23 * math.cos(i * 7.77);
    if (math.abs(x) < 5 || (math.abs(x + 8) < 2 && math.abs(z + 2) < 2)) {
      continue;
    }
    const patch = turf.at(new CFrame(x, 0, z));
    if (i % 3 !== 0) {
      daisy(patch, i, i % 2 === 0);
    }
    if (i % 4 !== 0) {
      tuft(patch, 0.43 + 0.312 * math.sin(2 * i) ** 2, i, 5);
    }
  }
  for (const d of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const patch = turf.at(new CFrame(d * (2.91 + 0.619 * math.cos(j * 4.63)), 0, 1.45 - 0.539 * j));
      tuft(patch, 0.757 + 0.21 * math.cos(j), j);
      if (j % 2 === 0) {
        daisy(patch, j, true);
      }
    }
  }
}
