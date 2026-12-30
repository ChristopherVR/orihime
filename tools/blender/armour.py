"""Flight harness, articulated armour and marine overplates.
The gimbal, arm ring and shoulder hood are separate castings. The pivots
are shared with tailoring.py, so the plates follow the same joint limits.
"""
from math import cos, sin, pi
from loft import Cut, block, turn
from tailoring import MIDNIGHT, TRIM, GOLD

SILVER = '#C2C8DA'
LIGHT = '#86F6FF'


def shoulder():
    shell = Cut('pauldron', SILVER)
    rim = Cut('shoulderGasket', MIDNIGHT)
    stripe = Cut('shoulderTrim', TRIM)
    bead = Cut('shoulderEdge', GOLD)
    patch = Cut('shoulderInsignia','#fff2de')
    # The sleeve is asymmetric. The high point sits on the inner edge.
    cap = block([
        (-8,5.63,5.22,.04,.19,.96),(-6.8,5.94,5.62,.09,.16,.93),
        (-3.72,6.12,5.81,.06,.21,.95),(-.42,6.48,6.33,.02,.12,.96),
        (1.81,6.31,5.91,-.06,.12,.95),(4.33,5.77,5.31,-.29,-.26,.96),
        (6.24,4.86,4.49,-.56,-1.08,.97),(6.91,3.74,3.55,-.56,-1.21,.98),
        (7.47,2.73,2.52,-.56,-1.21,1),(7.72,.88,.77,-.53,-1.21,1)])
    cap.build(shell,28)
    base = lambda a: -6.24 + .27*cos(2*a) + .72*cos(a+.12)
    turn(rim,cap,lambda a,t:base(a)-.49+t*1.31,.29,.83)
    turn(stripe,cap,lambda a,t:base(a)+.38+t*1.22,.43,.55)
    turn(bead,cap,lambda a,t:base(a)+1.58+.22*t,.45,.41)
    for s in [-1,1]:
        # Recess on either side of the unit patch. Polished edges stop
        # before the joints so the dark textile shows during a reach.
        edge = lambda v: pi*.5 + s*(.63+.46*v)
        rim.ribbon(2,10,lambda u,v,d:cap(-3.4+9.5*v,edge(v)+.044*u,d+.12),.26)
        stripe.ribbon(4,7,lambda u,v,d:cap(-2.7+6.4*v,edge(v)+s*(.12+.42*u),d+.14),.29)
        bead.ribbon(2,7,lambda u,v,d:cap(-2.7+6.4*v,edge(v)+s*(.5+.04*u),d+.18),.26)
        for i in range(3):
            rim.ribbon(2,3,lambda u,v,d:cap(-2.2+i*.83+.45*v+.39*u,
                edge(.18+i*.108)+s*(.15+.22*u),d+.24),.23)
    # Compass on a midnight roundel. The angles wrap around the shell.
    def circle(cut,r,d):
        def spot(a,t):
            k = .99+.01*sin(pi*t)
            return cap(1+r*k*sin(a),pi*.5+r*k*cos(a)/6.4,d+.14*t)
        cut.rings(26,1,spot)
    circle(bead,3.37,.18)
    circle(rim,3.07,.34)
    for i in range(4):
        def point(u,v,d):
            theta=pi*.5*i
            a=(u-.5)*1.67*(1-.97*v)
            y=v*(2.57 if i%2 else 2.18)
            return cap(1+y*sin(theta)+a*cos(theta),pi*.5+(y*cos(theta)-a*sin(theta))/6.4,.78+d)
        patch.ribbon(3,5,point,.48)
    return [c.finish() for c in (shell,rim,stripe,bead,patch)]


def marine():
    main = Cut('marineLames',SILVER)
    edge = Cut('marineTrim',TRIM)
    border = Cut('marineGasket',MIDNIGHT)
    vents = Cut('marineVents',LIGHT)
    body = block([(-11,5.72,5.21,.2,.32,.88),(-8,6.41,6.32,.18,.43,.86),
                  (-3,7.27,6.78,.04,.6,.82),(1,7.41,6.8,.1,.42,.87),
                  (4.61,6.48,5.86,-.16,.26,.88),(6.82,5.64,5.08,-.46,0,.9),
                  (8.4,3.79,3.63,-.5,-.47,.93)])
    # Lamellar defence across the front, open at the armpit.
    for h,w in [(-9.8,3.72),(-6.26,4.38),(-2.15,5.28)]:
        def at(u,v,d):
            a = -1.54+u*1.98
            y = h+w*v+.62*cos(a)-min(.98,max(0,a))*.67
            return body(y,a,d+.43)
        main.ribbon(15,5,at,1.64)
        border.ribbon(15,1,lambda u,v,d:at(u,.085*v,d+.09),.39)
        edge.ribbon(15,1,lambda u,v,d:at(u,.12+.066*v,d+.12),.42)
    for i in range(3):
        vents.ribbon(3,1,lambda u,v,d:body(-1.13+.89*i+.37*v,-.74+.46*u,d+.58),.33)
    return [c.finish() for c in (main,edge,border,vents)]


def plates():
    hip = Cut('thighPlate',SILVER)
    cord = Cut('thighStripe',TRIM)
    holster = Cut('thighPocket',MIDNIGHT)
    leg = block([(-25,4.89,4.72,.16,.14,.9),(-20,5.5,5.1,.34,0,.93),
                 (-15,6.12,5.41,.29,0,.89),(-9,6.4,5.82,.21,-.07,.89),
                 (-5,6.87,6.17,.06,-.19,.86)])
    def at(u,v,d):
        a = -.86+2.12*u
        return leg(-23.6 + 3.48*abs(2*u-1) + v*(15.24-4*abs(2*u-1)),a,d+.82)
    hip.ribbon(14,7,at,1.29)
    cord.ribbon(4,7,lambda u,v,d:at(.74+.1*u,v,d+.19),.32)
    turn(holster,leg,lambda a,t:-22.5+t*1.62,.43,.61,count=20)
    holster.ribbon(6,5,lambda u,v,d:leg(-17+v*6.24,1.29+.83*u,d+.56),.95)
    cord.ribbon(6,1,lambda u,v,d:leg(-12.42+.48*v,1.29+.83*u,d+.81),.36)
    shin = Cut('cuirass',SILVER)
    dark = Cut('cuirassRecess',MIDNIGHT)
    stripe = Cut('cuirassStripe',TRIM)
    greave = block([(-22,5.4,4.42,-.5,0,.84),(-16,5.71,4.87,-.42,0,.83),
                    (-10,6.27,5.58,-.36,0,.79),(-6,6.18,5.12,0,0,.8),
                    (-3,5.73,4.97,.08,0,.76),(1,5.68,4.68,.42,0,.8),(4.22,4.25,3.11,.31,0,.76)])
    def shield(u,v,d):
        a=(2*u-1)*1.38
        return greave(-20.84+3.8*abs(2*u-1) + v*(15.2-3.18*abs(2*u-1)),a,d+.61)
    shin.ribbon(14,9,shield,1.55)
    for s in [-1,1]:
        stripe.ribbon(2,8,lambda u,v,d:shield(.5+s*(.26+u*.084),v,d+.17),.42)
    def joint(u,v,d):
        a=2*u-1
        return greave(-6.31+2.04*abs(a)+v*(10.22-3*abs(a)),a*1.26,d+1.09)
    shin.ribbon(12,7,joint,2.04)
    for i in range(2):
        dark.ribbon(8,1,lambda u,v,d:joint(.26+.48*u,.23+i*.11+v*.056,d+.23),.42)
    return [c.finish() for c in (hip,cord,holster,shin,dark,stripe)]
