import { dais, garden, steps } from 'game/shared/dream/Vigil';
import { vigil } from 'game/shared/story/Vigil';
import { ferns } from './Fern';
import { chalk, gold, ink, ivory, limb, neon, oval, poppy, shade, turn } from './Porcelain';
import { camera } from './SideRoom';
import type { Stage } from './Stage';

const frame = Color3.fromRGB(50, 84, 79);
const path = Color3.fromRGB(157, 156, 147);
const grass = Color3.fromRGB(70, 125, 69);
const glass = Color3.fromRGB(107, 162, 168);
const petals = Color3.fromRGB(250, 185, 112);
const metal = Enum.Material.Metal;

function shell(s: Stage) {
  s.box('Bed', 0, -0.61, -43, 80, 1.21, 86, grass, true, Enum.Material.Grass);
  const pane = (a: Vector3, b: Vector3, depth: number, color: Color3) => {
    const pose = CFrame.lookAt(a.Lerp(b, 0.5), b, Vector3.zAxis);
    const light = s.part(
      'Canopy',
      pose,
      new Vector3(depth, 85.7, b.sub(a).Magnitude + 0.08),
      color,
      false,
      Enum.Material.Glass,
    );
    light.Transparency = 0.77;
    light.CastShadow = false;
  };
  for (let i = 0; i < 10; i++) {
    const a = (i / 10 - 0.5) * math.pi;
    const b = ((i + 1) / 10 - 0.5) * math.pi;
    function rim(angle: number, z: number) {
      return new Vector3(39.76 * math.sin(angle), 11.3 + math.cos(angle) * 23.8, z);
    }
    pane(rim(a, -43), rim(b, -43), 0.19, glass);
    s.beam('Purlin', rim(a, 0), rim(a, -86), 0.28, frame, metal);
    for (let j = 0; j <= 5; j++) {
      s.beam('Rib', rim(a, -j * 17.2), rim(b, -j * 17.2), 0.41, frame, metal);
    }
  }
  for (const d of [-1, 1]) {
    s.box('KneeWall', d * 39.58, 1.73, -43, 0.8, 3.46, 86, frame, true);
    s.box('Light', d * 39.58, 7.39, -43, 0.19, 7.92, 86, glass, true, Enum.Material.Glass).Transparency =
      0.64;
    for (let i = 0; i <= 10; i++) {
      s.box('Stud', d * 39.58, 5.7, -8.58 * i, 0.43, 11.4, 0.44, frame, true, metal);
    }
    s.box('Facade', d * 27.9, 6.03, -0.22, 24, 12.06, 0.66, glass, true, Enum.Material.Glass).Transparency =
      0.44;
    s.box('Jamb', 16 * d, 6.03, 0, 0.67, 12.06, 0.91, frame, true, metal);
    s.box('Cornice', 0, 11.76, -43 + d * 42.95, 80, 0.77, 0.65, frame, false, metal);
  }
  s.box('Wall', 0, 1.76, -85.6, 80, 3.52, 0.82, frame, true);
  s.box('Wall', 0, 7.57, -85.6, 80, 8.25, 0.18, glass, true, Enum.Material.Glass).Transparency = 0.46;
  for (let i = -4; i <= 4; i++) {
    const x = i * 8.28;
    const height = 11.28 + 23.51 * math.sqrt(1 - (x / 40) ** 2);
    s.box('Bar', x, height / 2, -85.6, 0.39, height, 0.34, frame, false, metal);
  }
  const sign = s.box('Time', 0, 12.6, 0.32, 19.7, 3.81, 0.62, ink);
  s.sign(sign, vigil.sign, ivory, Enum.NormalId.Back);
  for (let i = 0; i < 4; i++) {
    const z = -10 - i * 21;
    s.box('Chain', 0, 28, z, 0.093, 14, 0.082, frame);
    const light = s.box('Lantern', 0, 20.9, z, 10.71, 0.32, 0.93, ivory, false, neon);
    s.lamp(light, i % 2 === 0 ? petals : glass, 31, 1.69);
  }
}

function seed(s: Stage, position: Vector3, scale: number) {
  const flower = s.at(new CFrame(position));
  oval(flower, 'Seed', CFrame.identity, new Vector3(1.45, 1.14, 0.81).mul(scale), ink);
  oval(flower, 'White', new CFrame(0, 0, 0.173 * scale), new Vector3(1.37, 0.96, 0.58).mul(scale), chalk);
  oval(flower, 'Dark', new CFrame(0, 0, 0.436 * scale), new Vector3(0.73, 0.78, 0.25).mul(scale), ink);
  oval(
    flower,
    'Spark',
    new CFrame(-0.117 * scale, 0.139 * scale, 0.562 * scale),
    new Vector3(0.139, 0.139, 0.071).mul(scale),
    chalk,
    neon,
  );
}

function fruit(s: Stage, id: number) {
  oval(s, 'Stalk', new CFrame(0, 1.41, 0), new Vector3(1.43, 3.6, 1.31), ivory);
  oval(s, 'Frill', new CFrame(0, 1.95, 0), new Vector3(2.03, 0.58, 1.83), shade);
  oval(s, 'Gills', new CFrame(0, 2.74, 0), new Vector3(4.78, 0.86, 4.12), ivory);
  oval(s, 'Cap', new CFrame(0, 3.22, 0), new Vector3(4.92, 2.62, 4.28), poppy);
  for (let i = 0; i < 12; i++) {
    const angle = (i * turn) / 12;
    const ring = i % 2 === 0 ? 0.74 : 0.47;
    const dot = new CFrame(
      2.46 * ring * math.cos(angle),
      3.22 + 1.31 * math.sqrt(1 - ring ** 2),
      2.14 * ring * math.sin(angle),
    );
    oval(s, 'Scale', dot, new Vector3(0.44, 0.26, 0.48), chalk);
  }
  seed(s, new Vector3(0, 3.29, 1.92), 1.68);
  const halo = oval(
    s,
    'Chime',
    new CFrame(0, id === 2 ? 0.696 : 0.146, 0),
    new Vector3(6, 0.19, 6),
    gold,
    neon,
  );
  halo.SetAttribute('Petal', id);
  s.lamp(halo, petals, 10, 0);
  s.box('Pedestal', 0, 1.6, 0, 2.64, 3.24, 2.57, ink, true).Transparency = 1;
  const plate = s.box('Number', 0, 1.21, 1.39, 1.63, 1.81, 0.17, ink);
  s.sign(plate, tostring(id), ivory, Enum.NormalId.Back);
  s.action(`Petal${id}`, 0, 2.67, 2.21, 5.8);
}

function border(s: Stage) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = (23 + 6 * math.sin(i * 3.41)) * side;
      const z = -15 - i * 8.67;
      const height = 1.64 + math.sin(i + side) * 1.09;
      const stem = s.at(new CFrame(x, 0, z).mul(CFrame.Angles(0, -0.47 * side, 0.14 * math.sin(i))));
      limb(stem, 'Stem', new Vector3(0, 0, 0), new Vector3(0, height, 0), 0.17, grass);
      for (let j = 0; j < 7; j++) {
        const cf = new CFrame(0, height, 0)
          .mul(CFrame.Angles(0, 0, (j * turn) / 7))
          .mul(new CFrame(0, 0.724, 0));
        oval(stem, 'Petal', cf, new Vector3(0.57, 1.41, 0.17), ivory);
      }
      seed(stem, new Vector3(0, height, 0.087), 0.87);
    }
  }
}

export function glasshouse(room: Stage) {
  const s = room.at(garden, 'Glasshouse');
  room.model.SetAttribute('Presence', s.cf.mul(dais));
  shell(s);
  border(s);
  ferns(s);
  const tripod = new Vector3(-6.75, 0, -31.65);
  camera(s, 'Park', tripod, new Vector3(0, 8.47, -56));
  const proof = s.detail('EvidencePark');
  for (let j = 0; j < 6; j++) {
    const angle = (j * turn) / 6;
    const p = new Vector3(10.64 * math.cos(angle), 8.71 + 6.23 * math.sin(angle), -55.2);
    const glint = proof.at(CFrame.lookAt(p, tripod).mul(CFrame.Angles(0, math.pi, 0)));
    for (let i = 0; i < 7; i++) {
      const pose = CFrame.Angles(0, 0, (i * turn) / 7).mul(new CFrame(0, 0.936, 0));
      oval(glint, 'Bloom', pose, new Vector3(0.61, 1.84, 0.23), ivory);
    }
    seed(glint, new Vector3(0, 0, 0.17), 1.14);
  }
  for (let i = 0; i < 10; i++) {
    s.box('Stone', 0, 0.043, -1.4 - i * 2.72, 8.4, 0.074, 2.61, path, false, Enum.Material.Slate);
  }
  const book = s.at(new CFrame(3.46, 0, -27), 'Lectern');
  book.box('Stand', 0, 1.73, 0, 0.57, 3.45, 0.49, frame, true, metal);
  book.box('Music', 0, 3.58, 0, 3.61, 0.4, 2.23, ivory, true);
  for (let i = -3; i <= 3; i++) {
    book.box('Staff', 0, 3.807, 0.226 * i, 2.94, 0.03, 0.031, ink);
  }
  book.action('Song', 0, 4, 0.51, 7);
  steps.forEach((p, i) => {
    const singer = s.at(new CFrame(p), 'Singer');
    fruit(i === 1 ? singer.at(new CFrame(0, -0.55, 0)) : singer, i + 1);
  });
  const plinth = s.at(dais);
  oval(plinth, 'Dais', CFrame.identity, new Vector3(9.51, 0.41, 9.51), ivory);
  plinth.box('Roots', 0, 2.71, 0, 4.29, 5.33, 4.23, frame, true).Transparency = 1;
  const foot = plinth.box('Footlight', 0, 0.25, 4.8, 1.69, 0.14, 0.68, ivory, false, neon);
  s.lamp(foot, ivory, 21, 1.63);
  for (const d of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      const sprig = plinth.at(CFrame.Angles(0, d * (0.47 + j * 0.196), 0));
      oval(
        sprig,
        'Moss',
        new CFrame(0, 0.15, 5.24),
        new Vector3(1.83, 0.61, 1.27),
        grass.Lerp(frame, 0.42 + 0.36 * math.cos(j)),
      );
    }
  }
}
