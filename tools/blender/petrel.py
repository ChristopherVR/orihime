"""Petrel, a one-seat rescue capsule. Positive X is the window side."""
from pathlib import Path
from math import sin, cos, pi
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))

from forms import reset, save
from loft import Cut, turn, block

reset()
shell = Cut('ceramic','#F9EDDA')
signal = Cut('safety','#F45A26')
rubber = Cut('seals','#172039')
steel = Cut('aluminium','#8795AB')
window = Cut('glazing','#147990')
blue = Cut('reflection','#77D8DF')
light = Cut('diodes','#67FFF1')
gold = Cut('gilt','#F9BF69')
marker = Cut('locator','#FF6941')

# One heat shield, broad impact shoulders and a narrow docking collar.
body = block([(-42,19,18,-3,0,.76),(-39,27,25,-3,0,.82),(-34,29,27,-3,0,.85),
              (-21,28.5,26.5,-2,0,.85),(-12,29,26,-1,0,.81),
              (-7,30,25,0,0,.8),(8,30,23.4,-.4,0,.83),(17,28,22,-1,0,.86),
              (26,24,20,-2,0,.92),(33,18,17,-3,0,.98),(37,13.2,13.2,-4,0,1)])
body.build(rubber,32)
turn(shell,body,lambda a,t:-33+67*t,1.13,1.6,36,20)
# Rounded windscreen with a three-piece seal. In profile the upper panel
# leans back to let a pilot look up towards the approaching rescue craft.
def visor(cut, pad, d):
    def at(u,v,depth):
        a=(u-.5)*2*(.71+.015*pad)*(.84+.21*sin(v*pi))
        h=1-pad+v*(25.8+2*pad)+(1-2*v)*(2*u-1)**4*5.6
        return body(h,a,d+depth+sin(v*pi)*3.22)
    cut.ribbon(22,12,at,1.34)
    return at

visor(signal,5.7,1.98)
visor(steel,3.1,2.54)
visor(rubber,2.4,3.11)
glass = visor(window,.61,3.7)
blue.ribbon(3,10,lambda u,v,d:glass(.17+.23*v+u*.079,.13+.77*v,d+.26),.48)
blue.ribbon(1,9,lambda u,v,d:glass(.29+.15*v+u*.019,.39+.49*v,d+.27),.46)
for i in range(3):
    window.ribbon(5,1,lambda u,v,d:body(-30+v*9.6,pi+(i-1)*.46+(u-.5)*.37,d+1.43),.52)
# Orange ring, alternating clasps and the large double-sided rescue cross.
turn(signal,body,lambda a,t:-28.5+t*21.6,1.61,1.24,36,7)
turn(rubber,body,lambda a,t:-33.4+t*3.02,2.18,1.31,36)
turn(steel,body,lambda a,t:-35.62+t*2.32,2.49,1.61)
turn(signal,body,lambda a,t:28.44+t*6.1,1.82,1.82)
turn(steel,body,lambda a,t:34.18+t*2.23,1.67,2.19)
for a in (0,pi,-pi/2,pi/2):
    for angle,h in [(.114,8.79),(.37,2.79)]:
        shell.ribbon(8,4,lambda u,v,d:body(-17.6+(2*v-1)*h,a+(2*u-1)*angle,d+2.09),.81)
    for side in [-1,1]:
        rubber.ribbon(4,6,lambda u,v,d:body(-33.62+v*27,a+side*(.64+u*.17),d+1.88),.86)
        gold.ribbon(3,4,lambda u,v,d:body(-26.77+v*12,a+side*(.67+u*.11),d+2.09),.34)
    light.ribbon(6,2,lambda u,v,d:body(-32.51+v*1.2,a+(u-.5)*.62,d+2.52),.57)
# The side shields extend below the bell. Connecting the rails to the
# backing plate keeps them readable when the capsule rolls in free fall.
for side in [-1,1]:
    for x in [-14,9]:
        steel.tube([(x,-32,23*side),(x,-26,31*side),(x,5,29*side),(x,17,22*side),(x,19,18*side)],1.49,8,14)
        rubber.tube([(x,-22,31*side),(x,-10,31*side),(x,5,29*side)],1.92,8,8)
    shell.ribbon(5,9,lambda u,v,d:body(-4+v*26,side*(1.06+.91*u),d+1.76),1.7)
    for i in range(3):
        rubber.ribbon(5,2,lambda u,v,d:body(.36+i*3.12+1.67*v,side*(1.37+.45*u),d+1.94),.45)
    light.ribbon(6,2,lambda u,v,d:body(12.31+v*2.1,side*(1.18+.61*u),d+2.26),1.09)
    for r,base,h,c in [(7,-47,6.71,rubber),(6,-43,7.58,steel),(6.6,-40,5.59,signal),(5,-48,1.58,light)]:
        c.rings(12,2,lambda a,t:(-3.31+(r-t)*cos(a),base+t*h,side*14+(r-t)*sin(a)))
    signal.tube([(-18,-30,13*side),(-23,-40,20*side),(-26,-44,26*side)],2.46,7,6)
    rubber.tube([(-23,-44,24*side),(-26,-44,27*side),(-28,-44,28*side)],3.25,8,4)
# A stowed winch eye and two redundant aerials.
for r,h,y,c in [(13.4,3.5,36,rubber),(10.1,1.46,39.2,steel),(6.71,1.2,40.32,light)]:
    c.rings(24,2,lambda a,t:(-4+r*cos(a),y+h*t,r*sin(a)))
for d in [-1,1]:
    x,z,h=-9,d*10,10 if d<0 else 18
    steel.tube([(x,35,z),(x-1.1,38+h,z)],.64,6,4)
    gold.tube([(x,35,z),(x-.44,42,z)],1.57,7,4)
    marker.tube([(x-1,36+h,z),(x-1.12,40+h,z)],1.36,8,4)
save('petrel',[o.finish() for o in [shell,signal,rubber,steel,window,blue,light,gold,marker]])
