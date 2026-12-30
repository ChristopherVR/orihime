"""The Warden's head in the portrait coordinate system. +X is the nose,
+Y the crown and +Z the side under the heavy fringe. The continuous
forehead and the uncovered helix are important in profile and reverse."""
from math import sin, cos, pi

from forms import Vector, world
from groom import Groom

# (height, front, half width, back, side). Longer straight rise from chin
# to the rear angle of the mandible, high cheek and a lean temple.
VANE = [
    (17.61,-1.02,.64,-2.12,-1.42), (16.32,6.04,6.97,-9.6,-1.31),
    (13.46,10.41,9.93,-14.38,-1.1), (10,13.16,11.53,-16.37,-.61),
    (6.2,14.04,12.09,-17.43,-.37), (3.4,14.07,12.32,-17.33,-.42),
    (.36,13.54,12.17,-16.01,-.18), (-2.46,13.67,12.33,-14.46,-.13),
    (-4.81,13.61,12.18,-12.78,.14), (-7.18,13.31,11.09,-9.32,.84),
    (-9.62,13.06,10.03,-5.32,1.82), (-11.77,12.71,8.34,-1.16,3.82),
    (-14.21,12.61,6.13,3.48,7.15), (-16.07,12.58,4.17,7.22,9.56),
    (-17.41,12.31,2.54,9.83,10.82), (-17.94,12.14,1.41,10.81,11.36),
    (-18.06,11.94,.37,11.58,11.81)
]


def updraft(ob, groom):
    """Two wind extremes, with the same roots and lock topology as the bob.
    The forge drives the lift. Breeze on the wire ends is still procedural."""
    ob.shape_key_add(name='Basis', from_mix=False)
    for label, phase in [('Lift', 1), ('Wake', -1)]:
        wind = Groom(groom.who, groom.pigment)
        wind.scalp()
        garnet(wind, phase)
        if wind.faces != groom.faces or wind.uv != groom.uv:
            raise ValueError(f'Warden hair changed topology on {label}')
        block = ob.shape_key_add(name=label, from_mix=False)
        block.data.foreach_set('co', [c for p in wind.verts for c in world(p)])
        block.value = 0.


def garnet(groom, phase=0):
    """Part off centre. The right sweep tucks behind a bare ear. The
    other side breaks into a fan of long S curves when she turns."""
    f = groom.lock

    def wave(w, points, turn=0, tone=0, depth=.41, fly=0, gust=()):
        # Leave the first arc attached to the skull. Lay the free length
        # along a new set of tangents without stretching the spine.
        if phase and gust:
            rest = [Vector(p) for p in points]
            start = len(points)-len(gust)
            points = rest[:start]
            for j, direction in enumerate(gust, start):
                length = (rest[j]-rest[j-1]).length
                points.append(points[-1]+length*Vector(direction).normalized())
        f(w,*points,depth=depth,twist=turn,tint=tone)
        if fly:
            side=1 if points[len(points)//2][2]>0 else -1
            strand=[]
            for j,(x,y,z) in enumerate(points):
                t=j/(len(points)-1)
                r=fly*sin(pi*t)**1.2
                strand.append((x+.83*r,y+.76*r-.5*t,z+side*(r+.37)))
            f(.141,*strand,depth=.73,twist=turn,tint=.23)

    # Dark underside. Tuck the back inward so the tips can move above
    # the standing collar without passing through it.
    for i in range(-9,10):
        a=i*pi/21
        c,s=cos(a),sin(a)
        t=sin(i*4.61)
        # The layer below the ear rolls out over the ruff. A short layer
        # stays down over the neck as a dark bed beneath the flying tips.
        curl = phase*cos(1.72*i)
        gust = [(-1,1.32+.12*curl,s*.37),(-1,1.19+.13*t,s*.46),
                (-1,.67+.17*curl+.19*t,.21*s)] if i in (-7,-8) else ()
        wave(3.38, [(-3-8*c,15.71-4*abs(s),10*s),(-2-14*c,11.23,14.32*s),
            (-1.43-18.72*c,2.76,15.82*s),(-.86-17.23*c,-4.61,15.41*s),
            (-2.32-12*c,-9.75,14.18*s),(-.61-9.8*c,-14.78+2.06*t,10.41*s)],
            turn=.62*s,tone=-.12+.09*t,depth=.53,fly=1.76 if not i%4 else 0,gust=gust)

    # A broad breaking wave folds away from the part over the crown.
    for i in range(-4,6):
        a=i/5
        h=1-a*a
        fr=cos(4.83*i)
        wave(2.88+.26*fr,[
          (13.21-3.59*a*a,10.78-1.25*a*a,-2.81+a*6.52),
          (13.39-3.61*a*a,15.47-3.28*a*a,-2.36+a*8.3),
          (9.28-4.26*a*a,18.95-5.31*a*a+.24*fr,-1.01+a*10.16),
          (1.13,19.93-5.41*a*a,11.24*a),
          (-9.87+1.1*a*a,14.13+3.11*h,10.31*a),
          (-16.53+3.13*a*a,10.83,10.62*a),(-20.1+5.11*a*a,3.4,10.6*a)],
          turn=.38*a,tone=.08*fr,fly=1.08 if i in (0,3) else 0)

    # On the open side, strokes originate above the forehead mark.
    # The temple descends in a diagonal, then lifts clear of the ear.
    for i in range(6):
        a=i/5
        r=phase*sin(.53+i*1.28)
        gust=[(-1,-.09-.18*a+.08*r,-.37),(-1,.17+.13*r+.48*a,-.41),
              (-1,.36+.21*r+.17*a,-.53),(-1,.26-.37*r-.34*a,-.33)]
        wave(2.16+.66*a,[
          (12.29-4.43*a,9.11+5.18*a,-2.64),
          (14.04-4.94*a,11.02+6.92*a,-5.58),
          (12.06-5.72*a,9.22+7.27*a,-9.44-1.04*a),
          (9.13-7.28*a,6.27+6.25*a,-12.49-1.51*a),
          (5.1-11.7*a,3.18+6.17*a,-13.41-2.19*a),
          (.42-13.54*a,1.61+4.89*a,-13.97+.66*a),
          (-4.72-11.41*a,.47+1.32*a,-14.66+2.83*a),
          (-7.19-10.23*a,-5.19-.93*a,-13.92+4.14*a),
          (-4.82-9.36*a,-11.21-3.12*a,-11.9+4.82*a)],
          turn=.49-.36*a,tone=.07*cos(i*1.92),depth=.54,fly=1.1 if i==2 else 0,gust=gust)
    # Longer folded ends on the window side. In still air these tuck
    # underneath the bob. The draught uncoils the S behind the helix.
    held = groom.rng.getstate()
    for i in range(5):
        a=i/4
        q=cos(i*2.34)
        r=phase*cos(.51+i*1.37)
        gust=[(-1,.119-.16*a,-.36),(-1,.62-.05*a+.05*r,-.41),
              (-1,.69-.17*a+.09*q+.09*r,-.33),(-1,.46-.11*a+.13*r,-.35),
              (-1,-.13+.31*q-.16*r,-.4),(-1,-.41+.47*q-.52*r,-.16),
              (-1,-.86+.91*q-.59*r,.06)]
        if i==0:
            gust[-3:]=[(-1,.17-.24*r,-.36),(-1,-.05-.59*r,-.37),(-.69,-.94-.45*r,-.27)]
        if i==1:
            gust[-3:]=[(-1,.17-.11*r,-.39),(-.9,-.44-.33*r,-.47),(-.32,-1,-.17)]
        if i==4:
            gust[-3:]=[(-1,.32-.27*r,-.14),(-1,.54-.43*r,-.21),(-1,.06-.56*r,-.26)]
        wave(2.51+.27*q,[(5,10+a*4,-9),(2,8.41+a*4,-12.21),
            (-5.26,4.14+4.7*a,-13.58),(-11.41,1.22+3.12*a,-11.94),
            (-13.28,-4.63+1.39*a,-9.72),(-10.21,-9.45+1.15*a,-7.61),
            (-6.04,-9.72+1.74*a,-6.53),(-3.26,-7.31+2.81*a,-7.81),
            (-5.46,-1.68+.76*a,-9.73),(-8.32+2.06*q-1.5*a,.31+.64*a,-10.83)],
            turn=.32+.22*q,tone=.21+.08*q,depth=.53,fly=2.8 if i in (0,3,4) else 0,gust=gust)
    groom.rng.setstate(held)
    # Thin loose hair in front of the ear, curving in opposite directions.
    wave(1.39,[(10.5,7,-9),(8.23,3.08,-11.87),(7.37,-.97,-12.11),
        (8.67,-5.23,-11.78),(9.67,-7.46,-10.81),(10.65,-10.42,-9.72),
        (10.32,-13.08,-9.19),(9.59,-15.02,-9.11),(7.48,-17.41,-9.7)],turn=.16,tone=.11,depth=.5)
    wave(.58,[(7.46,4.11,-11.14),(6.72,.59,-12.72),(6.19,-5.22,-12.44),
        (8.1,-11.76,-10.42),(6.91,-16.01,-10.84),(5.21,-19.28,-12.32)],turn=.31,tone=-.16)
    wave(.27,[(9.81,4.24,-10.49),(9.41,1.33,-11.65),(10.22,-3.24,-11.23),
        (11.41,-6.99,-9.45),(11.99,-9.41,-8.17),(11.71,-11.34,-7.65),(10.64,-13.51,-7.77)],depth=.55)

    # Longer silhouette to her right. These locks pass outside the
    # cheek and hang down onto the dark lining behind the neck.
    for i in range(7):
        a=i/6
        t=sin(i*8.14)
        wave(2.96+.28*t,[
          (10.4-7*a,13.27+2.94*a,2),
          (13.23-9*a,14.48+.91*a,8.31+2.18*a),
          (12.93-14*a,10.13+1.1*a,12.41+2.31*a),
          (10.89-17.3*a,4.23+.47*t,14.32+2.74*a),
          (9.07-17.15*a,-3.21+t,15.43+1.83*a),
          (7.64-15.53*a,-10.42+3.12*a,14.74+1.72*t),
          (9.47-14.31*a,-16.47+4.83*a+t,14.71+.64*t),
          (14.87-13.56*a,-21.28+6.91*a+t,10.84+.91*t)],
          turn=-.51+.59*a,tone=.13*t,fly=1.55 if i in (1,4) else 0)
    # Light catches the rolled edge above the widow's peak.
    for i in range(5):
        a=i/4
        wave(1.29+1.11*a,[(13.11,10.51,-2.6),(14.06,12.09+1.57*a,-1.51),
            (14.86-1.07*a,13.78+2.37*a,1.89),(15.71-3.96*a,12.82+3.52*a,6.41),
            (15.76-5.28*a,9.22+2.35*a,9.37+3.31*a),
            (15.82-5.62*a,4.47+3.81*a,11.66+3.93*a)],
            turn=.26,tone=-.28+.16*a,depth=.23)
    for i in range(4):
        a=i/3
        wave(.68+.38*a,[(13.54,10.36,-2.74),(14.61,10.77+a*2.43,-4.69),
            (13.91,10.12+3.74*a,-8.01),(11.88-1.82*a,7.14+5.11*a,-11.44),
            (7.61-5.84*a,4.53+3.65*a,-14.28)],tone=-.34,depth=.21)
    # Fluttering ends reach past the crown and the high collar.
    wave(1.21,[(9.67,14.4,8.1),(13.81,11.6,12.4),(14.33,4.6,15.4),
        (13.51,-2.38,15.7),(14.11,-7.3,11.95),(14.74,-9.97,7.71)],
        depth=.51,fly=1.57)
    wave(2.17,[(3.81,13.5,7.32),(8.16,10.58,13.8),(10.51,5.72,16.66),
        (9.74,.07,18),(9.94,-6.74,18.57),(11.91,-12.29,16.24),
        (14.01,-14.87,12.37)],turn=-.22,fly=.72)
    wave(1.54,[(7.56,.14,14.33),(10.16,-5.43,15.69),(12.98,-13.37,14.41),
        (13.6,-18.06,12.04),(13.53,-20.26,7.7),(11.78,-20.98,4.07)],fly=.92)
    wave(2.12,[(5.95,14.08,7.1),(8.5,12.49,12.88),(9.66,4.51,16.75),
        (9.71,-3.28,16.42),(11.44,-13.32,14.49),(13.34,-19.8,9.3)],
        turn=.1,depth=.65,tone=.23)
    wave(1.17,[(6.13,9.11,14.54),(8.34,5.47,16.46),(7.72,1.11,17.44),
        (6.69,-4.17,19.21),(5.66,-5.86,21.36),(4.13,-5.44,23.67)],tone=.12)
    wave(1.62,[(6.74,12.52,-6.2),(8.12,14.64,-9.38),(7.49,12.33,-13.42),
        (4.61,8.47,-15.51),(-3.74,4.71,-16.04),(-9.28,1.4,-14.73),(-10.53,-3.97,-14.36)],
        turn=.14,fly=.74,tone=.15)
    wave(1.39,[(8.25,12.67,-8.79),(10.81,10.76,-10.21),(9.79,7.2,-13.62),
        (4.52,4.21,-14.67),(-2.68,2.05,-15.87),(-5.03,-2.2,-15.56),(-4.24,-6.23,-14.32)],
        turn=-.26,depth=.31)
    wave(.44,[(5.81,17.41,5.14),(2.62,16.74,10.62),(1.53,11.29,15.81),
        (1.61,5.52,17.46),(2.27,-.31,19.31),(4.54,-3.75,20.41),(6.81,-4.61,22.91)])
    # The foremost pieces run across the brow and break at different
    # heights. Separate drawn tips leave a sliver of skin over the iris.
    wave(3.18,[(7.15,15.72,-3),(12.48,18.14,.31),(15.57,16.24,6.18),
        (15.53,10.61,11.19),(14.12,3.17,13.17),(13.53,-3.42,11.21),
        (14.18,-7.52,8.49),(13.85,-8.68,6.9)],turn=.25,fly=1.26)
    wave(2.42,[(10.4,13.76,-3.07),(14.45,16.13,1.32),(16.67,12.6,6.43),
        (17.11,7.72,8.51),(16.16,2.91,8.57),(15.71,-1.84,6.72),(15.28,-3.26,5.32),(14.56,-3.81,3.73)],
        turn=-.4,tone=.09)
    wave(2.05,[(12.5,10.75,-2.68),(14.31,13,1.62),(15.68,10.14,3.88),
        (16.61,6.73,3.84),(16.57,2.88,1.51),(16.23,.13,-.63),(15.72,-2.99,-3.98)],
        turn=.02,tone=.08,depth=.46)
    wave(.78,[(12.71,12.87,-1.66),(15.41,14.32,1.06),(16.31,11.1,2.12),
        (16.52,7.44,.91),(16.11,4.79,-.34),(15.76,2.32,-.73)],turn=-.31,tone=-.04)
    wave(.22,[(13.14,11.27,-1.47),(16.64,10.61,4.08),(17.37,7.19,5.03),
        (17.3,2.69,3.56),(16.51,.32,2.07)],tone=.19)
    for i in range(3):
        a=i/2
        wave(.52+.47*a,[(6,17,1),(10.4-4*a,17.68,7.17),
         (11.37-6.1*a,13.82-a,12.39),(10.31-6.61*a,6.65-a*2.42,16.26),
         (10.94-8.04*a,1.62-a*7.68,18.58),(12.4-9*a,.48-a*10.66,19.97),
         (12.66-9.43*a,1.85-a*12.77,22.08)],turn=-.16,tone=.06)
