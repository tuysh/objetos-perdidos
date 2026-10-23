// El horizonte (docs/direccion-arte.md, sección 4): el anillo de colinas facetadas que rodea el
// campo hasta Config.WORLD_RADIUS, los pilares de pasto y la colina de la casa lejana. Solo se ve
// (el borde del campo tiene muros), así que lo dibuja cada cliente con la semilla del servidor.
import { Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';

// Colinas de sueño: menta en la base, verde agua a media altura, lila en las cimas
const BASE_COLOR = Color3.fromRGB(150, 220, 140);
const MIDDLE_COLOR = Color3.fromRGB(176, 222, 200);
const TOP_COLOR = Color3.fromRGB(208, 202, 242);
const PILLAR_COLOR = Color3.fromRGB(184, 230, 170);

function ringColor(position: Vector3): Color3 {
  const t = math.clamp(position.Y / 170, 0, 1);
  const base =
    t < 0.5
      ? BASE_COLOR.Lerp(MIDDLE_COLOR, t * 2)
      : MIDDLE_COLOR.Lerp(TOP_COLOR, (t - 0.5) * 2);
  const shade =
    1 + math.noise(position.X * 0.11, position.Z * 0.13, 2.7) * 0.08;
  return new Color3(
    math.min(1, base.R * shade),
    math.min(1, base.G * shade),
    math.min(1, base.B * shade),
  );
}

export function startFarRing() {
  const seed = Ground.waitSeed();
  const half = Config.MAP_SIZE / 2;
  const worldRadius = Config.WORLD_RADIUS;
  const step = Ground.RING_CELL;
  const outerCells = math.ceil((worldRadius - half) / step);
  const startCoord = -half - outerCells * step;
  const count = 2 * outerCells + math.round(Config.MAP_SIZE / step);

  // Vértices: en el borde del campo quedan rectos y un poco hundidos (debajo de las losas del campo)
  const vertices = new Map<number, Map<number, Vector3>>();
  const getVertex = (i: number, j: number): Vector3 => {
    let row = vertices.get(i);
    if (!row) {
      row = new Map<number, Vector3>();
      vertices.set(i, row);
    }
    const existing = row.get(j);
    if (existing) {
      return existing;
    }

    let x = startCoord + i * step;
    let z = startCoord + j * step;
    const isEdge = math.abs(x) <= half + 0.01 && math.abs(z) <= half + 0.01;
    if (!isEdge) {
      x += math.noise(i * 0.53 + seed, j * 0.41, 6.1) * step * 0.4;
      z += math.noise(i * 0.37, j * 0.59 + seed, 7.9) * step * 0.4;
    }
    const y = Ground.outerHeightAt(x, z) - (isEdge ? 1.5 : 0);
    const v = new Vector3(x, y, z);
    row.set(j, v);
    return v;
  };

  const folder = new Instance('Folder');
  folder.Name = 'FarRing';

  const slabProps: LowPoly.PartProps = {
    Material: Enum.Material.SmoothPlastic,
    CanCollide: false,
    CanQuery: true,
    CanTouch: false,
    CastShadow: false,
    Parent: folder,
  };

  const maxDistanceSq = (worldRadius + step) ** 2;
  let made = 0;

  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++) {
      const cx = startCoord + (i + 0.5) * step;
      const cz = startCoord + (j + 0.5) * step;
      const isInner = math.abs(cx) < half && math.abs(cz) < half;
      if (!isInner && cx * cx + cz * cz <= maxDistanceSq) {
        const a = getVertex(i, j);
        const b = getVertex(i + 1, j);
        const c = getVertex(i, j + 1);
        const d = getVertex(i + 1, j + 1);
        const triangles: Array<
          [
            Vector3,
            Vector3,
            Vector3,
          ]
        > =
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

        for (const [p1, p2, p3] of triangles) {
          slabProps.Color = ringColor(p1.add(p2).add(p3).div(3));
          LowPoly.slab(p1, p2, p3, 4, slabProps);
        }

        made += 1;
        if (made % 150 === 0) {
          task.wait(); // repartido en varios cuadros para no trabar la entrada
        }
      }
    }
  }

  // Pilares de pasto: prismas de 6 caras con la punta chata
  for (let i = 0; i < Ground.PILLARS.size(); i++) {
    const pillar = Ground.PILLARS[i];
    const index = i + 1;
    const px = pillar.X * worldRadius;
    const pz = pillar.Y * worldRadius;
    const base = Ground.outerHeightAt(px, pz) - 20;
    const top = base + 70 + index * 12;
    const radius = 10 + (index % 3) * 4;
    const pillarProps: LowPoly.PartProps = {
      Color: PILLAR_COLOR,
      Material: Enum.Material.SmoothPlastic,
      CanCollide: false,
      CanQuery: true,
      CastShadow: false,
      Parent: folder,
    };
    LowPoly.band(
      new CFrame(px, (base + top) / 2, pz),
      6,
      radius,
      top - base,
      pillarProps,
      3,
    );
    LowPoly.frustum(
      new CFrame(px, top + 2, pz),
      6,
      radius,
      radius * 0.4,
      4,
      pillarProps,
      true,
    );
  }

  folder.Parent = Workspace;
}
