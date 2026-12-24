// La foto de prueba no cuenta como negativo. Al volver a la mesa el mismo visor
// permite comprobar qué ha cambiado con la pluma. Nunca cambia de sala al jugador.
import { Colors as C } from 'common/shared/Theme';
import * as Items from 'game/shared/appearances/Items';
import { VIGIL } from 'game/shared/Config';
import { lane } from 'game/shared/dream/Vigil';
import { vigil, wings } from 'game/shared/story/Vigil';
import { WorldCopy as Copy } from 'game/shared/story/WorldCopy';
import { chalk, copper, fabric, gold, ink, ivory, limb, neon, oval, poppy, turn } from './Porcelain';
import { tripod } from './SideRoom';
import type { Stage } from './Stage';

const brass = Enum.Material.Metal;
const thread = Color3.fromRGB(168, 59, 40);
const oak = Color3.fromRGB(109, 68, 50);

const wood = Color3.fromRGB(153, 89, 65);

export function drawDesk(s: Stage, frame: boolean) {
  s.box('Desk', 0, 2.52, 0, 7, 0.38, 3.3, wood, true, Enum.Material.WoodPlanks);
  s.box('Cloth', 0, 2.73, 0, 3.6, 0.05, 3.36, C.butter);
  for (const x of [-3, 3]) {
    for (const z of [-1.26, 1.26]) {
      s.box('Leg', x, 1.2, z, 0.32, 2.4, 0.32, wood, true, Enum.Material.Wood);
    }
  }
  const plaque = s.box('Drawer', 0, 1.93, 1.61, 3.4, 0.96, 0.3, C.paper);
  s.sign(plaque, Copy.refuge.sellSign, C.ink, Enum.NormalId.Back);
  if (frame) {
    Items.build(
      'Foto',
      s.cf.mul(new CFrame(0.9, 2.78, -0.44)).mul(CFrame.Angles(0, math.pi, 0)),
      1.55,
      s.parent,
    );
  }
  s.part(
    'Note',
    new CFrame(-0.65, 2.79, 0).mul(CFrame.Angles(0, 0.27, 0)),
    new Vector3(1.57, 0.06, 2.1),
    C.paper,
  );
  for (let i = 1; i <= 5; i++) {
    s.part(
      'Ink',
      new CFrame(-0.65, 2.83, 0).mul(CFrame.Angles(0, 0.27, 0)).mul(new CFrame(0, 0, i * 0.23 - 0.8)),
      new Vector3(1 + (i % 2) * 0.3, 0.02, 0.04),
      C.inkSoft,
    );
  }
  Items.build('Vela', s.cf.mul(new CFrame(2.83, 2.75, 0.54)), 1.46, s.parent);
  finishDesk(s);
}

function finishDesk(s: Stage) {
  const desk = s.at(CFrame.identity, 'Heirloom');
  for (const d of [-1, 1]) {
    const panel = desk.at(new CFrame(0, 0, d * 1.64));
    panel.box('Hem', 0, 2.42, 0, 3.601, 0.643, 0.07, C.butter, false, fabric);
    panel.box('Selvedge', 0, 2.147, 0, 3.605, 0.051, 0.083, thread);
    for (let i = -8; i <= 8; i++) {
      const edge = new CFrame(i * 0.205, 2.063, 0).mul(CFrame.Angles(0, 0, 0.094 * math.sin(i * 2.31)));
      oval(panel, 'Fringe', edge, new Vector3(0.062, 0.206, 0.047), ivory, fabric);
    }
    for (const side of [-1, 1]) {
      const foot = panel.at(new CFrame(3 * side, 0, -0.381 * d));
      foot.box('Ferrule', 0, 0.207, 0, 0.367, 0.371, 0.369, oak, false, brass);
      foot.box('Slide', 0, 0.406, 0, 0.399, 0.068, 0.386, gold, false, brass);
      panel.box('Corner', side * 3.271, 2.52, 0, 0.416, 0.303, 0.056, oak, false, brass);
      oval(
        panel,
        'Rivet',
        new CFrame(side * 3.288, 2.516, d * 0.031),
        new Vector3(0.102, 0.104, 0.064),
        gold,
        brass,
      );
    }
    desk.box('Ribbon', d * 1.608, 2.769, 0, 0.071, 0.023, 3.331, thread, false, fabric);
    desk.box('Bar', 3 * d, 1.913, 0, 0.246, 0.28, 2.517, oak, false, Enum.Material.Wood);
    const handle = desk.at(new CFrame(d * 2.079, 1.943, 1.432));
    handle.box('DrawerFace', 0, 0, 0, 0.777, 0.772, 0.272, oak, false, Enum.Material.Wood);
    oval(handle, 'Pull', new CFrame(0, 0, 0.22), new Vector3(0.363, 0.351, 0.29), gold, brass);
  }
  desk.box('DrawerBase', 0, 1.91, 0, 5.03, 0.899, 2.839, oak, false, Enum.Material.Wood);
  const pencil = desk.at(new CFrame(-1.986, 2.791, 0.478).mul(CFrame.Angles(0, 0.81, 0)));
  pencil.box('Lead', 0, 0, 0, 0.112, 0.091, 1.61, poppy, false, Enum.Material.Wood);
  pencil.box('Cap', 0, 0, -0.706, 0.122, 0.095, 0.132, gold, false, brass);
  pencil.box('Tip', 0, 0, 0.84, 0.073, 0.062, 0.16, ink);
  oval(desk, 'Seal', new CFrame(-0.47, 2.843, 0.78), new Vector3(0.393, 0.035, 0.366), thread);
  for (let i = 0; i < 6; i++) {
    const petal = new CFrame(-0.47, 2.869, 0.78).mul(CFrame.Angles(0, (i * turn) / 6, 0));
    oval(desk, 'Sun', petal.mul(new CFrame(0, 0, 0.069)), new Vector3(0.038, 0.017, 0.109), gold);
  }
  const wick = desk.at(new CFrame(2.83, 3.806, 0.54));
  limb(wick, 'Wick', new Vector3(0, -0.056, 0), new Vector3(0, 0.189, 0), 0.034, ink);
  const fire = oval(wick, 'Flame', new CFrame(0, 0.293, 0), new Vector3(0.206, 0.481, 0.213), gold, neon);
  s.lamp(fire, C.butter, 7, 0.92);
  oval(wick, 'Core', new CFrame(0.023, 0.215, 0.036), new Vector3(0.121, 0.268, 0.146), chalk, neon);
}

export function firstPrint(room: Stage) {
  const camera = room.at(new CFrame(6.17, 0, -5.92).mul(CFrame.Angles(0, -0.32, 0)), 'Camera');
  tripod(camera, vigil.test);
  // La cuerda queda en el mundo. La foto que se sujeta con las dos pinzas
  // pertenece a quien la colgó y se construye en su cliente.
  const rack = room.at(new CFrame(13.53, 3.84, -1.09).mul(CFrame.Angles(0, -0.63, 0)), 'DryingLine');
  room.model.SetAttribute('PrintGate', rack.cf);
  for (const side of [-1, 1]) {
    rack.box('Post', side * 2.56, -0.45, -0.11, 0.15, 6.86, 0.15, oak, false, Enum.Material.Wood);
    rack.box('Peg', side * 1.56, 2.59, 0.022, 0.22, 0.68, 0.26, gold);
  }
  rack.box('Cord', 0, 2.75, -0.053, 5.21, 0.055, 0.055, thread);
  const label = rack.box('Label', 0, 3.22, 0, 4.08, 0.67, 0.21, ink);
  rack.sign(label, wings.line, ivory, Enum.NormalId.Back);
  camera.action('Contact', 0, 4, 1.3, 6);
  // Una tira pálida sale de la ranura. Después de cada encuentro recupera el color.
  const page = camera.at(new CFrame(0, 2.133, 0.991).mul(CFrame.Angles(-0.061, 0, 0)));
  page.box('Paper', 0, 0, 0, 1.66, 1.28, 0.075, ivory);
  for (const d of [-1, 1]) {
    const mark = page.at(new CFrame(0.389 * d, 0.054, 0.061));
    mark.box('Faded', 0, 0, 0, 0.681, 0.89, 0.068, ink);
    const found = mark.detail(d < 0 ? 'Feather' : 'Petal');
    if (d < 0) {
      const stem = CFrame.Angles(0, 0, -0.541);
      oval(found, 'Plume', stem, new Vector3(0.268, 0.73, 0.129), chalk, neon);
      found.part('Split', stem.mul(new CFrame(0, -0.05, 0.071)), new Vector3(0.037, 0.692, 0.048), copper);
    } else {
      for (let i = 0; i < 7; i++) {
        const cf = CFrame.Angles(0, 0, (turn * i) / 7).mul(new CFrame(0, 0.173, 0.056));
        oval(found, 'Petal', cf, new Vector3(0.103, 0.269, 0.083), chalk, neon);
      }
      oval(found, 'Seed', new CFrame(0, 0, 0.117), Vector3.one.mul(0.183), gold);
    }
  }
  const watch = lane.mul(new Vector3(0, 4.92, -VIGIL.distance + 29));
  const angel = lane.mul(new Vector3(0, 10.49, -VIGIL.distance - 10));
  room.view('Contact', watch, angel);
}
