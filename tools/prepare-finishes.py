"""Copia de piezas estáticas para «lunarc model map». Nunca guarda sobre el mapa.
Uso: blender -b --factory-startup --disable-autoexec --python-exit-code 1
     -P tools/prepare-finishes.py -- DIRECTORIO_TEMPORAL
"""
import json
import re
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "mapas/capitulo-1/01-cinco-minutos-mas/Cinco_minutos_mas_V2.blend"
OUTPUT = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
# Un molde por forma repetida. Los centros, giros y colisiones de cada copia
# se conservan en Survey y LadderData. Solo se sustituyen piezas rectangulares.
SAMPLES = [
    (1, "01   /", "Room", "Wallpaper", "Pared norte"),
    (1, "01   /", "Room", "Rug", "Alfombra"),
    (1, "01   /", "Room", "Headboard", "Cabecera"),
    (5, "Sedán", "Wake/Car", "Hood", "Cofre"),
    (5, "Sedán", "Wake/Car", "Seat", "Respaldo"),
    (9, "Parada", "Road/Stop", "Platform", "Andén"),
    (9, "Banca", "Bench", "Cedar", "Asiento"),
    (10, "Tres mesas", "Rest/Tables", "Table", "Mesa"),
    (10, "Caseta", "Rest/Office", "Counter", "Mostrador"),
    (13, "05   /", "Crash/Crash", "Step", "Peldaño de servicio"),
    (15, "06   /", "Bridge/Bridge", "Lookout", "Mirador"),
    (15, "06   /", "Bridge/Bridge", "Booth", "Garita"),
    (17, "Auto atravesado", "Chase/Wreck", "Seat", "Respaldo"),
    (34, "08b", "Wall/Ladder", "Rung", "Peldaño"),
    (34, "08b", "Wall/Ladder", "Rail", "Larguero"),
    (34, "La casa rosa", "Wall/House", "Door", "Puerta"),
    (34, "La casa rosa", "Wall/House", "Porch", "Porche"),
]


def substrate(mat):
    # El archivo fotográfico mezcla niebla emisiva en función de la cámara.
    # Aquí la calcula Lighting cada cuadro, sin dejarla impresa en el albedo.
    tree = mat.node_tree
    shader = tree.nodes['Principled BSDF']
    tree.links.new(shader.outputs[0], tree.nodes['Material Output'].inputs['Surface'])
    for name in ('Coat Weight', 'Sheen Weight', 'Emission Strength', 'Emission Color'):
        socket = shader.inputs[name]
        for link in list(socket.links):
            tree.links.remove(link)
        if name != 'Emission Color':
            socket.default_value = 0
    # El veteado de fresno necesita una semilla constante al duplicar el molde.
    for node in list(tree.nodes):
        if node.type == 'OBJECT_INFO':
            for link in list(node.outputs['Random'].links):
                value = tree.nodes.new('ShaderNodeValue')
                value.outputs[0].default_value = .5
                tree.links.new(value.outputs[0], link.to_socket)


def bake_source(obj, key, collection):
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(graph), depsgraph=graph)
    mat = obj.active_material.copy()
    mesh.materials.clear()
    mesh.materials.append(mat)
    substrate(mat)
    static = bpy.data.objects.new(key, mesh)
    collection.objects.link(static)
    static.matrix_world = obj.matrix_world
    # Lunarc integra el giro en POSITION y NORMAL. Al empaquetar se devuelve la
    # geometría al espacio local de la pieza, también en los peldaños girados.
    axes = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))
    rotation = axes @ obj.matrix_world.to_quaternion().to_matrix() @ axes.transposed()
    return [list(row) for row in rotation]


def prepare():
    OUTPUT.mkdir(exist_ok=True, parents=True)
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE), load_ui=False, use_scripts=False)
    source = next(s for s in bpy.data.scenes if s.name.startswith("01"))
    bpy.context.window.scene = source
    scene = bpy.data.scenes.new("Acabados")
    scene.unit_settings.system = 'METRIC'
    zones, templates, batches = {}, {}, []
    for frame, prefix, path, key, name in SAMPLES:
        if source.frame_current != frame:
            source.frame_set(frame)
            bpy.context.view_layer.update()
        collection = next(c for c in bpy.data.collections if c.name.startswith(prefix))
        items = [o for o in collection.objects if re.sub(r"\.\d+$", "", o.name) == name]
        if key == 'Wallpaper':
            items.append(source.objects['Pared sur'])
        first = items[0]
        assert all((o.dimensions-first.dimensions).length < .002 and
                   o.active_material == first.active_material for o in items), key
        if key not in templates:
            zone = path.split('/')[0]
            if zone not in zones:
                zones[zone] = bpy.data.collections.new(zone)
                scene.collection.children.link(zones[zone])
            templates[key] = bake_source(first, key, zones[zone])
        corners = [o.matrix_world @ Vector(v) / .28 for o in items for v in o.bound_box]
        points = [(v.x, v.z, -v.y) for v in corners]
        batches.append(dict(key=key, path=path, hide=[o.name.replace(' ', '_') for o in items],
                            lo=[round(min(a), 3) for a in zip(*points)],
                            hi=[round(max(a), 3) for a in zip(*points)]))
    # Aislar el mapa temporal también al abrirlo desde la interfaz de Blender.
    library = OUTPUT / 'Biblioteca.blend'
    bpy.data.libraries.write(str(library), {scene}, compress=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(library)) as (_, target):
        target.scenes = ['Acabados']
    empty = bpy.context.scene
    bpy.context.window.scene = target.scenes[0]
    bpy.data.scenes.remove(empty)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT / 'Acabados.blend'), compress=True)
    (OUTPUT / 'sources.json').write_text(json.dumps(dict(batches=batches, rotation=templates),
                                                    ensure_ascii=False), encoding='utf8')
    print(len(templates), 'moldes de Blender para', sum(len(b['hide']) for b in batches), 'piezas de Roblox')


if __name__ == '__main__':
    prepare()
