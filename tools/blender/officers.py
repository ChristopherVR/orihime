"""Build in the background with Blender 5.3. See docs/blender.md."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))

from forms import reset, save
from faces import sculpt, PROFILES
from groom import Groom, swept, braided, cloud, fringe

reset()
crew = [sculpt(id) for id in PROFILES]
crew.extend([swept(Groom('kaito'), False), braided(Groom('mira')),
             cloud(Groom('juno')), swept(Groom('reyes'), True)])
for i, ob in enumerate(crew):
    ob.location.y = (i%4-1.5)*55
for i,id in enumerate(PROFILES):
    hair = fringe(Groom(id))
    hair.location.y = (i-1.5)*55
    hair.location.z = -52
    crew.append(hair)
save('officers', crew, morph=True)
