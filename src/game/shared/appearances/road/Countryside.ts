import * as LP from 'common/shared/LowPoly';
import { fence, hill, lip, metre, opening, rows, survey } from 'game/shared/road/Hills';
import { neighborhood, soles } from 'game/shared/road/Pasture';
import { point } from 'game/shared/road/Route';
import { lines } from 'game/shared/story/Road';
import { assemble, block, lettering, model } from './Parts';

const ivory = Color3.fromRGB(239, 240, 221);
const chalk = Color3.fromRGB(215, 226, 225);
const pine = Color3.fromRGB(152, 117, 79);
const zinc = Color3.fromRGB(107, 127, 143);
const ink = Color3.fromRGB(23, 28, 34);
const tower = Color3.fromRGB(173, 202, 219);
const mud = Color3.fromRGB(77, 56, 39);
const tread = Color3.fromRGB(124, 88, 59);

function beam(parent: Model, name: string, a: Vector3, b: Vector3, w: number, h: number, color: Color3) {
  return block(
    parent,
    name,
    CFrame.lookAt(a.Lerp(b, 0.5), b),
    new Vector3(w, h, b.sub(a).Magnitude),
    color,
    false,
    Enum.Material.Wood,
  );
}

function fenceLine(parent: Model, side: number) {
  const line = model(parent, side < 0 ? 'Oeste' : 'Este');
  const x = side * fence;
  const post = (y: number) => {
    const at = hill(x, y, 0.54);
    block(line, 'Poste', new CFrame(at), new Vector3(0.6, 5.03, 0.6), chalk, false, Enum.Material.Wood);
    block(line, 'Remate', new CFrame(at.add(Vector3.yAxis.mul(2.47))), new Vector3(0.64, 0.14, 0.64), ivory);
  };
  for (let i = 1; i <= 87; i++) {
    const y = 2.8 * i;
    if (side === 1 && i === 30) continue;
    post(y);
    if (i === 1) continue;
    const rail = x - side * 0.105;
    for (const lift of [0.29, 0.71, 1.13]) {
      if (side === 1 && i === 31) {
        // El fresno desnudo de los cortes apunta a las pisadas. Los dos
        // tablones caídos dejan intactos los 2,19 m de la abertura.
        for (const far of [false, true]) {
          const start = far ? y : y - 5.6;
          const edge = far ? opening[1] + lift * 0.49 : opening[0] - lift * 0.29;
          const a = hill(rail, start, lift),
            b = hill(rail + (far ? 0.11 : -0.09), edge, lift * 0.64);
          const broken = beam(line, 'Corte', a, b, 0.24, 0.55, ivory);
          for (const z of [-0.15, 0.15]) {
            const split = broken.CFrame.mul(new CFrame(0, z, -broken.Size.Z / 2 - 0.12)).mul(
              CFrame.Angles(0.21 * z, 0, 0),
            );
            block(line, 'Astilla', split, new Vector3(0.21, 0.17, 0.39 + z), pine, false, Enum.Material.Wood);
          }
        }
      } else beam(line, 'Travesaño', hill(rail, y - 2.8, lift), hill(rail, y, lift), 0.23, 0.54, ivory);
      if (y <= 105) {
        const bolt = block(
          line,
          'Clavo',
          new CFrame(hill(x - side * 0.145, y, lift)),
          new Vector3(0.075, 0.104, 0.104),
          zinc,
          false,
          Enum.Material.Metal,
        );
        bolt.Shape = Enum.PartType.Cylinder;
      }
    }
  }
}

function detour(parent: Model) {
  beam(parent, 'Tabla', hill(1.29, 81.8, 0.06), hill(1.73, 83.16, 0.06), 0.53, 0.24, ivory);
  beam(parent, 'Tabla', hill(2.63, 85.02, 0.06), hill(3.8, 85.46, 0.06), 0.53, 0.24, ivory);
  const base = new CFrame(hill(2.184, 86.83)).mul(CFrame.Angles(0, -0.45, 0));
  block(
    parent,
    'Señal',
    base.mul(new CFrame(0, 3, 0)),
    new Vector3(0.15, 6.3, 0.15),
    zinc,
    false,
    Enum.Material.Metal,
  );
  for (const inner of [false, true]) {
    const r = inner ? 2.3 : 2.54;
    LP.prism(
      [new Vector2(-r, -r * 0.6), new Vector2(r, -r * 0.6), new Vector2(0, r * 1.08)],
      0.075,
      base.mul(new CFrame(0, 6.8, inner ? 0.11 : 0)),
      { Name: 'Aviso', Parent: parent, Color: inner ? Color3.fromRGB(243, 187, 25) : ink },
    );
  }
  const sign = block(
    parent,
    'Años',
    base.mul(new CFrame(0, 6.04, 0.18)),
    new Vector3(3.03, 0.69, 0.035),
    ink,
  );
  sign.Transparency = 1;
  lettering(sign, lines.crossing, ink, 0.69);
  block(parent, 'Flecha', base.mul(new CFrame(0, 7.19, 0.194)), new Vector3(0.16, 1.18, 0.04), ink);
  for (const side of [-1, 1])
    block(
      parent,
      'Flecha',
      base.mul(new CFrame(0.2 * side, 7.58, 0.194)).mul(CFrame.Angles(0, 0, 0.78 * side)),
      new Vector3(0.15, 0.64, 0.04),
      ink,
    );
}

function district(parent: Model) {
  const west = model(parent, 'Barrio');
  for (const [x, y, angle] of rows(neighborhood)) {
    const pose = new CFrame(hill(x, y)).mul(CFrame.Angles(0, angle, 0));
    const house = model(west, 'Casa blanca');
    block(house, 'Fachada', pose.mul(new CFrame(0, 10, 0)), new Vector3(36, 34, 31), ivory);
    for (const side of [-1, 1]) {
      const roof = pose.mul(new CFrame(9.4 * side, 34.6, 0)).mul(CFrame.Angles(0, 0, -side * 0.67));
      block(house, 'Teja', roof, new Vector3(25.3, 1, 34), zinc);
      for (const level of [7, 19]) {
        block(
          house,
          'Marco',
          pose.mul(new CFrame(side * 10, level, 15.6)),
          new Vector3(6.8, 8.4, 0.4),
          chalk,
        );
        block(
          house,
          'Ventana',
          pose.mul(new CFrame(side * 10, level, 15.9)),
          new Vector3(5.9, 7.4, 0.36),
          ink,
        );
        block(
          house,
          'Parteluz',
          pose.mul(new CFrame(side * 10, level, 16.13)),
          new Vector3(0.36, 7.4, 0.36),
          chalk,
        );
      }
    }
    LP.prism([new Vector2(-18, 27), new Vector2(18, 27), new Vector2(0, 42)], 31, pose, {
      Parent: house,
      Color: ivory,
      Name: 'Frontón',
    });
    block(house, 'Puerta', pose.mul(new CFrame(0, 5, 15.57)), new Vector3(5.8, 10, 0.43), ink);
    block(house, 'Ático', pose.mul(new CFrame(0, 32, 15.57)), new Vector3(4.8, 5.8, 0.43), ink);
  }
  const top = hill(-158, 124);
  const tank = model(west, 'Depósito');
  for (let i = 0; i < 8; i++) {
    const leg = new CFrame(top).mul(CFrame.Angles(0, (i * math.pi) / 4, 0));
    const a = leg.PointToWorldSpace(new Vector3(15, -6, 0));
    const b = leg.PointToWorldSpace(new Vector3(11, 64, 0));
    beam(tank, 'Soporte', a, b, 1.08, 1.08, chalk);
    beam(tank, 'Cruz', a, leg.PointToWorldSpace(new Vector3(8, 62, 8)), 0.43, 0.43, tower);
  }
  for (const [z, h, w] of [
    [71, 22, 37],
    [61, 1.1, 40],
    [82, 1.4, 38],
  ]) {
    const cyl = block(
      tank,
      'Tanque',
      new CFrame(top.add(Vector3.yAxis.mul(z))).mul(CFrame.Angles(0, 0, math.pi / 2)),
      new Vector3(h, w, w),
      h > 2 ? tower : chalk,
    );
    cyl.Shape = Enum.PartType.Cylinder;
  }
  block(tank, 'Cúpula', new CFrame(top.add(Vector3.yAxis.mul(81))), new Vector3(37, 13, 37), chalk).Shape =
    Enum.PartType.Ball;
}

export function countryside(parent: Model) {
  // El pivote es el centro del zócalo del estudio, a ras del suelo.
  const delta = hill(0, 254).sub(point(lip.X, 2603.513, 450));
  for (const name of ['House', 'Yard'] as const) {
    const original = assemble(parent, name, delta);
    for (const p of original.GetDescendants())
      if (p.IsA('BasePart')) {
        p.CanCollide = false;
        p.CanQuery = false;
      }
  }
  fenceLine(parent, -1);
  fenceLine(parent, 1);
  detour(parent);
  district(parent);
}

// Medidas de la huella original en studs. El alcance se expresa en metros.
const sole = [
  [0, 0.32, 0.31],
  [0.63, 0.39, 0.52],
  [0.93, 0.32, 0.17],
];
const reach = 36 * metre;

interface Mark {
  heel: Vector3;
  toe: Vector3;
  frames?: CFrame[];
}

function ground(p: Vector3) {
  const { x, y } = survey(p);
  return hill(x, y, 0.01);
}

// Cada fragmento se apoya en su propia pendiente, también al cruzar
// la diagonal entre dos losas. El talón y la punta fijan el rumbo.
function contact(mark: Mark) {
  const shoe = CFrame.lookAt(mark.heel, mark.toe);
  const frames: CFrame[] = [];
  for (const [advance, width, length] of sole) {
    const center = ground(shoe.Position.add(shoe.LookVector.mul(advance)));
    const along = shoe.LookVector.mul(length / 2);
    const across = shoe.RightVector.mul(width / 2);
    const forward = ground(center.add(along)).sub(ground(center.sub(along)));
    const right = ground(center.add(across)).sub(ground(center.sub(across)));
    const pose = CFrame.lookAt(center, center.add(forward), right.Cross(forward).Unit);
    frames.push(pose);
    if (length > 0.2)
      for (const side of [-1, 1]) frames.push(pose.mul(new CFrame(0, 0.029, side * length * 0.21)));
  }
  return frames;
}

function impression() {
  const imprint = model(undefined, 'Pisada');
  const parts: Part[] = [];
  for (const [, width, length] of sole) {
    const base = block(
      imprint,
      'Suela',
      CFrame.identity,
      new Vector3(width, 0.052, length),
      mud,
      false,
      Enum.Material.Ground,
    );
    parts.push(base);
    if (length > 0.2)
      for (const _ of [-1, 1])
        parts.push(block(imprint, 'Estría', CFrame.identity, new Vector3(width * 0.89, 0.014, 0.049), tread));
  }
  for (const part of parts) part.CastShadow = false;
  return { imprint, parts };
}

export class Footprints {
  private readonly bands = new Map<number, Mark[]>();
  private readonly visible = new Map<Mark, ReturnType<typeof impression>>();
  private readonly spare: ReturnType<typeof impression>[] = [];
  private last?: Vector3;

  constructor() {
    for (const [x, y, xx, yy] of rows(soles)) {
      const heel = hill(x, y, 0.01);
      const band = math.floor(heel.X / reach);
      const marks = this.bands.get(band) ?? [];
      marks.push({ heel, toe: hill(xx, yy, 0.01) });
      this.bands.set(band, marks);
    }
  }

  update(parent: Model, pos: Vector3) {
    if (this.last && this.last.sub(pos).Magnitude < 3) return;
    this.last = pos;
    // Primero retirar las que quedan atrás para reutilizarlas en el mismo paso.
    for (const [mark, copy] of this.visible) {
      if (pos.sub(mark.heel).Magnitude < reach) continue;
      this.visible.delete(mark);
      copy.imprint.Parent = undefined;
      this.spare.push(copy);
    }
    const band = math.floor(pos.X / reach);
    for (let i = band - 1; i <= band + 1; i++) {
      const marks = this.bands.get(i);
      if (!marks) continue;
      for (const mark of marks) {
        if (this.visible.has(mark) || pos.sub(mark.heel).Magnitude >= reach) continue;
        const copy = this.spare.pop() ?? impression();
        const frames = (mark.frames ??= contact(mark));
        copy.parts.forEach((part, j) => (part.CFrame = frames[j]));
        copy.imprint.Parent = parent;
        this.visible.set(mark, copy);
      }
    }
  }

  clear() {
    for (const [, copy] of this.visible) copy.imprint.Destroy();
    for (const copy of this.spare) copy.imprint.Destroy();
    this.spare.clear();
    this.visible.clear();
    this.last = undefined;
  }
}
