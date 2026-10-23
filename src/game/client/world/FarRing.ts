// El horizonte (docs/direccion-arte.md, sección 4): el anillo de colinas facetadas que rodea el
// campo hasta Config.WORLD_RADIUS, los pilares de pasto y la colina de la casa lejana. Solo se ve
// (el borde del campo tiene muros), así que lo dibuja cada cliente con la semilla del servidor.
//
// El anillo es una cuadrícula de celdas de Ground.RING_CELL; cada celda fuera del campo y dentro
// del radio del mundo se parte en dos triángulos. Las esquinas se mueven un poco con ruido
// (salvo en el borde del campo, para que encajen con sus losas).
import { Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';

// Colinas de sueño: menta en la base, verde agua a media altura, lila en las cimas
const BASE_COLOR = Color3.fromRGB(150, 220, 140);
const MIDDLE_COLOR = Color3.fromRGB(176, 222, 200);
const TOP_COLOR = Color3.fromRGB(208, 202, 242);
const PILLAR_COLOR = Color3.fromRGB(184, 230, 170);
const PEAK_HEIGHT = 170;
const SLAB_THICKNESS = 4;
// En el borde del campo las esquinas bajan un poco, para quedar debajo de las losas del campo
const EDGE_SINK = 1.5;
const CELLS_PER_FRAME = 150;

const HALF_FIELD = Config.MAP_SIZE / 2;
const CELL = Ground.RING_CELL;

function ringColor(position: Vector3): Color3 {
  const height = math.clamp(position.Y / PEAK_HEIGHT, 0, 1);
  const base =
    height < 0.5
      ? BASE_COLOR.Lerp(MIDDLE_COLOR, height * 2)
      : MIDDLE_COLOR.Lerp(TOP_COLOR, (height - 0.5) * 2);
  const shade = 1 + math.noise(position.X * 0.11, position.Z * 0.13, 2.7) * 0.08;
  return new Color3(math.min(1, base.R * shade), math.min(1, base.G * shade), math.min(1, base.B * shade));
}

function isInsideField(x: number, z: number): boolean {
  return math.abs(x) < HALF_FIELD && math.abs(z) < HALF_FIELD;
}

class FarRingBuilder {
  private readonly folder: Folder;
  private readonly firstCorner: number;
  private readonly cellsPerSide: number;
  // Las esquinas ya calculadas (las comparten hasta cuatro celdas), por fila y columna
  private readonly corners = new Map<number, Map<number, Vector3>>();
  private cellsBuilt = 0;

  constructor(private readonly seed: number) {
    this.folder = new Instance('Folder');
    this.folder.Name = 'FarRing';

    const outerCells = math.ceil((Config.WORLD_RADIUS - HALF_FIELD) / CELL);
    this.firstCorner = -HALF_FIELD - outerCells * CELL;
    this.cellsPerSide = 2 * outerCells + math.round(Config.MAP_SIZE / CELL);
  }

  build() {
    this.buildHills();
    this.buildPillars();
    this.folder.Parent = Workspace;
  }

  // ---------- Colinas ----------

  private buildHills() {
    const maxDistanceSquared = (Config.WORLD_RADIUS + CELL) ** 2;
    for (let i = 0; i < this.cellsPerSide; i++) {
      for (let j = 0; j < this.cellsPerSide; j++) {
        const centerX = this.firstCorner + (i + 0.5) * CELL;
        const centerZ = this.firstCorner + (j + 0.5) * CELL;
        const isInsideWorld = centerX * centerX + centerZ * centerZ <= maxDistanceSquared;
        if (isInsideField(centerX, centerZ) || !isInsideWorld) {
          continue;
        }
        this.buildCell(i, j);
        this.cellsBuilt += 1;
        if (this.cellsBuilt % CELLS_PER_FRAME === 0) {
          task.wait(); // repartido en varios cuadros para no trabar la entrada
        }
      }
    }
  }

  // Dos triángulos; la diagonal alterna como en un tablero de ajedrez.
  private buildCell(i: number, j: number) {
    const a = this.corner(i, j);
    const b = this.corner(i + 1, j);
    const c = this.corner(i, j + 1);
    const d = this.corner(i + 1, j + 1);
    const isEvenCell = (i + j) % 2 === 0;
    const triangles: [Vector3, Vector3, Vector3][] = isEvenCell
      ? [
          [a, b, d],
          [a, d, c],
        ]
      : [
          [a, b, c],
          [b, d, c],
        ];

    for (const [p1, p2, p3] of triangles) {
      const center = p1.add(p2).add(p3).div(3);
      LowPoly.slab(p1, p2, p3, SLAB_THICKNESS, {
        Color: ringColor(center),
        Material: Enum.Material.SmoothPlastic,
        CanCollide: false,
        CanQuery: true,
        CanTouch: false,
        CastShadow: false,
        Parent: this.folder,
      });
    }
  }

  private corner(i: number, j: number): Vector3 {
    let row = this.corners.get(i);
    if (!row) {
      row = new Map();
      this.corners.set(i, row);
    }
    const existing = row.get(j);
    if (existing) {
      return existing;
    }

    let x = this.firstCorner + i * CELL;
    let z = this.firstCorner + j * CELL;
    const isOnFieldEdge = math.abs(x) <= HALF_FIELD + 0.01 && math.abs(z) <= HALF_FIELD + 0.01;
    if (!isOnFieldEdge) {
      x += math.noise(i * 0.53 + this.seed, j * 0.41, 6.1) * CELL * 0.4;
      z += math.noise(i * 0.37, j * 0.59 + this.seed, 7.9) * CELL * 0.4;
    }
    const y = Ground.outerHeightAt(x, z) - (isOnFieldEdge ? EDGE_SINK : 0);
    const corner = new Vector3(x, y, z);
    row.set(j, corner);
    return corner;
  }

  // ---------- Pilares ----------

  // Pilares de pasto: prismas de 6 caras con la punta chata, cada uno más alto que el anterior.
  private buildPillars() {
    Ground.PILLARS.forEach((pillar, index) => {
      const number = index + 1;
      const x = pillar.X * Config.WORLD_RADIUS;
      const z = pillar.Y * Config.WORLD_RADIUS;
      const bottom = Ground.outerHeightAt(x, z) - 20;
      const top = bottom + 70 + number * 12;
      const radius = 10 + (number % 3) * 4;
      const props: LowPoly.PartProps = {
        Color: PILLAR_COLOR,
        Material: Enum.Material.SmoothPlastic,
        CanCollide: false,
        CanQuery: true,
        CastShadow: false,
        Parent: this.folder,
      };
      LowPoly.band(new CFrame(x, (bottom + top) / 2, z), 6, radius, top - bottom, props, 3);
      LowPoly.frustum(new CFrame(x, top + 2, z), 6, radius, radius * 0.4, 4, props, true);
    });
  }
}

export function startFarRing() {
  new FarRingBuilder(Ground.waitSeed()).build();
}
