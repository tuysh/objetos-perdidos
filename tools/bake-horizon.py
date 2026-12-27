"""Proyección de la casa rosa y bancos de vapor de la vista 34.

Blender 4.3, con -- <directorio temporal>. Las láminas transparentes se
colocan a distinta profundidad. La escalera y el prado no forman parte de ellas.
"""
import math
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
eye = source.camera.matrix_world.translation / .28
portal = source.objects['Espejismo   /   34'].active_material.node_tree.nodes
scale = portal['Vector Math.001'].inputs[1].default_value[0]
origin = Vector(portal['Vector Math.002'].inputs[1].default_value) / .28
depth = portal['Vector Math.003'].inputs[1].default_value[1] / .28


def frame(name, objects, location, distance, span, shift, side, samples, sky=False, height=None):
    scene = bpy.data.scenes.new(name)
    scene.world = source.world
    scene.render.engine = 'CYCLES'
    for prop in ('view_transform', 'look', 'exposure', 'gamma'):
        setattr(scene.view_settings, prop, getattr(source.view_settings, prop))
    for obj in source.objects:
        if obj.hide_render:
            continue
        if objects(obj) or (obj.type == 'LIGHT' and obj.data.type == 'SUN'):
            copy = bpy.data.objects.new(obj.name, obj.data)
            # Las instancias de un VDB pueden tener densidades y colores
            # diferentes. Conservar la asignación local de cada una.
            for i, slot in enumerate(obj.material_slots):
                if slot.link == 'OBJECT':
                    copy.material_slots[i].link = 'OBJECT'
                    copy.material_slots[i].material = slot.material
            copy.matrix_world = obj.matrix_world
            scene.collection.objects.link(copy)
    camera = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    scene.collection.objects.link(camera)
    scene.camera = camera
    bpy.context.window.scene = scene
    scene.frame_set(34)
    camera.location = location * .28
    camera.rotation_euler = (math.pi/2, 0, 0)
    camera.data.lens = camera.data.sensor_width * distance / span
    camera.data.shift_y = shift / span
    camera.data.clip_end = 30000
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = side
    scene.render.resolution_y = height or side
    scene.render.use_compositing = False
    if sky:
        scene.render.resolution_y = side//4
    scene.render.film_transparent = not sky
    scene.cycles.use_denoising = False
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 3
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.render.filepath = str(OUTPUT / (name + '.png'))
    bpy.ops.render.render(write_still=True)


def house(obj):
    return any(group.name.startswith('La casa rosa') for group in obj.users_collection) or obj.name.startswith('Boj • porche')


# El portal del original multiplica las coordenadas XZ por 0,585. La casa
# física permanece en su sitio. La proyección se esconde al entrar en la nube.
frame('Porch', house, origin - Vector((0, depth, 0)), depth, 96*scale, 20*scale, 384, 24)
def vapor(obj):
    if obj.name.startswith(('Nube a mitad de la subida', 'Mar a los pies')):
        return True
    return (obj.type == 'VOLUME' and 2090 < obj.matrix_world.translation.y/.28 < 2690
            and any(c.name.startswith(('09c', '09d', '09e', '09f')) for c in obj.users_collection))


def dawn(obj):
    return obj.type == 'VOLUME' and (obj.name.startswith('Bruma en los confines del prado')
                                     or any(c.name.startswith(('09a', '09b')) for c in obj.users_collection))


frame('Veil', vapor, eye, 2484 - eye.y, 768, 70 - eye.z, 768, 24)
# Las orillas de la toma panorámica quedan fuera del fotograma 2:3.
# Conservar el centro a un píxel por stud y tomar aquí solo el fondo lateral.
frame('Edges', vapor, eye, 2484 - eye.y, 2048, 70 - eye.z, 1024, 10, height=384)
# El cielo visto a través del mismo portal ocupa cuatro veces más ancho que alto.
frame('Dawn', dawn, origin - Vector((0, depth, 0)), depth, 1440*scale, 179*scale, 1024, 16, sky=True)
