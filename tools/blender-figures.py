"""Modelos editables de Vigilia. Usar Blender 4.3 o posterior en modo de fondo.

lune run tools/test-figures /tmp
blender -b -t 3 -P tools/blender-figures.py -- /tmp Sentinel
"""
import json
import math
import os
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

CONVERT = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
FABRIC = {"Linen", "Bodice", "Collar", "Lace", "Cuff", "Lining", "Sleeve", "Sash", "Braid"}
BRASS = {"Bangle", "Ring", "Cord", "Button", "Seal", "Gilt", "Ray", "Hour", "Pin", "QuillSeal"}
EYE = {"Caruncle", "TearFilm", "Pupil", "Pigment", "Fiber", "Limbus", "Sclera", "Iris", "Catchlight", "Tear", "InnerRing", "Gem"}
FEATHER = {"Flight", "Covert", "Mantle", "Petal", "Rachis"}
SKIN = {"Arm", "Toe", "Ankle", "Finger", "Thumb", "Palm", "Tendon", "Cheek", "Porcelain", "Neck", "Lid"}
MATERIALS = {}
BOX = [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
FACES = [(0,3,2,1),(4,5,6,7),(0,1,5,4),(2,3,7,6),(0,4,7,3),(1,2,6,5)]
WEDGE = [(0,7,6,1),(4,5,6,7),(0,1,5,4),(0,4,7),(1,6,5)]


def transform(cf):
    rotation = CONVERT @ Matrix((cf[3:6], cf[6:9], cf[9:12])) @ CONVERT.inverted()
    result = rotation.to_4x4()
    result.translation = CONVERT @ Vector(cf[:3])
    return result


def new_object(name, data, collection):
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    return obj


def weave(nodes, links, bsdf, name):
    # Relieve con coordenadas de objeto, sin dependencias de imágenes locales.
    noise = nodes.new('ShaderNodeTexNoise')
    noise.location = (-560, 170)
    noise.inputs['Scale'].default_value = 137 if name in FABRIC else 66
    noise.inputs['Detail'].default_value = 2.6
    tex = nodes.new('ShaderNodeTexCoord')
    tex.location = (-840, 170)
    bump = nodes.new('ShaderNodeBump')
    bump.location = (-257, 170)
    bump.inputs['Strength'].default_value = 0.24 if name in FABRIC else 0.095
    bump.inputs['Distance'].default_value = 0.007 if name in FABRIC else 0.003
    links.new(tex.outputs['Object'], noise.inputs['Vector'])
    links.new(noise.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])


def material(name, rgb, emission=False, transparency=0):
    key = (name, tuple(round(c, 3) for c in rgb), emission, transparency)
    if key in MATERIALS:
        return MATERIALS[key]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get('Principled BSDF')
    values = shader.inputs
    color = tuple(pow(c, 2.2) for c in rgb) + (1,)
    mat.diffuse_color = color
    values['Base Color'].default_value = color
    values['Roughness'].default_value = 0.53
    values['Alpha'].default_value = 1 - transparency
    if name in BRASS:
        values['Metallic'].default_value = 0.68
        values['Roughness'].default_value = 0.29
    if name in FABRIC | FEATHER:
        values['Sheen Weight'].default_value = 0.24
        values['Roughness'].default_value = 0.71
        weave(tree.nodes, tree.links, shader, name)
    if name in SKIN:
        values['Coat Weight'].default_value = 0.13
        values['Subsurface Weight'].default_value = 0.097
        values['Subsurface Scale'].default_value = 0.045
        weave(tree.nodes, tree.links, shader, name)
    if name in EYE:
        values['Coat Weight'].default_value = 0.61
        values['Coat Roughness'].default_value = 0.115
        values['Roughness'].default_value = 0.195
    if name == 'Cornea':
        values['Alpha'].default_value = 0.49
        values['Roughness'].default_value = 0.044
        values['IOR'].default_value = 1.336
        values['Transmission Weight'].default_value = 1
        values['Base Color'].default_value = (1, 1, 1, 1)
    if name in {'Sclera', 'Caruncle'}:
        values['Subsurface Weight'].default_value = 0.13
        values['Subsurface Scale'].default_value = 0.041
    if emission:
        values['Emission Color'].default_value = color
        values['Emission Strength'].default_value = 1.2 if name == 'Catchlight' else 0.63
    MATERIALS[key] = mat
    return mat


def part_data(kind, name, size):
    mesh = bpy.data.meshes.new(name)
    scale = Matrix.Diagonal(Vector(size) * 0.5)
    if kind == "Sphere":
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=18, radius=1)
        bmesh.ops.transform(bm, verts=bm.verts, matrix=(CONVERT @ scale).to_4x4())
        bm.to_mesh(mesh)
        bm.free()
        for polygon in mesh.polygons:
            polygon.use_smooth = True
    else:
        verts = [CONVERT @ scale @ Vector(p) for p in BOX]
        mesh.from_pydata(verts, [], WEDGE if kind == "WedgePart" else FACES)
    return mesh


def make_shapes(source, parent, collection):
    # Un objeto por pieza de patronaje. Todas las coordenadas son locales al pivote articulado.
    sections = {}
    for face, name, index in zip(source['quads'], source['names'], source['paint']):
        verts, remap, faces, slots, ids = sections.setdefault(name, ([], {}, [], {}, []))
        for v in face:
            if v not in remap:
                remap[v] = len(verts)
                verts.append(CONVERT @ Vector(source['vertices'][v]))
        faces.append(tuple(remap[v] for v in face))
        ids.append(slots.setdefault(index, len(slots)))
    for name, (verts, _, faces, slots, ids) in sections.items():
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        for index in slots:
            mesh.materials.append(material(name, source['colors'][index]))
        mesh.polygons.foreach_set("material_index", ids)
        mesh.polygons.foreach_set("use_smooth", [True] * len(ids))
        obj = new_object(name, mesh, collection)
        obj.parent = parent
        if name in FABRIC | SKIN | FEATHER | {"Nail", "Rim", "Seedhead"}:
            smooth = obj.modifiers.new('Suavizado para primer plano', 'SUBSURF')
            smooth.levels = 1
            smooth.render_levels = 2
        if name in FABRIC | {"Lid", "Rim"}:
            lining = obj.modifiers.new('Forro', 'SOLIDIFY')
            lining.thickness = 0.007
            lining.offset = -1


def character(data):
    collection = bpy.data.collections.new(data['name'])
    bpy.context.scene.collection.children.link(collection)
    controls = {}
    matrices = {}
    for name, group in data['nodes'].items():
        pivot = new_object(name, None, collection)
        pivot.empty_display_type = 'CIRCLE'
        pivot.empty_display_size = 0.29 if name != 'Root' else 1.5
        controls[name] = pivot
        matrices[name] = transform(group['pivot'])
    for name, group in data['nodes'].items():
        pivot = controls[name]
        if 'parent' in group:
            pivot.parent = controls[group['parent']]
            pivot.matrix_basis = matrices[group['parent']].inverted() @ matrices[name]
        else:
            pivot.matrix_basis = matrices[name]
        for shape in group['shapes']:
            make_shapes(shape, pivot, collection)
    for node, name, kind, cf, size, rgb, finish, transparency in data['parts']:
        mesh = part_data(kind, name, size)
        mesh.materials.append(material(name, rgb, finish == "Neon", transparency))
        obj = new_object(name, mesh, collection)
        obj.parent = controls[node]
        obj.matrix_basis = matrices[node].inverted() @ transform(cf)
    bpy.context.view_layer.update()
    return collection, controls


def studio(scene, angel):
    collection = bpy.data.collections.new("Estudio")
    scene.collection.children.link(collection)
    scene.world = bpy.data.worlds.new("Anochecer")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.14, 0.22, 0.39, 1)
    bg.inputs['Strength'].default_value = 0.32
    target = Vector((0, 0, 10.8 if angel else 7.1))
    for name, pos, energy, size, color in [
        ("Sur", (-7, -11, 23), 3420, 8, (1, 0.865, 0.723)),
        ("Relleno", (8, -7, 10), 1213, 6, (0.637, 0.739, 1)),
        ("Borde", (3, 6, 17), 4650, 7, (0.76, 0.825, 1)),
        ("Suelo", (-2, -7, 2), 417, 4, (0.96, 0.583, 0.32)),
    ]:
        lamp = new_object(name, bpy.data.lights.new(name, 'AREA'), collection)
        lamp.location = pos
        lamp.rotation_euler = (target - lamp.location).to_track_quat('-Z', 'Y').to_euler()
        lamp.data.energy, lamp.data.size, lamp.data.color = energy, size, color
    camera = new_object('Retrato', bpy.data.cameras.new('Retrato'), collection)
    scene.camera = camera
    camera.location = (2.1, -37.2, 9.4) if angel else (-2.32, -21.7, 6.63)
    camera.rotation_euler = (target - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.lens = 28 if angel else 29
    camera.data.sensor_fit = 'VERTICAL'
    camera.data.passepartout_alpha = 0.91
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = int(os.environ.get('SAMPLES', '24'))
    scene.cycles.use_denoising = os.environ.get('DENOISE', '1') == '1'
    scene.cycles.max_bounces = 4
    scene.cycles.sample_clamp_indirect = 4.5
    scene.render.resolution_x = int(os.environ.get('WIDTH', '1056'))
    scene.render.resolution_y = round(scene.render.resolution_x * 1.28)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                area.spaces.active.region_3d.view_perspective = 'CAMERA'
                area.spaces.active.overlay.show_overlays = False
                area.spaces.active.shading.color_type = 'MATERIAL'
    return camera


def save_glb(path, collection):
    # El GLB conserva la topología de juego. Los modificadores del .blend
    # permanecen editables y solo se subdividen en el render de detalle.
    for obj in collection.objects:
        obj.select_set(True)
    result = bpy.ops.export_scene.gltf(
        filepath=str(path), export_format='GLB', use_selection=True,
        export_apply=False, export_animations=False, export_extras=True,
    )
    assert 'FINISHED' in result
    bpy.ops.object.select_all(action='DESELECT')


def main():
    directory, name = sys.argv[sys.argv.index('--') + 1:][:2]
    folder = Path(directory)
    source = json.loads((folder / (name + '.json')).read_text())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.name = 'El Vigía' if name == 'Sentinel' else 'La Jardinera'
    collection, controls = character(source)
    camera = studio(scene, name == 'Sentinel')
    controls['Root']['Chapter'] = 'Objetos Perdidos · Vigilia'
    if os.environ.get('GLB', '1') == '1':
        save_glb(folder / (name + '.glb'), collection)
    scene.render.filepath = '//' + name + '.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / (name + '.blend')), compress=True)
    if os.environ.get('RENDER', '1') == '1':
        bpy.ops.render.render(write_still=True)
    if os.environ.get('PORTRAIT') == '1':
        y = 14.31 if name == 'Sentinel' else 10.48
        camera.location = (1.76,-8.3, y-0.44)
        camera.rotation_euler = (Vector((0,0,y))-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.lens = 33
        scene.render.resolution_y = scene.render.resolution_x
        scene.render.filepath = '//' + name + '-face.png'
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
