"""Small mesh tools used by the fleet artists' Blender builds.

The authoring frame is the game's (+X forward, +Y up, +Z to the actor's
right). This one rotation puts all geometry into Blender's Z-up frame.
"""
import json
from math import cos, pi, sin, sqrt
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'src/client/art'
SOURCE = ROOT / 'models'
TAU = pi * 2


def reset():
    if not bpy.app.background:
        raise RuntimeError('Use a factory-startup background process for the asset build.')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.scene.render.fps = 24
    bpy.context.scene.view_settings.view_transform = 'Standard'
    SOURCE.mkdir(exist_ok=True)


def world(p):
    return Vector((p[0], -p[2], p[1]))


def step(a, b, x):
    t = min(1., max(0., (x-a)/(b-a)))
    return t*t*(3.-2.*t)


def curve(points, t):
    # Interpolating spline. The artist places points along the feature
    # itself, including the root and the last visible point of the tip.
    z = min(1, max(0, t)) * (len(points)-1)
    i = min(int(z), len(points)-2)
    a, b, c, d = (points[min(len(points)-1, max(0, j))] for j in range(i-1, i+3))
    k = z-i
    return b + .5*k*((c-a) + k*((2*a-5*b+4*c-d) + k*(3*(b-c)+d-a)))


def linear(v):
    return v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4


def rgb(color):
    return tuple(linear(int(color[i:i+2], 16)/255) for i in (1, 3, 5))


def material(name, color, metal=0, rough=.68):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.diffuse_color = (*rgb(color), 1)
        m.metallic = metal
        m.roughness = rough
        # Blender 5 exports the node values, independently of the
        # display colour used in the solid material preview.
        bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Base Color'].default_value = (*rgb(color), 1)
        bsdf.inputs['Roughness'].default_value = rough
        bsdf.inputs['Metallic'].default_value = metal
    return m


def mesh(name, points, faces, mat, *, uvs=None, colors=None, smooth=True, outward=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata([world(p) for p in points], [], faces)
    data.update()
    if data.validate():
        raise ValueError(f'{name}: invalid mesh')
    if outward:
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(data)
        bm.free()
    if smooth:
        data.polygons.foreach_set('use_smooth', [True]*len(data.polygons))
    if uvs:
        uv = data.uv_layers.new(name='Paint')
        uv.data.foreach_set('uv', [c for loop in data.loops for c in uvs[loop.vertex_index]])
    if colors:
        layer = data.color_attributes.new(name='Ink', type='BYTE_COLOR', domain='POINT')
        layer.data.foreach_set('color', [c for row in colors for c in (*row, 1.)])
    data.materials.append(mat)
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return obj


def check_delivery(path, objects):
    """Check what the runtime loader reads, including materials driven by
    vertex paint. A Blender round trip by itself can hide lost metadata."""
    with path.open('rb') as file:
        file.seek(12)
        length = int.from_bytes(file.read(4), 'little')
        if file.read(4) != b'JSON':
            raise ValueError(f'{path.name}: no JSON chunk')
        doc = json.loads(file.read(length))
    meshes = {m['name']: m for m in doc['meshes']}
    for ob in objects:
        if ob.type != 'MESH':
            continue
        name = ob.name
        m = meshes[ob.data.name]
        if len(m['primitives']) != 1:
            raise ValueError(f'{name} must have exactly one material')
        surface = m['primitives'][0]
        attrs = surface['attributes']
        if ob.find_armature() and not {'JOINTS_0','WEIGHTS_0'} <= attrs.keys():
            raise ValueError(f'{name}: missing skin weights')
        if bool(ob.data.color_attributes) != ('COLOR_0' in attrs):
            raise ValueError(f'{name}: missing paint channel')
        if ob.data.uv_layers and 'TEXCOORD_0' not in attrs:
            raise ValueError(f'{name}: lost UVs')
        mat = doc['materials'][surface['material']]['pbrMetallicRoughness']
        base = mat.get('baseColorFactor', (1., 1., 1., 1.))
        if max(abs(a-b) for a,b in zip(base, ob.active_material.diffuse_color)) > .002:
            raise ValueError(f'{name}: GLB pigment changed to {base}')
        if ob.data.shape_keys:
            expected = [k.name for k in list(ob.data.shape_keys.key_blocks)[1:]]
            if m.get('extras', {}).get('targetNames') != expected:
                raise ValueError(f'{name}: shape order or names lost')
            if any(m.get('weights', [])) or len(surface.get('targets', [])) != len(expected):
                raise ValueError(f'{name}: non-neutral or incomplete bind pose')


def save(stem, objects, *, morph=False, morph_normals=False, skinned=False):
    # Use a clean export selection so a review camera or reference plane can
    # never slip into the asset. Keep an editable source separate from delivery.
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE / (stem + '.blend')), compress=True)
    if skinned:
        for ob in objects:
            if ob.type == 'ARMATURE':
                ob.data.pose_position = 'REST'
        bpy.context.view_layer.update()
    path = ART / (stem + '.glb')
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True,
        export_texcoords=True, export_normals=True, export_tangents=False,
        export_animations=False, export_morph=morph, export_morph_normal=morph_normals, export_skins=skinned,
        export_yup=True, export_vertex_color='ACTIVE', export_attributes=False,
        export_copyright='Orihime | original fleet models')
    check_delivery(path, objects)
    verify = {ob.name: (ob.dimensions.copy(), len(ob.data.polygons), ob.active_material.diffuse_color[:3],
                        len(ob.data.shape_keys.key_blocks)-1 if ob.data.shape_keys else 0)
              for ob in objects if ob.type == 'MESH'}
    # A GLB may split corners at UV seams. Compare spans, triangles and
    # actual displacements after glTF import instead of comparing vertex counts.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    total = 0
    for name, (size, faces, color, keys) in verify.items():
        ob = bpy.data.objects[name]
        data = ob.data
        bsdf = next(n for n in ob.active_material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        check = bsdf.inputs['Base Color'].default_value[:3]
        if not data.color_attributes and max(abs(a-b) for a,b in zip(check,color)) > .002:
            raise ValueError(f'{name} base colour changed to {check}')
        if skinned:
            if not ob.find_armature() or not all(0 < len(v.groups) <= 4 and
                    abs(sum(g.weight for g in v.groups) - 1) < .001 for v in data.vertices):
                raise ValueError(f'{name} lost its rig or bone weights')
        if (ob.dimensions-size).length > .001 or len(data.polygons) < faces:
            raise ValueError(f'{name} changed size or lost faces on import')
        if keys:
            blocks = data.shape_keys.key_blocks
            if len(blocks) != keys+1 or not data.uv_layers:
                raise ValueError(f'{name} lost a shape or facial UVs')
            for key in list(blocks)[1:]:
                if max((a.co-b.co).length for a,b in zip(blocks[0].data, key.data)) < .03:
                    raise ValueError(f'{name}.{key.name} has no motion')
        total += len(data.polygons)
        print(f'{name}: {len(data.vertices)} vertices / {len(data.polygons)} tris / {keys} shapes')
    print(f'{stem}.glb: {total} triangles, {path.stat().st_size} bytes; round trip passed')
