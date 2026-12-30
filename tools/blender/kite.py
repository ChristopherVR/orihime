"""Kite, the rescue wing's long-range interceptor. The ejectable Petrel
capsule forms a pressure cell just forward of the wing. Positive X is the
nose. Z is across the wings. A pivot-local mesh for each enamel or alloy.
"""
from pathlib import Path
from math import cos, sin, pi
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

from forms import reset, save
from loft import Cut, block, turn

reset()
white=Cut('hull','#F5EDD6')
paint=Cut('markings','#F75726')
rim=Cut('rims','#F9BF69')
navy=Cut('bell','#1A2540')
steel=Cut('steel','#829AB0')
visor=Cut('canopy','#095470')
glint=Cut('glint','#68CBDC')
lamp=Cut('heat','#89FFF4')

def lathe(rows,cut,n=20):
    cross=block(rows)
    def at(x,a,d=0):
        h,x,z=cross(x,a,d)
        return (x,h,z)
    cut.rings(n,len(rows)-1,lambda a,t:at(rows[round(t*(len(rows)-1))][0],a))
    return at

# A broad pressure body narrows into the range finder under the nose.
body=lathe([(-35,3.1,3.42,1,0,.76),(-28,6.1,8.62,.74,0,.78),
            (-20,6.52,9.31,.74,0,.71),(-6,8.1,11.4,.91,0,.62),
            (6,7.4,9.83,.61,0,.74),(15,6.1,8.18,.21,0,.72),
            (28,3.3,5.51,-.88,0,.71),(39,2.35,2.7,-.8,0,.59),
            (48,.61,.74,-.53,0,.84)],white,28)
turn(navy,body,lambda a,v:-29+53*v+.66*cos(a),.21,.7,26,12)
for s in [-1,1]:
    def line(u,v,d):
        x=-31+v*73+sin(u*pi)*3
        return body(x,s*(-.11+u*2.21),d+.44)
    white.ribbon(15,14,line,.71)
    paint.ribbon(3,10,lambda u,v,d:body(-16+56*v,s*(.96+.44*u+.37*v),.76+d),.63)
    rim.ribbon(2,9,lambda u,v,d:body(-16+54*v,s*(.94+.046*u+.37*v),.83+d),.34)
    for i in range(5):
        navy.ribbon(2,3,lambda u,v,d:body(11.6+i*1.92+1.16*u+1.62*v,s*(1.66+.49*v),.94+d),.43)
turn(paint,body,lambda a,v:33+4.88*v,.78,1.33)
turn(navy,body,lambda a,v:37.73+2.81*v,.84,1.22)
turn(steel,body,lambda a,v:43.1+3.46*v,.46,.9)
lamp.tube([(46,-.43,0),(50,-.42,0)],.42,8,2)

glass=lathe([(-13,2,4,5,0,.94),(-9,4,5.83,7,0,.93),(-1,5,6.63,8.44,0,1),
             (6,5.09,6.43,8.11,0,.95),(13,4.32,5.27,7,0,.92),
             (19,2.1,4.05,4.44,0,.82),(24,1.11,1.76,3.53,0,.73)],visor)
for a,b,c in [(-10,5,paint),(-5.21,1.44,rim),(10,.77,steel),(18,.78,navy)]:
    turn(c,glass,lambda q,v:a+b*v,.54,.74,22,2)
for s in [-1,1]:
    for i in range(2):
        glint.ribbon(2,6,lambda u,v,d:glass(-3.41+12.85*v-1.41*u,s*(.52+.39*v+.34*i+(.23 if not i else .071)*u),d+.132),.24)
    navy.tube([(-12,6,s*4),(-5,7.4,s*6.33),(6,7.36,s*6.47),(15,5.4,5.21*s),(23,3.28,2.35*s)],.55,7,18)

# Reversed gull wings carry a white rescue cross on the safety panel.
for s in [-1,1]:
    def plane(u,v,d=0):
        x=-29-11.2*v+6.96*sin(pi*v)+(41.8-31.4*v)*u
        h=1.57-4.63*sin(v*pi*.88)+4.2*v**4+sin(pi*u)*(2.11-1.17*v)
        return (x,h+d,s*(4.7+44.31*v))
    white.ribbon(9,17,plane,1.81)
    for c,a,b,h in [(navy,.841,.158,.11),(rim,.778,.077,.19),(paint,.046,.157,.17)]:
        c.ribbon(3,16,lambda u,v,d:plane(a+b*u,v,d+h),.38)
    paint.ribbon(9,7,lambda u,v,d:plane(u,.57+.39*v,d+.26),.4)
    for w,l in [(.284,.038),(.089,.104)]:
        white.ribbon(7,3,lambda u,v,d:plane(.52+(u*2-1)*w,.74+(v*2-1)*l,.49+d+l),.34)
    for i in range(3):
        navy.ribbon(6,1,lambda u,v,d:plane(.13+u*.41,.86+v*.021+i*.034,d+.54),.38)
    # Pod pylons, ceramics and two-stage ion bells.
    z=s*14.1
    pod=lathe([(-35,4.37,5.26,0,z,.84),(-31.4,6.09,5.88,.22,z,.77),
       (-25,6.4,6.51,.36,z,.72),(-9,5.91,6.15,.61,z,.68),
       (6,4.25,4.83,.7,z,.69),(9.76,3.66,4.17,.71,z,.75)],navy)
    for c,a,b,h in [(steel,-34,7,.38),(paint,-28,7,.58),(rim,-21.5,.86,.62),
                    (white,-20.71,23,.42),(paint,2.1,4,.53),(steel,8.42,1.43,.42)]:
        turn(c,pod,lambda q,v:a+b*v,h,.74,22,4)
    for i in range(3):
        navy.ribbon(5,1,lambda u,v,d:pod(-17.76+1.34*v+3.1*i,(u-.5)*1.67,.53+d),.41)
    for i in range(10):
        steel.ribbon(2,4,lambda u,v,d:pod(-34.75+5.14*v,pi*(.2*i+.13*u),.74+d),.46)
    lamp.rings(18,1,lambda a,v:(-35.01-v,3.64*cos(a),z+4.21*sin(a)))
    # Aft stabilisers cant outwards away from the wing root.
    def fin(u,v,d):
        return (-30.7-6.3*v+u*(19-10*v),3.57+v*14.5-d*.39,z+s*(v*7.46+d))
    paint.ribbon(4,4,fin,.97)
    navy.ribbon(2,4,lambda u,v,d:fin(.74+.26*u,v,d+.12),.4)
    white.ribbon(2,2,lambda u,v,d:fin(u,.65+.137*v,.19+d),.37)
    lamp.tube([(-36.88,18.2,21.56*s),(-32.77,18.2,21.56*s)],.41,6,3)
    # Outboard weapons near the leading edges leave the nacelles clear.
    for c,a,b,d in [(navy,-35,-15,1.97),(steel,-16,-6,1.14),(lamp,-7.5,-5.65,1.22)]:
        c.tube([(a,-3.1,34*s),(b,-3.1,34*s)],d,8,2)
    lamp.tube([(-40.43,4.36,49*s),(-30.31,4.36,49*s)],.76,6,4)

pieces=[c.finish() for c in [white,paint,rim,navy,steel,visor,glint,lamp]]
save('kite',pieces)
