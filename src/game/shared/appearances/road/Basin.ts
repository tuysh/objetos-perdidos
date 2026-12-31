import { triangle } from 'common/shared/LowPoly';
import { palms } from 'game/shared/road/Pasture';
import { east, hill, metre, north, rim, rows } from 'game/shared/road/Hills';
import { block, model } from './Parts';

export const origin = rim.add(Vector3.yAxis.mul(1.62 * metre));

// Misma perspectiva que la proyección del exportador, a medio stud por metro.
export const mouth = origin.add(new Vector3((1438 - 321.38) / 2, (-553 - 67.3 - 1.62) / 2, 0.055));

const OUTER_RADIUS = 575;
const RINGS = 20;
const HALF_STREET = 14;
const WELL_DEPTH = 218;
// Cotas de la boca y el fondo en export-hills.py, a medio stud por metro.
const CITY_DEPTH = (1372 - 553) / 2;
const voidColor = Color3.fromRGB(7, 34, 59);

// En el contraplano la cámara sale de la pradera. Cerrar su canto hasta
// el nivel de la ciudad con los mismos vértices del último tramo de césped.
function cliff(parent: Model) {
  const edge = east[east.size() - 1];
  const props = {
    Name: 'Talud',
    Parent: parent,
    Color: Color3.fromRGB(100, 143, 53),
    Material: Enum.Material.Grass,
    CastShadow: false,
  };
  let a = hill(edge, north[0]);
  for (let i = 1; i < north.size(); i++) {
    const b = hill(edge, north[i]);
    const c = new Vector3(a.X, mouth.Y - 2, a.Z);
    const d = new Vector3(b.X, mouth.Y - 2, b.Z);
    triangle(a, b, c, props);
    triangle(b, d, c, props);
    a = b;
  }
}

// Las cuatro franjas dejan el pozo abierto y prolongan el terreno bajo la
// ciudad. El cielo no debe verse entre paneles cuantizados por separado.
export function horizon(parent: Model) {
  cliff(parent);
  const ground = Color3.fromRGB(75, 130, 136);
  // Hasta las esquinas del recorte deben quedar debajo del anillo exterior.
  const inset = OUTER_RADIUS / math.sqrt(2);
  const bottom = new CFrame(mouth.sub(Vector3.yAxis.mul(CITY_DEPTH + 2)));
  block(parent, 'Fondo', bottom, new Vector3(2 * inset, 2, 2 * inset), voidColor).CastShadow = false;
  const width = 1630;
  const depth = 1270;
  for (const sign of [-1, 1]) {
    for (const [x, z, w, d] of [
      [sign * (inset + width / 2), 0, width, 3400],
      [0, sign * (inset + depth / 2), 2 * inset, depth],
    ]) {
      // Dividir cada franja para respetar el tamaño máximo de una pieza.
      const size = new Vector3(w, CITY_DEPTH, d / 2);
      for (const part of [-1, 1]) {
        const at = mouth.add(new Vector3(x, -1 - CITY_DEPTH / 2, z + (part * d) / 4));
        block(parent, 'Lejanía', new CFrame(at), size, ground).CastShadow = false;
      }
    }
  }
}

// Alternativa 3D sin EditableMesh. Una calle representa varias hileras.
// Las calles escalonadas pierden luz hacia el interior del hundimiento.
export function simplifiedCity(active: () => boolean) {
  const basin = model(undefined, 'Anillos');
  const clearance = rows(palms);
  const walls = Color3.fromRGB(230, 223, 197);
  const roof = Color3.fromRGB(159, 89, 62);
  const tile = Color3.fromRGB(79, 119, 147);
  const garden = Color3.fromRGB(61, 107, 99);
  const street = Color3.fromRGB(42, 70, 85);
  // Las viviendas se orientan hacia el vacío.
  for (let j = 0; j < RINGS; j++) {
    if (j % 2 === 0) {
      task.wait();
      if (!active()) {
        basin.Destroy();
        return;
      }
    }
    const r = OUTER_RADIUS - j * 25;
    const slope = math.asin(math.clamp((297 - r) / 205.5, 0, 1));
    const y = -205.5 * (1 - math.cos(slope));
    const n = math.floor((2 * math.pi * r) / 27);
    const dim = math.clamp(0.72 - r / 450, 0, 0.68);
    // Medir el ancho en el radio exterior y conservar el solape en planta
    // aunque la calle sea casi vertical. Solo el lado interior llega al fondo.
    const width = 2 * (r + HALF_STREET) * math.tan(math.pi / n) + 1;
    const outer = HALF_STREET / math.cos(slope);
    const inner = j === RINGS - 1 ? (WELL_DEPTH + y) / math.sin(slope) : outer;
    const size = new Vector3(width, 2, outer + inner);
    const shift = new CFrame(0, 0, (outer - inner) / 2);
    const color = (j % 2 === 0 ? garden : street).Lerp(voidColor, dim);
    for (let i = 0; i < n; i++) {
      const at = new CFrame(mouth)
        .mul(CFrame.Angles(0, ((i + 0.5 * (j % 2)) * 2 * math.pi) / n, 0))
        .mul(new CFrame(0, y, r))
        .mul(CFrame.Angles(-slope, 0, 0));
      const road = block(basin, 'Calle', at.mul(shift), size, color);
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
  const well = new CFrame(mouth.sub(Vector3.yAxis.mul(WELL_DEPTH))).mul(CFrame.Angles(0, 0, math.pi / 2));
  block(basin, 'Pozo', well, new Vector3(4, 254, 254), voidColor).Shape = Enum.PartType.Cylinder;
  return basin;
}
