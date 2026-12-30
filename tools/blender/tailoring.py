"""Tailored pieces of the shipboard and excursion uniforms.
Built on the outer (+Z) arm and leg, reflected at the other side at fitting.
Seams share the underlying cut including its creases. All the pieces keep
the bind pivot of the shoulder, elbow, hip or knee.
"""
from math import cos, sin, pi, exp
from forms import step
from loft import block, spow, turn, Cut

CLOTH = '#E8DCCD'
LEATHER = '#2C263B'
TRIM = '#AB232F'
GOLD = '#F9BF69'
MIDNIGHT = '#18294D'
PANTS = '#202A46'


def sleeve():
    def crease(a,y):
        f = step(-11,-18,y)
        pleat = sin(1.54*y+1.7*cos(a+.61))*.31 + sin(2.13*y-1.9*cos(a-.25))*.12
        shoulder = step(-12,2,y)*(.135*cos(5*a-y*.115)+.066*cos(8*a+y*.081))
        return f*pleat + shoulder
    shape = block([
        (-22.2,2.33,2.04,.22,0,1),(-21.32,3.31,3.14,.18,0,1),
        (-20,3.98,3.61,-.23,0,.97),(-19,3.96,3.64,-.33,0,.92),
        (-18.1,4.18,3.92,-.29,0,.93),(-17.12,4.11,3.92,-.22,0,1),
        (-16.31,3.96,3.86,-.13,0,1),(-15.51,4.45,4.14,-.1,0,1),
        (-14.3,4.15,4,0,0,1),(-13,4.34,4.23,0,0,1),
        (-10.7,4.68,4.43,.09,0,1),(-8,5,4.62,.18,0,.97),
        (-4.73,5.29,4.85,.1,.01,.95),(-1.73,5.64,5.12,.05,.17,.91),
        (.81,5.63,5.21,0,.21,.92),(2.2,5.43,4.91,0,.19,.93),
        (3.6,4.97,4.45,-.24,-.15,.92),(4.9,4.17,3.79,-.5,-.64,.94),
        (5.81,3.29,3.18,-.6,-1.36,.99),(6.2,2.74,2.28,-.62,-1.88,1)
    ],crease)
    base = Cut('sleeve',CLOTH)
    shape.build(base,32)
    edge = Cut('serviceBraid',TRIM)
    turn(edge,shape,lambda a,t:-13.77+1.1*t+.38*cos(a+.23),.32,.58)
    below = Cut('armBand', MIDNIGHT)
    turn(below,shape,lambda a,t:-14.86+.79*t+.38*cos(a+.23),.34,.58)
    roll = Cut('turnUp',CLOTH)
    turn(roll,shape,lambda a,t:-19.1+2.31*t+.52*cos(a+.08),.72,1.31)
    turn(roll,shape,lambda a,t:-17.33+1.15*t+.56*cos(a+.37),.85,1.23)
    shadow = Cut('sleeveDarts','#A5735A')
    light = Cut('sleeveLight','#F9EEDC')
    seam = Cut('sleeveSeam','#5E3E40')
    # Drape radiates from the attachment points at the front and back
    # of the shoulder board. Leave the crown of the deltoid unbroken.
    for y,a,drop,sweep,width,bow in [
            (3.84,-.32,-11.84,.55,.49,.091), (3.54,.42,-6.29,.28,.17,-.063),
            (4.06,2.79,-10.77,-.43,-.49,-.14), (3.44,2.24,-6.1,-.34,-.17,.056),
            (-12.64,-.42,4.82,1.24,.25,.087),(-12.57,2.87,5.8,-1.07,-.26,-.053)]:
        def drape(u,v,d):
            v1 = 1.006-v
            angle = a+sweep*v + bow*sin(v*pi)
            w = width*(v1**1.61+.106*sin(v*pi))
            return shape(y+drop*v,angle+u*w,.104+d)
        shadow.ribbon(3,12,drape,.195)
        light.ribbon(1,12,lambda u,v,d:drape(-u*.39,v,d+.003),.181)
        if abs(width) > .23:
            seam.ribbon(1,12,lambda u,v,d:drape(.072*u,.922*v,d+.042),.15)
    # One long topstitch on the back seam. A thin light is caught on
    # the raised edge, leaving the piped rank cuffs to carry the contrast.
    for cut,gap,off in [(seam,.023,.096),(light,-.032,.1)]:
        cut.ribbon(1,19,lambda u,v,d:shape(-13.1+v*16.93,1.96-.156*v+u*gap,d+off),.18)
    return [c.finish() for c in (base,edge,below,roll,shadow,light,seam)]


def gauntlet():
    shape = block([(-18.3,2.57,2.41,.05,0,1),(-15,3.32,2.84,0,0,1),
        (-12.11,3.79,3.51,0,.1,1),(-9.18,4.12,3.78,.17,.1,1),
        (-6.84,4.33,4.12,.13,.1,1),(-4.51,4.56,4.18,0,.1,1),
        (-2.19,4.3,4.04,-.07,0,1),(-.77,4.21,3.87,-.16,0,1),
        (.19,3.93,3.46,-.26,0,1),(1.59,3.56,3.14,-.19,0,1),(2.79,2.38,2.12,-.09,0,1)],
        lambda a,y: .26*step(-9,-3,y)*cos(y*2.38+3.36*sin(a+.81)))
    fore = Cut('lowerSleeve',CLOTH)
    shape.build(fore,24)
    cuff = Cut('gauntlet',TRIM)
    def top(a):
        return -10.3 + 1.48*sin(a) + .53*cos(a-1.1)**4
    turn(cuff,shape,lambda a,t:-17.67+t*(top(a)+17.67),.71,1.46)
    braid = Cut('gauntletGold',GOLD)
    welt = Cut('gauntletEdge','#422336')
    turn(welt,shape,lambda a,t:top(a)-.84+.79*t,.96,.61)
    turn(braid,shape,lambda a,t:top(a)-.61+.53*t,1.09,.43)
    turn(braid,shape,lambda a,t:-17.44+.26*t,.89,.28)
    for s in (-1,1):
        welt.ribbon(1,7,lambda u,v,d:shape(-17.26+(top(1.48+s*.67)+17.11)*v,
            1.48+s*(.64+u*.042)*(.68+.32*v),d+.84),.32)
    gauntlet = Cut('gauntletInset','#261F31')
    gauntlet.ribbon(5,5,lambda u,v,d:shape(-15.81+v*(4.72-1.9*abs(u-.5)),
        1.49+(u-.5)*.68*(.57+.42*v),d+.92),.52)
    signal = Cut('gauntletSignal','#65E9F4')
    for j in range(3):
        signal.ribbon(3,1,lambda u,v,d:shape(-14.96+.89*j+v*.44,1.49+(u-.5)*.297,d+1.12),.41)
    return [c.finish() for c in (fore,cuff,braid,welt,gauntlet,signal)]


def gloves(gripping):
    prefix = 'grip' if gripping else 'hand'
    palm = Cut(prefix+'Glove','#F9F0E4')
    inset = Cut(prefix+'Inset','#B0A4A8')
    trim = Cut(prefix+'Trim',GOLD)
    knuckles = block([
        (-23.42,1.95,.68,.31,-.24,.84),(-22.88,2.66,1.01,.22,-.04,.72),
        (-21.96,2.97,1.32,.13,.17,.77),(-20.82,3,1.54,.06,.2,.8),
        (-19.28,2.82,1.71,.02,.02,.82),(-18.2,2.6,1.82,0,0,.96),
        (-16.61,2.54,2.12,0,0,1),(-15.82,2.13,1.86,0,0,1)])
    knuckles.build(palm,20)
    turn(inset,knuckles,lambda a,t:-18.9+t*.77+.22*cos(a),.18,.46,count=16)
    turn(trim,knuckles,lambda a,t:-18.57+t*.27+.22*cos(a),.26,.21,count=16)
    # Three sewn ribs follow the curve from the wrist to the knuckles.
    for j in (-1,0,1):
        inset.ribbon(1,6,lambda u,v,d:knuckles(-21.53+2.21*v,
            pi*.5+j*(.45-.21*v)+(u-.5)*.041,d+.076),.16)
    for i,(x,r,len_) in enumerate([(-1.98,.702,3.9),(-.59,.741,4.9),(.89,.76,5.3),(2.26,.712,4.87)]):
        h = -22.03 - min(2,i)*.17
        if gripping:
            # Two bent phalanges wrap the hilt, clear of the thumb.
            p = [(x,h+1.16,.69),(x,h+.04,.97),(x+.04,h-.53,.46),
                (x+.05,h-.59,-.54),(x+.21,h-.37,-1.76),(x+.26,h+.56,-2.42),
                (x+.36,h+1.49,-2.29),(x+.34,h+1.9,-1.88)]
        else:
            c = (3-i)*.31+.11
            p = [(x,h+.76,.21),(x+.05,h-.49,.18),
                (x+.18,h-len_*.51,-.12-c*.41),(x+.27,h-len_*.71,-.22-c),
                (x+.33,h-len_*.91,-.49-c*1.45),(x+.39,h-len_,-.89-c*1.69)]
        palm.tube(p,lambda t:r*(1.08-.28*t+.074*sin(4*t*pi))*(1-.84*step(.85,1,t)),8,11)
    thumb = [(1.36,-18.91,.12),(2.61,-19.87,-.28),(3.57,-20.39,-1.42)]
    thumb += ([(3.51,-21.13,-2.64),(2.51,-21.76,-3.19),(1.39,-21.91,-2.99)]
              if gripping else [(3.87,-21.53,-2.16),(3.93,-22.84,-2.17),(3.71,-23.62,-1.99)])
    palm.tube(thumb,lambda t:(1.26-.61*t)*(1-.78*step(.88,1,t)),9,13)
    return [c.finish() for c in (palm,inset,trim)]


def trouser():
    cloth = Cut('breeches',PANTS)
    piping = Cut('breechesCord',TRIM)
    inset = Cut('breechesDarts','#0B1227')
    folds = Cut('breechesLight','#3B4665')
    def crease(a,y):
        return step(-16,-28,y)*(.19*cos(1.86*y+3.2*sin(a-.26))+.08*sin(2.21*y+a)) + .17*cos(5*a+y*.03)
    shape = block([
        (-30.7,2.81,2.42,.37,0,1),(-29.28,4.21,3.86,.28,0,1),
        (-27.1,4.36,3.97,.29,.08,1),(-25.76,4.29,4.16,.04,.08,1),
        (-24.27,4.5,4.22,.03,.11,.92),(-22.11,4.93,4.65,.05,.12,.97),
        (-18.6,5.49,5,.31,0,.91),(-12.57,6,5.43,.24,-.02,.96),
        (-8.18,6.21,5.76,.03,-.14,.92),(-3,6.63,6.09,-.23,-.19,1),
        (.2,6.31,5.87,-.43,-.29,1),(3.1,4.66,4.17,-.43,-.29,1)
    ],crease)
    shape.build(cloth,24)
    piping.ribbon(3,20,lambda u,v,d:shape(-29+v*29.12,1.48+(u-.5)*.21,d+.16),.36)
    for side in [-1,1]:
        inset.ribbon(2,16,lambda u,v,d:shape(-29+v*29,1.48+side*(.103+u*.041),d+.14),.31)
    for y,a,rise,sweep in [(-25.68,.89,3.2,-1.31),(-26.41,.71,2.13,-1.07),
                              (-7.32,.74,-4.21,-.78),(-8.96,.71,-2.91,-1.24),
                              (-24.48,2.53,2.43,1.78),(-12.28,2.67,-3.49,.67)]:
        def fold(u,v,d):
            return shape(y+v*rise+u*.89*(1.04-v),a+sweep*v,d+.143)
        inset.ribbon(1,7,fold,.28)
        folds.ribbon(1,7,lambda u,v,d:fold(-u*.46,v,d),.28)
    return [c.finish() for c in (cloth,piping,inset,folds)]


def boots():
    knee,shaft = Cut('knee',PANTS),Cut('boot',LEATHER)
    cuffs = Cut('bootCuff',TRIM)
    straps = Cut('bootStraps','#473241')
    brass = Cut('bootBuckle',GOLD)
    line = Cut('bootWelt','#100E19')
    shape = block([
        (-27.6,3.69,3.2,-.36,0,.97),(-24,3.88,3.18,-.41,0,1),
        (-22.5,3.79,3.12,-.4,0,1),(-20.4,3.84,3.21,-.49,0,1),
        (-18.04,4.12,3.56,-.6,0,1),(-13.7,4.8,4.18,-.67,0,1),
        (-10.3,4.97,4.38,-.51,0,.94),(-6.1,4.68,4.28,-.31,0,1),
        (-3.94,4.48,4.03,-.14,0,1),(-2.38,4.47,4.12,.07,0,1),
        (.27,4.39,4.09,.21,0,.97),(2.41,3.81,3.42,.19,0,1),(3.9,2.9,2.58,.14,0,1)
    ],lambda a,y:.16*sin(y*2.2+cos(a*2))*exp(-.085*(y+22)**2))
    shape.build(knee,22)
    top = lambda a: -6.96+1.64*cos(a)+1.22*max(0,cos(a))**9
    def main(a,t):
        y = -26.9+(26.9+top(a))*t
        return shape(y,a,.67+.31*step(.79,1,t)+.15*cos(2*a))
    shaft.rings(28,13,main)
    turn(cuffs,shape,lambda a,t:top(a)-1.76+t*1.75,1.21,.77)
    turn(brass,shape,lambda a,t:top(a)-.38+t*.22,1.31,.33)
    turn(line,shape,lambda a,t:top(a)-2.17+t*.42,1.11,.68)
    for s in [-1,1]:
        line.ribbon(1,11,lambda u,v,d:shape(-24.83+17.38*v,
            s*(.68+.23*v+u*.052),.81+d),.29)
    for j in [0,1]:
        turn(straps,shape,lambda a,t:-24.44+j*2.1+t*1.27+sin(a+.34)*(.51 if not j else 1.16),
             1.16 if j else 1.41,.73,count=22)
    for y in [-24.04,-22.5]:
        brass.tube([(4.66,y,1.23),(4.15,y+.24,2.98),(3.27,y+.61,4.12)],.13,6,6)
    for a in [.75,1.32]:
        brass.ribbon(1,5,lambda u,v,d:shape(-13.31+v*3.06,a+.062*u,d+1.13),.49)
    straps.ribbon(4,6,lambda u,v,d:shape(-13.2+v*2.83,.78+u*.54,d+1.02),.49)
    return [c.finish() for c in (knee,shaft,cuffs,straps,brass,line)]


def shoes():
    shoe,sole,edge = Cut('shoe',LEATHER),Cut('sole','#131323'),Cut('shoeEdge','#5D4151')
    rows = [(-5.73,1.74,-25.3),(-5.31,3.12,-24.08),(-4.21,3.82,-22.87),
            (-2,4.09,-21.89),(1.16,4.21,-22.08),(3.46,4.19,-23.83),(4.57,4.04,-24.58),
            (5.91,4.14,-25.57),(7.09,4.16,-26.06),(8.41,4.27,-26.34),
            (10.4,3.88,-26.48),(11.81,3.28,-26.83),(12.57,2.48,-27.14),(13.04,1.1,-28.22)]
    def at(a,t,kind):
        x,w,h = rows[round(t*(len(rows)-1))]
        d = spow(cos(a),.73)
        if kind==1:
            low,high = -30.5+step(9,14,x)*.73 + .61*exp(-.67*(x-1.2)**2),-28.72+step(9,14,x)*.34
            w += .36
            x = x*1.041
        elif kind==2:
            low,high = -29.21+step(9,14,x)*.34,-28.73+step(9,14,x)*.34
            w += .47
            x = x*1.04
        else:
            low,high = -29.37,h
        return (x,low+(high-low)*(.5+.5*spow(sin(a),.55)),w*d)
    for i,c in enumerate([shoe,sole,edge]):
        c.rings(20,len(rows)-1,lambda a,t:at(a,t,i))
    toe = Cut('toeSeam','#171426')
    toe.tube([(7,-29,-4.16),(7.39,-26.83,-3.42),(7.8,-26.16,-1.79),(7.96,-26.13,.0),
              (7.8,-26.16,1.79),(7.39,-26.83,3.42),(7,-29,4.16)],.115,5,13)
    return [c.finish() for c in (shoe,sole,edge,toe)]
