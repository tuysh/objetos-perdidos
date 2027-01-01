// El FBX se exporta con su esqueleto, pesos y atlas. El cliente reproduce
// el clip sin publicar una animación ni depender de un ID de otra cuenta.
import { AssetService } from '@rbxts/services';
import { ROAD } from 'game/shared/Config';
import { cycle, giant, type Joint, pathOfVigilia, silhouette } from 'game/shared/appearances/road/Palms';
import { model } from 'game/shared/appearances/road/Parts';
import { atlas, skeleton, skin, steps } from './baked/Vigilia';
import { readImage, unpackPage } from './Resources';

const rig: Joint[] = skeleton.split('\n').map((row) => {
  const [name, parent, x, y, z] = row.split(' ');
  return {
    name,
    parent: tonumber(parent)!,
    rest: new Vector3(tonumber(x)!, tonumber(y)!, tonumber(z)!).mul(giant),
  };
});

// Interpolar en el espacio del modelo evita que el error de un codo se
// acumule en el dedo. La raíz se desplaza 30 m por vuelta, incluso al repetir.
const poses: CFrame[][] = [];
const lines: string[][] = [];
function sample(index: number) {
  if (poses[index]) return poses[index];
  const page = math.floor(index / 60);
  lines[page] ??= steps[page].split(';');
  const row = lines[page][index % 60].split(' ');
  const frames = rig.map((_, i) => {
    const n = (j: number) => tonumber(row[i * 7 + j])!;
    // La cuantización del cuaternión no debe introducir escala en la muñeca.
    const x = n(3),
      y = n(4),
      z = n(5),
      w = n(6);
    const len = math.sqrt(x * x + y * y + z * z + w * w);
    return new CFrame(
      (n(0) * giant) / 1000,
      (n(1) * giant) / 1000,
      (n(2) * giant) / 1000,
      x / len,
      y / len,
      z / len,
      w / len,
    );
  });
  poses[index] = frames;
  return frames;
}

export function march(t: number) {
  const f = (t % cycle) * 10;
  const i = math.floor(f);
  const a = sample(i),
    b = sample((i + 1) % 120);
  return a.map((pose, j) => pose.Lerp(b[j], f - i));
}

function vector(data: buffer, i: number) {
  return new Vector3(buffer.readf32(data, i), buffer.readf32(data, i + 4), buffer.readf32(data, i + 8)).mul(
    giant,
  );
}

// Las coordenadas de enlace del EditableMesh son absolutas dentro de la
// malla. Las de los Bone que se mueven cada fotograma son relativas al padre.
function bind(mesh: EditableMesh, center: Vector3) {
  const ids: number[] = [];
  for (const joint of rig) {
    ids.push(
      mesh.AddBone({
        Name: joint.name,
        ParentId: joint.parent < 0 ? undefined : ids[joint.parent],
        CFrame: new CFrame(joint.rest.sub(center)),
        Virtual: false,
      }),
    );
  }
  return ids;
}

const side = 512;

// Algunos dispositivos admiten el cuerpo con huesos pero ya no tienen
// espacio para otra imagen. Compartir los colores del atlas entre esquinas.
function palette(mesh: EditableMesh) {
  const pixels = unpackPage(atlas);
  assert(buffer.len(pixels) === side * side * 4);
  const ids = new Map<number, number>();
  return (u: number, v: number) => {
    const i = 4 * (math.round(v * (side - 1)) * side + math.round(u * (side - 1)));
    const key = buffer.readu32(pixels, i);
    const known = ids.get(key);
    if (known !== undefined) return known;
    const rgb = Color3.fromRGB(
      buffer.readu8(pixels, i),
      buffer.readu8(pixels, i + 1),
      buffer.readu8(pixels, i + 2),
    );
    const id = mesh.AddColor(rgb, 1);
    ids.set(key, id);
    return id;
  };
}

function build(mesh: EditableMesh, active: () => boolean, textured: boolean) {
  const data = unpackPage(skin);
  const count = buffer.readu16(data, 0),
    triangles = buffer.readu16(data, 2);
  const center = vector(data, 4);
  assert(buffer.len(data) === 16 + count * 19 + triangles * 18);
  const ids = bind(mesh, center);
  const points: number[] = [],
    normals: number[] = [];
  let start = os.clock();
  const budget = () => {
    if (os.clock() - start < 0.003) return;
    task.wait();
    assert(active());
    start = os.clock();
  };
  let at = 16;
  for (let k = 0; k < count; k++) {
    const id = mesh.AddVertex(vector(data, at).sub(center));
    points.push(id);
    const normal = new Vector3(
      buffer.readi8(data, at + 12),
      buffer.readi8(data, at + 13),
      buffer.readi8(data, at + 14),
    );
    normals.push(mesh.AddNormal(normal.Unit));
    const a = ids[buffer.readu8(data, at + 15)],
      b = ids[buffer.readu8(data, at + 16)];
    const w = buffer.readu16(data, at + 17) / 65535;
    mesh.SetVertexBones(id, w > 0 ? [a, b] : [a]);
    mesh.SetVertexBoneWeights(id, w > 0 ? [1 - w, w] : [1]);
    at += 19;
    if (k % 128 === 0) budget();
  }
  const tint = textured ? undefined : palette(mesh);
  const corners = new Map<number, number>();
  function corner(i: number) {
    const key = buffer.readu32(data, i);
    const prev = corners.get(key);
    if (prev !== undefined) return prev;
    const u = buffer.readu16(data, i) / 65535;
    const v = buffer.readu16(data, i + 2) / 65535;
    const id = tint ? tint(u, v) : mesh.AddUV(new Vector2(u, v));
    corners.set(key, id);
    return id;
  }
  for (let k = 0; k < triangles; k++) {
    const a = buffer.readu16(data, at),
      b = buffer.readu16(data, at + 6),
      c = buffer.readu16(data, at + 12);
    const id = mesh.AddTriangle(points[a], points[b], points[c]);
    mesh.SetFaceNormals(id, [normals[a], normals[b], normals[c]]);
    const surface = [corner(at + 2), corner(at + 8), corner(at + 14)];
    if (tint) mesh.SetFaceColors(id, surface);
    else mesh.SetFaceUVs(id, surface);
    at += 18;
    if (k % 96 === 0) budget();
  }
  return center;
}

type Figure = ReturnType<typeof silhouette>;

function skinned(body: Model, part: MeshPart, center: Vector3): Figure {
  const bones: Bone[] = [];
  const inverses: CFrame[] = [];
  for (const joint of rig) {
    const bone = new Instance('Bone');
    bone.Name = joint.name;
    const base = joint.parent < 0 ? center : rig[joint.parent].rest;
    bone.CFrame = new CFrame(joint.rest.sub(base));
    bone.Parent = joint.parent < 0 ? part : bones[joint.parent];
    inverses.push(bone.CFrame.Inverse());
    bones.push(bone);
  }
  return {
    body,
    apply(path: CFrame, frames: CFrame[]) {
      // Conservar el cálculo de los dedos cerca del origen. La traslación
      // de varios miles de studs solo se aplica una vez al MeshPart.
      const placement = new CFrame(center);
      part.CFrame = path.mul(placement);
      for (let i = 0; i < bones.size(); i++) {
        const j = rig[i].parent;
        const parent = j < 0 ? placement : frames[j];
        bones[i].Transform = inverses[i].mul(parent.ToObjectSpace(frames[i]));
      }
    },
  };
}

export class Vigilia {
  private figure?: Figure;
  private loading?: Model;
  private mesh?: EditableMesh;
  private images: EditableImage[] = [];
  private last?: number;

  private prepare() {
    const body = model(undefined, 'Vigilia');
    this.loading = body;
    const active = () => this.loading === body;
    task.defer(() => {
      const images: EditableImage[] = [];
      let mesh: EditableMesh | undefined;
      const [ok, actor] = pcall(() => {
        assert(active());
        mesh = AssetService.CreateEditableMesh();
        assert(mesh);
        const [textured, texture] = pcall(() => readImage(side, atlas, images));
        if (!textured) {
          for (const image of images) image.Destroy();
          images.clear();
        }
        assert(active());
        const center = build(mesh, active, textured);
        const part = AssetService.CreateMeshPartAsync(Content.fromObject(mesh), {
          CollisionFidelity: Enum.CollisionFidelity.Box,
          RenderFidelity: Enum.RenderFidelity.Precise,
        });
        if (!active()) {
          part.Destroy();
          error('cancelled');
        }
        part.Parent = body;
        part.Name = 'Vigilia_Walk';
        part.Anchored = true;
        part.CanCollide = false;
        part.CanQuery = false;
        part.CanTouch = false;
        part.Color = new Color3(1, 1, 1);
        if (textured) part.TextureContent = texture;
        return skinned(body, part, center);
      });
      if (ok && active()) {
        this.mesh = mesh;
        this.images = images;
        this.figure = actor;
      } else {
        body.Destroy();
        mesh?.Destroy();
        for (const image of images) image.Destroy();
        if (active()) this.figure = silhouette(rig);
      }
      if (active()) this.loading = undefined;
    });
  }

  update(parent: Model, x: number, time?: number) {
    if (x >= 120 && !this.figure && !this.loading) this.prepare();
    if (time === undefined || time < 0) {
      if (this.figure?.body.Parent) this.figure.body.Parent = undefined;
      this.last = undefined;
      return;
    }
    // Si la descarga local sigue pendiente al cortar al mirador, conservar
    // la misma silueta hasta los créditos. No sustituirla a mitad de un paso.
    if (!this.figure) {
      this.loading = undefined;
      this.figure = silhouette(rig);
    }
    const t = math.min(ROAD.overlook, time);
    if (this.last === t) return;
    this.last = t;
    this.figure.apply(pathOfVigilia(t), march(t));
    if (this.figure.body.Parent !== parent) this.figure.body.Parent = parent;
  }

  clear() {
    this.loading = undefined;
    this.figure?.body.Destroy();
    this.figure = undefined;
    this.mesh?.Destroy();
    this.mesh = undefined;
    for (const image of this.images) image.Destroy();
    this.images = [];
    this.last = undefined;
  }
}
