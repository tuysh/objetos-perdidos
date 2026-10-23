// El campo (docs/direccion-arte.md, sección 4): terreno facetado low-poly de triángulos (losas de
// WedgeParts con colisión, carpeta workspace.Ground), colinas suaves con math.noise, plano
// alrededor del refugio, plataformas en las cabinas y el cráter del nido, y muros invisibles en el
// borde. Las alturas y colores están en game/shared/Ground; el anillo de colinas del horizonte y
// la decoración los pone el cliente (FarRing, Scenery) con la misma semilla.
//
// Publica en workspace: GroundSeed (la semilla) y HouseHill (la cima de la colina de la casa lejana).
// Los demás sistemas piden la altura con groundAt (la superficie real) o con Ground.heightAt.
import { Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';
import { writeWorld } from 'game/shared/WorldState';

const WALL_HEIGHT = 200;

class TerrainGenerator {
  // Cima de la colina de la casa lejana (también atributo HouseHill); se calcula en start().
  HOUSE_HILL = Vector3.zero;

  private ground?: Folder;

  start() {
    const seed = math.random(1, 10000) + 0.5; // math.noise devuelve 0 en enteros
    Ground.setSeed(seed);
    writeWorld('GroundSeed', seed);
    const startedAt = os.clock();
    Workspace.Terrain.Clear(); // por si el place trae vóxeles de la plantilla
    this.buildFacets();
    const house = Ground.HOUSE_XZ;
    this.HOUSE_HILL = new Vector3(
      house.X,
      Ground.outerHeightAt(house.X, house.Y),
      house.Y,
    );
    writeWorld('HouseHill', this.HOUSE_HILL);
    print(
      string.format(
        '[TerrainGen] terreno generado en %.2fs',
        os.clock() - startedAt,
      ),
    );
    buildBorderWalls();
  }

  // Altura real de la superficie (los triángulos no coinciden exacto con Ground.heightAt).
  // Es una función flecha para poder pasarla tal cual (p. ej. a EventProps.greenPatch).
  readonly groundAt = (x: number, z: number): number => {
    return Ground.surfaceAt(x, z);
  };

  // Tiñe el suelo en un círculo (el pasto negro del nido). `strength` 0..1 en el centro.
  paint(center: Vector3, radius: number, color: Color3, strength = 1) {
    if (!this.ground) {
      return;
    }
    for (const part of this.ground.GetChildren()) {
      if (!part.IsA('BasePart')) {
        continue;
      }
      const distance = new Vector2(
        part.Position.X - center.X,
        part.Position.Z - center.Z,
      ).Magnitude;
      if (distance < radius) {
        part.Color = part.Color.Lerp(
          color,
          strength * (1 - (distance / radius) ** 2),
        );
      }
    }
  }

  // Una cuadrícula de CELL × CELL con dos triángulos por cuadro.
  private buildFacets() {
    const cells = Config.MAP_SIZE / Ground.CELL;
    const vertices: Vector3[][] = [];
    for (let i = 0; i <= cells; i++) {
      const column: Vector3[] = [];
      for (let j = 0; j <= cells; j++) {
        column.push(Ground.vertex(i, j));
      }
      vertices.push(column);
    }
    const folder = new Instance('Folder');
    folder.Name = 'Ground';
    let count = 0;
    for (let i = 0; i < cells; i++) {
      for (let j = 0; j < cells; j++) {
        const a = vertices[i][j];
        const b = vertices[i + 1][j];
        const c = vertices[i][j + 1];
        const d = vertices[i + 1][j + 1];
        // la diagonal se alterna: los triángulos no forman rayas
        const triangles: [
          Vector3,
          Vector3,
          Vector3,
        ][] =
          (i + j) % 2 === 0
            ? [
                [
                  a,
                  b,
                  d,
                ],
                [
                  a,
                  d,
                  c,
                ],
              ]
            : [
                [
                  a,
                  b,
                  c,
                ],
                [
                  b,
                  d,
                  c,
                ],
              ];
        for (const [p, q, r] of triangles) {
          LowPoly.slab(p, q, r, Ground.THICK, {
            Color: Ground.colorAt(p.add(q).add(r).div(3)),
            Material: Enum.Material.SmoothPlastic,
            CanCollide: true,
            CanQuery: true,
            CanTouch: false,
            Parent: folder,
          });
          count += 2;
        }
      }
    }
    folder.SetAttribute('Parts', count); // el cliente espera a tenerlas todas antes de poner flores encima
    folder.Parent = Workspace; // al final, de una vez: mucho más rápido que parte por parte
    this.ground = folder;
  }
}

// Muros invisibles en el borde para no caerse del mapa.
function buildBorderWalls() {
  const half = Config.MAP_SIZE / 2;
  for (const side of [
    new Vector3(1, 0, 0),
    new Vector3(-1, 0, 0),
    new Vector3(0, 0, 1),
    new Vector3(0, 0, -1),
  ]) {
    const wall = new Instance('Part');
    wall.Name = 'MapBorder';
    wall.Anchored = true;
    wall.Transparency = 1;
    wall.Size =
      side.X !== 0
        ? new Vector3(2, WALL_HEIGHT, Config.MAP_SIZE + 4)
        : new Vector3(Config.MAP_SIZE + 4, WALL_HEIGHT, 2);
    wall.Position = side.mul(half + 1).add(new Vector3(0, 90, 0));
    wall.Parent = Workspace;
  }
}

export const TerrainGen = new TerrainGenerator();
