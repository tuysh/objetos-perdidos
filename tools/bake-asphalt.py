"""Muestras cenitales del firme original, sin marcas de pintura ni sombras móviles."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'mapas/capitulo-1/01-cinco-minutos-mas/Cinco_minutos_mas_V2.blend'
OUTPUT = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
OUTPUT.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.open_mainfile(filepath=str(SOURCE), load_ui=False, use_scripts=False)
source = next(s for s in bpy.data.scenes if s.name.startswith('01'))
bpy.context.window.scene = source
source.frame_set(34)
bpy.context.view_layer.update()
scene = bpy.data.scenes.new('Árido')
scene.render.engine = 'CYCLES'
scene.cycles.samples = 6
scene.cycles.use_denoising = False
scene.view_settings.view_transform = 'Standard'
scene.render.resolution_percentage = 100
scene.render.resolution_x = scene.render.resolution_y = 512
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.film_transparent = True
camera = bpy.data.objects.new('Cenital', bpy.data.cameras.new('Cenital'))
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 20 * .28
scene.collection.objects.link(camera)
scene.camera = camera
bpy.context.window.scene = scene
scene.frame_set(34)

for start, name in [('-33', 'Bitumen'), ('2400', 'Gravel')]:
    road = next(obj for obj in source.objects if obj.name.startswith('Calzada  /  ' + start + ' '))
    obj = bpy.data.objects.new(name, road.data)
    obj.matrix_world = road.matrix_world
    scene.collection.objects.link(obj)
    # Las dos calzadas comparten datos de malla con variantes del asfalto.
    # Respetar la asignación de material a nivel de instancia del fotograma.
    obj.material_slots[0].link = 'OBJECT'
    obj.material_slots[0].material = road.active_material.copy()
    nodes = obj.active_material.node_tree
    color = nodes.nodes['Principled BSDF'].inputs['Base Color'].links[0].from_socket
    emit = nodes.nodes.new('ShaderNodeEmission')
    nodes.links.new(color, emit.inputs[0])
    nodes.links.new(emit.outputs[0], nodes.nodes['Material Output'].inputs['Surface'])
    # La muestra queda dentro de los 28 studs de la calzada y sigue sus curvas.
    vertices = obj.data.vertices
    mid = 2*(len(vertices)//4)
    center = (vertices[mid].co + vertices[mid+1].co) / 2
    camera.location = obj.matrix_world @ center + Vector((0,0,5))
    scene.render.filepath = str(OUTPUT / (name + '.png'))
    bpy.ops.render.render(write_still=True)
    scene.collection.objects.unlink(obj)
