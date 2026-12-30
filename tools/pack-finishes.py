"""Convierte la entrega GLB de Lunarc en prototipos locales con UV y mapas PBR.
Uso: python3 tools/pack-finishes.py DIRECTORIO_TEMPORAL
El script espera Entrega/Mapa.glb y sources.json de prepare-finishes.py.
"""
import base64
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import struct
import subprocess
import sys

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'src/game/client/road/baked/finishes'
HEADER = '// Generado por tools/pack-finishes.py a partir de la entrega GLB de Lunarc.\n'
LIMIT = 155000
STUD = .28


class Document:
    """Subconjunto de GLB que genera lunarc model map 0.32, un material por malla."""
    def __init__(self, folder):
        report = json.loads((folder / 'map.json').read_text())
        data = (folder / 'Mapa.glb').read_bytes()
        info = next(a for a in report['artifacts'] if a['path'] == 'Mapa.glb')
        assert report['ok'] and sha256(data).hexdigest() == info['sha256']
        assert report['axes'] == ['X', 'Z', '-Y'] and report['metersPerUnit'] == 1
        magic, version, size, length, kind = struct.unpack_from('<4sIII4s', data)
        assert (magic, version, size, kind) == (b'glTF', 2, len(data), b'JSON')
        self.doc = json.loads(data[20:20+length])
        self.data = data[28+length:]
        self.parts = {m['name'].split(' ', 1)[1]: m['primitives'][0] for m in self.doc['meshes']}
        assert all(len(m['primitives']) == 1 for m in self.doc['meshes'])
        assert len(self.parts) == report['appearance']['baked']

    def view(self, index):
        spec = self.doc['bufferViews'][index]
        assert spec['buffer'] == 0 and 'byteStride' not in spec
        start = spec.get('byteOffset', 0)
        return self.data[start:start + spec['byteLength']]

    def attribute(self, index):
        spec = self.doc['accessors'][index]
        kind = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[spec['componentType']]
        raw = np.frombuffer(self.view(spec['bufferView']), kind, offset=spec.get('byteOffset', 0))
        return raw.reshape(spec['count'], -1)

    def image(self, texture):
        image = self.doc['images'][self.doc['textures'][texture['index']]['source']]
        assert image['mimeType'] == 'image/png'
        return Image.open(BytesIO(self.view(image['bufferView']))).convert('RGBA')


def geometry(doc, mesh, rotation):
    """Cabecera de Sculpt y UV por esquina de glTF, medidas desde arriba."""
    attr = mesh['attributes']
    pos = doc.attribute(attr['POSITION']) @ rotation / STUD
    normal = doc.attribute(attr['NORMAL']) @ rotation
    uv = doc.attribute(attr['TEXCOORD_0'])
    faces = doc.attribute(mesh['indices']).reshape(-1, 3)
    assert len(pos) < 60000 and len(faces) < 20000 and faces.max() < len(pos)
    assert np.allclose(np.linalg.norm(normal, axis=1), 1, atol=.001)
    assert uv.min() >= -.0001 and uv.max() <= 1.0001
    center = (pos.max(0) + pos.min(0)) * .5
    step = np.ptp(pos, axis=0) / 65534
    assert min(step) > 0
    raw = bytearray(struct.pack('<6fHHHBBB', 0, 0, 0, *step, 1, len(pos), len(faces), 255, 255, 255))
    quantized = np.rint((pos-center) / step).astype(int)
    for xyz, n in zip(quantized, np.rint(normal * 127).astype(int)):
        raw.extend(struct.pack('<hhhbbb', *xyz, *n))
    for face in faces:
        raw.extend(struct.pack('<HHHH', *face, 0))
    raw.extend(np.rint(uv.clip(0, 1) * 65535).astype('<u2').tobytes())
    return raw


def store(name, raw, imports):
    z = subprocess.run(['zstd', '-q', '-12', '--stream-size='+str(len(raw)), '-c'],
                       input=raw, stdout=subprocess.PIPE, check=True).stdout
    data = base64.b64encode(z).decode('ascii')
    pages = []
    for i in range(0, len(data), LIMIT):
        key = f"{name}{len(pages)}"
        (TARGET / f'{key}.ts').write_text(f"{HEADER}export const {key} = '{data[i:i+LIMIT]}';\n")
        imports.append(f"import {{ {key} }} from './{key}';")
        pages.append(key)
    return '[' + ', '.join(pages) + ']'


def prototype(doc, name, rotation, imports):
    mesh = doc.parts[name]
    mat = doc.doc['materials'][mesh['material']]
    pbr = mat['pbrMetallicRoughness']
    color = doc.image(pbr['baseColorTexture'])
    assert color.size == (512, 512) and color.getextrema()[3] == (255, 255)
    # Los canales de datos permanecen lineales. Conservar el albedo completo
    # y compartir los mapas auxiliares de 256 px entre todas las copias.
    normal = doc.image(mat['normalTexture']).resize((256, 256), Image.Resampling.BOX)
    if 'metallicRoughnessTexture' in pbr:
        original = doc.image(pbr['metallicRoughnessTexture'])
        channel = original.getchannel('G').resize((256, 256), Image.Resampling.BOX)
        rough = store(name + 'Rough', channel.convert('RGBA').tobytes(), imports)
    else:
        rough = round(255 * pbr['roughnessFactor'])
    packed = store(name + 'Mesh', geometry(doc, mesh, rotation), imports)
    base = store(name + 'Color', color.tobytes(), imports)
    relief = store(name + 'Normal', normal.tobytes(), imports)
    metal = round(255 * pbr.get('metallicFactor', 1))
    return (f"const {name} = {{ name: '{name}', geometry: {packed}, color: {base}, "
            f"normal: {relief}, roughness: {rough}, metalness: {metal} }};")


def main(folder):
    doc = Document(folder / 'Entrega')
    data = json.loads((folder / 'sources.json').read_text())
    assert set(data['rotation']) == set(doc.parts)
    TARGET.mkdir(exist_ok=True)
    imports, content = [], []
    for key, rotation in data['rotation'].items():
        content.append(prototype(doc, key, rotation, imports))
    content.append('export const finishes = [')
    for batch in data['batches']:
        lo, hi = (', '.join(map(str, batch[k])) for k in ('lo', 'hi'))
        content.append(f"  {{ path: '{batch['path']}', finish: {batch['key']}, "
                       f"lo: new Vector3({lo}), hi: new Vector3({hi}), hide: '{' '.join(batch['hide'])}' }},")
    content.append('];')
    (TARGET / 'Catalog.ts').write_text(HEADER + '\n'.join(imports + [''] + content) + '\n', encoding='utf8')
    print(len(doc.parts), 'moldes y', len(imports), 'páginas de mallas y materiales')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
