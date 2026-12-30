"""Closed cross sections, bevelled strips and swept rails."""
from math import cos, sin, copysign
from forms import material, curve, mesh, Vector, TAU


def spow(x, power):
    return copysign(abs(x)**power,x)


class Cut:
    def __init__(self, name, pigment):
        self.name = name
        self.color = pigment
        self.points = []
        self.faces = []

    def rings(self, count, steps, at, closed=True):
        start = len(self.points)
        for j in range(steps+1):
            for i in range(count):
                self.points.append(at(i/count*TAU, j/steps))
                if j:
                    a = start+(j-1)*count+i
                    b = start+(j-1)*count+(i+1)%count
                    self.faces.append((a,b,b+count,a+count))
        end = start+steps*count
        if closed:
            self.faces.append(tuple(reversed(range(start,start+count))))
            self.faces.append(tuple(range(end,end+count)))

    def ribbon(self, count, steps, at, depth):
        """A closed narrow panel with bevelled edges around a curved form."""
        first = len(self.points)
        for k in [0,1]:
            for j in range(steps+1):
                for i in range(count+1):
                    x,y,z = at(i/count,j/steps,-depth*k)
                    self.points.append((x,y,z))
                    if i*j:
                        a = len(self.points)-1
                        self.faces.append((a-2-count,a-1-count,a,a-1))
        n = (count+1)*(steps+1)
        loop = (list(range(count+1)) + [j*(count+1)+count for j in range(1,steps)] +
                list(range(n-1,n-count-2,-1)) + [j*(count+1) for j in range(steps-1,0,-1)])
        for x,y in zip(loop,loop[1:]+loop[:1]):
            a,b = first+x,first+y
            self.faces.append((a,b,b+n,a+n))

    def tube(self, path, r, n=6, steps=12):
        pts = [Vector(p) for p in path]
        def at(a,t):
            p = curve(pts,t)
            axis = (curve(pts,t+.001)-curve(pts,t-.001)).normalized()
            across = axis.cross(Vector((0,1,.01)) if abs(axis.y)<.8 else Vector((1,0,0))).normalized()
            radial = across.cross(axis)
            radius = r(t) if callable(r) else r
            return p+radius*(across*cos(a)+radial*sin(a))
        self.rings(n,steps,at)

    def finish(self):
        return mesh(self.name, self.points, self.faces,
                    material(self.name+'_cloth', self.color, .73 if self.color=='#F9BF69' else 0),
                    outward=True)


def block(rows, crease=lambda a,h: 0):
    """y, forward radius, width, centre x, centre z, roundness."""
    def at(y,a,d=0):
        i = 0
        while i+2<len(rows) and y>rows[i+1][0]:
            i += 1
        t = min(1,max(0,(y-rows[i][0])/(rows[i+1][0]-rows[i][0])))
        rx,rz,x,z,s = [rows[i][k]*(1-t)+rows[i+1][k]*t for k in range(1,6)]
        c = crease(a,y) + d
        return (x+(rx+c)*spow(cos(a),s), y, z+(rz+c)*spow(sin(a),s))
    def build(cut,n):
        def body(a,t):
            return at(rows[round(t*(len(rows)-1))][0],a)
        cut.rings(n,len(rows)-1,body)
    at.build = build
    return at


def turn(cut, at, path, d, into=.38, count=28, steps=1):
    """A turned hem / cuff. Cross it from the inside, then close the fold."""
    corner = min(.15,into*.4)
    stages = [(0,d-into),(.018,d-corner)]
    stages += [(.073+.857*j/steps,d) for j in range(steps+1)]
    stages += [(.98,d-corner*.52),(1,d-into+.01)]
    def point(a,t):
        u,offset = stages[round(t*(len(stages)-1))]
        return at(path(a,u),a,offset)
    cut.rings(count,len(stages)-1,point,False)
    start = len(cut.points)-count*len(stages)
    for i in range(count):
        x,y = start+i,start+(i+1)%count
        cut.faces.append((x,y,y+count*(len(stages)-1),x+count*(len(stages)-1)))
