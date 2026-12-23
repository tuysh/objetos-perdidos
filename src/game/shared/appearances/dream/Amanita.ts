// La base queda en el suelo. Los tres ejemplares comparten las mallas,
// pero el sombrero, las pupilas y los pliegues responden por separado.
import { eye } from './GlassEye';
import { chalk, copper, ink, ivory, joint, limb, oval, poppy, turn } from './Porcelain';
import { gazePatterns, type Pattern } from './Portrait';
import { Stage } from './Stage';
import { lamellae, pileus, skin } from './sculpt/Pileus';
import { stipe } from './sculpt/Stipe';

const mushroom = Color3.fromRGB(179, 34, 31);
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

function hood(s: Stage) {
  oval(s, 'Cap', new CFrame(0.084, 0.23, 0), new Vector3(5.21, 2.84, 4.73), mushroom);
  oval(s, 'Pileus', new CFrame(0.076, 0.043, 0), new Vector3(5.29, 2.27, 4.82), poppy);
  oval(s, 'Flesh', new CFrame(0, -0.43, 0), new Vector3(5.17, 0.81, 4.79), lamella);
  for (let i = 0; i < 29; i++) {
    const a = i * 2.39996;
    const p = skin(a, 0.24 + i / 47);
    if (p.Z > 0 && math.abs(p.X) < 1.37 && p.Y < 1.15) {
      continue;
    }
    const size = 0.319 + 0.132 * math.sin(i * 7.21);
    const cf = new CFrame(p).mul(CFrame.Angles(0, a, 0)).mul(CFrame.Angles(0.98 - i / 32, 0, 0));
    oval(s, 'Velum', cf, new Vector3(size, 0.26, size * 0.91), i % 2 === 0 ? ivory : chalk);
  }
  for (let j = 0; j < 44; j++) {
    const a = (turn * j) / 44;
    const endPoint = skin(a, 0);
    limb(s, 'Gill', new Vector3(0, -0.97, 0), endPoint, 0.132, j % 2 === 0 ? lamella : ivory);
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
