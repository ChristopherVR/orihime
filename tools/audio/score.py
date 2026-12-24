"""Render the score. Every tune here is original; the players are FluidR3 GM (MIT).

usage: python tools/audio/score.py <soundfont.sf2> [track ...]
"""
import subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
import tinysoundfont

OUT = Path(__file__).resolve().parents[2] / 'public/audio/music'
SR = 44100
NAMES = {n: i for i, n in enumerate(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'])}
KIND = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11), 'd': (0, 3, 6), 'sus': (0, 5, 7), '+': (0, 4, 8)}
TRUMPET, TROMBONE, TUBA, HORN, BRASS, STRINGS, SLOW, CHOIR, OOH, TIMP, HARP, FLUTE, OBOE, VIBES, CELESTA, MUSICBOX, BASS, CELLO, ORGAN, TREM, GLOCK, PAD, CLAV, EPIANO = \
    56, 57, 58, 60, 61, 48, 49, 52, 53, 47, 46, 73, 68, 11, 8, 10, 33, 42, 19, 44, 9, 89, 7, 4


def pitch(s):
    n = s.rstrip('0123456789')
    return NAMES[n] + 12 * (int(s[len(n):]) + 1)


def chord(s, octave=4):
    root = s[:2] if s[1:2] == 'b' else s[:1]
    return [NAMES[root] + 12 * (octave + 1) + k for k in KIND[s[len(root):]]]


class Piece:
    def __init__(self, bpm, bars, beats=4, loop=True):
        self.spb, self.bars, self.beats, self.loop = 60 / bpm, bars, beats, loop
        self.notes, self.mix = [], {}

    def note(self, inst, key, at, dur, vel):
        self.notes.append((inst, int(key), at * self.spb, max(.05, dur * self.spb), int(np.clip(vel, 1, 127))))

    def level(self, inst, gain, pan=.5):
        self.mix[inst] = (gain, pan)

    def tune(self, inst, text, vel=96, shift=0, start=0, legato=.94):
        """'D4:1.5 r:1 A4:.5' with bars separated by | (checked)."""
        at = start * self.beats
        for i, bar in enumerate(text.split('|')):
            total = 0
            for tok in bar.split():
                name, d = tok.split(':')
                d = float(d)
                if name != 'r':
                    # Lean on the beat a little, like a player would.
                    self.note(inst, pitch(name) + shift, at + total, d * legato, vel + (7 if total == 0 else 0))
                total += d
            assert abs(total - self.beats) < 1e-6, f'bar {i} has {total} beats: {bar}'
            at += self.beats

    def each(self, chords, fn, start=0):
        for i, c in enumerate(chords.split()):
            fn(c, (start + i) * self.beats, i)

    def pad(self, inst, chords, vel=62, octave=4, start=0):
        self.each(chords, lambda c, t, i: [self.note(inst, k, t, self.beats * .99, vel) for k in chord(c, octave)], start)

    def bass(self, inst, chords, rhythm, vel=92, octave=2, start=0):
        def go(c, t, i):
            ks = chord(c, octave)
            for at, deg, d in rhythm:
                self.note(inst, ks[deg % len(ks)] + (12 if deg >= len(ks) else 0), t + at, d, vel)
        self.each(chords, go, start)

    def arp(self, inst, chords, step=.5, vel=64, octave=5, start=0, order=(0, 1, 2, 3, 2, 1)):
        def go(c, t, i):
            ks = chord(c, octave)
            ks = ks[:3] + [ks[0] + 12]
            for n in range(int(self.beats / step)):
                self.note(inst, ks[order[n % len(order)]], t + n * step, step * .9, vel + (8 if n == 0 else 0))
        self.each(chords, go, start)

    def stabs(self, inst, chords, hits, vel=98, octave=4, start=0, dur=.3):
        self.each(chords, lambda c, t, i: [self.note(inst, k, t + h, dur, vel) for h in hits for k in chord(c, octave)], start)

    def drums(self, pattern, bars, start=0, vel=90):
        """pattern: {gm drum key: 'x..X' sixteenths over one or more bars}"""
        per = self.beats * 4
        for key, s in pattern.items():
            s = s.replace(' ', '')
            for i in range(bars * per):
                ch = s[i % len(s)]
                if ch != '.':
                    self.note('drums', key, start * self.beats + i / 4, .2, vel + {'x': -12, 'X': 14, 'o': -34}[ch])

    def render(self):
        synth = tinysoundfont.Synth(gain=-9, samplerate=SR)
        sf = synth.sfload(sys.argv[1])
        insts = [i for i in dict.fromkeys(n[0] for n in self.notes)]
        parts = []
        length = int(self.bars * self.beats * self.spb * SR)
        tail = int(3.2 * SR)
        for inst in insts:
            synth.sounds_off_all() if hasattr(synth, 'sounds_off_all') else None
            ch = 9 if inst == 'drums' else 0
            if inst == 'drums':
                synth.program_select(9, sf, 128, 0)
            else:
                synth.program_select(0, sf, 0, inst)
            ev = []
            for _, k, at, d, v in (n for n in self.notes if n[0] == inst):
                ev += [(int(at * SR), 1, k, v), (int((at + d) * SR), 0, k, 0)]
            ev.sort()
            buf, now = [], 0
            for at, on, k, v in ev:
                if at > now:
                    buf.append(np.frombuffer(synth.generate(at - now), dtype=np.float32).copy())
                    now = at
                synth.noteon(ch, k, v) if on else synth.noteoff(ch, k)
            buf.append(np.frombuffer(synth.generate(max(1, length + tail - now)), dtype=np.float32).copy())
            a = np.concatenate(buf).reshape(-1, 2)[:length + tail].astype(np.float64)
            a = np.pad(a, ((0, length + tail - len(a)), (0, 0)))
            g, pan = self.mix.get(inst, (1, .5))
            parts.append(a * g * np.array([np.cos(pan * np.pi / 2), np.sin(pan * np.pi / 2)]) * 1.414)
        a = sum(parts)
        # Shared room.
        rng = np.random.default_rng(7)
        n = int(2.2 * SR)
        ir = rng.standard_normal((n, 2)) * np.exp(-np.linspace(0, 7, n))[:, None]
        q = np.fft.rfftfreq(n, 1 / SR)[:, None]
        ir = np.fft.irfft(np.fft.rfft(ir, axis=0) / (1 + (q / 3800) ** 2) / (1 + (180 / np.maximum(q, 1)) ** 4), n, axis=0)
        ir /= np.sqrt((ir ** 2).sum(0))
        size = len(a) + n
        wet = np.fft.irfft(np.fft.rfft(a, size, axis=0) * np.fft.rfft(ir, size, axis=0), size, axis=0)
        a = np.pad(a, ((0, n), (0, 0))) + wet * .3
        if self.loop:
            # Fold the ringing tail back onto the start so the loop point is inaudible.
            body = a[:length].copy()
            rest = a[length:]
            m = min(len(rest), length)
            body[:m] += rest[:m]
            a = body
        else:
            a = a[:length + tail]
            a[-SR:] *= np.linspace(1, 0, SR)[:, None]
        # A seventies tape: gentle saturation, softened top.
        a /= np.sqrt((a ** 2).mean()) / .13
        return np.tanh(a * 1.2) / 1.2


# The Orihime theme: a rising fifth, a turn, a fall. Everything else quotes it.
THEME_A = 'D4:1.5 A4:.5 A4:2|Bb4:.75 A4:.25 G4:1 A4:2|F4:1.5 C5:.5 C5:1 Bb4:1|A4:3 r:1|G4:1.5 D5:.5 D5:1.5 C5:.5|Bb4:1 A4:1 G4:1 F4:1|E4:1.5 F4:.5 G4:1 E4:1|A4:3 r:1'
THEME_B = 'D5:2 C5:1 Bb4:1|C5:1.5 Bb4:.5 A4:2|Bb4:1.5 A4:.5 G4:1 Bb4:1|A4:3 A4:1|D5:1.5 E5:.5 F5:2|E5:1 D5:1 C5:1 Bb4:1|A4:1.5 G4:.5 F4:1 E4:1|D4:3 r:1'
CH_A = 'Dm Gm F Dm Gm Bb A7 A7'
CH_B = 'Bb F Gm Dm Bb C A7 Dm'
MARCH = {38: 'X..xX.x.X..xXxxx', 36: 'X.......X.......', 49: 'X' + '.' * 127}
ROCK = {36: 'X..x..X.X..x..X.', 38: '....X.......X..x', 42: 'x.x.x.x.x.x.x.x.', 49: 'X' + '.' * 63}
DRIVE = {36: 'X.X...X.X.X...X.', 38: '....X..o....X.xx', 42: 'xoxoxoxoxoxoxoxo', 49: 'X' + '.' * 63, 47: '............x.x.' + '.' * 48}
GALLOP = [(0, 0, .4), (.5, 0, .2), (.75, 0, .2), (1, 0, .4), (1.5, 0, .2), (1.75, 0, .2), (2, 0, .4), (2.5, 0, .2), (2.75, 0, .2), (3, 2, .4), (3.5, 3, .4)]


def theme():
    p = Piece(118, 34, loop=False)
    p.note(TIMP, 38, 0, 6, 100); p.pad(TREM, 'Dm A7', 58)
    p.drums({38: 'oooooooooooooooo xxxxxxxxXXXXXXXX'}, 2, vel=74)
    for s, brass in ((2, HORN), (18, TRUMPET)):
        p.tune(brass, THEME_A, 104, start=s); p.tune(TROMBONE, THEME_A, 92, -12, s)
        p.tune(TRUMPET, THEME_B, 108, start=s + 8); p.tune(OOH, THEME_B, 96, start=s + 8)
        p.pad(STRINGS, CH_A + ' ' + CH_B, 66, 4, s)
        p.bass(TUBA, CH_A + ' ' + CH_B, [(0, 0, .8), (1, 2, .8), (2, 0, .8), (3, 2, .8)], 90, 2, s)
        p.bass(BASS, CH_A + ' ' + CH_B, GALLOP, 84, 2, s)
        p.drums(MARCH, 16, s, 84)
    p.arp(STRINGS, CH_A + ' ' + CH_B, .25, 60, 5, 18)
    p.tune(CHOIR, THEME_A, 90, 0, 18)
    p.level(OOH, .9, .45); p.level(TUBA, .8, .6); p.level(HORN, 1.1, .35); p.level('drums', .8)
    return p


def march():
    p = Piece(124, 24)
    p.bass(CELLO, 'Dm ' * 4 + 'Bb Bb C A7 ' + CH_A + ' ' + CH_B, [(i / 2, 0, .4) for i in range(8)], 96, 2)
    p.drums(MARCH, 24, vel=86); p.stabs(BRASS, 'Dm Dm Dm Dm Bb Bb C A7', (0, 1.5, 3), 92)
    p.tune(HORN, THEME_A, 104, start=8); p.tune(TRUMPET, THEME_B, 108, start=16); p.tune(HORN, THEME_B, 98, -12, 16)
    p.pad(STRINGS, CH_A + ' ' + CH_B, 64, 4, 8)
    return p


def lament():
    p = Piece(66, 16)
    ch = 'Dm Bb F C Gm Dm Bb A7 Dm Bb F C Gm A7 Dm Dm'
    p.pad(SLOW, ch, 58, 3); p.arp(HARP, ch, .5, 56, 4)
    p.tune(OOH, 'A4:3 G4:1|F4:2 D4:2|A4:2 C5:2|G4:4|Bb4:3 A4:1|A4:2 F4:2|D5:2 C5:1 Bb4:1|A4:4', 92)
    p.tune(CELLO, 'D4:1.5 A4:.5 A4:2|Bb4:1 A4:1 F4:2|C5:3 A4:1|G4:4|Bb4:2 G4:2|A4:1 G4:1 E4:2|D4:4|D4:4', 98, -12, 8)
    p.tune(OBOE, 'r:4|r:4|r:2 A5:2|G5:2 E5:2|D5:4|C5:1 Bb4:1 A4:2|F4:4|r:4', 72, 0, 8)
    p.level(OOH, 1.1); p.level(HARP, .8, .7)
    return p


def menace():
    p = Piece(84, 16)
    ch = 'Cm Cm Ab G7 Cm Db Cm G7 ' * 2
    p.pad(TREM, ch, 60, 3); p.bass(TUBA, ch, [(0, 0, 1.6), (2.5, 0, .4), (3, 1, .8)], 96)
    p.drums({47: 'X...............X.x.............', 36: 'X.........x.....', 57: 'o' + '.' * 63}, 16)
    p.tune(TROMBONE, 'C4:1.5 Db4:.5 C4:2|G3:3 r:1|Ab3:1.5 C4:.5 Eb4:2|D4:3 r:1|C4:1.5 Db4:.5 Eb4:2|F4:1 Eb4:1 Db4:2|C4:1 G3:1 Eb3:2|G3:3 r:1', 100)
    p.tune(HORN, 'C4:1.5 Db4:.5 C4:2|G4:3 r:1|Ab4:1.5 G4:.5 Eb4:2|D4:3 r:1|C5:1.5 Ab4:.5 G4:2|F4:1 Eb4:1 Db4:2|C4:4|B3:4', 104, 0, 8)
    p.pad(ORGAN, ch, 46, 3); p.pad(CHOIR, 'Cm Cm Ab G7 Cm Db Cm G7', 74, 4, 8)
    return p


def wonder():
    p = Piece(76, 16)
    ch = 'DM7 GM7 DM7 GM7 Bm7 Em7 GM7 A7 ' * 2
    p.pad(PAD, ch, 62, 4); p.arp(CELESTA, ch, .5, 60, 5); p.arp(HARP, ch, 1, 58, 4)
    p.tune(FLUTE, 'D5:1.5 A5:.5 A5:2|B5:1 A5:1 Gb5:2|A5:3 Gb5:1|D5:4|D5:1.5 Gb5:.5 A5:2|G5:1 Gb5:1 E5:2|D5:2 E5:1 Gb5:1|E5:4', 84)
    p.tune(OOH, 'D5:1.5 A4:.5 A4:2|B4:1 A4:1 Gb4:2|A4:3 B4:1|D5:4|D5:1.5 B4:.5 Gb4:2|G4:1 A4:1 B4:2|D5:2 B4:2|A4:4', 90, 0, 8)
    p.pad(SLOW, ch, 50, 4)
    return p


def explore():
    p = Piece(96, 24)
    ch = 'Em7 A7 Em7 A7 C D Em7 Em7 ' * 3
    p.bass(BASS, ch, [(0, 0, .9), (1.5, 0, .4), (2, 2, .9), (3.5, 3, .4)], 92); p.pad(EPIANO, ch, 58, 4)
    p.drums({36: 'X.....x.X.......', 38: '....o.......X...', 42: 'x.xox.x.x.xox.x.', 51: 'x...' * 4}, 24, vel=70)
    p.arp(VIBES, ch, .5, 52, 5)
    p.tune(FLUTE, 'E5:1.5 B5:.5 B5:2|A5:1 G5:1 E5:2|r:2 G5:1 A5:1|B5:3 r:1|C6:1.5 B5:.5 G5:2|A5:1 Gb5:1 D5:2|E5:4|r:4', 78, 0, 8)
    p.tune(HORN, 'E4:1.5 B4:.5 B4:2|A4:1 G4:1 E4:2|r:2 G4:1 A4:1|B4:3 r:1|C5:1.5 B4:.5 G4:2|A4:1 Gb4:1 D4:2|E4:4|r:4', 84, 0, 16)
    p.pad(STRINGS, 'Em7 A7 Em7 A7 C D Em7 Em7', 54, 4, 16)
    return p


def forge():
    p = Piece(108, 24)
    ch = 'Cm Cm Bb Bb Ab Ab G7 G7 ' * 3
    p.bass(CLAV, ch, [(i / 2, [0, 0, 2, 0, 3, 0, 2, 1][i], .35) for i in range(8)], 88); p.bass(BASS, ch, [(0, 0, 1.4), (1.5, 0, .4), (2.5, 2, .8)], 96)
    p.drums({36: 'X...X...X...X...', 38: '....X.......X...', 42: 'xox.xox.xox.xoxx', 56: 'x.......x..x....', 75: '..x...x...x...x.'}, 24, vel=76)
    p.tune(TROMBONE, 'C4:.5 r:.5 C4:.5 Eb4:.5 G4:2|F4:1 Eb4:1 C4:2|Bb3:.5 r:.5 Bb3:.5 D4:.5 F4:2|Eb4:1 D4:1 Bb3:2|Ab3:.5 r:.5 Ab3:.5 C4:.5 Eb4:2|D4:1 C4:1 Ab3:2|G3:2 B3:2|D4:3 r:1', 94, 0, 8)
    p.pad(TREM, 'Cm Cm Bb Bb Ab Ab G7 G7', 62, 4, 16); p.stabs(BRASS, 'Cm Cm Bb Bb Ab Ab G7 G7', (0, .75, 1.5), 92, 4, 16)
    return p


def battle():
    p = Piece(148, 32)
    a, b = 'Dm Dm Bb C Dm Dm Bb A7', 'Gm Gm Dm Dm Bb C A7 A7'
    ch = ' '.join([a, a, b, a])
    p.bass(BASS, ch, GALLOP, 96); p.bass(CELLO, ch, [(i / 2, 0, .3) for i in range(8)], 80, 3)
    p.drums(DRIVE, 32, vel=84); p.stabs(BRASS, a, (0, 1.5, 3), 100)
    p.tune(TRUMPET, 'D5:.75 A4:.25 D5:1 E5:1 F5:1|E5:.75 D5:.25 A4:3|D5:.75 Bb4:.25 D5:1 F5:2|E5:3 r:1|D5:.75 A4:.25 D5:1 E5:1 F5:1|G5:1 F5:1 E5:1 D5:1|F5:1.5 E5:.5 D5:2|Db5:3 r:1', 106, 0, 8)
    p.tune(HORN, 'G4:1.5 D5:.5 D5:2|C5:1 Bb4:1 G4:2|F4:1.5 A4:.5 D5:2|A4:4|Bb4:1.5 D5:.5 F5:2|E5:1 D5:1 C5:2|A4:1 Db5:1 E5:2|G5:3 r:1', 108, 0, 16)
    p.pad(STRINGS, b, 72, 5, 16); p.tune(TRUMPET, THEME_A, 110, 0, 24); p.tune(TROMBONE, THEME_A, 98, -12, 24); p.arp(STRINGS, a, .25, 64, 5, 24)
    return p


def boss():
    p = Piece(156, 32)
    a, b = 'Cm Cm Db Cm Cm Ab G7 G7', 'Fm Fm Cm Cm Db Db G7 G7'
    ch = ' '.join([a, a, b, a])
    p.bass(BASS, ch, GALLOP, 100); p.bass(TUBA, ch, [(0, 0, .5), (1.5, 1, .4), (2, 0, .5), (3.5, 2, .4)], 98)
    p.drums(DRIVE, 32, vel=90); p.stabs(BRASS, ' '.join([a, a, b, a]), (0, .75, 2.5), 100); p.pad(CHOIR, b + ' ' + a, 86, 4, 16)
    p.tune(TROMBONE, 'C4:1.5 Db4:.5 C4:1 G3:1|Eb4:1.5 D4:.5 C4:2|Db4:1.5 F4:.5 Ab4:2|G4:3 r:1|C4:1.5 Db4:.5 Eb4:1 G4:1|Ab4:1.5 G4:.5 Eb4:2|D4:1 F4:1 Ab4:1 B4:1|D5:3 r:1', 108, 0, 8)
    p.tune(TRUMPET, 'C5:1.5 Ab4:.5 F4:2|Ab4:1 G4:1 F4:2|G4:1.5 Eb4:.5 C4:2|G4:4|F5:1.5 Db5:.5 Ab4:2|F5:1 Eb5:1 Db5:2|D5:1 F5:1 Ab5:2|G5:3 r:1', 110, 0, 16)
    p.tune(HORN, 'C5:1.5 Db5:.5 C5:1 G4:1|Eb5:1.5 D5:.5 C5:2|Db5:1.5 F5:.5 Ab5:2|G5:3 r:1|C5:1.5 Db5:.5 Eb5:1 G5:1|Ab5:1.5 G5:.5 Eb5:2|D5:1 F5:1 Ab5:1 B5:1|C6:3 r:1', 104, 0, 24)
    return p


def duel():
    p = Piece(138, 24, 3)
    ch = 'Am Am F E7 Am Dm E7 Am ' * 3
    p.bass(BASS, ch, [(0, 0, .8), (1, 2, .4), (1.5, 0, .4), (2, 3, .8)], 96); p.arp(STRINGS, ch, .25, 70, 5)
    p.drums({36: 'X.....x.....', 38: '....X..xX.x.', 42: 'x.x.x.x.x.x.', 49: 'X' + '.' * 95}, 24, vel=80)
    p.tune(CELLO, 'A4:1.5 E5:.5 E5:1|D5:1 C5:1 A4:1|F4:1.5 A4:.5 C5:1|B4:3|A4:1.5 C5:.5 E5:1|F5:1 E5:1 D5:1|B4:1 Ab4:1 E4:1|A4:3', 106, 0, 8)
    p.tune(TRUMPET, 'A4:1.5 E5:.5 E5:1|D5:1 C5:1 A4:1|F4:1.5 A4:.5 C5:1|B4:3|C5:1.5 E5:.5 A5:1|F5:1 E5:1 D5:1|B4:1 Ab4:1 E5:1|A4:3', 104, 0, 16)
    p.tune(OOH, 'E5:3|A4:3|C5:3|Ab4:3|E5:3|F5:3|D5:3|C5:3', 90, 0, 16)
    return p


def choir():
    p = Piece(58, 16)
    ch = 'Em C Am B7 Em G Am B7 ' * 2
    p.pad(CHOIR, ch, 74, 3); p.pad(PAD, ch, 56, 4); p.bass(SLOW, ch, [(0, 0, 3.9)], 70, 2)
    p.tune(OOH, 'B4:3 E5:1|E5:2 C5:2|A4:3 C5:1|B4:4|B4:2 G5:2|D5:3 B4:1|C5:2 A4:2|B4:4', 98)
    p.tune(OOH, 'E5:4|G5:2 E5:2|C5:4|Eb5:4|E5:2 B4:2|B4:4|A4:1 B4:1 C5:2|B4:4', 90, 0, 8)
    p.arp(GLOCK, 'Em C Am B7 Em G Am B7', 1, 44, 5, 8); p.level(GLOCK, .6, .75); p.level(OOH, 1.2, .4)
    return p


def hub():
    p = Piece(88, 24)
    ch = 'DM7 Bm7 GM7 A7 DM7 Bm7 Em7 A7 ' * 3
    p.pad(EPIANO, ch, 56, 4); p.bass(BASS, ch, [(0, 0, 1.4), (1.5, 2, .4), (2, 0, 1.4), (3.5, 1, .4)], 84)
    p.drums({36: 'X.......X.x.....', 38: '....o.......o...', 42: 'x.x.x.x.x.x.x.x.'}, 24, vel=60)
    p.tune(VIBES, 'Gb5:1.5 A5:.5 D5:2|B4:1 D5:1 Gb5:2|G5:1.5 Gb5:.5 D5:2|E5:4|Gb5:1.5 A5:.5 D6:2|B5:1 A5:1 Gb5:2|E5:1 G5:1 B5:2|A5:4', 74, 0, 8)
    p.tune(HORN, 'D4:1.5 A4:.5 A4:2|B4:1 A4:1 Gb4:2|G4:1.5 B4:.5 D5:2|Db5:4|D5:1.5 A4:.5 Gb4:2|B4:1 A4:1 Gb4:2|E4:1 G4:1 B4:2|A4:4', 74, 0, 16)
    p.pad(SLOW, ch, 44, 4)
    return p


def toybox():
    p = Piece(112, 24, 3)
    ch = 'D D A7 A7 A7 A7 D D G G D D A7 A7 D D ' + 'D D A7 A7 A7 A7 D D'
    p.bass(HARP, ch, [(0, 0, .8), (1, 1, .5), (2, 2, .5)], 72, 3)
    p.tune(MUSICBOX, 'Gb5:1 A5:1 D6:1|Db6:1 B5:1 A5:1|G5:1 B5:1 E6:1|Db6:3|E5:1 G5:1 Db6:1|B5:1 A5:1 G5:1|Gb5:1 E5:1 Gb5:1|D5:3|B5:1 D6:1 G6:1|Gb6:1 E6:1 D6:1|A5:1 D6:1 Gb6:1|D6:3|Db6:1 E6:1 G6:1|E6:1 Db6:1 A5:1|D6:3|D6:3', 88)
    p.tune(CELESTA, 'Gb5:1 A5:1 D6:1|Db6:1 B5:1 A5:1|G5:1 B5:1 E6:1|Db6:3|E5:1 G5:1 Db6:1|B5:1 A5:1 G5:1|E5:1 Gb5:1 Db5:1|D5:3', 80, 0, 16)
    p.pad(PAD, ch, 38, 4)
    return p


def finale():
    p = Piece(84, 40, loop=False)
    slow = 'D Bm7 G A7 D Bm7 Em7 A7'
    p.pad(SLOW, ' '.join([slow] * 5), 58, 4); p.arp(HARP, ' '.join([slow] * 5), .5, 54, 4)
    p.tune(OBOE, 'r:4|Gb5:2 D5:2|B4:2 D5:2|E5:4|Gb5:1.5 A5:.5 D5:2|B4:2 D5:2|G5:1 Gb5:1 E5:2|E5:4', 80)
    tune = 'D4:1.5 A4:.5 A4:2|B4:.75 A4:.25 Gb4:1 A4:2|G4:1.5 D5:.5 D5:1 B4:1|A4:3 r:1|D5:1.5 Db5:.5 A4:2|B4:1 A4:1 Gb4:2|G4:1 B4:1 D5:1 E5:1|Db5:3 r:1'
    p.tune(OOH, tune, 94, 0, 8); p.tune(HORN, tune, 96, 0, 16); p.tune(CELLO, tune, 90, -12, 16)
    p.tune(TRUMPET, tune, 106, 0, 24); p.tune(CHOIR, tune, 96, 0, 24); p.bass(TUBA, slow + ' ' + slow, [(0, 0, 1.9), (2, 2, 1.9)], 88, 2, 24)
    p.drums(MARCH, 8, 24, 78); p.tune(OOH, tune.rsplit('|', 1)[0] + '|D5:4', 92, 0, 32); p.bass(TIMP, slow, [(0, 0, 1)], 84, 2, 24)
    return p


TRACKS = [theme, march, lament, menace, wonder, explore, forge, battle, boss, duel, choir, hub, toybox, finale]


def work(name):
    a = globals()[name]().render()
    pcm = (np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', '96k', str(OUT / f'{name}.ogg')], input=pcm, check=True)
    return f'{name}: {len(a) / SR:.1f}s peak {np.abs(a).max():.2f} rms {np.sqrt((a ** 2).mean()):.3f}'


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    want = sys.argv[2:] or [t.__name__ for t in TRACKS]
    with ProcessPoolExecutor(4) as pool:
        for r in pool.map(work, want):
            print(r)
