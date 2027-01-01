"""Blender 4.3, desde la raíz: blender -b --disable-autoexec -P tools/export-driver.py
Muestrea la interpretación editable. Los párpados los controla el jugador en Roblox.
"""
from pathlib import Path
from math import degrees
import sys
import bpy

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / "mapas/capitulo-1/01-cinco-minutos-mas/El_ultimo_intento.blend"
target = ROOT / "src/game/client/road/baked/Driver.ts"
bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
scene = bpy.context.scene
assert scene.render.fps == 24 and scene.frame_end == 552 and not bpy.data.libraries
# Blender conserva referencias débiles al origen de los objetos anexados.
assert set(bpy.utils.blend_paths(packed=False)) <= {"//Cinco_minutos_mas_V2.blend"}
objects = bpy.data.objects
tracks = [scene.camera, objects["Izquierda"], objects["Derecha"], objects["Llaves"]]
hinge = objects["Bisagra"]
assert scene.timeline_markers["Arranque"].frame == 367
rows = []
for frame in range(1, 553, 2):
    scene.frame_set(frame)
    row = [degrees(hinge.rotation_euler.z)]
    for obj in tracks:
        row.extend(v / .28 for v in obj.location)
        row.extend(degrees(v) for v in obj.rotation_euler)
        if obj in tracks[1:3]:
            finger = next(o for o in obj.children if o.name.startswith("Falange"))
            row.append(-degrees(finger.rotation_euler.x) if obj.scale.x else -1)
    rows.append(" ".join(str(round(v, 4)) for v in row))
track = ("// Generado por tools/export-driver.py a 12 Hz. Bisagra, mirada, manos y llaves.\n"
         "export const motion = `" + "\n".join(rows) + "`;\n")
if "--check" in sys.argv:
    assert target.read_text(encoding="utf8") == track, target
else:
    target.write_text(track, encoding="utf8")
print(f"{len(rows)} muestras de la puerta, la mirada, las manos y las llaves")
