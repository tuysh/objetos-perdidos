"""Blender 4.3 · exporta la toma editable del muro. Añadir -- --check para comparar."""
from pathlib import Path
from math import pi
import sys
import bpy

root = Path(__file__).resolve().parents[1]
source = root / "mapas/capitulo-1/01-cinco-minutos-mas/Ascenso.blend"
target = root / "src/game/client/road/baked/Ascent.ts"
bpy.ops.wm.open_mainfile(filepath=str(source), use_scripts=False, load_ui=False)
scene = bpy.context.scene
assert scene.frame_end == 382 and scene.render.fps == 36
assert sorted(m.frame for m in scene.timeline_markers) == [1, 26, 56, 153, 201, 202, 238, 276, 351]
objects = scene.objects
eye = objects["Mirada"]
body = objects["Torso"]
base = objects["Raíz"]
stud = .28


def limb(side):
    # Los segmentos del maniquí se animan en el espacio de la raíz.
    palm = objects["Palma" + side]
    arm = objects["Brazo" + side]
    elbow = objects["Antebrazo" + side].rotation_euler.x - arm.rotation_euler.x
    hip = objects["Muslo" + side].rotation_euler.x
    knee = objects["Pierna" + side].rotation_euler.x - hip
    # Evitar saltos al cruzar la discontinuidad de Euler.
    return [*(palm.location / stud), arm.rotation_euler.x, elbow % (2*pi), hip, -(-knee % (2*pi))]


rows = []
summit = []
for frame in range(1, 383):
    scene.frame_set(frame)
    if frame >= 202 and (frame-202) % 3 == 0:
        summit.append([round(base.location.y / stud, 4) or 0, round(base.location.z / stud - 237.6, 4) or 0])
    pitch, roll, yaw = eye.rotation_euler
    values = [*((eye.location - base.location) / stud), pitch-pi/2, -roll, yaw,
              body.location.z / stud, *body.rotation_euler, *limb("I"), *limb("D")]
    assert len(values) == 24
    rows.append(" ".join(str(round(n, 5) or 0) for n in values))
assert rows[0] == rows[24] == rows[25] == rows[200], "El ciclo y la salida no enlazan"
data = "// Generado por tools/export-ascent.py desde Ascenso.blend.\n"
data += "export const ascent = `" + "\n".join(rows) + "`;\n"
assert summit[0] == [0, 0] and summit[-1] == [6.063, 5.4]
path = root / "src/game/shared/road/Summit.ts"
track = "// Generado por tools/export-ascent.py. Avance y altura desde el último agarre.\n"
track += "export const summit = [\n" + "".join(f"  {row},\n" for row in summit) + "];\n"
if "--check" in sys.argv:
    assert path.read_text() == track
    assert target.read_text() == data, "Regenera el ascenso"
else:
    target.write_text(data)
    path.write_text(track)
print("Ascenso · 382 fotogramas, cámara, torso y extremidades")
