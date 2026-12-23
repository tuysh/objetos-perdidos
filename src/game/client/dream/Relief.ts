// Las mallas son locales. El permiso de EditableMesh y la memoria gráfica varían
// con la experiencia y el dispositivo. La silueta base nunca depende de la API.
import { AssetService } from '@rbxts/services';
import type { Portrait } from 'game/shared/appearances/dream/Portrait';
import type { Stage } from 'game/shared/appearances/dream/Stage';
import type { Surface } from 'game/shared/appearances/dream/sculpt/Surface';

const slice = 0.003;
interface Replacement {
  mesh: EditableMesh;
  pivot: Stage;
  repeats: { pivot: Stage; part: MeshPart }[];
  part?: MeshPart;
  offset?: CFrame;
}

function dispose(parts: Replacement[]) {
  for (const piece of parts) {
    for (const copy of piece.repeats) {
      copy.part.Destroy();
    }
    piece.part?.Destroy();
    piece.mesh.Destroy();
  }
  parts.clear();
}

// Centrar los vértices antes de publicar mantiene el eje de cada ala en su hombro.
function draw(shape: Surface, mesh: EditableMesh, alive: () => boolean) {
  let lo = shape.vertices[0];
  let hi = lo;
  for (const at of shape.vertices) {
    lo = lo.Min(at);
    hi = hi.Max(at);
  }
  const center = lo.Lerp(hi, 0.5);
  const colors = shape.colors.map((c) => mesh.AddColor(c, 1));
  const vertices: number[] = [];
  const normals: number[] = [];
  let before = os.clock();
  function budget() {
    if (os.clock() - before > slice) {
      task.wait();
      before = os.clock();
      assert(alive());
    }
  }
  shape.vertices.forEach((p, i) => {
    vertices.push(mesh.AddVertex(p.sub(center)));
    normals.push(mesh.AddNormal());
    if (i % 256 === 0) {
      budget();
    }
  });
  function triangle(a: number, b: number, c: number, color: number) {
    const id = mesh.AddTriangle(vertices[a], vertices[b], vertices[c]);
    mesh.SetFaceColors(id, [color, color, color]);
    mesh.SetFaceNormals(id, [normals[a], normals[b], normals[c]]);
  }
  shape.quads.forEach(([a, b, c, d], i) => {
    const color = colors[shape.paint[i]];
    triangle(a, b, c, color);
    triangle(a, c, d, color);
    if (i % 96 === 0) {
      budget();
    }
  });
  return new CFrame(center);
}

function place(part: MeshPart, pivot: Stage, offset: CFrame) {
  part.Name = 'Relief';
  part.Anchored = true;
  part.CanCollide = false;
  part.CanQuery = false;
  part.CanTouch = false;
  part.Color = Color3.fromRGB(255, 255, 255);
  part.CFrame = pivot.parent.GetPivot().mul(offset);
  part.Parent = pivot.parent;
}

export class Relief {
  private finished: Replacement[] = [];
  private stopped = false;
  start(fig: Portrait, repeats: Portrait[] = []) {
    task.defer(() => {
      const pieces: Replacement[] = [];
      const figures = [fig, ...repeats];
      const alive = () => !this.stopped && figures.every((f) => f.base.model.Parent !== undefined);
      const [ok] = pcall(() => {
        fig.patterns.forEach((pattern, index) => {
          for (const create of pattern.shapes) {
            assert(alive());
            const mesh = AssetService.CreateEditableMesh();
            assert(mesh);
            const item: Replacement = { mesh, pivot: pattern.pivot, repeats: [] };
            pieces.push(item);
            item.offset = draw(create(), mesh, alive);
            item.part = AssetService.CreateMeshPartAsync(Content.fromObject(mesh), {
              CollisionFidelity: Enum.CollisionFidelity.Box,
              RenderFidelity: Enum.RenderFidelity.Precise,
            });
            assert(item.part);
            // Los tres sombreros tienen pivotes independientes y una sola fuente de vértices.
            for (const other of repeats) {
              item.repeats.push({ part: item.part.Clone(), pivot: other.patterns[index].pivot });
            }
            task.wait();
          }
        });
      });
      if (!ok || !alive()) {
        dispose(pieces);
        return;
      }
      // No se mezcla una cara de una versión con los párpados de la otra.
      for (const { part, pivot, offset, repeats } of pieces) {
        assert(part && offset);
        place(part, pivot, offset);
        for (const copy of repeats) {
          place(copy.part, copy.pivot, offset);
        }
      }
      for (const figure of figures) {
        for (const { pivot } of figure.patterns) {
          pivot.parent.FindFirstChild('Paper')?.Destroy();
        }
      }
      this.finished = pieces;
    });
  }
  clear() {
    this.stopped = true;
    dispose(this.finished);
  }
}
