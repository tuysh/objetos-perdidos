// La base queda en el suelo. Los tres ejemplares comparten las mallas,
// pero el sombrero, las pupilas y los pliegues responden por separado.
import { eye } from './GlassEye';
import { chalk, copper, ink, ivory, joint, limb, oval, turn } from './Porcelain';
import { gazePatterns, type Pattern } from './Portrait';
import { Stage } from './Stage';
import { lamellae, pileus } from './sculpt/Pileus';
import { stipe } from './sculpt/Stipe';

const mushroom = Color3.fromRGB(195, 32, 27);
const lamella = Color3.fromRGB(228, 198, 147);
const pigment = Color3.fromRGB(156, 59, 53);

function root(s: Stage) {
  oval(s, 'Stipe', new CFrame(0.056, 1.41, 0), new Vector3(1.1, 3.93, 1.23), ivory);
  oval(s, 'Volva', new CFrame(0, 0.31, 0), new Vector3(1.63, 0.99, 1.61), lamella);
  oval(s, 'Annulus', new CFrame(0, 2.19, 0), new Vector3(1.37, 0.67, 1.27), ivory);
  for (let i = 0; i < 14; i++) {
    const sprig = s.at(CFrame.Angles(0, (turn * i) / 14, 0));
    const y = 1.69 + 0.083 * math.sin(3 * i);
    limb(
      sprig,
      'Fold',
      new Vector3(0, 2.32, 0.39),
      new Vector3(0, y, 1.03),
      0.379,
      i % 2 === 0 ? ivory : lamella,
    );
    limb(
      sprig,
      'Mycelium',
      new Vector3(0, 0.29, 0.49),
      new Vector3(-0.13, 0.034, 1.53 + 0.46 * math.sin(i * 7.71)),
      0.128,
      lamella,
    );
  }
}

// En la versión de piezas, las motas y las láminas nacen en la superficie
// de sus respectivos elipsoides. Se conservan también al inclinar el sombrero.
const cap = new Vector3(2.64, 1.22, 2.38);
const flesh = new Vector3(cap.X * 0.912, 0.836, cap.Z * 0.912);

function veil(s: Stage) {
  const count = 41;
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996;
    const t = -0.345 + (1.345 * (i + 0.5)) / count;
    const w = math.sqrt(1 - t * t);
    const ray = new Vector3(math.sin(a) * w, t, math.cos(a) * w);
    const p = ray.mul(cap);
    if (p.Z > 0 && math.abs(p.X) < 1.41 && p.Y < 0.91) {
      continue;
    }
    const size = 0.336 + 0.146 * math.sin(i * 7.21);
    const normal = ray.div(cap);
    const cf = CFrame.lookAt(p, p.add(normal)).mul(CFrame.Angles(0, 0, a));
    oval(s, 'Velum', cf, new Vector3(size, 0.77 * size, 0.46 * size), i % 2 === 0 ? ivory : chalk);
  }
}

function hood(parent: Stage) {
  const red = parent.at(new CFrame(0.066, 0.444, -0.094));
  oval(red, 'Pileus', CFrame.identity, cap.mul(2), mushroom);
  veil(red);
  const base = parent.at(new CFrame(0.066, -0.056, -0.094));
  oval(base, 'Flesh', CFrame.identity, flesh.mul(2), lamella);
  for (let j = 0; j < 44; j++) {
    const a = (turn * j) / 44;
    const ray = new Vector3(math.sin(a), 0, math.cos(a));
    function edge(t: number) {
      return ray
        .mul(t)
        .sub(Vector3.yAxis.mul(math.sqrt(1 - t * t)))
        .mul(flesh);
    }
    const long = j % 2 === 0;
    const from = edge(long ? 0.18 : 0.44 + 0.067 * math.sin(14.1 * j));
    const to = edge(0.979);
    const cf = CFrame.lookAt(from.Lerp(to, 0.5), to);
    const size = new Vector3(0.113, long ? 0.559 : 0.407, to.sub(from).Magnitude);
    oval(base, 'Gill', cf, size, j % 3 === 0 ? lamella : ivory);
  }
}

export function amanita(cf: CFrame) {
  const base = new Stage('Park', cf, {}, 0, 0);
  base.model.Name = 'Amanita';
  const body = joint(base, CFrame.identity, 'Rootstock');
  root(body.at(CFrame.identity, 'Paper'));
  const head = joint(base, new CFrame(0, 3.15, 0), 'Parasol');
  hood(head.at(CFrame.identity, 'Paper'));
  const lens = head.at(new CFrame(0, 0.339, 2.094).mul(CFrame.Angles(-0.08, 0, 0.048)));
  oval(lens, 'Canthus', new CFrame(0, 0, -0.27), new Vector3(2.64, 1.86, 0.88), pigment);
  const gaze = eye(lens, 0.738, pigment, false);
  for (const d of [-1, 1]) {
    const side = lens.at(new CFrame(0.939 * d, -0.098, 0));
    const length = d > 0 ? 0.93 : 1.26;
    const p = new Vector3(0.032 * d, -length, 0.26);
    limb(side, 'Thread', new Vector3(0, 0, 0.27), p, 0.037, copper);
    oval(side, 'Tear', new CFrame(p), new Vector3(0.095, 0.286, 0.14), d < 0 ? ink : copper);
  }
  const patterns: Pattern[] = [
    { pivot: body, shapes: [stipe] },
    { pivot: head, shapes: [pileus, lamellae] },
    ...gazePatterns(gaze, false),
  ];
  return { base, body, head, lens, gaze, patterns, wings: [] as Stage[], isAngel: false };
}
