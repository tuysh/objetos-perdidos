// El suelo del campo (docs/direccion-arte.md, sección 4): alturas, vértices y colores del terreno
// facetado. Lo usan el servidor (server/TerrainGen: el campo jugable, con colisión) y el cliente
// (client/FarRing: el anillo de colinas del horizonte; client/Scenery: flores, matas, árboles;
// client/MapUi: el dibujo del mapa). Los dos lados usan la misma semilla (atributo GroundSeed de
// workspace) y la misma cuenta, así que salen iguales: no cambies la matemática de un solo lado.
import { Workspace } from '@rbxts/services';
import * as Config from 'game/shared/Config';

export const CELL = 24; // lado de cada cuadro del campo jugable (2 triángulos por cuadro)
export const RING_CELL = Config.MAP_SIZE / 2 / 5; // el anillo lejano, más grueso; cae justo en el borde
export const MAX_HEIGHT = 12;
export const FLAT_RADIUS = Config.REFUGE_RADIUS + 6; // zona plana del refugio
export const THICK = 2; // grosor de las losas del suelo (hacia abajo)

const SCALE = 90; // más grande = colinas más anchas
const BLEND = 30; // distancia en la que el terreno sube desde el refugio
const RIM_HEIGHT = 150; // altura de las colinas del horizonte en WORLD_RADIUS
const HOUSE_RADIUS = 120;
const HOUSE_LIFT = 85;
const PAD_RADIUS = 15; // plataformas planas para las cabinas de los NPC
const BOWL_RADIUS = 20; // cráter del nido
const BOWL_DEPTH = 4;
export const HOUSE_XZ = new Vector2(40, -(Config.MAP_SIZE / 2 + 380)); // colina de la casa lejana
// Pilares de pasto altos y planos, solos a lo lejos (fracciones de WORLD_RADIUS)
export const PILLARS = [
  new Vector2(0.62, 0.36),
  new Vector2(-0.72, 0.2),
  new Vector2(-0.45, -0.62),
  new Vector2(0.36, 0.76),
  new Vector2(0.8, -0.3),
];

// Colores: menta intenso en los valles, verde limón pálido en las cimas, manchones de flores
const LOW = Color3.fromRGB(118, 196, 128);
const MID = Color3.fromRGB(150, 220, 140);
const HIGH = Color3.fromRGB(198, 236, 158);
const PINK = Color3.fromRGB(255, 196, 218);
const LILAC = Color3.fromRGB(212, 198, 246);

// La pone el servidor (setSeed) y el cliente la lee de workspace (waitSeed).
let seed = 0.5;

export function setSeed(newSeed: number) {
  seed = newSeed;
}

// Cliente: espera la semilla que publica el servidor.
export function waitSeed(): number {
  while (!typeIs(Workspace.GetAttribute('GroundSeed'), 'number')) {
    Workspace.GetAttributeChangedSignal('GroundSeed').Wait();
  }
  seed = Workspace.GetAttribute('GroundSeed') as number;
  return seed;
}

// Colinas de ruido, aplanadas cerca del refugio.
function baseHeightAt(x: number, z: number): number {
  const noise =
    math.noise(x / SCALE, z / SCALE, seed) * 0.7 +
    math.noise(x / (SCALE / 3), z / (SCALE / 3), seed + 10) * 0.3;
  const height = (noise + 0.5) * MAX_HEIGHT;
  const distanceToRefuge = new Vector2(
    x - Config.REFUGE_CENTER.X,
    z - Config.REFUGE_CENTER.Z,
  ).Magnitude;
  const rise = math.clamp((distanceToRefuge - FLAT_RADIUS) / BLEND, 0, 1);
  return math.max(height, 0) * rise;
}

// Altura del campo jugable (plano en el refugio y en las cabinas, hundido en el nido).
export function heightAt(x: number, z: number): number {
  let height = baseHeightAt(x, z);
  for (const pad of [
    Config.NPC_CARTERO_POS,
    Config.NPC_OCULISTA_POS,
  ]) {
    const distance = math.sqrt((x - pad.X) ** 2 + (z - pad.Z) ** 2);
    if (distance < PAD_RADIUS * 2) {
      const padHeight = baseHeightAt(pad.X, pad.Z);
      height =
        padHeight +
        (height - padHeight) *
          math.clamp((distance - PAD_RADIUS) / PAD_RADIUS, 0, 1);
    }
  }
  const nest = Config.NEST_POS;
  const distanceToNest = math.sqrt((x - nest.X) ** 2 + (z - nest.Z) ** 2);
  if (distanceToNest < BOWL_RADIUS) {
    const t = distanceToNest / BOWL_RADIUS;
    height = math.max(height - BOWL_DEPTH * (1 - t * t), 0.5);
  }
  return height;
}

// Altura del anillo exterior; en el borde jugable coincide con heightAt.
export function outerHeightAt(x: number, z: number): number {
  const half = Config.MAP_SIZE / 2;
  const distanceOutside = math.max(
    math.max(math.abs(x), math.abs(z)) - half,
    0,
  );
  const t = math.clamp(distanceOutside / (Config.WORLD_RADIUS - half), 0, 1);
  const rise = t * t * (3 - 2 * t) * RIM_HEIGHT; // casi plano junto al borde, empinado al horizonte
  const houseDistance =
    new Vector2(x, z).sub(HOUSE_XZ).Magnitude / HOUSE_RADIUS;
  const houseBump = math.exp(-houseDistance * houseDistance * 2.5); // colina redonda y lisa
  const roll =
    (math.noise(x / 160, z / 160, seed + 20) + 0.5) * 45 * t * (1 - houseBump);
  return heightAt(x, z) + rise + roll + houseBump * HOUSE_LIFT;
}

// Vértice (i, j) de la cuadrícula del campo: movido un poco al azar para que los triángulos no
// sean todos iguales, salvo en el borde (el borde queda recto).
export function vertex(i: number, j: number): Vector3 {
  const cells = Config.MAP_SIZE / CELL;
  const half = Config.MAP_SIZE / 2;
  let x = -half + i * CELL;
  let z = -half + j * CELL;
  if (i > 0 && i < cells) {
    x += math.noise(i * 0.61 + seed, j * 0.37, 1.7) * CELL * 0.55;
  }
  if (j > 0 && j < cells) {
    z += math.noise(i * 0.29, j * 0.83 + seed, 4.3) * CELL * 0.55;
  }
  return new Vector3(x, heightAt(x, z), z);
}

// Color de un triángulo con centro `center`: por altura, manchones de flores y un poco de azar.
export function colorAt(center: Vector3): Color3 {
  const t = math.clamp(center.Y / MAX_HEIGHT, 0, 1);
  let color = t < 0.5 ? LOW.Lerp(MID, t * 2) : MID.Lerp(HIGH, (t - 0.5) * 2);
  const flowers = math.noise(center.X / 70, center.Z / 70, seed + 50);
  if (flowers > 0.3) {
    color = color.Lerp(PINK, math.clamp((flowers - 0.3) * 2.2, 0, 0.55));
  } else if (flowers < -0.34) {
    color = color.Lerp(LILAC, math.clamp((-flowers - 0.34) * 2.2, 0, 0.5));
  }
  const shade =
    1 +
    math.noise(center.X * 0.731 + seed, center.Z * 0.917 - seed, 9.1) * 0.09;
  return new Color3(
    math.min(1, color.R * shade),
    math.min(1, color.G * shade),
    math.min(1, color.B * shade),
  );
}

// Para raycasts contra el suelo: el campo (workspace.Ground) y el anillo del cliente (FarRing).
// La lista se rehace en cada llamada porque las carpetas pueden aparecer después.
const groundRaycastParams = new RaycastParams();
groundRaycastParams.FilterType = Enum.RaycastFilterType.Include;

export function raycastParams(): RaycastParams {
  const folders: Instance[] = [];
  for (const name of [
    'Ground',
    'FarRing',
  ]) {
    const folder = Workspace.FindFirstChild(name);
    if (folder) {
      folders.push(folder);
    }
  }
  groundRaycastParams.FilterDescendantsInstances = folders;
  return groundRaycastParams;
}

// Altura real del suelo en (x, z): un rayo contra el campo, o la fórmula si no pega en nada.
export function surfaceAt(x: number, z: number): number {
  const hit = Workspace.Raycast(
    new Vector3(x, 600, z),
    new Vector3(0, -1200, 0),
    raycastParams(),
  );
  return hit ? hit.Position.Y : heightAt(x, z);
}
