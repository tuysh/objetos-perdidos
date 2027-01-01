import { TweenService } from '@rbxts/services';
import * as LP from 'common/shared/LowPoly';
import { Colors } from 'common/shared/Theme';
import { ROAD } from 'game/shared/Config';
import { paper } from 'game/shared/road/Paper';
import { shadows, type Shadow } from 'game/shared/road/Journey';
import { foot, point, road, roomOffset } from 'game/shared/road/Route';
import { furnish, landmark, pavement, sedan, servicePath } from './Imported';
import { asphalt, highway } from './Highway';
import { prepareDriver } from './Sedan';
import { assemble, block, collider, model } from './Parts';

const ink = Color3.fromRGB(36, 28, 45);
const gold = Color3.fromRGB(255, 184, 44);
const enamel = Color3.fromRGB(240, 232, 217);
const moss = Color3.fromRGB(101, 139, 43);
// Detrás de la cara vertical, la pradera ya desciende entre las vallas.
// Encajar el respaldo dentro de los 0,7 studs de suelo sin asomar (no está en el anexo).
const WALL_BOTTOM = -60.06;
const WALL_TOP = ROAD.height - 0.6;
// Recorrido del sello en studs y segundos (no está en el anexo).
const STAMP = { clearance: 0.76, carry: 0.34, strike: 0.12, lift: 0.16, returnTime: 0.42 };

export function bedroom(parent: Model, slot: number) {
  const offset = roomOffset(slot);
  const room = assemble(undefined, 'Room', offset);
  furnish(room, offset);
  room.Name = 'Room' + slot;
  // La moldura de la ventana y los aros se conservan al recoger las cortinas.
  for (const side of [-1, 1]) {
    block(
      room,
      'Curtain',
      new CFrame(point(-567.5, 183 + side * 2.4, 95.8).add(offset)),
      new Vector3(0.32, 9.4, 5),
      enamel,
      false,
      Enum.Material.Fabric,
    );
  }
  const moon = new CFrame(point(-587.3, 194.4, 92.68).add(offset));
  for (let i = -4; i <= 4; i++) {
    const angle = i * 0.57;
    const cf = moon.mul(CFrame.Angles(0, angle, 0)).mul(new CFrame(0, 0, 0.32));
    block(
      room,
      'Pendant',
      cf,
      new Vector3(0.21, 0.07, 0.15 - 0.026 * math.abs(i)),
      Colors.moon,
      false,
      Enum.Material.Metal,
    );
  }
  room.Parent = parent;
  return room;
}

function buildWall(parent: Model) {
  // La base queda detrás de las ondulaciones del prado. La superficie local
  // se sustituye solo después de completar todas las mallas de la pared.
  const bank = model(parent, 'Bank');
  model(parent, 'Blades');
  block(
    parent,
    'Meadow',
    new CFrame(point(foot.X, 2588.86, 447)),
    new Vector3(300, 6, 129.3),
    moss,
    false,
    Enum.Material.Grass,
  );
  block(
    parent,
    'Wall',
    new CFrame(point(foot.X, 2528.25, (WALL_TOP + WALL_BOTTOM) / 2)),
    new Vector3(1800, WALL_TOP - WALL_BOTTOM, 8),
    Color3.fromRGB(53, 83, 34),
    true,
    Enum.Material.Grass,
  );
  block(
    bank,
    'Loam',
    new CFrame(point(foot.X, 2523.86, 195)),
    new Vector3(1800, 510, 1.08),
    Color3.fromRGB(88, 126, 51),
    true,
    Enum.Material.LeafyGrass,
  );
  for (const h of [150, 300]) {
    // El hueco central de los listones deja pasar la escalera.
    collider(parent, 'Landing', new CFrame(point(foot.X, 2517.9, h - 0.24)), new Vector3(12, 0.46, 10));
  }
  for (const key of ['Ladder', 'Landings', 'House', 'Yard'] as const) {
    const piece = assemble(parent, key);
    if (key === 'House' || key === 'Yard') {
      // El primer porche solo se ve desde la carretera. El nuevo carril
      // pasa por debajo de esta fachada al bajar hacia la vaguada.
      for (const p of piece.GetDescendants())
        if (p.IsA('BasePart')) {
          p.CanCollide = false;
          p.CanQuery = false;
        }
    }
  }
}

function boat() {
  const craft = model(undefined, 'Boat');
  for (let i = 0; i < paper.size(); i++) {
    const sheet = paper[i];
    const props = { Parent: craft, Color: i === 0 ? Colors.paperDim : Colors.paper, Name: 'Fold' };
    for (const [a, b, c] of sheet.faces)
      LP.triangle(sheet.points[a], sheet.points[b], sheet.points[c], props);
  }
  // El rastro de la taza se apoya sobre la cara inclinada de la proa.
  const [, left, right, , front] = paper[0].points;
  const across = right.sub(left).Unit;
  const up = front.sub(left.Lerp(right, 0.5)).Unit;
  const face = CFrame.fromMatrix(left.Lerp(right, 0.5), across, up);
  for (let i = 0; i < 14; i++) {
    const mark = face
      .mul(new CFrame(-0.32, 0.47, 0.051))
      .mul(CFrame.Angles(0, 0, (i * math.pi) / 7))
      .mul(new CFrame(0.188, 0, 0));
    block(craft, 'Coffee', mark, new Vector3(0.032, 0.09, 0.012), Colors.caramel);
  }
  return craft;
}

function boatShadow(parent: Model) {
  const mark = model(parent, 'WakeOnTable');
  const origin = new CFrame(point(15.19, 887.64, 3.69)).mul(CFrame.Angles(0, -0.17, 0));
  const props = { Parent: mark, Color: ink, Name: 'Shade' };
  const tip = (x: number, z: number) => origin.PointToWorldSpace(new Vector3(x, 0, z));
  LP.triangle(tip(-1.7, 0.2), tip(0, 0.47), tip(1.68, 0.2), props);
  LP.triangle(tip(-1.3, 0.22), tip(0.1, -0.76), tip(0.9, 0.22), props);
  for (const side of [-1, 1])
    block(
      mark,
      'Pin',
      origin.mul(new CFrame(side * 1.72, 0, 0.3)),
      new Vector3(0.12, 0.06, 0.28),
      gold,
      false,
      Enum.Material.Neon,
    );
  return mark;
}

function motorwayMirror(angle: number) {
  const mirror = model(undefined, 'Mirror');
  mirror.SetAttribute('Angle', angle);
  const cf = new CFrame(point(-16.5, 1160.34, 8.36)).mul(CFrame.Angles(0, math.rad(-60 + angle * 21), 0));
  for (const i of [0, 1]) {
    const disk = block(
      mirror,
      i === 0 ? 'Rim' : 'Glass',
      cf.mul(new CFrame(0, 0, 0.24 * i)).mul(CFrame.Angles(0, math.pi / 2, 0)),
      new Vector3(0.4, 6 - i * 0.62, 6 - i * 0.62),
      i === 0 ? gold : Colors.sky,
      false,
      Enum.Material.Metal,
    );
    disk.Shape = Enum.PartType.Cylinder;
  }
  // Tres vistas en miniatura. El paso gris con la franja amarilla coincide con el de servicio.
  const paint = (
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    col: Color3,
    turn = 0,
  ) =>
    block(
      mirror,
      name,
      cf.mul(new CFrame(x, y, z)).mul(CFrame.Angles(0, 0, turn)),
      new Vector3(w, h, 0.025),
      col,
    );
  for (let i = 0; i < 11; i++) {
    const y = 0.26 - i * 0.24;
    const half = math.sqrt(2.64 ** 2 - (math.abs(y) + 0.12) ** 2);
    paint('Slope', 0, y, 0.46, half * 2, 0.24, angle === 0 ? enamel : moss);
    if (angle !== 0) {
      const x = angle === 2 ? -0.92 * math.sin(i * 0.29) : 0.1 * i;
      const w = 0.3 + i * 0.19;
      paint('Reflection', x, y, 0.49, w, 0.24, angle === 2 ? Colors.paperDim : ink);
      if (angle === 2) paint('Stripe', x, y, 0.52, 0.09 + i * 0.015, 0.25, gold);
    }
  }
  for (const side of [-1, 1]) {
    const tint = angle === 0 ? Colors.paper : ink;
    paint('Silhouette', side * 1.44, 0.53, 0.55, 1.38, angle === 0 ? 0.47 : 1.35, tint, side * 0.27).Shape =
      Enum.PartType.Ball;
  }
  if (angle === 0) paint('Rail', 0, -0.37, 0.57, 4.39, 0.22, ink, 0.21);
  if (angle === 1) paint('Boulder', 0.52, 0.27, 0.57, 2.26, 2.04, ink).Shape = Enum.PartType.Ball;
  const theta = math.rad((angle - 2) * 31);
  paint('Pointer', math.sin(theta) * 2.69, -math.cos(theta) * 2.69, 0.59, 0.22, 0.48, ink, theta);
  paint('Index', 0, -3.12, 0.59, 0.34, 0.37, gold);

  return mirror;
}

function tell(parent: Model, name: string, cf: CFrame, w: number, depth: number) {
  const mark = model(parent, name);
  block(mark, 'Shade', cf, new Vector3(w, 0.04, depth), ink);
  for (const side of [-1, 1]) {
    block(
      mark,
      'Pin',
      cf.mul(new CFrame(side * (w / 2 + 0.22), 0.02, 0)),
      new Vector3(0.18, 0.06, depth + 0.24),
      gold,
      false,
      Enum.Material.Neon,
    );
  }
  return mark;
}

function gate(parent: Model) {
  const arm = block(
    parent,
    'Arm',
    new CFrame(point(-18.87, 982.22, 3.25)),
    new Vector3(24, 0.86, 0.45),
    enamel,
  );
  for (let i = -5; i <= 5; i++) {
    block(
      parent,
      'Band',
      arm.CFrame.mul(new CFrame(i * 2, 0.01, 0)).mul(CFrame.Angles(0, 0, -0.23)),
      new Vector3(0.76, 0.88, 0.48),
      Colors.blood,
    );
  }
  return collider(parent, 'Closed', new CFrame(point(-18.87, 982.22, 4)), new Vector3(26, 8, 0.45));
}

export class RoadWorld {
  readonly root = model(undefined, 'CincoMinutos');
  readonly zones = highway(this.root);
  private readonly barrier = model(this.zones.rest, 'Barrier');
  private readonly closed = gate(this.barrier);
  readonly office = landmark(this.zones.rest, 'Office');
  private readonly pieces: Record<Shadow, Model> = {
    Sun: assemble(undefined, 'Sun'),
    Boat: boat(),
    Mirror: motorwayMirror(0),
    First: this.zones.first,
    Second: this.zones.second,
  };
  private movingCar?: Model;
  private readonly marks: Partial<Record<Shadow, Model>> = {};

  build() {
    const { wake, path, rest, crash, bridge, chase, wall, fork } = this.zones;
    pavement(this.root, this.zones);
    const car = assemble(undefined, 'Car');
    const sun = sedan(car);
    if (sun) {
      this.pieces.Sun.Destroy();
      this.pieces.Sun = sun;
    }
    prepareDriver(car, this.pieces.Sun, sun !== undefined);
    car.Parent = wake;
    assemble(wake, 'Wake');
    assemble(path, 'Road');
    landmark(path, 'Stop');
    landmark(this.root, 'Bench');
    assemble(fork, 'Exit');
    const parking = assemble(rest, 'Rest').FindFirstChild('Estacionamiento');
    if (parking?.IsA('BasePart')) parking.Color = asphalt;
    landmark(rest, 'Phone');
    landmark(rest, 'Tables');
    servicePath(crash);
    assemble(crash, 'Crash');
    assemble(bridge, 'Bridge');
    landmark(chase, 'Wreck');
    assemble(chase, 'Chase');
    buildWall(wall);
    this.marks.Boat = boatShadow(rest);
    this.marks.First = tell(bridge, 'MissingJoint', road(1486).mul(new CFrame(0, 0.05, 0)), 15, 0.66);
    this.marks.Second = tell(
      bridge,
      'Rivets',
      new CFrame(shadows.Second).mul(CFrame.Angles(0, math.rad(-12), math.pi / 2)),
      0.53,
      6.7,
    );
    this.marks.Sun = tell(
      wake,
      'MissingSun',
      new CFrame(point(6.58, 25.85, 3.4)).mul(CFrame.Angles(math.pi / 2, 0, 0)),
      0.42,
      0.42,
    );
    for (let i = 0; i < 12; i++) {
      const c = road(1590).mul(new CFrame(4.9, 0.05, 15 - 1.45 * i));
      block(bridge, 'Rivet', c, new Vector3(0.29, 0.09, 0.29), gold, false, Enum.Material.Metal);
    }
    for (const d of [1485, 1590]) {
      const pos = d === 1485 ? road(d).Position : shadows.Second;
      block(
        bridge,
        'Bolt',
        new CFrame(pos.add(new Vector3(0, 0.06, 0))),
        new Vector3(0.35, 0.12, 0.35),
        gold,
      );
    }
    const receipt = this.office.FindFirstChild('Recibo') as Part;
    // El dibujo es un contorno para no tapar el folio ni el número de la mesa.
    const icon = [
      new Vector2(-0.58, 0.06),
      new Vector2(-0.31, -0.19),
      new Vector2(0.31, -0.19),
      new Vector2(0.58, 0.06),
      new Vector2(0, 0.3),
      new Vector2(-0.58, 0.06),
      new Vector2(0.58, 0.06),
    ];
    for (let i = 1; i < icon.size(); i++) {
      const delta = icon[i].sub(icon[i - 1]);
      const mid = icon[i].Lerp(icon[i - 1], 0.5);
      const cf = receipt.CFrame.mul(new CFrame(mid.X, 0.041, -mid.Y)).mul(
        CFrame.Angles(0, math.atan2(delta.Y, delta.X), 0),
      );
      block(this.office, 'BoatPrint', cf, new Vector3(delta.Magnitude + 0.018, 0.012, 0.03), ink);
    }
    return this.root;
  }

  restore(key: Shadow) {
    this.marks[key]?.Destroy();
    const piece = this.pieces[key];
    // La colisión del puente ya está armada antes de publicar el tramo.
    piece.Parent = this.root;
  }

  traffic() {
    const car = this.zones.wake.FindFirstChild('Car') as Model;
    const source = car.FindFirstChild('FBX') ?? car;
    const vehicle = source.Clone() as Model;
    vehicle.Name = 'PassingSedan';
    // WorldPivot no se replica. Todos los clientes usan el mismo eje del chasís.
    const pivot = collider(
      vehicle,
      'Axle',
      new CFrame(point(6.45, 24)).mul(CFrame.Angles(0, math.rad(-3.896), 0)),
      Vector3.one,
    );
    vehicle.PrimaryPart = pivot;
    for (const p of vehicle.GetDescendants()) {
      if (!p.IsA('BasePart')) continue;
      p.Anchored = true;
      p.CanCollide = false;
      p.CanQuery = false;
      p.CanTouch = false;
    }
    vehicle.ModelStreamingMode = Enum.ModelStreamingMode.Atomic;
    vehicle.PivotTo(new CFrame(point(-23, 330)));
    this.movingCar = vehicle;
    vehicle.Parent = this.root;
  }

  moveTraffic(cf: CFrame) {
    this.movingCar?.PivotTo(cf);
  }

  clearTraffic() {
    this.movingCar?.Destroy();
    this.movingCar = undefined;
  }

  openRoute() {
    this.zones.fork.Parent = this.zones.path;
  }

  rotate(angle: number) {
    const old = this.pieces.Mirror;
    this.pieces.Mirror = motorwayMirror(angle);
    this.pieces.Mirror.Parent = this.root;
    old.Destroy();
  }

  // Sin contacto se reconstruye la entrega ya terminada para el inicio en Studio.
  deliver(onContact?: () => void) {
    this.pieces.Boat.PivotTo(new CFrame(point(-17.54, 889.55, 5.68)));
    const stamp = this.office.FindFirstChild('Sello') as Part;
    const grip = this.office.FindFirstChild('Mango') as Part;
    const paper = this.office.FindFirstChild('Recibo') as Part;
    const home = stamp.CFrame;
    const offset = home.ToObjectSpace(grip.CFrame);
    // En el margen, sin tapar el dibujo del barco ni atravesar el papel.
    const mark = paper.CFrame.mul(new CFrame(0, paper.Size.Y / 2 + 0.01, 0.54));
    if (!onContact) return this.receipt(mark, true);
    const down = mark.mul(new CFrame(0, stamp.Size.Y / 2 + 0.01, 0));
    const up = down.add(Vector3.yAxis.mul(STAMP.clearance));
    function move(cf: CFrame, seconds: number, direction: Enum.EasingDirection, done?: () => void) {
      const timing = new TweenInfo(seconds, Enum.EasingStyle.Quad, direction);
      const motion = TweenService.Create(stamp, timing, { CFrame: cf });
      if (done) motion.Completed.Once(done);
      TweenService.Create(grip, timing, { CFrame: cf.mul(offset) }).Play();
      motion.Play();
    }
    move(up, STAMP.carry, Enum.EasingDirection.Out, () => {
      move(down, STAMP.strike, Enum.EasingDirection.In, () => {
        this.receipt(mark, false);
        onContact();
        move(up, STAMP.lift, Enum.EasingDirection.Out, () => {
          move(home, STAMP.returnTime, Enum.EasingDirection.InOut);
        });
      });
    });
  }

  private receipt(mark: CFrame, instant: boolean) {
    block(this.office, 'Stamp', mark, new Vector3(1, 0.02, 0.14), Colors.blood);
    this.closed.Destroy();
    for (const p of this.barrier.GetChildren()) {
      if (!p.IsA('BasePart')) continue;
      const pivot = new CFrame(point(-30.87, 982.22, 3.25));
      const raised = pivot.mul(CFrame.Angles(0, 0, math.rad(82))).mul(pivot.ToObjectSpace(p.CFrame));
      if (instant) p.CFrame = raised;
      else TweenService.Create(p, new TweenInfo(1.5), { CFrame: raised }).Play();
    }
  }
}
