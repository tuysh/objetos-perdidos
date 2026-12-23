// Las marcas de la foto de prueba vuelven a aparecer a ambos lados de la cerradura.
// Toda la carpintería viaja con la hoja cuando cada jugador abre su propia puerta.
import { Colors as C } from 'common/shared/Theme';
import { copper, gold, hoop, ink, ivory, oval, turn } from './Porcelain';
import type { Stage } from './Stage';

const brass = Enum.Material.Metal;
const wood = Enum.Material.Wood;
const dark = Color3.fromRGB(54, 36, 44);
const oak = Color3.fromRGB(83, 49, 47);
const varnish = Color3.fromRGB(124, 79, 60);

function panel(s: Stage, y: number, h: number) {
  const frame = s.at(new CFrame(0, y, 0.31));
  frame.box('Bevel', 0, 0, 0, 2.81, h, 0.17, oak, false, wood);
  frame.box('Reveal', 0, 0, 0.061, 2.52, h - 0.29, 0.127, dark, false, wood);
  for (const side of [-1, 1]) {
    frame.box('Bead', side * 1.33, 0, 0.095, 0.056, h - 0.15, 0.047, varnish, false, wood);
    frame.box('Bead', 0, side * (h / 2 - 0.076), 0.095, 2.711, 0.056, 0.047, varnish, false, wood);
  }
}

function feather(s: Stage) {
  const pen = s.at(CFrame.Angles(0, 0, -0.516));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const reach = math.sqrt(1 - (t - 0.4) ** 2 * 2.49);
      const at = new CFrame(side * reach * 0.138, -0.287 + t * 0.836, 0.019);
      oval(
        pen,
        'Barb',
        at.mul(CFrame.Angles(0, 0, -side * 0.52)),
        new Vector3(0.183 * reach, 0.59 * reach, 0.06),
        i % 2 === 1 ? ivory : gold,
        brass,
      );
    }
  }
  oval(pen, 'Quill', new CFrame(0, -0.068, 0.047), new Vector3(0.051, 1.49, 0.051), copper, brass);
}

function rosette(s: Stage) {
  for (let i = 0; i < 8; i++) {
    const petal = CFrame.Angles(0, 0, (turn * i) / 8);
    oval(s, 'Petal', petal.mul(new CFrame(0, 0.441, 0.068)), new Vector3(0.272, 0.636, 0.094), ivory, brass);
    oval(s, 'Vein', petal.mul(new CFrame(0, 0.331, 0.113)), new Vector3(0.052, 0.343, 0.029), gold, brass);
  }
  oval(s, 'Centre', new CFrame(0, 0, 0.139), new Vector3(0.427, 0.427, 0.154), gold, brass);
}

function lock(s: Stage) {
  s.box('Plate', 0, -0.161, 0, 0.617, 1.469, 0.19, copper, false, brass);
  for (const side of [-1, 1]) {
    oval(s, 'Tip', new CFrame(0, side * 0.702 - 0.161, 0), new Vector3(0.632, 0.508, 0.174), copper, brass);
    oval(
      s,
      'Bolt',
      new CFrame(0, side * 0.778 - 0.161, 0.095),
      new Vector3(0.099, 0.099, 0.065),
      gold,
      brass,
    );
  }
  oval(s, 'Keyhole', new CFrame(0, -0.491, 0.101), new Vector3(0.158, 0.157, 0.051), ink);
  s.box('Stem', 0, -0.599, 0.109, 0.088, 0.176, 0.043, ink);
  oval(s, 'Socket', new CFrame(0, 0, 0.156), new Vector3(0.546, 0.536, 0.378), oak, brass);
  oval(s, 'Latch', new CFrame(0, 0, 0.492), new Vector3(0.727, 0.702, 0.67), gold, brass);
  hoop(s.at(new CFrame(0, 0, 0.761)), 0.216, 0.026, copper, 12);
}

export function buildDoor(house: Stage) {
  const door = house.at(CFrame.identity, 'ChapterDoor');
  door.box('Door', 0, 5.04, 0, 7.08, 9.72, 0.54, dark, true, wood);
  for (const side of [-1, 1]) {
    const leaf = door.at(new CFrame(1.66 * side, 0, 0));
    panel(leaf, 6.597, 5.572);
    panel(leaf, 2.028, 2.584);
    const seal = leaf.at(new CFrame(0, 5.855, 0.453), side < 0 ? 'Quill' : 'Flower');
    hoop(seal, 0.937, 0.043, copper, 20);
    if (side < 0) {
      feather(seal);
    } else {
      rosette(seal);
    }
    for (let i = 0; i < 4; i++) {
      oval(
        leaf,
        'Stud',
        new CFrame(0.559 * (i - 1.5), 3.567, 0.27),
        new Vector3(0.133, 0.134, 0.083),
        gold,
        brass,
      );
    }
  }
  lock(door.at(new CFrame(2.78, 4.29, 0.527), 'Lockset'));
  const light = house.box('Crack', 0, 0.164, -0.09, 7.037, 0.063, 0.062, C.butter, false, Enum.Material.Neon);
  house.lamp(light, C.butter, 5.2, 0.47);
}
