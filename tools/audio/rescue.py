"""Cut the retrieval mechanism to the simulation and close the Roll Call loop.

Original Sound masters are in tools/.cache/score. The browser needs only Opus.
"""
import subprocess
import numpy as np
from scipy.signal import resample_poly
from arsenal import RATE, OUT, recording, shape, print_mix


def selection(name, start, end, fade=.06):
    a = shape(recording(name)[round(RATE*start):round(RATE*end)], 38, 15500)
    t = np.arange(len(a))/RATE
    return a * (np.clip(t/.003, 0, 1) * np.clip(t[::-1]/fade, 0, 1))[:, None]


def score():
    # Let the final woodwind note decay under the initial snare pickup. Skip
    # the two seconds of dead air on the recording before each presentation.
    a = shape(recording('rollcall'), 30, 17500)[round(2.07*RATE):]
    n = round(.86*RATE)
    x = np.linspace(0, np.pi/2, n)[:, None]
    a[:n] = np.cos(x) * a[-n:] + np.sin(x) * a[:n]
    a = .88 * np.tanh(a[:-n] * .81/.88)
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-',
        '-c:a', 'libopus', '-b:a', '160k', str(OUT.parent / 'music/rollcall.ogg')
    ], input=a.astype('<f4').tobytes(), check=True)


def beacon():
    ping = selection('locator', .22, .58)
    print_mix('mayday', .124, (0, selection('locator', .17, 1.88)), room=(.48, .2))
    print_mix('signal_lost', .10, (0, resample_poly(ping, 4, 3, axis=0)),
              (round(RATE*.26), .64*resample_poly(ping, 7, 4, axis=0)), room=(.45, .13))
    # The clunk is a separate cue. An interrupted rescue never sounds complete.
    print_mix('winch', .16, (0, selection('winch', .238, .968, .16)), room=(.22, .1))
    clamp = selection('winch', 1.422, 2.26)
    print_mix('docked', .204, (0, resample_poly(clamp, 3, 2, axis=0)),
              (0, .7*clamp), (round(.18*RATE), .28*resample_poly(ping, 5, 6, axis=0)),
              (round(.34*RATE), .25*resample_poly(ping, 5, 8, axis=0)), room=(.55, .2))
    print_mix('order', .156, (0, selection('winch', .24, .51)),
              (round(.073*RATE), .38*resample_poly(ping, 4, 5, axis=0)), room=(.24, .18))


def wing():
    # The first crest of the pass meets the strike at tick 33, 550 ms
    # after "incoming". The bass layer falls away below the hit itself.
    air = selection('sortie', .615, 2.46, .22)
    weight = resample_poly(selection('sortie', .81, 1.99, .12), 3, 2, axis=0)
    print_mix('kite_pass', .214, (0, air), (0, .68*shape(weight, 49, 980)), room=(.48,.16))
    peal = selection('sight', .036, .77)
    gate = selection('winch', .237, .367)
    print_mix('support', .126, (0, resample_poly(peal, 6, 5, axis=0)),
              (0, .23*peal), (0, 1.12*gate), room=(.16,.11))


if __name__ == '__main__':
    score()
    beacon()
    wing()
