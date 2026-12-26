"""Synthesise every sound effect. 1970s space opera: ring modulators, tape noise, big spring reverbs.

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
def zap(s, a, b, tau, ring=0, grit=.15):
    x = osc(glide(s, a, b, tau)) + .45 * saw(glide(s, a * .5, b * .5, tau), 6)
    if ring:
        x = x * (1 - .7 * (np.sin(TAU * ring * T(s)) > 0))
    return x + noise(s) * grit * np.exp(-T(s) / .02)
def rumble(s, tau, lo=28, hi=170): return drive(band(noise(s), lo, hi) * 6, 1.4) * decay(s, tau, .004)


FX = {}
def fx(gain=.8, loop=False):
    def keep(f):
        FX[f.__name__] = (f, gain, loop)
        return f
    return keep


@fx(.55)
def shoot_pistol(): return room(zap(.22, 2600, 340, .045) * decay(.22, .06), .35, .25)
@fx(.42)
def shoot_repeater(): return zap(.13, 1900, 520, .03, grit=.3) * decay(.13, .035)
@fx(.68)
def shoot_scatter(): return room(drive(band(noise(.3), 250, 5200), 2) * decay(.3, .055) + zap(.3, 900, 90, .05) * decay(.3, .07) * .8, .4, .3)
@fx(.68)
def shoot_lancer(): return room(zap(.55, 4200, 480, .12, 90) * decay(.55, .16) + osc(glide(.55, 240, 70, .1)) * decay(.55, .12) * .8, .8, .4)
@fx(.85)
def shell(): return room(zap(.8, 1100, 95, .14, 46) * decay(.8, .24) + rumble(.8, .2) * 1.1 + band(noise(.8), 600, 3000) * decay(.8, .05) * .5, 1.1, .4, 2600)
@fx(.62)
def missile():
    s = .95
    n = noise(s)
    return room(sweep(n, line(s, (0, 300), (.25, 1500), (s, 500)), line(s, (0, 900), (.25, 4200), (s, 1600))) * line(s, (0, 0), (.04, 1), (.4, .6), (s, 0)) * 2 + rumble(s, .25) * .5, .5, .2)
@fx(.45)
def enemy_bolt(): return room(zap(.26, 780, 1500, .07, 130, .1) * decay(.26, .07), .3, .25)
@fx(.42)
def swing_light():
    s = .2
    return sweep(noise(s), line(s, (0, 700), (.09, 2600), (s, 900)), line(s, (0, 1500), (.09, 6000), (s, 2200))) * np.sin(np.pi * T(s) / s) ** 1.5
@fx(.55)
def swing_heavy():
    s = .38
    return sweep(noise(s), line(s, (0, 220), (.2, 1100), (s, 260)), line(s, (0, 600), (.2, 2800), (s, 800))) * np.sin(np.pi * T(s) / s) ** 1.6 + osc(line(s, (0, 70), (.2, 150), (s, 60))) * np.sin(np.pi * T(s) / s) ** 2 * .4
@fx(.6)
def hit(): return drive(band(noise(.16), 500, 5200) * decay(.16, .022) * 1.2 + osc(glide(.16, 330, 90, .025)) * decay(.16, .045), 1.8)
@fx(.82)
def hit_big(): return room(drive(band(noise(.4), 300, 4200) * decay(.4, .04) * 1.3 + osc(glide(.4, 240, 48, .045)) * decay(.4, .12) * 1.4, 2.2), .5, .22)
@fx(.68)
def hurt(): return drive(osc(glide(.32, 520, 120, .09)) * decay(.32, .1) + saw(glide(.32, 260, 70, .09)) * decay(.32, .09) * .7 + band(noise(.32), 400, 2600) * decay(.32, .03), 1.7)
@fx(.75)
def parry(): return room(add((0, bell(1568, .9, .28, ((1, 1), (1.503, .7), (2.76, .5), (5.4, .3)))), (.035, bell(2349, .8, .22)), (0, band(noise(.05), 3000, 12000) * decay(.05, .01) * .8)), .9, .3, 9000)
@fx(.4)
def dodge():
    s = .24
    return sweep(noise(s), line(s, (0, 400), (s, 1500)), line(s, (0, 1200), (s, 4500))) * np.sin(np.pi * T(s) / s) + osc(line(s, (0, 220), (s, 520))) * np.sin(np.pi * T(s) / s) ** 2 * .22
@fx(.55)
def heal(): return room(add(*[(i * .085, (osc(np.full(int(.6 * SR), f)) + .3 * osc(np.full(int(.6 * SR), f * 2))) * decay(.6, .2, .02)) for i, f in enumerate((392, 494, 587, 784))]), .9, .35, 7000)
@fx(.72)
def boom_small(): return room(rumble(.6, .14, 45, 420) * 1.2 + drive(band(noise(.6), 200, 3200) * decay(.6, .075), 2), .6, .3, 2600)
@fx(.7)
def rock_hit(): return room(band(noise(.4), 900, 5200) * decay(.4, .018) * 1.3 + rumble(.4, .05, 90, 700) + band(noise(.4), 1500, 7000) * decay(.4, .12, .02) * (RNG.random(int(.4 * SR)) > .99) * 2.4, .4, .16, 3200)
@fx(.95)
def rock_break():
    s = 1.9
    # The crack, the weight of it, then rubble knocking against rubble
    rubble = sum(np.concatenate([np.zeros(int(t * SR)), band(noise(.09), 260 * k, 1900 * k) * decay(.09, .016), np.zeros(int(s * SR))])[:int(s * SR)] * (1.1 - t * .55)
                 for t, k in zip(np.sort(RNG.random(22)) ** 1.5 * 1.4 + .06, RNG.uniform(.5, 2, 22)))
    return room(drive(band(noise(s), 350, 5000), 1.8) * decay(s, .035) * 1.3 + rumble(s, .3, 35, 380) * 1.7 + rubble, s, .3, 2400)
@fx(.95)
def boom_big(): return room(rumble(2, .55) * 1.6 + osc(glide(2, 120, 27, .16)) * decay(2, .5) + drive(band(noise(2), 120, 2400), 1.6) * decay(2, .22) * .8 + band(noise(2), 600, 5000) * decay(2, .5, .1) * (RNG.random(int(2 * SR)) > .985) * 2.2, 2, .4, 1900)
@fx(.92)
def slam(): return room(osc(glide(.8, 170, 34, .06)) * decay(.8, .2) * 1.5 + rumble(.8, .12, 40, 600) + band(noise(.8), 500, 2500) * decay(.8, .03), .8, .3, 1800)
@fx(.75)
def charge():
    s = 3.0
    f = line(s, (0, 55), (2.6, 440), (s, 700))
    trem = .7 + .3 * osc(line(s, (0, 4), (s, 30)))
    a = (saw(f, 9) * .5 + osc(f * 2.01) * .35 + osc(f * 3.98) * .2) * trem + sweep(noise(s), line(s, (0, 200), (s, 2500)), line(s, (0, 500), (s, 8000))) * line(s, (0, .1), (s, .9))
    return a * line(s, (0, 0), (.15, .15), (2.7, 1), (2.97, 1), (s, 0))
@fx(.98)
def cannon():
    s = 3.1
    beam = drive(saw(line(s, (0, 92), (.3, 58), (s, 44)), 18) * 1.4 + band(noise(s), 60, 1500) * 1.1, 1.8) * line(s, (0, 1), (1.5, .85), (2.4, .35), (s, 0)) * (.85 + .15 * np.sin(TAU * 23 * T(s)))
    crack = drive(band(noise(s), 200, 7000), 2) * decay(s, .09) * 1.2
    choir = sum(osc(np.full(len(T(s)), f) * (1 + .004 * np.sin(TAU * 5 * T(s) + f))) for f in (293.7, 440, 587.3)) * line(s, (0, 0), (.25, .16), (1.8, .14), (s, 0))
    return room(beam + crack + choir + osc(glide(s, 140, 26, .3)) * decay(s, .9) * 1.2, .9, .4, 3000)
@fx(.75)
def warp():
    s = 2.4
    f = np.concatenate([np.geomspace(90, 1500, int(1.5 * SR)), np.geomspace(1500, 38, int(s * SR) - int(1.5 * SR))])
    a = osc(f) + .6 * osc(f * 1.503) + .35 * saw(f * .5, 7)
    a = a * (.75 + .25 * np.sin(TAU * np.cumsum(line(s, (0, 5), (1.5, 26), (s, 4))) / SR)) * line(s, (0, 0), (.3, .4), (1.5, 1), (1.7, .7), (s, 0))
    return room(a + add((1.5, rumble(.9, .3) * 1.4)) [:len(a)], .6, .5, 6000)
@fx(.7)
def knot():
    pluck = add(*[(i * .018, bell(f, .9, .3)) for i, f in enumerate((587, 880, 1174.7))])
    return room(pluck + osc(glide(.94, 240, 95, .04))[:len(pluck)] * decay(.94, .09)[:len(pluck)] * 1.3, .9, .35, 7000)
@fx(.8)
def loom():
    s = 13.4
    spin = line(s, (0, 1.2), (s, 17))
    hum = saw(line(s, (0, 46), (s, 185)), 8) * .5 + osc(line(s, (0, 92.5), (s, 371))) * .4
    clack = np.maximum(0, np.sin(TAU * np.cumsum(spin) / SR)) ** 24 * band(noise(s), 500, 4200) * 1.3
    return (hum * (.7 + .3 * osc(spin)) + clack + band(noise(s), 90, 900) * line(s, (0, 0), (s, .7))) * line(s, (0, 0), (1.5, .3), (s - .5, 1), (s, .2))
@fx(.95)
def fold():
    s = 4.2
    rip = sweep(noise(s), line(s, (0, 5000), (.5, 300), (s, 700)), line(s, (0, 14000), (.5, 1600), (s, 3800))) * line(s, (0, 1.5), (.4, .8), (3.6, .5), (s, 0))
    tone = sum(osc(np.full(len(T(s)), f) * (1 + .012 * np.sin(TAU * 3 * T(s) + f))) for f in (146.8, 220, 329.6, 493.9)) * line(s, (0, 0), (.5, .22), (3.4, .3), (s, 0))
    return room(rip + tone + osc(glide(s, 190, 24, .35)) * decay(s, 1.1) * 1.6, 1.2, .45, 7000)
@fx(.95)
def unfold():
    s = 2.6
    suck = sweep(noise(s), line(s, (0, 300), (.35, 3000), (s, 200)), line(s, (0, 900), (.35, 9000), (s, 900))) * line(s, (0, .2), (.33, 1.4), (.42, .5), (s, 0))
    n = int(s * SR)
    out = add((0, suck), (.34, rumble(2.2, .7) * 1.7), (.36, notes((1174.7, 880, 587.3, 440), .07, 1.4, .5) * .4))
    return room(out[:n], 1.4, .45, 6000)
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
@fx(.6)
def alarm():
    s = 1.6
    f = 520 + 260 * np.clip(np.sin(TAU * 1.25 * T(s) - np.pi / 2) * 1.4, -1, 1)
    return room(saw(f, 9) * line(s, (0, 0), (.03, 1), (1.5, 1), (s, 0)), .5, .3, 3800)
@fx(.85)
def roar():
    s = 1.3
    f = line(s, (0, 130), (.25, 175), (s, 58)) * (1 + .05 * band(noise(s), 0, 40) * 6)
    return room(drive(saw(f, 16) * (.6 + .4 * np.sin(TAU * 34 * T(s))) + sweep(noise(s), line(s, (0, 200), (.3, 500), (s, 150)), line(s, (0, 700), (.3, 1900), (s, 500))) * 1.4, 2.2) * line(s, (0, 0), (.08, 1), (.7, .8), (s, 0)), 1.1, .35, 2600)
@fx(.68)
def bonk(): return room(bell(370, .5, .1, ((1, 1), (2.4, .7), (4.1, .3))) + osc(glide(.5, 300, 85, .05)) * decay(.5, .1), .4, .2)
@fx(.6)
def snare():
    s = .7
    f = 196 * (1 + .012 * np.sin(TAU * 9 * T(s)) * np.exp(-T(s) / .3))
    return room(saw(f, 20) * decay(s, .2) + bell(1960, s, .12) * .3, .5, .25, 8000)
@fx(.65)
def revive(): return room(add(*[(i * .1, bell(f, .9, .32)) for i, f in enumerate((294, 440, 587, 698, 880))], (0, osc(line(.9, (0, 147), (.9, 294))) * np.sin(np.pi * T(.9) / .9) * .35)), 1.1, .35, 8000)
@fx(.7)
def down(): return room((osc(glide(1.1, 440, 62)) + .5 * saw(glide(1.1, 220, 31), 8)) * (.8 + .2 * np.sin(TAU * 7 * T(1.1))) * decay(1.1, .45), .8, .3)
@fx(.6)
def block(): return add((0, bell(540, .3, .06, ((1, 1), (1.83, .8), (3.1, .6), (4.6, .3)))), (0, band(noise(.08), 1500, 7000) * decay(.08, .012)))
@fx(.45)
def jam(): return add((0, drive(osc(np.full(int(.07 * SR), 170)) * decay(.07, .03), 3)), (.09, drive(osc(np.full(int(.1 * SR), 120)) * decay(.1, .04), 3)), (.1, band(noise(.35), 3000, 9000) * decay(.35, .12) * .35))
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
