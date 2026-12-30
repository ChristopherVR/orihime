"""The bridge, Earth Command and the Regency. Each design starts with a
loft, then changes the orbital width, jowl and chin independently. The
officers' dialogue, tongue and visor rigs use the same coordinates.
"""
from math import cos, sin, pi, sqrt
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))

from forms import reset, save, step
from faces import sculpt, PROFILES, g
from groom import Groom
from warden import garnet, updraft, VANE

# Underpaint, base skull, bridge, lip, cheekbone, jaw, chin length, chin
# projection and temple breadth. Widths are radial changes to a cross section.
MODELS = {
    'maro':    ('#E4A77D','#CFCCDE','mira',3.22,.35, .43, 1.02,.62, .16,.24),
    'ilma':    ('#F8D3C0','#D7CCFA','mira',2.45,.42,-.28,-.21,.08,-.27,-.32),
    'adeyemi': ('#794631','#9795A6','reyes',3.38,.67,.6, .72,.19,.09,.41),
    'elias':   ('#DCA47D','#694D47','kaito',3.39,.36,.0, .58,.39,.36,.09),
    'vael':    ('#C8CBA4','#E0D9BD','kaito',3.24,.28,-.47,-.51,.82,-.14,-.22),
    'corvane': ('#B7BE99','#503C38','reyes',3.72,.31,.55, .92,.43,.68,.55),
    'tessaly': ('#D4CBA4','#81223B','vane',3.24,.48,0,0,0,0,0),
}


def face(name):
    color, _, base, nose, lips, cheek, jaw, chin, jut, temple = MODELS[name]
    if base == 'vane':
        return sculpt(name, (color,nose,VANE,True,lips))
    profile = []
    for y, front, wide, back, side in PROFILES[base][2]:
        a = step(-7,-16.7,y)
        w = wide + step(.1,3.5,wide)*(cheek*g(y+4.7,3.3) + jaw*g(y+12.2,2.81) + temple*g(y-3.5,4.4))
        f = front + jut*a + .22*temple*g(y-2,4)
        profile.append((y-chin*a,f,w,back+jut*a,side+jut*a))
    return sculpt(name,(color,nose,profile,base in ('mira','juno'),lips))


def temple(groom, s, cropped=False):
    hair = groom.lock
    for i in range(6):
        a = i*.2
        line = [(10.23-1.7*a,7+6*a,(10.42-3*a)*s), (6-2*a,6+7*a,(13.17-2.18*a)*s),
                (.48-3*a,3.7+9.3*a,(14.81-2.65*a*a)*s),
                (-7.5-2*a,2+10*a,(14.36-2.92*a*a)*s),
                (-12.35,1.2+10.45*a,(12.12-2.7*a*a)*s),
                (-17.65,1+10.17*a,(7.45-2.6*a*a)*s)]
        hair(1.57,*line,depth=.42,tint=i*.02-.06)
        if i % 2:
            hair(.14,*[(x,y+.74,z+.57*s) for x,y,z in line],depth=.79,tint=.26)
    hair(2.44,(11,9,8.39*s),(9.18,5.73,11.53*s),(6,3.48,13.56*s),
        (4.41,.2,13.55*s),(4.1,-2.34,12.6*s),depth=.49,twist=s*.48)
    hair(.78,(9.32,8.34,10.53*s),(8.33,4.72,12.47*s),(5.1,2.17,13.68*s),
        (3.45,-1.07,13.43*s),(4.67,-3.82,12.18*s),depth=.36)
    for i in range(4):
        x=-5-i*2.6
        z=14.52-i*1.41
        h=-9.68+i*.38 + (2 if cropped else -1.7)
        hair(1.9,(x+1,4,s*z),(x,.13,s*(z+.1)),(x-.72,-4.17,s*(z-.4)),
             (x+1,h+1,s*(z-.2)),(x+2,h-1-1.2*cos(i*2),s*(z-1.4)),depth=.44,tint=-.065)


def slick(groom, short=False, crest=1):
    """Swept crown. High on the windward side, part at the left temple."""
    f = groom.lock
    for s in [-1,1]:
        temple(groom,s,short)
    for i in range(-5,6):
        a = i/5
        height = (1-a*a)
        z = a*11.39
        trim = .45 if short else 1.
        h = (1.32+.78*sin(.42*i+.41))*crest
        line=[(13.62-4.55*a*a, 7.38-2.23*a*a,z*.93),
              (14.98-4.76*a*a,9.1-1.84*a*a+.85*sin(i*1.27),z+.117),
              (13.6-6*a*a,12+3.1*height + trim*h, z*.88+.58),
              (7.38-3.8*a*a,13.35+4.76*height+trim*h,z+.94),
              (-.42,13.53+5.37*height+trim*h*.5,z+.7),
              (-9.57+1.87*a*a,12.23+4.96*height,z),
              (-16.19+2*a*a,8.61+4.5*height,z*.76),
              (-19.86+1.96*a*a,3.28+1.32*height,z*.68)]
        f(2.71+.41*cos(i*3.98),*line,depth=.38+trim*.11,twist=.19*a,tint=.08*cos(i*3)+.06)
        if i%2==0:
            f(.18,*[(x+.21,y+1.01,z+.61*cos(j*.92)) for j,(x,y,z) in enumerate(line)],depth=.71,tint=.28)
    for i in range(-5,6):
        a=i/5
        f(2.42,(-12.9,10.1,a*7.13),(-17.28+2*a*a,6.52,a*8.47),
          (-19.97+4*a*a,1.45,a*9.56),(-18.87+4*a*a,-4.6,a*9.94),
          (-15.34+3.4*a*a,-9.08,a*8.68),(-11.65+2*a*a,-12.52+1.81*cos(i*1.32),a*7.73),
          depth=.54,tint=-.075)


def breaker(groom, w, points, turn=0., lift=.39, tint=.05, wisp=.0):
    """A swept lock plus a loose filament leaving the crest of its wave."""
    groom.lock(w,*points,depth=lift,twist=turn,tint=tint)
    if not wisp:
        return
    arc=[]
    side=1 if points[len(points)//2][2]>0 else -1
    for j,(x,y,z) in enumerate(points):
        t=j/(len(points)-1)
        air=wisp*(sin(pi*t)**1.3)
        arc.append((x+air*step(-4,13,x),y+air*.83-.71*t,z+air*side*.91))
    groom.lock(.165,*arc,depth=.83,twist=.37,tint=.24)


def marcel(groom):
    """A low tucked knot and the wave across the captain's right temple."""
    f=groom.lock
    slick(groom,True,.76)
    for i in range(13):
        a=pi*2*i/13
        path=[]
        for j in range(10):
            t=j/9
            b=a+t*1.66
            r=1.49+6.07*sin(t*pi)
            path.append((-14.83-12.38*t,-5.29+r*cos(b)+.93*sin(pi*t),r*sin(b)))
        f(2.48,*path,depth=.67,twist=.43,tint=.02+.18*cos(3*a))
    # The hair at each side is folded down into the same gathering point.
    for s in (-1,1):
        for i in range(5):
            a=i/4
            breaker(groom,2.26,[(9,7+4*a,s*(9.4-2*a)),(5.4,4+7*a,s*(13.71-2.27*a)),
               (.2,1.14+9.16*a,s*(15.3-2.18*a)),(-8.2,1.36+7.52*a,s*(14.32-a)),
               (-15.44,1.67+4.78*a,s*10.1),(-20.27,-1.88,s*6.87),
               (-20,-5.53,s*3.34)],turn=s*.33,tint=.11-.022*i,wisp=1.68 if i==1 else 0)
        f(1.33,(10.82,9.27,s*9.96),(10.61,5.17,s*12.04),(8.75,.23,s*13.58),
          (7.38,-3.71,s*12.8),(8.2,-6.09,s*11.42),depth=.38,twist=1.2*s)
        f(.22,(7.4,11.72,s*11.26),(8.79,7.82,s*12.4),(9.58,3.21,s*13.51),
          (8.4,-2.77,s*13.35),(7.34,-5.21,s*12.27),depth=.63)
    # The part begins above the left eyebrow. The waves cross it diagonally,
    # opening to daylight where they turn above the other ear.
    for i in range(7):
        a=i/6
        line=[(13.6-6.1*a,9.45+6.1*a,-5.9),(15.07-5.77*a,12.58+6.15*a,-2.73),
              (16.1-7.24*a,11.26+8.27*a,3.11),(15.88-9.97*a,8.96+9.4*a,8.46),
              (12.68-10*a,7.12+8.64*a,12.86-2.56*a),(8.14-11*a,7.85+6.2*a,14.73-2.15*a),
              (2.18-11.8*a,9.23+3.39*a,15.13-3.3*a),(-4.74-9.6*a,9.7+1.5*a,13.41-3.3*a)]
        breaker(groom,2.84-.61*a,line,turn=.43-.41*a,lift=.39,tint=.14*cos(i*3.9),wisp=1.95 if i in (0,3,5) else 0)
    breaker(groom,1.29,[(14.2,9.13,-5.62),(16.1,11.45,-2.89),
      (16.71,10.2,2.29),(16.94,7.25,6.53),(15.8,5.64,10.64),(13.02,5.51,14.51),
      (9.36,6.4,16.83),(7.28,7.66,17.97)],turn=.05,lift=.58,tint=.27,wisp=1.16)
    for i in range(5):
        a=i/4
        breaker(groom,2.11,[(12.5-3*a,9.13+5*a,-4),(14.33-2*a,12.7+3.2*a,-6.75),
              (12.84-3*a,11.96+3.58*a,-9.32),(9.95-5*a,8.11+5*a,-13.68+2*a),
              (4.86-5*a,4.5+6*a,-15.34+2.1*a),(1-6*a,.13+7*a,-14.14+2*a)],
              turn=-.23,tint=.15,wisp=1.44 if i==1 else 0)


def falls(groom, warden=False):
    """Separate lower locks behind the collar from the two over the chest."""
    f = groom.lock
    for i in range(-9,10):
        a = i*pi/18
        s = sin(a)
        c = cos(a)
        wave = sin(i*6.76)
        h = -15+3.3*wave if warden else -48+8*wave+2*c
        line = [(-3-9*c,17.41-6*abs(s),9*s),(-3-14*c,11.7,14*s),
                (-2-18*c,2.76,16.12*s),(-3-16*c,-6.52,16.15*s)]
        if warden:
            line.extend([(-3-14*c,-12.5,14.6*s),(-1-11.32*c,h,12.9*s)])
        else:
            line.extend([(-5-14*c,-17,17.45*s),(-5-14.3*c,-29,21*s),
                         (-4-15*c,h-1,22.84*s+wave)])
        f(3.53,*line,depth=.45,twist=.28*s,tint=.094*wave-.03)
        if i%2:
            f(.28,*[(x-c*1.67,y,z+1.65*s) for x,y,z in line],depth=.62,tint=.2)
    for s in [-1,1]:
        for i in range(4):
            a=i/3
            z=s*(14.33+a*.51)
            h = -18.5+2.2*cos(i*2.17)+a*3.6 if warden else -41.12+6.1*cos(i*2.34)
            line=[(5.08,15.31,7.3*s), (7.96-8.76*a,10.12,(12.18+1.26*a)*s),
                  (7.44-7.92*a,4.3,z), (6.4-6.2*a,-3,z+.81*s)]
            if warden:
                line.extend([(8.2-8*a,-10.95,z-.56*s),(10.53-9*a,h,z-2.32*s)])
            else:
                line.extend([(5.5-7*a,-14.8,z+1.43*s),(4-8*a,-24.8,z+2.69*s),
                             (4.96-12*a,h,z+4.18*s)])
            f(2.03,*line,depth=.34,twist=-.44*s,tint=.14-.07*i)


def fringe(groom, warden=False):
    f = groom.lock
    for i in range(-5,6):
        a = i/5
        z = 10.9*a
        d = 2.67*sin(i*1.73)+.26
        y = 3.5 + 1.38*cos(i*1.17)-a*a*(5.2 if warden else 3.85)
        if warden:
            y+=a*3.37+1.
        f(2.63,(-3,18.96,z*.62),(4.2,18.22-4.7*a*a,z+.91),
          (11.33-2*a*a,14.42-3.17*a*a,z+.62),
          (15.07-3.78*a*a,9.36-1.17*a*a,z+d*.44),
          (16.05-4.6*a*a,5.7-3.36*a*a,z+d*.77),
          (14.31-4.1*a*a,y,z+d),axis=(1,.24,.11*a),depth=.38,twist=a*.27,tint=.08*cos(i*1.4))
    for i in range(-3,4):
        a=i/3
        z = 10.9*a
        f(.18,(11.8-2*a*a,14.29-5.27*a*a,z),
          (15.61-3.56*a*a,10.39-3.65*a*a,z+1.24),
          (16.87-4.11*a*a,6.55-2.54*a*a,z-.44),
          (15.67-5.27*a*a,2.56-1.91*a*a,z+.47),depth=.42,tint=.35)


def lys(groom):
    fringe(groom)
    # Flaring tips lift off the shoulder guards. Long paths carry the same
    # root weights and wind phase as the fringe.
    for i in range(-10,11):
        t=i/10
        a=1.52*t
        s,c=sin(a),cos(a)
        end = -94+28*t*t+6.55*sin(i*2.812)
        path=[(6,18.41,t*4),(-1-5*c,19.51-3.61*abs(s),s*11),
              (-3-12*c,14.4,s*15.21),(-3-16.6*c,8.67,s*16.13),
              (-3-17.78*c,.16,s*17.04),(-4-15.47*c,-13,s*18.44),
              (-13-10*c,-28,s*23.15),(-16-7.37*c,-48,t*36.3),
              (-23-3.22*c,end*.81,48*t+4.61*cos(i*1.77)),(-19+3.18*sin(i*1.82),end,56*t+4.42*sin(i*2.43))]
        groom.lock(4.23+.44*cos(i*.78),*path,depth=.37,twist=t*.21,tint=.114*cos(2.63*i))
        if i%2==0:
            groom.lock(.28,*[(x-1.49*c,y,z+1.56*s) for x,y,z in path],depth=.65,tint=.28)
    for s in [-1,1]:
        for i in range(3):
            groom.lock(2.6-i*.63,(4,17,4.17*s),(1,6,(15.29+i)*s),
              (-4.61,-14,(17.1+2*i)*s),(-11-i,-30,(21+4*i)*s),(-13,-43-4*i,(36+6*i)*s),
              (-21,-61+3*i,(40+9*i)*s),(-26,-67+4*i,(57+10*i)*s),depth=.45,tint=.265-.164*i)
    for s in [-1,1]:
        for i in range(3):
            t=i/2
            z=s*(13.47+1.91*t)
            line=[(7.42,12.92,10*s),(9.16,7.73,(12.17+t)*s),(9.85-2*t,1.21,z),
                  (10.36-4*t,-9.39,z+1.42*s),(9.61-6*t,-21.6,z+2.41*s),
                  (11.12-5*t,-36,z+3.31*s),(11.9-4*t,-52+6.3*t,z+1.81*s)]
            groom.lock(1.59,*line,depth=.49,twist=.34*s,tint=.18-.091*i)
            if i==1:
                groom.lock(.24,*[(x+1.32,y,z+.32*s) for x,y,z in line],depth=.61,tint=.24)


def steppe(groom):
    slick(groom,False,1.24)
    falls(groom)
    for s in [-1,1]:
        for i in range(5):
            a=i/4
            line=[(12.22,7.07+6*a,1.13*s),(15.1-3.92*a,11.35+3.61*a,3.39*s),
                  (15.54-5.1*a,13.2+2.84*a,7.8*s),(14.67-7.13*a,10.36+2.41*a,10.7*s),
                  (11.97-8.52*a,6.7+3.42*a,13.04*s),(10.12-8*a,.1+4.53*a,13.93*s),
                  (9.59-8*a,-4.1+5.57*a,13.56*s),(10.86-6.3*a,-11.21+7.55*a,12.42*s)]
            breaker(groom,2.57-.33*a,line,turn=-.32*s,tint=.11*cos(2.44*i),wisp=1.94 if i in (1,4) else 0)
        breaker(groom,1.11,[(14.1,9.01,2.53*s),(16.14,12.45,6.77*s),
          (15.78,9.26,9.68*s),(12.3,4.73,12.03*s),(11.28,-.16,12.46*s),
          (11.59,-7.74,11.13*s),(12.94,-12.6,9.63*s)],turn=s*.66,wisp=1.03)


def tousled(groom):
    """Elias. A loose double cowlick, low on the eye, away from his cheek."""
    slick(groom,True,.68)
    # The leading edge breaks into locks with distinct origins and tips.
    for index,(width,line) in enumerate([
        (3.28,[(7.42,14.42,-4.64),(13.34,16.18,-5.38),(16.77,13.2,-2.66),
          (17.29,9.18,1.28),(16.85,4.41,2.29),(15.9,1.9,5.21),(14.77,2.11,7.91)]),
        (2.19,[(10.42,12.36,-7.81),(14.93,14.77,-7.37),(16.8,11.86,-4.15),
          (17.78,8.06,-3.19),(16.89,4,-3.91),(15.88,1.92,-1.63)]),
        (1.39,[(14.25,9.22,-5.73),(16.92,9,-2.5),(17.86,6.95,.75),
          (18.45,3.16,.63),(17.12,.93,-1.14)]),
        (2.01,[(10.24,13.21,2.38),(15.82,11.42,6.7),(16.89,8.54,8.07),
          (16.17,4.83,10.63),(13.22,2.61,12.73),(11.74,-.49,13.8),(12.91,-1.94,12.95)]),
        (1.31,[(14.28,10.16,.32),(16.7,7.74,2.98),(16.37,4.75,4.51),
          (15.22,2.24,4.32),(15.04,1.22,3.08)]),
    ]):
        breaker(groom,width,line,turn=.66-index*.2,lift=.45,tint=.11*cos(index*4),wisp=1.04 if index%2 else 0)
    for s in (-1,1):
        for i in range(7):
            a=i/6
            tail=sin(i*2.68)
            line=[(10.91-9*a,12.63+3.2*a,-4.36),(14.5-10*a,15.86+4.68*a,-1+4.53*s),
               (13.81-11.73*a,14.84+4.1*a,8.29*s),(12.2-13.81*a,11.84+3.13*a,12.39*s),
               (10.22-16.72*a,8.3+4.74*a,15.25*s),(6.58-21.57*a,6.95+5.06*a,16.2*s),
               (3.03-20.18*a,5.58+3.66*a+2.5*tail,(16.78-5*a)*s),
               (2.81-19.74*a+cos(i*3.8)*3,1.56+5.86*a+tail*2.67,(16.87-6.61*a)*s)]
            breaker(groom,2.43+.41*tail,line,turn=.57*s,lift=.56,
                    tint=.13*cos(2.7*i),wisp=1.66 if i in (0,2,5) else 0)
        for i in range(4):
            a=i/3
            breaker(groom,2.41,[(8.25,5.71+5*a,11.7*s),(3.37,5.04+4.21*a,14.32*s),
                (-4.61,5.67+5.16*a,14.93*s),(-10.33,3.69+4.8*a,14.52*s),
                (-15.77,1.19+4.5*a,11.96*s),(-16.31,-2+5*a,9.56*s),
                (-14.77,-6.77+7.45*a+sin(i*4)*1.3,8.83*s)],turn=s*.92,tint=.07*i-.16)
        for i in range(6):
            a=i/5
            end=-6.21+14*a+2.73*sin(i*2.64)
            tip=-17.41-3.6*a+2.13*cos(3.95*i)
            breaker(groom,2.21,[(1,11.35+6.63*a,9.51*s),(-3,12.11+5.21*a,(12.06-2*a)*s),
               (-9.83,8.08+7.01*a,(14.53-5.67*a)*s),(-14.79,4.1+9.61*a,(12.86-5.02*a)*s),
               (-17.98,.18+9.96*a,(10.32-4*a)*s),(tip-1.28,end+3.36,8.22*s),
               (tip,end,6.33*s)],turn=-.41*s,tint=.198*cos(i*2.33),wisp=1.71 if i%2 else 0)
        breaker(groom,.71,[(7.1,14.63,-1.46),(13.39,19.53,s*1.34),(9.86,22.36,s*5.34),
          (5.1,23.41,s*8.63),(.63,21.47,s*11.24)],tint=.18)


def rake(groom):
    """Corvane's combed back crest is broken by one loose diagonal."""
    slick(groom,False,1.14)
    f = groom.lock
    for s in (-1,1):
        for i in range(6):
            a=i/5
            line=[(12.44-3.5*a,7.16+6.12*a,6.71*s),
                  (15.8-8.82*a,11.17+8.54*a,8.61*s),(12.8-15.17*a,14.25+3.74*a,10.63*s),
                  (5.79-16.51*a,12.93+2.82*a,13.65*s),(-3.31-13.34*a,9.31+5.63*a,14.75*s),
                  (-11.27-6.61*a,5.83+8.75*a,13.23*s),(-16.79-4.53*a,3.28+9.86*a,10.77*s),
                  (-12.7-5.27*a,-4.88+11.1*a+2.17*sin(i*5.2),7.67*s)]
            breaker(groom,2.95,line,turn=.51*s,tint=.12*cos(1.86*i),wisp=1.32 if i%3 else 0)
        for i in range(5):
            a=i/4
            f(2.23,(4,8.14,12*s),(-5,5+9*a,(14.81-4*a)*s),
              (-13.81,3.23+10*a,(12.47-3*a)*s),(-18.87,3.27+11.2*a,(10.67-3.81*a)*s),
              (-22.66+1.89*cos(i*4.14),4.95+10*a+1.65*sin(i*4.19),9.7*s),depth=.56,twist=.46*s)
    breaker(groom,2.15,[(9.37,12.7,5.77),(13.51,14.41,6.27),(16.91,11.9,7.13),
      (18.11,7.62,5.11),(17.72,5.48,.63),(17.26,2.95,-1.28),(15.79,.12,-2.25)],wisp=1.12)
    f(.69,(14.45,12,2.68),(17.37,9,2.23),(17.46,6.41,-1.07),(14.89,3.3,-4.51),axis=(1,.11,0))


def command(groom):
    """A cropped crown, with a beard cut to the new jaw profile."""
    f = groom.lock
    # Short close-clipped curls with a slightly receding widow's peak.
    for i in range(-7,8):
        a=i/7
        z=a*12
        h=cos(i*4.17)
        f(1.89,(13.31-5.76*a*a,6.85-.8*a*a,z*.92),
          (14.26-6.45*a*a,9.8-2.63*a*a,z),
          (11.03-7.96*a*a,14.36-3.7*a*a,z),
          (4.91-4.27*a*a,17.83-4.6*a*a+.39*h,z+.58),
          (-1.7,19.39-7.72*a*a,z+1.04),
          (-10.93,16.82-8.12*a*a,z-.37),(-16+2*a*a,8.54-6*a*a,z*.84),
          (-18.4+2.3*a*a,3.15-3*a*a,z*.74),depth=.58,tint=.081*h)
    for i in range(-5,6):
        a=i/5
        w=.77*sin(i*4.17)
        f(2.38,(4,16.77-1.61*a*a,9.3*a),(-4.52,18.96-4.84*a*a,9*a+1.18),
          (-11.31,16.66-4.46*a*a,10*a+.34),(-16.69+3.35*a*a,12.75-2.93*a*a,10.81*a),
          (-19.09+4.47*a*a,7.56+w,11.17*a),(-20.71+4.38*a*a,1.91+w,10.32*a),
          (-18.04+4.26*a*a,-3+w,8.17*a),depth=.44,tint=w*.06)
    # Swept-back curls finish under the crown and curl into the nape.
    for i in range(-7,8):
        a=i*pi/15
        c,s=cos(a),sin(a)
        h=.78*sin(i*4.81)
        line = [(-2-9.55*c,11.43-3.73*abs(s),12.15*s),
                (-2-13.12*c,10.35-4.1*abs(s)+h,14.22*s),
                (-2-16.84*c,7.41-3.72*abs(s),14.6*s),
                (-2-18.67*c,2.4+h,15.06*s),
                (-3-17*c,-2.96,14.42*s),(-3.73-13.1*c,-6.89-1.27*c,13.11*s),
                (-5.76-8.13*c,-6.95-3.7*c,10.48*s)]
        f(2.13,*line,depth=.53,tint=h*.087-.08,twist=s*.23,roundness=.31,tail=.19)
    for s in [-1,1]:
        for i in range(3):
            a=i/2
            f(1.98,(12.22-a,6.53,(7.57+1.81*a)*s),(11.27-2*a,7.1-1.78*a,(10.83+1.33*a)*s),
              (8.32-3*a,7.75-3.53*a,(13.42+.81*a)*s),(1.37,9.66-5.3*a,(13.58+a)*s),
              (-3.27,8.37-4.31*a,14.5*s),(-8,6.41-3.04*a,12.53*s),depth=.49)
        for i in range(5):
            a=i/4
            f(1.83,(9.29,5.14,10.13*s),(9.54-4*a,3.1+a*5.64,12.13*s),
              (6-7*a,1.84+a*5.93,(13.75+.27*a)*s),(-1.5,1.51+6.71*a,14.97*s),
              (-6.67,2.51+7.47*a,14.04*s),(-11.3,1.63+5.76*a,11.72*s),depth=.39)
        f(1.31,(14.63,8.26,2.48*s),(13.92,7.13,5.18*s),(12.38,6.45,9.02*s),
          (9.41,4.85,12.5*s),(7.54,2.13,13.78*s),(4.31,.79,14.42*s),depth=.64)
        f(1.72,(6.25,3.46,s*13.14),(5,1.14,s*13.77),(4.78,-2.55,s*13.45),(4.85,-4.44,s*13.07))
    for s in [-1,1]:
        for i in range(8):
            a=i/7
            z=s*(13.52-7.61*a)
            x=4.82+8.86*sqrt(a)
            y=-2.98-6.34*sqrt(a)-.36*cos(i*3.5)
            f(1.91+.23*cos(i*3.15),(x-1.47,y+1.9,z-.76*s),(x,y,z),
              (x+.78,y-2.1,z-.26*s),(x+1.21,y-4.97,z-1.34*s),
              (x+.32,y-8.13-1.61*a,z-2.69*s),depth=.63,twist=s*.48,tint=.09*cos(i*1.8))
        for i in range(3):
            f(.86,(14,-7.62,0),(14.39,-7.65-i*.45,2.18*s),
              (14.17,-8.14-i*.43,3.82*s),(13.88,-9.45-i*.47,5.21*s),
              (13.88,-11.72,5.42*s),axis=(1,0,.25*s),depth=.41)
    for i in range(-6,7):
        a=i/6
        z=8.64*a
        x=14.25-a*a*2.34
        y=-11.65+2.63*abs(a)
        f(1.48,(x-1,y,z),(x,y-.88,z),(x+.53,-14.05,z*.89),
          (x+.14,-17.63+a*a,z*.71),(x-1.26,-20.46+4.42*a*a+.42*cos(4.4*i),z*.63),
          depth=.68,tint=.11*cos(3.2*i))


def hair(name):
    groom=Groom(name,MODELS[name][1])
    groom.scalp()
    {'maro':marcel, 'ilma':lys, 'elias':tousled,'adeyemi':command,'corvane':rake,
     'vael':steppe,'tessaly':garnet}[name](groom)
    ob=groom.model()
    if name=='tessaly':
        updraft(ob,groom)
    return ob


if __name__=='__main__':
    reset()
    objects=[]
    for i,name in enumerate(MODELS):
        for ob in [face(name),hair(name)]:
            ob.location.y=(i%4-1.5)*58
            ob.location.z=0 if i<4 else -89
            objects.append(ob)
    save('company',objects,morph=True, morph_normals=True)
