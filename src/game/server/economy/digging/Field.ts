// Ayudas del campo que comparten las piezas de la excavación (economy/Digging y digging/*):
// carpetas, puntos al azar, distancias en el plano y el precio de noche.
import { Workspace } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as Config from 'game/shared/Config';

function makeFolder(name: string): Folder {
  const folder = new Instance('Folder');
  folder.Name = name;
  folder.Parent = Workspace;
  return folder;
}

// Los brillos y los objetos sueltos del día (se vacía cada amanecer). El cliente busca aquí los
// sueltos para resaltarlos con la Lámpara nivel 3: no le cambies el nombre.
export const glintFolder = makeFolder('Glints');
// Los hoyos y lo que sale de ellos.
export const holeFolder = makeFolder('Holes');

// Distancia ignorando la altura.
export function flatDistance(a: Vector3, b: Vector3): number {
  return new Vector2(a.X - b.X, a.Z - b.Z).Magnitude;
}

// El punto del suelo en (x, z).
export function groundPoint(x: number, z: number): Vector3 {
  return new Vector3(x, TerrainGen.groundAt(x, z), z);
}

// Punto al azar del campo (Y = 0), lejos del refugio. Con `rng` sale de esa semilla; sin él, de math.random.
export function randomFieldPoint(rng?: Random): Vector3 {
  const half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN;
  for (let attempt = 1; attempt <= 50; attempt++) {
    const x = rng ? rng.NextInteger(-half, half) : math.random(-half, half);
    const z = rng ? rng.NextInteger(-half, half) : math.random(-half, half);
    const point = new Vector3(x, 0, z);
    if (point.sub(Config.REFUGE_CENTER).Magnitude > Config.REFUGE_RADIUS + 10) {
      return point;
    }
  }
  return new Vector3(half, 0, half);
}

// La raíz del personaje, solo si está vivo.
export function livingRoot(player: Player): BasePart | undefined {
  const character = player.Character;
  const humanoid = character?.FindFirstChildOfClass('Humanoid');
  const root = character?.FindFirstChild('HumanoidRootPart') as
    | BasePart
    | undefined;
  return humanoid && root && humanoid.Health > 0 ? root : undefined;
}

export function isNight(): boolean {
  return DayNight.getPhase() === 'Night';
}

// Lo que se levanta de noche vale NIGHT_LOOT_MULT: salir paga.
export function withNightPrice(item: Config.BagItem): Config.BagItem {
  if (isNight()) {
    item.value = math.floor(item.value * Config.NIGHT_LOOT_MULT + 0.5);
  }
  return item;
}
