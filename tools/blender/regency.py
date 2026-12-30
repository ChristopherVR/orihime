"""Regency vanguard. All four roles share a joint layout and a set of
ceramic plates. The intact source stands at the same pivot offsets as a
Figure3. Role badges and alternate weapons are laid out on a separate rack.
"""
import sys
from pathlib import Path
from math import sin, cos, pi
sys.path.insert(0,str(Path(__file__).resolve().parent))

from forms import reset, save
from engineering import Frame, ENAMEL
from loft import block, turn

reset()
ENAMEL.update({
    'paint':'#B84034', 'scale':'#883939', 'seal':'#2C203B', 'iron':'#453754',
    'brass':'#FFBF56', 'gilt':'#B86F45', 'opal':'#FFF0BB', 'coal':'#130F25',
    'sight':'#FFAE32', 'blue':'#ABC6DF', 'edge':'#FBEEDD', 'blood':'#DD4859', 'blush':'#FF588C',
})
SIDES=(-1,1)
objects=[]

def shell(frame,kind,rows,n=16):
    shape=block(rows)
    shape.build(frame.cut(kind),n)
    return shape

def band(frame,kind,shape,a,b,d=.4,n=16):
    turn(frame.cut(kind),shape,lambda theta,t:a+(b-a)*t,d,.39,n)

def helm(f):
    # The bar of light sits behind a flared third eyelid and inside
    # the shadow of a brow. The profile narrows to a beaked respirator.
    shell(f,'seal',[(-15,7,7,4,0,.68),(-8,12,10,.6,0,.56),
          (-1,14,12,.4,0,.77),(8,13,12,0,0,.95),(13,8,9,0,0,1)],20)
    shell(f,'paint',[(-13,7,9,-3,0,.59),(-7,9,12,-5,0,.72),
          (2,13,13,-4,0,.6),(9,12,12,-3,0,.79),(14,8,9,-3,0,.82)],20)
    f.hull('coal',[(6,5,10.1,0,0,.57),(11,5,12.35,-.42,0,.47),
                   (15,3.55,10.96,-.57,0,.39),(17.5,2.4,7.16,-.89,0,.51)],16)
    f.plate('sight',[(-1.39,-10),(.69,-10),(-.61,0),(.69,10),(-1.39,10),(-2.4,0)],17.12,1.44,.2,'x')
    f.drum('opal',(17.57,-1.27,0),(18.39,-1.27,0),1.14,n=10)
    shell(f,'paint',[(1,16.88,13.63,.21,0,.56),(4,17.15,13.82,-.46,0,.54),
           (10,14.82,12.72,-1.47,0,.71),(15,10,9.41,-3,0,.84),(17.3,6,6,-4,0,.91),(18,1.5,2,-4,0,.94)],24)
    f.plate('brass',[(-14,9),(-13,12),(-2,13),(13,9),(20,1),(18,0),(6,6)],0,3,.44)
    f.plate('brass',[(8,16),(1,19),(-9,21),(-22,22),(-13,18),(-6,16)],0,2.82,.54)
    f.plate('gilt',[(5,15),(-4,16),(-16,20),(-11,15)],0,5)
    # Chin guard, mouth grille and paired cheek extrusions.
    f.plate('iron',[(3,-7),(11,-2.6),(17,-3.37),(15,-11),(9,-18),(3,-16)],0,15.2,.86)
    f.plate('brass',[(10,-3.18),(17,-3.56),(14.5,-11),(8,-18),(5,-16),(9,-9)],0,12,.72)
    for i in range(3):
        x=17.02-i*.85
        f.box('seal',(x,-5.45-2.27*i,0),(1.7,1.05,9-1.43*i),.29)
    for s in SIDES:
        f.plate('scale',[(-11,1),(-9,8),(1,12),(16,7),(19,1),(3,4)],s*10.7,4.5,.71)
        f.plate('brass',[(1,5),(17,3),(19,.5),(12,1),(3,2)],s*11.92,1.67)
        f.plate('paint',[(-10,-7),(-1,-1),(10,-2),(15,-7),(6,-15),(-3,-15)],s*8.63,5.63,.82)
        f.plate('gilt',[(-1,-6),(10,-4),(12,-5),(8,-10),(1,-14),(4,-9)],s*11.2,1.28,.26)
        f.drum('coal',(-4,0,s*10),(-4,0,s*14),6.23,n=14)
        f.drum('brass',(-4,0,s*13),(-4,0,s*14.67),5.54,n=14)
        f.drum('iron',(-4,0,s*14),(-4,0,s*15.27),4.07,n=12)
        f.drum('sight',(-4,0,s*15.3),(-4,0,s*15.65),1.34,n=10)
        f.plate('scale',[(-4,0),(-14,-2),(-19,-6),(-9,-14),(-6,-9)],s*10,3.57)
        f.plate('gilt',[(-5,-5),(-16,-7),(-9,-12)],s*12,1.12)
        # A swept ridge over each ear returns the crown silhouette into the cape.
        f.plate('brass',[(-7,2),(-10,8),(-27,12),(-17,6),(-13,2)],s*12,2.12,.48)


def roles(helm):
    for i,kind in enumerate(['Crest','Fin','Rampart','Scout']):
        f=Frame(kind,(0,0,0) if i==0 else (-35,120,48+29*i),helm if i==0 else None)
        if kind=='Crest':
            # Wardens keep a split aureole visible above their raised swords.
            for s in SIDES:
                f.plate('gilt',[(1,11),(9,14),(-21,31),(-13,19)],5*s,3.6,.56)
                f.plate('brass',[(8,12),(13,9),(9,16),(-27,35),(-20,27)],6.4*s,1.6,.34)
                f.plate('blood',[(5,15),(-18,29),(-23,31),(-7,15)],s*7.45,.78,.18)
                f.decal('opal',(9.3,14,s*7.1),(-24,32.53,s*7.1),.35)
            f.plate('brass',[(3,15),(15,9),(20,2),(17,10),(6,23)],0,3.4,.44)
            f.drum('sight',(12,12,0),(16,14,0),1.3,n=10)
        elif kind=='Fin':
            f.plate('brass',[(2,14),(10,14),(-17,33),(-16,25)],0,4,.69)
            f.plate('paint',[(-1,18),(-34,31),(-27,19)],0,2)
        elif kind=='Rampart':
            f.plate('brass',[(-13,10),(-6,12),(13,10),(16,4),(-11,4)],0,28,1)
            f.plate('paint',[(-10,16),(7,17),(17,8),(11,5),(-5,10),(-15,9)],0,25,1.1)
        else:
            f.drum('gilt',(-8,7,-11),(-21,22,-10),1.18,.58,n=6)
            f.drum('sight',(-20,21,-10),(-22,23,-10),.82,n=7)
        objects.extend(f.publish())


def chest(f):
    # Shingled plastron cut about a flexible underlayer. Leave space at
    # shoulder height for the raised arm that intercepts a shell.
    back=shell(f,'seal',[(-2,7.7,8.23,0,0,.7),(2,8.74,9,.2,0,.66),(8,8.1,8.3,.43,0,.68),
         (15,8.86,10.32,.7,0,.74),(24,10.2,12.6,.61,0,.62),(29,9.8,12.5,0,0,.7),
         (34,7.1,9.1,.46,0,.81),(36,6,6,.48,0,.77)],20)
    for j in range(4):
        def panel(u,v,d):
            a=(u-.5)*2.8
            span=10.8 if j==3 else 6.88
            height=1.1+5.56*j+span*v + min(abs(a),1)*3.15
            return back(height,a,d+1.21+.72*j+.68*sin(pi*v)-.43*abs(a))
        f.cut('paint').ribbon(12,4,panel,1)
        f.cut('gilt' if j<3 else 'brass').ribbon(12,1,lambda u,v,d: panel(u,.07*v+.12,d+.26),.46)
        for s in SIDES:
            for idx in range(2 if j==3 else 1):
                f.wire('brass',[panel(.5+s*(.28+.06*idx),v,.36) for v in (.26,.51,.79)],.15,4,2)
    for s in SIDES:
        def wing(u,v,d):
            a=pi+s*(.042+u*1.23)
            return back(2+4*u+v*27.2,a,2.15+.65*sin(pi*v)+d)
        f.cut('scale').ribbon(8,7,wing,1.26)
        f.cut('gilt').ribbon(8,1,lambda u,v,d: wing(u,.6+.04*v,d+.27),.41)
        f.plate('paint',[(-9,19),(-4,20),(5,30),(2,32),(-9,32),(-14,28),(-13,22)],s*10,5,.81)
        f.drum('seal',(-3,25,s*9),(-3,25,s*13),4.16,n=10)
        f.plate('brass',[(2,27),(7,22),(12,24),(15,29),(10,27),(7,30)],s*7.65,2,.47)
    # Collar surrounds the neck up to the lower rim of the helmet.
    neck=shell(f,'iron',[(30,9.4,11,-.3,0,.8),(33,9.6,10.6,-1,0,.8),
            (36,8.1,9.3,-1,0,.82),(38.8,9.6,10.51,-1,0,.78),(39.35,8.8,9.8,-1,0,.79),
            (39.74,5.35,6,0,0,.85),(46,5.57,6,0,0,.85)])
    band(f,'brass',neck,36.8,39,.33)
    # A long kite-shaped spine descends to the girdle.
    f.plate('gilt',[(9,.7),(11,.2),(16.7,21),(17,25),(12,33),(9,26)],0,6,.79)
    f.plate('brass',[(10,0),(16,18),(18,25),(14,32),(12,19)],0,4.52,.62)
    f.plate('coal',[(13,27),(16,32),(20,29),(17,24)],0,4,.49)
    f.drum('sight',(17,28,0),(20.3,29,0),2.12,1.68,n=8)
    for z in [-6.89,6.89]:
        f.drum('iron',(-10,26,z),(-14.8,30,z),4.7,n=10)
        f.drum('gilt',(-14.5,30,z),(-15.6,31,z),3.82,n=10)
        f.drum('ember',(-15.4,31,z),(-15.95,31.33,z),2.35,n=9)
    for j in range(3):
        f.box('iron',(-13.12+.42*j,17.7-3.2*j,0),(2.92,2.8,6.82))
        f.box('brass',(-14.68+.42*j,17.7-3.2*j,0),(.61,.6,3.96))


def pelvis(f):
    waist=shell(f,'iron',[(-6,6.28,8,0,0,.72),(-1,8,10.69,-1,0,.66),(3,9,11.55,0,0,.7),
                           (8,8.85,10.5,0,0,.69),(11,8,9.9,0,0,.85)],16)
    band(f,'gilt',waist,2.9,9,.84)
    band(f,'seal',waist,3.85,8.12,1.09)
    f.plate('brass',[(1.5,0),(6,-5.23),(10,0),(6,5.23)],11,2,.48,'x')
    f.drum('iron',(11,6,0),(12.24,6,0),2.53,n=6)
    f.drum('sight',(12.17,6,0),(12.7,6,0),1.23,n=6)
    for s in SIDES:
        f.plate('scale',[(-10,3),(0,8),(8,4),(10,-4),(-1,-10),(-10,-6)],s*10,4,.93)
        f.plate('paint',[(-9,5),(-2,10),(8,6),(10,1),(-1,-4)],s*12,3.45,.56)
        f.plate('brass',[(-9,3),(8,3),(6,1),(-.5,-1)],s*13.84,.62,.19)


def upper(f):
    # The crest of the pauldron echoes the crest on the helmet.
    shell(f,'iron',[(-21,3.7,4,.0,0,.8),(-17,4.54,4.2,0,0,.75),(-12,4.55,5,0,0,.72),
          (-5,5,5.62,0,0,.72),(2,4.1,5.19,0,0,.68),(4,2.2,3.1,0,0,.9)],12)
    for i in range(3):
        y=-16+i*3.46
        f.drum('scale' if i==1 else 'paint',(0,y,0),(0,y+3.51,0),5.19,5.71,n=10)
    f.drum('brass',(0,-16.8,0),(0,-15.66,0),5.41,n=10)
    pad=shell(f,'paint',[(-10,6.21,6.18,1,1.1,.59),(-7,8.23,8.32,1,1.63,.6),
          (-2,9.76,9.14,0,2.61,.5),(3,9,9.23,-.35,3.51,.54),(7,6.85,6.92,-1.1,3.3,.68),
          (9,2.13,4.67,-1,3.4,.72)],14)
    band(f,'brass',pad,-8.27,-6.62,.45,14)
    f.plate('gilt',[(-14,1),(-12,6),(-4,9),(10,6),(10,1),(-5,-5)],9.58,6.27,1)
    f.plate('brass',[(-14,4),(-6,8),(6,7),(11,5),(7,0),(0,-4),(-11,-2)],12.19,2.74,.58)
    f.plate('paint',[(-10,3),(-3,6),(7,4),(4,.6),(-2,-2.3)],13.7,1.08,.25)
    f.plate('brass',[(2,2),(0,4),(-17,10),(-11,4),(-4,2)],14.05,1.82)
    f.drum('sight',(1.3,2,13.99),(1.3,2,15.74),1.21,n=8)
    f.drum('gilt',(6.17,-2,4),(9.9,-2,4),2.24,n=8)


def vambrace(f):
    f.drum('iron',(0,0,-4.65),(0,0,4.65),4.73,n=12)
    f.drum('gilt',(0,0,4.44),(0,0,5.53),3.71,n=10)
    f.drum('coal',(0,0,5.5),(0,0,5.9),2.56,n=10)
    f.drum('brass',(0,0,5.84),(0,0,6.35),1.53,n=8)
    body=shell(f,'paint',[(-18.24,3.3,3.15,.4,0,.73),(-15.8,4.67,4.33,.14,0,.66),
          (-12,4.94,4.64,.2,.06,.52),(-4.56,5.66,5.28,0,.3,.69),(-2,4.6,4.83,-1,.2,.7)],12)
    band(f,'brass',body,-17.3,-14.99,.35,12)
    f.plate('scale',[(-5,-4),(-8,4),(-1,-4),(5,-9),(3,-15),(-1,-14)],4.21,3.47,.56)
    f.plate('gilt',[(-7,3),(4,-7),(2,-14)],5.89,1)
    f.plate('sight',[(-2,-5),(2,-8),(1,-10)],6.26,.45,.11)
    # Four articulated knuckle plates in a closed fist. Leave a channel at
    # the existing grip height so a blade shared by both hands seats cleanly.
    f.drum('iron',(.6,-20.5,-3.64),(.6,-20.5,3.64),4.1,n=10)
    f.plate('scale',[(-3,-17),(3,-18),(4,-23),(-3,-24)],3.57,2,.52)
    for i in range(4):
        x=-2.73+i*2.16
        f.drum('seal',(x,-22.6,2.31),(x,-22.9,-3.2),1.25,n=7)
        f.box('alloy',(x,-23.68,1.2),(1.81,1.49,2.84))
    f.drum('iron',(3.65,-18,-1.9),(1,-21,-4.44),1.84,n=8)


def legs(f,shin,shoe):
    thigh=shell(f,'seal',[(-29,4.5,4.3,0,0,.66),(-24,4.92,4.39,0,0,.78),
        (-14,5.34,4.9,0,0,.58),(-5,5.36,5.32,0,0,.74),(1,4.35,4.67,0,0,.86)],12)
    band(f,'gilt',thigh,-24.7,-23.25,.37,12)
    f.plate('iron',[(-6,-3),(3,0),(6,-7),(5,-21),(-4,-18),(-8,-8)],3.6,4.75,.85)
    f.plate('paint',[(-7,-5),(2,-1),(6,-8),(4,-19),(-3,-15)],6,3.21,.54)
    f.plate('brass',[(-6,-7),(4,-9),(3,-11),(-5,-10)],7.62,.84,.29)
    f.drum('iron',(0,-28.5,-4),(0,-28.5,5),4.86,n=10)
    shin.drum('gilt',(0,0,4.8),(0,0,6.4),3.4,n=10)
    shin.drum('recess',(0,0,6.27),(0,0,6.78),2.31,n=8)
    shin.drum('sight',(0,0,6.63),(0,0,7),1.07,n=8)
    base=shell(shin,'scale',[(-25,3.56,3.5,.1,0,.74),(-22,3.78,3.7,0,0,.71),(-14,4.8,4.62,-.25,0,.64),
          (-8,5.37,5.12,-1,0,.57),(-1.8,4.39,4.61,0,0,.8)],12)
    band(shin,'brass',base,-23.1,-21.78,.58,12)
    for i in range(3):
        shin.box('iron',(-5.8+i*.61,-8-i*3,0),(2.12,2.81,6.35))
    shin.plate('paint',[(-2,-3),(3,3),(6,-4),(5,-18),(2,-23),(-1,-15)],0,9.56,.88)
    shin.plate('brass',[(3,3),(7,4),(8,-2),(3,-21),(3,-5)],0,5.12,.39)
    shin.plate('iron',[(4,6),(7,3),(7,-1),(5,-4),(2,2)],0,6.4,.54)
    shin.drum('brass',(7,1,0),(8.4,1,0),2.51,n=6)
    shoe.plate('seal',[(-6,-5.46),(-5,2),(1,4),(6,.4),(14,-2),(14,-5.46)],0,8.36,.71)
    shoe.plate('iron',[(-6,-5.52),(-6,-3.6),(14,-3.5),(15,-5.52)],0,8.72,.4)
    shoe.plate('paint',[(4,-1),(8,.47),(13,-.38),(16,-3),(15,-4),(9,-3.4)],0,8.66,.73)
    shoe.plate('brass',[(11,-.55),(13,.24),(17,-4),(14,-4)],0,1.44,.33)
    shoe.drum('gilt',(.5,.1,3.82),(.5,.1,4.77),2.44,n=10)
    shoe.drum('seal',(.5,.1,4.76),(.5,.1,5.12),1.48,n=8)


def falchion(f):
    # The hot leading edge meets the filmed impact at (41,-9.6,0).
    f.drum('seal',(-11,0,0),(9,0,0),1.86,n=10)
    for i in range(5):
        x=-6.8+i*2.87
        f.drum('gilt',(x,0,0),(x+.56,0,0),2.08,n=8,bevel=.12)
    f.drum('brass',(-12,0,0),(-8,0,0),2.24,2.63,8)
    f.drum('coal',(4,0,0),(12,0,0),3.86,n=8)
    f.plate('blue',[(6,-3.32),(42,-11.52),(64.78,-2.4),(44.8,3.58),(14.6,4.7),(6,2)],0,2.71,.41)
    f.plate('iron',[(11,-3),(43,-9.21),(60.7,-2.57),(42,1.64),(21,2.91),(11,1.22)],0,2.94,.27)
    f.plate('ember',[(7,-4.72),(42,-12.6),(65,-2.4),(42,-9.56),(9,-2.51)],0,3.09,.21)
    f.plate('coal',[(10,-3),(39,-6.54),(52,-3.1),(35,-3.51),(17,.79)],0,3.16,.32)
    f.plate('sight',[(12,-.4),(19,1.12),(37,-2.48),(21,-1.57)],0,3.26,.18)
    f.plate('edge',[(15,3.38),(45,2.33),(60,-1),(45,4.24)],0,3,.19)
    f.plate('brass',[(4,-9),(11,-3.7),(20,10.44),(9,6),(5,1)],0,5.96,.62)
    for s in SIDES:
        f.plate('gilt',[(4,-8),(14,1),(16,7),(10,3)],s*3,.53,.16)
        f.drum('iron',(9.5,0,2.4*s),(9.5,0,3.85*s),3.04,n=12)
        f.drum('brass',(9.5,0,3.68*s),(9.5,0,4.24*s),2.47,n=10)
        f.drum('sight',(9.5,0,4.06*s),(9.5,0,4.73*s),1.79,n=10)
        for i in range(4):
            x=30+4.41*i
            f.decal('brass',(x,2,s*1.6),(x+1.63,.71,s*1.6),.31)


def equipment():
    pole=Frame('Pike',(-124,99,0))
    pole.drum('iron',(-31,0,0),(81,0,0),1.81,n=10)
    for x in [-30,-14,14,50,66,74]:
        pole.drum('brass',(x,0,0),(x+3.12,0,0),2.36,n=8)
    pole.drum('gilt',(73,0,0),(83,0,0),5.6,3.2,8)
    pole.drum('brass',(72,0,0),(75,0,0),9.3,n=14)
    pole.drum('coal',(74.9,0,0),(75.73,0,0),7.1,n=14)
    pole.plate('edge',[(74,0),(85,6),(116,0),(85,-6)],0,2.8,.47)
    pole.plate('iron',[(74,0),(84,3.86),(115,0),(84,-3.86)],0,3.5,.47)
    pole.plate('sight',[(76,0),(84,1.56),(104,0),(84,-1.56)],0,3.78,.21)
    rifle=Frame('Longarm',(-81,68,0))
    rifle.plate('iron',[(-21,2),(-12,3),(-2,2),(1,4),(23,4),(31,1),(19,-3),(4,-4),(2,-1),(-12,-7),(-21,-7)],0,5.2,.75)
    rifle.plate('paint',[(-21,2),(-17,4),(-4,4),(0,0),(-15,-3),(-20,-7)],0,5.8,.54)
    rifle.plate('coal',[(2,4),(9,6),(25,5),(24,2),(9,-4),(4,-8)],0,6,.63)
    rifle.drum('alloy',(19,1,0),(44,1,0),2.27,1.44,10)
    rifle.drum('brass',(39,1,0),(48,1,0),2.31,2.6,10)
    rifle.drum('coal',(47.5,1,0),(48.4,1,0),1.88,n=8)
    rifle.drum('sight',(48,1,0),(48.8,1,0),1.23,n=8)
    for j in range(4):
        rifle.box('brass',(11+3.5*j,1.1,0),(1.7,4.6,6.54))
    rifle.drum('alloy',(5,6.6,0),(14,6.6,0),2,n=10)
    rifle.drum('sight',(14,6.6,0),(16,6.6,0),1.56,n=10)

    board=Frame('Bastion',(-81,45,66))
    rim=[(24,-27),(33,-19),(36,0),(33,19),(24,27),(-17,24),(-36,13),(-46,0),(-36,-13),(-17,-24)]
    def face(k,offset,thick,scale):
        board.plate(k,[(y*scale,z*scale) for y,z in rim],offset,thick,1.17,'x')
    face('iron',7.8,7.8,1)
    face('brass',11.4,3.47,.987)
    face('paint',12.86,3.3,.903)
    face('scale',14.51,1.65,.74)
    for s in SIDES:
        board.drum('iron',(1,0,4*s),(7,0,4*s),2.65,n=8)
        board.plate('brass',[(29,0),(14,18*s),(7,20*s),(10,14*s),(17,0)],15,2,.46,'x')
        board.plate('gilt',[(7,16*s),(-4,18*s),(-19,12*s),(-36,0),(-16,6*s)],15,2,.46,'x')
        board.plate('sight',[(15,15*s),(11,20*s),(-13,18*s),(0,16*s)],16,1.52,.37,'x')
        for y in [-9,4,17]:
            board.drum('seal',(12,y,22*s),(15,y,22*s),1.65,n=8)
            board.drum('opal',(15,y,22*s),(15.6,y,22*s),.9,n=8)
    board.drum('seal',(13,0,0),(18,0,0),11.5,9.41,n=8)
    board.drum('brass',(17.81,0,0),(19,0,0),8.47,7.96,n=8)
    board.drum('iron',(18.84,0,0),(19.14,0,0),6.51,n=8)
    board.plate('sight',[(14,0),(0,4),(-19,0),(0,-4)],19.23,2.12,.51,'x')
    board.plate('opal',[(6,0),(0,1.46),(-11,0),(0,-1.46)],20.31,.53,.13,'x')
    dagger=Frame('Dagger',(-83,39,-12))
    dagger.drum('seal',(-9,0,0),(18,0,0),1.59,n=8)
    dagger.drum('brass',(4,0,0),(8,0,0),4.82,3.91,n=8)
    dagger.plate('blue',[(5,1.3),(16,4.81),(48,0),(14,-4.68),(5,-1.42)],0,3,.39)
    dagger.plate('iron',[(6,0),(16,2.75),(43,0),(14,-2.34)],0,3.36,.21)
    dagger.plate('sight',[(7,0),(15,1.19),(36,0),(17,-.85)],0,3.59,.21)
    for f in (rifle,pole,board,dagger):
        objects.extend(f.publish())


def vane_swords():
    """Two single edged swords nest within one sheath. The right blade
    sweeps out to a needle point. The left has a deeper parrying hook.
    Their pommels, guards and belt buckle share the same ruby lozenge."""
    for off in (False,True):
        f=Frame('Parrying' if off else 'Drawn',(107,50 if off else 83,-12))
        f.drum('seal',(-12,0,0),(8,0,0),1.62,n=12)
        for i in range(6):
            x=-9+i*2.84
            f.drum('gilt',(x,0,0),(x+.7,0,0),1.76,n=10,bevel=.15)
        f.drum('brass',(-12,0,0),(-9,0,0),2.74,2.16,n=10)
        f.drum('blood',(-15,0,0),(-12,0,0),.61,2.32,n=6,bevel=.1)
        f.drum('brass',(4,0,0),(11,0,0),2.47,2.08,n=12)
        # The cutting face is ivory at the spine, then a dark plum
        # fuller, then a light along the entire leading edge.
        tip=(64,4) if off else (78,6)
        t,h=tip
        f.plate('edge',[(8,2.3),(19,3.45),(.65*t,2.4),(t*.86,h-.54),tip,
                        (.76*t,h-4.4),(.39*t,-2.87),(9,-3.49)],0,1.61,.37)
        f.plate('iron',[(9,1.71),(18,2.91),(.64*t,1.56),(.97*t,h-.59),
                        (.72*t,h-4.89),(31,-2.21),(10,-2.63)],0,1.86,.22)
        f.plate('blush',[(10,-2.12),(.55*t,-1.76),(.75*t,h-4.63),tip,
                         (.83*t,h-4.55),(.57*t,-2.95),(19,-4.58),(9,-4.05)],0,1.82,.22)
        f.plate('gilt',[(9,.64),(18,1.66),(.57*t,.68),(t*.89,h-1.57),
                        (.55*t,-.1),(16,.36),(11,-.45)],0,2.07,.17)
        f.plate('brass',[(7,1.46),(11,4.68),(16,2.67),(25,1.38),
                         (18,.71),(11,-.18),(7,-2.55)],0,3.85,.38)
        f.plate('blood',[(8,1.52),(11,3.18),(16,2.1),(19,1.52),(13,.91)],0,4.09,.26)
        # A flared guard and two wire knuckle bows. The left guard curls
        # back to catch an opposing blade, the right guard flares forward.
        hook=[(8,0),(15,3.3),(16,9),(10,12.5),(3,12.2),(9,9),(9,6),(5,3)]
        wing=[(5,0),(9,6),(13,8.8),(26,11.8),(17,6.13),(13,1.36)]
        f.plate('brass',hook if off else wing,0,3.53,.42)
        f.plate('gilt',[(5,-.2),(10,-1.1),(11,-7.56),(5,-12.41),(-.43,-12.8),(5,-8)],0,4.5,.49)
        path=[(-10,-.6),(-9.42,-6.98),(-6.23,-10.12),(.25,-12.17),(6,-10),(8,-4.72)]
        for side in SIDES:
            f.wire('brass',[(x,y,1.32*side) for x,y in path],.54,n=8,steps=4)
            f.plate('seal',[(8,7.49),(15.3,.22),(8,-8.14),(2,0)],1.81*side,1.82,.43)
            f.plate('brass',[(8,6.51),(14,0),(8,-7),(3,0)],2.86*side,1.07,.25)
            f.plate('blood',[(8,4.94),(12.64,0),(8,-5.33),(4.32,0)],3.48*side,.93,.28)
            f.plate('blush',[(8,3.56),(10.31,0),(8,-3.51),(6.36,0)],4.02*side,.57,.14)
            f.plate('opal',[(7.82,2.79),(9.04,.38),(7.91,1.03),(7.34,1.98)],4.38*side,.27,.08)
        objects.extend(f.publish())


hip=Frame('Girdle',(0,61,0))
torso=Frame('Plastron',(0,5,0),hip)
head=Frame('Mask',(1.2,46,0),torso)
head.pivot.scale=(.72,)*3
arm=Frame('Mantle',(-.6,28,13.5),torso)
wrist=Frame('Bracer',(0,-20,0),arm)
thigh=Frame('Cuisses',(0,-2,5.1),hip)
shin=Frame('Greave',(0,-28.5,0),thigh)
shoe=Frame('Spur',(0,-25,0),shin)
blade=Frame('Falchion',(.6,-20.5,0),wrist)
helm(head)
chest(torso)
pelvis(hip)
upper(arm)
vambrace(wrist)
legs(thigh,shin,shoe)
falchion(blade)
vane_swords()
roles(head)
equipment()
for f in (hip,torso,head,arm,wrist,thigh,shin,shoe,blade):
    objects.extend(f.publish())

# Linked copies make a complete rest pose in the authoring file. Only
# one side ships in the binary. The engine mirrors it about the same joint.
def port(root,at,*chain):
    parent=root.copy_to_port(at)
    parent.scale.y=-1
    for frame,position in chain:
        child=frame.copy_to_port(position)
        child.parent=parent
        parent=child

port(arm,(-.6,28,-13.5),(wrist,(0,-20,0)),(blade,(.6,-20.5,0)))
port(thigh,(0,-2,-5.1),(shin,(0,-28.5,0)),(shoe,(0,-25,0)))
save('regency',objects)
