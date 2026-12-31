"""Geometría de primer plano del tramo 1. Ejecutar con Blender 4.3 y -- <carpeta temporal>.
Mantiene normales divididas, colores de las caras y la posición de la escena. Las mallas
son solo visuales. Las superficies interactivas y las colisiones permanecen en Roblox.
"""
import json
import re
import struct
import sys
from collections import defaultdict
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector, noise

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT/'mapas/capitulo-1/01-cinco-minutos-mas/Cinco_minutos_mas_V2.blend'
OUTPUT = Path(sys.argv[sys.argv.index('--')+1])
OUTPUT.mkdir(exist_ok=True, parents=True)
STUD = .28
# Límites por debajo de los 20 000 triángulos por EditableMesh.
LIMIT = 15500
groups = defaultdict(list)
replace = defaultdict(set)
base = lambda name: re.sub(r"\.\d+$", "", name)

# Cada entrada corresponde a un modelo de Roblox. Los controles, placas de texto,
# cristales transparentes y objetos con estado propio conservan sus piezas nativas.
def selection(col, key):
    if col.startswith(('Terreno y firme','Tablero •','Recuperable •')):
        sector=col[-2:]
        if sector=='04':return None
        path={'02':'Wake','03':'Road','05':'Crash','06':'Bridge','07':'Chase','08':'Wall'}.get(sector,'Bridge') if col.startswith('Terreno') else {'Recuperable • 140':'First','Recuperable • 310':'Second'}.get(col,'Bridge')
        if key.startswith('Calzada  /'):return path,'Asphalt'
        if key in ('Eje continuo','Banda lateral'):return path,'SmoothPlastic'
        if key=='Borde vivo':return path,'Grass'
        if key in ('Risco de basalto','Canto del risco   /   raíces','Piedra suelta'):return path,'Basalt'
        if key=='Acotamiento':return path,'Pebble'
    if col.startswith("01   /"):
        if key == "Pantalla plisada":
            return "Room", "Neon"
        if key in ("Cortina de lino", "Almohada hundida", "Edredón plisado", "Vivo", "Dobladillo"):
            return "Room", "Fabric"
        if key in ("Cerámica","Ribete","Taza","Asa","Camisa doblada","Cuello","Botón","Cadena",
                   "Luna creciente","Cable","Menguante","Bordado","Fleco","Antena","Pomo","Remate",
                   "Pie de lámpara","Rayo","Sol","Llavero","Llave","Diente","Anilla","Tirador"):
            return "Room", "SmoothPlastic"
    elif col.startswith(("Sedán","Auto atravesado")):
        # El GLB de Lunarc conserva la tapicería y la laca del sedán.
        # Las cajas originales siguen disponibles si falla la reserva de imágenes.
        if key == "Respaldo" or (key == "Cofre" and col.startswith("Sedán")):
            return None
        if key not in ("Radio","Placa","Sol","Rayo","Parabrisas","Medallón","Ventanillas","División","Luna","Azogue"):
            return ("Wake/Car" if col.startswith("Sedán") else "Chase/Wreck"), "SmoothPlastic"
    elif col.startswith("02   /") and key=="Bionda":
        return "Wake", "Metal"
    elif col.startswith("03   /") and key=="Grieta":
        return "Road/Road", "SmoothPlastic"
    elif col.startswith("Parada") and key in ("Junquillo","Marquesina","Montante","Pletina","Perfil"):
        return "Road/Stop","Metal"
    elif col.startswith("Banca") and key in ("Tubo doblado","Perno"):
        return "Bench","Metal"
    elif col.startswith("Caseta") and key in ("Toldo","Faldón","Pliegue","Botón","Bisagra","Campana","Timbre","Dibujo","Ranura"):
        return "Rest/Office","SmoothPlastic"
    elif col.startswith("Cabina") and key not in ("Vidrio","Fondo","Base","Teléfono"):
        return "Rest/Phone","SmoothPlastic"
    elif col.startswith("Tres mesas") and key in ("Alambre","Caballete","Viga","Travesaño","Soporte","Pie"):
        return "Rest/Tables","Wood"
    elif col.startswith("05   /"):
        if key in ("Bloque desprendido","Gravilla","Mica ámbar"):
            return "Crash/Crash","Rock"
        if key in ("Bionda","Perfil"):
            return "Crash","Metal"
    elif col.startswith("06   /") and key in ("Binoculares","Visor","Ocular","Pasamanos","Cabezal","Hito"):
        return "Bridge/Bridge","Metal"
    elif col.startswith(("Tablero •","Recuperable •")) and key in ("Cornisa","Perfil claro","Reflector","Remache"):
        return {"Recuperable • 140":"First","Recuperable • 310":"Second"}.get(col,"Bridge"),"Metal"
    elif col.startswith("08b") and key in ("Tornillo • arandela","Cabeza de bronce","Remate del tornillo","Asidero de cima"):
        return "Wall/Ladder","Metal"
    elif col.startswith("08c") and key in ("Remate del tornillo","Tornillo • arandela","Cabeza de bronce","Asidero"):
        return "Wall/Landings","Metal"
    elif col.startswith("La casa rosa"):
        if key in ("Hilera de tejas","Cenefa","Guardacanto","Lama","Siding","Contramarco","Alféizar","Postigo de madera",
                   "Trama","Malla","Pomo","Bocallave","Timbre","Pulsador","Panel","Pasamanos","Balaustre","Parteluz","Sombrerete"):
            return "Wall/House","SmoothPlastic"
    elif col.startswith("La pared") and key=="Camino • piedra caliza":
        return "Wall/Yard","Limestone"
    elif col.startswith("08d") and key in ("Margarita","Polen","Margaritas • tallos"):
        return "Wall/Yard","SmoothPlastic"
    return None


def srgb(v):
    return max(0,min(255,round(255*(12.92*v if v<.0031308 else 1.055*v**(1/2.4)-.055))))


def palette(mat):
    # Los tonos extremos de la rampa del tejido se mezclan con la luz del material Roblox.
    rgb = mat.diffuse_color[:3] if mat else (.4,.4,.4)
    if mat and mat.name.startswith("Piedra •"):
        return (91,86,92)
    return tuple(srgb(v) for v in rgb)


def clover(p):
    f = noise.noise(Vector(p[:3])*.7) * 29 + p[1]*30
    return round(108+f), round(137+f), round(37+f*.35)


def add_object(obj, group, key, graph):
    # El conductor anima estas piezas por separado. No deben quedar soldadas
    # a la carrocería cuando el cliente carga el detalle de primer plano.
    if group[0] == "Wake/Car" and (key in ("Llave", "Diente", "Anilla", "Llavero", "Cadena") or
            obj.name in ("Puerta.002", "Guarnecido.001", "Manija.001", "Seguro manual.001",
                         "Brazo", "Espejo", "Moldura", "Cintura", "Marco lateral")):
        return
    # Los pliegues ya están modelados. El modificador de grosor de la colcha
    # duplicaría las dos caras de la tela y ocultaría su borde de algodón.
    rounded = key in ("Cofre","Cajuela","Defensa","Toldo","Puerta","Asiento","Respaldo",
                      "Tablero","Chasís","Reposacabezas","Pomo","Cerámica","Camisa doblada",
                      "Lama","Tirador","Caballete","Taza","Marquesina","Pilar","Neumático")
    if obj.type=='CURVE' or (rounded and obj.modifiers):
        evaluated=obj.evaluated_get(graph)
        mesh=evaluated.to_mesh()
    else:
        evaluated=None
        mesh=obj.data
    if not mesh:
        return
    mat=obj.matrix_world.copy()
    if key=='Bloque desprendido' and mat.translation.x/STUD < -72:
        mat.translation.x-=6*STUD
    normal=mat.to_3x3().inverted_safe().transposed()
    vertices=[mat@v.co/STUD for v in mesh.vertices]
    if len(vertices)<3 or max(obj.dimensions)<.001:
        if evaluated:evaluated.to_mesh_clear()
        return
    colors=[palette(slot.material) for slot in obj.material_slots] or [palette(obj.active_material)]
    mesh.calc_loop_triangles()
    smooth=mesh.corner_normals
    # Las fisuras pertenecen a la colección de carretera aunque se dibujan en varios tramos.
    if key=='Grieta':
        y=vertices[0].y
        group=('Crash' if y<1300 else 'Bridge' if y<1730 else 'Chase' if y<2300 else 'Wall','Concrete')
    out=groups[group]
    first=len(out)
    reverse=mat.to_3x3().determinant()<0
    for tri in mesh.loop_triangles:
        if tri.area<1e-12:
            continue
        color=colors[min(tri.material_index,len(colors)-1)]
        corners=[]
        for v,l in zip(tri.vertices,tri.loops):
            p=vertices[v]
            n=(normal@smooth[l].vector).normalized()
            corners.append((p.x,p.z,-p.y,round(n.x*127),round(n.z*127),round(-n.y*127)))
        if reverse:corners.reverse()
        if group[1] in ('Asphalt','Grass') or key in ('Eje continuo','Banda lateral'):
            if sum(c[4] for c in corners)<0:
                corners=[(x,y,z,-a,-b,-c) for x,y,z,a,b,c in reversed(corners)]
            if group[1]=='Grass':
                y=sum(c[1] for c in corners)/3
                color=(int(78+42*y),int(109+42*y),int(38+8*y))
                if group[0] in ('Chase', 'Wall'):
                    # La coronación de la curva recibe el mismo sol que el prado.
                    corners=[(*p, *clover(p)) for p in corners]
                    color=None
            elif key.startswith("Calzada"):
                # Recuperar el tono más claro de la grava al salir de la nube.
                color=(76,74,81)
                if group[0] in ('Chase','Wall'):
                    # La zona iluminada ya alcanza la curva visible en la toma 34.
                    # Interpolar en los vértices evita bandas entre dos tramos.
                    def road_tone(v):
                        t = min(1, max(0, (-v[2]-2010)/180))
                        return round(76+51*t), round(74+48*t), round(81+44*t)
                    corners = [(*p, *road_tone(p)) for p in corners]
                    color = None
            elif key in ("Eje continuo","Banda lateral"):
                color=(230,194,108) if key=='Eje continuo' else (231,229,215)
        if key=='Risco de basalto':
            depth = max(0,-sum(c[1] for c in corners)/3)
            t = min(1,depth/91)
            color = (round(89+44*t),round(80+54*t),round(86+69*t))
        if key=='Canto del risco   /   raíces':
            color = (80,71,40)
        if key=='Acotamiento':
            color = (108,102,94)
        out.append((corners,color))
    if len(out)>first:
        replace[group].add(obj.name.replace(' ','_'))
    if evaluated:evaluated.to_mesh_clear()


def grass(scene):
    """Muestra de briznas y semillas de la orilla recta. Se instancia siguiendo la curvatura."""
    out=groups[('Grass','SmoothPlastic')]
    for key in ('Avena silvestre • orilla','Bromos • matas'):
        obj=scene.objects[key]
        m=obj.data
        m.calc_loop_triangles()
        # Cada planta es un componente separado. Conservar completa la silueta al recortar.
        index=list(range(len(m.vertices)))
        def root(i):
            while index[i]!=i:
                index[i]=index[index[i]]
                i=index[i]
            return i
        for edge in m.edges:
            a,b=edge.vertices
            index[root(b)]=root(a)
        positions=[obj.matrix_world@v.co/STUD for v in m.vertices]
        rng=[-.5,.3,.75,1.0]
        for tri in m.loop_triangles:
            k=root(tri.vertices[0])
            plant=positions[k]
            if not (-23.5<plant.x<-19 and 0<=plant.y<12):continue
            if k%3==0:continue
            t=min(1,max(0,sum(positions[v].z for v in tri.vertices)/3))
            f=rng[k%4]*13
            col=(int(66+81*t+f),int(90+77*t+f),int(26+28*t+f))
            out.append(([(positions[v].x+21.25,positions[v].z,-positions[v].y+6,0,127,0) for v in tri.vertices],col))
    assert 100<len(out)<LIMIT,len(out)



def bank(scene):
    """Muestreo del talud real. La textura de cerca y la sombra se resuelven por separado."""
    obj = scene.objects['Muro vivo • 300 × 450']
    source = obj.data
    width, height = 729, 672
    assert len(source.vertices) == width * height
    assert tuple(source.polygons[0].vertices) == (0, 1, width + 1, width)
    data = bpy.data.images.load(str((OUTPUT / 'Bank.png').resolve()))
    data.colorspace_settings.name = 'Non-Color'
    assert data.size[:] == (1800, 510), 'Ejecuta primero tools/bake-wall.py'
    pixels = np.empty(1800 * 510 * 4, dtype='f')
    data.pixels.foreach_get(pixels)
    rgb = pixels.reshape(510, 1800, 4)[:, :, :3] * 255
    # Sumas por área. Se lee de abajo hacia arriba como en el búfer de Blender.
    area = np.pad(rgb.astype('d').cumsum(0).cumsum(1), ((1, 0), (1, 0), (0, 0)))

    def tone(x, z, radius):
        i, j = round(x + 900), min(508, round(z + 60))
        # En el borde superior no mezclar el color del cielo.
        a, b = max(0, i-radius), min(1800, i+radius)
        c, d = max(0, j-radius), min(509, j+radius)
        value = (area[d, b] + area[c, a] - area[c, b] - area[d, a]) / ((b-a)*(d-c))
        return tuple(round(v) for v in value)

    # Las piezas nativas también reciben la huella del proyector de la nube.
    # Se reserva el canal verde, de mayor contraste, para modular el sombreado.
    shades = [[tone(x, z, 9)[1] for x in range(-440, 441, 20)] for z in range(440, -61, -20)]
    (OUTPUT / 'shade.json').write_text(json.dumps(shades))
    mid = width // 2
    half = [*range(0, 94, 8), *range(94, 186, 4), *range(186, 248, 5),
            *range(248, 302, 4), *range(302, mid, 3)]
    columns = half + [mid] + [width-1-j for j in reversed(half)]
    out = groups[('Wall/Bank', 'Grass')]

    def column(j):
        distance = abs(j-mid)
        step = 2 if distance <= 62 else 4 if distance <= 116 else 6 if distance <= 178 else 8 if distance <= 270 else 15
        for i in [0, 4, 9, 13, 18, 21, 22, 30, 40, 54, *range(64, 655, step), 655, 660, 664, 668, 671]:
            vert = source.vertices[width*i+j]
            p = obj.matrix_world @ vert.co / STUD
            x, _, z = vert.co / STUD
            n = vert.normal
            # La pasada ya incluye luz directa. Conservar las manchas de
            # trébol entre las sombras grandes sin iluminar dos veces las hojas.
            r, g, b = tone(x, max(-57, z), min(3, 1 + step//5))
            sun = min(1, max(0, (g - b) / 38))
            color = (round(r * (1 - .14*sun)), round(g * (1 - .13*sun)), b)
            yield i, (p.x, p.z, -p.y, round(n.x*127), round(n.z*127), round(-n.y*127), *color)

    # Las columnas contiguas comparten toda la arista, incluso entre resoluciones.
    left = list(column(columns[0]))
    for j in columns[1:]:
        right = list(column(j))
        a = b = 0
        while a < len(left)-1 or b < len(right)-1:
            p, q = left[a][1], right[b][1]
            if b == len(right)-1 or (a < len(left)-1 and left[a+1][0] < right[b+1][0]):
                a += 1
                r = left[a][1]
            else:
                b += 1
                r = right[b][1]
            out.append(((p, q, r), None))
        left = right
    assert len(out) > 40000
    print('Talud', len(out), 'triángulos. Verde de la pared', round(rgb.mean(axis=(0, 1))[1]))
    assert 75 < rgb.mean(axis=(0, 1))[1] < 140



def blades(scene):
    obj = scene.objects["Muro vivo • 300 × 450"]
    # Las dos primeras franjas completas son instancias de 15 studs. Se conserva
    # cada hoja seleccionada de raíz a punta y la inclinación propia de cada lado.
    patch = groups[('Wall/Blades', 'SmoothPlastic')]
    native = []
    for name in ('Briznas • escalera.001', 'Briznas • escalera.032'):
        blade = scene.objects[name]
        mesh = blade.data
        mesh.calc_loop_triangles()
        sap = mesh.attributes['savia'].data
        ramp = blade.active_material.node_tree.nodes['Color Ramp'].color_ramp
        mat = blade.matrix_world.copy()
        mat.translation -= obj.matrix_world.translation
        pos = [mat @ v.co / STUD for v in mesh.vertices]
        assert len(mesh.vertices) == 5 * len(mesh.loop_triangles) // 3
        # Cada abanico tiene cinco vértices y tres triángulos. Muestrear por
        # abanico impide cortar las puntas o dejar segmentos flotantes.
        for k in range(0, len(pos), 5):
            if (k // 5) % 8: continue
            cluster = pos[k:k+5]
            if min(p.z for p in cluster) < -.5 or max(p.z for p in cluster) > 15.5: continue
            if max(p.y for p in cluster) > .15: continue
            colors = [tuple(srgb(c) for c in ramp.evaluate(sap[v].value)[:3]) for v in range(k, k+5)]
            for i in range(3):
                tri = mesh.loop_triangles[(k//5)*3+i]
                assert all(k <= v < k+5 for v in tri.vertices)
                a, b, c = (pos[v] for v in tri.vertices)
                corners = [(pos[v].x, pos[v].z, -pos[v].y, 0, 0, 127, *colors[v-k]) for v in tri.vertices]
                if (b-a).cross(c-a).y > 0:
                    corners.reverse()
                patch.append((corners, None))
            if k % 120 == 0:
                root = (cluster[0] + cluster[1]) * .5
                tip = cluster[4]
                native.append([round(v, 3) for p in (root, tip) for v in (p.x, p.z, -p.y)])
    assert 3000 < len(patch) < LIMIT and len(native) > 90
    (OUTPUT / 'sprigs.json').write_text(json.dumps(native))



def encode(items):
    """El centro del cuadro sigue siendo el pivote exacto de cada MeshPart.
    Cabecera de seis float32 y tres uint16, luego colores RGB, vértices y caras.
    Las posiciones se cuantizan a 16 bits por eje dentro de cada pieza.
    """
    points=[p for corners,_ in items for p in corners]
    lo=[min(p[i] for p in points) for i in range(3)]
    hi=[max(p[i] for p in points) for i in range(3)]
    center=[(a+b)/2 for a,b in zip(lo,hi)]
    step=[max(1e-9,(b-a)/65534) for a,b in zip(lo,hi)]
    verts,colors,faces={},{},[]
    for corners,color in items:
        ids=[]
        for p in corners:
            v=tuple(round((p[i]-center[i])/step[i]) for i in range(3))+p[3:]
            ids.append(verts.setdefault(v,len(verts)))
        a,b,c=[Vector(tuple(round((v[i]-center[i])/step[i])*step[i] for i in range(3))) for v in corners]
        if (b-a).cross(c-a).length<1e-9:continue
        faces.append((*ids,65535 if color is None else colors.setdefault(color,len(colors))))
    # La pared usa color por vértice. 65535 indica que las tres esquinas
    # deben interpolarse en vez de compartir el color de toda la cara.
    if items[0][1] is None:
        assert not colors and all(len(v)==9 for v in verts)
        colors = [v[6:9] for v in verts]
    assert len(colors)<65536 and len(verts)<60000
    raw=bytearray(struct.pack('<6fHHH',*center,*step,len(colors),len(verts),len(faces)))
    for rgb in colors:raw.extend(bytes(rgb))
    for v in verts:raw.extend(struct.pack('<hhhbbb',*v[:6]))
    for face in faces:raw.extend(struct.pack('<HHHH',*face))
    return raw,len(faces),center


def main():
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE),load_ui=False,use_scripts=False)
    scene=next(s for s in bpy.data.scenes if s.name.startswith("01"))
    bpy.context.window.scene=scene
    for frame in [1,34]:
        scene.frame_set(frame)
        bpy.context.view_layer.update()
        graph=bpy.context.evaluated_depsgraph_get()
        for col in bpy.data.collections:
            if col.name.startswith('01   /') != (frame==1):continue
            for obj in col.objects:
                key=base(obj.name)
                group=selection(col.name,key)
                if group and obj.type in ("MESH","CURVE") and obj.name in scene.objects:
                    add_object(obj,group,key,graph)
    grass(scene)
    bank(scene)
    blades(scene)
    result=[]
    for group,items in groups.items():
        path,finish=group
        if not items:continue
        name=''.join(path.split('/'))+finish
        parts=[]
        if path=='Room' and finish=='Fabric':replace[group].add('Quilt')
        if path=='Room' and finish=='SmoothPlastic':replace[group].add('Pendant')
        if finish=='Metal' and path in ('Crash','Wake'):replace[group].add('Guard')
        if finish=='Asphalt':replace[group].add('Asphalt')
        if finish=='Basalt':replace[group].add('Cliff')
        if path=='Wall/Bank':replace[group].add('Loam')
        elif finish=='Grass':replace[group].add('Verge')
        if finish=='Pebble':replace[group].add('Shoulder')
        if finish=='SmoothPlastic' and any(n.startswith('Eje_continuo') for n in replace[group]):
            replace[group].update(('Axis','Edge'))
        for i in range(0,len(items),LIMIT):
            data,n,center=encode(items[i:i+LIMIT])
            if not n:continue
            file=name+str(len(parts))
            (OUTPUT/(file+'.bin')).write_bytes(data)
            parts.append(file)
            print(file,n,[round(v,2) for v in center],flush=True)
        result.append(dict(path=path,material=finish,hide=sorted(replace[group]),files=parts))
    (OUTPUT/'mesh.json').write_text(json.dumps(result,ensure_ascii=False),encoding='utf8')


main()
