"""Print the closing performance without trimming the 76-second film clock."""
from pathlib import Path
import subprocess

root=Path(__file__).resolve().parents[2]
# Master -22.2 LUFS, peak -8.4 dBTP. Match North Star with a fixed lift.
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',
    '-i',str(root/'tools/.cache/score/afterglow.wav'),
    '-af','volume=4.1dB,afade=t=in:d=0.095,afade=t=out:st=75.5:d=0.5',
    '-ar','48000','-c:a','libopus','-b:a','160k',
    str(root/'public/audio/music/afterglow.ogg')],check=True)
