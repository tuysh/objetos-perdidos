import { VIGIL } from 'game/shared/Config';
import { lane } from 'game/shared/dream/Vigil';
import { vigil } from 'game/shared/story/Vigil';
import { tuft } from './Pasture';
import { chalk, gold, ink, ivory, limb, neon, oval, poppy, turn } from './Porcelain';
import type { Stage } from './Stage';

const bark = Color3.fromRGB(85, 62, 52);
const leaves = Color3.fromRGB(61, 119, 55);
const tip = Color3.fromRGB(151, 179, 54);
const faded = Color3.fromRGB(222, 208, 166);
const wood = Enum.Material.Wood;

// La sombra interior une las ramas. Los extremos dejan pasar el azul del cielo.
function foliage(s: Stage, tipOfBranch: Vector3, angle: number, seed: number, tint: Color3) {
  const sprig = s.at(new CFrame(tipOfBranch).mul(CFrame.Angles(0, angle, 0)));
  const moss = Enum.Material.LeafyGrass;
  const shade = tint.Lerp(Color3.fromRGB(32, 60, 43), 0.42);
  oval(sprig, 'Crown', new CFrame(0, 0, -0.76), new Vector3(6.84, 3.81, 5.36), shade, moss);
  for (let j = 0; j < 4; j++) {
    const a = j * 2.39 + seed;
    const toe = new Vector3(2.28 * math.sin(a), 1.24 + 1.52 * math.sin(2.581 * a), 1.16 + 1.79 * math.cos(a));
    const hue = tint.Lerp(tip, 0.19 + 0.22 * math.sin(8.17 * a));
    const foliage = sprig.at(new CFrame(toe).mul(CFrame.Angles(-0.34 * math.cos(a), a, 0.23 * math.sin(a))));
    oval(foliage, 'Spray', CFrame.identity, new Vector3(4.71, 2.743, 4.34), hue, moss);
    oval(
      foliage,
      'Leaves',
      new CFrame(0.813, 0.57, 1.237),
      new Vector3(2.72, 1.946, 2.16),
      hue.Lerp(tip, 0.24),
      moss,
    );
    const blade = foliage.at(new CFrame(-1.571, 0.91, 1.08));
    for (const d of [-1, 1]) {
      const cf = new CFrame(d * 0.531, 0.137, 0.165).mul(CFrame.Angles(0.257, 0.281, d * 0.66));
      oval(blade, 'Leaf', cf, new Vector3(0.78, 1.763, 0.452), hue.Lerp(tip, 0.176 * d + 0.26), moss);
    }
  }
}

export function appleTree(s: Stage) {
  const fork = new Vector3(-0.56, 13, 0.71);
  limb(s, 'Trunk', new Vector3(0, -3, 0), fork, 2.16, bark, wood);
  s.box('Core', 0, 5, 0, 1.71, 11, 1.44, bark, true, wood).Transparency = 1;
  limb(s, 'Trunk', new Vector3(-0.36, 9, 0.51), new Vector3(0.39, 24, 0.21), 1.51, bark, wood);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.42;
    const x = math.cos(a);
    const z = math.sin(a);
    const h = 12 + i * 1.23;
    const d = 9.8 - 0.086 * (i - 2) ** 2;
    const b = new Vector3(d * x, h, d * z);
    const a1 = new Vector3(3 * x, h - 2.72, 3 * z);
    limb(s, 'Root', new Vector3(0, 2.43, 0), new Vector3(x * 4, -0.16, z * 4), 0.89, bark, wood);
    limb(s, 'Bough', new Vector3(0, h - 5.1, 0.38), a1, 1.11, bark, wood);
    limb(s, 'Bough', a1, b, 0.72, bark, wood);
    for (let j = -1; j <= 1; j++) {
      const twig = b.add(new Vector3(z * j * 3, 2.1 + 1.31 * math.cos(i * j), -x * j * 3));
      limb(s, 'Twig', b.Lerp(a1, 0.31), twig, 0.26, bark, wood);
      const hue = leaves.Lerp(tip, 0.24 + 0.18 * math.sin(i + j) + i * 0.042);
      foliage(s, twig, math.pi / 2 - a + j * 0.31, i * 3 + j, hue);
    }
    const foot = s.at(new CFrame(x * 3.82, 0, z * 3.82));
    tuft(foot, 0.96 + 0.37 * math.cos(i), i * 3.2);
    const root = new Vector3(x * 2.93, 0.553, z * 2.93);
    limb(s, 'Ridge', root, new Vector3(5 * x + z, 0.014, 5 * z - x), 0.374, bark, wood);
    if (i < 5) {
      const p = b.Lerp(a1, 0.25);
      const tag = p.sub(new Vector3(0, 3.71 + (i % 2), 0));
      s.beam('String', p, tag, 0.046, ink);
      const photo = s.at(new CFrame(tag).mul(CFrame.Angles(0, 0.44 * i, 0.052 * i)));
      photo.box('Print', 0, -0.58, 0, 1.08, 1.28, 0.066, chalk);
      photo.box('Blank', 0, -0.46, 0.041, 0.91, 0.91, 0.033, ink);
    }
  }
}

function arch(s: Stage, distance: number) {
  const start = distance === 0;
  const x = VIGIL.halfWidth;
  for (const side of [-1, 1]) {
    const post = s.at(new CFrame(side * x, 0, -distance));
    post.box('Pale', 0, 4.73, 0, 0.51, 9.56, 0.63, ivory, true, wood);
    post.box('Cap', 0, 9.45, 0, 0.85, 0.26, 0.84, poppy);
    post.box('Heel', 0, 0.81, 0, 0.53, 1.7, 0.66, poppy);
    post.box('Lamp', 0, 8.31, 0.33, 0.38, 0.84, 0.18, gold, false, neon).SetAttribute('GazeSignal', true);
  }
  const name = distance === 0 ? 'Threshold' : 'Rest';
  s.box(name, 0, 0.057, -distance, 2 * x, 0.1, 2.4, faded, false, wood);
  s.box('Felt', 0, 0.115, -distance, 2 * x, 0.027, 0.67, poppy);
  if (start) {
    const label = s.box('OrchardNotice', 0, 8.81, 0, 2 * x, 2.08, 0.41, ivory, false, wood);
    s.sign(label, vigil.arch, ink, Enum.NormalId.Back);
    s.box('Cornice', 0, 10.05, 0, 2 * x + 0.94, 0.43, 1.04, poppy, false, wood);
  }
}

export function buildOrchard(s: Stage) {
  const trail = s.at(lane, 'Orchard');
  s.model.SetAttribute('Presence', trail.cf.mul(new CFrame(0, 0, -VIGIL.distance - 10)));
  appleTree(trail.at(new CFrame(18, 0, -117), 'Fruit'));
  const length = VIGIL.distance;
  for (const pos of [0, length / 2, length]) {
    arch(trail, pos);
  }
  for (const side of [-1, 1]) {
    const x = side * VIGIL.halfWidth;
    for (let i = 1; i < 16; i++) {
      if (i === 8) {
        continue;
      }
      const z = (-i * length) / 16;
      trail.box('Stile', x, 1.33, z, 0.24, 2.8, 0.24, ivory, false, wood);
      trail.box('Paint', x, 2.81, z, 0.31, 0.34, 0.31, poppy);
    }
    for (const y of [1.16, 2.33]) {
      trail.box('Rope', x, y, -length / 2, 0.105, 0.104, length, ivory);
    }
    for (let i = 0; i < 27; i++) {
      const x = side * (13 + 5 * math.sin(turn * i * 0.67) * 0.48);
      const z = -i * 4.32 + 1.13 * math.sin(3 * i);
      const h = 0.71 + 0.34 * math.sin(i * 21);
      trail.box('Stalk', x, h / 2, z, 0.059, h, 0.064, leaves);
      if (i % 3 === 0) {
        tuft(trail.at(new CFrame(x, 0, z)), 0.62, i, 5);
      }
      oval(trail, 'Poppy', new CFrame(x, h, z), new Vector3(0.48, 0.35, 0.52), i % 3 === 0 ? chalk : poppy);
    }
  }
}
