import { ROAD } from 'game/shared/Config';
import { axis, point, road, trace } from 'game/shared/road/Route';
import { Survey } from 'game/shared/road/Survey';
import { block, collider, model } from './Parts';

const asphalt = Color3.fromRGB(73, 70, 78);
const gravel = Color3.fromRGB(116, 110, 109);
const paint = Color3.fromRGB(253, 186, 62);
const stone = Color3.fromRGB(85, 80, 84);
const grass = Color3.fromRGB(115, 151, 51);
const chalk = Color3.fromRGB(234, 230, 204);
const metal = Color3.fromRGB(155, 168, 174);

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

function section(parent: Model, i: number) {
  const a = axis[i],
    b = axis[i + 1],
    d = (a.d + b.d) / 2;
  const deck = d >= 1452 && d < 1720;
  const length = b.p.sub(a.p).Magnitude;
  const half = deck ? 10 : 14;
  const cf = CFrame.lookAt(a.p.Lerp(b.p, 0.5), b.p);
  // El asfalto se solapa en las curvas. Los dos cantos de las juntas conservan el corte.
  span(
    parent,
    'Asphalt',
    a.p,
    b.p,
    half * 2,
    -0.6,
    1.2,
    asphalt.Lerp(gravel, math.clamp((d - 2095) / 305, 0, 1)),
    true,
    Enum.Material.Asphalt,
    deck ? 0.1 : 1.6,
  );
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
    block(
      parent,
      'Cliff',
      cf.mul(new CFrame(0, -48, 0)),
      new Vector3(width - 1, 92, length + 3),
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
  // La derivación solo se materializa cuando alguien ha visto el plano desde la banca.
  span(fork, 'Exit', point(-22, 723), point(-37, 748), 18, -0.46, 1, asphalt, true, Enum.Material.Asphalt, 4);
  span(fork, 'Exit', point(-37, 748), point(-40, 785), 20, -0.46, 1, asphalt, true, Enum.Material.Asphalt, 3);
  span(fork, 'Line', point(-19, 719), point(-37, 748), 0.45, 0.075, 0.035, paint);
  span(fork, 'Line', point(-37, 748), point(-40, 785), 0.45, 0.075, 0.035, paint);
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
    stone,
    true,
    Enum.Material.Concrete,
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
