"""Blender 4.3. Exporta El otro lado sin modificar el original. Añadir -- --check para comparar."""
from pathlib import Path
from math import sin, cos, tau
import sys
import subprocess
from base64 import b64encode

import bpy
from mathutils import Vector, Euler

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "tools"))
from mesh_data import encode

source = root / "mapas/capitulo-1/02-el-otro-lado/El_otro_lado.blend"
target = root / "src/game/client/road/baked"
bpy.ops.wm.open_mainfile(filepath=str(source), use_scripts=False, load_ui=False)
scene = next(s for s in bpy.data.scenes if s.name.startswith("01"))
bpy.context.window.scene = scene
scene.frame_set(3)
header = "// Generado por tools/export-hills.py desde El_otro_lado.blend.\n"


def save(path, data):
    if "--check" in sys.argv:
        assert path.read_text() == header + data, path
    else:
        path.write_text(header + data)


def find(prefix):
    return next(o for o in scene.objects if o.name.startswith(prefix))


def grid():
    # Más filas cerca del carril, de la torre y del último cambio de pendiente.
    xs = [-600,-400,-346,-285,-245,-213,-188,-171,-158,-145,-128,-110,-92,-69,-52,-27,-9,
          -2.62,0,2.62,10,21,36,54,74,94,116,140,160,180,202,224,244,260,276,290,300,
          308,316,321.38,321.99]
    ys = [0,4,10,21,33,47.5,62,74,80,84.1,92,100,109,117,124,133,143,151.11,161,172,
          185,200,215,230,241,248,254,262,280,305,345,420,600]
    field = find("Pradera   ·")
    def height(x, y):
        ok, p, _, _ = field.ray_cast((x,max(y,.001),200),(0,0,-1))
        assert ok, (x,y)
        return p.z
    def row(nums):
        return ' '.join(str(round(n, 4) or 0) for n in nums)
    def table(label, rows):
        return "export const " + label + " = `" + "\n".join(map(row, rows)) + "`;\n"
    zs = [[height(x, y) for x in xs] for y in ys]
    data = table("relief", [xs, ys] + zs)
    grass(xs, ys, zs)
    feet = find("Huellas en el césped").data.vertices
    assert len(feet) == 521 * 239
    # Los primeros puntos pertenecen al tacón y los últimos a la puntera.
    marks = []
    for i in range(0, len(feet), 239):
        def center(a, b):
            return sum((p.co for p in feet[i+a:i+b]), Vector()) / (b-a)
        heel, toe = center(0, 36), center(78, 114)
        assert .11 < (toe-heel).length < .4
        marks.append([*heel.xy, *toe.xy])
    data += table("soles", marks)
    homes = [o for o in scene.objects if o.name.startswith("Casa blanca   ·")]
    assert len(homes) == 15
    data += table("neighborhood", [[*o.location.xy, o.rotation_euler.z] for o in homes])
    data += table("palms", contacts)
    save(root / "src/game/shared/road/Pasture.ts", data)


# La ciudad se ve desde un solo borde. Proyectar a escala alrededor del ojo
# conserva los ángulos y mantiene hasta la última calle dentro de la distancia de dibujo.
eye = find("Mirador").location + Vector((0, 0, 1.62))
scale = .5
items = []
imports = []
layers = []


def flush():
    data, count, _ = encode(items)
    assert count < 20000
    layers.append("  ["+", ".join(write_mesh(data, f"City{len(layers)}"))+"],\n")
    items.clear()


def write_mesh(data, prefix):
    raw = subprocess.run(["zstd", "-q", "-12", "--stream-size="+str(len(data)), "-c"],
                         input=data, stdout=subprocess.PIPE, check=True).stdout
    text = b64encode(raw).decode()
    pages = []
    for i in range(0, len(text), 155000):
        name = f"{prefix}Page{len(pages)}"
        save(target / (name+".ts"), "export const "+name+" =\n  '"+text[i:i+155000]+"';\n")
        imports.append("import { "+name+" } from './"+name+"';\n")
        pages.append(name)
    return pages


def grass(xs, ys, zs):
    # La diagonal coincide con Hills.elevation. Suavizar la luz sin
    # redondear las superficies físicas debajo de las huellas.
    def vertex(i, j):
        x, y, h = xs[i], ys[j], zs[j][i]
        l, r = max(0,i-1), min(len(xs)-1,i+1)
        a, b = max(0,j-1), min(len(ys)-1,j+1)
        dx = (zs[j][r]-zs[j][l])/(xs[r]-xs[l])
        dy = (zs[b][i]-zs[a][i])/(ys[b]-ys[a])
        n = Vector((-dx,1,dy)).normalized()
        light = .93+.07*sin(x*.09+y*.13)+.035*cos(x*.2-y*.27)
        tint = (107,143,45) if abs(x)<=2.62 else (98,139,61)
        return (x/.28,h/.28,-y/.28,*(round(c*127) for c in n),*(round(c*light) for c in tint))
    patches = []
    for i0, i1 in [(0,8),(8,25),(25,len(xs)-1)]:
        for j0,j1 in [(0,18),(18,29),(29,len(ys)-1)]:
            patch = []
            for j in range(j0,j1):
                for i in range(i0,i1):
                    a,b = vertex(i,j),vertex(i+1,j)
                    c,d = vertex(i,j+1),vertex(i+1,j+1)
                    patch.extend([((a,b,c),None),((b,d,c),None)])
            data, _, _ = encode(patch)
            pages = write_mesh(data,f"Hill{len(patches)}")
            assert len(pages) == 1
            patches.append(pages[0])
    body="export const hills = [\n"+''.join(f"  [{name}],\n" for name in patches)+"];\n"
    save(target / "Hills.ts", ''.join(imports)+"\n"+body)
    imports.clear()


def face(a, b, c, color):
    n = (b-a).cross(c-a).normalized()
    normal = (round(n.x*127), round(n.z*127), round(-n.y*127))
    def vertex(p):
        v = (p-eye)*scale
        return (v.x, v.z, -v.y, *normal)
    items.append(((vertex(a), vertex(b), vertex(c)), color))


def panel(a, b, c, d, color):
    face(a, b, c, color)
    face(a, c, d, color)


def streets():
    road = find("Barrios concéntricos").data
    assert len(road.vertices) == 505*1009
    # Perfil real del embudo, la acera y las caídas entre calles.
    def ring(i):
        v = road.vertices[i*1009].co
        radius = v.x - 1438 if i else 1530
        z = v.z - .4
        return [Vector((1438+radius*cos(tau*j/96),151+radius*sin(tau*j/96),z)) for j in range(96)]
    prev = ring(0)
    for i in range(2, 505, 2):
        row = ring(i)
        tint = (.39, .53, .44, .61)[(i//2) % 4]
        rgb = shade((80, 147, 155), row[0].z, tint)
        for j in range(96):
            panel(prev[j-1], prev[j], row[j], row[j-1], rgb)
        prev = row
        if len(items) >= 17500:
            flush()
    for j in range(96):
        face(prev[j-1], prev[j], Vector((1438,151,-1372)), (6,22,44))
    flush()


def shade(rgb, z, gain=1.0):
    k = max(.08, 1+(z+553)/760)*gain
    return tuple(round(c*k+b*(1-k)) for c,b in zip(rgb,(3,33,59)))


# Límites XZ respecto al pozo de los vértices a menos de seis metros del
# suelo en Vigilia.blend. Muestreo cada 3 fotogramas desde t=0 hasta t=18.
contacts = [
    [-473,-459,-42,19], [-336,-321,-70,33], [-502,-482,-139,-37], [-311,-289,-132,-74],
    [-493,-476,-204,-144], [-302,-283,-222,-119], [-458,-440,-323,-217], [-343,-323,-256,-194],
]


def passage(p):
    # Dejar solo el espacio que requieren las palmas y el vuelo de los aleros.
    x, z = (p.x-1438)*scale, (151-p.y)*scale
    return any(a-5 < x < b+5 and c-5 < z < d+5 for a,b,c,d in contacts)


def windows(a, b, up, normal):
    # Planos ligeramente adelantados. La cámara baja cruza por delante
    # de estas fachadas durante el apoyo de la primera mano derecha.
    edge = b-a
    def pane(x, y, width, height, color):
        u = a + x*edge + y*up + normal.normalized()*.058
        v = u + width*edge
        panel(u,v,v+height*up,u+height*up,color)
    pane(.424,.002,.15,.56,(83,56,46))
    for x in (.12,.684):
        pane(x,.3,.196,.32,(40,61,75))
        pane(x+.089,.3,.019,.32,(232,222,201))


def houses():
    colors = [(178,103,82), (104,133,143), (171,144,131), (101,110,125)]
    total = 0
    plaza = 0
    for o in scene.objects:
        if not o.name.startswith("Viviendas   ·"):
            continue
        attrs = o.data.attributes
        for i, v in enumerate(o.data.vertices):
            p = v.co
            if passage(p):
                plaza += 1
                continue
            rot = attrs['giro'].data[i].vector.to_tuple()
            basis = Euler(rot).to_matrix()
            w,d,h = attrs['tamano'].data[i].vector
            x,y,z = [basis @ Vector(q) for q in [(5.4*w,0,0),(0,4.7*d,0),(0,0,7.6*h)]]
            a,b,c,d = p-x-y, p+x-y, p+x+y, p-x+y
            top = p + z*1.48
            roof = colors[attrs['familia'].data[i].value % len(colors)]
            # Conservar también los lados que la cámara ve desde la calle.
            street = eye + Vector((36,83,-591))
            near = (p-street).length < 301
            for u,v in [(a,b),(b,c),(c,d),(d,a)]:
                n = (v-u).cross(z)
                visible = near and n.dot(street-u) > 0
                if n.dot(eye-u) > 0 or visible:
                    panel(u,v,v+z,u+z,shade((245,236,215),p.z))
                if visible:
                    windows(u,v,z,n)
                face(u+z,v+z,top,shade(roof,p.z,.87 if n.y < 0 else 1))
            total += 1
            if len(items) > 17800:
                flush()
    assert total + plaza == 12770
    print(total, "viviendas, reserva para la marcha:", plaza)
    if items:
        flush()


grid()
streets()
houses()
save(target / "City.ts", ''.join(imports)+"\nexport const city = [\n"+''.join(layers)+"];\n")
print("El otro lado · 521 pasos, 15 casas,", len(layers), "mallas")
