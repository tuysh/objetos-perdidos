// El dormitorio ha llegado a la parada antes que el autobús. Una sola almohada.
import * as Furniture from 'common/shared/appearances/Furniture';
import * as LowPoly from 'common/shared/LowPoly';
import { PLATFORM_HEIGHT } from 'lobby/shared/Config';
import { BRASS, block, IVORY, model, WALNUT } from './Parts';

const WOOD = Enum.Material.Wood;
const CLOTH = Enum.Material.Fabric;
const QUILT = Color3.fromRGB(64, 96, 101);
const RUST = Color3.fromRGB(185, 86, 69);
const SHEET = Color3.fromRGB(246, 239, 218);
const LED = Color3.fromRGB(255, 73, 43);
const CASE = Color3.fromRGB(33, 29, 35);
const CARPET = Color3.fromRGB(153, 66, 41);
const RUG_TOP = PLATFORM_HEIGHT + 0.08;
const HEAD = -10.35;
const FOOT = -2.35;

// Seis segmentos encendidos en el 0, hueco en la derecha del 6, etc.
// El reloj se queda en 06:59. El del capítulo recoge el minuto siguiente.
function alarm(parent: Instance, top: CFrame) {
  const clock = model(parent, 'Alarm');
  const center = new CFrame(top.Position).mul(new CFrame(0, 0.52, 0));
  LowPoly.bevelBox(center, new Vector3(2.23, 1.04, 1.15), 0.13, { Parent: clock, Color: CASE });
  block(clock, 'Snooze', center.mul(new CFrame(0, 0.54, 0)), new Vector3(1.24, 0.09, 0.54), RUST);
  const digits = ['abcdef', 'acdefg', 'acdfg', 'abcdfg'];
  const strokes: [string, number, number][] = [
    ['a', 0, 0.33],
    ['b', 0.16, 0.165],
    ['c', 0.16, -0.165],
    ['d', 0, -0.33],
    ['e', -0.16, -0.165],
    ['f', -0.16, 0.165],
    ['g', 0, 0],
  ];
  for (const [i, digit] of ipairs(digits)) {
    const x = (i - 2.5) * 0.44 + (i > 2 ? 0.09 : -0.09);
    for (const [segment, dx, dy] of strokes) {
      const on = digit.find(segment, 1, true)[0] !== undefined;
      const size = dx === 0 ? new Vector3(0.28, 0.054, 0.03) : new Vector3(0.054, 0.27, 0.03);
      block(
        clock,
        'Segment',
        center.mul(new CFrame(x + dx, dy, 0.59)),
        size,
        on ? LED : Color3.fromRGB(65, 40, 42),
        on ? Enum.Material.Neon : Enum.Material.SmoothPlastic,
      );
    }
  }
  for (const y of [-0.12, 0.12]) {
    block(
      clock,
      'Colon',
      center.mul(new CFrame(0, y, 0.59)),
      Vector3.one.mul(0.065),
      LED,
      Enum.Material.Neon,
    );
  }
}

function nightstands(parent: Instance) {
  const left = Furniture.nightstand(
    new CFrame(-4.42, RUG_TOP, -8.96).mul(CFrame.Angles(0, math.pi, 0)),
    WALNUT,
    parent,
  );
  Furniture.lamp(left, IVORY, parent);
  const ceramic = block(
    parent,
    'Ceramic',
    left.mul(new CFrame(0, 0.51, 0)),
    new Vector3(0.76, 1, 0.76),
    QUILT,
  );
  ceramic.Shape = Enum.PartType.Ball;
  const right = Furniture.nightstand(
    new CFrame(4.42, RUG_TOP, -8.96).mul(CFrame.Angles(0, math.pi, 0)),
    WALNUT,
    parent,
  );
  alarm(parent, right);
}

// Las rayas recorren el mismo pliegue que la tela, incluso en la caída de los dos lados.
function quilt(parent: Instance) {
  const profile = [
    [-2.94, 1.08],
    [-2.81, 2.35],
    [-2.48, 2.54],
    [-1.61, 2.62],
    [-0.55, 2.44],
    [0.68, 2.58],
    [1.89, 2.47],
    [2.5, 2.59],
    [2.85, 2.32],
    [2.99, 1.3],
  ];
  const bands: [number, Color3][] = [
    [-8.03, IVORY],
    [-7.64, QUILT],
    [-7.12, IVORY],
    [-7.01, RUST],
    [-6.78, IVORY],
    [-6.67, QUILT],
    [-4.7, QUILT],
    [-3.44, IVORY],
    [-3.32, RUST],
    [-3.1, IVORY],
    [-2.99, QUILT],
    [-2.43, QUILT],
  ];
  let previous: Vector3[] = [];
  let color = IVORY;
  for (const [z, nextColor] of bands) {
    const row = profile.map(([x, y]) => {
      const ripple = math.sin(x * 2 + z) * 0.09;
      return new Vector3(x, RUG_TOP + y + ripple, z + ripple * 0.6);
    });
    const props = { Parent: parent, Name: 'Quilt', Material: CLOTH, Color: color };
    for (let i = 1; i < previous.size(); i++) {
      LowPoly.triangle(previous[i - 1], row[i - 1], previous[i], props);
      LowPoly.triangle(previous[i], row[i - 1], row[i], props);
    }
    previous = row;
    color = nextColor;
  }
}

function rug(parent: Instance) {
  block(
    parent,
    'Rug',
    new CFrame(0, RUG_TOP - 0.04, -6.4),
    new Vector3(12.4, 0.08, 10.6),
    CARPET,
    Enum.Material.Carpet,
    true,
  );
  for (const inset of [0.21, 0.39]) {
    for (const side of [-1, 1]) {
      block(
        parent,
        'Thread',
        new CFrame(side * (6.2 - inset), RUG_TOP, -6.4),
        new Vector3(0.05, 0.025, 10.6 - 2 * inset),
        IVORY,
        CLOTH,
      );
      block(
        parent,
        'Thread',
        new CFrame(0, RUG_TOP, -6.4 + side * (5.3 - inset)),
        new Vector3(12.4 - 2 * inset, 0.025, 0.05),
        IVORY,
        CLOTH,
      );
    }
  }
}

export function bed(parent: Instance) {
  const frame = model(parent, 'Bed');
  rug(frame);
  const middle = (HEAD + FOOT) / 2;
  for (const side of [-1, 1]) {
    const x = 2.68 * side;
    block(frame, 'Rail', new CFrame(x, RUG_TOP + 1, middle), new Vector3(0.26, 0.64, 8), WALNUT, WOOD);
    for (const z of [HEAD, FOOT]) {
      const h = z === HEAD ? 4.75 : 2.2;
      block(frame, 'Post', new CFrame(x, RUG_TOP + h / 2, z), new Vector3(0.4, h, 0.4), WALNUT, WOOD);
      const finial = block(
        frame,
        'Finial',
        new CFrame(x, RUG_TOP + h, z),
        Vector3.one.mul(0.54),
        BRASS,
        Enum.Material.Metal,
      );
      finial.Shape = Enum.PartType.Ball;
    }
  }
  for (let i = -6; i <= 6; i++) {
    block(
      frame,
      'Spindle',
      new CFrame(i * 0.38, RUG_TOP + 3.15, HEAD),
      new Vector3(0.22, 2.18, 0.2),
      WALNUT,
      WOOD,
    );
  }
  block(
    frame,
    'Crown',
    new CFrame(0, RUG_TOP + 4.34, HEAD),
    new Vector3(5.32, 0.42, 0.35),
    WALNUT,
    WOOD,
    true,
  );
  block(
    frame,
    'Mattress',
    new CFrame(0, RUG_TOP + 1.73, middle),
    new Vector3(5.36, 1.1, 7.84),
    SHEET,
    CLOTH,
    true,
  );
  block(
    frame,
    'Footboard',
    new CFrame(0, RUG_TOP + 1.42, FOOT),
    new Vector3(5.4, 1.14, 0.32),
    WALNUT,
    WOOD,
    true,
  );
  LowPoly.bevelBox(
    new CFrame(0, RUG_TOP + 2.62, -9.04).mul(CFrame.Angles(0.18, -0.06, 0)),
    new Vector3(3.92, 0.79, 1.91),
    0.29,
    { Parent: frame, Color: SHEET, Material: CLOTH },
  );
  quilt(frame);
  nightstands(frame);
  // El aviso queda a la vista en primera persona incluso al acercarse al pie de la cama.
  const ticket = block(frame, 'Ticket', new CFrame(0, 4.05, FOOT - 1.25), Vector3.one, QUILT);
  ticket.Transparency = 1;
  ticket.CastShadow = false;
  return ticket;
}
