import { palms } from 'game/shared/road/Pasture';
import { rim, metre, rows } from 'game/shared/road/Hills';
import { block, model } from './Parts';

export const origin = rim.add(Vector3.yAxis.mul(1.62 * metre));

// Misma perspectiva que la proyección del exportador, a medio stud por metro.
export const mouth = origin.add(new Vector3((1438 - 321.38) / 2, (-553 - 67.3 - 1.62) / 2, 0.055));

// Las cuatro franjas dejan el pozo abierto y prolongan el terreno
// más allá de la niebla. Ninguna oculta las calles en pendiente.
export function horizon(parent: Model) {
  const ground = Color3.fromRGB(75, 130, 136);
  for (const sign of [-1, 1]) {
    for (const [x, z, w, d] of [
      [sign * 1240, 0, 1630, 3400],
      [0, sign * 1060, 850, 1270],
    ]) {
      // Los dos lados del fondo caben en las dimensiones de una pieza.
      for (const part of [-1, 1]) {
        const at = mouth.add(new Vector3(x, -2, z + (part * d) / 4));
        block(parent, 'Lejanía', new CFrame(at), new Vector3(w, 2, d / 2), ground).CastShadow = false;
      }
    }
  }
}

// Alternativa 3D sin EditableMesh. Una calle representa varias hileras.
// Las calles escalonadas pierden luz hacia el interior del hundimiento.
export function simplifiedCity(active: () => boolean) {
  const basin = model(undefined, 'Anillos');
  const clearance = rows(palms);
  const voidColor = Color3.fromRGB(7, 34, 59);
  const walls = Color3.fromRGB(230, 223, 197);
  const roof = Color3.fromRGB(159, 89, 62);
  const tile = Color3.fromRGB(79, 119, 147);
  const garden = Color3.fromRGB(61, 107, 99);
  const street = Color3.fromRGB(42, 70, 85);
  // Las viviendas se orientan hacia el vacío.
  for (let j = 0; j < 20; j++) {
    if (j % 2 === 0) {
      task.wait();
      if (!active()) {
        basin.Destroy();
        return;
      }
    }
    const r = 575 - j * 25;
    const slope = math.asin(math.clamp((297 - r) / 205.5, 0, 1));
    const y = -205.5 * (1 - math.cos(slope));
    const n = math.floor((2 * math.pi * r) / 27);
    const dim = math.clamp(0.72 - r / 450, 0, 0.68);
    for (let i = 0; i < n; i++) {
      const at = new CFrame(mouth)
        .mul(CFrame.Angles(0, ((i + 0.5 * (j % 2)) * 2 * math.pi) / n, 0))
        .mul(new CFrame(0, y, r))
        .mul(CFrame.Angles(-slope, 0, 0));
      const size = new Vector3(2 * r * math.tan(math.pi / n) + 1, 2, 28 / math.max(0.45, math.cos(slope)));
      const road = block(basin, 'Calle', at, size, (j % 2 === 0 ? garden : street).Lerp(voidColor, dim));
      road.CastShadow = false;
      const streetPos = at.Position.sub(mouth);
      if (
        clearance.some(
          ([a, b, c, d]) =>
            streetPos.X > a - 10 && streetPos.X < b + 10 && streetPos.Z > c - 10 && streetPos.Z < d + 10,
        )
      )
        continue;
      const home = block(
        basin,
        'Fachada',
        at.mul(new CFrame(0, 4, 0)),
        new Vector3(14, 7, 11),
        walls.Lerp(voidColor, dim),
      );
      const cap = block(
        basin,
        'Teja',
        at.mul(new CFrame(0, 8, 0)),
        new Vector3(16, 2.5, 13),
        (i % 3 === 0 ? roof : tile).Lerp(voidColor, dim),
      );
      home.CastShadow = false;
      cap.CastShadow = false;
    }
  }
  const well = new CFrame(mouth.sub(Vector3.yAxis.mul(218))).mul(CFrame.Angles(0, 0, math.pi / 2));
  block(basin, 'Pozo', well, new Vector3(4, 254, 254), voidColor).Shape = Enum.PartType.Cylinder;
  return basin;
}
