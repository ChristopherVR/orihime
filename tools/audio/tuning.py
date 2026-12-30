"""Contact crackle, the shortwave dial sliding into tune and wind at the observatory."""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt

sfx = Path(__file__).resolve().parents[2] / 'public/audio/sfx'
hz = 48000
rng = np.random.default_rng(301)
t = np.arange(hz*4)/hz

def print_fx(name, wave):
    buf = np.array(wave * .75 / abs(wave).max(), dtype='<f4')
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(hz),'-ac','1',
                    '-i','pipe:','-c:a','libopus','-b:a','96k',str(sfx/name)],input=buf.tobytes(),check=True)

def noise(lo,hi):
    return sosfilt(butter(3,[lo,hi],fs=hz,btype='band',output='sos'),rng.normal(size=len(t)))

def window(a,b,in_t,out_t):
    return np.clip((t-a)/in_t,0,1)*np.clip((b-t)/out_t,0,1)

def carrier(freq):
    return np.sin(np.cumsum(2*np.pi*freq/hz))

dial=window(.04,1.87,.71,.13)*(.035*noise(1300,4200)+.069*noise(240,800))
for f,at in [(160,.32),(483,1.16),(336,1.48)]:
    gliss=carrier(f+760*(t-at)**2+3*np.sin(t*11))
    dial+=gliss*np.exp(-((t-at)/.16)**2)*.015
for at in [.05,.74,1.59,1.61]:
    dial+=noise(310,3400)*window(at,at+.041,.0006,.039)*.12
dial+=noise(340,447)*window(1.67,3.87,.04,1.83)*.044
print_fx('tuning.ogg',dial)
subprocess.run(['ffmpeg','-v','error','-y','-i',str(sfx/'ice_wind.ogg'),
                '-t','11.33','-af','highpass=f=55,lowpass=f=3500,afade=t=in:d=1.04,afade=t=out:st=6.1:d=5.2',
                '-c:a','libopus','-b:a','112k',str(sfx/'hillwind.ogg')],check=True)
