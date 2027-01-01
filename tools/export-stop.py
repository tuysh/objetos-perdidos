"""Desde la raíz, blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-stop.py"""
from pathlib import Path
from math import degrees, radians
import sys
from mathutils import Euler, Matrix
import bpy

root = Path.cwd()
source = root / 'mapas/capitulo-1/01-cinco-minutos-mas/La_parada.blend'
bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
scene = bpy.context.scene
assert (scene.frame_start, scene.frame_end, scene.render.fps) == (0, 336, 24)
assert all(Path(bpy.path.abspath(p)).exists() for p in bpy.utils.blend_paths(packed=False))
joints = bpy.data.objects
hip = joints['Root']
camera = joints['Pasajero']
to_roblox = Matrix.Rotation(radians(-90), 3, 'X')
previous = Euler((0, 0, 0), 'ZXY')
samples = []
for frame in range(scene.frame_end + 1):
    scene.frame_set(frame)
    # X, avance, altura en studs. Rotaciones locales en grados.
    row = list(hip.location / .28)
    pitch, bank, yaw = hip.rotation_euler
    angles = [pitch, yaw, -bank, joints['Waist'].rotation_euler.x,
              joints['Neck'].rotation_euler.x, joints['Neck'].rotation_euler.z]
    for side in ('Left', 'Right'):
        for name in ('Hip', 'Knee', 'Ankle', 'Shoulder', 'Elbow', 'Wrist'):
            euler = joints[side + name].rotation_euler
            angles.append(euler.x)
            if name == 'Shoulder':
                angles.append(-euler.y)
    row.extend(map(degrees, angles))
    sedan = joints['Sedán']
    row.extend([sedan.location.x / .28, sedan.location.y / .28, degrees(sedan.rotation_euler.z) - 3.896])
    # Los ojos miran hacia -Z en ambos motores. Transformar los ejes del mundo
    # y mantener la continuidad de los ángulos entre muestras al cruzar 180°.
    view = camera.matrix_world
    previous = (to_roblox @ view.to_3x3()).to_euler('ZXY', previous)
    pitch, yaw, bank = map(degrees, previous)
    row.extend(view.translation / .28)
    row.extend([pitch, bank, yaw])
    # Torsión de la cintura y apertura independiente de las dos caderas.
    row.extend(map(degrees, (joints['Waist'].rotation_euler.z,
                            -joints['LeftHip'].rotation_euler.y, -joints['RightHip'].rotation_euler.y)))
    samples.append(' '.join(f'{x:.3f}'.rstrip('0').rstrip('.') if abs(x) >= .0005 else '0' for x in row))

target = root / 'src/game/shared/road/StopMotion.ts'
track = ('// La_parada.blend · generado por tools/export-stop.py\nexport const stopMotion = `'
         + '\n'.join(samples) + '`;\n')
if '--check' in sys.argv:
    assert target.read_text(encoding='utf8') == track, target
else:
    target.write_text(track, encoding='utf8')
print(f'{len(samples)} fotogramas de {len(row)} canales')
