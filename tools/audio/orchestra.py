"""The orchestra that plays score.py: notes in, a mixed and levelled recording out.

Nobody can listen while this runs, so the balance is measured rather than guessed: every player is brought to one
loudness first, and a level in the score is decibels from there.
"""
import itertools, zlib
import numpy as np
import tinysoundfont

SR = 44100
LEAD = int(.3 * SR)
NAMES = {n: i for i, n in enumerate(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'])}
KIND = {
    '': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11), 'm7b5': (0, 3, 6, 10), 'dim': (0, 3, 6), 'dim7': (0, 3, 6, 9),
    'sus': (0, 5, 7), 'sus2': (0, 2, 7), '7sus': (0, 5, 7, 10), '5': (0, 7), '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), 'add9': (0, 4, 7, 2), 'madd9': (0, 3, 7, 2), 'lyd': (0, 4, 7, 6),
    # Dissonance meant to be heard.
    'mb6': (0, 3, 7, 8), '7b9': (4, 7, 10, 1), 'mM7': (0, 3, 7, 11),
}
# name: bank, program, level, pan, how far back in the hall, seconds the players start early (their notes bloom late), lowest and highest note
P = {
    'vl1': (20, 49, -11, .3, .34, .11, 55, 100), 'vl2': (25, 49, -13, .4, .36, .11, 55, 93), 'va': (30, 49, -13, .58, .36, .1, 48, 86), 'vc': (40, 49, -11, .68, .33, .1, 36, 74), 'cb': (50, 49, -11, .74, .28, .1, 24, 55),
    'vl1f': (20, 48, -8, .3, .32, .07, 55, 100), 'vl2f': (25, 48, -10, .4, .33, .07, 55, 93), 'vaf': (30, 48, -10, .58, .33, .07, 48, 86), 'vcf': (40, 48, -8, .68, .3, .07, 36, 76), 'cbf': (50, 48, -9, .74, .27, .07, 24, 55),
    'vl1t': (20, 44, -14, .3, .4, .07, 55, 100), 'vl2t': (25, 44, -15, .4, .4, .07, 55, 93), 'vat': (30, 44, -15, .58, .4, .07, 48, 86), 'vct': (40, 44, -14, .68, .36, .07, 36, 74), 'cbt': (50, 44, -14, .74, .3, .07, 24, 55),
    'vl1p': (20, 45, -13, .3, .42, 0, 55, 100), 'vl2p': (25, 45, -14, .4, .42, 0, 55, 93), 'vap': (30, 45, -13, .58, .42, 0, 48, 86), 'vcp': (40, 45, -12, .68, .4, 0, 36, 74), 'cbp': (50, 45, -11, .74, .36, 0, 24, 55),
    # Short bowed notes, cut from the middle of long ones.
    'vl1s': (20, 48, -11, .3, .3, 0, 55, 100), 'vl2s': (25, 48, -12, .4, .3, 0, 55, 93), 'vas': (30, 48, -11, .58, .3, 0, 48, 86), 'vcs': (40, 48, -10, .68, .27, 0, 36, 74), 'cbs': (50, 48, -11, .74, .24, 0, 24, 55),
    'violin': (0, 40, -3, .36, .4, .07, 55, 96), 'viola': (0, 41, -3, .56, .4, .08, 48, 84), 'cello': (0, 42, -2, .62, .38, .08, 36, 77),
    'flute': (0, 73, -4, .43, .45, .02, 60, 96), 'piccolo': (0, 72, -10, .42, .45, .03, 74, 105), 'oboe': (0, 68, -4, .54, .42, .06, 58, 88), 'horn2': (0, 69, -4, .56, .42, .08, 52, 81), 'clarinet': (0, 71, -4, .46, .42, .02, 50, 89), 'bassoon': (0, 70, -6, .56, .4, .03, 34, 72),
    'horn': (0, 60, -2, .36, .5, .05, 36, 79), 'trumpet': (0, 56, -2, .6, .42, .01, 54, 84), 'trombone': (0, 57, -4, .66, .42, .02, 34, 72), 'tuba': (0, 58, -8, .7, .36, .02, 24, 60), 'brass': (0, 61, -6, .58, .4, .04, 36, 84), 'mute': (0, 59, -9, .6, .5, .01, 54, 84),
    'aah': (0, 52, -9, .5, .55, .08, 40, 84), 'ooh': (0, 53, -5, .47, .55, .03, 45, 84), 'solo': (0, 85, -4, .46, .6, .03, 52, 84),
    'harp': (0, 46, -9, .24, .42, 0, 24, 103), 'celesta': (0, 8, -12, .28, .5, 0, 60, 108), 'glock': (0, 9, -17, .3, .5, 0, 72, 108), 'bells': (0, 14, -10, .72, .55, 0, 48, 80), 'marimba': (0, 12, -11, .3, .36, 0, 36, 96), 'xylo': (0, 13, -13, .3, .36, 0, 60, 108), 'musicbox': (0, 10, -5, .42, .38, 0, 60, 108),
    'glass': (0, 92, -13, .5, .6, .1, 48, 96), 'organ': (0, 19, -13, .5, .5, .03, 36, 84),
    'timp': (0, 47, -7, .5, .4, 0, 38, 57), 'taiko': (0, 116, -8, .5, .38, 0, 35, 60), 'temple': (1, 115, -15, .7, .45, 0, 58, 62),
    'kit': (128, 48, -9, .56, .4, 0, 27, 87),
}
BD, SD, CYM, TAM, CAST, TAMB, TRI = 36, 38, 59, 57, 39, 54, 81
HITS = {'timp', 'taiko', 'temple', 'kit'}
SHORT = {'vl1s', 'vl2s', 'vas', 'vcs', 'cbs'}


def pitch(s):
    n = s.rstrip('0123456789')
    up = n.endswith('#')
    return NAMES[n.rstrip('#')] + up + 12 * (int(s[len(n):]) + 1)


def parse(name):
    """'Gm7/Bb' to (root, its notes as pitch classes, bass)."""
    top, _, low = name.partition('/')
    def root(s):
        k = 2 if s[1:2] in ('b', '#') else 1
        return (NAMES[s[0]] + {'b': -1, '#': 1}.get(s[1:2], 0)) % 12, s[k:]
    r, kind = root(top)
    return r, [(r + k) % 12 for k in KIND[kind]], root(low)[0] if low else r


def near(pc, key):
    """The note of this name closest to `key`."""
    return key + (pc - key + 6) % 12 - 6


class Chords(list):
    """(beat, beats, chord) one after another. Slices count bars."""

    def __init__(self, of, bar):
        super().__init__(of)
        self.bar = bar

    def __getitem__(self, i):
        if not isinstance(i, slice):
            return super().__getitem__(i)
        n = round((self[-1][0] + self[-1][1]) / self.bar)
        a, b, _ = i.indices(n)
        return Chords([c for c in self if a - 1e-6 <= c[0] / self.bar < b - 1e-6], self.bar)


class Piece:
    """`slow=2` writes the score at half speed over the same bars, so a calm piece and its fight stay in step."""

    def __init__(self, bpm, bars, beats=4, loop=True, slow=1, lufs=-16):
        self.bpm, self.bars, self.beats, self.loop, self.slow, self.lufs = bpm, bars, beats, loop, slow, lufs
        self.spb = 60 / bpm
        self.notes, self.levels, self.pans, self.curves, self.chords = [], {}, {}, {}, []

    # ---- writing it down

    def note(self, who, key, at, dur, vel):
        lo, hi = P[who.split('#')[0]][6:]
        assert lo <= key <= hi, f'{who} cannot play {key} at bar {at / self.beats:.1f}'
        self.notes.append((who, int(key), at * self.slow, max(.05, dur * self.slow), int(np.clip(vel, 1, 127))))

    def level(self, **db):
        self.levels.update(db)

    def swell(self, who, text):
        """'0:-60 4:-6 8:0': decibels at each bar for one player, or for 'all'. Bars are the slow ones."""
        self.curves[who] = [(float(a) * self.slow, float(b)) for a, b in (t.split(':') for t in text.split())]

    def tune(self, who, text, vel=88, shift=0, start=0, legato=.97, x=1):
        """'D4:1.5 r:1 A4:.5' with bars separated by | (checked). `x` stretches it."""
        at = start * self.beats
        for i, bar in enumerate(text.split('|')):
            total = 0
            for tok in bar.split():
                name, d = tok.split(':')
                d = float(d)
                if name != 'r':
                    # Lean on the beat a little, and into the high notes, like a player would.
                    k = pitch(name) + shift
                    self.note(who, k, at + total * x, d * x * legato, vel + (6 if total == 0 else 0) + (k - 67) * .35)
                total += d
            assert abs(total - self.beats) < 1e-6, f'{who}: bar {i} has {total} beats: {bar}'
            at += self.beats * x

    def harmony(self, text, start=0, x=1):
        """One chord a bar, or 'Dm,A7' for two. The checker reads it too."""
        out = []
        for i, bar in enumerate(text.split()):
            cs = bar.split(',')
            for j, c in enumerate(cs):
                out.append(((start + i * x + j * x / len(cs)) * self.beats, self.beats * x / len(cs), c))
        self.chords += [(t * self.slow, d * self.slow, c) for t, d, c in out]
        return Chords(out, self.beats * x)

    def pad(self, chords, parts, vel=70, tie=2):
        """Voices that move as little as they can from chord to chord. parts: 'vl1:64-81 va:50-67'."""
        who = [(n, *map(int, r.split('-'))) for n, r in (t.split(':') for t in parts.split())]
        last, held = None, [None] * len(who)
        for at, dur, c in chords:
            _, pcs, low = parse(c)
            need = pcs[1:2] + pcs[3:] if len(pcs) > 2 else pcs
            best, cost = None, 1e9
            for v in itertools.product(*[[k for k in range(lo, hi + 1) if k % 12 in pcs] for _, lo, hi in who]):
                if any(b >= a for a, b in zip(v, v[1:])):
                    continue
                have = [k % 12 for k in v]
                x = 9 * sum(n not in have for n in need[:len(who)]) + 3 * (pcs[0] not in have) + 4 * max(0, have.count(pcs[min(1, len(pcs) - 1)]) - 1)
                x += sum(max(0, a - b - 12) for a, b in zip(v, v[1:-1])) * .6
                x += sum(abs(a - b) for a, b in zip(v, last)) * .8 if last else sum(abs(k - (lo + hi) / 2) for k, (_, lo, hi) in zip(v, who)) * .3
                if last:
                    # Two voices marching in fifths or octaves sound like one.
                    x += 5 * sum((v[i] - v[j]) % 12 in (0, 7) and (v[i] - v[j]) % 12 == (last[i] - last[j]) % 12 and v[i] != last[i] for i in range(len(v)) for j in range(i + 1, len(v)))
                if x < cost:
                    best, cost = v, x
            for i, ((n, _, _), k) in enumerate(zip(who, best)):
                h = held[i]
                if h and h[1] == k and h[2] + h[3] >= at - 1e-6 and h[3] + dur <= tie * self.beats + 1e-6:
                    h[3] += dur
                else:
                    if h:
                        self.note(h[0], h[1], h[2], h[3] * .995, vel)
                    held[i] = [n, k, at, dur]
            last = best
        for h in held:
            self.note(h[0], h[1], h[2], h[3] * .995, vel)

    def low(self, who, chords, rhythm='0:0:1', vel=84, at=38):
        """The bass line. rhythm: 'beat:step:beats', where step 0 is the written bass, 1 the fifth or third above, 2 the octave, -1 the octave below."""
        hits = [tuple(map(float, t.split(':'))) for t in rhythm.split()]
        for t, dur, c in chords:
            r, pcs, low = parse(c)
            b = near(low, at)
            b += 12 * (b < P[who.split('#')[0]][6])
            up = [k for k in range(b + 1, b + 12) if k % 12 == (pcs[-1] if len(pcs) == 2 else pcs[2])] or [k for k in range(b + 3, b + 12) if k % 12 in pcs]
            for beat, step, d in hits:
                if beat < dur - 1e-6:
                    self.note(who, {0: b, 1: up[0], 2: b + 12, -1: b - 12}[int(step)], t + beat, min(d, dur - beat) * .97, vel + (6 if beat == 0 else 0))

    def figure(self, who, chords, steps, step=.5, vel=70, at=60, dur=.9, lean=10):
        """A running figure. steps: '0 1 2 1', rungs of the chord counted up from the one nearest `at`; '.' rests, '!' leans."""
        ss = steps.split()
        for t, length, c in chords:
            _, pcs, _ = parse(c)
            base = min((k for k in range(at - 6, at + 7) if k % 12 in pcs), key=lambda k: abs(k - at))
            up = [k for k in range(base, base + 40) if k % 12 in pcs]
            down = [k for k in range(base, base - 25, -1) if k % 12 in pcs]
            for n in range(int(round(length / step))):
                s = ss[(n + int(round((t % self.beats) / step))) % len(ss)]
                if s == '.':
                    continue
                i = int(s.strip('!'))
                self.note(who, up[i] if i >= 0 else down[-i], t + n * step, step * dur, vel + (lean if '!' in s else 0))

    def hits(self, chords, parts, beats, dur=.35, vel=92):
        """Everyone on the chord at once, at these beats of it."""
        when = [float(b) for b in beats.split()]
        for t, length, c in chords:
            _, pcs, _ = parse(c)
            for who, at in ((n, int(k)) for n, k in (p.split(':') for p in parts.split())):
                k = min((k for k in range(at - 6, at + 7) if k % 12 in pcs), key=lambda k: abs(k - at))
                for b in when:
                    if b < length - 1e-6:
                        self.note(who, k, t + b, dur, vel)

    def beat(self, who, key, pattern, start=0, bars=None, step=.25, vel=84):
        """'X..x' one mark a step; X leans, o is a ghost. It repeats until `bars` are full."""
        s = pattern.replace(' ', '')
        bars = bars or self.bars / self.slow - start
        for i in range(int(round(bars * self.beats / step))):
            ch = s[i % len(s)]
            if ch != '.':
                self.note(who, pitch(key) if isinstance(key, str) else key, start * self.beats + i * step, step * .9, vel + {'x': -10, 'X': 12, 'o': -30}[ch])

    def roll(self, who, key, start, beats, a=30, b=100, step=.125):
        """A roll that grows, or dies away. `start` in bars."""
        n = int(round(beats / step))
        for i in range(n):
            self.note(who, pitch(key) if isinstance(key, str) else key, start * self.beats + i * step, step, a + (b - a) * i / max(1, n - 1) - 6 * (i % 2))

    # ---- playing it

    def seconds(self):
        return self.bars * self.beats * self.spb

    def render(self, synth, sf):
        length = int(round(self.seconds() * SR))
        size = length if self.loop else length + int(4 * SR)
        dry, hall = np.zeros((size, 2)), np.zeros((size, 2))
        rng = np.random.default_rng(zlib.crc32(repr(self.notes[:40]).encode()))
        for who in dict.fromkeys(n[0] for n in self.notes):
            name = who.split('#')[0]
            bank, prog, db, pan, send, early, _, _ = P[name]
            mine = []
            for w, k, at, d, v in self.notes:
                if w != who:
                    continue
                # With no loop there is no other side to breathe in on, so everything waits a moment.
                t = at * self.spb - early + (0 if self.loop else .2) + (rng.normal(0, .003 if name in HITS else .007) if d > .12 else 0)
                mine.append((t, d * self.spb, k, int(np.clip(v + rng.normal(0, 3), 1, 127))))
            mine.sort()
            stem = cut(synth, sf, bank, prog, mine, size, rng) if name in SHORT else play(synth, sf, bank, prog, mine, size)
            assert np.abs(stem).max() > 1e-5, f'{who} makes no sound'
            stem *= 10 ** ((self.levels.get(who, self.levels.get(name, db)) - 23 - loudness(stem, 25)) / 20)
            if who in self.curves:
                stem *= self.fader(self.curves[who], size)[:, None]
            pan = self.pans.get(who, pan)
            stem *= np.array([np.cos(pan * np.pi / 2), np.sin(pan * np.pi / 2)]) * 1.414
            dry += stem
            hall += stem * send
        a = dry + reverb(hall, size, self.loop)
        if 'all' in self.curves:
            a *= self.fader(self.curves['all'], size)[:, None]
        if not self.loop:
            a[-2 * SR:] *= np.linspace(1, 0, 2 * SR)[:, None] ** 2
        return master(a, self.lufs)

    def fader(self, points, size):
        x = np.arange(size) / (self.beats * self.spb * SR)
        # The last value glides back to the first, so a loop never jumps.
        pts = points + [(self.bars, points[0][1])] if self.loop and points[-1][0] < self.bars else points
        return 10 ** (np.interp(x, [p[0] for p in pts], [p[1] for p in pts]) / 20)


def play(synth, sf, bank, prog, notes, size):
    ch = 9 if bank == 128 else 0
    synth.program_select(ch, sf, bank, prog, bank == 128)
    ev = []
    for t, d, k, v in notes:
        at = int(t * SR) + LEAD
        ev += [(at, 1, k, v), (at + max(400, int(d * SR)), 0, k, 0)]
    ev.sort()
    end = max(size, ev[-1][0]) + LEAD + 4 * SR
    buf, now = [], 0
    for at, on, k, v in ev + [(end, 0, 0, 0)]:
        if at > now:
            buf.append(np.frombuffer(synth.generate(at - now), dtype=np.float32).copy())
            now = at
        synth.noteon(ch, k, v) if on else synth.noteoff(ch, k)
    synth.sounds_off(ch)
    synth.generate(SR // 4)
    return wrap(np.concatenate(buf).reshape(-1, 2).astype(np.float64), size)


def wrap(a, size):
    """What rings past the end, and what was breathed in before the start, belongs to the other side of the loop."""
    out = np.zeros((size, 2))
    at = -LEAD % size
    while len(a):
        m = min(len(a), size - at)
        out[at:at + m] += a[:m]
        a, at = a[m:], 0
    return out


def cut(synth, sf, bank, prog, notes, size, rng):
    """Spiccato: the bow is already moving, so skip the bloom of a long note and shape a short one."""
    synth.program_select(0, sf, bank, prog)
    held = {}
    for k in {n[2] for n in notes}:
        synth.noteon(0, k, 100)
        held[k] = np.frombuffer(synth.generate(int(1.6 * SR)), dtype=np.float32).copy().reshape(-1, 2)
        synth.noteoff(0, k)
        synth.sounds_off(0)
        synth.generate(SR // 8)
        held[k] /= np.sqrt((held[k][SR // 2:] ** 2).mean()) + 1e-9
    out = np.zeros((size + SR, 2))
    for t, d, k, v in notes:
        n = int((min(d, .5) + .12) * SR)
        i = rng.integers(int(.4 * SR), int(1.6 * SR) - n)
        x = np.arange(n) / SR
        env = np.minimum(1, x / .009) * np.exp(-x / max(.09, d * .75)) * np.minimum(1, (n - np.arange(n)) / (.08 * SR))
        at = int(t * SR) % size
        out[at:at + n] += held[k][i:i + n] * env[:, None] * (v / 100) ** 1.6
    out[:SR] += out[size:]
    return out[:size]


def quick(n):
    """The next length an FFT likes."""
    return min(m for m in (2 ** i * 3 ** j * 5 ** k for i in range(26) for j in range(5) for k in range(4)) if m >= n)


def reverb(a, size, loop):
    """A large hall: a few early walls, then a tail that loses its top first."""
    rng = np.random.default_rng(7)
    n = int(2.9 * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal((n, 2))
    q = np.fft.rfftfreq(n, 1 / SR)[:, None]
    band = lambda lo, hi: np.fft.irfft(np.fft.rfft(noise, axis=0) / (1 + (q / hi) ** 4) / (1 + (lo / np.maximum(q, 1)) ** 4), n, axis=0)
    ir = sum(band(lo, hi) * np.exp(-6.9 * t / secs)[:, None] for lo, hi, secs in ((170, 700, 2.5), (700, 2600, 2.1), (2600, 6500, 1.2)))
    ir *= np.minimum(1, t / .03)[:, None]
    ir /= np.sqrt((ir ** 2).sum(0))
    for ms, g in ((17, .3), (29, .24), (41, .2), (58, .15)):
        ir[int(ms / 1000 * SR), int(ms) % 2] += g
    full = quick(size + n)
    wet = np.fft.irfft(np.fft.rfft(a, full, axis=0) * np.fft.rfft(ir, full, axis=0), full, axis=0)
    if loop:
        wet[:n] += wet[size:size + n]
    return wet[:size]


# ---------------------------------------------------------------- levels

def weigh(a):
    """BS.1770 weighting: what the ear makes of it."""
    n = quick(len(a))
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(n))
    f0, g, q = 1681.974, 10 ** (3.99984 / 20), .7071752
    k, vb = np.tan(np.pi * f0 / SR), 10 ** (3.99984 / 20 * .4996667741)
    d = 1 + k / q + k * k
    h = ((g + vb * k / q + k * k) + 2 * (k * k - g) * z + (g - vb * k / q + k * k) * z ** 2) / d / (1 + 2 * (k * k - 1) / d * z + (1 - k / q + k * k) / d * z ** 2)
    k, q = np.tan(np.pi * 38.13547 / SR), .5003270
    d = 1 + k / q + k * k
    h *= (1 - 2 * z + z ** 2) / (1 + 2 * (k * k - 1) / d * z + (1 - k / q + k * k) / d * z ** 2)
    return np.fft.irfft(np.fft.rfft(a, n, axis=0) * h[:, None], n, axis=0)[:len(a)]


def blocks(a):
    p = np.cumsum(np.concatenate([[0], (weigh(a) ** 2).sum(1)]))
    w, hop = int(.4 * SR), int(.1 * SR)
    i = np.arange(0, len(a) - w, hop)
    return (p[i + w] - p[i]) / w


def loudness(a, gate=10):
    """LUFS. The usual gate is 10; a player is judged only while playing, so theirs is wider."""
    b = blocks(a)
    b = b[b > 10 ** ((-100 + .691) / 10)]
    b = b[b > b.mean() * 10 ** (-gate / 10)]
    return -.691 + 10 * np.log10(b.mean())


def master(a, lufs, ceiling=.8):
    n = len(a)
    # Nothing below hearing, and the lid opened a little. A second of the other side of the loop goes on each end, so the filter leaves no seam.
    m = quick(n + 2 * SR)
    q = np.fft.rfftfreq(m, 1 / SR)[:, None]
    a = np.fft.irfft(np.fft.rfft(np.concatenate([a[-SR:], a, a[:SR]]), m, axis=0) / np.sqrt(1 + (28 / np.maximum(q, .1)) ** 6) * np.sqrt((1 + 2 * (q / 3000) ** 2) / (1 + (q / 3000) ** 2)), m, axis=0)[SR:SR + n]
    for _ in range(3):
        a *= 10 ** ((lufs - loudness(a)) / 20)
        # A limiter that sees the peak coming.
        w = 256
        m = -(-n // w)
        pk = np.pad(np.abs(a).max(1), (0, m * w - n)).reshape(m, w).max(1)
        g = np.minimum(1, ceiling / np.maximum(pk, 1e-9))
        for r in range(1, 5):
            g = np.minimum(g, np.minimum(np.roll(g, 1), np.roll(g, -1)) * 1.0) if r < 3 else (np.roll(g, 1) + g * 2 + np.roll(g, -1)) / 4
        a *= np.interp(np.arange(n), (np.arange(m) + .5) * w, g, period=n)[:, None]
    return a
