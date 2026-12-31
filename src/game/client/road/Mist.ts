import { Lighting } from '@rbxts/services';
import { ROAD } from 'game/shared/Config';

// Distancias en studs desde la cámara hasta el comienzo y el final del
// fundido. Ajuste de fotografía por tramo (no está en el anexo).
export const CROSSING = ROAD.wall - 20;
const morning = { start: 138, far: 505 };
const bridge = { start: 34, far: 310 };
const chase = { start: 54, far: 360 };
const wall = { start: 64, far: 1100 };
const porch = { start: 65, far: 275 };

// La vaguada baja de nuevo casi 40 studs. Una vez en la pradera
// no hay que volver a entrar en la nube de la escalera.
export function hillsMist(height: number, walking: boolean, east: number) {
  const exit = walking ? 1 : math.clamp((height - 360) / 87, 0, 1);
  const cloud = math.clamp((height - 276) / 32, 0, 1);
  Lighting.FogStart = blend(wall.start, 0, cloud) * (1 - exit) + exit * 530;
  const distance = blend(1610, 1080, (east - 285) / 34);
  Lighting.FogEnd = blend(blend(wall.far, 24, cloud), distance, exit);
}

function blend(from: number, to: number, time: number) {
  const t = math.clamp(time, 0, 1);
  return from + (to - from) * t * t * (3 - 2 * t);
}

// Depender del recorrido permite detenerse, retroceder o reaparecer sin
// arrastrar el fundido anterior. Los dos bancos cerrados conservan su alcance.
export function mist(
  d: number,
  height: number,
  panorama: boolean,
  immersion: number,
  revealed = false,
  disperse = 0,
) {
  if (panorama) {
    // El porche queda a más de 550 studs de la cámara 34.
    Lighting.FogStart = 620;
    Lighting.FogEnd = 745;
    return;
  }

  const span = (d - 1300) / 100;
  const run = (d - ROAD.chase + 55) / 110;
  let start = blend(morning.start, bridge.start, span);
  let far = blend(morning.far, bridge.far, span);
  start = blend(start, chase.start, run);
  far = blend(far, chase.far, run);
  far = blend(far, 205, (d - 2050) / 210);

  // Al salir de la toma 34, el jugador ya cruzó el banco. Volver a
  // cerrarlo solo si retrocede hasta la nube anterior.
  const exit = revealed ? math.clamp((d - CROSSING) / (ROAD.wall - CROSSING), 0, 1) : 0;
  const opening = math.max(exit, (d - ROAD.wall) / 45);
  const summit = (height - 345) / 75;
  start = blend(blend(start, wall.start, opening), porch.start, summit);
  far = blend(blend(far, wall.far, opening), porch.far, summit);

  // Una progresión geométrica hace que primero se pierda el fondo, luego
  // los postes cercanos y al final las líneas a los pies del jugador.
  if (immersion > 0) {
    const attenuation = (5 / far) ** immersion;
    start *= (1 - immersion) * attenuation;
    far *= attenuation;
  }
  const crossing = math.max(0, 1 - math.abs(d - CROSSING) / 80);
  const cloud = math.clamp((height - 276) / 32, 0, 1) * math.clamp((415 - height) / 70, 0, 1);
  const weight = math.max(crossing * (1 - exit), cloud);
  Lighting.FogStart = start * (1 - weight);
  Lighting.FogEnd = far * (1 - weight) + 24 * weight + 12 * crossing * disperse;
}

// Más allá de FogEnd, un plano opaco recorta el cielo con el color de la
// niebla. Revelar el jardín dentro del banco cerrado, sin cortar la carretera.
const garden = new Set(['Wall', 'Bank', 'Ladder', 'Blades', 'Landings', 'Meadow', 'House', 'Yard']);

export class Reveal {
  constructor(private readonly branches = garden) {}
  private target?: Instance;
  private added?: RBXScriptConnection;
  private removed?: RBXScriptConnection;
  private readonly hidden = new Map<BasePart, number>();
  private readonly screens = new Set<SurfaceGui>();

  private hide(item: Instance, wall: Instance) {
    if (!item.IsA('BasePart') && !item.IsA('SurfaceGui')) return;
    let branch: Instance = item;
    while (branch.Parent && branch.Parent !== wall) branch = branch.Parent;
    if (branch.Parent !== wall || !this.branches.has(branch.Name)) return;
    if (item.IsA('BasePart') && item.Transparency < 1) {
      // Detail gestiona LocalTransparencyModifier por separado. No deshacer
      // la sustitución de la base cuando el relieve termina de prepararse.
      this.hidden.set(item, item.Transparency);
      item.Transparency = 1;
    } else if (item.IsA('SurfaceGui') && item.Enabled) {
      this.screens.add(item);
      item.Enabled = false;
    }
  }

  private show(item: Instance) {
    if (item.IsA('BasePart')) {
      const alpha = this.hidden.get(item);
      if (alpha !== undefined) item.Transparency = alpha;
      this.hidden.delete(item);
    } else if (item.IsA('SurfaceGui') && this.screens.delete(item)) {
      item.Enabled = true;
    }
  }

  update(wall?: Instance) {
    if (wall === this.target) return;
    this.added?.Disconnect();
    this.removed?.Disconnect();
    // Detail puede retirar una proyección antes de que llegue DescendantRemoving.
    // Al cruzar la nube solo se restauran los objetos que siguen en el muro.
    if (this.target) {
      for (const item of this.target.GetDescendants()) this.show(item);
    }
    this.hidden.clear();
    this.screens.clear();
    this.target = wall;
    if (!wall) return;
    this.added = wall.DescendantAdded.Connect((item) => this.hide(item, wall));
    this.removed = wall.DescendantRemoving.Connect((item) => this.show(item));
    for (const item of wall.GetDescendants()) this.hide(item, wall);
  }
}
