// Una superficie paramétrica sirve de patrón común al modelo de Blender y al del cliente.
// Las filas se cosen sin duplicar la costura. En el juego cada cuadrilátero da dos triángulos.
import { turn } from '../Porcelain';

type Sample = (u: number, v: number) => Vector3;
export type Ring = [center: Vector3, width: number, depth?: number];
type Section = [height: number, width: number, depth: number, offset?: number];

export class Surface {
  readonly vertices: Vector3[] = [];
  readonly quads: [number, number, number, number][] = [];
  readonly colors: Color3[] = [];
  readonly paint: number[] = [];
  readonly names: string[] = [];
  private readonly palette = new Map<Color3, number>();

  grid(
    name: string,
    columns: number,
    rows: number,
    tint: Color3,
    point: Sample,
    loop = true,
    reverse = false,
  ) {
    let color = this.palette.get(tint);
    if (color === undefined) {
      color = this.colors.size();
      this.palette.set(tint, color);
      this.colors.push(tint);
    }
    const offset = this.vertices.size();
    const stride = loop ? columns : columns + 1;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < stride; i++) {
        this.vertices.push(point(i / columns, j / rows));
        if (j < rows && i < columns) {
          const a = offset + j * stride + i;
          const b = offset + j * stride + ((i + 1) % stride);
          this.quads.push(reverse ? [b, a, a + stride, b + stride] : [a, b, b + stride, a + stride]);
          this.paint.push(color);
          this.names.push(name);
        }
      }
    }
  }

  // Un perfil de abajo arriba con secciones ovaladas. El desplazamiento da profundidad a la postura.
  profile(name: string, sections: Section[], count: number, tint: Color3, cf = CFrame.identity) {
    const last = sections.size() - 1;
    this.grid(name, count, last, tint, (u, v) => {
      const [y, x, z, forward] = sections[math.round(v * last)];
      return cf.mul(new Vector3(math.sin(turn * u) * x, y, math.cos(turn * u) * z + (forward ?? 0)));
    });
  }

  // Se transporta la dirección lateral a cada sección para que los dedos y las mangas
  // no giren sobre su eje cuando la línea central cambia de dirección.
  tube(name: string, line: Ring[], sides: number, tint: Color3, axis = Vector3.zAxis) {
    const last = line.size() - 1;
    const frames: CFrame[] = [];
    let normal = axis;
    for (let j = 0; j <= last; j++) {
      const tangent = line[math.min(j + 1, last)][0].sub(line[math.max(j - 1, 0)][0]).Unit;
      if (math.abs(tangent.Dot(normal)) > 0.99) {
        normal = math.abs(tangent.Y) < 0.8 ? Vector3.yAxis : Vector3.xAxis;
      }
      const right = tangent.Cross(normal).Unit;
      normal = right.Cross(tangent).Unit;
      frames.push(CFrame.fromMatrix(line[j][0], right, tangent, normal));
    }
    this.grid(name, sides, last, tint, (u, v) => {
      const j = math.round(v * last);
      const [, r, d] = line[j];
      return frames[j].mul(new Vector3(math.sin(u * turn) * r, 0, math.cos(u * turn) * (d ?? r)));
    });
  }

  bead(name: string, p: Vector3, r: number, tint: Color3, height = r) {
    this.grid(name, 7, 5, tint, (u, v) => {
      const a = (v - 0.5) * 3.08;
      return p.add(
        new Vector3(
          r * math.cos(a) * math.sin(turn * u),
          height * math.sin(a),
          r * math.cos(a) * math.cos(turn * u),
        ),
      );
    });
  }
}
