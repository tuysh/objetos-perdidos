"""Tres vistas del accidente para el espejo convexo. Ejecutar con Blender 4.3 y -- <carpeta>."""
from pathlib import Path
import math
import sys

import bpy
from mathutils import Vector

target = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
target.mkdir(exist_ok=True, parents=True)
source = Path('mapas/capitulo-1/01-cinco-minutos-mas/Cinco_minutos_mas_V2.blend')
bpy.ops.wm.open_mainfile(filepath=str(source.resolve()), load_ui=False, use_scripts=False)
scene = next(s for s in bpy.data.scenes if s.name.startswith('01'))
bpy.context.window.scene = scene
scene.frame_set(23)
bpy.context.view_layer.update()
scene.timeline_markers.clear()
# El jugador ve en la tercera posición el mismo color amarillo que sigue en el suelo.
path = scene.objects['Paso de mantenimiento • 9']
strip = bpy.data.curves.new('Paso', 'CURVE')
strip.dimensions = '3D'
strip.bevel_depth = .08
line = strip.splines.new('POLY')
verts = [path.matrix_world @ v.co for v in path.data.vertices]
line.points.add(len(verts)//2 - 1)
for i,pt in enumerate(line.points):
    pt.co = (*(verts[i*2].lerp(verts[i*2+1],.5) + Vector((0,0,.038))), 1)
stripe = bpy.data.objects.new('Guía',strip)
scene.collection.objects.link(stripe)
paint = bpy.data.materials.new('Ocre')
paint.diffuse_color = (1,.64,.005,1)
strip.materials.append(paint)
# Reducir el coste fuera del encuadre conservando los volúmenes de nube de la escena.
for o in scene.objects:
    if o.type=='MESH' and len(o.data.vertices)>60000 and not any(c.name.endswith('05') for c in o.users_collection):
        o.hide_render=True
    if o.name in ('Carcasa','Borde','Espejo convexo','Poste de espejo','Índice amarillo'):
        o.hide_render=True
    if o.name.startswith('Bloque desprendido') and o.location.x/.28 < -72:
        o.location.x -= .28*6
c = bpy.data.objects.new('Reflejo',bpy.data.cameras.new('Óptica'))
scene.collection.objects.link(c)
scene.camera = c
c.data.clip_end=20000
scene.render.resolution_x = scene.render.resolution_y = 320
scene.render.resolution_percentage=100
scene.render.pixel_aspect_x=scene.render.pixel_aspect_y=1
scene.render.film_transparent=False
scene.render.use_persistent_data=True
scene.render.use_compositing=False
scene.cycles.samples=28
scene.cycles.use_denoising=False
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
scene.render.image_settings.color_depth='8'
views = [
    ((-16,1158,8),(-9,1122,6),75),
    ((-20,1156,8),(-38,1192,6),79),
    ((-42,1176,11),(-61,1191,1),86),
]
for i, (eye, aim, fov) in enumerate(views):
    c.location = Vector(eye)*.28
    c.rotation_euler = (Vector(aim)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    c.data.angle = math.radians(fov)
    scene.render.filepath=str(target/('Mirror'+str(i)+'.png'))
    bpy.ops.render.render(write_still=True)
