import { slab } from 'common/shared/LowPoly';
import { ROAD } from 'game/shared/Config';
import { axis, point, road, trace } from 'game/shared/road/Route';
import { Survey } from 'game/shared/road/Survey';
import { block, collider, model } from './Parts';

// Un único árido para los tramos, los vanos, el desvío y el estacionamiento.
export const asphalt = Color3.fromRGB(30, 27, 34);
const paint = Color3.fromRGB(253, 186, 62);
const stone = Color3.fromRGB(85, 80, 84);
export const grass = Color3.fromRGB(99, 125, 56);
const chalk = Color3.fromRGB(234, 230, 204);
const metal = Color3.fromRGB(155, 168, 174);
// Desde el pie del arcén hasta el extremo inferior del basalto de Blender.
const CLIFF_TOP = -0.14;
const CLIFF_BOTTOM = -414;

function span(
  parent: Model,
  name: string,
  a: Vector3,
  b: Vector3,
  width: number,
  y: number,
  depth: number,
  color: Color3,
  solid = false,
  material: Enum.Material = Enum.Material.SmoothPlastic,
  overlap = 0.1,
) {
  const cf = CFrame.lookAt(a.Lerp(b, 0.5), b).mul(new CFrame(0, y, 0));
  return block(
    parent,
    name,
    cf,
    new Vector3(width, depth, b.sub(a).Magnitude + overlap),
    color,
    solid,
    material,
  );
}

function curve(parent: Model, data: string, width: number, y: number, physical = false) {
  const nodes = trace(data);
  for (let i = 1; i < nodes.size(); i++) {
    if (physical) span(parent, 'Stripe', nodes[i - 1].p, nodes[i].p, 0.37, y + 0.319, 0.025, paint);
    span(
      parent,
      physical ? 'Service' : 'Skid',
      nodes[i - 1].p,
      nodes[i].p,
      width,
      y,
      physical ? 0.6 : 0.018,
      physical ? metal : Color3.fromRGB(35, 31, 39),
      physical,
      physical ? Enum.Material.Concrete : Enum.Material.SmoothPlastic,
      physical ? 2 : 0.15,
    );
  }
}

function rails(parent: Model, cf: CFrame, length: number, x: number) {
  block(
    parent,
    'Guard',
    cf.mul(new CFrame(x, 1.95, 0)),
    new Vector3(0.22, 0.7, length + 0.45),
    metal,
    true,
    Enum.Material.Metal,
  );
  block(
    parent,
    'Post',
    cf.mul(new CFrame(x, 1.25, 0)),
    new Vector3(0.28, 2.5, 0.28),
    metal,
    false,
    Enum.Material.Metal,
  );
  block(
    parent,
    'CatEye',
    cf.mul(new CFrame(x, 2.54, 0)),
    new Vector3(0.27, 0.15, 0.23),
    paint,
    false,
    Enum.Material.Neon,
  );
}

// La tangente del medio giro da el solape por unidad de ancho para que
// dos rectángulos consecutivos se encuentren en la bisectriz exterior.
function halfTurnTangent(i: number) {
  if (i === 0 || i === axis.size() - 1) return 0;
  const incoming = axis[i].p.sub(axis[i - 1].p).Unit;
  const outgoing = axis[i + 1].p.sub(axis[i].p).Unit;
  return outgoing.sub(incoming).Magnitude / outgoing.add(incoming).Magnitude;
}

function section(parent: Model, i: number) {
  const a = axis[i],
    b = axis[i + 1],
    d = (a.d + b.d) / 2;
  const deck = d >= 1452 && d < 1720;
  const length = b.p.sub(a.p).Magnitude;
  const half = deck ? 10 : 14;
  const cf = CFrame.lookAt(a.p.Lerp(b.p, 0.5), b.p);
  // En el borde exterior, cada tramo debe alcanzar la bisectriz del giro.
  // Los máximos medidos son 0.23 studs en el puente y 1.232 en la carretera.
  // El solape se reparte entre ambos extremos. No invadir los vanos móviles.
  const joint =
    deck && ROAD.gaps.some(([from, to]) => a.d === from || b.d === from || a.d === to || b.d === to);
  const overlap = joint ? 0.1 : deck ? 0.62 : 2.56;
  span(parent, 'Asphalt', a.p, b.p, half * 2, -0.6, 1.2, asphalt, true, Enum.Material.Asphalt, overlap);
  if (!deck) {
    const narrow = (d > 1145 && d < 1220) || (d >= 770 && d < 830);
    const width = narrow ? 34 : d < 47 ? 54 : 47 + math.sin(d * 0.07) * 3;
    block(
      parent,
      'Verge',
      cf.mul(new CFrame(0, -1.69, 0)),
      new Vector3(width, 3.2, length + 2.5),
      grass,
      true,
      Enum.Material.Grass,
    );
    // La roca sin colisión cierra las curvas bajo el césped. Retranquear
    // cada lado 0.05 studs para que las caras de ambos no se superpongan.
    const cliffOverlap = math.max(3, width * math.max(halfTurnTangent(i), halfTurnTangent(i + 1)));
    block(
      parent,
      'Cliff',
      cf.mul(new CFrame(0, (CLIFF_TOP + CLIFF_BOTTOM) / 2, 0)),
      new Vector3(width - 0.1, CLIFF_TOP - CLIFF_BOTTOM, length + cliffOverlap),
      stone,
      false,
      Enum.Material.Rock,
    );
    block(
      parent,
      'Shoulder',
      cf.mul(new CFrame(0, -0.34, 0)),
      new Vector3(narrow ? 32 : d < 47 ? 52 : 38, 0.58, length + 2),
      stone,
      true,
      Enum.Material.Pebble,
    );
  }
  for (const side of [-1, 1]) {
    block(
      parent,
      'Axis',
      cf.mul(new CFrame(side * 0.33, 0.015, 0)),
      new Vector3(0.26, 0.025, length + 0.08),
      paint,
    );
    block(
      parent,
      'Edge',
      cf.mul(new CFrame(side * (half - 0.65), 0.012, 0)),
      new Vector3(0.34, 0.022, length + (deck ? 0.1 : 1)),
      chalk,
    );
    if (deck) {
      if (d < 1560 || d > 1622) rails(parent, cf, length, side * 9.92);
    } else if (
      (d > 60 && d < 130 && side < 0) ||
      (d > 1090 && d < 1280 && side > 0 && math.abs(d - 1175) > 10)
    ) {
      block(
        parent,
        'Guard',
        cf.mul(new CFrame(side * 16, 1.9, 0)),
        new Vector3(0.25, 0.77, length + 0.5),
        metal,
        true,
        Enum.Material.Metal,
      );
    }
  }
}

// La loma de Arcen_006 llega a 0.82 studs. Cada corte une el talud con
// el carril derecho a ras del FBX. Compartir vértices evita escalones en curva.
function crossSection(z: number, left: number, right: number, height: number) {
  return [
    point(left - 1.7, z, -0.14),
    point(left, z, height),
    point((left + right) / 2, z, height * 0.95),
    point(right, z, 0.037),
  ];
}

// El separador atraviesa exactamente el punto donde se decide el regreso a
// la banca. La franja de la izquierda sigue despejada hasta el estacionamiento.
function divider(fork: Model) {
  const center = point(ROAD.exitX, -road(ROAD.exitDistance).Z);
  const start = center.add(point(2.1, -13.2));
  const tipOfRail = center.add(point(-5.6, 35.2));
  const cf = CFrame.lookAt(start, tipOfRail);
  const rail = model(fork, 'Divider');
  span(rail, 'Guard', start, tipOfRail, 0.36, 1.8, 1.1, metal, true, Enum.Material.Metal);
  for (let i = 0; i <= 8; i++) {
    const foot = cf.add(start.Lerp(tipOfRail, i / 8).sub(start));
    block(
      rail,
      'Post',
      foot.mul(new CFrame(0, 1, 0)),
      new Vector3(0.3, 2, 0.3),
      metal,
      false,
      Enum.Material.Metal,
    );
    block(
      rail,
      'Reflector',
      foot.mul(new CFrame(0, 2.39, 0)),
      new Vector3(0.47, 0.18, 0.22),
      paint,
      false,
      Enum.Material.Neon,
    );
  }
  for (let i = 0; i < 3; i++) {
    block(
      rail,
      'Marker',
      cf.mul(new CFrame(0, 0.39 + 0.63 * i, 0.22)),
      new Vector3(1.32, 0.63, 0.34),
      i === 1 ? stone : paint,
      true,
    );
  }
  // Rayado en el lado plano para que la pintura no se hunda en la rampa.
  const tip = point(-19.91, 716);
  const left = point(-24.55, 745);
  const right = point(-19.91, 745);
  for (const side of [left, right]) {
    span(rail, 'Stripe', tip, side, 0.24, 0.086, 0.02, chalk).CastShadow = false;
  }
  for (let i = 3; i <= 9; i++) {
    const a = tip.Lerp(left, i / 9);
    const b = tip.Lerp(right, (i - 0.48) / 9);
    span(rail, 'Stripe', a, b, 0.31, 0.09, 0.02, chalk).CastShadow = false;
  }
}

function exitLane(fork: Model) {
  const sections = [
    crossSection(701, -32, -20, 0.028),
    crossSection(712, -33, -20, 0.082),
    crossSection(724, -36, -21, 0.5),
    crossSection(735, -40, -23, 0.97),
    crossSection(746, -44, -26, 1.02),
    crossSection(758, -46, -29, 0.84),
    crossSection(771, -47, -32, 0.53),
    crossSection(785, -47, -33, 0.025),
  ];
  const surface = {
    Parent: fork,
    Name: 'Exit',
    Material: Enum.Material.Asphalt,
    Color: asphalt,
    CastShadow: false,
    CanCollide: true,
    CanQuery: true,
  };
  for (let i = 1; i < sections.size(); i++) {
    const a = sections[i - 1],
      b = sections[i];
    for (let j = 0; j < 3; j++) {
      slab(a[j], a[j + 1], b[j], 0.42, surface);
      slab(a[j + 1], b[j + 1], b[j], 0.42, surface);
    }
    const edge = span(fork, 'Line', a[1], b[1], 0.29, 0.042, 0.025, Color3.fromRGB(217, 210, 190));
    edge.CFrame = edge.CFrame.mul(new CFrame(0.45, 0, 0));
    edge.CastShadow = false;
    span(fork, 'Line', a[2], b[2], 0.29, 0.042, 0.025, Color3.fromRGB(203, 144, 35)).CastShadow = false;
  }
}

export function highway(parent: Model) {
  const groups = ['Wake', 'Road', 'Rest', 'Crash', 'Bridge', 'Chase', 'Wall'].map((name) =>
    model(parent, name),
  );
  const [wake, path, rest, crash, bridge, chase, wall] = groups;
  const first = model(undefined, 'First'),
    second = model(undefined, 'Second');
  const fork = model(undefined, 'Fork');
  for (let i = 0; i < axis.size() - 1; i++) {
    const d = axis[i].d;
    if (d === 830) continue;
    let target = wake;
    if (d >= 180) target = path;
    if (d >= 1050) target = crash;
    if (d >= 1350) target = bridge;
    if (d >= 1800) target = chase;
    if (d >= 2400) target = wall;
    for (let index = 0; index < ROAD.gaps.size(); index++) {
      const gap = ROAD.gaps[index];
      if (d >= gap[0] && d < gap[1]) target = index === 0 ? first : second;
    }
    section(target, i);
  }
  for (const [a, b] of ROAD.gaps) {
    for (const d of [a, b])
      block(bridge, 'Seam', road(d), new Vector3(20, 0.13, 0.42), metal, false, Enum.Material.DiamondPlate);
    span(bridge, 'Shadow', road(a).Position, road(b).Position, 20, -30, 0.05, stone).Transparency = 0.34;
  }
  // La derivación solo se materializa cuando el pasajero vuelve a ponerse de pie.
  exitLane(fork);
  divider(fork);
  block(
    path,
    'StopBase',
    new CFrame(point(47, 456, -1.5)).mul(CFrame.Angles(0, math.rad(-115.8), 0)),
    new Vector3(27, 2.99, 20),
    grass,
    true,
    Enum.Material.Grass,
  );
  block(
    rest,
    'Island',
    new CFrame(point(-18.87, 879.2, -2)),
    new Vector3(180, 3.7, 192),
    grass,
    true,
    Enum.Material.Grass,
  );
  block(
    rest,
    'Throat',
    new CFrame(point(-18.87, 989, -2)),
    new Vector3(25, 3.96, 29),
    asphalt,
    true,
    Enum.Material.Asphalt,
  );
  for (const side of [-1, 1]) {
    block(rest, 'Rail', new CFrame(point(-18.87 + side * 12, 989, 1)), new Vector3(0.4, 2, 29), chalk, true);
  }
  curve(crash, Survey.BrakeL, 0.76, 0.032);
  curve(crash, Survey.BrakeR, 0.76, 0.034);
  curve(crash, Survey.Service, 9, 0.418, true);
  collider(crash, 'Rubble', road(1260).mul(new CFrame(4, 6, 0)), new Vector3(42, 12, 12));
  collider(
    wake,
    'Sedan',
    new CFrame(point(6.45, 24, 2.1)).mul(CFrame.Angles(0, math.rad(-3.896), 0)),
    new Vector3(7, 4.2, 16.8),
  );
  collider(
    chase,
    'WreckCollision',
    new CFrame(point(-26.48, 1950.4, 2.1)).mul(CFrame.Angles(0, math.rad(56.92), 0)),
    new Vector3(7, 4.2, 17),
  );
  collider(chase, 'Barrier', road(2170).mul(new CFrame(7, 2, 0)), new Vector3(14, 4, 0.6));
  return { first, second, fork, rest, bridge, wall, path, wake, crash, chase };
}
