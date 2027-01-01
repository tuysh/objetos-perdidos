"""Blender 4.3, -- --fbx ruta/Vigilia_Walk.fbx para importar una vez.
Sin argumentos abre la fuente empaquetada. -- --check compara la exportación.
"""
import bpy
from base64 import b64encode
from mathutils import Matrix, Vector
from pathlib import Path
from struct import pack
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
src = root / "mapas/capitulo-1/02-el-otro-lado/Vigilia.blend"
out = root / "src/game/client/road/baked"
args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []

if "--fbx" in args:
    path = Path(args[args.index("--fbx")+1]).resolve()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(path), anim_offset=0)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 0, 359
    scene.frame_set(0)
    scene.unit_settings.system = "METRIC"
    scene.name = "Vigilia · Marcha sobre las palmas"
    tex = bpy.data.images["Vigilia_Color"]
    if not tex.packed_file:
        tex.filepath = str(path.with_name("Vigilia_Color.png"))
        tex.pack()
    tex.filepath = "//Vigilia_Color.png"
    for i in range(0, 360, 90):
        scene.timeline_markers.new(f"Paso {1 + i // 90}", frame=i)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(src), compress=True)
bpy.ops.wm.open_mainfile(filepath=str(src), use_scripts=False, load_ui=False)
s = bpy.context.scene
obj = bpy.data.objects["Vigilia"]
mesh = obj.data
rig = bpy.data.objects["VigiliaRig"]
bones = list(rig.data.bones)
assert len(bones) == 42 and len(mesh.polygons) == 19584
assert s.render.fps == 30 and rig.animation_data.action.frame_range[:] == (0, 360)

# Ejes de Roblox en metros. El eje de reposo de cada Bone es la identidad.
# La rotación animada ya incorpora la inversa de la matriz de enlace del FBX.
basis = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))
indices = {b.name: i for i, b in enumerate(bones)}
names, rest, parents = [], [], []
for i, b in enumerate(bones):
    names.append(b.name)
    parents.append(indices[b.parent.name] if b.parent else -1)
    assert parents[-1] < i
    rest.append([round(x, 5) for x in basis @ b.head_local])

def save(name, text):
    path = out / (name + ".ts")
    if "--check" in args:
        assert path.read_text() == text, name
    else:
        path.write_text(text)

page_refs = []
def pages(name, rows):
    result = []
    for i, text in enumerate(rows):
        label = f"{name}Page{i}"
        save(label, "export const " + label + " =\n  '" + text + "';\n")
        # La marcha nativa también se necesita cuando las mallas están desactivadas.
        if name == "VigiliaWalk":
            page_refs.append(f"import {{ {label} }} from './{label}';\n")
        else:
            page_refs.append(f"const {label} = {{ source: script, name: '{label}' }};\n")
        result.append(label)
    return "[" + ", ".join(result) + "]"

def packed(name, data):
    raw = subprocess.run(["zstd", "-q", "-12", "--stream-size="+str(len(data)), "-c"],
                         input=data, stdout=subprocess.PIPE, check=True).stdout
    text = b64encode(raw).decode()
    return pages(name, [text[i:i+154000] for i in range(0, len(text), 154000)])

# Datos de la marcha disponibles incluso sin permiso para mallas. Diez poses por
# segundo, interpoladas en el cliente. Las manos solo avanzan en su fase de vuelo.
frames = []
contacts = {}
for frame in range(0, 361, 3):
    s.frame_set(frame)
    row = []
    for b in bones:
        pose = rig.pose.bones[b.name]
        pos = basis @ pose.head
        rot = basis @ (pose.matrix @ b.matrix_local.inverted()).to_3x3() @ basis.transposed()
        q = rot.to_quaternion().normalized()
        row.extend([round(n*1000) for n in pos] + [round(n*100000) for n in (q.x, q.y, q.z, q.w)])
        if b.name.startswith("Hand"):
            contacts.setdefault(b.name, []).append((pos.x-frame/12, pos.y, pos.z))
    frames.append(" ".join(map(str, row)))
assert frames[0] == frames[-1]
motion = pages("VigiliaWalk", [";".join(frames[i:i+60]) for i in (0, 60)])
for name, points in contacts.items():
    low = min(p[1] for p in points)
    for a, b in zip(points, points[1:]):
        if max(a[1],b[1]) < low + .01:
            assert abs(a[0]-b[0]) < .01, (name, a, b)
    print(name, [i/10 for i in range(120) if points[i][1] < low+.1 <= points[i-1][1]])

s.frame_set(0)
xyz = [basis @ v.co for v in mesh.vertices]
center = [(min(c)+max(c))/2 for c in zip(*xyz)]
data = bytearray(pack("<HH3f", len(xyz), len(mesh.polygons), *center))
for v, p in zip(mesh.vertices, xyz):
    refs = sorted([(g.weight, indices[obj.vertex_groups[g.group].name]) for g in v.groups if g.weight > 0], reverse=True)
    assert 1 <= len(refs) <= 2
    blend = round(65535*refs[1][0]) if len(refs) == 2 else 0
    data += pack("<3f3bBBH", *p, *(round(c*127) for c in basis @ v.normal),
                 refs[0][1], refs[-1][1], blend)

uvs = mesh.uv_layers.active.data
for f in mesh.polygons:
    assert len(f.vertices) == 3
    for i in f.loop_indices:
        u, v = uvs[i].uv
        assert 0 <= u <= 1 and 0 <= v <= 1
        data += pack("<HHH", mesh.loops[i].vertex_index, round(65535*u), round(65535*(1-v)))
body = packed("VigiliaBody", data)
tex = bpy.data.images["Vigilia_Color"]
assert tex.packed_file and tex.size[:] == (512, 512)
tex.colorspace_settings.name = 'Non-Color'
rgba = bytes(round(c*255) for c in tex.pixels[:])
atlas = packed("VigiliaColor", b''.join(rgba[i:i+2048] for i in range(len(rgba)-2048,-1,-2048)))

save("Vigilia", "// Generado por tools/export-vigilia.py a partir de Vigilia.blend.\n" +
     "".join(page_refs) + "\nexport const skeleton = `" +
     "\n".join(f"{n} {p} {x} {y} {z}" for n,p,(x,y,z) in zip(names,parents,rest)) + "`;\n" +
     f"export const steps = {motion};\nexport const skin = {body};\nexport const atlas = {atlas};\n")
print(len(xyz), "vértices ·", len(mesh.polygons), "triángulos ·", len(bones), "huesos")
