"""Conform the two creature calls to the game clock. Shape short radio pings for
the survey buoys, and two distinct warning cues for roll and parry attacks."""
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

for path, name, start, length, level in (
    ('choir-call', 'choir_call', 1.62, 7, .68),
    ('choir-reply', 'choir_reply', 0, 5.75, .64),
):
    audio, rate = sf.read(root/'tools/.cache/score'/(path+'.wav'), always_2d=True)
    assert rate == hz
    print_fx(name, audio[round(start*hz):round((start+length)*hz)], level, .66)

def chime(name, tones, length, level):
    t = np.arange(int(hz*length))/hz
    signal = np.zeros((len(t), 2))
    for delay, freq, slope, sustain, vol in tones:
        x = np.maximum(0, t-delay)
        note = np.sin(np.pi * (2*freq*x + slope*x*x))
        note += .16*np.sin(2*np.pi * freq*2.012*x) + .092*np.sin(2*np.pi*freq*3.45*x)
        note *= np.exp(-x/sustain) * np.minimum(1, x/.004) * vol
        for side in range(2):
            echo = np.roll(note,int(hz*(.068 + .03*side)))
            signal[:,side] += note + echo * .12 * (t>.068+.03*side)
    print_fx(name, signal, level, .06)

chime('buoy', [(0,587,-2,.24,.8),(.15,880,-1,.3,.55),(.3,1174,0,.45,.4)], 1.75,.52)
chime('buoy_lost', [(0,587,-74,.14,.6),(.24,294,-56,.25,.75)], 1.34,.5)
chime('deflect_cue', [(0,1174,580,.045,.9),(.061,1760,460,.056,.74),(0,440,-500,.063,.7)],.335,.54)
chime('evade_cue', [(0,391,-760,.064,.68),(.053,264,-695,.092,.88)],.32,.59)
