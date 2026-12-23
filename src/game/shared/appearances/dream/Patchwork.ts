// Sol le prestó la forma y cosió el cuello. El cuerpo de tela cuelga del
// esqueleto de Eco para conservar el gesto y la voz del acompañante.
import * as Rig from 'common/shared/Rig';
import { copper, fabric, gold, ivory, limb, oval, turn } from './Porcelain';
import { Stage } from './Stage';
import { witness } from './Witness';

const canvas = Color3.fromRGB(212, 197, 163);
const worn = Color3.fromRGB(148, 121, 99);
const blush = Color3.fromRGB(209, 133, 118);
const rust = Color3.fromRGB(131, 51, 43);
const floss = Color3.fromRGB(251, 228, 190);
const lining = Color3.fromRGB(120, 115, 114);
const leather = Color3.fromRGB(78, 50, 42);

function costume(cf: CFrame, name: string, parent: Instance) {
  const layer = new Stage('Field', cf.mul(CFrame.Angles(0, math.pi, 0)), {}, 0, 0);
  layer.model.Name = name;
  layer.model.Parent = parent;
  return layer;
}

function mask(s: Stage) {
  const shell = new Vector3(1.674, 1.572, 1.472);
  oval(s, 'Linen', CFrame.identity, shell, canvas, fabric);
  oval(s, 'Face', new CFrame(0, -0.048, 0.103), new Vector3(1.584, 1.441, 1.346), ivory, fabric);
  // Una sola puntada se ha soltado en la sien.
  for (let i = 0; i < 25; i++) {
    const t = (i * turn) / 25;
    const at = new Vector3(0.814 * math.sin(t), 0.758 * math.cos(t) - 0.012, 0.191);
    const edge = new Vector3(math.cos(t) * 0.027, -math.sin(t) * 0.027, 0.084);
    limb(s, 'Stitch', at.sub(edge), at.add(edge), 0.025, i === 6 ? rust : worn, fabric);
    if (i === 6) {
      const loop = at.add(new Vector3(0.14, -0.026, 0.11));
      limb(s, 'Loose', at.add(edge), loop, 0.026, rust);
      limb(s, 'Loose', loop, loop.add(new Vector3(-0.074, -0.286, 0.024)), 0.022, rust);
    }
  }
  for (const d of [-1, 1]) {
    const cheek = s.at(new CFrame(d * 0.451, -0.138, 0.634).mul(CFrame.Angles(0, d * 0.53, d * 0.14)));
    oval(cheek, 'Darn', CFrame.identity, new Vector3(0.25, 0.139, 0.059), blush, fabric);
    for (let i = -1; i <= 1; i++) {
      const p = new Vector3(i * 0.061, 0, 0.035);
      limb(
        cheek,
        'Thread',
        p.sub(new Vector3(0.023, 0.029, 0)),
        p.add(new Vector3(0.023, 0.029, 0)),
        0.013,
        copper,
      );
    }
    const cf = new CFrame(0.29 * d, 0.064, 0.708).mul(CFrame.Angles(0, 0.235 * d, d * 0.06));
    witness(s, cf, 0.133, 'Echo');
  }
}

function collar(s: Stage) {
  oval(s, 'Neck', new CFrame(0, 1.143, 0), new Vector3(0.825, 0.796, 0.802), canvas, fabric);
  for (let i = 0; i < 16; i++) {
    const t = (i * turn) / 16;
    const pleat = s.at(CFrame.Angles(0, t, 0));
    oval(
      pleat,
      'Ruff',
      new CFrame(0, 0.92, 0.568).mul(CFrame.Angles(0.47, 0, 0)),
      new Vector3(0.38, 0.176, 0.64),
      i % 2 === 0 ? ivory : floss,
      fabric,
    );
    const a = new Vector3(-0.062, 0.868, 0.716);
    const b = new Vector3(0.059, 1.051, 0.555);
    limb(pleat, 'Repair', a, b, 0.038, rust, fabric);
  }
  // El hilo rojo termina en la primera presilla en lugar de desaparecer en el cuerpo.
  limb(s, 'Tail', new Vector3(0.022, 1.023, 0.65), new Vector3(-0.067, 0.562, 0.662), 0.026, rust);
  limb(s, 'Tail', new Vector3(-0.067, 0.562, 0.662), new Vector3(0.129, 0.426, 0.692), 0.022, rust);
}

function coat(s: Stage) {
  oval(s, 'Coat', new CFrame(0, -0.103, 0), new Vector3(1.791, 2.692, 1.328), canvas, fabric);
  oval(s, 'Hem', new CFrame(0, -0.893, 0), new Vector3(1.691, 0.954, 1.339), canvas, fabric);
  for (const d of [-1, 1]) {
    const lapel = s.at(new CFrame(0.367 * d, 0.047, 0.21).mul(CFrame.Angles(0, 0, -0.06 * d)));
    oval(lapel, 'Panel', CFrame.identity, new Vector3(0.918, 2.015, 0.89), canvas.Lerp(ivory, 0.156), fabric);
    const leg = s.at(new CFrame(0.393 * d, -1.45, 0).mul(CFrame.Angles(0, 0.104 * d, 0)));
    oval(leg, 'Stocking', CFrame.identity, new Vector3(0.441, 1.37, 0.451), lining, fabric);
    oval(leg, 'Sole', new CFrame(0, -0.737, 0.132), new Vector3(0.672, 0.157, 0.963), leather);
    oval(
      leg,
      'Shoe',
      new CFrame(0, -0.571, 0.143),
      new Vector3(0.641, 0.419, 0.94),
      worn,
      Enum.Material.Leather,
    );
    oval(leg, 'Strap', new CFrame(0, -0.411, 0.175), new Vector3(0.552, 0.166, 0.184), leather);
    oval(
      leg,
      'Clasp',
      new CFrame(d * 0.239, -0.399, 0.221),
      Vector3.one.mul(0.109),
      gold,
      Enum.Material.Metal,
    );
  }
  for (let i = 0; i < 3; i++) {
    const tag = s.at(new CFrame(0, 0.477 - 0.458 * i, 0.632 - (i === 0 ? 0.021 : 0)));
    oval(tag, 'Button', CFrame.identity, new Vector3(0.203, 0.203, 0.088), i === 2 ? rust : leather);
    for (const d of [-1, 1]) {
      const a = new Vector3(0.041, 0.047 * d, 0.049);
      limb(tag, 'Cross', a, new Vector3(-a.X, -a.Y, a.Z), 0.016, floss);
    }
  }
  const patch = s.at(new CFrame(0.382, -0.911, 0.578).mul(CFrame.Angles(0, 0.46, 0.133)));
  patch.box('Patch', 0, 0, 0, 0.393, 0.358, 0.051, worn, false, fabric);
  for (let i = -1; i <= 1; i++) {
    for (const d of [-1, 1]) {
      patch.box('Herringbone', i * 0.127, d * 0.169, 0.036, 0.025, 0.093, 0.014, floss);
    }
  }
  oval(patch, 'Sun', new CFrame(0, 0, 0.041), new Vector3(0.173, 0.173, 0.035), gold);
}

function sleeve(s: Stage, d: number) {
  const wrist = new Vector3(0.067 * d, -1.103, 0.415);
  const elbow = new Vector3(-0.21 * d, -0.59, 0.051);
  const join = new Vector3(0.254 * d, 0.048, 0);
  limb(s, 'Sleeve', join, elbow, 0.581, canvas, fabric);
  oval(s, 'Shoulder', new CFrame(join), new Vector3(0.671, 0.708, 0.77), canvas, fabric);
  oval(s, 'Elbow', new CFrame(elbow), Vector3.one.mul(0.474), worn, fabric);
  limb(s, 'Sleeve', elbow, wrist, 0.45, canvas, fabric);
  oval(
    s,
    'Cuff',
    new CFrame(wrist).mul(CFrame.Angles(-0.63, 0, 0.51 * d)),
    new Vector3(0.532, 0.232, 0.472),
    floss,
    fabric,
  );
  const hand = s.at(new CFrame(wrist.add(new Vector3(0.132 * d, -0.192, 0.174))));
  oval(hand, 'Palm', CFrame.identity, new Vector3(0.379, 0.427, 0.286), ivory, fabric);
  oval(hand, 'Thumb', new CFrame(0.151 * d, 0, 0.046), new Vector3(0.187, 0.267, 0.123), ivory, fabric);
  for (let j = -1; j <= 1; j++) {
    oval(
      hand,
      'Finger',
      new CFrame(0.113 * j, -0.183, 0.015),
      new Vector3(0.13, 0.228 - 0.061 * math.abs(j), 0.123),
      ivory,
      fabric,
    );
  }
}

export function patchwork(model: Model, torso: BasePart, head: BasePart) {
  const body = costume(torso.CFrame, 'Tailor', torso);
  coat(body);
  collar(body);
  Rig.dressBone(body.model, torso);
  const face = costume(head.CFrame, 'Mask', head);
  mask(face);
  Rig.dressBone(face.model, head);
  for (const d of [-1, 1]) {
    Rig.addDressedBone(model, d < 0 ? 'ArmL' : 'ArmR', torso, new CFrame(d * 0.831, 0.657, 0), (cf, look) => {
      sleeve(costume(cf, 'Cloth', look), d);
    });
  }
  torso.Transparency = 1;
  head.Transparency = 1;
}
