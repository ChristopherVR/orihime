"""Rebuild the two open-cockpit vehicles and their local pivots."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from forms import reset, save
import strider, skimmer

reset()
parts=[*strider.build(), *skimmer.build()]
save('rides',parts)
