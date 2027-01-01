import { AssetService } from '@rbxts/services';
import { freezeContent, unpackPage, type Page } from './Resources';

export interface Drawing {
  mesh?: EditableMesh;
  part?: MeshPart;
}

// Coincide con encode() en tools/export-relief.py. El orden de las esquinas
// y las normales por vértice mantienen los cantos de metal y pliegues de lino.
function draw(
  raw: buffer,
  mesh: EditableMesh,
  current: () => boolean,
  mapping?: 'bank' | 'grass' | 'road' | 'atlas',
) {
  const v = (at: number) =>
    new Vector3(buffer.readf32(raw, at), buffer.readf32(raw, at + 4), buffer.readf32(raw, at + 8));
  const center = v(0);
  const scale = v(12);
  const nc = buffer.readu16(raw, 24),
    nv = buffer.readu16(raw, 26),
    nf = buffer.readu16(raw, 28);
  const uvOffset = 30 + 3 * nc + 9 * nv + 8 * nf;
  assert(buffer.len(raw) === uvOffset + (mapping === 'atlas' ? 4 * nv : 0) && nf <= 20000 && nv <= 60000);
  let t = os.clock();
  const yieldFrame = () => {
    if (os.clock() - t < 0.003) return;
    task.wait();
    assert(current());
    t = os.clock();
  };
  const colors: number[] = [],
    verts: number[] = [],
    normals: number[] = [],
    uv: number[] = [];
  let i = 30;
  // La luminancia media de la muestra local es 164/255. Compensar aquí
  // evita oscurecer la iluminación que ya contiene el prado.
  const gain = mapping !== undefined && mapping !== 'atlas' ? 255 / 164 : 1;
  const channel = (at: number) => math.min(255, buffer.readu8(raw, at) * gain);
  for (let k = 0; k < nc; k++) {
    colors.push(mesh.AddColor(Color3.fromRGB(channel(i), channel(i + 1), channel(i + 2)), 1));
    i += 3;
    if (k % 160 === 0) yieldFrame();
  }
  for (let k = 0; k < nv; k++) {
    const p = new Vector3(buffer.readi16(raw, i), buffer.readi16(raw, i + 2), buffer.readi16(raw, i + 4)).mul(
      scale,
    );
    const n = new Vector3(buffer.readi8(raw, i + 6), buffer.readi8(raw, i + 7), buffer.readi8(raw, i + 8));
    i += 9;
    verts.push(mesh.AddVertex(p));
    normals.push(n.Magnitude > 0 ? mesh.AddNormal(n.Unit) : mesh.AddNormal());
    const at = p.add(center);
    if (mapping === 'atlas') {
      const start = uvOffset + 4 * k;
      uv.push(
        mesh.AddUV(new Vector2(buffer.readu16(raw, start) / 65535, buffer.readu16(raw, start + 2) / 65535)),
      );
    } else if (mapping === 'road') {
      uv.push(mesh.AddUV(new Vector2(at.X / 20, at.Z / 20)));
    } else if (mapping === 'grass' || mapping === 'bank') {
      // Proyectar la misma hierba sobre el arcén y el muro. La ondulación
      // continúa en los bordes y rompe la cuadrícula de las repeticiones.
      const along = mapping === 'bank' ? at.Y : -at.Z;
      const u = at.X + 2.8 * math.sin(0.083 * along + 0.059 * at.X);
      const v = -along + 2.4 * math.sin(0.105 * at.X - 0.064 * along);
      uv.push(mesh.AddUV(new Vector2(u / 24, v / 24)));
    } else {
      const ax = math.abs(n.X),
        ay = math.abs(n.Y),
        az = math.abs(n.Z);
      const st = ay >= ax && ay >= az ? new Vector2(at.X, at.Z) : new Vector2(ax > az ? at.Z : at.X, -at.Y);
      uv.push(mesh.AddUV(st.mul(0.2)));
    }
    if (k % 160 === 0) yieldFrame();
  }
  for (let k = 0; k < nf; k++) {
    const a = buffer.readu16(raw, i),
      b = buffer.readu16(raw, i + 2),
      c = buffer.readu16(raw, i + 4);
    const index = buffer.readu16(raw, i + 6);
    i += 8;
    const face = mesh.AddTriangle(verts[a], verts[b], verts[c]);
    if (index === 65535) mesh.SetFaceColors(face, [colors[a], colors[b], colors[c]]);
    else {
      const rgb = colors[index];
      mesh.SetFaceColors(face, [rgb, rgb, rgb]);
    }
    mesh.SetFaceNormals(face, [normals[a], normals[b], normals[c]]);
    mesh.SetFaceUVs(face, [uv[a], uv[b], uv[c]]);
    if (k % 96 === 0) yieldFrame();
  }
  return center;
}

export function sculpt(
  pages: Page[],
  material: Enum.Material,
  offset: Vector3,
  results: Drawing[],
  current: () => boolean,
  surface?: Content,
  projection?: 'bank' | 'atlas',
) {
  // El permiso denegado lanza una excepción. Agotar el presupuesto devuelve nil.
  const [allowed, mesh] = pcall(() => AssetService.CreateEditableMesh());
  if (!allowed) error('EditableMeshDisabled', 0);
  assert(mesh);
  const drawing: Drawing = { mesh };
  results.push(drawing);
  const mapping = projection ?? (material === Enum.Material.Grass ? 'grass' : 'road');
  const center = draw(unpackPage(pages), mesh, current, surface ? mapping : undefined);
  assert(current());
  // El prado ocupa cuatro mallas. Liberar cada panel terminado antes de
  // abrir el siguiente deja espacio para la escalera y el porche en el cliente.
  const source = Content.fromObject(mesh);
  const fixed = freezeContent(source);
  assert(current());
  const part = AssetService.CreateMeshPartAsync(fixed ?? source, {
    CollisionFidelity: Enum.CollisionFidelity.Box,
    RenderFidelity: Enum.RenderFidelity.Precise,
  });
  assert(part);
  drawing.part = part;
  if (fixed) {
    mesh.Destroy();
    drawing.mesh = undefined;
  }
  part.Name = 'Blender';
  part.Anchored = true;
  part.CanCollide = false;
  part.CanTouch = false;
  part.CanQuery = false;
  part.Color = new Color3(1, 1, 1);
  part.Material = material;
  if (surface) {
    const [applied] = pcall(() => {
      part.TextureContent = surface;
    });
    if (!applied && projection === 'atlas') error('TextureContent');
    if (!applied) part.Color = Color3.fromRGB(164, 164, 164);
  }
  part.CFrame = new CFrame(center.add(offset));
  pcall(() => {
    part.DoubleSided = true;
  });
}
