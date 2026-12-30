"""Fourteen weapons from the Orihime and the Regency. All share the
wrist coordinates and strike / emitter points used by the animation rig.
Run with scripts/blender.ts parts armoury to build the editable rack too.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))

from forms import reset, save
from engineering import Frame, ENAMEL
from blades import sabre, maul, pike, claws
from sidearms import pistol, repeater, scatter, lancer

reset()
ENAMEL.update({
    'coal':'#181B33','leather':'#503942','copper':'#B56646','opal':'#FFF6C9',
    'quartz':'#F1FAFF','amethyst':'#66418B','sapphire':'#255BA6','lilac':'#BAA2F8',
    'carmine':'#AC2141','seal':'#552445','iron':'#443758','burgundy':'#722342',
    'blood':'#EE3848','saffron':'#FDB430','steel':'#557294','glacier':'#62D2DA',
    'core':'#72C8FF','live':'#BDEEFF','flare':'#FF542C',
})
objects=[]

def mount(name,x,y,pattern,*options):
    frame=Frame(name,(x,y,0))
    pattern(frame,*options)
    objects.extend(frame.publish())

for i,rare in enumerate([False,True]):
    x=178*i
    mount('duskblade' if rare else 'sabre',x+13,93,sabre,rare)
    mount('anvil' if rare else 'maul',x+16,53,maul,rare)
    mount('glasspike' if rare else 'pike',x+28,13,pike,rare)
    mount('hungry' if rare else 'claws',x+4,-26,claws,rare)
    mount('mirrorgun' if rare else 'pistol',x+69,-25,pistol,rare)
    mount('coldrepeater' if rare else 'repeater',x+110,-25,repeater,rare)
mount('scatter',83,-64,scatter)
mount('lancer',190,-64,lancer)
save('armoury',objects)
