"""Master the original battle recordings for the films and the playable weapons.

The public Opus renders ship with the game. To recut the takes locally, run
python tools/audio/arsenal.py [sound ...] with the original Sound WAVs in
tools/.cache/score. All edits (including impulse responses) are deterministic.
"""
from functools import lru_cache
from pathlib import Path
from zlib import crc32
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

ROOT = Path(__file__).resolve().parents[2]
TAKES = ROOT / 'tools/.cache/score'
OUT = ROOT / 'public/audio/sfx'
RATE = 48_000

# In/out points before varispeed. Leave the pressure wave in front of the crack.
SHOTS = {
    'artillery': [( .122, 1.76), (3.42, 4.99), (6.85, 8.98)],
    'turret':    [(0, .49), (1.582, 2.14), (3.142, 3.69), (4.85, 5.43)],
    'winggun':   [(.076, .78), (1.984, 2.7), (3.99, 4.68)],
    'prism':     [(.07, 2.22), (4.715, 6.25), (6.954, 8.92), (2.8, 3.31)],
    'salvo':     [(.175, 1.48), (3.15, 4.35), (5.89, 8.39)],
    'punch':     [(.45, 1.08), (2, 2.46), (4.13, 5.3), (6.14, 7.25)],
    'detonation':[(.119, 1.7), (3.29, 6.07), (6.94, 10.11)],
    'duelist':   [(.061, .43), (1.73, 2.11), (3.42, 3.92), (5.137, 5.72)],
    'claymore':  [(.154, .67), (2.71, 3.29)],
    'slash':     [(.117, .6), (1.29, 2.28), (4.12, 5), (6.56, 7.52)],
    'deflector': [(.084, .26), (2.24, 3.96), (3.98, 4.43), (6.101, 7.28)],
    'breaker':   [(.12, 2.421), (2.417, 5.81), (5.815, 7.72)],
}


@lru_cache(None)
def recording(key):
    wave, rate = sf.read(TAKES / (key + '.wav'), always_2d=True)
    assert rate == RATE and wave.shape[1] == 2
    return wave


def shape(a, low, high):
    sos = butter(2, (low, high), fs=RATE, btype='band', output='sos')
    return sosfilt(sos, a, axis=0)


def loud(a):
    """Strongest 30 ms. Peak-only normalization buries small steel impacts."""
    n = min(len(a), 1440)
    power = np.r_[0., np.cumsum(np.mean(a*a, axis=1))]
    return np.sqrt(np.max(power[n:] - power[:-n])/n)


def part(key, take, level, speed=1, delay=0, *, low=38, high=14200, cut=0, length=None, fade=.045, attack=.002, pan=0):
    begin, end = SHOTS[key][take]
    a = recording(key)[round((begin + cut)*RATE):round(end*RATE)]
    a = resample_poly(a, 100, round(speed*100), axis=0)
    if length:
        a = a[:round(length*RATE)]
    a = shape(a, low, high)
    t = np.arange(len(a))/RATE
    a *= (np.minimum(1, t/attack) * np.minimum(1, t[::-1]/fade))[:, None]
    a *= (level/loud(a))*np.sqrt([1-pan, 1+pan])
    return round(RATE*delay), a


def reflection(a, name, tail, send):
    # Off-axis, band-limited hull reflections. Keep the direct sound centred.
    rng = np.random.default_rng(crc32(name.encode()))
    t = np.arange(round(tail*RATE))/RATE
    impulse = shape(rng.standard_normal((len(t), 2)), 165, 5650)
    impulse *= (np.exp(-t*6.5/tail)*np.clip((t-.009)*240, 0, 1))[:, None]
    impulse /= np.sqrt((impulse**2).sum(axis=0))
    echo = fftconvolve(a.mean(axis=1, keepdims=True), impulse, axes=0)
    echo = echo * send
    echo[:len(a)] += a
    return echo


def print_mix(name, level, *parts, room=(.32, .12)):
    if sys.argv[1:] and name not in sys.argv[1:]:
        return
    a = np.zeros((max(i+len(wave) for i, wave in parts), 2))
    for i, wave in parts:
        a[i:i+len(wave)] += wave
    if room:
        a = reflection(a, name, *room)
    # Below the dialogue band keep the kick centred, even on mono speakers.
    lows = shape(a, 24, 132)
    a += .66*(lows.mean(axis=1, keepdims=True)-lows)
    a = .81*np.tanh(a*(level/.81/loud(a)))
    live = np.flatnonzero(np.max(np.abs(a), axis=1) > .00042)
    a = a[:live[-1]+481]
    n = min(960, len(a)//6)
    a[-n:] *= np.linspace(1, 0, n)[:, None]
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-',
        '-c:a', 'libopus', '-b:a', '128k', '-frame_duration', '10', str(OUT / f'{name}.ogg')
    ], input=a.astype('<f4').tobytes(), check=True)
    print(f'{name:20s} {len(a)/RATE:.2f}s   {20*np.log10(loud(a)):.1f} dB')


def rounds():
    for i, suffix in enumerate(['', '_2', '_3']):
        # One firing command sends three simultaneous shells. The breeches
        # close a few milliseconds apart and echo across the deck.
        k = i % 2
        s = (1, .95, 1.04)[i]
        print_mix('shell'+suffix, .288,
                  part('artillery', k, .96, 1.13*s, high=8600, length=.68, fade=.31),
                  part('claymore', 1-k, .62, .84*s, .005, pan=-.24),
                  part('turret', i+1, .51, .76, .016+.004*i, high=5900, pan=.27),
                  part('prism', i, .22, 1.69, .018, low=235, high=4550, length=.48, fade=.24),
                  part('punch', k, .17, .92, .236+.011*i, low=200), room=(.52, .21))
        # Short trails are important at 8-10 rounds per second. Small craft
        # get a twin report, a faster magnetic tail and a different action.
        print_mix('shoot_wing'+suffix, .19,
                  part('turret', i+1, .72, 1.61*s, length=.15, fade=.069, pan=-.18),
                  part('claymore', k, .64, 1.43, .009, low=112, length=.18, fade=.09, pan=.19),
                  part('winggun', i, .31, 1.21*s, .003, high=5600, length=.225, fade=.14),
                  room=(.19, .11))
        print_mix('shoot_strider'+suffix, .215,
                  part('turret', i+1, 1, 1.21*s, high=9800, length=.232, fade=.118),
                  part('claymore', 1-k, .85, 1.03*s, .014+.002*i, length=.238, fade=.123),
                  part('punch', k, .24, 1.23, .062, low=475, length=.105), room=(.24, .14))
        print_mix('shoot_skiff'+suffix, .194,
                  part('duelist', i, .57, .83*s, high=9300, length=.18, fade=.07),
                  part('claymore', k, .64, 1.5, .007, length=.165),
                  part('prism', i, .36, 2.23*s, low=175, length=.233, fade=.143), room=(.25, .16))
        print_mix('shoot_pistol'+suffix, .237,
                  part('duelist', i, .78, .91*s, high=9700),
                  part('claymore', k, .76, 1.22*s, .003, low=72, high=5900),
                  part('deflector', 2, .135, 1.25, .056, high=7300), room=(.36, .22))
        print_mix('shoot_repeater'+suffix, .18,
                  part('duelist', i, .77, 1.19*s, length=.132, fade=.061, high=7300),
                  part('turret', i+1, .88, 1.7*s, .003, length=.132, fade=.068),
                  room=(.175, .12))
        print_mix('enemy_bolt'+suffix, .174,
                  part('prism', i, 1, 1.88*s, low=224, high=6300, length=.379, fade=.208),
                  part('winggun', (i+1)%3, .22, .78*s, length=.24, fade=.11),
                  part('duelist', i, .48, .88, high=4500), room=(.24, .18))
        print_mix('flak'+suffix, .153,
                  part('turret', i+1, .96, 1.62*s, length=.18, low=200, high=6500),
                  part('deflector', 2, .24, 1.21*s, .029, low=450, length=.14),
                  room=(.25, .11))
        print_mix('hit'+suffix, .17,
                  part('punch', [0, 1, 2][i], 1, 1.27*s, length=.183, fade=.078, low=85),
                  part('deflector', 0, .28, (1.12, .79, 1.26)[i], high=7100),
                  part('punch', 3, .1, 1.28*s, .013, cut=.08, low=2400, length=.2, fade=.14),
                  room=(.16, .08))
        print_mix('boom_small'+suffix, .233,
                  part('detonation', (0, 2, 0)[i], 1, 1.6*s, high=6300, length=.69, fade=.42),
                  part('punch', 3-i, .38, 1.12*s, length=.54, fade=.34),
                  part('detonation', 1, .41, 1.85*s, .046, length=.61, fade=.38), room=(.44, .12))

def ordnance():
    # The three deck guns in close-up. Allow the reverberation to travel
    # much farther here than during a sustained volley by the player.
    print_mix('battery', .347,
              part('artillery', 0, 1, .9, high=11500),
              part('artillery', 1, .53, 1.07, .038, low=120, pan=-.32),
              part('claymore', 0, .72, .7, .003),
              part('detonation', 1, .55, .97, .048),
              part('prism', 0, .31, 1.35, .014, low=213, high=5400, pan=.33),
              part('turret', 1, .2, .67, .42), room=(1.32, .24))
    print_mix('enemy_shell', .232,
              part('artillery', 2, .63, 1.34, length=.88, fade=.37),
              part('prism', 1, .63, 1.39, low=120, high=5900, length=.79, fade=.3),
              part('claymore', 1, .63, 1.02), room=(.54, .2))
    print_mix('missile', .258,
              part('salvo', 0, .92, 1.12, high=10300),
              part('salvo', 1, .65, .92, .069, pan=.39),
              part('turret', 1, .49, .76, low=83, high=5500, pan=-.31),
              part('detonation', 0, .22, .91, .119, cut=.23, low=210, high=5400),
              room=(.29, .16))
    print_mix('torpedo', .236,
              part('salvo', 1, .74, .94),
              part('deflector', 3, .75, .93),
              part('prism', 2, .53, .95, .051, high=4600),
              room=(.44, .18))
    print_mix('shoot_lancer', .27,
              part('claymore', 0, .91, .79),
              part('prism', 0, .66, 1.91, .007, low=200, high=6400, length=.76, fade=.35),
              part('breaker', 1, .43, 1.57, high=7200, length=.418, fade=.36),
              room=(.55, .16))
    print_mix('shoot_scatter', .257,
              part('claymore', 0, .83, .78, pan=-.37),
              part('claymore', 1, .75, .93, .018, pan=.36),
              part('turret', 1, .63, 1.07, .005),
              part('punch', 3, .47, 1.3, .01, low=213),
              part('salvo', 1, .28, 1.33, .26, length=.19), room=(.57, .24))
    print_mix('jam', .181,
              part('salvo', 1, .68, 1.09, length=.105),
              part('punch', 0, .62, 1.7, .082, low=530),
              part('deflector', 2, .21, .69, .12), room=(.2, .08))

    # Match the Dawn Cannon's 150 + 50 simulation ticks at 60 Hz.
    # Two separate cues: the ship can still be destroyed during wind-up.
    print_mix('charge', .162,
              part('breaker', 0, 1, .92, high=6600, length=2.5, fade=.032),
              part('deflector', 1, .38, .67, low=55, high=1200, length=2.5), room=None)
    print_mix('cannon', .29,
              part('breaker', 1, 1, length=.868, fade=.108, high=8500),
              part('breaker', 1, .69, 1.32, .272, cut=2.5, attack=.18, fade=.159),
              part('breaker', 2, .89, .93, .802, attack=.048),
              part('artillery', 0, 1.38, .78, high=7100),
              part('detonation', 1, .55, .82, .814, attack=.047), room=(.8, .21))
    print_mix('lock', .191,
              part('turret', 1, .58, .63, low=130, high=4000),
              part('breaker', 0, .93, 1.08, cut=1.45, attack=.21),
              room=(.22, .09))
    print_mix('prime', .207,
              part('breaker', 0, .74, .95, cut=.69, attack=.23, high=4800),
              part('deflector', 1, .61, .76, length=1.68),
              part('salvo', 2, .82, .91, 1.05, length=.7, fade=.09), room=(.5, .18))
    print_mix('sweep', .253,
              part('breaker', 1, .92, .94, high=7100),
              part('breaker', 2, .77, 1, 3.53, attack=.069),
              part('prism', 0, .71, .87, .006, high=6400),
              part('detonation', 1, .83, .82), room=(.86, .18))
    # The same spinal weapon in the chase. The lock rises for 84 ticks after the
    # first warning frame. The shot breaks at 0.4 s, leaving a gap before the next lock.
    print_mix('barrage_lock', .171,
              part('breaker', 0, 1, .97, cut=.94, attack=.14, fade=.032, high=5200),
              part('deflector', 1, .5, .98, length=1.4, high=2600, fade=.091),
              part('turret', 1, .38, .72, low=320, high=3300, length=.37), room=None)
    print_mix('barrage_fire', .259,
              part('breaker', 1, 1, .91, length=.46, high=7600, fade=.09),
              part('prism', 0, .88, .97, .008, length=.51, high=6100, fade=.12),
              part('detonation', 1, .84, .89, length=1.18, high=3400, fade=.63),
              part('breaker', 2, .77, 1.1, .375, length=1.13, attack=.054, fade=.67),
              room=(.47, .24))


def impacts():
    print_mix('boom_big', .31,
              part('detonation', 2, 1, .97, high=9600),
              part('detonation', 1, .64, .84, .038),
              part('punch', 3, .31, .72, .012, low=130), room=(1.14, .17))
    print_mix('hit_big', .241,
              part('punch', 2, .82, 1.21, length=.48, fade=.313),
              part('punch', 3, .48, 1.45, .013, low=135, high=3900, length=.3, fade=.18),
              part('claymore', 1, .64, .87, high=2400))
    print_mix('rock_hit', .186,
              part('punch', 0, 1, 1.14),
              part('punch', 3, .5, 1.8, .011, low=900))
    print_mix('rock_break', .245,
              part('punch', 3, 1, .75),
              part('detonation', 0, .51, 1.36, .089, low=200, high=5900),
              part('punch', 1, .44, .82, .21))
    print_mix('hurt', .233,
              part('punch', 1, 1, .84),
              part('deflector', 3, .81, 1.16, high=6100),
              part('deflector', 2, .43, .66, .029))
    print_mix('swing_light', .168,
              part('slash', 0, .94, 1.47, cut=.039, high=11400),
              part('slash', 1, .79, 1.75, cut=.08, length=.27, fade=.17))
    print_mix('swing_heavy', .207,
              part('slash', 1, 1, 1.14, cut=.088),
              part('slash', 0, .48, .77, cut=.057),
              part('salvo', 2, .65, 1.28, cut=.481, length=.52, fade=.31))
    print_mix('parry', .223,
              part('slash', 2, .78, .96, cut=.057),
              part('deflector', 0, .68, .81),
              part('deflector', 1, .48, 1.37),
              part('prism', 3, .31, 1.21, .038), room=(.72, .28))
    print_mix('block', .18,
              part('deflector', 0, .75, .84),
              part('deflector', 1, .73, 1.56, length=.42, fade=.29),
              part('punch', 1, .71, 1.02))
    print_mix('bonk', .22,
              part('punch', 2, .95, 1.16),
              part('deflector', 0, .68, .73),
              part('slash', 3, .59, .82, cut=.043))
    print_mix('slam', .259,
              part('deflector', 3, .87, .86),
              part('artillery', 2, .72, 1.28, .018),
              part('punch', 2, .6, 1.15),
              part('punch', 3, .42, .75, .086), room=(.64, .23))


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    rounds()
    ordnance()
    impacts()
