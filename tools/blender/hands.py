"""Cinematic gloves. The left hand rests palm down along +X. Index is on
the +Z edge. Skin the heel into the sleeve, and let the metacarpals carry
the webs. Each finger, including its pad, shares a ring with the palm.
The little red and gold and ivory gloves all use the same tailoring.
"""
from pathlib import Path
from math import sin, cos, pi, sqrt
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))

from forms import reset, step, world, mesh, material, save, bpy, bmesh
from mathutils import Quaternion

reset()
scene = bpy.context.scene
scene.frame_end = 99
P, F, WEIGHT, INK = [], [], [], []
bones = [('Palm',None,(0,0,0),(5.97,0,0)),('Sleeve','Palm',(0,0,0),(-3,0,0))]


def v(p, weights, light=1., stitch=0., digit=0.):
    P.append(p)
    WEIGHT.append([(name,w) for name,w in weights if w > .0001])
    # Paint travels with the joint. The last two channels are the inset
    # along the side seam and a coordinate through a pair of knuckles.
    INK.append((light,stitch,digit))
    return len(P)-1


def bridge(a,b,skip=()):
    assert len(a)==len(b)
    for i in range(len(a)):
        if i not in skip:
            F.append((a[i-1],a[i],b[i],b[i-1]))


def rim(top,low,left,right):
    return top+[right]+list(reversed(low))+[left]


def split(a,b,t):
    return [(a,1-t),(b,t)]


# Four different interdigital notches. The second knuckle stands slightly
# higher and farther forward than the index. The little finger sits low.
edges = (3.16,1.48,-.16,-1.72,-3.11)
names = ('Index','Middle','Ring','Little')
length = (6.32,6.93,6.48,5.03)
base = (6.28,6.47,6.24,5.66)
roots = (.18,.222,.09,-.16)
centers = [(p+q)*.5 for p,q in zip(edges,edges[1:])]
widths = [.5*(p-q) for p,q in zip(edges,edges[1:])]
cuts = (6.14,6.44,6.39,5.946,5.41)
rows = [
    # x    palm half span  center   dorsal  palmar
    (-3.7,2.31,.07,1.86,1.89),(-2.1,2.24,.05,1.794,1.873),
    (-.69,2.17,.063,1.69,1.74),(.12,2.16,.036,1.604,1.72),
    (.53,2.29,.071,1.59,1.78),(1.29,2.44,.116,1.624,1.828),
    (2.35,2.66,.143,1.601,1.85),(3.48,2.88,.19,1.48,1.82),
    (4.29,3.03,.22,1.368,1.73),(5.06,3.15,.184,1.323,1.64),
    (5.68,3.19,.12,1.291,1.53),(6.2,3.16,.06,1.167,1.412),
]
thumb_top,thumb_low=[],[]
for i,(x,w,c,h,g) in enumerate(rows):
    top,low=[],[]
    m=step(3.49,6.18,x)
    for j in range(17):
        f=min(j//4,3)
        t=j/4-f
        edge=edges[f]*(1-t)+t*edges[f+1]
        q=edge/3.16
        knuckle=sin(pi*t)**2
        # Side-to-side arch with a shallow depression between the thumb
        # pad and the heel. Broader, flatter dorsal plane above it.
        z=w*q*(1.095-.095*q*q)
        z+=(edge-z)*m
        cr=step(.1,-3,x)
        arch=sqrt(1.-(.64+.264*cr)*q*q)
        ridge=(.15*q-.112*q*q)*(1-cr)
        thenar=step(.03,.68,q)*step(-1,2,x)*(1-m)
        pad=step(.13,.8,-q)*step(-1,2,x)*(1-m)
        back=c+ridge+h*arch+(.16*knuckle-.078)*m
        front=c+ridge-g*arch-.378*thenar-.34*pad+.271*step(0,3.4,x)*(1-m)
        shift=(cuts[f]*(1-t)+t*cuts[f+1]-6.2)*m
        xx=x+shift+.31*m*knuckle
        weights=split('Palm','Sleeve',step(1.53,-1.53,x))
        if i>=9:
            a=.556*step(4.78,6.29,x)*(.56+.44*knuckle)
            weights=split('Palm',names[f]+'1',a)
            if t==0 and f>0:
                weights=[('Palm',1-a),(names[f-1]+'1',.5*a),(names[f]+'1',.5*a)]
        if 4<=i<=8 and j<=2:
            weights=split('Palm','Thumb1',.49*(1-j/2.)*(.44+.56*sin((i-4)*pi/4)))
        top.append(v((xx,back,z),weights,.92+.061*knuckle,.09*m*(1-knuckle)))
        low.append(v((xx-.108*m,front,z),weights,.837+.064*abs(q)))
    left=v((x+m*(cuts[0]-6.2),c-.061,w*1.046),
           split('Palm','Thumb1',.34) if i in (4,8) else split('Palm','Sleeve',step(1.53,-1.53,x)),.824,.82)
    right=v((x+m*(cuts[4]-6.2),c-.077,w*-1.035),split('Palm','Sleeve',step(1.53,-1.53,x)),.851,.88)
    if 4<=i<=8:
        thumb_top.append(top[0])
        thumb_low.append(low[0])
        if i==4: first=left
        if i==8: last=left
    ring=rim(top,low,left,right)
    if i:
        bridge(prev,ring,(0,len(ring)-1) if 5<=i<=8 else ())
    else:
        F.append(tuple(ring))
    prev=ring

# One junction between each pair of fingers, shared by both neighbouring
# tubes. Set the web further down the palm than the knuckle peaks.
joins=[left]
for j in range(1,4):
    joins.append(v((cuts[j]-.17,-.229,edges[j]),
        [('Palm',.54),(names[j-1]+'1',.23),(names[j]+'1',.23)],.53,.96))
joins.append(right)


def phalanx(path,ring,width,at,weight):
    # Four points either side of the crown, then a single inside seam.
    angles=(31,63,90,117,149,180,211,243,270,297,329,360)
    for t,r,hy,hz in path:
        nxt=[]
        for a in angles:
            angle=a*pi/180
            high=sin(angle)
            u=cos(angle)
            y=high*r*width*hy
            z=u*r*width*hz
            p=at(t,y,z)
            shade=.912+.068*high-.127*step(.031,.48,-high)*step(.27,.77,r)
            stitch=step(.89,.999,abs(u))*(1-step(.945,1,t))
            nxt.append(v(p,weight(t),shade,stitch,t))
        bridge(ring,nxt)
        ring=nxt
    F.append(tuple(ring))


# Soft pads and a small change of girth above and below each joint.
profile=[
    (.112,1.007,1.16,1),(.192,.984,1.088,1),(.331,.913,1.076,.98),
    (.399,.975,1.052,.97),(.459,1.016,1.098,1),(.506,.96,1.041,.99),
    (.604,.86,1.016,1.02),(.685,.87,1.04,.997),(.745,.91,1.044,1),
    (.799,.834,1.035,.99),(.893,.788,1.074,1.01),(.936,.714,.939,.96),
    (.976,.523,.844,.97),(.997,.246,.762,.88),
]
for j,name in enumerate(names):
    start,z0=base[j],centers[j]
    def at(t,dy=0,dz=0):
        arch=roots[j]-.122*t+.133*sin(t*3.18)
        return start+length[j]*t, arch+dy, z0+dz
    def weight(t):
        if t<.24: return split('Palm',name+'1',step(-.066,.181,t))
        if t<.604: return split(name+'1',name+'2',step(.31,.595,t))
        return split(name+'2',name+'3',step(.609,.868,t))
    for q,(a,b) in enumerate(zip((0,.458,.739),(.458,.739,1.))):
        bones.append((name+str(q+1),name+str(q) if q else 'Palm',at(a),at(b)))
    group=slice(j*4,j*4+5)
    hub=rim(top[group],low[group],joins[j],joins[j+1])
    phalanx(profile,hub,widths[j]*1.014,at,weight)

thumb_root=rim(thumb_top,thumb_low,first,last)
thumb_profile=[
    (.29,1.36,1.03,1.17),(.396,1.22,1.04,1.1),(.457,1.165,1,1.04),
    (.516,1.118,1.042,1),(.616,.979,1.06,.99),(.687,1.007,1.04,1),
    (.729,1.054,1.04,1),(.77,.961,1.056,1),(.853,.933,1.02,1),
    (.926,.851,.967,1.01),(.966,.694,.904,.958),(.997,.304,.804,.912),
]
def thumb(t,dy=0,dz=0):
    theta=(1-step(.193,.776,t))*1.244+.117
    return (1.1+6.75*t-dz*sin(theta),-.13-.82*t+dy,
            1.63+4.05*sin(t*1.63)+dz*cos(theta))


def opposition(t):
    if t<.34: return split('Palm','Thumb1',step(.087,.334,t))
    if t<.552: return split('Thumb1','Thumb2',step(.332,.566,t))
    return split('Thumb2','Thumb3',step(.607,.829,t))


for q,(a,b) in enumerate(zip((0,.447,.721),(.447,.721,1.))):
    bones.append(('Thumb'+str(q+1),'Thumb'+str(q) if q else 'Palm',thumb(a),thumb(b)))
phalanx(thumb_profile,thumb_root,1,thumb,opposition)

glove=mesh('Glove',P,F,material('Glacé','#F0DEB4'),colors=INK,outward=True)
# Subdivision interpolates the skin weights through all three webs.
groups={name:glove.vertex_groups.new(name=name) for name,*_ in bones}
for j,weights in enumerate(WEIGHT):
    for name,w in weights: groups[name].add([j],w,'REPLACE')
bpy.context.view_layer.objects.active=glove
glove.select_set(True)
sub=glove.modifiers.new(name='Cut',type='SUBSURF')
sub.levels=1
bpy.ops.object.modifier_apply(modifier=sub.name)
bm=bmesh.new()
bm.from_mesh(glove.data)
bmesh.ops.delete(bm,geom=[p for p in bm.verts if not p.link_edges],context='VERTS')
assert all(edge.is_manifold for edge in bm.edges)
assert len(bm.verts)-len(bm.edges)+len(bm.faces)==2
bm.to_mesh(glove.data)
bm.free()
bpy.ops.object.vertex_group_limit_total(limit=4,group_select_mode='ALL')
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
art=bpy.data.armatures.new('Glove fitting')
rig=bpy.data.objects.new('The hand',art)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
rig.show_in_front=True
art.display_type='STICK'
bpy.ops.object.mode_set(mode='EDIT')
for name,parent,a,b in bones:
    bone=art.edit_bones.new(name)
    bone.head=world(a)
    bone.tail=world(b)
    if parent: bone.parent=art.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
mod=glove.modifiers.new(name='Fitting',type='ARMATURE')
mod.object=rig
glove.parent=rig

# Preview take. The same rests are the local axes used by the game's
# animator. All three joints have separate keys for fine adjustments.
for frame,fold,fan in ((1,0,.7),(21,.14,.31),(54,1,0),(71,.74,0),(99,0,.7)):
    for name,_,_,_ in bones:
        if name in ('Palm','Sleeve'): continue
        digit,i=name[:-1],int(name[-1])-1
        if digit=='Thumb':
            angles=[(1.17*fold,.41*fold,-.53*fold),(0,.39*fold,-.42*fold),(0,.36*fold,-.13*fold)][i]
        else:
            angles=(0,(names.index(digit)-1.5)*fan*.132 if not i else 0,(-.52,-1.053,-1.07)[i]*fold)
        ctrl=rig.pose.bones[name]
        axes=art.bones[name].matrix_local.to_quaternion().inverted()
        q=Quaternion()
        for angle,axis in zip(angles,[(1,0,0),(0,1,0),(0,0,1)]):
            q=q @ Quaternion(axes @ world(axis),angle)
        ctrl.rotation_mode='QUATERNION'
        ctrl.rotation_quaternion=q
        ctrl.keyframe_insert('rotation_quaternion',frame=frame,group=name)
rig.animation_data.action.name='Regulator | Closing the hand'
scene.frame_set(1)
for area in bpy.context.screen.areas if bpy.context.screen else []:
    if area.type!='VIEW_3D': continue
    view=area.spaces.active
    view.region_3d.view_distance=17
    view.region_3d.view_location=world((5.1,0,0))
    view.region_3d.view_rotation=world((-.33,-1,-.34)).to_track_quat('-Z','Y')
print('Bones:',len(art.bones),'Glove:',len(glove.data.vertices),'vertices')
save('hands',[glove,rig],skinned=True)
