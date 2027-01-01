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

// Solo la cámara a pie de calle distingue los vanos. Mantener las cuatro
// aguas y las proporciones de export-hills.py en las casas de ese plano.
const eye = new Vector3(-502, 17, -23);
const landing = new Vector3(-465, 0, 0);
const detailRadius = 86; // En studs alrededor del apoyo (no está en el anexo).
const wood = Color3.fromRGB(83, 56, 46);
const glass = Color3.fromRGB(40, 61, 75);
const frame = Color3.fromRGB(232, 222, 201);

function closeUp(basin: Model, at: CFrame, tile: Color3) {
  const roof = { Parent: basin, Name: 'Teja', Color: tile, CastShadow: false };
  const peak = at.PointToWorldSpace(new Vector3(0, 10.36, 0));
  const view = at.PointToObjectSpace(mouth.add(eye));
  const side = math.abs(view.X) > math.abs(view.Z);
  for (const sign of [-1, 1]) {
    const a = at.PointToWorldSpace(new Vector3(-8, 7, sign * 6.5));
    const b = at.PointToWorldSpace(new Vector3(8, 7, sign * 6.5));
    const c = at.PointToWorldSpace(new Vector3(sign * 8, 7, -6.5));
    const d = at.PointToWorldSpace(new Vector3(sign * 8, 7, 6.5));
    triangle(a, b, peak, roof);
    triangle(c, d, peak, roof);
  }
  function openings(face: CFrame, width: number, main: boolean) {
    if (main)
      block(
        basin,
        'Puerta',
        face.mul(new CFrame(0, 1.96, 0.05)),
        new Vector3(width * 0.15, 3.92, 0.1),
        wood,
      ).CastShadow = false;
    for (const sign of [-1, 1]) {
      const pane = face.mul(new CFrame(sign * width * 0.282, 3.22, 0.05));
      block(basin, 'Ventana', pane, new Vector3(width * 0.196, 2.24, 0.1), glass).CastShadow = false;
      if (main)
        block(
          basin,
          'Parteluz',
          pane.mul(new CFrame(0, 0, 0.08)),
          new Vector3(width * 0.019, 2.24, 0.1),
          frame,
        ).CastShadow = false;
    }
  }
  if (math.abs(view.Z) > 5.5)
    openings(at.mul(CFrame.Angles(0, view.Z < 0 ? math.pi : 0, 0)).mul(new CFrame(0, 0, 5.5)), 14, !side);
  if (math.abs(view.X) > 7)
    openings(
      at.mul(CFrame.Angles(0, (math.sign(view.X) * math.pi) / 2, 0)).mul(new CFrame(0, 0, 7)),
      11,
      side,
    );
}

// Alternativa 3D sin EditableMesh. Una calle representa varias hileras.
// Las calles escalonadas pierden luz hacia el interior del hundimiento.
export function simplifiedCity(active: () => boolean) {
  const basin = model(undefined, 'Anillos');
  const clearance = rows(palms);
  const walls = Color3.fromRGB(245, 236, 215);
  const tiles = [
    Color3.fromRGB(178, 103, 82),
    Color3.fromRGB(104, 133, 143),
    Color3.fromRGB(171, 144, 131),
    Color3.fromRGB(101, 110, 125),
  ];
  const garden = Color3.fromRGB(61, 107, 99);
  const street = Color3.fromRGB(42, 70, 85);
  let start = os.clock();
  // Las viviendas se orientan hacia el vacío.
  for (let j = 0; j < RINGS; j++) {
    if (!active()) {
      basin.Destroy();
      return;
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
    // El plano de apoyo es la superficie, no el centro del pavimento.
    // La calle se hunde un poco bajo el jardín en los solapes.
    const shift = new CFrame(0, -1, (outer - inner) / 2);
    const section = new CFrame(0, y, r)
      .mul(CFrame.Angles(-slope, 0, 0))
      .mul(new CFrame(0, j % 2 === 0 ? 0 : -0.04, 0));
    const color = (j % 2 === 0 ? garden : street).Lerp(voidColor, dim);
    const wall = walls.Lerp(voidColor, dim);
    const palette = tiles.map((tile) => tile.Lerp(voidColor, dim));
    for (let i = 0; i < n; i++) {
      if (os.clock() - start > 0.003) {
        task.wait();
        if (!active()) {
          basin.Destroy();
          return;
        }
        start = os.clock();
      }
      const at = new CFrame(mouth)
        .mul(CFrame.Angles(0, ((i + 0.5 * (j % 2)) * 2 * math.pi) / n, 0))
        .mul(section);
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
      const home = block(basin, 'Fachada', at.mul(new CFrame(0, 3.5, 0)), new Vector3(14, 7, 11), wall);
      home.CastShadow = false;
      const tile = palette[(i + j) % palette.size()];
      if (streetPos.sub(landing).Magnitude < detailRadius) {
        closeUp(basin, at, tile);
        continue;
      }
      const cap = block(basin, 'Teja', at.mul(new CFrame(0, 8.25, 0)), new Vector3(16, 2.5, 13), tile);
      cap.CastShadow = false;
    }
  }
  const well = new CFrame(mouth.sub(Vector3.yAxis.mul(WELL_DEPTH))).mul(CFrame.Angles(0, 0, math.pi / 2));
  const bottom = block(basin, 'Pozo', well, new Vector3(4, 254, 254), voidColor);
  bottom.Shape = Enum.PartType.Cylinder;
  bottom.CastShadow = false;
  return basin;
}
