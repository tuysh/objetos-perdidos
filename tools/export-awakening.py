"""Exporta el POV de Despertar.blend al cliente sin publicar un AnimationId.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-awakening.py
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'mapas/capitulo-1/00-despertar/Despertar.blend'
TARGET = ROOT / 'src/game/client/road/baked/Awakening.ts'
STUD = .28
AXES = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))


def numbers(values):
    return ' '.join(f'{v:.5f}'.rstrip('0').rstrip('.') if abs(v) >= .000005 else '0' for v in values)


def pose(matrix):
    # La cámara ya mira hacia -Z con +Y arriba. El brazo usa los ejes de Roblox.
    position = AXES @ matrix.translation / STUD
    rotation = AXES @ matrix.to_3x3().normalized()
    return [*position, *rotation.col[0], *rotation.col[1]]


def reach_pose(s):
    # El extremo de -Y de la extremidad de Roblox toca la tecla. +X es
    # el dorso de la mano derecha. La manga marca la dirección del codo.
    pad = s.objects['Yema']
    tip = pad.matrix_world @ Vector((0, 0, -pad.dimensions.z / 2))
    wrist = s.objects['Muñeca'].matrix_world.translation
    elbow = s.objects['Antebrazo'].matrix_world.translation
    up = (wrist - tip).normalized()
    back = s.objects['Muñeca'].matrix_world.to_3x3().col[2].cross(up).normalized()
    right = up.cross(back)
    matrix = Matrix((right, up, back)).transposed().to_4x4()
    matrix.translation = tip
    direction = AXES @ (elbow - wrist).normalized()
    return [*pose(matrix), *direction]


def export():
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE), load_ui=False, use_scripts=False)
    s = bpy.context.scene
    assert not bpy.data.libraries and all(im.packed_file for im in bpy.data.images if im.type == 'IMAGE')
    marks = {m.name: m.frame for m in s.timeline_markers}
    assert s.render.fps == 30 and s.frame_start == 0 and s.frame_end == marks['Control']
    assert [marks[k] for k in ('Alarma', 'Pulsar', 'Dormir', 'Carretera', 'Control')] == [120, 216, 276, 333, 510], 'Revisar también ROAD en Config.ts'
    # Evaluar también la mano guía oculta detrás del brazo de referencia.
    for obj in s.objects["Muñeca"].children_recursive:
        obj.hide_viewport = False
    # Blender 5 migró los parámetros del compositor a entradas vectoriales.
    # En archivos 4.3 la curva de altura puede quedar en el índice anterior.
    modern = bpy.app.version >= (5, 0, 0)
    tree = s.compositing_node_group if modern else s.node_tree
    nodes = tree.nodes
    if modern:
        aperture_curve = next(
            curve for layer in tree.animation_data.action.layers for strip in layer.strips
            for bag in strip.channelbags for curve in bag.fcurves
            if curve.data_path in ('nodes["Párpados"].inputs[3].default_value',
                                   'nodes["Párpados"].inputs[4].default_value')
            and curve.array_index == 1
        )
    cam = s.camera
    button = s.objects['Cinco minutos más']
    s.frame_set(0)
    rest = button.location.z
    eyes, hand = [], []
    for frame in range(s.frame_end + 1):
        s.frame_set(frame)
        fov = math.degrees(2 * math.atan(cam.data.sensor_width * 9 / (32 * cam.data.lens)))
        aperture = (aperture_curve.evaluate(frame) if modern else nodes['Párpados'].mask_height) / .9
        focus = nodes['Enfoque'].inputs[1].default_value
        blur = (focus[0] if modern else focus) * 32
        flash = nodes['Destello'].inputs[0].default_value
        if 306 <= frame <= 333:
            assert aperture < .001, 'El cambio de mapa debe quedar tapado'
        eyes.append(numbers([*pose(cam.matrix_world), fov, aperture, blur, flash]))
        if marks['Alcance'] <= frame <= marks['Retirada']:
            row = [(button.location.z - rest) / STUD]
            row.extend(reach_pose(s))
            hand.append(numbers(row))
        if frame == marks['Pulsar']:
            pad = s.objects['Yema']
            lower = min((pad.matrix_world @ v.co).z for v in pad.data.vertices)
            top = button.location.z + button.dimensions.z / 2
            assert abs(lower - top) < .012 and abs(button.location.z - rest) > .015
            assert (pad.matrix_world.translation - button.location).xy.length < .08
    data = {'eyes': eyes, 'hand': hand}
    head = '// Generado por tools/export-awakening.py desde Despertar.blend.\n'
    head += f"export const fps = {s.render.fps};\nexport const reach = {marks['Alcance']};\n"
    output = head + ''.join(
        f'export const {name} = `' + '\n'.join(rows) + '`;\n' for name, rows in data.items())
    if '--check' in sys.argv:
        original = TARGET.read_text(encoding='utf-8')
        assert original.startswith(head)
        for name, rows in data.items():
            track = original.split(f'export const {name} = `')[1].split('`')[0].splitlines()
            assert len(rows) == len(track)
            delta = max(abs(float(a)-float(b)) for pair in zip(rows, track)
                        for a, b in zip(*(line.split() for line in pair), strict=True))
            print(name, 'diferencia máxima', delta)
            assert delta < .001, name
    else:
        TARGET.write_text(output, encoding='utf-8')
    print(f'{len(eyes)} miradas, {len(hand)} poses, contacto y corte comprobados.')


export()
