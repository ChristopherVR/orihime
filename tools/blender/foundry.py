"""The Nightforge. The weaving machine at the heart of the Pall.
Local +Z looks across the court. Pulleys rotate about the Z axis.
Every component is a selectable assembly at its runtime pivot.
"""
import sys
from math import sin,cos,pi
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from forms import reset,save
from engineering import Frame,ENAMEL

reset()
ENAMEL.update({
    'coal':'#1B152B', 'night':'#38254C', 'iron':'#574365', 'silver':'#9984A1',
    'plate':'#843449', 'wine':'#531F36', 'gilt':'#BC6640', 'brass':'#F2AF56',
    'ivory':'#FFD69B', 'glass':'#FF8033', 'core':'#FFE69D', 'red':'#F13452',
})
sides=(-1,1)
objects=[]
tau=2*pi

def facet(f,x,y,z,w,h,t):
    for style,lift,k,d in [('coal',0,1,1.75*t),('brass',t,.9,.93*t),('wine',1.54*t,.71,.6*t),
                           ('red',1.85*t,.53,.51*t),('core',2.1*t,.21,.22*t)]:
        f.plate(style,[(x,y+h*k),(x+w*k,y),(x,y-h*k),(x-w*k,y)],z+lift,d,b=t*.24)

def rotate(poly,a):
    return [(cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y) for x,y in poly]

def rail():
    # Tangent slice of the rim, with hollow ironwork and a thin line of heat.
    f=Frame('Lip',(-248,0,140))
    f.box('coal',(0,-103,-6),(85,219,32),1.8)
    f.box('iron',(0,3,0),(84,8,39),1.3)
    f.box('gilt',(0,6,17),(84,2,5),.46)
    f.box('glass',(0,7,6),(70,2.1,3.9),.43)
    f.box('wine',(0,-39,8),(73,66,15),1)
    f.box('night',(0,-42,17),(64,44,6),.8)
    f.box('glass',(0,-46,21),(40,6,4),.73)
    for side in sides:
        f.plate('gilt',[(27*side,-10),(40*side,-6),(39*side,-178),(23*side,-80)],19,6,.84)
    objects.extend(f.publish())
    f=Frame('Grille',(-248,6,140))
    for y,w,mat,h in [(8,28,'night',16),(19,15,'gilt',4),(65,17,'night',8),(73,24,'iron',9),
                       (78,27,'brass',2.3),(82,21,'wine',7)]:
        f.box(mat,(0,y,0),(85,h,w),min(1,h*.24))
    f.box('glass',(0,72,8.61),(61,2.5,1.5),.34)
    for s in sides:
        f.plate('plate',[(10*s,20),(33*s,20),(42*s,4),(40*s,36),(15*s,59),(5*s,58)],-4,14,1.38)
        f.plate('brass',[(8*s,20),(33*s,45),(39*s,65),(17*s,50)],6,5,.64)
    f.plate('night',[(0,72),(22,44),(0,2),(-22,44)],8,15,1.4)
    facet(f,0,42,16,15,27,3)
    objects.extend(f.publish())

def pulley():
    hub=Frame('Wheel',(0,69,0))
    for mat,r,a,b,n in [('coal',59,-38,-8,32),('gilt',55,-10,4,24),('night',49,2,10,24),
                        ('glass',41,9,16,32),('wine',35,13,22,20),('brass',30,20,27,12),
                        ('coal',22,26,32,12),('core',15,30,35,10)]:
        hub.drum(mat,(0,0,a),(0,0,b),r,n=n,bevel=1.11)
    for i in range(12):
        a=i*tau/12
        hub.plate('iron',rotate([(20,21),(52,15),(123,9),(148,-12),(121,-20),(69,-5),(43,-13)],a),-12,21,1.21)
        hub.plate('plate',rotate([(39,12),(63,8),(135,4),(103,-7),(57,-3)],a),0,8,.95)
        hub.plate('brass',rotate([(41,12),(132,5),(94,5),(46,6)],a),5,3,.74)
        hub.plate('core',rotate([(71,4),(112,.23),(85,-3),(59,1)],a),5.45,1.31,.31)
        hub.drum('gilt',(50*cos(a),50*sin(a),4),(50*cos(a),50*sin(a),9),4,n=8,bevel=.63)
    # Annular rim in short arcs. Empty spaces stay open to the fiery sky.
    for i in range(24):
        a=(i+.5)*tau/24
        for mat,r1,r2,z,d,arc in [('coal',127,158,-13,40,.133),('iron',132,151,8,10,.129),
                                  ('brass',154,159,6,12,.131),('glass',125,128,10,6,.126)]:
            outer=[(r2*cos(q*arc),r2*sin(q*arc)) for q in (-1,0,1)]
            inner=[(r1*cos(q*arc),r1*sin(q*arc)) for q in (1,0,-1)]
            hub.plate(mat,rotate(outer+inner,a),z,d,.57)
        hub.plate('gilt',rotate([(146,-9),(165,-9),(171,-4),(171,4),(163,9),(146,9)],a),-12,24,1.7)
        hub.plate('brass',rotate([(135,0),(142,6),(151,0),(142,-6)],a),14,3,.6)
    objects.extend(hub.publish())

def spindle():
    f=Frame('Spindle',(259,0,-36))
    for mat,lo,hi,r,b in [('coal',-270,-47,63,62),('iron',-62,-19,65,75),('gilt',-21,0,76,59),
                          ('wine',-4,38,58,56),('plate',30,120,51,32),('night',115,254,31,36),
                          ('gilt',249,265,41,34),('iron',264,287,37,46),('brass',286,292,46,47),
                          ('wine',290,320,43,21),('red',316,373,22,6)]:
        f.drum(mat,(0,lo,0),(0,hi,0),r,b,12,bevel=1.72)
    for s in sides:
        f.plate('iron',[(s*22,34),(s*61,27),(s*44,116),(s*43,270),(s*26,253)],1,69,2)
        f.plate('brass',[(s*33,74),(s*48,103),(s*42,157),(s*39,297),(s*31,222)],37,6,1)
        for i in range(4):
            x= (9+i*7)*s
            f.drum('glass' if i!=1 else 'core',(x,104,32),(x,252,32),2.01,n=7)
        f.plate('night',[(s*25,233),(s*53,262),(s*61,351),(s*37,312)],5,34,1.28)
        f.plate('gilt',[(s*32,260),(s*53,278),(s*60,354),(s*49,310)],21,7,1.2)
        f.plate('brass',[(s*35,276),(s*49,291),(s*60,355)],25,3,.8)
    f.plate('wine',[(-39,24),(0,-70),(39,24),(22,100),(0,164),(-22,100)],44,38,2.8)
    facet(f,0,50,65,36,77,6)
    facet(f,0,284,36,24,48,5)
    f.drum('core',(0,315,0),(0,419,0),6,1.7,n=10)
    objects.extend(f.publish())

def shuttle():
    f=Frame('Shuttle',(0,69,56))
    f.box('coal',(0,0,0),(294,35,23),3)
    for s in sides:
        f.plate('iron',[(s*42,9),(s*129,23),(s*180,76),(s*149,-16),(s*80,-20)],1,36,1.86)
        f.plate('gilt',[(s*70,12),(s*130,21),(s*178,74),(s*147,6),(s*95,-2)],19,5,1.2)
        f.box('glass',(s*67,2,13),(63,4,6),.7)
    f.plate('plate',[(0,57),(73,0),(0,-51),(-73,0)],12,34,2)
    facet(f,0,0,31,37,63,5.1)
    objects.extend(f.publish())

rail()
pulley()
spindle()
shuttle()
save('foundry',objects)
