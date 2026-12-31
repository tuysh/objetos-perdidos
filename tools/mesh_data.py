"""Formato binario compartido con Sculpt.ts."""
import struct
from mathutils import Vector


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
