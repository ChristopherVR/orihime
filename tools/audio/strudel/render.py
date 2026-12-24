"""Play events.json (exported from patterns.mjs) with synths written here. No sample packs.

usage: node export.mjs && python render.py <FluidR3_GM.sf2> [track ...]
"""
import json, subprocess, sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
import tinysoundfont

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'public/audio/music'
SR = 44100
GM = {'vibes': 11, 'flute': 73, 'mutetrumpet': 59, 'distguitar': 30, 'brass': 61, 'strings': 48, 'trumpet': 56, 'trombone': 57, 'choir': 52}
# Loudness trims so `gain` means roughly the same thing for every voice.
TRIM = {'sub': 1.0, 'acid': .62, 'reese': .62, 'supersaw': .5, 'pad': .55, 'fm': .7, 'square': .5, 'sawtooth': .55, 'sine': .6}
# Loudness each bus is set to while it is playing, measured above 180 Hz (the ear barely counts the rest).
BUS = {1: .058, 2: .03, 3: .062, 4: .072}
# Ceiling on the full-range level, so kick and sub cannot swamp the mix.
CAP = {1: .082, 2: .06}
DUCK = {2: .62, 3: .5, 4: .16}
rng = np.random.default_rng(11)
NOISE = rng.standard_normal(SR * 40)


def shape(a, lo=0, hi=1e9, order=4):
    """FFT band filter."""
    n = 1 << int(np.ceil(np.log2(len(a) + 2048)))
    q = np.fft.rfftfreq(n, 1 / SR)
    f = np.fft.rfft(a, n) / np.sqrt(1 + (q / hi) ** (2 * order))
    if lo:
        f /= np.sqrt(1 + (lo / np.maximum(q, 1e-3)) ** (2 * order))
    return np.fft.irfft(f, n)[:len(a)]


def exp(n, secs):
    return np.exp(-np.arange(n) / SR / secs)


def swept(f0, f1, tau, n):
    return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * exp(n, tau)) / SR)


def drum(name, dur):
    n = lambda s: int(s * SR)
    if name == 'bd':
        return swept(150, 48, .028, n(.42)) * exp(n(.42), .15) + shape(NOISE[:n(.42)], 1500) * exp(n(.42), .003) * .12
    if name == 'bdh':
        k = np.tanh(swept(230, 47, .022, n(.36)) * exp(n(.36), .13) * 2.4)
        return k * .95 + shape(NOISE[:n(.36)], 2500) * exp(n(.36), .003) * .2
    if name == 'sd':
        return (np.sin(2 * np.pi * 188 * np.arange(n(.3)) / SR) + .6 * np.sin(2 * np.pi * 331 * np.arange(n(.3)) / SR)) * exp(n(.3), .05) * .5 + shape(NOISE[:n(.3)], 900, 9000) * exp(n(.3), .075) * .55
    if name == 'cp':
        a = shape(NOISE[:n(.35)], 850, 5200)
        e = sum(np.where(np.arange(n(.35)) >= n(k), np.exp(-(np.arange(n(.35)) - n(k)) / SR / .008), 0) for k in (0, .011, .023)) + np.where(np.arange(n(.35)) > n(.03), exp(n(.35), .09), 0)
        return a * e * .6
    if name in ('hh', 'oh', 'ride', 'crash'):
        secs, tau, lo = {'hh': (.09, .022, 7000), 'oh': (.4, .13, 6200), 'ride': (.7, .22, 5200), 'crash': (2.6, .8, 3200)}[name]
        t = np.arange(n(secs)) / SR
        metal = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (2050, 3075, 3690, 4430, 5410, 6130)) / 6
        a = shape(metal * (.8 if name == 'ride' else .45) + NOISE[5000:5000 + n(secs)] * .5, lo, 14000)
        return a * exp(n(secs), tau) * np.minimum(1, (n(secs) - np.arange(n(secs))) / 400) * .75
    if name == 'shaker':
        t = np.arange(n(.08))
        return shape(NOISE[9000:9000 + n(.08)], 5200, 12000) * np.minimum(t / n(.012), 1) * exp(n(.08), .025) * .8
    if name == 'rim':
        t = np.arange(n(.07)) / SR
        return (np.sin(2 * np.pi * 1720 * t) + .7 * np.sin(2 * np.pi * 820 * t)) * exp(n(.07), .012) * .6
    if name == 'tom':
        return swept(210, 92, .06, n(.45)) * exp(n(.45), .15) + shape(NOISE[:n(.45)], 300, 2500) * exp(n(.45), .02) * .2
    if name == 'riser':
        m = n(dur)
        x = np.linspace(0, 1, m)
        a = NOISE[np.arange(m) % len(NOISE)]
        low, high = shape(a, 300, 1500), shape(a, 2500, 9000)
        return (low * (1 - x) + high * x) * x ** 2.2 * np.minimum(1, (m - np.arange(m)) / 500) * .55
    raise KeyError(name)


def additive(f, n, amps, cutoff, q, detune=(0,), phase=0.):
    """Band-limited oscillator: harmonics weighted by a resonant low-pass whose cutoff moves over time."""
    t = np.arange(n) / SR
    grid = np.linspace(0, n - 1, max(2, min(160, n // 200)))
    fc = np.interp(grid, np.arange(n)[::max(1, n // 400)], cutoff[::max(1, n // 400)])
    top = min(12000, fc.max() * 3.2)
    ks = np.arange(1, max(2, min(140, int(top / f))) + 1)
    out = np.zeros(n)
    for d, ph in zip(detune, phase + np.arange(len(detune)) * 1.7):
        w = 2 * np.pi * f * 2 ** (d / 1200)
        for k in ks:
            a = amps(k)
            if not a:
                continue
            r = k * f / fc
            env = 1 / np.sqrt((1 - r * r) ** 2 + (r / q) ** 2) / np.sqrt(1 + r * r)
            out += a * np.interp(np.arange(n), grid, env) * np.sin(w * k * t + ph * k)
    return out / np.sqrt(len(detune))


def envelope(n, held, at, dec, sus, rel):
    t = np.arange(n) / SR
    e = np.where(t < at, t / at, sus + (1 - sus) * np.exp(-(t - at) / max(dec, .01) * 2.2))
    off = max(held, .02)
    return e * np.where(t < off, 1, np.exp(-(t - off) / max(rel, .01) * 4))


SAW = lambda k: .62 / k
SQUARE = lambda k: .75 / k if k % 2 else 0


def synth(kind, midi, held, v):
    f = 440 * 2 ** ((midi - 69) / 12)
    at, dec, sus, rel = v.get('attack', .004), v.get('decay', .2), v.get('sustain', .7), v.get('release', .06)
    if 'decay' in v and 'sustain' in v and v['sustain'] == 0:
        held = max(held, dec)
    n = int((held + rel * 1.4 + .02) * SR)
    env = envelope(n, held, at, dec, sus, rel)
    fc = np.full(n, float(v.get('cutoff', 6000)))
    q = .7 + v.get('resonance', 0) * .32
    if v.get('lpenv'):
        fc = fc * (1 + (2 ** v['lpenv'] - 1) * exp(n, max(dec, .05) * .7))
    t = np.arange(n) / SR
    if kind == 'sub':
        a = np.tanh((np.sin(2 * np.pi * f * t) + .28 * np.sin(4 * np.pi * f * t) + .1 * np.sin(6 * np.pi * f * t)) * 1.3)
    elif kind == 'sine':
        a = np.sin(2 * np.pi * f * t)
    elif kind == 'fm':
        # Tine piano: a bell partial that dies quickly over a round body.
        m = np.sin(2 * np.pi * f * t) * 1.1 * exp(n, .35) + np.sin(2 * np.pi * f * 14 * t) * .16 * exp(n, .05)
        a = np.sin(2 * np.pi * f * t + m) * (1 + .12 * np.sin(2 * np.pi * 4.6 * t)) * .8
        if fc[0] < 2500:
            a = shape(a, 0, fc[0], 2)
    elif kind in ('acid', 'sawtooth'):
        a = additive(f, n, SAW, fc, q)
        a = np.tanh(a * 1.5) * .8 if kind == 'acid' else a
    elif kind == 'square':
        a = additive(f, n, SQUARE, fc, q)
    elif kind == 'reese':
        a = additive(f, n, SAW, fc, .9, (-17, 13)) + .6 * np.sin(2 * np.pi * f * t)
    elif kind == 'supersaw':
        a = additive(f, n, SAW, fc, q, (-14, -6, 0, 7, 13))
    elif kind == 'pad':
        a = additive(f, n, SAW, fc, .8, (-9, 0, 8))
    else:
        raise KeyError(kind)
    return a * env * TRIM[kind]


def space(a, secs, seed, lo=200, hi=4200):
    r = np.random.default_rng(seed)
    n = int(secs * SR)
    ir = np.stack([shape(r.standard_normal(n), lo, hi, 2) for _ in range(2)], 1) * np.exp(-np.linspace(0, 7, n))[:, None]
    ir /= np.sqrt((ir ** 2).sum(0))
    # Circular on purpose: the loop's own tail becomes its opening ambience.
    f = np.fft.rfft(a, axis=0) * np.fft.rfft(np.pad(ir, ((0, len(a) - n), (0, 0))), axis=0)
    return np.fft.irfft(f, len(a), axis=0)


def put(buf, a, at, l, r):
    """Mix into a circular buffer, so notes ringing past the end wrap to the start."""
    n = len(buf)
    at %= n
    while len(a):
        m = min(len(a), n - at)
        buf[at:at + m, 0] += a[:m] * l
        buf[at:at + m, 1] += a[:m] * r
        a, at = a[m:], 0


def play_gm(name, events, bar, total):
    s = tinysoundfont.Synth(gain=-8, samplerate=SR)
    s.program_select(0, s.sfload(sys.argv[1]), 0, GM[name])
    ev = []
    for e in events:
        at = e['t'] * bar
        vel = int(np.clip(50 + 70 * min(1.1, e.get('gain', .6)), 1, 127))
        ev += [(int(at * SR), 1, round(e['note']), vel), (int((at + e['d'] * bar * e.get('clip', .96)) * SR) - 1, 0, round(e['note']), 0)]
    ev.sort()
    out, now = [], 0
    end = total + 3 * SR
    for at, isOn, k, v in ev + [(end, 0, 0, 0)]:
        at = min(at, end)
        if at > now:
            out.append(np.frombuffer(s.generate(at - now), dtype=np.float32).copy())
            now = at
        s.noteon(0, k, v) if isOn else s.noteoff(0, k)
    a = np.concatenate(out).reshape(-1, 2).astype(np.float64)
    a[:len(a) - total] += a[total:]
    return a[:total] * 2.1


def active(a, step):
    """Typical loudness above 180 Hz of the bars where something is playing."""
    a = np.stack([shape(a[:, c], 180, 9000, 2) for c in range(2)], 1)
    r = np.array([np.sqrt((a[i:i + step] ** 2).mean()) for i in range(0, len(a) - step + 1, step)])
    return np.median(r[r > max(1e-4, r.max() * .08)])


def ride(mix, drummed, step):
    """Fader moves a mixer would make: no bar louder than the groove, breakdowns a touch under it."""
    n = len(drummed)
    lv = np.array([np.sqrt((mix[i * step:(i + 1) * step] ** 2).mean()) for i in range(n)])
    groove = np.median(lv[drummed]) if drummed.any() else np.median(lv)
    g = np.minimum(1, np.where(drummed, 1.06, .72) * groove / np.maximum(lv, 1e-6))
    # Quiet openings come up part of the way: this has to survive under gunfire.
    g = np.maximum(g, np.where(lv < groove * .4, np.minimum(2.5, (groove * .4 / np.maximum(lv, 1e-6)) ** .7), 0))
    x = (np.arange(len(mix)) / step - .5) % n
    return mix * np.interp(x, np.arange(-1, n + 1), np.concatenate([[g[-1]], g, [g[0]]]))[:, None]


def render(name):
    track = json.loads((HERE / 'events.json').read_text())[name]
    bar = 240 / track['bpm']
    total = int(round(track['bars'] * bar * SR))
    buses = defaultdict(lambda: np.zeros((total, 2)))
    wet, echo = np.zeros((total, 2)), np.zeros((total, 2))
    cache, gm, kicks = {}, defaultdict(list), []
    for i, e in enumerate(track['events']):
        kind, bus = e['s'], e['orbit']
        if kind.startswith('gm_'):
            gm[kind[3:], bus, e.get('room', 0), e.get('delay', 0)].append(e)
            continue
        at = int(e['t'] * bar * SR)
        if 'note' in e:
            v = dict(e, cutoff=2 ** (round(np.log2(e.get('cutoff', 6000)) * 8) / 8))
            key = (kind, e['note'], round(e['d'], 4), v['cutoff'], *(v.get(k) for k in ('attack', 'decay', 'sustain', 'release', 'resonance', 'lpenv')))
            a = cache.get(key)
            if a is None:
                a = cache[key] = synth(kind, e['note'], e['d'] * bar, v)
            pan = .5 if bus == 2 else .5 + .22 * np.sin(e['note'] * 2.4 + bus)
        else:
            key = (kind, round(e['d'], 4) if kind == 'riser' else 0)
            a = cache.get(key)
            if a is None:
                a = cache[key] = drum(kind, e['d'] * bar)
            pan = {'hh': .6, 'shaker': .36, 'rim': .38, 'ride': .64, 'tom': .4, 'oh': .58}.get(kind, .5)
            if kind in ('bd', 'bdh'):
                kicks.append(at)
        g = e.get('gain', .7)
        l, r = g * np.cos(pan * np.pi / 2) * 1.414, g * np.sin(pan * np.pi / 2) * 1.414
        put(buses[bus], a, at, l, r)
        if e.get('room'):
            put(wet, a, at, l * e['room'], r * e['room'])
        if e.get('delay'):
            put(echo, a, at, l * e['delay'], r * e['delay'])
    for (inst, bus, room, delay), events in gm.items():
        g = max(e.get('gain', .6) for e in events)
        a = play_gm(inst, events, bar, total)
        # Soundfont patches differ wildly in level; bring each to a common one before applying `gain`.
        a *= g * .11 / active(a, int(bar * SR))
        buses[bus] += a
        wet += a * room
        echo += a * delay
    level = {}
    step = int(bar * SR)
    for bus, a in buses.items():
        full = np.array([np.sqrt((a[i:i + step] ** 2).mean()) for i in range(0, total - step + 1, step)])
        level[bus] = min(BUS[bus] / active(a, step), CAP.get(bus, 9) * (1 if name.startswith('club') else .78) / np.median(full[full > full.max() * .08]))
    # Drums set the floor under everything else; echoes and ambience follow the leads.
    send = (level.get(3, 1) + level.get(4, 1)) / 2
    duck = np.ones(total)
    dip = int(min(.26, bar / 4 * .8) * SR)
    curve = 1 - (1 - np.linspace(0, 1, dip)) ** 2
    for k in kicks:
        idx = np.arange(k, k + dip) % total
        duck[idx] = np.minimum(duck[idx], curve)
    mix = np.zeros((total, 2))
    for bus, a in buses.items():
        depth = DUCK.get(bus, 0)
        mix += a * level[bus] * (1 - depth * (1 - duck))[:, None]
    # Ping-pong dotted-eighth echo.
    step = int(bar * 3 / 16 * SR)
    e = np.stack([shape(echo[:, c], 300, 3600, 2) for c in range(2)], 1) * send
    for k in range(1, 6):
        mix += np.roll(e if k % 2 else e[:, ::-1], step * k, axis=0) * .62 ** k
    wet = wet * send + e * .2
    mix += space(wet, 2.4, 5) * .55 * (1 - .3 * (1 - duck))[:, None]
    bars = track['bars']
    drummed = np.bincount([int(k / total * bars) for k in kicks], minlength=bars)[:bars] >= 2
    mix = ride(mix, drummed, total // bars)
    mix -= mix.mean(0)
    mix /= np.sqrt((mix ** 2).mean()) / .131
    mix = np.tanh(mix * 1.25) / 1.25
    mix *= .127 / np.sqrt((mix ** 2).mean())
    pcm = (np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', '96k', str(OUT / f'{name}.ogg')], input=pcm, check=True)
    return f'{name}: {total / SR:.1f}s peak {np.abs(mix).max():.2f}'


if __name__ == '__main__':
    want = sys.argv[2:] or list(json.loads((HERE / 'events.json').read_text()))
    with ProcessPoolExecutor(3) as pool:
        for r in pool.map(render, want):
            print(r)
