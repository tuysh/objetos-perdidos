"""Cielo de Cinco minutos más. Usar con Blender 4.3 desde la raíz del proyecto.
Las seis caras comparten fotograma, exposición, centro óptico y ángulo de 90 grados.
Los archivos intermedios se escriben solamente en el directorio indicado tras --.
"""
import bpy, math, sys
from pathlib import Path
from mathutils import Matrix, Vector
target=Path(sys.argv[sys.argv.index('--')+1]).resolve()
target.mkdir(exist_ok=True, parents=True)
p=next(Path('mapas/capitulo-1/01-cinco-minutos-mas').glob('*.blend'))
bpy.ops.wm.open_mainfile(filepath=str(p.resolve()),load_ui=False,use_scripts=False)
s=next(v for v in bpy.data.scenes if v.name.startswith("01"))
bpy.context.window.scene=s
s.frame_set(5)
bpy.context.view_layer.update()
for m in list(s.timeline_markers): s.timeline_markers.remove(m)
# La visibilidad de los VDB está animada. Excluirlos de la copia en memoria
# evita que Cycles los vuelva a activar al evaluar el fotograma.
bpy.data.batch_remove(ids=[o for o in s.objects if o.type == 'VOLUME'
                           and not any(g.name.startswith(('09a', '09b', '09c', '09d'))
                                       for g in o.users_collection)])
bpy.context.view_layer.update()
for o in s.objects:
 if o.type not in ('CAMERA','VOLUME','LIGHT'):o.hide_render=True
 if o.type=='LIGHT' and o.data.type!='SUN':o.hide_render=True
c=s.camera
loc=c.matrix_world.translation.copy()
c=bpy.data.objects.new('Sky',bpy.data.cameras.new('Cube'))
s.collection.objects.link(c)
s.camera=c
c.data.type='PERSP'
c.data.angle=math.pi/2
c.data.clip_end=30000
c.data.dof.use_dof=False
s.render.resolution_x=s.render.resolution_y=640
s.render.resolution_percentage=100
s.render.pixel_aspect_x=s.render.pixel_aspect_y=1
s.render.film_transparent=False
s.render.use_persistent_data=True
s.render.use_compositing=False
s.cycles.samples=6
s.cycles.use_denoising=False
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
s.render.image_settings.color_depth='8'
for name,d,u in [('Front',(0,1,0),(0,0,1)),('Right',(1,0,0),(0,0,1)),('Back',(0,-1,0),(0,0,1)),('Left',(-1,0,0),(0,0,1)),('Up',(0,0,1),(0,-1,0)),('Down',(0,0,-1),(0,1,0))]:
 d,u=Vector(d),Vector(u)
 c.matrix_world=Matrix.Translation(loc)@Matrix([d.cross(u),u,-d]).transposed().to_4x4()
 s.render.filepath=str(target/(name+'.png'))
 bpy.ops.render.render(write_still=True)
