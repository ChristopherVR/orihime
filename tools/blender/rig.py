"""Build the editable standing cast. First capture the production poses
with node scripts/rig.ts. See docs/blender.md for the full workflow.
"""
import base64
import json
import sys
import os
from math import pi
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector, Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
from forms import ROOT, SOURCE, reset
import ink

CACHE = ROOT / 'tools/.cache/rig'
COMPANY = os.getenv('CAST_COMPANY') == '1'
FILE = 'Bridge.blend' if COMPANY else 'Orihime.blend'
ORDER = (['maro','adeyemi','elias','ilma','vael','tessaly','corvane'] if COMPANY else
         ['kaito','mira','juno','reyes'])
UNIT = .013
# Three right (+Z), forward (+X), up (+Y) to front-facing Blender.
ROTATE = np.array([[0,0,-1],[-1,0,0],[0,1,0]],np.float64)
BASIS = Matrix(ROTATE).to_4x4()
CHANNELS = ['Blink','Jaw','Round','Smile']


def unpack(src, width=3, dtype='<f4'):
    if not src:
        return None
    return np.frombuffer(base64.b64decode(src),np.dtype(dtype)).reshape((-1,width))


def world(a):
    m=Matrix(np.array(a,dtype=np.float64).reshape((4,4)).T)
    m.translation *= UNIT
    return BASIS @ m @ BASIS.inverted()


def rigging(asset, group, offset):
    bones=asset['bones']
    art=bpy.data.armatures.new(asset['name'])
    art.display_type='OCTAHEDRAL'
    rig=bpy.data.objects.new(asset['name'],art)
    group.objects.link(rig)
    rig.location.x=offset
    rig.show_in_front=False
    rig['Role']=asset['role']
    rig['Posing']='Pose the bones in Pose Mode. Head has four facial controls under Custom Properties.'
    rig['Scale']='metres'
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    controls=[]
    for i,bone in enumerate(bones):
        joint=world(bone['rest'])
        head=joint.translation
        control=art.edit_bones.new(bone['name'])
        control.head=head
        name=bone['name']
        child=next((b for b in bones if b['parent']==i),None)
        if name=='Root':
            control.tail=head+Vector((0,.22,0))
            control.use_deform=False
        elif name=='Head':
            control.tail=head+Vector((0,0,.135))
        elif child is not None:
            control.tail=world(child['rest']).translation
        else:
            direction=Vector((.127,0,0)) if name.startswith('Ankle') else Vector((0,-.101,0))
            control.tail=head+joint.to_quaternion()@(BASIS.to_3x3()@direction)
        if bone['parent']>=0:
            control.parent=controls[bone['parent']]
            control.use_connect=(control.parent.tail-head).length<1.e-6
        if control.length<.001:
            raise ValueError('Short bone '+name)
        controls.append(control)
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.select_set(False)
    for label,prefixes in [('Spine',('Root','Pelvis','Chest','Head')),('Arms',('Upper arm','Forearm','Hand')),('Legs',('Thigh','Shin','Ankle')),('Braid',('Braid',))]:
        members=[b for b in art.bones if b.name.startswith(prefixes)]
        if not members:
            continue
        category=art.collections.new(label)
        for b in members:
            category.assign(b)
            b.color.palette='THEME04' if b.name.endswith('.L') else 'THEME02' if b.name.endswith('.R') else 'THEME09'
    for name in CHANNELS:
        head=rig.pose.bones['Head']
        head[name]=0.
        head.id_properties_ui(name).update(min=0.,max=1.,soft_min=0.,soft_max=1.,default=0.,description='Facial pose • '+name)
    return rig


def animate(rig, asset):
    """Convert every world-space pose into local deltas on the edit bones.
    The socket scale of the head is already baked into the bind vertices.
    """
    bones=asset['bones']
    refs=[world(b['rest']).inverted() for b in bones]
    poses=[rig.pose.bones[b['name']] for b in bones]
    rests=[p.bone.matrix_local.copy() for p in poses]
    inv=[r.inverted() for r in rests]
    head=rig.pose.bones['Head']
    prev={}
    for i,sample in enumerate(asset['motion']):
        frame=i+1
        motion=[world(a)@b for a,b in zip(sample['joints'],refs)]
        for j,p in enumerate(poses):
            parent=bones[j]['parent']
            relative=(motion[parent].inverted()@motion[j]) if parent>=0 else motion[j]
            local=inv[j]@relative@rests[j]
            p.rotation_mode='QUATERNION'
            q=local.to_quaternion()
            if j in prev and q.dot(prev[j])<0:
                q.negate()
            prev[j]=q
            p.rotation_quaternion=q
            p.keyframe_insert('rotation_quaternion',frame=frame,group=p.name)
            if p.name in ('Root','Pelvis'):
                p.location=local.translation
                p.keyframe_insert('location',frame=frame,group=p.name)
        for key,n in zip(CHANNELS,sample['expression']):
            if key not in ('Blink','Smile'):
                continue
            head[key]=float(n)
            head.keyframe_insert('["'+key+'"]',frame=frame,group='Expressions')
    rig.animation_data.action.name=asset['name']+' • Roll call'


def build_surface(piece, rig, asset, group, paints, line):
    name=asset['bones'][piece['bone']]['name']
    mat=piece['kind']
    label=asset['id']+' • '+{'hair':'Hair','face':'Face','cloth':name,'lamp':name+' lights'}[mat]
    points=unpack(piece['point'])
    rgb=unpack(piece['ink'])
    uv=unpack(piece['uv'],2)
    faces=unpack(piece['index'],3,'<u4')
    if faces is None:
        faces=np.arange(len(points),dtype=np.int32).reshape((-1,3))
    colors=ink.paint(mat,piece,asset,points,rgb,uv)
    # The game merges expanded triangles. Weld like-coloured corners back
    # together to make editable seams and smooth outlines in the .blend.
    if mat in ('cloth','lamp'):
        _,keep,indices=np.unique(np.round(points,5),axis=0,return_index=True,return_inverse=True)
        flat=indices.ravel()
        loops=faces
        faces=flat[faces]
        ok=(faces[:,0]!=faces[:,1]) & (faces[:,1]!=faces[:,2]) & (faces[:,0]!=faces[:,2])
        faces=faces[ok]
        colors=colors[loops[ok].ravel()]
        points=points[keep]
    else:
        colors=colors[faces.ravel()]
    tr=world(piece['matrix'])
    def bind(positions):
        local=positions@ROTATE.T
        coords=(local*UNIT)@np.asarray(tr.to_3x3()).T+np.asarray(tr.translation)
        return np.asarray(coords,dtype=np.float32)
    data=bpy.data.meshes.new(label)
    data.from_pydata(bind(points).tolist(), [], faces.tolist())
    data.update()
    if not len(data.polygons):
        raise ValueError('Empty surface '+label)
    data.polygons.foreach_set('use_smooth',[True]*len(faces))
    rgba=np.ones((len(colors),4),np.float32)
    rgba[:,:3]=colors
    attr=data.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='CORNER')
    attr.data.foreach_set('color',rgba.ravel())
    if uv is not None and mat in ('face','hair'):
        layer=data.uv_layers.new(name='Portrait' if mat=='face' else 'Growth')
        coords=uv.copy()
        if mat=='face':
            x,y,z=points.T
            shade=np.clip(-y/3.,0,1)*np.clip((8+y),0,1)
            coords[:,0]+=shade*np.exp(-.034*z*z)*(.012+z*.003)
        layer.data.foreach_set('uv',coords[faces.ravel()].ravel())
    ob=bpy.data.objects.new(label,data)
    group.objects.link(ob)
    data.materials.append(paints[mat])
    ob.parent=rig
    gp=ob.vertex_groups.new(name=name)
    gp.add(range(len(points)),1.,'REPLACE')
    mod=ob.modifiers.new('Officer • '+name,'ARMATURE')
    mod.object=rig
    if piece['shapes']:
        ob.shape_key_add(name='Basis')
        for key,src in piece['shapes'].items():
            delta=unpack(src)
            morph=ob.shape_key_add(name=key,from_mix=False)
            morph.data.foreach_set('co',bind(points+delta if piece['relative'] else delta).ravel())
            morph.value=0.
            if mat!='face':
                continue
            ink.driver(morph,'value',rig,'Blink' if key=='Squint' else key,'value*.78' if key=='Squint' else 'value')
    if mat!='lamp':
        data.materials.append(line)
        m=ob.modifiers.new('Ink thickness','SOLIDIFY')
        m.thickness=-.0014 if mat=='face' else -.00093 if mat=='hair' else -.00122
        m.offset=-1
        m.use_rim=False
        m.use_flip_normals=True
        m.material_offset=1
        m.show_in_editmode=False
    return len(faces)


def crew(asset, offset, line):
    group=bpy.data.collections.new(asset['name']+' • '+asset['role'])
    bpy.context.scene.collection.children.link(group)
    rig=rigging(asset,group,offset)
    paints={}
    masks=[]
    for ctrl,key in [('Rest','open'),('Smile','warm'),('Jaw','talk'),('Round','oh'),('Blink','shut')]:
        image=bpy.data.images.load(str(CACHE/(asset['id']+'-'+key+'.png')))
        image.name=asset['name']+' • '+ctrl
        image.alpha_mode='STRAIGHT'
        image.pack()
        masks.append((ctrl,image))
    for kind in ['cloth','face','hair','lamp']:
        paints[kind]=ink.skin(asset['id']+' • '+kind,kind,rig,masks)
    total=sum(build_surface(piece,rig,asset,group,paints,line) for piece in asset['meshes'])
    animate(rig,asset)
    print(f'{rig.name}: {len(rig.data.bones)} bones, {total} triangles')
    return rig

def camera(scene, name, at, scale, yaw=0):
    data=bpy.data.cameras.new(name)
    data.type='ORTHO'
    data.ortho_scale=scale
    ob=bpy.data.objects.new(name,data)
    scene.collection.objects.link(ob)
    ob.rotation_euler=(pi/2,0,yaw)
    ob.location=Vector(at)+ob.rotation_euler.to_matrix()@Vector((0,0,7.65))
    scene.camera=ob
    return ob


def setup():
    reset()
    scene=bpy.context.scene
    scene.name='Orihime • Earth and the Regency' if COMPANY else 'Orihime • Flight roster'
    scene.unit_settings.system='METRIC'
    scene.render.engine='CYCLES'
    scene.cycles.samples=4
    scene.cycles.use_denoising=False
    scene.cycles.max_bounces=1
    scene.cycles.transparent_max_bounces=16
    scene.render.resolution_x,scene.render.resolution_y=(3920 if COMPANY else 2240),1184
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.frame_start,scene.frame_end=1,145
    scene.timeline_markers.new('On deck' if COMPANY else 'Portrait',frame=1)
    scene.timeline_markers.new('Salute',frame=41)
    scene.timeline_markers.new('Relief',frame=73)
    scene.timeline_markers.new('At rest',frame=120)
    scene.world=bpy.data.worlds.new('Deep space')
    scene.world.color=(.007,.017,.041)
    scene.world.use_nodes=True
    bg=next(n for n in scene.world.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs[0].default_value=(.007,.017,.041,1)
    line=ink.outline()
    rigs=[]
    angle={'kaito':-.562,'mira':-.329,'reyes':-.418,'juno':-.535,'maro':-.442,
           'adeyemi':.48,'elias':.416,'vael':-.391,'ilma':-.215,'corvane':.41,'tessaly':.375}
    for i,id in enumerate(ORDER):
        asset=json.loads((CACHE/(id+'.json')).read_text(encoding='utf-8'))
        at=(i-(len(ORDER)-1)/2)*.878
        rigs.append(crew(asset,at,line))
        camera(scene,asset['name']+' • Close', (at,0,1.476),.628 if not COMPANY else .73,angle[id])
    camera(scene,'Lineup',(0,0,.866),.9225*len(ORDER))
    scene.frame_set(1)
    for rig in rigs:
        rig.select_set(False)
    bpy.context.view_layer.objects.active=rigs[0]
    for screen in bpy.data.screens:
        for a in screen.areas:
            if a.type=='VIEW_3D':
                space=a.spaces.active
                space.region_3d.view_perspective='CAMERA'
                space.region_3d.view_camera_zoom=10
                space.shading.type='MATERIAL'
                space.shading.use_scene_world=True
                space.overlay.show_overlays=False
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/FILE),compress=True)


if __name__=='__main__':
    setup()
