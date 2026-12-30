"""The Singer. One skinned space cetacean shared by the Choir films and encounter.
X points to the nose, Y is dorsal, Z points to the animal's right. Build with
node scripts/blender.ts parts singer. The source includes a looping swim take.
"""
from pathlib import Path
from math import cos, sin, pi, sqrt, atan2, exp
from functools import lru_cache
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from forms import reset, mesh, material, rgb, step, save, world, curve, Vector, bpy, TAU
from loft import Cut
from mathutils import Quaternion

reset()
scene = bpy.context.scene
scene.frame_start = 1
scene.frame_end = 145
dark = '#151833'
night = '#272553'
blue = '#414080'
aqua = '#7CD4E7'
pearl = '#F8DBBF'
warm = '#E4A865'
coral = '#F17DA8'
lemon = '#FFE8A6'

@lru_cache(None)
def paint(hexcode):
    return Vector(rgb(hexcode))

def mix(a, b, k):
    return (paint(a) if type(a)==str else a).lerp(paint(b) if type(b)==str else b, min(1,max(k,0)))

# A cage of longitudinal sections. Preserve the blunt upturned nose and fine
# caudal peduncle with shape-preserving Hermite tangents, including at the crown.
def through(rows):
    def sample(x):
        i = next((j for j in range(len(rows)-1) if x < rows[j+1][0]), len(rows)-2)
        a,b,c,d = (rows[max(0,min(j,len(rows)-1))] for j in (i-1,i,i+1,i+2))
        length = c[0]-b[0]
        t = max(0,min(1,(x-b[0])/length))
        def value(j):
            def slope(u,v):
                return (v[j]-u[j])/(v[0]-u[0]) if u!=v else 0
            def tangent(p,q):
                return 2*p*q/(p+q) if p*q>0 else 0
            m = slope(b,c)
            return b[j] + (c[j]-b[j])*t*t*(3-2*t) + length*t*(1-t)*(
                (1-t)*tangent(slope(a,b),m)-t*tangent(m,slope(c,d)))
        return tuple(value(j) for j in range(1,len(b)))
    return lru_cache(8192)(sample)

# x, width, high, low
sections = [
    (-221, 2,-1,-6),(-216,10,3,-10),(-195,10,9,-14),(-162,15,19,-18),
    (-130,23,34,-22),(-94,36,44,-29),(-57,48,47,-36),
    (-14,60,54,-42),(27,64,59,-48),(60,62,56,-51),
    (90,57,48,-50),(122,51,37,-41),(145,44,29,-30),(162,31,21,-18),
    (171,15,14,-8),(173,4,8,-1), (173.5,1.4,5,1)
]
body = through(sections)

def at(x, a, side=1, d=0):
    w, hi, lo = body(x)
    h, c = (hi-lo)*.5, (hi+lo)*.5
    return Vector((x, c+(h+d)*sin(a), side*(w+d)*cos(a)))

def chain(u, labels):
    f=max(0,min(len(labels)-1,u))
    i=min(len(labels)-2,int(f))
    return {labels[i]:1-(f-i), labels[i+1]:f-i}

spine = ['Breath']+['Spine'+str(i) for i in range(1,8)]
def axial(p):
    return chain((-p[0]+12)/32, spine)

class Painted(Cut):
    """Group a drawing layer into one draw with shared topology and skin weights."""
    def __init__(self,name):
        super().__init__(name,'#FFFFFF')
        self.dyes=[]
        self.bind=[]
    def wash(self, color, weights=axial):
        for p in self.points[len(self.dyes):]:
            c=color(p) if callable(color) else color
            self.dyes.append(paint(c) if isinstance(c,str) else c)
            self.bind.append(weights(p))
    def line(self,path,r,color,weights=axial,n=7,steps=None):
        self.tube(path,r,n,steps or 2*len(path))
        self.wash(color,weights)
    def bead(self,center,size,color,weights=axial,n=9):
        x,y,z=center
        a,b,c=size
        def sample(u,t):
            v=(t-.5)*(pi-.08)
            return x+a*sin(v), y+b*cos(v)*cos(u), z+c*cos(v)*sin(u)
        self.rings(n,max(4,int(n*.6)),sample)
        self.wash(color,weights)
    def build(self,rig):
        assert len(self.dyes)==len(self.points)==len(self.bind)
        mat=material(self.name+'_cel','#FFFFFF',0,.85)
        ob=mesh(self.name,self.points,self.faces,mat,colors=self.dyes,outward=True)
        groups={}
        for i,ws in enumerate(self.bind):
            assert abs(1-sum(ws.values()))<1e-5
            for name,w in ws.items():
                if w<=0: continue
                if name not in groups:
                    groups[name]=ob.vertex_groups.new(name=name)
                groups[name].add([i],w,'REPLACE')
        ob.parent=rig
        ob.modifiers.new('Swim','ARMATURE').object=rig
        # Vertex ink is also the native material preview in the editable source.
        bsdf=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        dye=mat.node_tree.nodes.new('ShaderNodeVertexColor')
        dye.layer_name='Ink'
        dye.location=(-490,240)
        mat.node_tree.links.new(dye.outputs['Color'],bsdf.inputs['Base Color'])
        return ob

hide=Painted('Whale')
marks=Painted('Markings')
lantern=Painted('Photophores')
eye=Painted('Eyes')

def shell(p):
    x,y,z=p
    w,top,base=body(x)
    height=(y-base)/(top-base)
    return mix(mix(night,blue,step(.32,.78,height)),'#6979B6', step(.75,1,height)*.68)

hide.rings(64,96,lambda a,t:at(-221+394.5*(1-(1-t)**1.4),a))
hide.wash(shell)

def stripe(cut,at_fn,start,end,center,radius,color,depth=.8,sub=40,span=3,weights=axial):
    def point(u,t,d):
        x=start+(end-start)*t
        r=radius(t) if callable(radius) else radius
        return at_fn(x,center(x)+r*(2*u-1),depth+d)
    cut.ribbon(span,sub,point,min(.64,depth*.75))
    cut.wash(color,weights)

def tear(t):
    return .012+.988*sin(pi*t)**.72

def flank(side):
    def panel(x,a,d): return at(x,a,side,d)
    # A broad milky throat with pleats sweeping forward to the chin.
    edge = through([(-199,-.45),(-130,-.31),(-75,-.24),(-16,-.45),(30,-.38),(63,-.22),
                    (94,-.11),(130,-.10),(151,-.083),(172,.035)])
    def seam(x): return edge(x)[0]
    marks.ribbon(22,96,lambda u,t,d:panel(-194+t*365,
        (-pi/2-.003)*(1-u)+seam(-194+t*365)*u,.91+d),.79)
    marks.wash(lambda p:mix('#897BA9','#FFE4C9',step(-.38,.21, (p[1]+12)/(body(p[0])[1]-body(p[0])[2]))))
    for j in range(1,7):
        a,b=13-j*9,167-j*2.45
        pts=[]
        for i in range(29):
            t=i/28
            x=a+(b-a)*t
            pts.append(panel(x, seam(x)-(.088+j*.163)*(1-.6*t*t),1.27))
        marks.line(pts,lambda t:.175+tear(t)*.39,'#79658A',n=5,steps=40)
    # A black line under the lip, then a thin rose-luminous lip above it.
    stripe(marks,panel,58,172,seam,lambda t:.044*tear(t),dark,1.36,40)
    stripe(lantern,panel,78,171,lambda x:seam(x)+.011,lambda t:.014*tear(t),coral,1.68,32)
    # Double crescent mask enclosing the eye. Tilt it up to read from overhead.
    brow=through([(34,.39),(65,.14),(88,.06),(116,.18),(141,.41),(165,.48)])
    def line(x): return brow(x)[0]
    stripe(marks,panel,34,165,line,lambda t:.142*tear(t),dark,.64,40,5)
    stripe(marks,panel,34,149,lambda x:line(x)+.184,lambda t:.062*tear(t),pearl,.88)
    stripe(marks,panel,40,137,lambda x:line(x)+.256,lambda t:.016*tear(t),warm,1)
    p=panel(89,.079,1.8)
    marks.bead(p,(11,6.4,3.4),dark,n=16)
    for off,r,col in [(3.3,5.7,warm),(3.75,4.5,'#153B69'),(4.24,3.45,'#52E4ED'),(4.66,2.55,dark)]:
        eye.bead(p+Vector((0,0,side*off)),(r,r*.93,.72),col,n=16)
    eye.bead(p+Vector((1.7,1.91,side*5.25)),(1.58,1.36,.58),'#FFFCEA',n=10)
    marks.line([panel(x,line(x)+.087+.031*sin(pi*(x-75)/27),1+4.55*sin(pi*(x-75)/27)) for x in range(75,103,3)],
               lambda t:.15+1.36*tear(t),dark,n=7,steps=18)
    eye.bead(p+Vector((-2.15,-1.75,side*5)),(.64,.62,.45),aqua,n=8)
    # Two flowing bands along each shoulder. The constellations sit between them.
    def current(x): return .495+.145*sin((x+21)/38)
    stripe(marks,panel,-149,125,current,lambda t:.098*tear(t),'#546FAD',.65,64)
    stripe(marks,panel,-144,112,lambda x:current(x)+.089,lambda t:.017*tear(t),aqua,.94,64)
    stripe(marks,panel,-117,48,lambda x:current(x)-.16,lambda t:.023*tear(t),warm,.8,40)
    for j in range(14):
        x=54-12.7*j
        r=2.85*(.45+.55*tear(j/14))*(1 if j%3==0 else .65)
        p=panel(x,current(x),1.07)
        lantern.bead(p,(r*1.26,r*.85,r*.9),lemon if j%3==0 else aqua,n=8)
    # Curved white brush marks and luminous stars on the back.
    for j in range(7):
        x=118-j*30
        for i in (0,1):
            a=x-7*i
            stripe(marks,panel,a-22,a+15,lambda u:.73+.66*step(a-42,a+23,u),
                   lambda t:(.043 if i==0 else .018)*tear(t), '#7AAACB' if j%3 else '#C2D3E1',.82,14,2)
    for j in range(26):
        x=140-j*10.9
        a=.95+.31*sin(j*7.51)
        r=1.04 if j%4 else 1.85
        lantern.bead(panel(x,a,.95),(r*1.37,r*.87,r*.86),lemon if j%5==0 else '#88CDEA',n=6)
    # Horns lean back away from the nose and finish in pairs of gold points.
    for j in range(3):
        x=71-j*35
        path=[panel(x,.9, -5),panel(x-8,.95, 3),panel(x-22,.97,15),panel(x-43,1.08,21-j*4)]
        hide.line(path,lambda t: .28 + (7-j)*(1-t)**.73, '#33285F',n=11,steps=14)
        marks.line([curve(path,t/10) for t in range(7,11)],
                   lambda t:.24+(7-j)*.41*(1-t)**.71,warm,n=9,steps=8)

for side in (1,-1): flank(side)

# Membranes are continuous closed sections running out from shoulder or tail.
# Each row is distance, leading and trailing x, height and half thickness.
fin_rows=[
    (42,65,-37,2,8),(58,57,-51,-3,10.8),(77,45,-66,-8,9),
    (100,31,-81,-12,7),(132,8,-89,-14,5),(150,-7,-86,-12,4),
    (178,-38,-93,-4,3),(197,-65,-111,6,2.7),(214,-93,-129,15,2.1),
    (230,-126,-144,22,1.18),(238,-147,-151,23,.55)]
fluke_rows=[
    (-2,-172,-221,-3,4),(13,-178,-229,-1,6.4),(30,-183,-235,2,7),
    (54,-198,-240,3,5),(76,-221,-254,1,3.2),(93,-244,-272,-2,2.6),
    (109,-273,-286,-3,1.52),(117,-292,-294,-1,.55)]

def fan(side,tail=False):
    tag='R' if side==1 else 'L'
    profile=through(fluke_rows if tail else fin_rows)
    lo,hi=(0,117) if tail else (42,238)
    group=(['Spine7']+['Fluke'+tag+str(i) for i in range(3)]) if tail else (
        ['Breath']+['Pectoral'+tag+str(i) for i in range(5)])
    def weights(p):
        return chain(abs(p[2])/39 if tail else (abs(p[2])-42)/39.2,group)
    def membrane(z,a,d=0):
        fore,aft,y,r=profile(z)
        x=fore+(aft-fore)*(.5-.5*cos(a))
        # The trailing edge ripples back towards the body.
        curve=sin((z-lo)/(hi-lo)*pi)
        y += curve*(cos(a)*3.65-1.5) + (r+d)*sin(a)
        return x+d*cos(a),y,(z+d*.04)*side
    hide.rings(30,50,lambda a,t:membrane(lo+(hi-lo)*t,a))
    def wash(p):
        k=(abs(p[2])-lo)/(hi-lo)
        return mix(mix('#302258','#366399',step(.16,.7,k)),'#92DEDE', step(.76,1,k))
    hide.wash(wash,weights)
    def panel(a,b,x0,x1,width,col,depth=.64,cut=marks):
        def point(u,t,d):
            z=lo+(hi-lo)*(a+(b-a)*t)
            ang=x0+(x1-x0)*t+(2*u-1)*width*tear(t)
            return membrane(z,ang,depth+d)
        cut.ribbon(8 if width>.4 else 2,28 if width>.4 else 18,point,depth*.84)
        cut.wash(col,weights)
    panel(.03,.97,.64,.88,.47,pearl,.71)
    panel(.07,.92,1.05,1.39,.09,warm,.98)
    panel(.024,.94,-1.46,-.94,.46,'#7D87CC',.82)
    panel(.05,.93,-.97,-.61,.168,'#ADADE3',.86)
    for j in range(4):
        panel(.11+.13*j,.51+.13*j,-1.75,-2.56,.074,'#716CBB')
    for j in range(6):
        # Long separated ribs that turn into a fan of feathers at the edge.
        panel(.15+.093*j,.53+.086*j,2.9,1.5,.139, '#739CCD' if j%2 else '#9089CA')
        panel(.155+.093*j,.54+.086*j,2.78,1.4,.036, '#282656',.68)
        if j%2==0:
            panel(.219+.093*j,.48+.086*j,2.65,1.78,.024, aqua,.91,lantern)
    for i in range(10):
        z = lo+(hi-lo)*(.16+i*.074)
        r=1.4 if i%4 else 2.17
        lantern.bead(membrane(z,1.39,.78),(r,r*.72,r),aqua if i%4 else lemon,weights,n=7)

for side in (-1,1):
    fan(side)
    fan(side,True)

# A swept dorsal sail and smaller spines receding down the ridge.
for j,(x,w,h) in enumerate([(-42,55,42),(11,22,18),(40,16,9),(-90,25,20),(-128,19,13),(-158,15,11)]):
    def blade(a,t):
        cx=x-.85*w*t
        b=body(x)[1]
        return cx+w*.51*(1.02-t)**1.32*cos(a), b-7+h*t+7*step(0,.39,t), .13*w*(1.04-t)**.74*sin(a)
    hide.rings(16,14,blade)
    hide.wash(lambda p:mix('#2C224D','#4A73AA',step(0,h,p[1]-body(x)[1])))
    path=[blade(0,i/12) for i in range(1,13)]
    marks.line(path,lambda t: .32+1.24*(1-t), warm if j==0 else '#7EA1C7',n=6)

# Paired filaments behind the gills, with a light at the tip. They have their
# own chain so the ebb at the tail arrives later than the twist of the torso.
def tendril(t,side):
    return (50-t*285, 10+sin(t*TAU-.36)*26+9*t, side*(58+98*t-14*sin(t*TAU)))
for side in (-1,1):
    names=['Breath']+['Feel'+('R' if side==1 else 'L')+str(i) for i in range(6)]
    def ws(p): return chain((50-p[0])/285*6,names)
    path=[tendril(i/20,side) for i in range(21)]
    hide.line(path,lambda t:3*(1-t)**2+1.25,'#6964A0',ws,n=8,steps=58)
    lantern.line([(x,y+1.23+(3-3*i/20)*(1-i/20),z) for i,(x,y,z) in enumerate(path)],
                 .55,'#68E0F4',ws,n=5,steps=42)
    for j in range(4):
        r=1.61+j*.44
        p=tendril(1-.042*(3-j),side)
        lantern.bead(p,(2*r,r,r),coral if j%2 else aqua,ws,n=9)

# The same rest axes are recovered on the client from the glTF bind pose.
bones=[('Breath',None,(35,5,0),(-4,5,0))]
for i in range(1,8):
    x=-4-32*(i-1)
    bones.append(('Spine'+str(i),spine[i-1],(x,5,0),(x-32,5,0)))
for side,tag in ((1,'R'),(-1,'L')):
    for name,count,parent,rows,start,width in (
        ('Fluke'+tag,3,'Spine7',fluke_rows,0,39),
        ('Pectoral'+tag,5,'Breath',fin_rows,42,39.2),
    ):
        profile=through(rows)
        def midpoint(t):
            z=start+width*t
            fore,aft,y,r=profile(z)
            return (fore+aft)*.5, y, z*side
        for i in range(count):
            bones.append((name+str(i),parent if i==0 else name+str(i-1),
                         midpoint(.42+i),midpoint(min(count,1.42+i))))
    for i in range(6):
        label='Feel'+tag
        bones.append((label+str(i),'Breath' if i==0 else label+str(i-1),
                     tendril((.36+i)/6,side),tendril(min(1,(1.36+i)/6),side)))
art=bpy.data.armatures.new('Cantor')
rig=bpy.data.objects.new('TheSinger',art)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
rig.show_in_front=False
art.display_type='STICK'
bpy.ops.object.mode_set(mode='EDIT')
for name,parent,a,b in bones:
    bone=art.edit_bones.new(name)
    bone.head=world(a)
    bone.tail=world(b)
    if parent: bone.parent=art.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
objects=[layer.build(rig) for layer in (hide,marks,eye,lantern)]
# In the artist's take the slow body wave takes 1.5 seconds from chest to tail.
def pose(frame):
    a=(frame-1)*TAU/72
    for name,_,_,_ in bones:
        side=1 if 'R' in name else -1
        if name=='Breath':
            qs=[((0,0,1),.038*sin(a)),((1,0,0),.083*sin(.5*a))]
        else:
            i=int(name[-1])
            if name.startswith('Spine'):
                qs=[((0,0,1),(.038+i*.018)*sin(a-i*.43)),((0,1,0),.034*sin(.5*a-i*.5))]
            elif name.startswith('Fluke'):
                qs=[((1,0,0),side*.088*sin(a-3-i*.28))]
            elif name.startswith('Pectoral'):
                qs=[((1,0,0),-side*(.16-i*.014)*sin(a-i*.52+.7))]
            else:
                qs=[((0,1,0),.085*side*sin(a-i*.74)),((0,0,1),.135*sin(a-i*.64))]
        ctrl=rig.pose.bones[name]
        axes=art.bones[name].matrix_local.to_quaternion().inverted()
        q=Quaternion()
        for axis,theta in qs:
            q=q @ Quaternion(axes @ world(axis),theta)
        ctrl.rotation_mode='QUATERNION'
        ctrl.rotation_quaternion=q
        ctrl.keyframe_insert('rotation_quaternion',frame=frame,group=name)
for frame in range(1,146,3):
    pose(frame)
rig.animation_data.action.name='The Choir | Swimming'
scene.frame_set(1)
scene.render.fps=24
for area in bpy.context.screen.areas if bpy.context.screen else []:
    if area.type!='VIEW_3D': continue
    view=area.spaces.active
    view.clip_end=4000
    view.region_3d.view_distance=660
    view.region_3d.view_location=world((-57,0,0))
    view.region_3d.view_rotation=world((-.32,-.44,-1)).to_track_quat('-Z','Y')
    view.shading.color_type='VERTEX'
print('Swim bones:',len(art.bones),'Keyed range:',scene.frame_start,scene.frame_end)
save('singer',objects+[rig],skinned=True)
