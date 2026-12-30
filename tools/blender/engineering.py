"""Cut fleet armour in game units. X is forward, Y up and Z starboard.
Keep each assembly in its pivot frame, with one mesh per finish. Join only
at load time so Blender can still select every enamel, lens and fitting.
"""
import bpy
from math import cos, sin, pi
from mathutils import Vector
from forms import material, mesh, world
from loft import Cut, block

ENAMEL = {
    'shell': '#F5ECDC', 'dove': '#BCC9D9', 'paint': '#D5373F', 'ident': '#FEF7E8',
    'alloy': '#768BA4', 'chrome': '#C2DCEF', 'navy': '#293651', 'recess': '#131D34',
    'brass': '#F9BF69', 'hazard': '#EE7951', 'glass': '#176987', 'lamp': '#84F9FF',
    'ember': '#FF7F31', 'led': '#FE3542',
}
MATERIALS = {}

def finish(kind):
    if kind not in MATERIALS:
        metal = kind in ['brass','alloy','chrome']
        MAT = material('Fleet • '+kind,ENAMEL[kind],.65 if metal else 0,.31 if metal else .59)
        MATERIALS[kind] = MAT
    return MATERIALS[kind]


def bearing(axis):
    forward=Vector(axis).normalized()
    up = Vector((0,0,1)) if abs(forward.z)<.91 else Vector((0,1,0))
    a=up.cross(forward).normalized()
    return a,forward.cross(a)


class Frame:
    def __init__(self, label, at=(0,0,0), parent=None):
        self.label=label
        self.parts={}
        self.pivot=bpy.data.objects.new('Pivot • '+label,None)
        self.pivot.empty_display_size=4
        self.pivot.empty_display_type='ARROWS'
        bpy.context.collection.objects.link(self.pivot)
        self.pivot.parent=parent and parent.pivot
        self.pivot.location=world(at)

    def cut(self,kind):
        if kind not in self.parts:
            self.parts[kind]=Cut(self.label+'_'+kind,ENAMEL[kind])
        return self.parts[kind]

    def publish(self):
        for kind,cut in self.parts.items():
            ob=mesh(cut.name,cut.points,cut.faces,finish(kind),outward=True)
            ob.data.set_sharp_from_angle(angle=pi*.221)
            ob.parent=self.pivot
            yield ob

    def plate(self,kind,polygon,at,thick,b=.45,axis='z'):
        """Extrude a polygon in the XY, XZ or YZ plane with a mitred edge.
        Polygon coordinates are relative to the part, not to the centroid.
        """
        cut=self.cut(kind)
        b=min(b,thick*.42)
        pts=[Vector(p) for p in polygon]
        inner=[]
        direction=1 if sum(p.cross(pts[(i+1)%len(pts)]) for i,p in enumerate(pts))>0 else -1
        for i,p in enumerate(pts):
            prev=(p-pts[i-1]).normalized()
            nxt=(pts[(i+1)%len(pts)]-p).normalized()
            d=(prev+nxt).normalized()*direction
            inner.append(p+Vector((-d.y,d.x))*min(b/max(.22,abs(d.dot(prev))),.38*min(
                (p-pts[i-1]).length,(pts[(i+1)%len(pts)]-p).length)))
        edges = [(-thick/2,inner),(b-thick/2,pts),(thick/2-b,pts),(thick/2,inner)] if b else [(-thick/2,pts),(thick/2,pts)]
        def vertex(a,t):
            d,shape=edges[round(t*(len(edges)-1))]
            u,v=shape[round(a*len(pts)/(2*pi))%len(pts)]
            return {'x': (at+d,u,v), 'y':(u,at+d,v), 'z':(u,v,at+d)}[axis]
        cut.rings(len(pts),len(edges)-1,vertex)

    def box(self,kind,at,size,b=.36):
        x,y,z=at
        dx,dy,dz=Vector(size)*.5
        self.plate(kind,[(x-dx,y-dy),(x+dx,y-dy),(x+dx,y+dy),(x-dx,y+dy)],z,2*dz,b)

    def drum(self,kind,p,q,r,end=None,n=12,bevel=.3):
        """Turn an axle on the line p..q with faced rims at either end."""
        a=Vector(p)
        d=Vector(q)-a
        y,z=bearing(d)
        end=r if end is None else end
        b=min(bevel,d.length*.36,r*.38,end*.38)
        off=b/d.length
        rings=[(0,r-b),(off,r),(1-off,end),(1,end-b)] if b else [(0,r),(1,end)]
        def at(theta,t):
            f,rad=rings[round(t*(len(rings)-1))]
            return a+d*f+(y*cos(theta)+z*sin(theta))*rad
        self.cut(kind).rings(n,len(rings)-1,at)

    def wire(self,kind,path,r,n=6,steps=8):
        self.cut(kind).tube(path,r,n,steps)

    def hull(self,kind,rows,n=20):
        """Rows are stations along X with half height and beam, then
        vertical & lateral offset and exponent of the section."""
        profile=block(rows)
        def at(x,a,d=0):
            y,x,z=profile(x,a,d)
            return (x,y,z)
        self.cut(kind).rings(n,len(rows)-1,lambda a,t:at(rows[round(t*(len(rows)-1))][0],a))
        return at

    def decal(self,kind,start,end,r=.48):
        self.wire(kind,[start,end],r,5,1)

    def roundel(self,x,y,z,r=5):
        """The ship's compass star with long and short points."""
        poly=[]
        for i in range(8):
            a=i*pi/4
            d=r*(.285 if i%2 else (.76 if i%4==0 else 1.12))
            poly.append((x+d*cos(a),y+d*sin(a)))
        self.plate('brass',poly,z,.52,.11)
        self.drum('ident',(x,y,z-.39),(x,y,z+.39),.75,n=6,bevel=.07)

    def copy_to_port(self,at):
        offset=Vector(world(at))-self.pivot.location
        replica=self.pivot.copy()
        replica.location+=offset
        replica.name=self.label+' • port'
        bpy.context.collection.objects.link(replica)
        for obj in list(self.pivot.children):
            if obj.type!='MESH':
                continue
            twin=obj.copy()
            twin.parent=replica
            bpy.context.collection.objects.link(twin)
        return replica
