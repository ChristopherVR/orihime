"""Run in the background with Blender 5.3."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))

from forms import reset, save
from regalia import court
from armour import shoulder, marine, plates
from tailoring import sleeve, gauntlet, gloves, trouser, boots, shoes

reset()
pieces = []
for i,group in enumerate([sleeve(),gauntlet(),gloves(True),gloves(False),trouser(),boots(),shoes(),shoulder(),marine(),plates(),court()]):
    for ob in group:
        ob.location.y = (i-5)*21
        ob.location.z = [0,6.5,11.7,12.6,6,8,19,1,2.6,6,1][i]
    pieces.extend(group)
save('uniforms',pieces)
