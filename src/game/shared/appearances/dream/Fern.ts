// Helechos nacidos de la misma mata, con el envés y el brote en tonos distintos.
import { gold, ink, ivory, limb, neon, oval, turn } from './Porcelain';
import type { Stage } from './Stage';

const emerald = Color3.fromRGB(43, 87, 53);
const moss = Color3.fromRGB(94, 123, 43);
const pale = Color3.fromRGB(132, 166, 63);
const stem = Color3.fromRGB(51, 78, 49);
const warm = Color3.fromRGB(247, 202, 131);

function bush(s: Stage, h: number, n: number) {
  for (let i = 0; i < n; i++) {
    const angle = i * 2.4;
    const scale = h * (0.78 + 0.21 * math.cos(i * 4.16));
    const sprig = s.at(CFrame.Angles(0, angle, 0));
    const raised = i % 3 === 0;
    const cf = new CFrame(0, scale * (raised ? 0.72 : 0.41), scale * (raised ? 0.39 : 0.86)).mul(
      CFrame.Angles(raised ? 0.38 : 1.09, 0, 0),
    );
    const green = emerald.Lerp(pale, 0.48 + 0.42 * math.cos(i * 2.11));
    oval(sprig, 'Leaf', cf, new Vector3(0.61, 2.19, 0.14).mul(scale), green, Enum.Material.LeafyGrass);
  }
}

function fern(s: Stage, d: number) {
  const apex = new Vector3(d * 3.61, 3.07, 0.33);
  limb(s, 'Frond', new Vector3(0, 0, 0), apex, 0.13, stem);
  for (let i = 1; i <= 6; i++) {
    const p = apex.mul(i / 6);
    for (const side of [-1, 1]) {
      const angle = (0.48 * i) / 6 + 0.44;
      const cf = new CFrame(p)
        .mul(CFrame.Angles(0, -d * 0.21, 0))
        .mul(CFrame.Angles(side * angle, 0, -0.63 * d))
        .mul(new CFrame(0, 0.59, 0));
      oval(s, 'Pinna', cf, new Vector3(0.47, 2.04 - 0.18 * i, 0.16), side === -1 ? moss : pale);
    }
  }
}

function pendant(s: Stage, len: number) {
  s.box('Cord', 0, len / 2, 0, 0.094, len, 0.097, ink);
  oval(s, 'Skirt', CFrame.identity, new Vector3(2.34, 0.73, 2.34), gold, Enum.Material.Metal);
  const light = oval(s, 'Dew', new CFrame(0, -0.67, 0), new Vector3(1.43, 1.84, 1.43), ivory, neon);
  s.lamp(light, warm, 22, 1.31);
  for (let i = 1; i < 6; i++) {
    const cf = new CFrame(0, i * 1.29, 0)
      .mul(CFrame.Angles(0, (i * turn) / 3, -0.75))
      .mul(new CFrame(0, 0.62, 0));
    oval(s, 'Vine', cf, new Vector3(0.69, 1.64, 0.23), i % 2 === 0 ? emerald : moss);
  }
}

export function ferns(s: Stage) {
  for (const d of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const rot = i * 0.74 + d * 0.7;
      const bed = s.at(
        new CFrame(d * (28 + 5 * math.sin(rot)), 0, -11 - i * 9.4).mul(CFrame.Angles(0, rot, 0)),
      );
      bush(bed, 3.31 + 1.86 * math.cos(i * 0.88), 7);
      if (i % 2 === 0) {
        fern(bed, d);
      }
    }
    for (let i = 0; i < 3; i++) {
      const h = 10 + 2.52 * math.sin(i + d * 2.14);
      pendant(s.at(new CFrame(d * 23.37, h, -17.2 * (i + 2))), 30.5 - h);
    }
    for (let i = 0; i < 5; i++) {
      const pos = new CFrame(d * (9.4 + 1.75 * i), 0, -52 - i * 3.31);
      bush(s.at(pos), 1.25 + 0.24 * i, 5);
    }
  }
}
