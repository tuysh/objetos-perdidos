import { ServerStorage } from '@rbxts/services';
import { openingShell } from './Sedan';
import { assemble, model } from './Parts';
import { grass, type highway } from './Highway';

// Las plantillas ya están en coordenadas de juego. Solo cambia la altura de cada dormitorio.
function template(name: string, count: number) {
  const source = ServerStorage.FindFirstChild('ChapterFBX')?.FindFirstChild(name);
  if (!source?.IsA('Model')) return;
  const parts = source.GetChildren();
  if (parts.size() === count && parts.every((p) => p.IsA('MeshPart'))) return source.Clone();
}

function hide(p: BasePart) {
  p.Transparency = 1;
  p.CastShadow = false;
}

export function furnish(room: Model, offset: Vector3) {
  const visual = template('Room', 31);
  if (!visual) return;
  for (const p of room.GetChildren()) {
    if (!p.IsA('BasePart')) continue;
    // El FBX conserva el rojo exterior. El núcleo de cada LED se ilumina
    // desde dentro y mantiene apagado el segmento inferior del siete.
    if (p.Name.sub(1, 4) === 'LED_' || p.Name.sub(1, 10) === 'Dos_puntos') {
      const dot = p.Name.sub(1, 10) === 'Dos_puntos';
      if (dot && p.IsA('Part')) p.Shape = Enum.PartType.Ball;
      p.Size = dot ? Vector3.one.mul(0.052) : new Vector3(p.Size.X * 0.75, p.Size.Y * 0.75, 0.01);
      p.CFrame = p.CFrame.add(new Vector3(-0.006, 0, 0.021));
      p.Color = Color3.fromRGB(255, 117, 98);
      p.CastShadow = false;
    } else if (p.Name === 'Cinco_minutos_más') {
      // El FBX incluye la tecla fija. Cubrirla también al fondo del recorrido
      // de 0,064 studs de Despertar.blend sin mover la caja ni los LED.
      p.Size = p.Size.add(new Vector3(0.024, 0, 0.024));
      p.CFrame = p.CFrame.add(new Vector3(0, 0.08, 0));
      p.CanCollide = false;
      p.CanTouch = false;
      p.CanQuery = false;
    } else if (p.Name.sub(1, 5) === 'Rayas') {
      p.Size = new Vector3(0.065, 11.35, 0.045);
      p.CFrame = p.CFrame.add(new Vector3(0, 0, 0.026));
    } else if (
      p.CanCollide ||
      p.FindFirstChildOfClass('PointLight') ||
      p.FindFirstChildOfClass('SurfaceLight')
    )
      hide(p);
    else p.Destroy();
  }
  for (const p of visual.GetChildren()) {
    if (!p.IsA('MeshPart')) continue;
    p.CFrame = p.CFrame.add(offset);
    if (p.Name === 'Ventilador_Cuerpo_001') {
      p.Name = 'AspaFBX';
      p.Parent = room;
    }
  }
  visual.Name = 'FBX';
  visual.Parent = room;
  room.ModelStreamingMode = Enum.ModelStreamingMode.Atomic;
}

export function sedan(car: Model) {
  const visual = template('Car', 8);
  const charm = visual?.FindFirstChild('Llavero_001');
  if (!visual || !charm) return;
  openingShell(car);
  for (const p of car.GetChildren()) {
    if (!p.IsA('BasePart') || p.Name === 'Contact') continue;
    if (p.Name === 'Tablero' || p.CanCollide) hide(p);
    else p.Destroy();
  }
  const sun = model(undefined, 'Sun');
  charm.Parent = sun;
  visual.Name = 'FBX';
  visual.Parent = car;
  car.ModelStreamingMode = Enum.ModelStreamingMode.Atomic;
  return sun;
}

const counts = { Bench: 1, Stop: 1, Phone: 1, Tables: 1, Office: 2, Wreck: 6 };
const interactive = new Set(['Recibo', 'Sello', 'Mango', 'Contact']);

const tablePieces = new Set(['Caballete', 'Banco', 'Travesaño', 'Mesa', 'Alambre', 'Número']);

// El dibujo del plano, la sombra de la banca y el sello móvil
// pertenecen al juego. Las formas sólidas siguen siendo las del recorrido.
export function landmark(parent: Model | undefined, name: keyof typeof counts) {
  const group = assemble(undefined, name);
  // Mesas_de_picnic.fbx incluye el barco, que debe faltar hasta el parpadeo.
  const visual = template(name === 'Tables' ? 'Roof' : name, counts[name]);
  const extra = name === 'Office' ? 'Soda' : undefined;
  const attached = extra && template(extra, 1);
  if (visual && (!extra || attached)) {
    const receipt = group.FindFirstChild('Recibo');
    for (const p of group.GetChildren()) {
      if (!p.IsA('BasePart') || interactive.has(p.Name)) continue;
      // Solo el recibo sigue usando texto nativo. Los demás rótulos ya vienen en las mallas.
      if (
        p.Name === 'Print' &&
        receipt?.IsA('BasePart') &&
        p.CFrame.Position.sub(receipt.CFrame.Position).Magnitude < receipt.Size.Z / 2
      )
        continue;
      if (name === 'Tables' && tablePieces.has(p.Name.split('.')[0])) continue;
      if (
        name === 'Stop' &&
        (p.Name.match('^Tornillo_de_la_banca')[0] || p.Name.match('^Sombra_de_banca')[0])
      )
        continue;
      if (p.CanCollide || p.Name === 'Plano_de_rutas') hide(p);
      else p.Destroy();
    }
    if (attached) attached.Parent = visual;
    visual.Name = 'FBX';
    visual.Parent = group;
    group.ModelStreamingMode = Enum.ModelStreamingMode.Atomic;
  }
  group.Parent = parent;
  return group;
}

export function servicePath(crash: Model) {
  const visual = template('Service', 1);
  if (!visual) return;
  for (const p of crash.GetChildren()) {
    if (!p.IsA('BasePart')) continue;
    if (p.Name === 'Service') hide(p);
  }
  visual.Name = 'Maintenance';
  visual.Parent = crash;
}

// Las juntas móviles conservan sus propios soportes y se replican al resolver cada parpadeo.
export function pavement(root: Model, zones: ReturnType<typeof highway>) {
  const road = template('Road', 39);
  const first = template('First', 3);
  const second = template('Second', 3);
  if (!road || !first || !second) return;
  const pavementNames = new Set(['Axis', 'Edge', 'Verge', 'Shoulder', 'Cliff']);
  const railNames = new Set(['Post', 'Guard', 'CatEye']);
  const { wake, path, crash, bridge, chase, wall } = zones;
  for (const zone of [wake, path, crash, bridge, chase, wall, zones.first, zones.second]) {
    for (const p of zone.GetChildren()) {
      if (!p.IsA('BasePart')) continue;
      const deck = zone === bridge || zone === zones.first || zone === zones.second;
      if (!pavementNames.has(p.Name) && !(deck && railNames.has(p.Name))) continue;
      if (p.CanCollide) hide(p);
      else p.Destroy();
    }
  }
  // El asfalto se dibuja sobre los mismos apoyos que pisa el avatar. Evitar
  // la segunda superficie y el cambio de albedo en las uniones con la estación.
  for (const segment of [road, first, second]) {
    for (const piece of segment.GetChildren()) {
      if (piece.Name.sub(1, 8) === 'Asfalto_') piece.Destroy();
    }
  }
  // El atlas del arcén trae la sombra horneada casi negra. Usar la normal
  // de la hierba sobre el mismo relieve. Conservar intacta la plantilla.
  for (const piece of road.GetChildren()) {
    if (!piece.IsA('MeshPart') || piece.Name.sub(1, 6) !== 'Arcen_') continue;
    piece.Material = Enum.Material.Grass;
    piece.TextureID = '';
    piece.Color = grass;
  }
  road.Name = 'RoadFBX';
  road.Parent = root;
  first.Name = 'FBX';
  second.Name = 'FBX';
  first.Parent = zones.first;
  second.Parent = zones.second;
  root.SetAttribute('ImportedRoad', true);
}
