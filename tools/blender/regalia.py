"""Enamel and bronze. The ranks of the Regency wear the same three-part
sun at the throat, on layered wing-shaped epaulettes and on their ships.
"""
from math import sin, cos, pi
from loft import Cut, block, turn
from tailoring import MIDNIGHT, GOLD

def court():
    body = Cut('enamel', '#70243E')
    line = Cut('filigree', GOLD)
    under = Cut('rimShadow', '#29172D')
    feather = Cut('vanes', '#952949')
    edge = Cut('featherEdge', GOLD)
    iron = Cut('lamellar', '#777784')
    black = Cut('lamellarTrim', MIDNIGHT)
    jewel = Cut('sunstone','#F36C54')

    # Relief over the right shoulder. Ridges face up and out.
    guard = block([
        (-4.37,5.12,5.32,0,.24,.86),(-3.26,5.98,5.84,0,.46,.84),
        (-2,6.38,5.87,.24,.5,.79),(1.5,6.48,6.29,.07,.28,.86),
        (3.26,6.23,6.25,-.14,.22,.85),(4.87,5.64,6.68,-.41,.31,.78),
        (6.42,4.37,6.43,-.62,.68,.8),(7.23,3.11,5.77,-.64,1.04,.82),
        (7.7,1.94,4.42,-.57,1.36,.81),(7.98,.81,2.66,-.29,1.07,.82)])
    guard.build(body,30)
    ridge = lambda a:-2.81+.79*cos(2*a)+.62*cos(a)
    turn(under,guard,lambda a,t:ridge(a)-.45+t*1.34,.36,.64)
    turn(line,guard,lambda a,t:ridge(a)+.16+.48*t,.54,.42)
    # The captain's enamel has two inset channels. The shadow under each
    # raised edge keeps the relief readable in the ship's red alert lighting.
    for p in [1,-1]:
        a = lambda v:pi/2+p*(.45+.75*v)
        for c,w,d in [(under,.159,.16),(line,.059,.29)]:
            c.ribbon(3,9,lambda u,v,z:guard(-2.94+10.15*v,a(v)+w*(u-.5),d+z),.34)
    for p in [0,pi]:
        # Embossed bicolour crescent by the clasp.
        for c,low,high,wide,d in [(under,-1,6.17,2.89,.21),(line,-.73,5.91,2.64,.34),(jewel,.53,4.93,1.71,.48)]:
            def inset(u,v,z):
                y = low + (high-low)*v
                t = wide*(1-.96*abs(2*v-1))*(u-.5)*.36
                return guard(y,p+t+.04,d+z+.27*(1-abs(2*u-1)))
            c.ribbon(4,4,inset,.38)
    # One long and two overlapping short fins. The backing extends beyond
    # each painted blade, giving a continuous gold cut edge from behind.
    for i in range(3):
        for c,lip,depth in [(edge,0,.88),(feather,.067,.27)]:
            def vane(u,v,d):
                v = (1-lip*1.28)*v+lip*.32
                w=(2*u-1)*(1-.47*v-.51*v**3)*(1-lip*2)
                x=-.15+w*(4.08-.36*i)-v**2*3.79
                y=4.55-2.97*i+(.95+.51*i)*sin(v*pi)+v*v*(6.42-2.82*i)
                y+= (1-abs(w))*.71+d+.98*(.88-depth)
                z=2.31+v*(11.24-.86*i)
                return (x,y,z)
            c.ribbon(8,11,vane,depth)

    # Corvane has a heavier segmented, downward-curving guard.
    for i in range(3):
        for c,base,h,extra in [(iron,0,3.38,0),(black,0,.43,.13),(line,.51,.29,.19)]:
            def plate(u,v,d):
                a = (u-.5)*2.96 + pi/2
                y = .8-2.24*i+base+h*v-2.13*sin(a)
                return guard(y,a,1.19-i*.32+d+extra)
            c.ribbon(12,3,plate,.61)
    return [c.finish() for c in [body,line,under,feather,edge,iron,black,jewel]]
