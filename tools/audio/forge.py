"""Print the three Nightforge beats with the impact ~35 ms into each sample.
The roof has a pickup. The core takes 660 ms to reach the compression wave."""
import scipy.signal as sig
from pathlib import Path
import subprocess
import numpy as np
import soundfile as sf

root = Path(__file__).resolve().parents[2]
hz = 48000
out = root/'public/audio/sfx'

def print_fx(name, wave, level, fade):
    # Print at a known peak for the in-game mixer, with a clean tail at a cut.
    k = np.minimum(np.clip(np.arange(len(wave)) / (.008 * hz), 0, 1),
                   np.clip(np.arange(len(wave))[::-1] / (hz * fade), 0, 1))
    wave = wave * k[:, None] * level / np.abs(wave).max()
    print(name, round(len(wave)/hz, 3), 's  RMS', round(10*np.log10((wave*wave).mean()), 1))
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(hz),'-ac','2',
                    '-i','pipe:','-c:a','libopus','-b:a','112k',str(out/(name+'.ogg'))],
                   input=np.asarray(wave,dtype='<f4').tobytes(),check=True)


def source(key,start=0,speed=100):
    x,rate=sf.read(root/'tools/.cache/score'/(key+'.wav'), always_2d=True)
    assert rate==hz
    x=x[round(hz*start):]
    return sig.resample_poly(x/np.amax(np.abs(x)),100,speed)

def layer(track,src,start,gain,pan=0.):
    at=round(hz*start)
    n=min(len(src),len(track)-at)
    track[at:at+n]+=gain*src[:n]*[1-max(0,pan),1+min(0,pan)]

blade=np.zeros((3*hz,2))
# The sword hits at .39. Follow the bounce at .51 with the lighter tone.
layer(blade,source('truss',.24,76),0,1)
layer(blade,source('blade-falls',.24,71),0,.58)
layer(blade,source('truss',.24,93),.127,.37,.08)
layer(blade,source('blade-falls',.24,82),.127,.21,.08)
layer(blade,source('slag',1.65,112)[:12000]*np.hanning(12000)[:,None],.24,.46,.17)
print_fx('blade_falls',np.tanh(blade*2.45),.82,.47)

beam=np.zeros((3*hz,2))
layer(beam,source('truss',.237,39),0,.83)
layer(beam,source('slag',0,89),.05,.72)
layer(beam,source('forge-falls',.05,125),0,.59,-.18)
print_fx('beam',beam,.74,.81)

ceiling=np.zeros((3*hz,2))
layer(ceiling,source('truss',.25,59),0,.96)
layer(ceiling,source('slag',.229,66),0,.76,-.21)
layer(ceiling,source('slag',.221,121),.33,.34,.38)
print_fx('slag',ceiling,.81,.72)

fall=source('forge-falls')
# Leave the bottom octave free for the score. Add grit in the mid band
# so the impact of the front also reads over phone speakers.
layer(fall,source('truss',.233,34),.58,.16)
layer(fall,source('slag',.17,67),.52,.21)
fall=sig.sosfilt(sig.butter(2,42,'highpass',fs=hz,output='sos'),fall,axis=0)
print_fx('implosion',np.tanh(fall*1.34),.75,1.6)
