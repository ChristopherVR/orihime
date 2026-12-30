"""The bridge officers' arms and their rarer cousins."""
from math import pi, sin, cos
from forge import BOTH, shaft, pin, medallion, strip, grip, grind, spine, sun


def sabre(f,dusk):
    grip(f,-6.5,6.3,1.69,'leather' if dusk else 'coal',start=-6.5)
    shaft(f,'brass',5,8.2,2.15,3.05)
    shaft(f,'brass',-8.5,-6.4,1.65,2.45,sides=8)
    shaft(f,'blood' if dusk else 'core',-9.4,-8.2,.82,1.4,sides=8)
    if dusk:
        # A dark two-handed leaf with a notched back, a red field on
        # the forte and the six-pointed regimental crest on the guard.
        blade=[(7,2.8,1.38,0,0),(19,4.4,1.55,.05,0),(27,3.54,1.32,.3,0),
               (44,3.65,1.12,1.6,0),(53,4.4,.9,2.7,0),(66,.075,.06,6,0)]
        grind(f,blade,'seal','iron','live')
        f.plate('carmine',[(7,-2.6),(26,1.1),(31,1.8),(20,4.75),(14,4.65),(7,3)],0,2.92,.5)
        f.plate('iron',[(26,3),(48,3.7),(57,6.45),(48,6.78),(44,5.67),
                        (37,5.8),(37.7,4.85),(30.3,5.04),(30.96,4.25)],0,1.6,.19)
        for s in BOTH:
            for a in BOTH:
                wing=[(4.5,1.4),(10,-1),(21,6),(14.6,5.1),(18,8.4),
                      (10.8,7.05),(12,8.84),(6.15,7.6),(.6,11.3),(3.25,6.6),(3.75,4.5)]
                f.plate('brass',[(x,a*y) for x,y in wing],s*.98,2.21,.28)
                f.plate('burgundy',[(5.7,1.46*a),(15,4.54*a),(9.3,3.86*a),(12,6.6*a),
                                   (6.5,5.6*a),(2.9,8.8*a)],s*2.15,.37,.1)
            strip(f,'brass',[(13,2.55),(19.5,3.7),(27,1.7),(44,2.69),(56,4.7)],s*1.3,.21)
            strip(f,'core',[(17,.54),(22,1.4),(35,2.02),(49,3.3)],s*1.56,.23)
            sun(f,'opal',18,2.15,s*1.71,1.84,.72)
        medallion(f,6.5,.1,2.37,4.25,stone='blood',n=6)
        for s in BOTH:
            sun(f,'opal',6.5,.1,4.42*s,1.55,.54)
    else:
        blade=[(8,2.67,1.4,0,0),(18,2.49,1.3,0,0),(40,2.38,1.09,.58,0),
               (50,2.44,1.0,1,0),(55,2.1,.78,1.9,0),(66,.045,.056,6,0)]
        grind(f,blade,'alloy','chrome','live')
        shaft(f,'brass',7.4,11.6,3.23,2.61,sides=8)
        shaft(f,'navy',9.5,10.18,3.03,sides=8)
        # The swept brass half-basket wraps round the sword hand.
        rim=[(6.85,-1.64+5.26*cos(i*pi/12),4.24*sin(i*pi/12)) for i in range(25)]
        f.wire('brass',rim,.72,7,2)
        f.wire('brass',[(-6.74,-.3,0),(-6.2,-4,0),(-2.24,-6.2,0),(4,-7,0),(7.2,-6.7,0)],.93,8,4)
        for s in BOTH:
            f.wire('brass',[(-4.8,-5,s*.03),(-1,-5.2,s*1.6),(3.4,-4.7,s*2.7),(7.2,-2.2,s*3.9)],.49,6,4)
            f.plate('brass',[(5,-2.1),(8,-2.5),(15,.5),(9.4,3.04),(7,6.6),(6.3,3.2)],2.33*s,1.13,.19)
            f.plate('navy',[(11.4,.89),(11.4,-.56),(39.8,.28),(49.1,1.56),(27,1.23)],1.22*s,.29,.045)
            strip(f,'core',[(11,.1),(29,.35),(48,1.26),(54,2.45),(63,5.15)],1.32*s,.21)
            for x in [15.7,17.2,18.7]:
                strip(f,'brass',[(x,.1),(x+.7,1.29)],1.52*s,.16)
        medallion(f,7.09,.13,3.58,2.86,stone='sapphire')
        for s in BOTH:
            sun(f,'opal',7.09,.13,s*4.98,1.26,.83)


def maul(f,anvil):
    grip(f,-17.2,8.5,1.85,trim='copper' if anvil else 'brass')
    shaft(f,'iron' if anvil else 'steel',8,49,1.85,2.71)
    for x in [13.2,24.3,33.8,39]:
        shaft(f,'brass',x,x+1.8,2.65+(x/79))
    shaft(f,'recess',-18.87,-17.04,2.86,2.7,sides=8)
    shaft(f,'core',-19.42,-18.8,1.87,sides=8)
    shaft(f,'carmine' if anvil else 'navy',34,44,3.32,5.78,sides=8)
    for s in BOTH:
        strip(f,'live',[(10,0),(34,0)],2.23*s,.35)
    if anvil:
        keel=[(37,-8.4),(34,-3.8),(40,6.4),(42,6.4),(46.8,13.8),(63.3,13.8),
              (68,6.5),(65.6,.7),(60,-8.95),(45.4,-10.7)]
        f.plate('iron',keel,0,14.3,1.25)
        f.plate('copper',[(33.2,-9),(36,-4.8),(61,-7),(66.1,-10.8),(64,-13.45),(36.9,-13.45)],0,17,.68)
        f.plate('brass',[(33.9,-10.15),(65,-10.65),(64,-13.41),(35.9,-13.41)],0,17.44,.49)
        for i in range(5):
            f.box('coal',(39+5.53*i,-13.56,0),(1.53,1.52,15.8),.39)
        for s in BOTH:
            f.plate('carmine',[(35.6,-4.9),(41.7,5.53),(52.5,5.53),(56.5,2.73),(61,-6.32),
                               (55,-8.8),(44.9,-8.8)],7.17*s,2.66,.73)
            f.plate('brass',[(38.48,-5),(42.49,3.97),(50.95,3.97),(56.6,-5.88),(50,-2.1),(46,2.8),(42.6,-3.18)],8.61*s,.62,.14)
            for j in range(3):
                x=46.3+j*6.37
                f.plate('alloy',[(x,7.35),(x+2.37,14.42),(x+5.54,14.42),(x+3.9,7.35)],6.68*s,3.87,.32)
            f.plate('coal',[(56,6.32),(67.25,7.7),(66.58,4.7),(61,-4.5)],7.2*s,1.28,.3)
            for j in range(3):
                x=59+j*2.1
                strip(f,'live',[(x,5.34),(x+1.9,1.57)],8.05*s,.34)
            sun(f,'opal',51,10,7.19*s,2.62,.86)
        medallion(f,47,-2.77,9.2,4.52,stone='flare')
        shaft(f,'copper',63,68.6,3.49,4.84,y=4,sides=8)
        shaft(f,'coal',68,69.3,4.13,y=4,sides=8)
        shaft(f,'core',69,69.5,2.46,y=4,sides=8)
    else:
        # Twin shock plates and a coaxial flywheel.
        f.box('navy',(53,0,0),(22.67,17,15.6),1.87)
        for s in BOTH:
            f.drum('brass',(53,7*s,0),(53,10*s,0),10,11,n=8,bevel=.61)
            f.drum('alloy',(53,9.9*s,0),(53,13.6*s,0),9.03,n=12,bevel=.57)
            f.drum('live',(53,11*s,0),(53,12.51*s,0),9.3,n=12)
            f.box('steel',(53,s*13.74,0),(21.91,2.54,17.76),.74)
            f.box('navy',(53,s*14.82,0),(16.71,.66,13.24),.23)
            for x in [44.76,61.24]:
                f.box('brass',(x,0,7.47*s),(3.34,17.82,3.69),.52)
                for y in [-6.21,6.21]:
                    pin(f,'coal',x,y,9.32*s,.83,.61,6)
            for x in [48,53,58]:
                f.box('chrome',(x,15.16*s,0),(2,.47,11),.12)
            f.box('paint',(42.7,0,s*6.94),(9,7.03,3.04),.5)
            f.box('brass',(37.8,0,s*4.64),(1.8,8.52,3.74),.25)
        for y in [-4.62,0,4.62]:
            f.box('shell',(62.6,y,0),(4.45,2.48,13),.49)
        medallion(f,53,0,8.83,7.55,'alloy','brass',12)
        medallion(f,53,0,12.04,3.94,'navy','live')
        for s in BOTH:
            for i in range(8):
                a=i*pi/4
                pin(f,'brass',53+6.47*cos(a),6.47*sin(a),10.8*s,.57,.45,6)

def pike(f,glass):
    grip(f,-32,10,1.76,trim='chrome' if glass else 'brass')
    shaft(f,'brass',-35.84,-32,1.63,2.5)
    shaft(f,'core',-37.88,-35.72,.32,1.73)
    shaft(f,'amethyst' if glass else 'steel',9,65,1.82)
    for x in [9.6,27.19,43.92,55.46,59.21]:
        shaft(f,'chrome' if glass else 'brass',x,x+1.2,2.39)
    for s in BOTH:
        strip(f,'live',[(27.4,0),(58,0)],s*1.8,.21)
    shaft(f,'brass',59.89,68,2.63,3.51)
    shaft(f,'seal' if glass else 'paint',60.61,63.85,3.29)
    shaft(f,'coal',65.28,69.21,3.42,3.95,sides=8)
    if glass:
        # The centre crystal has an uneven cut. Two short crystals are
        # suspended just above it, each held by an open gold claw.
        crystal=[(65,1.69,.84,0,0),(77.53,5.7,2.89,.03,0),(83,5.32,2.65,-.07,0),
                 (91,3.19,1.59,-.64,0),(106,.065,.047,0,0)]
        grind(f,crystal,'lilac','core','quartz')
        for s in BOTH:
            wing=[(66,.43,.78,s*1.97,0),(73,2.15,1.96,s*6.86,0),(78,2.38,1.64,s*9.24,0),
                  (88,.087,.058,s*10.65,0)]
            grind(f,wing,'amethyst','lilac','live')
            f.plate('brass',[(61.38,s*1.47),(66,0),(74.14,s*6.92),(68.17,s*5.97),
                             (62.26,s*9.24),(64.13,s*5.12)],0,4.52,.47)
            f.plate('amethyst',[(66,.64),(72,-2.12),(87,-.7),(96.81,.06),(79,1.95)],s*2.39,.93,.22)
            strip(f,'live',[(67,0),(81,.24),(97,-.14)],s*2.84,.24)
            sun(f,'quartz',78,.05,s*3.35,1.87,1.72)
        medallion(f,67.74,0,3.19,3.56,stone='lilac')
    else:
        blade=[(66,2.54,1.68,0,0),(75.43,7.14,1.86,0,0),(80,5.64,1.64,0,0),
               (89,3.32,1.26,0,0),(106,.059,.056,0,0)]
        grind(f,blade,'alloy','chrome','live')
        for s in BOTH:
            f.plate('navy',[(67,-2),(76,-4.86),(87,-1.68),(101,0),(82,1.79),(75,4.6),(67,3.1)],s*1.28,.85,.27)
            f.plate('core',[(71,-.46),(76,-1.57),(99.7,0),(76,1.57),(71,.46)],s*1.86,.51,.15)
            for a in BOTH:
                f.plate('brass',[(64,0),(67,2.83*a),(75.76,7.41*a),(80.27,6.1*a),
                                 (75,5.6*a),(72,2.46*a),(68.3,0)],s*1.71,.93,.13)
        medallion(f,69.32,0,2.57,3.17,stone='paint')
    # Ribbon tails widen as they leave the binding, then taper to tips.
    for i,(length,drop,shade) in enumerate([(19,10,'lilac' if glass else 'paint'),(13,15,'core' if glass else 'carmine'),(20,6,'opal')]):
        stations=[]
        for j in range(13):
            t=j/12
            w=(1.2 if i==2 else 2.8)*(.32+.85*sin(t*pi)**.74)*(1-t**7)
            stations.append((62.5-t*length,w+.04,.21,-1-drop*(.18*t+.82*sin(t*pi/2)),(i-1)*t*3.5+1.3*sin(t*6)))
        spine(f,shade,stations,[(1,1),(-1,1),(-1,-1),(1,-1)])


def claws(f,hungry):
    shell='iron' if hungry else 'shell'
    trim='brass' if hungry else 'saffron'
    f.plate('coal',[(-5,-2.09),(-3.24,-4.62),(6.47,-4.39),(9.57,-1.83),
                   (8,3.36),(3.7,4.49),(-5,3.71)],0,10.66,1.11)
    f.plate(shell,[(-6,3.1),(1.86,2.52),(8.4,.68),(8.2,4.45),(.25,5.73),(-6,5.18)],0,11.63,.61)
    f.box(trim,(-4.77,.82,0),(2.3,9.14,11.1),.72)
    for s in BOTH:
        f.plate('burgundy' if hungry else 'steel',[(-4.1,2.86),(-2.53,-2.6),(4.54,-2.62),(8.6,2.13),
                       (4.46,4.34)],5.12*s,1.84,.37)
        if hungry:
            f.plate('blood',[(-7.41,6.35),(-.62,4.24),(7.11,2.42),(2.7,.3),
                           (-4.71,.17),(-3.78,2.1)],6.01*s,.73,.15)
            f.plate('brass',[(-4.8,-3.89),(7.3,-2.61),(2.28,-1.38),(-3.15,-1.41)],5.5*s,1.04,.29)
        else:
            strip(f,'live',[(-1.3,2.51),(3.72,3.16),(6.5,2.26)],s*6.24,.32)
    medallion(f,2.2,.66,6.17,2.98,trim,'blood' if hungry else 'live')
    for i in [-1,0,1]:
        z=i*3.66
        end=33 if i else 38
        f.plate(trim,[(5,-2.96),(10,-2.62),(12.31,2.19),(7.74,5.1),(4,4.15)],z,3.48,.48)
        f.box('coal',(10.75,.27,z),(3.72,5.82,3.04),.65)
        f.box('core',(8,4.55,z),(2.62,1.16,1.72),.31)
        blade=[(9.1,1.3,.91,.4,z),(14,2.42,1.28,2.1,1.19*z),
               (end-13,2.29,1.11,3 if not hungry else 5.62,1.49*z),
               (end-5,1.49,.69,1.23 if not hungry else 3.84,1.72*z),(end,.056,.055,-3,1.91*z)]
        grind(f,blade,'carmine' if hungry else 'alloy','seal' if hungry else 'chrome','live')
        for s in BOTH:
            pts=[(x,y+.16*h,b*.93*s+u) for x,h,b,y,u in blade]
            f.wire('core',pts,.23,5,4)
        if hungry:
            for j in range(2):
                x=end-10+j*5.62
                y=3.57-1.82*j
                fang=1.56*z+.17*z*j
                f.plate('blood',[(x-3.33,y-3.3),(x-.65,y+1.19),(x+3.07,y+1.5)],fang,1.13,.17)
