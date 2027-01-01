"""Convierte Cinco_minutos_mas_V2.blend en datos de montaje para Roblox.
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-road.py
No guarda la escena ni requiere subir mallas. El tamaño del stud está en la guía del mapa.
"""
import collections
import io
import json
import math
from pathlib import Path
import re
import subprocess
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "mapas/capitulo-1/01-cinco-minutos-mas/Cinco_minutos_mas_V2.blend"
TARGET = ROOT / "src/game/shared/road"
STUD = 0.28
GROUPS = {
    "01   /": "Room", "02   /": "Wake", "Sedán": "Car", "03   /": "Road",
    "Parada": "Stop", "Banca": "Bench", "04   /": "Rest", "Caseta": "Office",
    "Cabina": "Phone", "Tres mesas": "Tables", "05   /": "Crash", "06   /": "Bridge",
    "Auto atravesado": "Wreck", "07   /": "Chase", "08b": "Ladder", "08c": "Landings",
    "La casa rosa": "House", "08d": "Yard", "Autobús": "Bus",
}
# Los volúmenes, telas, elementos animados y franjas curvas tienen un montaje propio.
OMIT = re.compile(r"^(Bionda|Fleco|Bordado|Dibujo|Aleta|Desempañador|"
                  r"Sección|Barquito|El barco|La vela|Doblez|Pluma|Banda$|Acceso lateral|Grieta|Frenada|"
                  r"Paso de mantenimiento|Espejo convexo|Carcasa|Borde$|Remache|La figura|Sombra sin dueño|"
                  r"La nube|Contraluz|Pradera|Prado|Margarita|Polen|Último peldaño|Trama|Malla|Hilera de tejas|"
                  r"Clavo|Cabeza de bronce|Remate del tornillo|Tornillo • arandela|Cenefa$|"
                  r"Indicador|Ribete|Vivo|Dobladillo|Menguante|Luna creciente|Boj • sombra)")
SOLID = re.compile(r"^(Suelo|Pared |Muro del este|Antepecho|Vidrio.003|Clóset|Escritorio|Buró|Cabecera|"
                   r"Edredón|Colchón|Televisor|Mueble|Andén|Lateral|Trasera|Estacionamiento|Pasillo exterior|"
                   r"Local •|Mostrador|Expendedora|Mesa$|Banco$|Soporte$|Teléfono|Paso de mantenimiento|"
                   r"Mirador|Isleta|Garita|Casa •|Porche|Escalón|Pilar$|Balaustre|Travesaño de protección|"
                   r"Asiento$|Respaldo$|Peldaño de servicio)")
ROUND = re.compile(r"^(Pomo|Almohada|Boj|Cerámica|Remate|Gravilla|Bloque desprendido|Mica|Reposacabezas|Tulipa)")
MATERIALS = [
    ("Neon", "LED|Neón|Luz de noche|Luz de ventana|Reflejante|Tablero • ámbar"),
    ("Fabric", "Edredón|Tapete|Colcha|Algodón|Visillo|Tapicería|Fibra"),
    ("Wood", "Cedro|Nogal|Fresno|Parquet|Madera|Tablillas"),
    ("Rock", "Piedra|Gravilla"), ("Metal", "Acero|Latón|Hierro|Níquel|Forja|Bronce"),
    ("Concrete", "Concreto|Hormigón"), ("Asphalt", "Asfalto"),
]


def number(x):
    return ("%0.3f" % x).rstrip("0").rstrip(".") if abs(x) >= 0.0005 else "0"


def emit(rows, name, values):
    rows[name].append(" ".join(number(v) if isinstance(v, (int, float)) else v for v in values))


def strip(rows, name, obj, step, start=0, end=0):
    """Las aristas de la calzada vienen en parejas, de izquierda a derecha."""
    vertices = obj.data.vertices
    count = len(vertices) // 2
    for i in range(0, count, step):
        if i == count-1:
            break
        section(rows, name, obj, i, count, start, end)
    section(rows, name, obj, count-1, count, start, end)


def section(rows, name, obj, i, count, start, end):
    left, right = (obj.matrix_world @ obj.data.vertices[j].co / STUD for j in (2*i, 2*i+1))
    center = (left+right)/2
    emit(rows, name, [start+(end-start)*i/(count-1), center.x, center.y])


def color(material):
    # El color de visor está en RGB lineal.
    def srgb(x):
        return min(255, round(255 * (12.92*x if x < 0.0031308 else 1.055*x**(1/2.4)-0.055)))
    return "".join("%02x" % srgb(x) for x in material.diffuse_color[:3])


def props(rows, group, obj):
    key = re.sub(r"\.\d+$", "", obj.name)
    if OMIT.match(key) or obj.type != "MESH" or not obj.active_material:
        return
    if group == "Yard" and not key.startswith("Boj"):
        return
    if group == "Bridge" and key == "Luna":
        return
    if group == "Room" and key in ("Celosía", "Rayas", "Tabla") and int(obj.name.split(".")[-1] if "." in obj.name else 0)%2:
        return
    # Nervaduras y tornillería en la malla del coche. El coche más lejano tiene menos piezas.
    if key in ("Ventilación","Tuerca","Estría") and group!="Car":
        return
    if group == "Car" and key in ("Sol", "Rayo"):
        group = "Sun"
    if group == "Road" and key == "Señal" and obj.location.y/STUD > 700:
        group = "Exit"
    if group == "Bus" and key not in ("Autobús • casco", "Destino", "Ventana", "Franja", "Techo", "Luna", "Neumático", "Cristal"):
        return
    mat = obj.active_material
    finish = next((kind for kind, pattern in MATERIALS if re.search(pattern, mat.name)), "-")
    size = obj.dimensions / STUD
    if (max(size) < 0.058 and key != "División") or max(size) > 1800:
        return
    center = obj.matrix_world @ (sum((Vector(v) for v in obj.bound_box), Vector())/8) / STUD
    # La plataforma se estrecha antes de la pluma. El último tramo se monta en Highway.
    if key == "Estacionamiento":
        center.y -= 14
        size.y -= 28
    # Los bloques de la pared exterior deben dejar libre el paso de servicio incluso al
    # sustituir las mallas irregulares por elipsoides de su caja envolvente.
    if key == "Bloque desprendido" and center.x < -72:
        center.x -= 6
    angles = [math.degrees(v) for v in obj.matrix_world.to_euler("XYZ")]
    shape = "box"
    if ROUND.match(key):
        shape = "ball"
    elif key == "Hastial":
        shape = "gable"
    elif len(obj.data.vertices) > 8 and abs(size.x-size.y)<0.025:
        shape = "disc"
    if key in ("Parabrisas", "Medallón"):
        angles[0] = (-1 if key == "Parabrisas" else 1)*math.degrees(math.atan2(size.z,size.y))
        size.y, size.z = math.hypot(size.y,size.z), 0.045
    if key == "Ventanillas":
        size.x = 0.08
    alpha = 0.56 if "Parabrisas" in mat.name or key in ("Trasera","Lateral") or obj.name in ("Vidrio.001", "Vidrio.002", "Vidrio.003") else 0
    solid = group not in ("Car","Wreck","Bus") and bool(SOLID.match(obj.name) or SOLID.match(key))
    emit(rows, group, [obj.name.replace(" ", "_"), shape, finish, color(mat), alpha, int(solid), *center, *size, *angles])


def output(path, data):
    if "--check" not in sys.argv:
        path.write_text(data, encoding="utf8")
        return
    # Estos módulos de objetos y rótulos se formatean en el repositorio.
    # No normalizar a mano los espacios que forman parte de cada cartel.
    if path.name in {"Framing.ts", "Lettering.ts", "Paper.ts"}:
        biome = ROOT / "node_modules/@biomejs/biome/bin/biome"
        data = subprocess.run(
            ["node", str(biome), "format", "--stdin-file-path", str(path.relative_to(ROOT))],
            cwd=ROOT, input=data, stdout=subprocess.PIPE, encoding="utf8", check=True,
        ).stdout
    assert path.read_text(encoding="utf8") == data, path


def quilt(obj):
    """Muestreo que conserva el borde caído y cada cambio de hilo del edredón."""
    mesh = obj.data
    width = mesh.polygons[0].vertices[3]
    assert width == 121 and len(mesh.vertices) == 112*width
    stripes = [mesh.polygons[j*(width-1)].material_index for j in range(111)]
    cuts = {j for j in range(1,111) if stripes[j]!=stripes[j-1]}
    rows = []
    for y in sorted(cuts | {0, 12, 22, 47, 78, 111}):
        row = [color(mesh.materials[stripes[min(y,110)]])]
        for x in (0, 10, 21, 39, 58, 74, 94, 110, 120):
            p = obj.matrix_world @ mesh.vertices[y*width+x].co / STUD
            row.extend(number(a) for a in (p.x,p.z,-p.y))
        rows.append(" ".join(row))
    output(TARGET/"QuiltData.ts", "// Generado por tools/export-road.py.\nexport const quiltData = `"+"\n".join(rows)+"`;\n")


def inscriptions(scene):
    """Copiar el cuerpo y el plano local de los rótulos, incluso si el soporte gira."""
    groups = collections.defaultdict(list)
    for frame in (1, 9, 21, 24, 34):
        scene.frame_set(frame)
        bpy.context.view_layer.update()
        for col in bpy.data.collections:
            group = next((val for pref, val in GROUPS.items() if col.name.startswith(pref)), None)
            if not group or frame != {"Room": 1, "Bench": 9, "House": 21, "Bus": 24}.get(group, 34):
                continue
            for obj in col.objects:
                if obj.type != "FONT" or obj.name not in scene.objects:
                    continue
                # Los números de mesa se mueven con la placa. Se imprimen sobre ella.
                if group == "Tables":
                    continue
                center = obj.matrix_world @ (sum((Vector(v) for v in obj.bound_box), Vector()) / 8) / STUD
                width, height, _ = obj.dimensions / STUD
                assert width > .04 and height > .04, obj.name
                orient = obj.matrix_world.to_quaternion()
                right = orient @ Vector((1, 0, 0))
                up = orient @ Vector((0, 1, 0))
                key = "Exit" if group == "Road" and center.y > 700 else group
                groups[key].append((obj.data.body, color(obj.active_material), center, right, up, width, height))

    def vec(v):
        return f"new Vector3({v.x:.5f}, {v.z:.5f}, {-v.y:.5f})"

    lines = ["// Generado por tools/export-road.py a partir de los textos de Blender.",
             "interface Sign { text:string; color:Color3; center:Vector3; right:Vector3; up:Vector3; width:number; height:number }",
             "export const inscriptions: Partial<Record<string, Sign[]>> = {"]
    for group, entries in sorted(groups.items()):
        lines.append(f"  {group}: [")
        for caption, rgb, center, right, up, width, height in entries:
            lines.append(f"    {{text: {json.dumps(caption, ensure_ascii=False)}, color: Color3.fromHex('{rgb}'), "
                         f"center: {vec(center)}, right: {vec(right)}, up: {vec(up)}, "
                         f"width:{number(width)}, height:{number(height)}}},")
        lines.append("  ],")
    output(TARGET.parent / "story" / "Lettering.ts", "\n".join(lines)+"\n};\n")



def cameras(scene):
    """La óptica de la toma 34 usa el alto del sensor, las demás usan el ancho."""
    shots = {2: "clock", 5: "wake", 6: "ignition", 34: "wall"}
    lines = ["// Generado por tools/export-road.py. Encuadres de la escena 01.",
             "export const framing = {"]
    for frame, name in shots.items():
        scene.frame_set(frame)
        bpy.context.view_layer.update()
        camera = scene.camera
        assert camera.name.startswith(f"{frame:02}") and camera.data.type == 'PERSP'
        pose = camera.matrix_world
        position = pose.translation / STUD
        # La cámara de Roblox no tiene shift. Apuntar al centro óptico desplazado.
        angle = camera.data.angle
        ray = Vector((camera.data.shift_x, camera.data.shift_y, 0)) * (2*math.tan(angle/2))
        axis = 'horizontal'
        if camera.data.sensor_fit == 'VERTICAL':
            # El sensor de Roblox es simétrico. Resolver inclinación y
            # apertura para que la base y la cornisa conserven su altura
            # en pantalla, aun sin el desplazamiento de lente de Blender.
            assert frame == 34 and abs(camera.data.shift_x) < 1e-6
            wall = scene.objects['Muro vivo • 300 × 450'].matrix_world.translation / STUD
            radius = camera.data.sensor_height / (2 * camera.data.lens)
            top = math.atan2(wall.z + 450 - position.z, wall.y - position.y)
            foot = math.atan2(wall.z - position.z, wall.y - position.y)
            a = math.tan(top)/radius - 2*camera.data.shift_y
            b = 2*camera.data.shift_y - math.tan(foot)/radius
            slope = math.tan(top - foot)
            extent = 2*slope / (a+b + math.sqrt((a+b)**2 + 4*a*b*slope**2))
            angle = 2*math.atan(extent)
            ray.y = math.tan(top - math.atan(a*extent))
            axis = 'vertical'
        direction = (pose.to_quaternion() @ (ray + Vector((0,0,-1)))).normalized()
        def roblox(v):
            return f"new Vector3({v.x:.6f}, {v.z:.6f}, {-v.y:.6f})"
        lines.append(f"  {name}: {{ origin: {roblox(position)}, look: {roblox(direction)}, {axis}: {math.degrees(angle):.6f} }},")
    output(TARGET / "Framing.ts", "\n".join(lines) + "\n};\n")


def boat(scene):
    """Perfiles de la hoja y la vela sin el espesor duplicado del modificador."""
    scene.frame_set(11)
    bpy.context.view_layer.update()
    lines = ["// Generado por tools/export-road.py. Barco de la mesa 3.", "export const paper = ["]
    for name in ("El barco • popa", "La vela"):
        obj = scene.objects[name]
        mesh = obj.data
        mesh.calc_loop_triangles()
        lines.append("  {points: [")
        for vertex in mesh.vertices:
            p = obj.matrix_world @ vertex.co / STUD
            lines.append(f"    new Vector3({p.x:.4f}, {p.z:.4f}, {-p.y:.4f}),")
        lines.append("  ], faces: [")
        for tri in mesh.loop_triangles:
            lines.append(f"    [{', '.join(map(str, tri.vertices))}],")
        lines.append("  ]},")
    output(TARGET / "Paper.ts", "\n".join(lines) + "\n];\n")




def main():
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE), load_ui=False, use_scripts=False)
    scene = next(s for s in bpy.data.scenes if s.name.startswith("01"))
    bpy.context.window.scene = scene
    inscriptions(scene)
    cameras(scene)
    boat(scene)
    rows = collections.defaultdict(list)
    # Los objetos fuera de cámara pueden estar escalados a cero en otras tomas.
    for frame in [1, 24, 34]:
        scene.frame_set(frame)
        bpy.context.view_layer.update()
        if frame == 1:
            quilt(scene.objects["Edredón plisado"])
        for col in bpy.data.collections:
            group = next((val for pref,val in GROUPS.items() if col.name.startswith(pref)), None)
            if not group or frame != (1 if group == "Room" else 24 if group == "Bus" else 34):
                continue
            for obj in col.objects:
                if obj.name in scene.objects:
                    props(rows,group,obj)
    for obj in scene.objects:
        if obj.name.startswith("Calzada  /"):
            lo, hi = map(int,re.findall(r"-?\d+",obj.name))
            strip(rows,"Axis",obj,5,lo,hi)
        elif obj.name.startswith("Paso de mantenimiento"):
            strip(rows,"Service",obj,5)
        elif obj.name in ("Frenada","Frenada.004"):
            strip(rows,"BrakeL" if obj.name=="Frenada" else "BrakeR",obj,8)
        elif obj.name.startswith("CP  "):
            emit(rows,"Checkpoints",[obj.name[4:],*(obj.location/STUD)])
    for name in ("Axis","Checkpoints"):
        rows[name] = sorted(set(rows[name]),key=lambda x:float(x.split()[0]) if name=="Axis" else x)
    assert len(rows["Checkpoints"]) == 11 and len(rows["Axis"]) > 240
    for name in rows:
        assert len("\n".join(rows[name])) < 150000
    # La escalera tiene más de seiscientas piezas. Mantener cada ModuleScript bajo 200 kB.
    output(TARGET/"LadderData.ts", "// Generado por tools/export-road.py.\nexport const ladderData = `"+"\n".join(rows.pop("Ladder"))+"`;\n")
    with io.StringIO() as out:
        out.write("// Generado por tools/export-road.py a partir de Cinco_minutos_mas_V2.blend.\n")
        out.write("// Posiciones y tamaños XYZ en studs, rotaciones XYZ en grados.\nimport { ladderData } from './LadderData';\nexport const Survey = {\n  Ladder: ladderData,\n")
        for name in sorted(rows):
            out.write("  "+name+": `"+"\n".join(rows[name])+"`,\n")
            print(name, len(rows[name]))
        out.write("};\n")
        output(TARGET / "Survey.ts", out.getvalue())


main()
