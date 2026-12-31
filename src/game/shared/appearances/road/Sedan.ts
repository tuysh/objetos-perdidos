import { point } from 'game/shared/road/Route';
import { block, lamp, model } from './Parts';

const steel = Color3.fromRGB(210, 212, 212);
const trim = Color3.fromRGB(30, 26, 34);
const gold = Color3.fromRGB(255, 210, 129);
const angle = CFrame.Angles(0, math.rad(-3.896), 0);
export const hinge = new CFrame(point(3.424, 27.93));
export const ring = new CFrame(point(6.576, 25.849, 3.865));

function hoop(parent: Model, name: string, center: CFrame, radius: number, width: number, color: Color3) {
  const count = 24;
  for (let i = 0; i < count; i++) {
    const cf = center.mul(CFrame.Angles(0, 0, (i * 2 * math.pi) / count)).mul(new CFrame(0, radius, 0));
    block(parent, name, cf, new Vector3((6.4 * radius) / count, width, width), color);
  }
}

// La lámina de vidrio y la moldura originales cubren las dos puertas.
function splitDoor(car: Model) {
  const door = model(car, 'DriverDoor');
  for (const name of [
    'Puerta.002',
    'Guarnecido.001',
    'Seguro_manual.001',
    'Manija.001',
    'Brazo',
    'Espejo',
    'Luna',
  ]) {
    const part = car.FindFirstChild(name);
    if (part) part.Parent = door;
  }
  car.FindFirstChild('Ventanillas')?.Destroy();
  car.FindFirstChild('Moldura')?.Destroy();
  for (const front of [true, false]) {
    const parent = front ? door : car;
    const glass = block(
      parent,
      'Window',
      new CFrame(front ? point(3.52, 25.58, 3.98) : point(3.22, 21.48, 3.98))
        .mul(angle)
        .mul(CFrame.Angles(0, 0, -0.25)),
      new Vector3(0.038, 1.91, front ? 3.54 : 4.15),
      Color3.fromRGB(219, 236, 244),
    );
    glass.Transparency = 0.78;
    block(
      parent,
      'Strip',
      new CFrame(front ? point(3.06, 25.69, 1.635) : point(2.8, 21.84, 1.635)).mul(angle),
      new Vector3(0.078, 0.15, 3.67),
      trim,
    );
  }
  block(door, 'Pull', new CFrame(point(3.66, 25.79, 2.63)).mul(angle), new Vector3(0.22, 0.14, 0.83), trim);
}

// El FBX agrupa las puertas con la carrocería. Al abrir, usamos las
// piezas separadas del mismo plano, conservando las ruedas y el interior FBX.
const exterior = new Set([
  'Chasís',
  'Cofre',
  'Cajuela',
  'Piso',
  'Puerta',
  'Guarnecido',
  'Manija',
  'Seguro_manual',
  'Moldura',
  'Ventanillas',
  'Pilar',
  'Brazo',
  'Espejo',
  'Luna',
  'Medallón',
  'Parabrisas',
  'Limpiaparabrisas',
  'Toldo',
  'Defensa',
  'Cromo',
  'Placa',
  'Bisel',
  'Piloto',
  'Intermitente',
  'Estría',
  'Parrilla',
  'Rejilla',
  'Antena',
]);

export function openingShell(car: Model) {
  const shell = model(car, 'OpenBody');
  for (const p of car.GetChildren()) {
    if (p.IsA('BasePart') && !p.CanCollide && exterior.has(p.Name.split('.')[0])) p.Parent = shell;
  }
  splitDoor(shell);
  for (const p of shell.GetDescendants()) {
    if (!p.IsA('BasePart')) continue;
    p.SetAttribute('OpenAlpha', p.Transparency);
    p.Transparency = 1;
    p.CastShadow = false;
  }
}

export function prepareDriver(car: Model, keys: Model, imported: boolean) {
  if (!imported) {
    splitDoor(car);
    for (const child of car.GetChildren()) {
      const base = child.Name.split('.')[0];
      if (base === 'Llave' || base === 'Diente') child.Parent = keys;
    }
    hoop(keys, 'Ring', ring, 0.18, 0.047, steel);
    hoop(keys, 'Link', ring.mul(new CFrame(0, -0.217, 0)), 0.078, 0.03, steel);
  }
  block(car, 'Ignition', new CFrame(point(5.995, 25.64, 2.52)), new Vector3(0.43, 0.43, 0.29), steel);
  block(car, 'Lock', new CFrame(point(5.995, 25.48, 2.52)), new Vector3(0.28, 0.28, 0.05), trim);
  block(car, 'Slot', new CFrame(point(5.995, 25.45, 2.52)), new Vector3(0.05, 0.19, 0.027), steel);
  block(car, 'Lights', new CFrame(point(4.06, 25.6, 2.63)), new Vector3(0.58, 0.14, 0.15), trim);
  block(car, 'Selector', new CFrame(point(3.83, 25.6, 2.63)), new Vector3(0.11, 0.16, 0.17), steel);
  // El aro del volante es una curva, ausente en el montaje de cajas.
  if (!imported)
    hoop(
      car,
      'Volante',
      new CFrame(point(5.003, 25.3, 2.94)).mul(angle).mul(CFrame.Angles(-0.411, 0, 0)),
      0.77,
      0.134,
      trim,
    );
  const bulb = block(car, 'Dome', new CFrame(point(5.21, 24.46, 4.66)), new Vector3(0.61, 0.11, 0.36), gold);
  lamp(bulb, gold, 8, 0);
  for (const name of ['Piloto.002', 'Piloto.003']) {
    const headlight = car.FindFirstChild(name, true);
    if (headlight?.IsA('BasePart')) lamp(headlight, gold, 19, 0);
  }
  const dash = car.FindFirstChild('Tablero');
  if (dash?.IsA('BasePart')) lamp(dash, gold, 5, 0);
}
