"""Mix the timed jump movement and the mechanical sounds of the loom.

Run with the private crossing.wav and drive.wav sessions in tools/.cache/score.
The game needs only the public Opus renders. Cue times follow src/sim/jump.ts.
"""
import subprocess
import numpy as np
from scipy.signal import resample_poly
from arsenal import RATE, OUT, recording, shape, print_mix


def seconds(a):
    return np.arange(len(a))/RATE


def score():
    # The brass cuts off as the ship folds (850), then returns on 1110.
    # Keep the harp audible through the middle, leaving room for the pilot.
    a = shape(recording('crossing')[:round(1530*RATE/60)], 27, 17800)
    t = seconds(a)
    db = np.interp(t, [0, 3.5, 7, 11, 13, 14, 15, 17.8, 18.75, 21, 25],
                      [7, 5.8, 7, 4.7, 1, .4, 6.2, 6.2, 1, 1.2, .9])
    end = np.sin(np.clip((t[-1]-t)/1.02, 0, 1)*np.pi/2)**2
    a = .93*np.tanh(a * (10**(db/20)*end)[:, None]/.93)
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-',
        '-c:a', 'libopus', '-b:a', '160k', str(OUT.parent / 'music/transit.ogg')
    ], input=a.astype('<f4').tobytes(), check=True)


def cut(start, end, speed=1, low=35, high=13500, fade=.05, attack=.002):
    y = recording('drive')[round(start*RATE):round(end*RATE)]
    y = resample_poly(y, 100, round(100*speed), axis=0)
    t = seconds(y)
    return shape(y, low, high) * (np.clip(t/attack, 0, 1) * np.clip(t[::-1]/fade, 0, 1))[:, None]


def mechanisms():
    # The chart confirmation throws two couplings on opposite sides of the hull.
    print_mix('warp', .205, (0, cut(0, 2.4, .88)),
              (round(RATE*.155), .42*cut(.115, 1.6, 1.15, 170)),
              (0, .19*cut(5.31, 6.72, .82, fade=.64, attack=.25)), room=(.67, .19))
    # Thirteen seconds of increasing turbine speed with a short intake of air
    # at the end. The three responses come from actual player input.
    coil = cut(4.165, 9.52, .38, 26, 4400, fade=.38)
    fast = cut(4.1, 9.55, .76, 117, 6400, fade=.28)
    pulse = .86+.14*np.cos(2*np.pi*(seconds(coil)*1.5+seconds(coil)**2*.27))
    print_mix('loom', .128, (0, coil*pulse[:, None]),
              (round(RATE*6.91), fast*.73), (round(RATE*13.69), cut(10.42, 10.8, .8, fade=.02)*.5),
              room=(.5, .12))
    latch = cut(.1, .49, 1.53, 194, 9200, fade=.12)
    t = seconds(recording('drive')[:RATE])
    strings = sum(np.exp(-t*(5+2*i))*np.sin(t*2*np.pi*f)
                  for i, f in enumerate((293.66, 440, 880, 1174.66)))/(1+np.exp(-(t-.011)*350))
    print_mix('knot', .173, (0, latch), (0, .053*strings[:, None]), room=(1.04, .23))
    print_mix('fold', .235, (0, cut(10.766, 14.35, .83, 25, 6600)),
              (0, .41*cut(0, 2.15, .61, 28, 960)), room=(1.37, .31))
    print_mix('unfold', .238, (0, .56*cut(9, 9.55, 1.35, 180, 13800, fade=.23)[::-1]),
              (round(.135*RATE), cut(0, 2.4, .76, 26, 7300)),
              (round(.105*RATE), .59*cut(10.75, 13.74, 1.21, 78, 8900)), room=(1.65, .32))


if __name__ == '__main__':
    score()
    mechanisms()
