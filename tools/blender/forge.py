"""Lathed collars, faceted blade grinds and recessed inlays."""
from math import sin,cos,pi

BOTH=(-1,1)

def shaft(f,kind,a,b,r,end=None,y=0,z=0,sides=12):
    f.drum(kind,(a,y,z),(b,y,z),r,end,n=sides,bevel=min(.22,r*.2))

def pin(f,kind,x,y,z,r,h=.68,n=10):
    f.drum(kind,(x,y,z-h/2),(x,y,z+h/2),r,n=n,bevel=min(.14,r*.21))

def medallion(f,x,y,z,r,colour='brass',stone='core',n=8):
    for sign in BOTH:
        pin(f,colour,x,y,z*sign,r,r*.5,n)
        pin(f,'coal',x,y,(z+.24*r)*sign,r*.77,r*.21,n)
        pin(f,stone,x,y,(z+.34*r)*sign,r*.53,r*.27,n)

def strip(f,kind,path,z,r=.19):
    for a,b in zip(path,path[1:]):
        f.decal(kind,(*a,z),(*b,z),r)

def spine(f,kind,stations,section):
    """Each station is x, height, beam, lift, drift. Section coordinates
    trace a bevel as fractions of height and beam."""
    def at(theta,t):
        x,h,b,y,z=stations[round(t*(len(stations)-1))]
        u,v=section[round(theta*len(section)/(2*pi))%len(section)]
        return x,y+h*u,z+b*v
    f.cut(kind).rings(len(section),len(stations)-1,at)

def grind(f,stations,back,flat,edge):
    """Pair of ridge bevels, a flat and a thin energy edge on a swept blade."""
    for kind,section in [
        (back,[(1,.08),(1,-.08),(.27,-1),(.27,1)]),
        (flat,[(.27,1),(.27,-1),(-.69,-.42),(-.69,.42)]),
        (edge,[(-.69,.42),(-.69,-.42),(-1,-.07),(-1,.07)]),
    ]:
        spine(f,kind,stations,section)

def grip(f,a,b,r,material='coal',trim='brass',start=None):
    shaft(f,material,a,b,r)
    for x in [a,b-.9]:
        shaft(f,trim,x,x+.9,r+.33)
    for i in range(int((b-a-2)/2.14)):
        x=a+1.7+i*2.14
        shaft(f,'leather' if material=='leather' else 'navy',x,x+.89,r+.085,sides=10)
    if start:
        shaft(f,trim,start-2,start+.09,r*.45,r+.23,sides=8)

def sun(f,kind,x,y,z,r,stretch=1,angle=0):
    points=[]
    for i in range(8):
        a=angle+i*pi/4
        d=r*(.24 if i%2 else 1.)
        points.append((x+d*cos(a)*stretch,y+d*sin(a)))
    f.plate(kind,points,z,.21,.041)
