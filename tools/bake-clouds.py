"""Proyecta los volúmenes del primer tramo y exporta su distribución sin modificar la escena.
Blender 4.3 en segundo plano, con -- <directorio temporal>.
"""
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'mapas/capitulo-1/01-cinco-minutos-mas/Cinco_minutos_mas_V2.blend'
OUTPUT = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
OUTPUT.mkdir(exist_ok=True, parents=True)
STUD = .28

# Cada silueta conserva los campos density y claridad y el material de su familia.
# Dejamos sitio entre siluetas para el filtrado de la imagen en Roblox.
TILES = {
    'B1': (0, 0, 512, 288),
    'B2': (512, 0, 512, 288),
    'B3': (0, 288, 512, 288),
    'B4': (512, 288, 512, 288),
    'A2': (0, 576, 320, 352),
    'A4': (320, 576, 320, 352),
    'B5': (640, 576, 384, 176),
    'B6': (640, 752, 384, 176),
    'W1': (0, 928, 256, 96),
    'W2': (256, 928, 256, 96),
    'W3': (512, 928, 256, 96),
    'W4': (768, 928, 256, 96),
}

bpy.ops.wm.open_mainfile(filepath=str(SOURCE), load_ui=False, use_scripts=False)
source = next(s for s in bpy.data.scenes if s.name.startswith('01'))
bpy.context.window.scene = source
source.frame_set(5)
for volume in bpy.data.volumes:
    assert volume.grids.load()
bpy.context.view_layer.update()


def studio():
    scene = bpy.data.scenes.new('Vapor')
    scene.world = source.world
    for key in ('view_transform', 'look', 'exposure', 'gamma'):
        setattr(scene.view_settings, key, getattr(source.view_settings, key))
    for obj in source.objects:
        if obj.type == 'LIGHT' and obj.data.type == 'SUN' and not obj.hide_render:
            scene.collection.objects.link(obj)
    camera = bpy.data.objects.new('Vapor', bpy.data.cameras.new('Vapor'))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.type = 'ORTHO'
    camera.data.clip_end = 30000
    camera.rotation_euler = (math.pi / 2, 0, 0)
    scene.render.engine = 'CYCLES'
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.cycles.use_denoising = False
    scene.cycles.samples = 24
    scene.cycles.volume_bounces = 0
    scene.cycles.volume_step_rate = 1.5
    bpy.context.window.scene = scene
    return scene


def render(scene, name, width, height):
    volume = next(v for v in bpy.data.volumes if Path(v.filepath).stem == name)
    obj = bpy.data.objects.new(name, volume)
    scene.collection.objects.link(obj)
    look = {'A': 'Torres a contraluz', 'B': 'Sol de mañana', 'W': 'Paso de nube'}[name[0]]
    obj.material_slots[0].link = 'OBJECT'
    obj.material_slots[0].material = bpy.data.materials['Nubes   /   ' + look]
    bpy.context.view_layer.update()
    # Los VDB de las torres tienen su extinción calibrada en kilómetros.
    span = {'A': 1600, 'B': 46, 'W': 14}[name[0]]
    rise = span * height / width
    size = Vector((span, span * .55, rise))
    obj.dimensions = size
    bpy.context.view_layer.update()
    center = sum((obj.matrix_world @ Vector(v) for v in obj.bound_box), Vector()) / 8
    obj.location -= center
    camera = scene.camera
    camera.location = (0, -2 * span, 0)
    camera.data.ortho_scale = max(span, rise) * 1.06
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.filepath = str(OUTPUT / (name + '.png'))
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(obj, do_unlink=True)


def placement():
    # Las capas 09a–d viven en el panorama. La 08f pertenece al miraje del muro.
    groups = {'09e': 'sea', '09f': 'bank', '09g': 'ribbon', '09h': 'drift', '09j': 'shadow'}
    rows = []
    for obj in source.objects:
        if obj.type != 'VOLUME' or obj.hide_render:
            continue
        layer = groups.get(obj.users_collection[0].name[:3])
        if not layer:
            continue
        if obj.name.startswith('Estrato'):
            layer = 'deep'
        if obj.name.startswith('Rompiente • desgaje'):
            layer = 'foam'
        center = sum((obj.matrix_world @ Vector(v) for v in obj.bound_box), Vector()) / (8 * STUD)
        size = obj.dimensions / STUD
        name = Path(obj.data.filepath).stem
        assert name in TILES
        rows.append([layer, name, *(round(v, 2) for v in (*center, *size))])
    return sorted(rows, key=lambda row: row[3])


layout = placement()
scene = studio()
for name, (x, y, w, h) in TILES.items():
    render(scene, name, w, h)
(OUTPUT / 'clouds.json').write_text(json.dumps({'tiles': TILES, 'layout': layout}))
