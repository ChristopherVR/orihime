"""Synthesize UI, ambience, travel and utility sounds. For combat effects see arsenal.py.

usage: python tools/audio/sfx.py [name ...]      (needs only numpy, and ffmpeg on PATH)
"""
import subprocess, sys
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'public/audio/sfx'
SR = 48000
RNG = np.random.default_rng(1974)
TAU = 2 * np.pi


def T(s): return np.arange(int(s * SR)) / SR
def noise(s): return RNG.standard_normal(int(s * SR))
def decay(s, tau, attack=.002): return np.minimum(T(s) / attack, 1) * np.exp(-T(s) / tau)
def line(s, *pts): return np.interp(T(s), [p[0] for p in pts], [p[1] for p in pts])
def glide(s, a, b, tau=None): return b + (a - b) * np.exp(-T(s) / tau) if tau else a * (b / a) ** (T(s) / s)
def osc(freq): return np.sin(TAU * np.cumsum(freq) / SR)
def saw(freq, k=14):
    ph = TAU * np.cumsum(freq) / SR
    return sum(np.sin(ph * i) / i * (freq * i < SR * .42) for i in range(1, k + 1)) * .6


def band(a, lo=0, hi=20000, order=3):
    n = 1 << int(np.ceil(np.log2(len(a) + 4096)))
    q = np.fft.rfftfreq(n, 1 / SR)
    f = np.fft.rfft(a, n) / np.sqrt(1 + (q / hi) ** (2 * order))
    if lo:
        f /= np.sqrt(1 + (lo / np.maximum(q, 1e-3)) ** (2 * order))
    return np.fft.irfft(f, n)[:len(a)]


def sweep(a, lo, hi, parts=10):
    """Band filter whose centre moves: crossfade a few fixed bands along lo(t)..hi(t)."""
    n = len(a)
    centres = np.geomspace(max(40, min(lo.min(), hi.min())), max(lo.max(), hi.max()), parts)
    mid = np.log(np.sqrt(lo * hi))
    out = np.zeros(n)
    step = np.log(centres[1] / centres[0])
    for c in centres:
        w = np.clip(1 - np.abs(mid - np.log(c)) / step, 0, 1)
        if w.any():
            out += band(a, c / 1.5, c * 1.5, 2) * w
    return out


def room(a, secs, wet, hi=4500, lo=150):
    n = int(secs * SR)
    ir = band(RNG.standard_normal(n), lo, hi, 2) * np.exp(-np.linspace(0, 7, n))
    ir /= np.sqrt((ir ** 2).sum())
    size = len(a) + n
    return np.pad(a, (0, n)) + np.fft.irfft(np.fft.rfft(a, size) * np.fft.rfft(ir, size), size) * wet


def add(*parts):
    """Mix (offset seconds, signal) pairs."""
    out = np.zeros(max(int(o * SR) + len(a) for o, a in parts))
    for o, a in parts:
        i = int(o * SR)
        out[i:i + len(a)] += a
    return out


def drive(a, k): return np.tanh(a * k) / np.tanh(k)
def bell(f, s, tau, parts=((1, 1), (2.01, .5), (3.02, .22), (4.7, .12))): return sum(np.sin(TAU * f * r * T(s)) * g * np.exp(-T(s) / (tau / r ** .6)) for r, g in parts) * np.minimum(T(s) / .002, 1)
def notes(fs, gap, s=.5, tau=.16): return add(*[(i * gap, bell(f, s, tau)) for i, f in enumerate(fs)])
def rumble(s, tau, lo=28, hi=170): return drive(band(noise(s), lo, hi) * 6, 1.4) * decay(s, tau, .004)


FX = {}
def fx(gain=.8, loop=False):
    def keep(f):
        FX[f.__name__] = (f, gain, loop)
        return f
    return keep



@fx(.4)
def dodge():
    s = .24
    return sweep(noise(s), line(s, (0, 400), (s, 1500)), line(s, (0, 1200), (s, 4500))) * np.sin(np.pi * T(s) / s) + osc(line(s, (0, 220), (s, 520))) * np.sin(np.pi * T(s) / s) ** 2 * .22

@fx(.55)
def heal(): return room(add(*[(i * .085, (osc(np.full(int(.6 * SR), f)) + .3 * osc(np.full(int(.6 * SR), f * 2))) * decay(.6, .2, .02)) for i, f in enumerate((392, 494, 587, 784))]), .9, .35, 7000)

# Jump and drive effects are mastered by transit.py.

@fx(.6)
def door():
    s = .75
    hiss = sweep(noise(s), line(s, (0, 1500), (s, 350)), line(s, (0, 5000), (s, 1200))) * line(s, (0, 0), (.03, 1), (.4, .5), (.6, 0), (s, 0))
    motor = osc(line(s, (0, 95), (.5, 150), (s, 150))) * line(s, (0, 0), (.06, .4), (.5, .4), (.55, 0), (s, 0))
    clunk = osc(glide(.2, 130, 50, .03)) * decay(.2, .05) * 1.3
    return room(add((0, hiss + motor), (.54, clunk)), .5, .25)

@fx(.65)
def chest(): return room(add((0, osc(glide(.15, 210, 80, .03)) * decay(.15, .04)), (.02, band(noise(.3), 1200, 5000) * decay(.3, .1, .03) * .5), (.16, notes((523, 659, 784), .07, .6, .2))), .7, .3, 8000)

@fx(.42)
def pickup(): return notes((988, 1319), .055, .25, .07)

@fx(.7)
def loot_rare(): return room(notes((587, 740, 880, 1175, 1480), .085, 1, .34), 1.2, .4, 9000)

@fx(.68)
def levelup(): return room(add(*[(i * .11, (saw(np.full(int(.7 * SR), f), 7) * .5 + bell(f, .7, .25)) * decay(.7, .22 if i < 3 else .4, .012)) for i, f in enumerate((294, 440, 587, 880))]), 1, .3, 7000)

@fx(.41)
def alarm():
    # Two short calls from the ship's klaxon. Leave space for radio traffic.
    s = .38
    f = glide(s, 334, 468, .055)
    horn = (osc(f) + .35 * osc(f*2.016) + .17 * saw(f*.5, 7)) * line(s, (0, 0), (.045, 1), (.19, .63), (s, 0))
    return room(add((0, horn), (.43, horn * .82)), .71, .28, 2900)

@fx(.85)
def roar():
    s = 1.3
    f = line(s, (0, 130), (.25, 175), (s, 58)) * (1 + .05 * band(noise(s), 0, 40) * 6)
    return room(drive(saw(f, 16) * (.6 + .4 * np.sin(TAU * 34 * T(s))) + sweep(noise(s), line(s, (0, 200), (.3, 500), (s, 150)), line(s, (0, 700), (.3, 1900), (s, 500))) * 1.4, 2.2) * line(s, (0, 0), (.08, 1), (.7, .8), (s, 0)), 1.1, .35, 2600)

@fx(.6)
def snare():
    s = .7
    f = 196 * (1 + .012 * np.sin(TAU * 9 * T(s)) * np.exp(-T(s) / .3))
    return room(saw(f, 20) * decay(s, .2) + bell(1960, s, .12) * .3, .5, .25, 8000)

@fx(.65)
def revive(): return room(add(*[(i * .1, bell(f, .9, .32)) for i, f in enumerate((294, 440, 587, 698, 880))], (0, osc(line(.9, (0, 147), (.9, 294))) * np.sin(np.pi * T(.9) / .9) * .35)), 1.1, .35, 8000)

@fx(.7)
def down(): return room((osc(glide(1.1, 440, 62)) + .5 * saw(glide(1.1, 220, 31), 8)) * (.8 + .2 * np.sin(TAU * 7 * T(1.1))) * decay(1.1, .45), .8, .3)

@fx(.22)
def ui_move(): return bell(1175, .07, .014, ((1, 1), (2, .3)))

@fx(.38)
def ui_ok(): return notes((880, 1319), .06, .2, .05)

@fx(.34)
def ui_back(): return notes((880, 587), .06, .2, .05)

@fx(.36)
def radio_open(): return band(add((0, noise(.17) * decay(.17, .06) * .7), (.03, osc(np.full(int(.07 * SR), 1450)) * .8), (.1, osc(np.full(int(.06 * SR), 1930)) * .7)), 450, 3600)

@fx(.32)
def radio_close(): return band(add((0, osc(np.full(int(.06 * SR), 1450)) * .7), (.05, noise(.14) * decay(.14, .045))), 450, 3600)


def seamless(a, s):
    """Crossfade the overshoot back over the start."""
    n = int(s * SR)
    m = len(a) - n
    x = np.linspace(0, np.pi / 2, m)
    out = a[:n].copy()
    out[:m] = a[:m] * np.sin(x) + a[n:n + m] * np.cos(x)
    return out

@fx(.4, True)
def wind_loop():
    s = 10.0
    slow = lambda k: .5 + .5 * np.sin(TAU * k * T(s) / 8 + k)
    a = band(noise(s), 120, 600) * (.4 + .6 * slow(1)) + band(noise(s), 500, 1100, 4) * slow(2) * slow(3) * .7
    return seamless(a, 8)

@fx(.4, True)
def engine_loop():
    s = 5.0
    t = T(s)
    return seamless(sum(np.sin(TAU * f * t + i) * g for i, (f, g) in enumerate(((44, 1), (44.5, .6), (88, .5), (132.5, .25), (176, .12)))) + band(noise(s), 60, 420) * .9, 4)


def airflow(seed):
    rng = np.random.default_rng(seed)
    def air(s, lo, hi):
        a = band(rng.standard_normal(int(s * SR)), lo, hi)
        return a / np.std(a)
    return air


@fx(.72)
def liftoff():
    """The door locks at 0.92 s. Two fans lift Blue One, then the mains catch."""
    s = 3.9
    air = airflow(701)
    servo = osc(glide(.85, 241, 562)) + .68 * air(.85, 420, 3430)
    servo *= line(.85, (0, 0), (.09, .09), (.4, .04), (.68, .1), (.82, 0))
    latch = (osc(glide(.53, 154, 37, .044)) + .4 * air(.53, 78, 482)) * decay(.53, .076)
    pitch = line(s, (0, 52), (.69, 66), (1.48, 112), (1.96, 137), (2.35, 93), (3.76, 47))
    fans = .3 * (osc(pitch) + .7 * osc(1.013*pitch) + .38 * osc(2.02*pitch) + .17 * osc(7.14*pitch))
    wash = .4 * air(s, 37, 179) + .19 * air(s, 214, 2350) * (.85 + .15 * osc(pitch * .23))
    lift = (fans + wash) * line(s, (0, 0), (.44, .11), (.96, .43), (1.56, .7), (2.22, .22), (3, 0))
    roar = .8 * air(s, 31, 113) + .36 * air(s, 121, 551) + .12 * air(s, 543, 3960)
    jet = roar * line(s, (0, 0), (1.36, 0), (1.67, .32), (1.85, .57), (2.14, .4), (2.65, .11), (3.89, 0))
    return drive(add((0, lift + jet), (.14, servo), (.81, .22 * latch), (.916, .41 * latch)), 1.15)


@fx(.76)
def shuttle():
    """Blue One. At 3.8 s the skids touch, then the hatch swings out and extends."""
    air = airflow(219)

    s = 4.98
    # The passing engines spin down as the smaller lift fans take the weight.
    pitch = line(s, (0, 118), (1.02, 147), (1.76, 93), (3.27, 74), (3.8, 69), (4.52, 25))
    power = line(s, (0, 0), (.75, .24), (1.34, .61), (2.36, .41), (3.63, .68), (3.92, .14), (4.49, 0))
    turbine = osc(pitch) + .5 * osc(1.012 * pitch) + .28 * osc(2.02 * pitch) + .11 * osc(7.14 * pitch)
    exhaust = air(s, 38, 179) + .28 * air(s, 195, 764) + .09 * air(s, 780, 3200)
    main = power * (turbine * .31 + exhaust * .51)
    dust = air(s, 214, 2450) * (.86 + .14 * osc(pitch * .23))
    gust = dust * line(s, (0, 0), (1.1, .11), (2, .04), (3.48, .22), (3.97, .08), (4.3, 0))

    def impact(f, level):
        body = osc(glide(.55, f, f * .34, .047)) + .53 * air(.55, 73, 372)
        bite = .62 * air(.55, 804, 4240) * decay(.55, .027)
        return level * (body * decay(.55, .117) + bite + bell(f*2.1, .55, .08)*.21)

    servo = osc(glide(.9, 545, 230)) + .73 * air(.9, 490, 3230)
    servo *= line(.9, (0, 0), (.06, .13), (.33, .05), (.55, .11), (.82, .06), (.9, 0))
    return drive(add((0, main + gust), (3.79, impact(152, .85)), (3.9, impact(129, .41)),
                     (4.01, servo), (4.44, impact(249, .25)), (4.82, impact(110, .57)[:int(.16*SR)])), 1.1)


def make(name):
    f, gain, loop = FX[name]
    a = f()
    if not loop:
        loud = np.nonzero(np.abs(a) > np.abs(a).max() * .004)[0]
        a = a[max(0, loud[0] - 48):loud[-1] + 1].copy()
        m = min(len(a) // 4, int(.03 * SR))
        a[-m:] *= np.linspace(1, 0, m)
    a = a - a.mean()
    a *= gain / np.abs(a).max()
    pcm = (a * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '64k', str(OUT / f'{name}.ogg')], input=pcm, check=True)
    return f'{name} {len(a) / SR:.2f}'


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for n in sys.argv[1:] or FX:
        print(make(n), end='  ')
    print()
