"""blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-chase.py"""
from math import pi
from pathlib import Path
import sys

import bpy
from mathutils import Matrix

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'src/game/client/road/baked/ChaseMotion.ts'
STUD = .28


def sample(scene, frame):
    scene.frame_set(frame)
    cam = scene.camera
    inv = cam.matrix_world.inverted()
    row = [*(cam.location / STUD), cam.rotation_euler.x - pi / 2, -cam.rotation_euler.y]
    for side in ('L', 'R'):
        hand = scene.objects['Palma.' + side]
        elbow = scene.objects['Codo.' + side]
        # +Y apunta a los dedos. En la cámara de Roblox corresponde a -Z.
        target = inv @ hand.matrix_world @ Matrix.Rotation(pi / 2, 4, 'X')
        rot = target.to_3x3().normalized()
        row.extend([*(target.translation / STUD), *rot.col[0], *rot.col[1],
                    *((inv @ elbow.matrix_world.translation) / STUD), hand['peso']])
    return ' '.join(f'{v:.5f}'.rstrip('0').rstrip('.') if abs(v) >= .000005 else '0' for v in row)


bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'assets/animation/Persecucion.blend'), load_ui=False, use_scripts=False)
scene = bpy.context.scene
assert scene.render.fps == 30 and scene.frame_end == 195
rows = '\n'.join(sample(scene, i) for i in range(1, 106))
# El rumbo se exporta sin envolver en ±180°. La cabeza rebasa el eje al volver.
def glance(frame):
    scene.frame_set(frame)
    cam = scene.camera
    pitch, roll, yaw = cam.rotation_euler
    return ' '.join(f'{n:.6f}' for n in [*(cam.location / STUD), pitch - pi / 2, -roll, yaw])


turn = '\n'.join(glance(i) for i in range(111, 196))
# El perfil censurado y su sombra usan las mismas curvas de la toma.
profile = []
for obj in sorted(scene.objects, key=lambda o: o.name):
    if obj.type == 'CURVE' and obj.name.startswith(('Espalda', 'Pierna', 'Brazo', 'Dedos')):
        points = obj.data.splines[0].bezier_points
        profile.append(' '.join(f'{v:.3f}' for p in points for v in
                                (p.co.x / STUD, p.co.z / STUD, p.radius)))
assert len(profile) == 11
shape = '\n'.join(profile)
header = '// Generado por tools/export-chase.py desde Persecucion.blend.\n'
outputs = {
    ROOT / 'src/game/shared/appearances/road/Pursuer.ts': f'export const profile = `{shape}`;\n',
    TARGET: f'export const chaseMotion = `{rows}`;\nexport const glance = `{turn}`;\n',
}
for path, data in outputs.items():
    if '--check' in sys.argv:
        assert path.read_text(encoding='utf-8') == header + data, path
    else:
        path.write_text(header + data, encoding='utf-8')
print(f'{len(rows.splitlines())} poses, {len(turn.splitlines())} miradas y {len(profile)} curvas del perfil')
