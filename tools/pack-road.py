"""Empaqueta los datos de Blender para Rojo sin publicar assets.
python3 tools/pack-road.py <carpeta temporal> [--clouds]
Con --clouds basta con las salidas de bake-sky.py y bake-clouds.py.
Requiere Pillow para leer el PNG y zstd. No se usan al compilar el juego.
"""
import base64
import json
import struct
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

source = Path(sys.argv[1])
target = Path(__file__).resolve().parents[1]/'src/game/client/road/baked'
target.mkdir(exist_ok=True, parents=True)
header = '// Generado por tools/pack-road.py. Datos de Cinco_minutos_mas_V2.blend.\n'
limit = 155000
refs = []
used = set()


def encode(data):
    # Un frame Zstd con tamaño conocido para EncodingService.
    z = subprocess.run(['zstd','-q','-12','--stream-size='+str(len(data)),'-c'],
                       input=data, stdout=subprocess.PIPE, check=True).stdout
    encoded = base64.b64encode(z).decode('ascii')
    return [encoded[i:i+limit] for i in range(0,len(encoded),limit)]


def write(path, data):
    used.add(path)
    path.write_text(header+data,encoding='utf8')


def store(data, label):
    names=[]
    for i,block in enumerate(encode(data)):
        name = label+'Page'+str(i)
        path = target/(name+'.ts')
        write(path,"export const "+name+" = '"+block+"';\n")
        refs.append(f"const {name} = {{ source: script, name: '{name}' }};\n")
        names.append(name)
    return '['+', '.join(names)+']'


def manifest(name, data):
    write(target/(name+'.ts'),''.join(refs)+'\n'+data+';\n')
    refs.clear()


def report(prefixes=()):
    for path in target.glob('*.ts'):
        if prefixes and not path.name.startswith(prefixes):
            continue
        if path not in used and path.read_text(encoding='utf8').startswith(header):
            print('Página anterior fuera del manifiesto', path)
    print(len(used), 'módulos,', sum(p.stat().st_size for p in used), 'bytes')


def clouds():
    data = json.loads((source / 'clouds.json').read_text())
    atlas = Image.new('RGBA', (1024, 1024))
    for key, (x, y, width, height) in data['tiles'].items():
        frame = Image.open(source / (key + '.png'))
        assert frame.mode == 'RGBA' and frame.size == (width, height)
        left, top, right, bottom = frame.getchannel('A').getbbox()
        assert left > 1 and top > 1 and right < width - 1 and bottom < height - 1, key
        atlas.paste(frame, (x, y))
    manifest('Vapor', 'export const vapor = ' + store(atlas.tobytes(), 'Vapor'))
    # La disposición también sirve al cliente sin imágenes editables.
    layout = data['layout']
    layers = sorted({row[0] for row in layout})
    rows = ',\n'.join(json.dumps(row) for row in layout)
    write(target.parents[2] / 'shared/road/CloudData.ts',
          'export const tiles = ' + json.dumps(data['tiles']) + ';\n'
          + 'export type Layer = ' + ' | '.join(map(repr, layers)) + ';\n'
          + '// Capa, volumen, X, avance, altura del centro, ancho, fondo y alto en studs.\n'
          + 'export const formations: [Layer, keyof typeof tiles, number, number, number, number, number, number][] = [\n'
          + rows + ',\n];\n')


clouds()
sky=[]
for side in ['Front','Right','Back','Left','Up','Down']:
    frame = Image.open(source/(side+'.png'))
    assert frame.size==(640,640)
    raw = frame.convert('RGBA').tobytes()
    sky.append('  '+side+': '+store(raw,'Sky'+side)+',\n')
manifest('Daylight','export const daylight = {\n'+''.join(sky)+'}')
if '--clouds' in sys.argv:
    report(('Sky', 'Vapor'))
    sys.exit(0)

models = json.loads((source/'mesh.json').read_text())
meshes=[]
for group in models:
    parts=[]
    low=[float('inf')]*3
    high=[-float('inf')]*3
    for file in group['files']:
        raw = (source/(file+'.bin')).read_bytes()
        a=struct.unpack_from('<6f',raw)
        for i in range(3):
            low[i]=min(low[i],round(a[i]-32767*a[3+i],2))
            high[i]=max(high[i],round(a[i]+32767*a[3+i],2))
        nc,nv,nf = struct.unpack_from('<HHH',raw,24)
        assert len(raw)==30+nc*3+nv*9+nf*8 and nf<=20000 and nv<=60000
        parts.append(store(raw,file))
    # Son nombres de las piezas base, nunca se ocultan otros objetos del escenario.
    mask = ' '.join(group['hide'])
    meshes.append("  { path: '"+group['path']+"', material: Enum.Material."+group['material']+
                  ", lo: new Vector3("+', '.join(map(str,low))+"), hi: new Vector3("+', '.join(map(str,high))+"), hide: '"+mask+"', pages: ["+', '.join(parts)+'] },\n')
manifest('Sculptures','export const sculptures = [\n'+''.join(meshes)+']')
mirrors=[]
for i in range(3):
    label='Mirror'+str(i)
    frame=Image.open(source/(label+'.png'))
    assert frame.size==(320,320)
    mirrors.append('  '+store(frame.convert('RGBA').tobytes(),label)+',\n')
manifest('Reflections','export const reflections = [\n'+''.join(mirrors)+']')

def texture(file, side, gain):
    """Separar el relieve del color que ya está almacenado en los vértices."""
    tile = Image.open(source/(file+'.png'))
    assert tile.size == (side,side)
    if tile.mode == 'RGBA':
        assert tile.getextrema()[3] == (255,255)
    luma = tile.convert('L')
    grain = ImageChops.subtract(luma, luma.filter(ImageFilter.BoxBlur(42)), offset=128)
    # En cada borde se cruza el detalle con el centro de la misma muestra.
    # Así la iluminación es continua entre baldosas en las dos direcciones.
    ramp = bytes(round(255*max(0,1-min(i,side-1-i)/(side*.065))**2) for i in range(side))
    seam = Image.frombytes('L',(side,1),ramp).resize(tile.size)
    grain = Image.composite(ImageChops.offset(grain,side//2,0), grain, seam)
    grain = Image.composite(ImageChops.offset(grain,0,side//2), grain, seam.transpose(Image.Transpose.TRANSPOSE))
    curve = [max(32,min(255,round(164+(value-128)*gain))) for value in range(256)]
    return grain.point(curve).convert('RGBA').tobytes()


manifest('Undergrowth', 'export const undergrowth = '+store(texture('Blades',1024,1.8),'Foliage'))
# La vista frontal completa solo se usa si falta memoria para la malla.
bank = Image.open(source/'Bank.png')
assert bank.size == (1800, 510)
print_data = bank.resize((900, 255), Image.Resampling.BOX).convert('RGBA').tobytes()
manifest('BankPrint', 'export const bankPrint = '+store(print_data,'GrassPrint'))
asphalt = store(texture('Bitumen',512,2.4),'Bitumen')
gravel = store(texture('Gravel',512,2.1),'Gravel')
manifest('Paving', 'export const paving = { asphalt: '+asphalt+', gravel: '+gravel+' }')
# El cliente sin APIs editables recibe una muestra de las sombras y hojas.
shade = json.loads((source/'shade.json').read_text())
sprigs = json.loads((source/'sprigs.json').read_text())
assert len(shade) == 26 and all(len(row)==45 for row in shade)
assert all(len(row)==6 for row in sprigs)
base = target.parents[2]/'shared/road/BankData.ts'
base.write_text(header+'export const shade = '+json.dumps(shade)+';\n'+
                'export const sprigs = '+json.dumps(sprigs)+';\n',encoding='utf8')
panels = []
for name, size in [('Porch',384), ('Veil',768)]:
    frame = Image.open(source/(name+'.png'))
    assert frame.size == (size,size) and frame.mode == 'RGBA'
    assert frame.getextrema()[3][0] == 0 and frame.getextrema()[3][1] > 180
    if name == 'Veil':
        edge = Image.frombytes('L',frame.size,bytes(
            round(255*min(1,min(x,size-1-x)/56,(size-1-y)/76))
            for y in range(size) for x in range(size)))
        frame.putalpha(ImageChops.multiply(frame.getchannel('A'),edge))
    panels.append('  '+name+': '+store(frame.tobytes(),name)+',\n')
# Prolongar la nube junto a la curva en formato horizontal sin reducir
# el detalle del fotograma vertical ni duplicar el centro de la imagen.
edges = Image.open(source/'Edges.png')
assert edges.size == (1024,384) and edges.mode == 'RGBA'
border = Image.frombytes('L',edges.size,bytes(
    round(255*max(0,min(1,(abs(x-511.5)-164)/28, (383-y)/38)))
    for y in range(384) for x in range(1024)))
edges.putalpha(ImageChops.multiply(edges.getchannel('A'),border))
panels.append('  Edges: '+store(edges.tobytes(),'Edges')+',\n')
# El halo se funde por los lados y el borde superior con el cielo cúbico.
sunrise = Image.open(source/'Dawn.png').convert('RGBA')
assert sunrise.size == (1024,256)
rim = Image.frombytes('L',sunrise.size,bytes(
    round(255*min(1,min(x,1023-x)/132,y/149)**1.25)
    for y in range(256) for x in range(1024)))
sunrise.putalpha(rim)
panels.append('  Dawn: '+store(sunrise.tobytes(),'Dawn')+',\n')
manifest('Horizon', 'export const horizon = {\n'+''.join(panels)+'}')
report()
