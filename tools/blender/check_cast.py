"""Reopen the packed .blend without depending on the browser. Validate its
armatures and the sampled motion against the captured game transforms.
"""
import json
import sys
import os
from pathlib import Path
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rig import SOURCE, ROOT, CACHE, ORDER, FILE, COMPANY, world


def review():
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE/FILE),load_ui=False)
    scene=bpy.context.scene
    worst=0
    for id in ORDER:
        asset=json.loads((CACHE/(id+'.json')).read_text(encoding='utf-8'))
        rig=bpy.data.objects[asset['name']]
        assert rig.type=='ARMATURE' and len(rig.data.bones)==len(asset['bones'])
        assert rig.animation_data.action
        for ob in rig.children:
            if ob.type!='MESH':
                continue
            assert ob.modifiers[0].object==rig
            assert len(ob.vertex_groups)==1
            assert ob.vertex_groups[0].name in rig.data.bones
            assert ob.data.color_attributes
        if id=='tessaly':
            wind=bpy.data.objects[id+' • Hair'].data.shape_keys.key_blocks
            assert list(wind.keys())==['Basis','Lift','Wake']
            assert not wind['Lift'].value and not wind['Wake'].value
        face=bpy.data.objects[id+' • Face']
        keys=face.data.shape_keys.key_blocks
        for frame in [1,24,43,66,93,125,145]:
            scene.frame_set(frame)
            sample=asset['motion'][frame-1]
            for bone,expected in zip(asset['bones'],sample['joints']):
                b=rig.pose.bones[bone['name']]
                p=world(expected).translation
                delta=(p-b.head).length
                worst=max(worst,delta)
                if delta>.003:
                    raise ValueError(f"{asset['name']} {b.name} drifted {delta*1000:.1f}mm on {frame}")
            for name,reference in zip(['Squint','Jaw','Round','Smile'],sample['expression']):
                target=reference*.78 if name=='Squint' else reference
                if abs(keys[name].value-target)>.003:
                    raise ValueError(f'{id} on {frame} lost {name} ({keys[name].value} vs {target})')
        print(id, 'pose and facial keys passed')
    images=[im for im in bpy.data.images if im.packed_file]
    assert len(images)==len(ORDER)*5, f'{len(images)} packed expressions'
    print(f'{len(images)} packed masks, worst pivot error {worst*1000:.3f}mm')
    dest=ROOT/'shots'
    dest.mkdir(exist_ok=True)
    scene.render.resolution_percentage=int(os.getenv('CAST_SCALE','65'))
    scene.cycles.samples=int(os.getenv('CAST_SAMPLES','3'))
    scene.render.threads_mode='FIXED'
    scene.render.threads=8
    def expose(tag,frame):
        scene.frame_set(frame)
        scene.render.filepath=str(dest/(('bridge-' if COMPANY else 'cast-')+tag+'.png'))
        bpy.ops.render.render(write_still=True)
    expose('lineup',1)
    expose('salute',68)
    if os.getenv('CAST_CLOSE'):
        scene.render.resolution_x=1550
        scene.render.resolution_y=1450
        for rig in [o for o in scene.objects if o.type=='ARMATURE']:
            if rig.name+' • Close' in bpy.data.objects:
                for group in scene.collection.children:
                    group.hide_render=rig.name not in group.objects
                scene.camera=bpy.data.objects[rig.name+' • Close']
                expose(rig.name.split()[-1].lower(),1)


if __name__=='__main__':
    review()
