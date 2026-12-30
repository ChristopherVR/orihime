"""Inkable hair volumes. Coordinates describe the spine of each clump.
UV.x follows the cross section and UV.y follows the growth. The three
vertex channels carry the tonal variation, phase and kind of stroke.
"""
from math import sin, cos, pi, sqrt, radians
from random import Random

from forms import Vector, TAU, curve, material, mesh, step

PIGMENT = {'kaito':'#392533', 'mira':'#C84F24', 'juno':'#211724', 'reyes':'#29273B'}


class Groom:
    def __init__(self, who, pigment=None):
        self.pigment = pigment
        self.who = who
        self.rng = Random(233 + len(who))
        self.verts, self.faces, self.uv, self.ink = [], [], [], []

    def vertex(self, pt, u, t, tone, seed, kind):
        self.verts.append(pt)
        self.uv.append((u,1-t))
        self.ink.append((max(.01,min(1,tone)),seed,kind))

    def join(self, start, n, m):
        for i in range(m):
            for j in range(n):
                a = start+i*n+j
                b = start+i*n+(j+1)%n
                self.faces.append((a,b,b+n,a+n))

    def lock(self, w, *pts, depth=.4, tint=0, roundness=0, axis=None, twist=0, tail=0):
        P = [Vector(p) for p in pts]
        start = len(self.verts)
        thin = w<.47
        kind = .85 if thin else .66 if self.who == 'mira' and roundness else .58 if roundness else .36
        seed = self.rng.uniform(.02,.96)
        tone = self.rng.uniform(.54,.71) + tint
        # Slightly flattened lozenge with a ridge off centre. Unlike a tube,
        # each section has room for a broad painted plane beyond the ridge.
        section = [(-1,0),(-.59,.72),(-.2,1),(.38,.84),(1,0),(.34,-.56),(-.54,-.46)]
        if roundness:
            # Curled locks have a rounder crown and a tucked underside.
            section = [(-1,.07),(-.72,.72),(-.31,.96),(.04,1.02),(.65,.75),
                       (.91,.38),(1,0),(.68,-.47),(.06,-.71),(-.71,-.52)]
        if thin:
            section = [(-1,0),(0,1.15),(1,0),(0,-1)]
        if self.who == 'juno' and roundness:
            section = [(-1,.02),(-.61,.82),(-.04,1.03),(.63,.78),
                       (1,0),(.54,-.68),(-.42,-.69)]
        n = len(section)
        m = min(16,len(P)*2) if self.pigment else min(23,len(P)*3)
        if self.who == 'tessaly':
            m = min(26,len(P)*3) if not thin else min(17,len(P)*2+1)
        if self.who == 'juno':
            m = 15 if w > 1.42 else 11 if not thin else 12
        last = None
        for i in range(m+1):
            t = i/m
            p = curve(P,t)
            tangent = (curve(P,t+.002)-curve(P,t-.002)).normalized()
            outward = Vector(axis) if axis is not None else p-Vector((-1.6,1.1,0))
            side = tangent.cross(outward).normalized()
            if last is not None:
                if side.dot(last)<0:
                    side = -side
                # Parallel transport over the bend and only then roll the tip.
                side = (side*.62+(last - tangent*last.dot(tangent))*.38).normalized()
            last = side
            outer = side.cross(tangent).normalized()
            v = side*cos(t*twist)+outer*sin(t*twist)
            u = outer*cos(t*twist)-side*sin(t*twist)
            taper = (1-t**(2.72 + roundness*1.44))**(1.07-roundness*.4)
            if self.who=='tessaly' and not thin:
                taper=(1-t**2.37)**1.32
            # A pointed root tucks into the previous lock in reverse view.
            base = .59 if roundness else .14 if thin else .35
            radius = .007+w*(base+(1-base)*step(-.04,.22,t))*(taper*(1-tail)+tail)
            for j,(x,z) in enumerate(section):
                pos = p + radius*(v*x + u*(depth*z))
                self.vertex(pos,x*.5+.5,t,tone if z>=0 else tone*.45,seed,kind)
        self.join(start,n,m)
        self.faces.append(tuple(reversed(range(start,start+n))))
        self.faces.append(tuple(range(start+m*n,start+(m+1)*n)))

    def scalp(self, curl=False):
        start = len(self.verts)
        n,m = 42,15
        for j in range(m+1):
            for i in range(n):
                a = i*TAU/n
                d = abs((a+pi)%TAU-pi)
                # The visible break at the temples separates the hairline
                # and the ear. The cap continues well down the nape.
                low = 8.7 - 8.1*step(.43,1.34,d) - 11.4*step(1.57,2.3,d)
                if self.pigment:
                    low -= .79 + 2.28*step(.25,.72,d)*step(1.47,.92,d) + .28*sin(a*5)
                if self.who == 'tessaly':
                    # A high part at the right temple, tapering to a point at
                    # the sideburn and rising again behind the exposed ear.
                    low=10.6 + .98*step(.06,.37,d) - 7.47*step(.46,1.21,d)
                    low-=4.27*step(1.,1.3,d)*step(1.52,1.34,d)+14.4*step(1.64,2.43,d)
                if self.who == 'adeyemi':
                    low = 6.8 - 7.21*step(.42,1.29,d) - 8.35*step(1.57,2.29,d)
                if self.who == 'kaito':
                    low -= 2.12 + .59*sin(a*7) - 4.68*step(1.58,2.43,d)
                if self.who == 'mira':
                    low -= .87
                if curl:
                    low -= 1.28
                lat = -.03 + (1.58-j/m*(1.58-(low-.7)/18.1))
                r = cos(lat)
                broad = .96 if self.who == 'mira' else 1
                x = -1.6 + (18.31 if cos(a)>0 else 18.1)*r*cos(a)
                z = 14.41*r*sin(a)*broad
                y = .9+17.88*sin(lat)
                if curl:
                    x = x*1.12-2.13
                    y = y*1.1+1.2
                    z *= 1.39
                if self.who == 'adeyemi':
                    z *= 1. + .102*step(.38,.93,d)*step(1.82,1.23,d)
                    x += .8*step(.25,.8,d)*step(1.45,.95,d)
                if self.who in ('kaito','reyes'):
                    x -= step(1.57,2.49,d)*step(-7,5,y)*1.73
                    z *= 1+.07*step(.68,1.68,d)*step(1,6,y)
                    if self.who == 'reyes':
                        y += step(1.58,2.34,d)*step(-4,9,-y)*3.2
                self.vertex((x,y,z),.5,.5,.38,.5,.04)
        self.join(start,n,m)
        self.faces.append(tuple(reversed(range(n))))
        for i in range(n):
            x,y,z = self.verts[start+n*m+i]
            self.vertex((x*.83,y+.54,z*.85),.5,.5,.31,.5,.04)
        self.join(start+n*m,n,1)
        self.faces.append(tuple(range(start+(m+1)*n,start+(m+2)*n)))

    def model(self, part='hair'):
        ob = mesh(self.who+'_'+part, self.verts, self.faces,
                  material(self.who+'_pigment',self.pigment or PIGMENT[self.who]), uvs=self.uv, colors=self.ink, outward=True)
        return ob


def fringe(g):
    """Reduced groom tucked inside a pressure suit. Anchors share the
    slopes and part of the deck hair. Exposed tips clear the eyes."""
    who, f = g.who, g.lock
    # Anchor the hairline under the rim. These short locks sit behind
    # the fringe, so no flesh appears between the hair and the shell.
    for i in range(-5,6):
        z = i*2.04
        span = z*z
        tip = (6.9 if who in ('reyes','juno') else 5.72)-span*.022
        f(2.52,(10.3-.031*span,13.32,z*.59),(12.4-.029*span,10.02,z*.82),
          (14.41-.047*span,tip+1.8,z*.97),(14.88-.047*span,tip,z),
          depth=.39,tint=-.14,axis=(1,0,.03*z))
    for s in [-1,1]:
        f(2.02,(9.74,9.68,7.6*s),(11.41,7.21,9.25*s),(10.49,3.73,11.06*s),
          (9.95,.97,11.44*s),(10.07,-.48,11.19*s),depth=.36,tint=-.15)
        if who != 'reyes':
            f(.96,(10.82,8.09,8.42*s),(12.05,5.94,9.32*s),(11.54,2.71,10.49*s),
              (10.62,.25,10.7*s),(11.08,-2.12,10.06*s),depth=.29)
    if who == 'kaito':
        # A split forelock. The long sweep crosses the bridge of the nose.
        f(2.46,(11.2,12.77,-3.4),(13.82,11.66,-.37),(15.31,8.25,2.69),
          (15.22,4.81,3.23),(15.11,1.44,1.61),depth=.29)
        f(2.38,(10.44,12.3,-2.82),(12.99,11.35,2.76),(13.36,9.28,6.24),
          (12.52,6,8.71),(11.64,1.53,9.62),(12.02,-1.84,8.97),depth=.3)
        f(1.26,(12.4,10.36,2.27),(14.28,8.95,5.48),(13.64,6.2,7.91),
          (12.85,2.75,8.74),(12.93,.44,8.25),depth=.26)
        f(1.24,(13.4,11.56,-.45),(15.58,9.54,.16),(15.84,5.66,.75),
          (15.58,3.43,.45),(15.65,1.74,-.4),depth=.28)
        f(2.13,(10.59,12.02,-4.93),(13.91,10.62,-6.17),(15.37,8.24,-5.81),
          (16,4.63,-4.36),(15.21,1.75,-1.71),(15.22,-.49,.18),depth=.32)
        f(1.61,(10.78,10.2,-6.28),(13.47,8.14,-9.25),(13.29,4.3,-9.81),
          (12.55,1.26,-9.99),(12.64,-1.37,-8.96),depth=.34)
        f(.27,(12.71,10.04,-7.1),(14.8,8.86,-7.65),(16.34,5.8,-5.02),
          (16.08,2.34,-2.28),(15.97,-.23,.14),(15.61,-1.47,1.81),depth=.52)
    elif who == 'mira':
        # A long separated S behind each brow and wisps on the temple.
        f(2.43,(11.23,12.64,-2.84),(13.82,10.49,.17),(15.4,7.18,2.8),
          (15.62,4.71,2.65),(15.35,1.89,1.02),depth=.35)
        f(2.19,(11.14,11.8,-4.84),(13.28,9.75,-6.21),(14.87,6.94,-5.33),
          (15.71,3.57,-2.31),(15.56,.41,-1.67),depth=.35,tint=.09)
        f(1.47,(11.27,11.73,-.05),(13.68,9.82,4.31),(14.25,7.22,6.88),
          (13.91,4.72,7.85),(13.92,2.01,7.24),depth=.32)
        for s in [-1,1]:
            f(1.42,(10.52,9.49,7.11*s),(13.26,7.71,8.42*s),(13.5,4.56,9.38*s),
              (12.24,1.04,10.17*s),(12.18,-2.11,9.96*s),(12.95,-4.08,8.89*s),
              depth=.28,axis=(1,0,s*.4))
            f(.29,(10.39,9.76,8.12*s),(12.21,6.66,10.17*s),(11.38,2.77,11.22*s),
              (10.55,-.64,11.79*s),(11.91,-4.76,10.47*s),depth=.46,tint=.13)
        f(.27,(12.81,10.41,-2.61),(15.61,8.57,-1.02),(16.21,4.88,-.22),
          (16.36,2.81,.83),(15.7,.47,.61),depth=.41)
    elif who == 'juno':
        # Five rolled curls break the silhouette below the raised visor.
        for i in range(-2,3):
            z = i*3.71
            y = 8.24-i*i*.61+sin(i*1.71)*.39
            x = 14.62-i*i*.55
            turn = -1 if i<0 else 1
            for j in (0,1):
                path = [(x-4,y+3,z-.44),(x-1,y+1.49,z-turn*1.5)]
                for n in range(12):
                    t=n/11
                    a = -1.22+6.14*t
                    r = 2.27-1.35*t
                    path.append((x+j*.38+sin(t*pi)*.61,
                                 y+.81*r*cos(a)-j*.66,
                                 z+turn*(r*sin(a)+j*.56)))
                f(1.5 if not j else .61, *path, axis=(1,.25,.08*i), depth=.56,
                  roundness=1,tail=.32,twist=.27*turn)
    else:
        # Reyes leaves the spectacles and brow free.
        f(2.68,(10.88,12.98,-3.8),(13.77,11.3,1.02),(13.91,8.63,4.36),
          (11.33,5.42,7.93),(9.86,2.81,9.55),depth=.31)
        f(2.23,(11.24,12.91,-4),(14.23,10.44,-1.15),(15.12,7.52,1.49),
          (14.69,4.38,2.51),(14.73,2.95,2.44),depth=.26)
        f(1.31,(11.25,12.4,-4),(13.81,10.75,-6),(13.1,7.21,-7.83),
          (12.74,5.51,-9.23),depth=.36)
        f(.61,(11.93,10.83,3.07),(12.96,8.89,7.78),(10.89,6.97,9.15),
          (8.33,3.77,10.79),(6.22,2.01,11.62))
        f(.21,(12.1,12,-2),(13.16,10.93,5.28),(9.57,6.14,8.85),(8.31,3.12,11.2))
    # The rails turn back around the temple. Trim the buried roots to
    # the ellipsoid at the inside of the seal, leaving the tips free.
    for i, (x,y,z) in enumerate(g.verts):
        if y < 7:
            continue
        r = sqrt(((x+1.55)/18.99)**2 + (z/16.4)**2 + ((y-1.6)/19.47)**2)
        if r>1:
            r = 1+(r-1)*step(7,10.72,y)
            g.verts[i] = ((x+1.55)/r-1.55,y,z/r)
    return g.model('fringe')


def feathers(g, doctor):
    f = g.lock
    # A second, finer pass crosses the broad planes of the temple. The ends
    # bend back against the direction of growth on the windward side.
    for side in [1,-1]:
        for i in range(5 if doctor else 7):
            a=i/6
            y=1.67+a*10.4
            draft = 0 if doctor else 1.48
            sz=15.67-2.32*a*a-(.79 if doctor else 0)
            fall = sin(i*2.33)
            path = [(10.71-3.66*a,8.83+6*a,(9.9-3*a)*side),
                    (6-3*a,4.18+y*.83,(13.38-2.89*a)*side),
                    (-.51-1.8*a,1.18+y,(sz-.47)*side),
                    (-5.11-.62*a,y+.14,(sz+.105)*side),
                    (-10.12,y-.43+.67*fall,(sz-.69)*side),
                    (-14.98,y+fall,(sz-2.22)*side),
                    (-17.43-draft,y+1.63+fall,(sz-4)*side)]
            f(.64+abs(fall)*.34,*path,depth=.314,tint=.021)
            if i%2 and not doctor:
                f(.098,*[(x+.02,y+.96*sin(j*.77+.13*i),z+side*.61) for j,(x,y,z) in enumerate(path)],depth=.79)
        for i in range(4):
            a=(i-1.5)*.51
            f(.26 if i%2 else .49,(1.44,6.21,14*side),(-2.16,1.66,(15.31+a)*side),
              (-5.91+a,-3.12,15.7*side),(-5.4+a,-6.28,(14.69+a)*side),
              (-3.91+a,-8.07,(13.14+a)*side),(-1.09+a,-9.39-a,(12.2+a)*side),depth=.34)
    f(1.77,(10.27,12.26,-4.33),(12.14,15.47,-.81),(10.51,16.19,4.31),
      (5.34,14.93,10.46),(-.77,13.38,13.97),(-6.18,12.82,14.16),
      (-10.93,13.17,12.91),depth=.32,tint=.022)
    for i in range(3):
        h=i*.83
        f(.156,(10.46,12.41,-4.23),(12.17,16.09,-1.52+h),(10.74,17.27-h,4.86+h*1.9),
          (5.46,16.68-h,10.06+h),(-1.6,14.85-h,13.43+h*.69),
          (-7.62,13.72-h,14.02+h*.19),(-11.52,13.67-h,12.39),depth=.69)
    for s in [-1,1]:
        # Tapered hairline behind the windward ear.
        for i in range(4):
            x=-6.92+i*1.32
            y=-11.29+(.58 if i%2 else -.91)+(2.8 if doctor else 0)
            f(.77,(x,3.26,14.34*s),(x-2.27,-2.48,14.78*s),(x-.41,-6.7,13.22*s),
              (x+.36,y+1.53,12.63*s),(x-.54,y,12.32*s),depth=.43,tint=-.12)
    if doctor:
        f(2.35,(10.43,12.45,-4.21),(12.66,11.74,-7.77),(11.77,9.42,-10.87),
          (10.66,6.51,-12.68),(10.41,3.71,-12.66),(10.77,1.62,-11.42),depth=.52)
    if not doctor:
        f(1.31,(13.6,11,3.4),(15.23,8.98,6.07),(13.49,5.84,9.77),
          (11.7,2.72,11.25),(11.54,-.39,11.06),(12.83,-2.38,9.42),depth=.31,axis=(1,0,.5))
        f(.55,(16.11,9.02,-6.99),(17.06,6.43,-5.71),(16.52,3.71,-3.69),
          (15.86,1.45,-.94),(15.4,-.21,1.21),(14.93,-1.75,3.17),depth=.36,axis=(1,0,0))
        f(.21,(4.08,6.83,14.43),(2.4,1.99,14.78),(2.62,-2.62,14.47),
          (4.31,-5.61,13.88),(6.64,-6.92,12.84))
    else:
        f(.55,(12.52,13.13,-2.65),(14.07,10.92,3.43),(12.71,7.98,7.73),
          (10.13,5.37,11.32),(7.17,2.57,12.83),depth=.26)
        f(.23,(11.31,14.12,-.73),(14,10.27,7.73),(9.57,6.14,11.8),
          (6.29,3.74,13.47),(4.21,.1,13.86),depth=.24)


def swept(g, doctor):
    f = g.lock
    g.scalp()
    # Section above and behind the ear. The quiff sweeps across the crown
    # towards the actor's right before separating into three ranks of points.
    for sign in [1,-1]:
        # Crown under the lifted quiff. The close-set locks overlap the
        # cap right across the part, including the far side of the head.
        for i in range(5):
            z = sign * (i*2.09+.53)
            y = sqrt(1-(z/15.72)**2)
            f(3.34,(12.8,10.29*y,z*.71),(10.41,14.7*y,z*.91),
              (5.27,18.36*y,z),(0,19.2*y,z),(-6.74,18.86*y,z*1.12),
              (-12.84,15.03*y,z*1.13),(-17.71,10.86*y,z*.8),depth=.49)
        for i in range(7):
            z = sign*(i*1.92+.7)
            height = sqrt(max(.05,1-(z/15.4)**2))
            dy = -.8 if doctor else .4
            end = -18.2+.19*i if doctor else -21.3+.78*i
            f(3.08-.07*i,
              (9.7-.77*i, 11.2*height+2, z*.53-3),
              (2.7, 17.48*height+dy, z),
              (-6.4,16.66*height+dy,z*1.04),
              (-13.7+.45*i,11.48*height+dy,z*1.06),
              (end+2.3,4.9*height,z*.96),
              (end,1.7*height-1.11*i + 2*sin(i*2.1),z*.79),depth=.52,twist=.28*sign)
            f(2.63,(-5.31,15.7*height,z),(-12.91,13.7*height,z*1.03),
              (-18.02+8.93*(1-height),9.4*height,z*1.06),
              (-20.83+10.1*(1-height),3.71*height,z),
              (-19.16+13.2*(1-height),-1.82,z*.92),
              (-14.2+11.59*(1-height),-6.48-i*.37+sin(i*2.72),z*.81),
              depth=.52,tint=-.11)
        for i in range(8):
            a = .23+i*.18
            z,x = sin(a)*sign,-cos(a)
            h = (i%3)*1.16
            y = (-8.3 if doctor else -11.42)+h
            f(2.7,(-1+16*x,9,10*z),(-2+17.2*x,5,13.55*z),
              (-2.4+16*x,-1.5,13.06*z),(-3+13*x,-6.5,11.9*z),
              (-4.6+10.3*x,y,10.7*z),(-6.7+9.1*x,y-(2.91 if not doctor else 1.75),10.13*z),
              depth=.56,tint=-.21)
            f(2.07,(-2+17*x,6,13.61*z),(-3.6+17.2*x,-2,14.1*z),
              (-2.8+15*x,y+4,12.02*z),(-2.8+13*x,y,11.35*z),
              (-3.6+10.82*x,y-(1.62 if doctor else 2.8),10.36*z),depth=.47,tint=-.12)
        # Temples, short sideburns and curled tips just in front of the ear.
        f(2.53,(7.2,10.6,10.4*sign),(5.7,5.4,12.68*sign),(4.3,.87,12.17*sign),
          (3.55,-2.6,11.83*sign), (4.27,-4.06,11.62*sign),depth=.34,tint=-.16)
        f(1.07,(6.72,9,10.52*sign),(4.26,4.2,12.27*sign),(2.92,-.2,12.25*sign),
          (2.25,-3.21,12.96*sign),depth=.52,tint=-.12)
        for i in range(5):
            h = i*2.52
            f(3,(11.3-h*.34,7.83+h*.69,6.39*sign),
              (7.1-h*.32,4.51+h*.89,(12.96-h*.19)*sign),
              (-.82,2.6+h*.98,(15.23-h*.25)*sign),
              (-9.2,1.06+h*.81,(15.18-h*.21)*sign),
              (-14.97,(-1.6+h*.75),(12.9-h*.14)*sign),
              (-17.91-(0 if doctor else 1.2),(-4.17+h*.8) if doctor else (-3.1+h*.95),
               (8.23+i*.68)*sign),depth=.44,tint=-.1)
        for i in range(4):
            h = i*2.86
            f(2.19,(4,5+h*.86,(13.47-h*.13)*sign),(-4,2.47+h,(15.75-h*.26)*sign),
              (-11,.3+h,(14.82-h*.16)*sign),(-15.95,.1+h*.95,(13.77-h*.14)*sign),
              (-18.61,1.5+h*.94,(11.79-h*.3)*sign),tint=-.013)
        f(3.14,(-1.4,8,13.3*sign),(-4.3,2.3,14.18*sign),(-5.6,-2.42,14.37*sign),
          (-4.83,-5.73,13.22*sign),(-2.68,-8.31,11.66*sign),depth=.55,tint=-.14)
        f(2.11,(-6.2,6.7,13.88*sign),(-7.33,.39,14.35*sign),
          (-6.91,-4.11,13.78*sign),(-4.01,-8.63,12.7*sign),
          (-3.52,-10.86,11.72*sign),depth=.47,tint=-.09)
    # One open part to the actor's left. Each clump is designed in profile
    # and in the three-quarter view rather than repeated round the skull.
    s = 0 if doctor else 1
    f(3.87,(9.2,12.5,-4.1),(10.45,16.42,-2.48),(6.2,19.14,.73),
      (-.16,20.4,2.43),(-8.13,19.29,4.32),(-13.51,16.93,6.14),(-17.6,15.59,6.28),depth=.59)
    f(3.26,(10.7,12,-4.32),(11.84,15.62,.17),(9.09,16.53,5.41),
      (3.64,14.35,11.19),(-2.11,13.53,13.13),(-8.61,14.12,12.26), depth=.48)
    f(2.88,(8.7,14,-4.27),(10.51,15.85,-8.1),(7.12,14.43,-12.79),
      (2.56,11.93,-14.1),(-2.76,9.82,-15.22),(-7.52,9.27,-15.54))
    if doctor:
        f(2.42,(11.7,12.67,-4.1),(13.84,11.88,.32),(13.98,9.47,5.87),
          (11.61,7.13,9.59),(8.99,5.52,12.16),(6.67,2.18,12.54),depth=.36)
    else:
        f(2.43,(12.1,11.72,-4.11),(14.61,10.94,.09),(14.46,8.93,5.44),
          (13.04,6.66,8.83),(10.64,4.01,11.18),(10.14,1.27,11.68),depth=.37)
    f(3.78,(11,13,-4.1),(8.82,15.94,1.53),(6.55,14.67,7.47),
      (-.21,11.48,12.37),(-8,9.66,13.4),(-14.99,8.1,12.17),(-18.11-1.2*s,9.84,10.67))
    f(3.26,(10.4,13.7,-4.2),(11.17,14.76,.93),(10.84,11.57,6.66),
      (7.91,8.46,11.73),(3,6.9,14.24),(-3.1,5.05,15.23),(-9.76,5.34+s,15.35),depth=.35)
    f(3.54,(7.14,14,-5.13),(6.99,17.52,-1.65),(-.32,18.74,4.11),
      (-6.9,15.61,8.61),(-13.28,13.2,9.7),(-17.71,14.27+s,9.26),tint=.07)
    f(2.9,(11.32,12.86,-5.46),(12.87,14.01,.32),(12.81,11.04,5.1),
      (11.46,8.27,8.22),(7.6,4.79,12.14),(2.8,2.35,13.33),(-.95,2.87,14.2),depth=.29)
    f(2.63,(8.4,14.4,-4.65),(8,15.06,-9.28),(5.9,11.7,-12.14),
      (2.1,6.77,-14.53),(-2.63,3.7,-14.68),(-7.12,3.61,-14.14),depth=.42)
    f(2.71,(9.9,12.55,-4.55),(12.91,12.16,-8.81),(11.67,8.64,-11.85),
      (8.72,5.27,-13.71),(3.75,2,-14.03),(-1.73,.77,-14.28))
    if doctor:
        # Comb the weight to the temple. Only the two finer points below
        # reach the brow. Leave room for the rim of the spectacles.
        f(2.16,(10.93,13,-3.9),(13.6,12.12,.91),(13.93,9.27,4.87),
          (13.24,6.69,7.61),(12.22,4.87,8.94),(11.76,2.82,9.42),depth=.35)
        f(1.94,(11.25,13.36,-4),(14.41,11.31,-1.39),(15.18,9.13,.82),
          (15.34,7.15,3.18),(14.86,5.88,5.42),(13.96,4.36,7.45),depth=.36)
        f(1.31,(11.25,13.36,-4),(13.81,10.75,-6),(13.1,7.21,-7.83),
          (12.74,5.51,-9.23),depth=.36)
        f(.57,(13.32,11.13,3.07),(11.96,8.89,7.78),(10.89,6.97,9.15),
          (8.33,3.77,10.79),(6.22,2.01,11.62))
        f(.12,(12.1,12,-2),(13.16,10.93,5.28),(11.63,6.14,8.85),(8.31,3.12,11.2))
    else:
        # Forelock divided into asymmetrical sickles and a crossed fine point.
        f(1.91,(11.2,13,-3.4),(14.91,12.34,-.37),(15.56,8.25,2.36),
          (15.22,5.76,3.39),(15.33,3.35,3.03),(15.38,1.74,2.29),depth=.32)
        f(1.86,(10.44,13.2,-2.82),(13.77,12.84,2.76),(13.93,10.2,6.24),
          (12.53,6.0,8.97),(11.35,1.53,9.84),(11.99,-1.91,8.66),depth=.36)
        f(.87,(13,11.53,2.27),(14.6,8.95,5.98),(13.64,6.2,7.91),
          (12.85,2.75,8.74),(12.93,.68,8.32),depth=.25)
        f(.82,(14.3,12.38,-.45),(15.58,9.54,.16),(15.84,5.66,1.23),
          (15.58,2.45,.45),(15.65,.49,-.4),depth=.28)
        f(1.83,(11.09,12.8,-4.93),(14.9,11.62,-6.77),(16.21,8.24,-6.43),
          (16,4.63,-4.36),(15.21,1.75,-1.71),(15.22,-.49,.18),depth=.32)
        f(1.79,(10.78,10.2,-6.28),(13.47,8.14,-9.25),(13.29,4.3,-9.81),
          (12.55,1.26,-9.99),(12.64,-1.37,-8.96),depth=.34)
        f(1.97,(12.6,10.3,-7.28),(11.88,9.82,-12.42),(10.45,5.71,-13.91),
          (9.76,.05,-13.24),(8.33,-3.74,-11.29))
        f(1.72,(11.6,10.55,8.58),(9.52,5.48,11.98),(7.88,1.27,12.72),
          (7.89,-2.14,12.42),(9.78,-3.7,11.92))
        f(1.02,(9,5.88,11.44),(6.4,1.9,12.5),(5.29,-2.02,12.88),(6.92,-5.44,12.13))
        f(.24,(13.07,12.4,-7.52),(17.26,9.27,-6.52),(16.7,4.76,-4.29),
          (15.96,1.49,-1.86),(15.2,-1.28,1.41))
        f(.17,(15.5,11.94,-4.13),(17.18,9.26,-4.39),(16.58,6.33,-2.48),
          (15.13,4.68,.52),(14.68,4.21,2.11))
        f(.25,(6,14.5,-10.73),(12.31,11.49,-14.52),(11.7,6.51,-16.1),
          (10.09,.41,-15.55),(10.37,-2.65,-13.42))
        f(.26,(12.72,11.74,6.63),(13.21,7.51,7.33),(12.44,3.66,9.14),
          (11.89,.44,9.61),(13.02,-2.16,8.93))
    # Flyaways on the lit edge. They connect to the crown and lift away
    # from the locks already established by the broad guiding surfaces.
    for i in range(8 if not doctor else 5):
        a = i*.52
        y = 2.74+i*1.78
        f(.165 if i%3 else .34,
          (2.78,y+3.16,12.87-.33*i),(-4.66,y+2.59,15.45-.36*i),
          (-10.77,y+.42+sin(a),14.01-.34*i),
          (-15.13-1.5*sin(a),y+.41+sin(i*3.11),13.97-.3*i),
          (-17.1-2.33*sin(a),y+1.76+sin(i*2.41)*1.64,12.55-.3*i),depth=.49)
    if not doctor:
        f(.54,(9.84,14.06,-4.69),(8.18,17.52,-7.84),(5,16.16,-11.35),(5.82,12.91,-12.56))
        f(.18,(10.36,13.2,-4.4),(9.46,17.91,-7.77),(6.9,17.83,-10.1),(4.8,14.86,-12.9))
        f(1.14,(11.81,11.8,8.8),(11.77,7.22,11.43),(10.4,3.76,12.51),
          (9.21,.06,12.86),(9.46,-2.82,13.24),(11.17,-4.29,12.44),
          depth=.26,axis=(.84,0,1))
        f(.72,(12.44,11.9,7.17),(13.41,7.92,9.24),(12.68,5.76,10.07),
          (11.99,2.04,10.38),(12.33,-.71,9.71),(13.04,-2.91,8.99),axis=(1,0,.71))
        f(1.14,(8.19,7.72,11.18),(6.87,2.51,12.88),(5.06,-1.03,13.7),
          (5.24,-3.51,13.78),(6.63,-5.14,13.07),depth=.34,axis=(.3,0,1))
        f(.66,(7.41,6.08,11.83),(4.72,1.13,12.94),(3.69,-1.49,13.44),
          (4.02,-4.13,13.81),(5.07,-6.47,13.31),depth=.25)
        f(.58,(15.29,8.41,-6.27),(16.64,5.55,-4.88),(16.5,2.71,-3.18),
          (15.89,.52,-.5),(15.63,-1.55,1.31),depth=.28,axis=(1,0,0))
        f(1.31,(11.47,10.1,-10.55),(11.68,6.19,-12.56),(10.27,1.63,-13.57),
          (9.14,-1.87,-13.09),(8.62,-4.46,-11.86),(9.97,-6.08,-10.78))
    else:
        f(1.18,(11,13.86,-4),(14.88,11.91,-1.37),(15.91,9.23,1.18),
          (15.62,7.84,3.21),(14.99,5.63,5.37),(13.77,3.96,7.32),
          axis=(1,0,0),depth=.31)
        f(.68,(14.83,10.47,-1.15),(15.62,8.31,.45),(15.69,6.47,1.59),
          (15.36,4.77,2.24),(15.07,3.37,2.44),depth=.27,axis=(1,0,0))
        f(.59,(11.18,11.44,7.44),(12.23,8.13,8.83),
          (11.47,4.61,9.59),(11.59,2.42,9.21),depth=.39,axis=(1,0,.27))
        f(1.46,(10.2,11.77,7.97),(8.11,7.71,12.06),(5.57,3.01,12.88),
          (4.96,-1.8,12.76),(5.5,-4.05,12.59),depth=.29,axis=(0,0,1))
        # Closely cropped nape, pushed behind the ear.
        g.verts = [(x if x>=0 else x*.973,y if x>0 else y*.94,z*.991) for x,y,z in g.verts]
    feathers(g,doctor)
    # Short, broken contours on the lit edge. The ends lift clear of
    # the quiff and the ear, never dropping into the neckerchief.
    for s in (-1,1):
        q = .7 if doctor else 1
        for i in range(4):
            a = i/3
            y = 3.13+a*8.53
            z = (14.21-a*2.66)*s
            f((.71+.15*sin(i*7.1))*q, (4.32,y+1.94,z), (-2.08,y+1.81,z+s*2),
              (-10.19,y+.04,z+s*1.46),(-15.4,y-.89,z-s*1.33),
              (-19.42,y-1.68+i*.62,z-s*4.04),(-20.7-i*.34,y-.27+i*.64,z-s*5.91),
              depth=.6,tint=-.11)
            f(.138,(.72,y+1,z),(-7.11,y+.46,z+s*2.41),(-14.87,y-1.3,z+s*.26),
              (-19.37,y-1.62,z-s*2.41),(-22.33,y-.32,z-s*4.78),depth=.7)
        f(.19,(6.11,9.28,12.17*s),(4.31,7.34,15.65*s),(2.73,4.37,16.03*s),
          (3.18,1.88,14.82*s),(4.39,-.39,14.58*s),depth=.5)
    if not doctor:
        f(.88,(6.43,7.77,13.43),(5.21,3.47,14.38),(4.48,.78,14.94),
          (4.91,-2.41,14.2),(6.06,-4.51,13.39),(7.12,-5.11,12.68),depth=.37)
        f(.29,(7.14,6.09,13.02),(6.13,2.48,13.94),(5.4,-.37,13.54),
          (5.83,-2.96,13.06),(6.64,-3.83,12.76),depth=.37)
        f(.22,(13.78,8.95,-4.63),(16.81,5.44,-4.12),(17.32,3.47,-2.06),
          (16.79,.89,1.73),(15.11,-.07,4.02),depth=.53)
    else:
        f(.18,(13.92,11.2,-2.6),(15.51,8.33,1.45),(15.63,5.64,2.93),
          (15.34,3.14,3.28),depth=.55)
        f(.53,(9.96,13.15,-4.34),(13.22,13.86,-7.44),(14.09,11.47,-10.37),
          (12.86,8.06,-11.47),(12.53,6.44,-11.03),depth=.51)
        f(.19,(10.86,14.03,-3.49),(13.17,14.93,-7.44),(14.23,12.24,-10.61),
          (13.49,9.34,-11.32),(12.53,6.44,-11.03),depth=.61)
        f(.86,(12.4,11.73,-2.31),(13.77,9.46,4.42),(12.31,7.7,8.46),
          (10.13,4.86,12.17),(8.22,1.41,12.68),depth=.37)
        f(.28,(9.24,14.36,-3.57),(14.15,12.12,2.27),(14.27,8.49,6.41),
          (11.24,5.51,11.09),(9.42,2.46,12.14))
    if not doctor:
        f(.29,(13.21,11.69,-4.82),(15.78,10.62,-1.45),(16.29,6.15,3.27),
          (15.19,4.44,5.72),(14.41,1.61,6.52),depth=.47)
        f(.15,(11.85,10.83,-7.75),(16.68,8.43,-8.35),(17.37,5.14,-6.46),
          (16.78,3.12,-3.45),(15.22,1.32,.58),depth=.73)
    # The light has to describe the whole silhouette, not only the
    # normal of the tight cap. Carry coherent fans of split points
    # beyond the crown and leave sky between the fine edge and the mass.
    for s in (-1,1):
        q=.78 if doctor else 1.22
        for i,(height,spread,width,curl) in enumerate([
            (12.31,11.91,1.81,2.14),(9.01,13.63,1.71,1.23),
            (6.56,14.61,1.68,-1.42),(3.71,14.97,1.4,-3.07),
            (1.54,14.21,1.21,-4.11)]):
            arch=.73+sin(1.32*i)*.86
            x=-12.45+(.62 if s<0 else 0)
            length=(5.71+.72*sin(3.76*i))*q
            p=[(4.39,height+3.7,(spread-2.2)*s),
               (-1.56,height+2.18,(spread+1.39)*s),
               (-8.73,height-.16+arch,(spread+1.53)*s),
               (x,height-.79,(spread+.96)*s),
               (x-length*.72,height-1.42+.55*curl*q,(spread-.32)*s),
               (x-length,height-.89+curl*q,(spread-1.61)*s)]
            f(width,*p,depth=.42,axis=(.27,.31,s),tint=.019)
            if i in [0,2,4]:
                f(.58,*[(v+q*(.91-1.19*j/5),y+(.78 if i==2 else -.78)+.76*sin(1.7*j+i),z+s*(1.15-.113*j))
                        for j,(v,y,z) in enumerate(p)],depth=.46,tint=.16)
            f(.177,*[(v-q*(j/7),y-.61+.94*cos(j*.7+i),z+s*(1.18-.096*j)) for j,(v,y,z) in enumerate(p)],depth=.76)
        # An unbroken dark sweep behind the ear with two irregular ends.
        for i in range(3):
            x=-7.62+1.48*i
            y=(-10.71 if doctor else -13.36)-sin(3*i)
            f(1.77+(i%2)*.63,(x,3.66,13*s),(x-.87,.36,14.21*s),
              (x-.81,-4.97,13.68*s),(x+.59,-7.67,12.98*s),
              (x+1.28,y+1.66,12.12*s),(x+2.77,y,10.26*s),depth=.45,tint=-.178)
        if not doctor:
            # A lower arc flicks out beyond the far cheek.
            f(2.11,(10.22,11.66,6.36*s),(11.37,9.86,11.43*s),
              (11.85,7.57,14.59*s),(11.77,4.21,15.48*s),
              (11.52,.13,14.97*s),(11.18,-2.91,13.92*s),
              (11.67,-4.59,12.81*s),depth=.41,twist=.35)
            f(.54,(10.41,10.17,10.67*s),(12.56,8.66,13.28*s),
              (13.21,5.86,14.45*s),(13.,2.21,14.73*s),
              (12.06,-2.18,14.31*s),(12.48,-5.09,12.51*s),depth=.56)
            f(.17,(9.31,11.91,6.77*s),(11.32,11.42,11.18*s),
              (12.48,9.01,14.97*s),(11.91,5.04,16.6*s),(10.77,.04,16.54*s),depth=.58)
        # The barber's cut above the ear breaks into free points on the windward side.
        for i,(w,h,x) in enumerate([(1.72,3.69,-14.71),(1.13,.31,-13.63),(.94,-2.34,-11.77)]):
            extent=.69 if doctor else 1.
            offset=1.48 if i==2 else .52
            p=[(-3.44,h+5.41,s*14.04),(-8.93,h+1.73,s*14.42),
               (x+1.31,h-.61,s*(13.54+offset)),
               (x-1.51*extent,h-2.72*extent,s*(12.13+offset)),
               (x-2.09*extent,h-5.28*extent,s*11.4),
               (x-1.12*extent,h-7.44*extent,s*11.21)]
            f(w,*p,depth=.46,axis=(-.5,.11,s))
            f(.176,*[(a-.43*sin(j),b+.71*sin(j*.75),c+.79*s) for j,(a,b,c) in enumerate(p)],depth=.62)
        if doctor:
            f(1.28,(6.63,10.23,11.03*s),(5.82,7.73,13.51*s),
              (4.01,4.15,14.67*s),(3.57,.86,13.68*s),(5.02,-1.19,11.68*s),depth=.38)
            f(.28,(9.34,11.12,10.84*s),(7.47,8.27,13.96*s),
              (5.98,4.24,14.08*s),(4.64,.33,13.86*s),(5.46,-1.31,11.92*s),depth=.5)
    # Break up the round crown at the back. The outer points turn with
    # the swing of the head, leaving negative space above the collar.
    for s in (-1,1):
        for i in range(6):
            a=i/5
            end=-10.61+11.77*a+2.37*cos(i*2.43+s)+1.47*doctor
            tip=-16.61-4.77*a-1.86*sin(i*4.31+s)+.8*doctor
            z=s*(11.67-8.13*a)
            line=[(-2,11.1+6*a,z),(-8.16,10.18+6.89*a,z*1.17),
                  (-13.11,6.77+6.82*a,z*1.16),(-16.86,1.83+6.03*a,z),
                  (tip+.41,end+5.75,z*.87),(tip,end+2.13,z*.67+s*1.37),
                  (tip+1.94,end,z*.63+2.13*s)]
            f(2.16,*line,depth=.53,tint=.091*cos(i*2.86),twist=-.37*s)
            if i in (0,2,3):
                f(.27,*[(x-.84,y+.65*sin(j*1.17),z+.63*s) for j,(x,y,z) in enumerate(line)],
                  depth=.67,tint=.173)
        if not doctor:
            f(.57,(8.12,15.61,3.04*s),(4.41,20.01,7.11*s),(-2.4,21.41,8.84*s),
              (-8.11,19.31,9.73*s),(-10.65,17.28,9.44*s),depth=.47,tint=.1)
    # Leave actual sky between the broken edges. The longer planes end
    # in a reverse curl behind the ear, the short ones lift into the wind.
    for s in (-1,1):
        stretch = .424 if doctor else .87
        for i,(x,y,z,dy,width) in enumerate([
                (-6.51,12.04,15.21,3.7,.54),(-9.14,8.72,15.79,1.79,.83),
                (-12.14,6.54,15.22,-.41,.49),(-11.18,3.57,16.5,-1.97,1.07),
                (-9.37,.11,16.41,-3.43,.95),(-8.18,-2.35,15.75,-6.71,1.17)]):
            q = stretch*(1.16 if i%2 else .77)
            if doctor:
                x += 1.12
                width *= .67
                dy = [-1.33,-3.44,-2.56,-3.58,-2.75,-4.61][i]
                z -= .89
            p = [(5.51,y+3.47,(z-3.84)*s),(.46,y+2.3,(z-.39)*s),
                 (x*.43,y+1.34,(z+q*.74)*s),(x*.84,y+.32,(z+q*1.39)*s),
                 (x-2.81*q,y+.14+dy*.38,(z+1.96*q)*s),
                 (x-5.54*q,y+dy*.69-.44*cos(2*i),(z+2.26*q)*s),
                 (x-6.38*q,y+dy,(z+2.79*q)*s)]
            f(width,*p,depth=.39,tint=.041,twist=-.61*s,axis=(-.16,.12,s))
            f(.109,*[(a+.38*sin(j),b-.52+.98*sin(j*1.19+i),c+.67*s) for j,(a,b,c) in enumerate(p)],
              depth=.51,tint=.14,axis=(-.17,.34,s))
        # The top of the ear disappears into the sideburn.
        f(1.41,(7.35,6.23,12.22*s),(5.37,3.22,13.56*s),(3.36,1.04,14.39*s),
           (1.38,.04,14.86*s),(-.76,-.99,14.9*s),(-1.81,-1.99,14.67*s),
           depth=.42,tint=-.26,axis=(0,.41,s))
        f(.38,(6.47,5.07,12.92*s),(4.94,2.46,14.26*s),(3.11,.71,14.98*s),
           (2.41,-1.56,14.31*s),(3.61,-4.04,13.46*s),depth=.44)
        if not doctor:
            f(.66,(6.84,5.71,13.61*s),(4.54,3.24,14.03*s),(3.16,1.54,14.72*s),
              (2.64,-1.22,14.52*s),(3.31,-3.81,14.16*s),(4.26,-4.42,13.65*s),
              depth=.4,tint=-.21)
        else:
            f(.43,(6.16,15.39,3.81*s),(3.41,17.27,6.91*s),(-1.82,18.17,10.47*s),
              (-6.25,16.38,12.66*s),(-8.88,14.09,13.86*s),(-11.94,13.23,13.59*s),
              depth=.53,tint=.24)
    # Angle the bottom of the nape inward away from the standing collar.
    g.verts=[(x+.94*step(-5,-14,y)*step(1,-5,x),
              y+1.42*step(-7,-15,y)*step(1,-5,x), z) for x,y,z in g.verts]
    return g.model()


def braided(g):
    g.scalp()
    f = g.lock
    for s in (-1, 1):
        # The hair gathered into the tie is combed back against the skull
        # underneath two plaits which travel from the part to the nape.
        for i in range(8):
            a = i*.2
            y,z = cos(a),sin(a)*s
            f(3.27,(11,11.5*y+1,9*z),(4.26,17.44*y+1.11,13.95*z),
              (-2.7,18.97*y+.23,14.82*z),(-10.72,16.82*y-.31,13.29*z),
              (-16.71,11.79*y-.21,11.79*z),(-19.31,5.58*y-.27,7.63*z),
              (-18.53,1.43,1.41),depth=.53,tail=.14)
        for i in range(4):
            y = 3.81*i
            f(2.38,(4,2.3+y*.74,11*s),(-4.23,-.6+y*.76,13.12*s),
              (-10.74,-4.3+y*.84,11.73*s),(-16.2,-3.28+.54*y,7.66*s),
              (-18.48,1.33,1.4),depth=.56,tint=-.16)
        # The lower hairline tucks up into the braid. Individual hairs
        # cross the undercap and end behind the ties to break the hard cut.
        for i in range(7):
            a=i/6
            x=-5.32-9.1*a
            z=(14.04-4.17*a)*s
            line=[(x+4.5,6.47,12.34*s),(x+1.86,1.3,z),
                  (x,-3.21-.31*i,z*.986),(x-2.78,-7.17+sin(3.7*i)*.52,z*.89),
                  (x-3.68,-8.72+1.76*a,z*.68),(-17.88,-6.1,3.41*s),(-18.41,-1.6,1.77*s)]
            f(1.91,*line,depth=.61,twist=-.4*s,tint=-.05+.081*sin(i*3.6))
            if i%2==0:
                f(.29,*[(x-.6,y-.72,z+.9*s) for x,y,z in line[:4]],depth=.38,tint=.14)
        for i in range(3):
            a=i/2
            f(.29,(3.81,2,13.11*s),(.16,-1.18,14.33*s),(-3.42,-4.85,14.35*s),
              (-5.13-3.72*a,-8.26,13.64*s),(-5.22-2.74*a,-10.36,11.73*s),
              (-4.28-3.78*a,-12.83+1.21*a,10.28*s),depth=.39)
        plait = [Vector((x,y,z*s)) for x,y,z in (
            (7.42,15.03,3.6),(3.87,14.86,10.76),(-1.67,10.88,14.5),
            (-7.93,5.84,15.38),(-12.21,1.48,13.74),(-16.72,-1.73,8.22),
            (-17.88,.21,1.67))]
        for i in range(10):
            t = i/11
            side = (-1)**i
            path = []
            for j in range(6):
                v = j/5
                p = curve(plait, t+v*.158)
                n = (p-Vector((-2,0,0))).normalized()
                h = (curve(plait,t+v*.158+.02)-p).cross(n).normalized()
                path.append(p+h*(side*cos(v*pi)*2.21)+n*((sin(v*pi)-.28)*2.41))
            f(2.78-.46*t,*path,roundness=.59,twist=.68*side,tail=.16,depth=.71,tint=.045)
            # Two fine sweeps share the crossover of the plait. The thinner
            # one continues beyond the tip to bridge the neighbouring strand.
            for offset,w in [(.48,.52),(1.13,.123)]:
                pts=[]
                for j,p in enumerate(path):
                    normal=(p-Vector((-2,0,0))).normalized()
                    h=(path[min(j+1,5)]-path[max(0,j-1)]).cross(normal).normalized()
                    pts.append(p+normal*(.73+sin(pi*j/5)**.55*(1.37-offset*.18))+h*offset*side)
                f(w,*pts,depth=.58,tint=.14)
            if i%3==1:
                f(.16,path[0],path[1]+n*2,path[3]+n*4.16,path[5]+n*2,path[5]-h*1.7,depth=.67)
        # A broken edge below the strap. The tails of these ribbons
        # tuck under the braid, clear of the goggles at the crown.
        f(1.85,(11.6,9.56,10.42*s),(9.41,7.43,13.83*s),(5.86,4.17,15.14*s),
          (2.41,2.44,15.51*s),(-1.13,2.01,15.93*s),(-5.48,1.47,15.23*s),depth=.38)
        f(.88,(10.4,9.02,11.63*s),(8.13,6.85,13.92*s),(5.14,4.72,15.78*s),
          (1.08,3.46,16.41*s),(-3.83,3.63,16.75*s),(-7.41,4.84,15.78*s),depth=.45,tint=.08)
        f(.147,(8.33,6.66,13.04*s),(5.11,3.19,15.73*s),(.18,1.64,17.53*s),
          (-4.28,1.79,17.49*s),(-7.6,4.12,16.46*s))
        f(.24,(-11.76,6.16,14.87*s),(-15.23,5.39,16.42*s),(-18.83,4.41,16.16*s),
          (-21.64,5.04,14.78*s),(-22.8,6.77,12.64*s))
        # Short locks below the strap. Keep the leading edge clear of the ear.
        f(2.51,(9.8,10.54,8.96*s),(6.9,7.15,11.2*s),(3.71,5.49,13.23*s),
          (.15,3.5,14.03*s),(-3.6,2.63,13.84*s),(-6.16,3.51,14.27*s))
        f(1.14,(7.8,8.22,10.81*s),(4.51,4.08,12.62*s),(3.12,.41,12.43*s),
          (3.52,-2.47,11.47*s),(5.05,-4.24,11.13*s),depth=.47)
        f(.79,(9.2,8.14,10.2*s),(7.2,1.63,12.16*s),(5.73,-3.47,12.87*s),
          (1.84,-6.86,14.19*s),(-.18,-11.52,15.37*s),(.14,-14.49,14.74*s),
          (2.01,-16.07,13.16*s),depth=.26)
        f(.187,(6.7,1.52,12.86*s),(3.82,-3.61,13.4*s),(.25,-8.47,15.1*s),
          (-.34,-13.06,15.31*s),(2.18,-16.63,13.54*s))
        f(.24,(5.48,1.23,12.07*s),(5.39,-5.14,12*s),(6.81,-10.71,10.82*s),
          (7.27,-14.43,10.48*s),(6.37,-17.13,11.17*s),(4.87,-18.16,12.36*s),depth=.38)
        f(.15,(-4.53,11.71,13.61*s),(-8.5,10.31,17.39*s),
          (-14.77,9.13,16.23*s),(-17.56,10.77,13.37*s),(-17.38,11.99,11.97*s))
        f(.23,(-10.31,4.23,14.52*s),(-14.34,3.23,17.63*s),
          (-18.14,3.48,14.71*s),(-19.46,4.29,12.8*s))
        f(1.7,(-11.32,3.89,13.1*s),(-16.88,2.2,14.9*s),
          (-20.07,-.37,13.94*s),(-20.99,-3.46,11.21*s),(-20.01,-4.84,10.03*s))
    # Fringe opens off centre. The two broad planes group many smaller
    # filaments, with negative space at the eyebrows for the expression.
    f(2.35,(12.1,11.94,-2.1),(14.3,10.02,1.34),(14.51,8.42,4.29),
      (13.61,5.47,6.37),(12.47,3.18,7.62),depth=.37)
    f(2.47,(10.6,12.51,-1.05),(12.62,9.42,5.41),(11.66,7.71,8.57),
      (9.42,4.72,11.47),(8.83,.19,11.93),(10.62,-3.61,10.81),depth=.35)
    f(1.93,(12,11.34,-1.94),(15.16,9.48,-2.36),(15.67,6.68,-1.52),
      (15.28,3.31,.63),(14.77,.7,1.82),(14.81,-.59,1.86),depth=.32)
    f(1.03,(14.22,9.28,-2.33),(15.41,6.39,-.21),(15.52,3.56,-.06),
      (14.89,1.47,-.82),depth=.32)
    f(.42,(14.22,9.28,2.51),(15.2,6.54,4.14),(14.35,4.47,5.5),
      (13.54,1.63,5.93),depth=.29)
    f(.55,(11.44,6.13,9.8),(10.47,2.44,11.6),(11.11,-.72,11.64),
      (12.87,-4.69,10.62),(13.5,-7.18,10.64),(13.08,-9.24,11.58),depth=.31)
    f(.21,(10.66,7.43,10.11),(9.87,3.04,12.4),(10.72,-.71,11.68),
      (12.66,-3.14,11.56),(13.59,-7.33,11.29))
    f(1.37,(11.21,11.64,-2.5),(14.28,9.8,-5.55),(14.82,7.21,-6.21),
      (14.79,4.48,-5.11),(14.27,2.95,-3.57),depth=.32)
    f(2.57,(11.42,11.36,-4.22),(12.92,8.99,-8.4),(12.83,6,-10.65),
      (11.57,2.46,-11.15),(11.03,-2.35,-10.76),(11.94,-4.27,-9.56))
    f(2.27,(10.79,11.44,-6.17),(11.51,8.83,-11.11),(9.77,6.56,-13.81),
      (9.31,2.54,-14.88),(9.84,-.69,-14.18),(10.86,-2.25,-12.64))
    f(.37,(10.42,11.66,-6.31),(10.51,8.42,-13.11),(10.55,4.97,-15.84),
      (10.37,.05,-16.21),(10.91,-3.89,-15),(11.35,-4.46,-12.91))
    f(.24,(11.4,11.5,-3.41),(14.71,10.88,-7.75),(15.17,6.61,-7.47),
      (14.01,3.11,-5.58),(12.94,2.38,-4.68))
    f(1.74,(13.19,11.71,2.61),(14.41,9.14,6.09),(13.66,6.84,8.26),
      (12.07,5.04,10.21),(11.28,2.17,11.18),(11.7,-.54,10.73),
      (12.74,-2.89,10.16),depth=.32,axis=(1,0,.63))
    f(.75,(15.32,8.13,-1.15),(15.87,5.31,.24),(15.51,2.32,1.64),
      (15.09,.04,2.03),(15.22,-1.15,1.74),depth=.29,axis=(1,0,0))
    f(1.73,(10.89,9.82,-10.16),(12.26,7.32,-12.78),
      (11.55,3.12,-14.21),(10.79,-.51,-13.4),(10.91,-3.14,-11.71))
    f(.69,(11.44,7.43,-11.1),(12.61,4.88,-12.41),
      (12.23,1.17,-12.99),(11.37,-1.35,-12.52),(11.98,-3.64,-10.57))
    for i in range(4):
        a = i*.89
        f(.127, (4.4,16.61,4.3+sin(a)*3),(-2.34,18.77+cos(a),5.33+sin(a)*5.1),
          (-9.4,16.62+1.3*sin(a),9.21+sin(a)*4.32),(-14,12.72,10.84+cos(a)*2),
          (-13.81,9.99,12.84+sin(a)))
    for side in [-1,1]:
        for i in range(5):
            a=i*.69
            f(.26 if i%3 else .44,(11.34,11.5,5.41*side),(7.97,11.04,(10.91+a)*side),
              (4.76,8.1-a,(13.84+.19*a)*side),(-2.05,4.2-a,14.31*side),
              (-7.11,.7-a,13.24*side),(-11.43,-.53-a,10.83*side),depth=.49)
        f(.11,(8.11,7.2,12.11*side),(8.43,4.21,12.82*side),
          (9.68,1.23,12.7*side),(11.11,-2.12,12.09*side),(11.53,-5.2,12.14*side))
    # Freely hanging tip on the far side of the goggles. A warm blade
    # of hair should be visible just beyond the cheek at three quarters.
    f(1.11,(8.65,9.78,-10.49),(10.31,6.66,-13.04),(11.84,3.01,-14.32),
      (12.01,-.54,-14.65),(10.81,-4.81,-14.1),(11.16,-7.73,-14.66),
      (12.22,-10.72,-15.24),(12.09,-13.13,-14.77),(10.34,-15.19,-13.83),depth=.38,tint=.19)
    f(.27,(10.87,9.01,-10.83),(12.53,4.44,-13.92),(11.71,-1.28,-15.52),
      (10.86,-5.63,-14.58),(11.92,-8.21,-15.64),(12.58,-11.41,-16.41),
      (12.71,-14.17,-16.16),(11.98,-15.91,-15.44),depth=.5)
    f(.67,(5.09,6.77,12.41),(3.71,3.41,14.38),(2.69,1.71,15.01),
      (.73,-.11,15.13),(-1.57,-1.55,14.97),(-2.07,-2.5,14.58),depth=.37)
    # Long, fine S curves break the straight ends at the jaw.
    f(.22,(12.7,11.6,6.42),(14.24,8.91,9.17),(13.43,5.38,10.62),
      (12.88,.66,11.57),(13.26,-2.45,10.98),(14.22,-5.31,9.61),
      (13.81,-7.59,8.49),depth=.38,axis=(1,0,.3))
    f(.14,(13.41,7.43,8.73),(13.61,3.13,10.53),(12.71,.39,11.62),
      (13.41,-3.51,10.91),(14.48,-6.14,9.96),depth=.41)
    f(.21,(12.61,10.33,-6.46),(15.44,8.1,-9.76),(15.95,4.17,-11.27),
      (15.84,1.14,-11.63),(15.14,-1.78,-10.85),(14.01,-3.61,-8.79))
    f(.2,(12.67,11.76,-9.41),(14.53,9.02,-12.17),(15.6,5.19,-13.72),
      (15.84,2.13,-13.49),(15.26,.11,-12.32))
    for s in (-1,1):
        for i in range(3):
            off=i*.66
            f(.71-i*.23,(9.2,12.74,9.42*s),(7.73,12.34+off,12.24*s),
              (3.7,11.17+off,(15+off)*s),(-.33,8.97+off,(16.18+off)*s),
              (-4.09,5.17+off,(16.33+off)*s),(-8.78,3.21,14.83*s),depth=.39)
        f(.53,(11.93,11.41,5.26*s),(11.5,11.04,8.21*s),
          (10.41,9.64,12.17*s),(8.22,7.86,14.6*s),
          (5.21,7.16,15.43*s),(1.07,7.66,15.89*s),depth=.45)
    return g.model()


def cloud(g):
    g.scalp(True)
    f = g.lock
    rand = g.rng.uniform

    def clump(pos, n, span, fine=False):
        # An open C with an overhanging lip and a returning point. Reverse
        # direction and bank independently so adjacent curls interlock.
        n = Vector(n).normalized()
        tangent = n.cross(Vector((0, 1, .001))).normalized()
        vertical = tangent.cross(n).normalized()
        bank = rand(-2.45,2.45)
        sign = g.rng.choice([-1,1])
        radius = span*.691
        def arc(j, w):
            t = j/7
            u = (t*5.91-1.12)*sign+bank
            v = tangent*cos(u)+vertical*sin(u)
            return Vector(pos)+v*radius*(1.16-.58*t+w)+n*span*(sin(pi*t*.88)*.76-.12-.34*(1-t)**4)
        points = [arc(j,0) for j in range(8)]
        f(span*.75,*points,depth=.94,axis=n,roundness=.63,twist=.23*sign,
          tail=.009,tint=rand(-.19,.03))
        # A glancing stroke laid over the primary mass.
        if n.x>.47 or (n.x>-.49 and pos[1]>9.7):
            f(span*.262,*[arc(j,.44)+n*(.65*span*sin(pi*j/7)**.64) for j in range(8)],
              depth=.73,axis=n,roundness=.28,tint=.105)
        elif n.x>-.49 and pos[1]>-4:
            # Preserve the part and silhouette when thinning the under-layer.
            rand(0,1)
            rand(0,1)
        if fine:
            f(rand(.086,.162), *[arc(j,.85)+n*span*(.74*sin(pi*j/7)**.43) for j in range(8)],
              depth=.63,axis=n)
    # The volume around the sides is low and wide, thinning behind the jaw.
    # Angle zero is towards the nose. Stagger the rows over the visible cap.
    for y,x,z,n,span,front in [(-7.18,17.38,14.65,10,4.32,1.64),(-3.31,20.58,18.26,13,4.86,1.45),
                               (2.48,21.92,19.54,15,4.72,1.31),(7.58,20.31,18.91,16,4.75,1.04),
                               (12.26,17.12,16,15,4.07,.78),(16.16,14.66,12.44,12,3.94,.37),
                               (18.71,9.03,7.6,7,3.91,0)]:
        for i in range(n):
            a = front+(TAU-2*front)*i/(n-1 if front else n)+rand(-.071,.071)
            X,Y,Z = cos(a), (y-3.9)/17, sin(a)
            p = (-5.56+x*X+rand(-.88,.88),y+rand(-1.2,1.2)+1.37*X,z*Z+rand(-.55,.55))
            clump(p,(X,Y,Z),span*rand(.86,1.11),g.rng.random()<.42)
    clump((-3.7,19,0),(.11,.9,-.18),4.18)
    for i in range(6):
        clump((.81+sin(i*2.81)*3.69, 6.3-i*2.2, -16.89),(.33,.2,-1),3.75,i%2)
        clump((-5+sin(i*2.81)*4.3, 6.3-i*2.2, 18.89),(-.03,.2,1),4.02,i%2)
    # A broken foreground row shapes the hairline above the brows. A few
    # narrower locks turn back towards the temple and the communicator.
    for x,y,z,r in [(11.13,10.61,.18,3.95),(10.97,11.68,-4.22,3.79),
                    (10,10.62,-8.4,3.89),(10.8,9.71,5.88,3.76),
                    (8.26,9.94,9.8,3.72),(7.13,11.97,12.28,3.3),
                    (6.46,8.73,-11.83,4.08),(5.87,5.81,-13.84,3.62),
                    (6.1,6.1,12.81,3.2),(2.66,4.13,14.3,3.08),
                    (5.05,15.34,8.6,4.66),(6.82,15.36,-6.9,4.65),
                    (7.73,15.11,1.21,3.85)]:
        clump((x,y,z),(x+.77,y*.51,z),r,True)
    f(1.26,(12.61,10.08,3.17),(14.44,8.76,5.98),(14.62,7.54,5.52),
      (14.83,6.5,4.13),(14.77,6.88,2.42),(14.46,7.91,2.38),
      roundness=.46,depth=.68,axis=(1,0,.16))
    f(.16,(13.45,9.16,4.28),(15.12,7.71,5.89),(15.32,6.35,5.14),
      (15.28,5.97,3.43),(15.08,6.44,2.12),(14.23,7.68,2.04))
    for s in [-1,1]:
        f(1.64,(9.13,9.41,s*10.84),(6.11,5.3,s*12.42),(4,2.33,s*12.53),
          (2.42,.9,s*12.66),(1.84,-.54,s*12.21),tint=-.23)
        f(.25,(7.74,8.4,s*11.33),(7.31,5.39,s*11.72),
          (5.61,2.52,s*12.28),(4.16,.84,s*12.57))
    # Pull the part behind each ear into the main volume, then leave a
    # fringe of irregular curls for the light to catch. Keep the visible
    # ear free for Juno's receiver.
    for s in [-1,1]:
        for i in range(7):
            t=i/6
            clump((-8.21+7.86*t,-7.39+12.95*t, s*(15.31+1.96*t)),(.35,-.24,s),4.44-1.23*t)
            clump((-10.1+1.02*i, -8.47+.58*i, s*(11.71+.48*i)),(.26,-.63,s),3.29)
        for i in range(10):
            t=i/9
            a=.82+t*.94
            clump((-4.86+cos(a)*18,13.13-16.42*t,s*(15.4+3.57*sin(pi*t))),
                  (.11+.56*(1-t),.37-.74*t,s),2.94,.23<t<.69)
        for i in range(5):
            clump((5.84-i*.81,9.92-i*1.74,s*12.8),(.34,-.01,s),2.96)
    # A contact shadow behind the curls. This solid follows the *inside*
    # of the swept volume and keeps the stars out at the three-quarter turn.
    for sign in (-1,1):
        f(6.78,(1.2,8.64,sign*10.64),(-3.6,4.39,sign*16.83),
          (-6.21,-.4,sign*17.2),(-7.52,-5.32,sign*15.23),
          (-8.27,-8.77,sign*12.53),depth=.56,axis=(0,0,sign),roundness=.38,tint=-.28,tail=.48)
    for i in range(6):
        clump((5.42-1.25*i,5.22-2*i,-15.1-i*.33),(.62,-.24,-1),3.32,True)
    # Curls along each cheek. Two tiers turn over their neighbours and
    # tuck back into the shadow, leaving a few fine ends against the sky.
    for s in (-1, 1):
        for x,y,z,r in [
                (-8.41,-8.3,16.22,2.75),(-5.1,-6.44,18.48,3.36),(-10.8,-5.8,18.64,3.1),
                (-9.74,-2.1,20.7,3.21),(-6.75,-1.6,21.47,3.37),(-4.17,-3.39,20.32,2.67),
                (-3.53,2.27,21.29,3.18),(-.22,.42,19.86,2.62),(1.61,3.46,19.96,3.47),
                (5.72,6.62,19.18,3.03),(6.17,9.48,17.58,3.49),(8.87,10.31,14.78,2.97),
                (9.34,12.49,11.5,3.25),(8.78,14.29,8.1,3.12),
                (-1.14,11.7,18.86,3.34),(-8.65,11.65,19.87,3.33),(-13.16,10.1,19.49,3.19),
                (-16.94,7.07,17.87,3.21),(-19.48,1.73,17.09,3.27),(-17.26,-2.19,17.91,2.96)]:
            clump((x,y+rand(-.58,.58),z*s),((x+8.3)/21,.38*(y-3)/8,s),r,g.rng.random()<.59)
        # A few deliberately asymmetric wisps break the C rhythm at the part.
        f(.83,(10.34,11.74,8.65*s),(11.88,9.41,8.89*s),(12.08,7.62,8.11*s),
          (12.4,6.43,6.8*s),(12.02,6.89,5.1*s),axis=(1,.09,s*.46),depth=.71,roundness=.49)
        f(.29,(11.24,10.89,8.14*s),(12.41,8.34,8.93*s),(12.56,7.23,8.36*s),
          (12.64,6.28,7.24*s),(12.56,6.39,6.46*s),depth=.83)
        for i in range(6):
            x=-13.52+i*1.68
            y=-5.64-i*.75
            u=18.53-i*.91
            f(rand(.08,.21),(x-1.6,y+2.2,s*(u-.9)),(x-.78,y+.9,s*(u+1.74)),
              (x+.69,y-.85,s*(u+1.72)),(x+1.64,y-1.14,s*(u-.09)),
              (x+.85,y-.33,s*(u-1.23)),depth=.85)
    # An angled lip turns round the front edge of the hair. The primary
    # rows bank away from the face, these turn back towards the temple.
    # Their roots sit inside the underlying mass at every viewing angle.
    for s in (-1,1):
        for x,y,z,r in [
            (1.91,-5.21,18.73,3.27),(3.18,-1.55,19.18,3.13),
            (4.48,1.28,19.92,3.87),(6.51,4.43,17.89,3.16),
            (7.46,7.63,17.28,3.37),(9.85,10.48,14.58,3.64),
            (11.7,11.54,10.7,3.51),(9.51,15.13,9.41,3.65),
            (7.21,14.86,15.16,3.4),(4.52,11.51,18.87,3.42),
            (2.56,7.88,20.88,3.73),(.73,4.01,22.1,3.64),
            (-2.04,-.87,22.73,3.51),(-2.58,-5.75,20.93,3.3),
            (-6.44,-7.53,18.84,2.93),(-.93,-8.71,15.37,2.33)]:
            # Keep the headset and the nearest helix readable at three quarters.
            tuck = 4.7*step(10.,-2.,y)*step(23,17,z) if s > 0 else .44
            clump((x-tuck,y+rand(-.39,.39),z*s),(1,(y-3)*.016,.42 if s>0 else .14),r*.92,True)
    # The outer, windward edge is a succession of smaller curling tips.
    for s in (-1,1):
        for x,y,z,r in [
            (-10.06,-6.83,19.14,2.9),(-12.1,-4.79,20.11,3.17),
            (-10.46,-1.26,21.87,3.24),(-9.44,2.31,22.83,3.75),
            (-10.4,5.7,22.62,3.42),(-7.61,9.64,22.12,3.16),
            (-5.34,13.05,20.16,3.35),(-3.45,15.64,17.47,3.49)]:
            clump((x,y,z*s),(.44,y*.027,s*.84),r,True)
    # A few loose S ends across the rim, drawn in pairs with independent tips.
    for s in (-1,1):
        for i in range(15):
            a=-1.17+i*.178
            v=Vector((-.72*cos(a),sin(a),s*.69*cos(a))).normalized()
            side=Vector((.72*sin(a),cos(a),-s*.69*sin(a))).normalized()
            front=v.cross(side).normalized()*s
            p=Vector((-6.02-14.2*cos(a),2.87+14.63*sin(a),s*(14.45+3.97*cos(a))))
            for k in range(2):
                radius=rand(1.29,2.38)
                pts=[]
                for j in range(8):
                    t=j/7
                    u=t*3.91-.43
                    pts.append(p+v*(sin(u)*radius+.31-k*.48)+side*(cos(u)*radius+.94*k)+front*(t*3.42-.88))
                f(rand(.12,.27),*pts,depth=.93,axis=v,twist=.46)
    # Tossed pin curls catch the light at the part. Close the far side of
    # the bob with smaller curls which do not cut across the silhouette
    # of the jaw as the head turns.
    for x,y,z,r in [(6.32,-4.76,-15.37,3.22),(4.13,-6.87,-14.18,2.99),
                    (6.33,-2.39,-17.66,3.97),(2.78,-1.12,-19.38,3.32),
                    (4.72,2.33,-20.2,3.31),(9.11,7.63,-15.8,3.59),
                    (11.24,10.8,8.4,2.91),(12.76,12.05,5.01,3.3),
                    (10.76,10.86,-4.54,3.36)]:
        clump((x,y,z),(1,.14,z*.036),r,True)
    f(.12,(13.8,9.24,3.92),(15.34,8.51,6.07),(15.84,6.15,5.18),
      (15.47,5.66,3.48),(15.34,6.22,1.99),(14.68,7.23,1.88))
    g.verts=[(x*.984-.09 if x<0 else x,y-.37*step(14,20,abs(z))+2.61*step(-3,-11,y),
              z*(1-.053*step(12,18,abs(z)))) for x,y,z in g.verts]
    return g.model()
