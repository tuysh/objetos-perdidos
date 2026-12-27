"""Prado vertical de la toma 34. Ejecutar en Blender 4.3 con -- <directorio temporal>.

La pasada grande se muestrea sobre los vértices, conserva la proyección solar y
no contiene ni escalera ni nubes delante de la pared. La segunda captura el
detalle de las briznas, sin volver a aplicar la sombra de las nubes en cada baldosa.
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
wall = source.objects['Muro vivo • 300 × 450']
shadow = source.objects['Sombra rasante • proyección solar']
origin = wall.matrix_world.translation.copy()

# La escena temporal comparte mallas, shaders y atributos del fotograma. No hereda
# la animación de visibilidad, los cortes de cámara ni el portal óptico de la casa.
scene = bpy.data.scenes.new('Prado vertical')
scene.world = source.world
scene.render.engine = 'CYCLES'
for prop in ('view_transform', 'look', 'exposure', 'gamma'):
    setattr(scene.view_settings, prop, getattr(source.view_settings, prop))
for obj in source.objects:
    if obj.hide_render:
        continue
    if (obj in (wall, shadow) or obj.name.startswith(('Briznas •', 'Canto • coronación'))
            or (obj.type == 'LIGHT' and obj.data.type == 'SUN')):
        copy = bpy.data.objects.new(obj.name, obj.data)
        copy.matrix_world = obj.matrix_world
        copy.visible_shadow = obj.visible_shadow
        copy.visible_camera = obj.visible_camera
        scene.collection.objects.link(copy)
        if obj == shadow:
            projector = copy

camera = bpy.data.objects.new('Prado', bpy.data.cameras.new('Frontal'))
scene.collection.objects.link(camera)
scene.camera = camera
bpy.context.window.scene = scene
scene.frame_set(34)
camera.data.type = 'ORTHO'
camera.rotation_euler = (math.pi / 2, 0, 0)
scene.render.resolution_percentage = 100
scene.render.use_compositing = False
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 2
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '8'


def capture(name, x, z, span, width, height, samples):
    camera.data.ortho_scale = span * .28
    camera.location = origin + Vector((x, -5, z)) * .28
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.cycles.samples = samples
    scene.render.filepath = str(OUTPUT / (name + '.png'))
    bpy.ops.render.render(write_still=True)


# 1800 por 510 studs. Los dos bordes del cuadro quedan dentro del terreno.
capture('Bank', 0, 195, 1800, 1800, 510, 12)
projector.hide_render = True
# Una muestra fuera del surco central, a la altura de las matas de la escalera.
capture('Blades', 14, 123, 24, 1024, 1024, 24)
