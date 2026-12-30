"""Write and render the score. Every tune here is original; the players are MuseScore_General (MIT).

usage: python tools/audio/score.py <MuseScore_General.sf2> [piece ...]     renders what changed, or what you name
       python tools/audio/score.py check                                   clashes, ranges and lengths, without playing

One language for the whole voyage, built from a few short ideas:
  the Orihime   THEME_A, THEME_B: a rising fifth, a turn, a fall. Major once she is home.
  the Weavers   WEAVER: the same fifth, then up instead of down. Its first three notes are the signal from Mars.
  the Regency   REGENCY: a semitone up and back, then down a fourth.
  Elias         LAMENT: falls by steps and never gets home.
  Corvane       CORVANE: an arch, dotted and upright.

Pieces come in families named `mars`, `mars_fight`: same tempo, key, chords, bars and length, so the game can cross
between them anywhere (see `music()` in src/client/audio.ts). A calm piece is written at half speed over the same bars.
"""
import hashlib, json, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from orchestra import BD, CAST, CYM, HITS, SD, SR, TAM, TAMB, TRI, P, Piece, parse

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'public/audio/music'
LOCK = HERE / 'music.lock.json'

THEME_A = 'D4:1.5 A4:.5 A4:2|Bb4:.75 A4:.25 G4:1 A4:2|F4:1.5 C5:.5 C5:1.5 Bb4:.5|A4:3 r:1|G4:1.5 D5:.5 D5:1.5 C5:.5|Bb4:1.5 A4:.5 G4:1 F4:1|E4:1.5 F4:.5 G4:1 E4:1|A4:3 r:1'
THEME_B = 'D5:2 C5:1 Bb4:1|C5:1.5 Bb4:.5 A4:2|Bb4:1.5 A4:.5 G4:1 Bb4:1|A4:3 A4:1|D5:1.5 E5:.5 F5:2|E5:1 D5:1 C5:1 Bb4:1|A4:1.5 G4:.5 F4:.5 E4:1.5|D4:3 r:1'
# The tune's second bar comes to rest on a note the chord does not have, so the chord moves over for it.
CH_A, CH_B = 'Dm Gm,Gsus2 F Dm Gm Bb A7 A7', 'Bb F Gm Dm Bb C A7 Dm'
MAJOR = 'D4:1.5 A4:.5 A4:2|B4:.75 A4:.25 F#4:1 A4:2|G4:1.5 D5:.5 D5:1 B4:1|A4:3 r:1|D5:1.5 C#5:.5 A4:2|B4:1 A4:1 F#4:2|G4:1 B4:1 D5:1 E5:1|C#5:3 r:1'
CH_MAJOR = 'D Bm7 G A7 D Bm7 Em7 A7'
WEAVER = 'D5:1.5 A5:.5 A5:2|B5:1 A5:1 F#5:2|A5:3 F#5:1|D5:4|D5:1.5 F#5:.5 A5:2|G5:1.5 F#5:.5 E5:2|D5:2 E5:1 F#5:1|E5:4'
LAMENT = 'A4:3 G4:1|F4:2 D4:2|A4:2 C5:2|G4:4|Bb4:3.5 A4:.5|A4:2 F4:2|D5:2 C5:1 Bb4:1|A4:4'
REGENCY = 'C4:1.5 Db4:.5 C4:2|G3:3 r:1|Ab3:1.5 C4:.5 Eb4:2|D4:3 r:1|C4:1.5 Db4:.5 Eb4:2|F4:1 Eb4:1 Db4:2|C4:1 G3:1 Eb3:2|G3:3 r:1'
CORVANE = 'G4:1.5 Bb4:.5 D5:2|Eb5:1.5 D5:.5 Bb4:2|F4:1.5 Bb4:.5 D5:2|C5:3 r:1|Bb4:1.5 C5:.5 D5:2|Eb5:1.5 D5:.5 C5:2|A4:1.5 Bb4:.5 C5:1 A4:1|D5:3 r:1'
STRINGS = 'vl1:64-81 vl2:57-74 va:52-67 vc:43-60'
INNER = 'vl2:57-74 va:52-67 vc:43-58'
SHIVER = 'vl2t:57-74 vat:50-66 vct:43-57'


def crashes(p, *bars, vel=78):
    for b in bars:
        p.note('kit#cym', CYM, b * p.beats, 2, vel)


# ---------------------------------------------------------------- Saturn: a last stand that is being lost

SATURN = 'Dm Dm Gm Gm Bb Bb A A Dm A/C# Dm/C G/B Gm/Bb Dm/A Em7b5 A7 Bb F/A Gm Dm/F Em7b5 A7'
# The theme tries to begin and does not get past its second bar.
SATURN_1 = 'r:4|D4:1.5 A4:.5 A4:2|Bb4:.75 A4:.25 G4:1 D4:2|r:4|F4:1.5 D5:.5 D5:2|C5:.5 Bb4:1.5 F4:2|E4:3 r:1|C#4:3 r:1'
SATURN_2 = 'D5:2 A4:1 D5:1|E5:3 C#5:1|F5:3 D5:1|G5:3 F5:1|G5:2 D5:2|F5:3 D5:1|G5:2 E5:2|C#5:4'
SATURN_3 = 'D5:2 C5:1 Bb4:1|C5:1.5 Bb4:.5 A4:2|Bb4:1.5 A4:.5 G4:1 Bb4:1|A4:4|G4:2 Bb4:2|A4:4'


def saturn():
    p = Piece(132, 44, slow=2, lufs=-18)
    h = p.harmony(SATURN)
    p.pad(h[:8], SHIVER, 58); p.pad(h[8:], INNER, 62)
    p.low('cb', h, '0:0:4', 66, 34); p.low('cbp', h, '0:0:.5 .5:0:.5 2:0:.5 2.5:0:.5', 66, 38)
    p.tune('horn', SATURN_1, 74); p.tune('bassoon', SATURN_1, 60, -12)
    p.tune('vl1', SATURN_2, 72, 0, 8); p.tune('oboe', 'r:4|r:4|r:4|r:4|D5:3 r:1|D5:2 A4:2|Bb4:3 r:1|A4:3 r:1', 60, 0, 8)
    p.tune('ooh', SATURN_3, 74, 0, 16); p.tune('horn#low', SATURN_3, 62, -12, 16)
    p.beat('timp', 'D2', 'X..x....' + '.' * 8, step=.5, vel=52)
    p.roll('kit#far', SD, 6, 8, 14, 52); p.roll('kit#far', SD, 20, 8, 14, 60)
    p.level(**{'kit#far': -17, 'timp': -14, 'horn#low': -9, 'bassoon': -10, 'oboe': -9})
    return p


def saturn_fight():
    p = Piece(132, 44, lufs=-15.5)
    h = p.harmony(SATURN, x=2)
    p.figure('vcs', h, '0! . 0 0 0 . 0 0 0! . 0 0 1 0 1 2', .25, 78, 43); p.low('cbs', h, '0:0:.4 1:0:.4 1.5:0:.4 2.5:0:.4 3:0:.4 4:0:.4 5:0:.4 5.5:0:.4 6.5:0:.4 7:1:.4', 88, 34)
    p.figure('vas', h[:8], '0 . 1 . 2 . 1 . 0 . 1 . 2 . 1 2', .25, 64, 57); p.figure('vl2s', h[8:], '2! 1 0 1 2 1 0 1 2! 1 0 1 3 2 1 0', .25, 68, 65)
    p.pad(h[:8], 'vl1t:69-84 vl2t:60-77', 70); p.pad(h[8:], 'vat:52-67 vct:43-58', 66); p.low('tuba', h, '0:0:1.5 3:0:.8 4:0:1.5 7:0:.8', 82, 38)
    p.tune('trumpet', SATURN_1, 92, x=2); p.tune('trombone', SATURN_1, 88, -12, x=2)
    # An alarm nobody has time to answer.
    p.tune('mute', 'A4:.5 A4:.5 A4:1 r:2|A4:.5 A4:.5 A4:1 r:2|r:4|r:4|r:4|r:4|D5:.5 D5:.5 D5:1 r:2|D5:.5 D5:.5 D5:1 r:2', 84)
    p.tune('mute', 'E5:.5 E5:.5 E5:1 r:2|E5:.5 E5:.5 E5:1 r:2|r:4|E5:.5 E5:.5 E5:1 E5:.5 E5:.5 E5:1', 86, 0, 12)
    p.tune('vl1f', SATURN_2, 92, x=2, start=16); p.tune('horn', SATURN_2, 92, -12, 16, x=2)
    p.hits(h[8:16], 'trombone#hit:50 trumpet#hit:62 brass:57', '0 1.5 3 6.5', .35, 88)
    p.tune('horn', SATURN_3, 96, 0, 32, x=2); p.tune('aah', SATURN_3, 92, 0, 32, x=2); p.tune('trumpet', SATURN_3, 94, 0, 32, x=2); p.figure('vl1s', h[16:], '3 2 1 2 0 1 2 1', .25, 66, 69)
    p.beat('timp', 'D2', 'X..X..x.X...x.xx', 0, 16, vel=78); p.beat('timp', 'A2', 'X..X..x.X...x.xx', 32, 12, vel=78)
    p.beat('taiko', 'D2', 'X.....x.x.......X.....x.x...x.x.', vel=80); p.beat('kit#sn', SD, 'o.oox.ooo.oox.xx', 8, 36, vel=74); p.roll('kit#sn', SD, 42, 8, 44, 100, .25)
    crashes(p, 0, 16, 32); p.level(**{'kit#sn': -15, 'mute': -10, 'trombone#hit': -11, 'trumpet#hit': -12, 'brass': -12, 'taiko': -10, 'timp': -9})
    p.swell('all', '0:0 14:0 16:-1.5 30:.5 32:0 43:1')
    return p


# ---------------------------------------------------------------- Elias, and the run home

LAMENT_CH = 'Dm Bb F C Gm Dm Bb A7 Dm Bb F C Gm A7 Dm Dm Bb F/A Gm Dm Bb C A7 A7'
LAMENT_2 = 'D4:1.5 A4:.5 A4:2|Bb4:1.5 A4:.5 F4:2|C5:3 A4:1|G4:4|Bb4:2 G4:2|A4:1 G4:1 E4:2|D4:4|D4:4'
LAMENT_3 = 'D5:2 C5:1 Bb4:1|C5:1.5 Bb4:.5 A4:2|Bb4:1.5 A4:.5 G4:1 Bb4:1|A4:3 A4:1|D5:1.5 E5:.5 F5:2|E5:1.5 D5:.5 C5:2|A4:1.5 G4:.5 E4:2|C#4:3 r:1'


def lament():
    p = Piece(132, 48, slow=2, lufs=-18)
    h = p.harmony(LAMENT_CH)
    p.pad(h[:8], 'va:52-67 vc:43-58', 58); p.pad(h[8:16], INNER, 60); p.pad(h[16:], INNER, 66)
    p.low('cb', h[4:], '0:0:4', 58, 36); p.figure('harp', h, '0 1 2 3 4 3 2 1', .5, 56, 50)
    p.tune('cello', LAMENT, 74, -12); p.tune('ooh', LAMENT_2, 78, 0, 8)
    p.tune('oboe', 'r:4|r:4|r:2 A5:2|G5:2 E5:2|D5:4|C#5:2 A4:2|F4:4|r:4', 62, 0, 8)
    p.tune('vl1', LAMENT_3, 76, 0, 16); p.tune('horn', LAMENT_3, 64, -12, 16)
    p.level(horn=-8, oboe=-8); p.swell('all', '0:-1 8:-.5 16:0 20:1 23:-1')
    return p


def lament_run():
    p = Piece(132, 48, lufs=-15.5)
    h = p.harmony(LAMENT_CH, x=2)
    p.figure('vas', h, '0! 1 0 1 2 1 0 1', .25, 70, 57); p.figure('vcs', h, '0! 0 0 0 0! 0 0 1', .5, 80, 45); p.low('cbs', h, '0:0:.4 1.5:0:.4 2:0:.4 3:0:.4 4:0:.4 5.5:0:.4 6:0:.4 7:1:.4', 86, 34)
    p.figure('vl2s', h[8:], '3! 2 1 2 0 1 2 1', .25, 60, 64)
    p.pad(h, 'trombone#pad:48-64 trombone#pad2:43-57', 60); p.low('tuba', h, '0:0:3.6 4:0:3.6', 74, 36)
    p.tune('horn', LAMENT, 94, x=2); p.tune('vl1f', LAMENT, 88, 12, x=2)
    p.tune('trumpet', LAMENT_2, 90, 0, 16, x=2); p.tune('vcf', LAMENT_2, 88, -12, 16, x=2)
    p.tune('vl1f', 'r:4|r:4|r:2 A5:2|G5:2 E5:2|D5:4|C#5:2 A4:2|F5:4|A5:4', 84, 0, 16, x=2)
    p.tune('aah', LAMENT_3, 90, 0, 32, x=2); p.tune('horn', LAMENT_3, 96, 0, 32, x=2); p.tune('trumpet', LAMENT_3, 90, 0, 32, x=2)
    p.beat('timp', 'D2', 'X.....x.X.x.....', 0, 16, vel=76); p.beat('timp', 'D2', 'X.x...x.X.x...xx', 16, 32, vel=76)
    p.beat('kit#sn', SD, 'x.ooxoo.x.ooxoxo', vel=70); p.beat('taiko', 'D2', 'X.......x.......', 16, 32, vel=76)
    crashes(p, 0, 16, 32); p.roll('kit#cr', TAM, 30, 8, 20, 70, .25)
    p.level(**{'kit#sn': -17, 'trombone#pad': -14, 'trombone#pad2': -14, 'tuba': -11, 'kit#cr': -18, 'timp': -10, 'taiko': -11})
    return p


# ---------------------------------------------------------------- Mars: a red desert, and something polite calling

MARS = 'Am Am D/A D/A F G Am Am F C/E Dm Esus Am Dm,Dsus2 C Am Dm F E7sus E'
MARS_2 = 'r:1 A4:1 C5:1 F5:1|E5:.5 D5:1.5 B4:2|C5:1.5 B4:.5 A4:2|r:4|r:1 A4:1 C5:1 F5:1|G5:1.5 E5:.5 C5:2|F5:1.5 E5:.5 D5:2|E5:4'
SIGNAL = 'A5:.5 E6:.5 F#6:1 r:2'


def mars():
    p = Piece(126, 40, slow=2, lufs=-18.5)
    h = p.harmony(MARS)
    p.pad(h[:4], 'va:52-64 vc:45-57', 50); p.pad(h[4:12], 'vl2:60-74 va:52-67 vc:43-57', 56); p.pad(h[12:], INNER, 62)
    p.low('cb', h, '0:0:4', 56, 33); p.low('harp', h, '0:0:2 2:1:2', 54, 45)
    # One held note, very high, like light on dust.
    p.note('vl1', 88, 0, 15.9, 44); p.note('vl1', 88, 24, 7.9, 44); p.note('vl1', 88, 60, 3.9, 46)
    for b in (0, 2, 7, 15):
        p.tune('celesta', SIGNAL, 66, 0, b); p.tune('glock', SIGNAL, 48, 0, b)
    p.tune('celesta', 'r:2 A5:.5 E6:.5 B5:1|r:4', 60, 0, 11)
    p.tune('horn2', MARS_2, 72, 0, 4); p.tune('horn', THEME_A, 72, -5, 12); p.tune('flute', 'r:4|r:4|r:4|E5:3 r:1|r:4|A5:2 F5:2|r:4|G#5:3 r:1', 58, 0, 12)
    p.beat('timp', 'A2', 'x...............', 4, vel=44); p.level(timp=-17, glock=-21, celesta=-9, flute=-9, vl1=-17, harp=-11)
    return p


def mars_fight():
    p = Piece(126, 40, lufs=-15.5)
    h = p.harmony(MARS, x=2)
    # Ten tonnes, one foot at a time.
    riff = 'A3:.5 r:.5 A3:.5 C4:.5 E4:1 D4:1|C4:.5 A3:.5 G3:.5 A3:.5 r:2'; riff_d = 'A3:.5 r:.5 A3:.5 D4:.5 F#4:1 E4:1|D4:.5 A3:.5 F#3:.5 A3:.5 r:2'
    p.tune('trombone', '|'.join([riff, riff, riff_d, riff_d]), 96); p.tune('tuba', '|'.join([riff, riff, riff_d, riff_d]), 92, -12)
    p.figure('vcs', h, '0! . 0 0 . 0 1! .', .5, 84, 45); p.low('cbs', h, '0:0:.4 1:0:.4 1.5:0:.4 2.5:0:.4 3:0:.4 4:0:.4 5:0:.4 5.5:0:.4 6.5:0:.4 7:0:.4', 90, 33)
    p.figure('vl2s', h[4:], '0 2 1 2 3! 2 1 2', .25, 62, 64); p.figure('vas', h, '0 . 2 1 . 2 0 .', .5, 68, 57)
    p.pad(h[4:], 'trombone#pad:45-60 horn#pad:52-67', 62); p.low('tuba#b', h[4:], '0:0:1 1.5:0:.4 4:0:1 5.5:0:.4', 82, 33)
    p.tune('horn', MARS_2, 94, 0, 8, x=2); p.tune('vl1f', MARS_2, 86, 12, 8, x=2)
    p.tune('trumpet', THEME_A, 94, 7, 24, x=2); p.tune('horn', THEME_A, 96, -5, 24, x=2); p.tune('trombone', THEME_A, 88, -5, 24, x=2)
    for b in (0, 4, 14, 30):
        p.tune('xylo', 'A5:.5 E6:.5 F#6:1 r:2', 74, 0, b)
    p.hits(h[4:12], 'trumpet#hit:64 brass:57', '3 3.5 7', .3, 86)
    p.beat('taiko', 'A2', 'X..X..x.X..X..x.', vel=88); p.beat('kit', BD, 'X.....x.X.....x.', vel=84); p.beat('kit#sn', SD, '....X.o.....X.oo', 8, 32, vel=72); p.beat('timp', 'A2', 'X.....X.....X.x.', 24, 16, vel=78)
    crashes(p, 0, 8, 24); p.level(**{'xylo': -14, 'kit#sn': -15, 'trombone#pad': -14, 'horn#pad': -13, 'trumpet#hit': -13, 'brass': -13, 'tuba#b': -11, 'kit': -11, 'taiko': -8})
    return p


# ---------------------------------------------------------------- Earth: home, under snow

HARBOR = 'F C/E Dm Am Bb F/A Gm C Dm Am Bb F Gm Dm/F Em7b5 A Dm Gm F Dm Gm Bb A7 A7 Bb F Gm Dm Bb C F F'
HARBOR_1 = 'A4:2 C5:1|G4:2 C5:1|F4:1 G4:.5 A4:1.5|E4:3|D5:2 Bb4:1|C5:2 A4:1|Bb4:1 A4:.5 G4:1.5|G4:3'
HARBOR_2 = 'D4:2 F4:1|E4:2 C4:1|D4:1 F4:1 Bb4:1|A4:3|Bb4:2 G4:1|A4:2 F4:1|G4:1 Bb4:1 G4:1|E4:3'
HARBOR_3 = 'D4:1 A4:2|Bb4:.75 A4:.25 G4:2|F4:1 C5:1.5 Bb4:.5|A4:3|G4:1 D5:1.5 C5:.5|Bb4:1 F4:1 D4:1|E4:1.5 F4:.5 G4:1|A4:3'
HARBOR_4 = 'D5:2 C5:.5 Bb4:.5|C5:2 A4:1|Bb4:1 A4:.5 G4:.5 Bb4:1|A4:3|D5:1 F5:2|E5:1 D5:1 C5:1|A4:2 C5:1|F4:3'


def harbor():
    p = Piece(144, 64, 3, slow=2, lufs=-18.5)
    h = p.harmony(HARBOR)
    p.pad(h[:8], 'vl2:60-74 va:53-67', 50); p.pad(h[8:], INNER, 58); p.low('cb', h[8:], '0:0:3', 54, 38); p.low('vcp', h, '0:0:1', 58, 45)
    # Snow.
    p.figure('celesta', h[:8], '. 5 . 4 . 2', .5, 48, 77); p.figure('glock', h[16:], '4 . 3 . . .', .5, 40, 77); p.figure('harp', h, '0 1 2 3 4 .', .5, 52, 53)
    p.tune('oboe', HARBOR_1, 72); p.tune('cello', HARBOR_2, 72, 0, 8); p.tune('horn', HARBOR_3, 72, 0, 16)
    p.tune('vl1', HARBOR_4, 72, 0, 24); p.tune('ooh', HARBOR_4, 58, 0, 24); p.tune('clarinet', 'r:3|r:3|r:3|F4:2 C4:1|r:3|r:3|G4:2 D4:1|C#4:3', 56, 0, 8)
    p.level(celesta=-15, glock=-23, ooh=-10, clarinet=-10, harp=-12); return p


def harbor_fight():
    p = Piece(144, 64, 3, lufs=-15.5)
    h = p.harmony(HARBOR, x=2)
    p.figure('vcs', h, '0! 0 1 0 1 0', .5, 80, 45); p.low('cbs', h, '0:0:.4 1.5:0:.4 3:0:.4 4.5:0:.4 5:0:.4', 88, 38); p.figure('vas', h, '2 1 2 0! 1 2', .5, 68, 57)
    p.figure('vl2s', h[8:], '0 1 2 3 2 1', .25, 60, 64); p.pad(h, 'trombone#pad:45-60 horn#pad:52-65', 60); p.low('tuba', h, '0:0:2.5 3:0:2.5', 78, 38)
    p.tune('trumpet', HARBOR_1, 88, x=2); p.tune('vl1f', HARBOR_1, 86, 12, x=2)
    p.tune('horn', HARBOR_2, 94, 0, 16, x=2); p.tune('vcf', HARBOR_2, 88, 0, 16, x=2); p.hits(h[8:16], 'trumpet#hit:67 brass:60', '0 1.5 4.5', .3, 84)
    p.tune('trumpet', HARBOR_3, 96, 0, 32, x=2); p.tune('horn', HARBOR_3, 96, 0, 32, x=2); p.tune('trombone', HARBOR_3, 90, -12, 32, x=2)
    p.tune('vl1f', HARBOR_4, 94, 12, 48, x=2); p.tune('horn', HARBOR_4, 96, 0, 48, x=2); p.tune('aah', HARBOR_4, 84, 0, 48, x=2); p.tune('trumpet', HARBOR_4, 88, 0, 48, x=2)
    p.beat('timp', 'D2', 'X.....x.....X...x.x.....', vel=74); p.beat('kit#sn', SD, 'x..ox.o.x.ox', vel=72); p.beat('taiko', 'D2', 'X.....X.....', 16, 48, vel=76); p.beat('kit', TAMB, '....x.......', 32, 32, vel=60)
    crashes(p, 0, 16, 32, 48); p.level(**{'kit#sn': -16, 'kit': -20, 'trombone#pad': -14, 'horn#pad': -13, 'trumpet#hit': -13, 'brass': -13, 'timp': -9, 'taiko': -11, 'tuba': -11})
    return p


# ---------------------------------------------------------------- The Moon: her first command. Here it is allowed to be glorious

MOON = f'Dm Dm Bb C Dm Dm Bb A {CH_A} {CH_B} F C/E Dm Am Bb F/A Gm C Gm Gm Dm Dm Bb C A7 A7 Dm Dm Bb A'
MOON_1 = 'D5:.75 A4:.25 D5:1 E5:1 F5:1|E5:.5 D5:.5 A4:3|D5:.75 Bb4:.25 D5:1 F5:2|E5:3 r:1|D5:.75 A4:.25 D5:1 E5:1 F5:1|G5:1 F5:1 E5:1 D5:1|F5:1.5 E5:.5 D5:2|C#5:3 r:1'
MOON_4 = 'C5:1.5 F5:.5 F5:2|G5:1 F5:.5 E5:.5 C5:2|D5:1.5 F5:.5 A5:2|G5:1 E5:1 C5:2|Bb4:1 D5:1 F5:2|F5:1 C5:1 A4:2|Bb4:1 D5:1 G5:1 F5:1|E5:3 r:1'
MOON_5 = 'G4:1.5 D5:.5 D5:2|C5:1 Bb4:1 G4:2|F4:1.5 A4:.5 D5:2|A4:4|Bb4:1.5 D5:.5 F5:2|E5:1 D5:1 C5:2|A4:1 C#5:1 E5:2|G5:3 r:1'
MOON_6 = 'D5:.75 A4:.25 A4:3|D5:.75 A4:.25 F5:3|F5:1 D5:1 Bb4:2|A4:3 r:1'
MARCH = 'X..xX.x.X..xXxxx'


def moon():
    p = Piece(138, 44, lufs=-18)
    h = p.harmony(MOON)
    p.pad(h[:8], SHIVER, 56); p.pad(h[8:], INNER, 60, 4); p.low('cbp', h, '0:0:.8 2:1:.8', 72, 38); p.low('vcp', h, '1:0:.6 3:0:.6', 58, 50)
    p.tune('clarinet', MOON_1, 62, -12); p.tune('horn', THEME_A, 78, 0, 8); p.tune('horn', THEME_B, 78, 0, 16); p.tune('vl1', THEME_B, 66, 12, 16)
    p.tune('flute', MOON_4, 68, 0, 24); p.tune('oboe', MOON_4, 60, 0, 24); p.tune('cello', MOON_5, 74, -12, 32); p.tune('trumpet', MOON_6, 58, 0, 40)
    p.figure('harp', h[24:32], '0 1 2 3 4 3 2 1', .5, 54, 53); p.beat('kit#sn', SD, 'o..oo.o.o..ooooo', vel=70); p.beat('timp', 'D2', 'X' + '.' * 31, vel=54)
    p.level(**{'kit#sn': -20, 'timp': -14, 'trumpet': -9, 'clarinet': -8, 'oboe': -9})
    return p


def moon_fight():
    p = Piece(138, 44, lufs=-15.5)
    h = p.harmony(MOON)
    p.figure('vcs', h, '0! . 0 0 0! . 0 0 0! . 0 0 1! . 2 .', .25, 82, 45); p.low('cbs', h, '0:0:.4 1:0:.4 2:0:.4 3:1:.4 3.5:2:.3', 90, 38); p.figure('vas', h, '0 1 2 1 0 1 2 1', .25, 60, 57)
    p.low('tuba', h, '0:0:.8 1:1:.8 2:0:.8 3:1:.8', 82, 38); p.hits(h[:8] + h[32:], 'trombone#hit:53 brass:60', '0 1.5 3', .3, 88); p.pad(h[8:32], 'trombone#pad:46-62 horn#pad:53-67', 60)
    p.tune('trumpet', MOON_1, 96); p.tune('vl1f', MOON_1, 84, 0)
    p.tune('horn', THEME_A, 98, 0, 8); p.tune('trombone', THEME_A, 92, -12, 8); p.tune('trumpet', THEME_A, 86, 0, 8)
    p.tune('trumpet', THEME_B, 98, 0, 16); p.tune('ooh', THEME_B, 90, 0, 16); p.tune('vl1f', THEME_B, 90, 12, 16)
    p.tune('horn', MOON_4, 98, -12, 24); p.tune('vl1f', MOON_4, 94, 0, 24); p.tune('trumpet', MOON_4, 88, 0, 24); p.figure('vl2s', h[24:32], '0 1 2 3 4 3 2 1', .25, 62, 65)
    p.tune('horn', MOON_5, 98, 0, 32); p.tune('vcf', MOON_5, 88, -12, 32); p.tune('trumpet', MOON_6, 96, 0, 40); p.tune('trombone', MOON_6, 92, -12, 40)
    p.beat('kit#sn', SD, MARCH, vel=78); p.beat('kit', BD, 'X.......X.....x.', vel=80); p.beat('timp', 'D2', 'X.....x.X.......', vel=76); p.beat('timp#a', 'A2', '............x.x.', vel=76)
    crashes(p, 0, 8, 16, 24, 32, 40, vel=88); p.level(**{'kit#sn': -14, 'kit': -12, 'trombone#hit': -12, 'brass': -11, 'trombone#pad': -14, 'horn#pad': -13, 'timp': -9, 'timp#a': -12})
    return p


# ---------------------------------------------------------------- Jupiter: grim, and certain of what it came for

JUPITER = 'Cm Cm Ab Ab Fm Fm G G Cm Gm/Bb Ab Eb/G Fm Cm/Eb Dm7b5 G Ab Bb Cm G'
JUPITER_1 = 'G3:3 C4:1|Eb4:2 D4:.5 C4:1.5|C4:3 Eb4:1|F4:1 Eb4:1 C4:2|Ab4:3.5 G4:.5|F4:4|D4:2 G4:2|B3:4'
JUPITER_2 = 'G4:2 C5:2|Bb4:2 G4:2|Ab4:1.5 Bb4:.5 C5:2|Bb4:4|Ab4:2 F4:2|G4:2 Eb4:2|F4:1 Ab4:1 D5:2|B4:4'
JUPITER_3 = 'C5:3 Eb5:1|D5:2 Bb4:2|C5:4|B4:4'


def jupiter():
    p = Piece(116, 40, slow=2, lufs=-18.5)
    h = p.harmony(JUPITER)
    p.pad(h[:8], 'vat:50-65 vct:43-55', 58); p.pad(h[8:], INNER, 62); p.low('cb', h, '0:0:4', 64, 31)
    # The storm turns over, far down.
    p.figure('vcs', h, '0! 1 0 2 1 0 0 1 0 2 1 0', 1 / 3, 56, 43); p.beat('timp', 'C3', 'x.....x.....', step=1 / 3, vel=46)
    p.tune('bassoon', JUPITER_1, 70, -12); p.tune('horn', JUPITER_1, 72); p.tune('trombone', JUPITER_2, 66, -12, 8); p.tune('horn', JUPITER_2, 76, 0, 8)
    p.tune('vl1', JUPITER_3, 72, 12, 16); p.tune('horn', JUPITER_3, 70, 0, 16); p.roll('kit', TAM, 7, 4, 16, 44, .25); p.roll('kit', TAM, 19, 4, 16, 50, .25)
    p.level(vcs=-15, timp=-15, kit=-21, bassoon=-9, trombone=-8); return p


def jupiter_fight():
    p = Piece(116, 40, lufs=-15.5)
    h = p.harmony(JUPITER, x=2)
    T = 1 / 3
    p.figure('vcs', h, '0! 0 0 1! 0 0 0! 0 0 2! 1 0', T, 82, 43); p.low('cbs', h, '0:0:.3 1:0:.3 2:0:.3 3:0:.3 4:0:.3 5:0:.3 6:0:.3 7:1:.3', 92, 31); p.figure('vas', h, '2 1 0 2 1 0', T, 66, 57)
    p.figure('vl2s', h[4:], '0 1 2 3! 2 1', T, 64, 63); p.figure('vl1s', h[8:], '3! 2 1 2 1 0', T, 64, 70)
    p.tune('trombone', JUPITER_1, 96, x=2); p.tune('horn', JUPITER_1, 96, x=2); p.tune('tuba', JUPITER_1, 88, -12, x=2); p.pad(h[:8], 'vl1t:67-82 vl2t:60-74', 66)
    p.tune('horn', JUPITER_2, 98, 0, 16, x=2); p.tune('trumpet', JUPITER_2, 90, 0, 16, x=2); p.tune('aah', JUPITER_2, 80, 0, 16, x=2); p.pad(h[8:16], 'trombone#pad:45-60 trombone#pad2:41-55', 66)
    p.tune('trumpet', JUPITER_3, 98, 0, 32, x=2); p.tune('vl1f', JUPITER_3, 94, 12, 32, x=2); p.tune('trombone', JUPITER_3, 94, -12, 32, x=2); p.low('tuba#b', h[8:], '0:0:2.6 3:0:.8 4:0:2.6 7:0:.8', 84, 31)
    p.hits(h, 'brass:55 trumpet#hit:63', '0 .6667 3 6', .3, 84)
    p.beat('timp', 'C3', 'X..x..X.xx..', step=T, vel=80); p.beat('timp#g', 'G2', '.........x.x', step=T, vel=80); p.beat('taiko', 'C2', 'X.....X....x', step=T, vel=82); p.beat('kit#sn', SD, '...X.o...X.o', 16, step=T, vel=70)
    crashes(p, 0, 16, 32); p.level(**{'trombone#pad': -14, 'trombone#pad2': -14, 'tuba#b': -11, 'brass': -13, 'trumpet#hit': -14, 'kit#sn': -16, 'timp': -8, 'timp#g': -12, 'taiko': -9, 'aah': -11})
    return p


# ---------------------------------------------------------------- The Nightforge: do not breathe

FORGE = 'Em Em Em Em C C Em Em Am Am Em Em F F B B C C G/B G/B Am Am B7 B7 Em Am,Asus2 G Em Am C B7 B7 Em Em F Em C Am B7 B7'
FORGE_1 = 'r:4|r:4|r:4|r:4|G4:3 E4:1|G4:2 E4:2|B4:3 r:1|r:4'
FORGE_2 = 'A4:2 C5:1 B4:1|A4:3 r:1|G4:2 B4:1 A4:1|G4:3 r:1|F4:2 A4:1 C5:1|A4:3 r:1|D#4:2 F#4:2|B4:3 r:1'
FORGE_3 = 'E5:3 D5:1|C5:4|D5:3 C5:1|B4:4|C5:3 B4:1|A4:4|B4:2 A4:2|F#4:4'
FORGE_5 = 'B4:2 E5:2|D5:1 B4:1 G4:2|A4:2 C5:2|B4:4|G4:2 C5:2|A4:1 B4:1 C5:2|D#5:2 F#5:2|B4:4'
LOOM = 'x..x..x.x..x.x..'


def forge():
    p = Piece(104, 40, lufs=-19.5)
    h = p.harmony(FORGE)
    # A heartbeat, and the looms.
    p.beat('timp', 'E2', 'X.x.............', vel=56); p.low('cbp', h, '0:0:.5 .5:0:.5', 62, 40); p.beat('temple', 'Bb3', LOOM, vel=46); p.beat('temple', 'D4', '....x.....x.....', vel=46); p.figure('harp', h, '0 . . 1 . . 0 . 2 . . 1 . 0 . .', .25, 46, 52)
    p.pad(h[4:24], 'vat:52-67 vct:43-57', 42); p.pad(h[24:], INNER, 48); p.low('cb', h[8:], '0:0:4', 46, 40)
    p.tune('clarinet', FORGE_1, 60); p.tune('clarinet', FORGE_2, 62, 0, 8); p.tune('viola', FORGE_3, 60, -12, 16)
    p.tune('mute', THEME_A, 60, 2, 24); p.tune('bassoon', 'r:4|r:4|A3:2 C4:2|B3:4|r:4|r:4|D#3:2 F#3:2|B3:3 r:1', 58, 0, 32); p.tune('vl1t', 'B5:4|B5:4|A5:4|B5:4', 36, 0, 32)
    p.level(timp=-11, temple=-20, harp=-13, mute=-8, clarinet=-6, viola=-7, bassoon=-9, vl1t=-20, cbp=-11); return p


def forge_fight():
    p = Piece(104, 40, lufs=-15.5)
    h = p.harmony(FORGE)
    p.beat('timp', 'E2', 'X.x..xX.x.X.x.xx', vel=80); p.beat('temple', 'Bb3', LOOM, vel=80); p.beat('temple', 'D4', '....x.....x.....', vel=80); p.beat('kit#an', TRI, 'X.....x...x.....', vel=66); p.beat('taiko', 'E2', 'X..x..x.X..x..x.', vel=82)
    p.figure('vcs', h, '0! 0 0 1 0 0 1 0 0! 0 0 2 1 0 1 0', .25, 82, 40); p.low('cbs', h, '0:0:.3 .75:0:.3 1.5:0:.3 2:0:.3 2.75:0:.3 3.5:1:.3', 92, 28); p.figure('vas', h[8:], '2 . 1 2 . 1 0 .', .25, 68, 57)
    p.tune('trombone', 'E3:.75 E3:.25 G3:1 F3:.5 E3:1.5|E3:.75 E3:.25 B3:1 G3:2|E3:.75 E3:.25 G3:1 F3:.5 E3:1.5|B2:2 E3:2|C3:.75 C3:.25 E3:1 G3:2|C4:1 B3:.5 G3:.5 E3:2|E3:.75 E3:.25 G3:1 F3:.5 E3:1.5|G3:1 F#3:1 E3:2', 96)
    p.pad(h[:8], 'vl1t:67-83 vl2t:59-76', 64); p.tune('horn', FORGE_1, 92); p.tune('horn', FORGE_2, 94, 0, 8); p.tune('vl1f', FORGE_2, 86, 12, 8); p.hits(h[8:16], 'brass:57 trombone#hit:50', '0 .75 2.5', .25, 88)
    p.tune('vl1f', FORGE_3, 92, 0, 16); p.tune('trumpet', FORGE_3, 86, 0, 16); p.figure('vl2s', h[16:], '0 1 2 1 3! 2 1 2', .25, 62, 64); p.pad(h[16:], 'trombone#pad:43-59 horn#pad:52-66', 60)
    p.tune('horn', THEME_A, 98, 2, 24); p.tune('trumpet', THEME_A, 92, 2, 24); p.tune('trumpet', FORGE_5, 96, 0, 32); p.tune('vl1f', FORGE_5, 92, 12, 32); p.tune('horn', FORGE_5, 92, -12, 32); p.low('tuba', h, '0:0:1.3 1.5:0:.4 2:0:1.3 3.5:0:.4', 84, 28)
    p.beat('kit#sn', SD, '....X..o.o..X.xo', 8, vel=72); crashes(p, 0, 16, 24, 32)
    p.level(**{'temple': -17, 'kit#an': -22, 'kit#sn': -16, 'brass': -12, 'trombone#hit': -12, 'trombone#pad': -14, 'horn#pad': -13, 'taiko': -10, 'timp': -9, 'tuba': -11})
    return p


# ---------------------------------------------------------------- The Reef: something is listening

REEF = 'Bm Bm G/B G/B Em Em F#sus F# Bm Bm C C Em G F#sus F#'
REEF_1 = 'r:4|r:1 B4:1 D5:1 F#5:1|G5:4|r:4|r:4|r:1 E4:1 G4:1 B4:1|C#5:3 B4:1|A#4:3 r:1|r:4|r:1 B4:1 D5:1 F#5:1|G5:4|r:4|r:4|D5:2 B4:2|C#5:2 F#4:2|r:4'


def reef():
    p = Piece(100, 32, slow=2, lufs=-21)
    h = p.harmony(REEF)
    p.low('cb', h, '0:0:4', 56, 30); p.pad(h[4:8] + h[10:], 'vat:52-66 vct:43-57', 38)
    # Our own ping, and what might be an echo.
    for b in (0, 2, 4, 6, 8, 10, 12, 14):
        k = 'C#6' if b in (6, 14) else 'G6' if b in (10, 12) else 'B5'
        p.tune('glass', f'{k}:2 r:2', 56, 0, b); p.tune('glock', f'r:3 {k}:1', 34, 12 if k == 'B5' else 0, b)
    p.tune('viola', REEF_1, 58, -12); p.tune('clarinet', 'r:4|r:4|r:4|D4:3 B3:1|r:4|r:4|r:4|r:4|r:4|r:4|r:4|E4:3 C4:1|r:4|r:4|r:4|A#3:3 r:1', 52)
    p.beat('timp', 'B2', 'x..x............' + '.' * 16, step=.5, vel=44); p.beat('cbp', 'B1', '........x.......', step=.5, vel=50)
    p.level(glass=-11, glock=-22, viola=-6, clarinet=-9, timp=-13, cb=-10, vat=-18, vct=-18); return p


def reef_fight():
    p = Piece(100, 32, lufs=-16)
    h = p.harmony(REEF, x=2)
    # Eleven quick steps and a stumble: it never falls where you wait for it.
    p.figure('vcs', h, '0! . . 0! . . 1! . 0! . . 0! . 0 1! .', .25, 84, 47); p.figure('cbs', h, '0! . . 0! . . 0! . 0! . . 0! . . 0! .', .25, 90, 30); p.figure('vas', h[2:], '0 1 0 2 0 1 0 2', .25, 56, 57)
    p.pad(h, 'vl1t:69-84 vl2t:60-76', 60); p.tune('horn', REEF_1, 94, -12, x=2); p.tune('vl1f', REEF_1, 88, x=2)
    p.tune('trombone', 'B2:1 r:3|r:4|B2:1 F#3:1 G3:2|F#3:2 r:2|G3:1 r:3|r:4|B2:1 D3:1 G3:2|r:4|E3:1 r:3|r:4|E3:1 B3:1 G3:2|r:4|F#3:1 r:3|C#3:2 B3:2|A#3:3 r:1|r:4', 94); p.tune('tuba', 'B1:4|r:4|B1:4|r:4|B1:4|r:4|B1:4|r:4|E2:4|r:4|E2:4|r:4|F#2:4|r:4|F#2:4|r:4', 84)
    p.tune('trumpet', 'B4:.5 r:.5 D5:.5 r:.5 F#5:2|F#5:4|B4:.5 r:.5 D5:.5 r:.5 F#5:2|r:4|C5:.5 r:.5 E5:.5 r:.5 G5:2|G5:4|C5:.5 r:.5 E5:.5 r:.5 G5:2|r:4|G5:2 E5:2|B4:4|G5:2 D5:2|B4:4|C#5:2 F#5:2|B4:4|C#5:1 E5:1 F#5:2|A#5:4', 92, 0, 16)
    p.tune('trombone', 'B2:4|r:2 F#3:2|B2:4|r:4|C3:4|r:2 G3:2|C3:4|r:4|E3:4|B3:4|G3:4|D3:4|F#3:4|F#3:4|F#3:4|F#3:4', 90, 0, 16); p.figure('vl2s', h[8:], '3! 2 1 0 2 1 0 1', .25, 60, 66)
    p.beat('timp', 'B2', 'X..X..x.X..X..x.', vel=70); p.beat('taiko', 'B1', 'X.....X.....X...', vel=78); p.beat('kit#sn', SD, '......x.....X.o.', 8, vel=66); p.beat('kit', TAM, 'X' + '.' * 127, vel=60); crashes(p, 16)
    p.level(**{'kit#sn': -17, 'kit': -18, 'taiko': -9, 'timp': -10, 'tuba': -11}); return p


# ---------------------------------------------------------------- Kharis: another sun, and glass

GLASS = 'A B/A A B/A F#m E D E A E/G# F#m C#m D A/C# Bm E Am F Dm E Am F Bm7b5 E'
GLASS_1 = 'C#5:1.5 E5:.5 A5:2|B5:3 F#5:1|E5:4|F#5:2 D#5:2|C#5:1.5 F#5:.5 A5:2|G#5:3 E5:1|F#5:2 A5:2|G#5:4'
GLASS_2 = 'E5:2 C#5:2|B4:3 E5:1|A4:2 C#5:2|G#4:4|F#4:1 A4:1 D5:2|C#5:2 E5:2|D5:1.5 C#5:.5 B4:2|B4:4'
GLASS_3 = 'A3:2 C4:1 E4:1|F4:3 C4:1|D4:2 F4:2|E4:4|A4:2 C5:1.5 B4:.5|A4:3 F4:1|D5:2 B4:1 A4:1|G#4:4'


def glass():
    p = Piece(160, 48, slow=2, lufs=-18.5)
    h = p.harmony(GLASS)
    p.figure('celesta', h[:16], '0 2 4 3 5 3 4 2', .5, 54, 69); p.figure('glock', h[:8], '. . 4 . . . 3 .', .5, 40, 81); p.figure('harp', h, '0 1 2 3 4 3 2 1', .5, 52, 52)
    p.pad(h[:16], 'glass:64-79 glass#2:57-72', 46); p.pad(h[:16], 'va:52-68 vc:45-59', 52); p.pad(h[16:], SHIVER, 54); p.low('cb', h[8:], '0:0:4', 54, 33)
    p.tune('flute', GLASS_1, 70); p.tune('vl1', GLASS_2, 72, 0, 8); p.tune('oboe', 'r:4|r:4|r:2 E5:2|E5:3 r:1|r:4|r:4|r:2 F#5:2|G#5:3 r:1', 58, 0, 8)
    p.tune('cello', GLASS_3, 74, 0, 16); p.beat('timp', 'A2', 'x.......', 16, step=.5, vel=42)
    p.level(**{'glass': -17, 'glass#2': -18, 'celesta': -13, 'glock': -23, 'timp': -14, 'oboe': -9}); return p


def glass_fight():
    p = Piece(160, 48, lufs=-15.5)
    h = p.harmony(GLASS, x=2)
    # Open throttle over dunes.
    p.figure('vcs', h, '0! 0 0 1! 0 0 2! 0', .5, 82, 45); p.low('cbs', h, '0:0:.4 1.5:0:.4 3:0:.4 4:0:.4 5.5:0:.4 7:1:.4', 90, 33); p.figure('vas', h[:8], '0 1 2 0 1 2 0 2', .5, 68, 57); p.figure('vas', h[8:16], '2 . 1 2 0 . 1 2', .25, 66, 57); p.figure('vas', h[16:20], '0! 1 0 2 0 1 0 2', .25, 64, 57); p.figure('vas', h[20:], '2! 1 0 1 3 1 0 1', .25, 66, 57); p.figure('marimba', h[:16], '0! 2 1 3! 1 2 4! 2', .5, 72, 57); p.figure('marimba', h[16:20], '4! 2 0 3! 2 0 2! 1', .5, 72, 57); p.figure('marimba', h[20:], '0! 2 4 1! 3 5 2! 4', .5, 74, 57)
    p.figure('vl2s', h[8:16], '0! 1 2 3 2 1 2 1', .5, 66, 69); p.figure('vl2s', h[16:20], '3! 2 1 2 1 0 1 2', .25, 60, 66); p.figure('vl2s', h[20:], '0! 1 2 3 1 2 3 4', .25, 62, 66); p.figure('xylo', h[:8], '. . 3 . . . 4 .', .5, 66, 76)
    p.tune('vl1f', GLASS_1, 90, x=2); p.tune('trumpet', GLASS_1, 84, x=2); p.tune('horn', GLASS_2, 96, -12, 16, x=2); p.tune('vl1f', GLASS_2, 88, 12, 16, x=2); p.pad(h[:16], 'horn#pad:52-68 trombone#pad:45-60', 58)
    p.tune('trombone', GLASS_3, 98, -12, 32, x=2); p.tune('horn', GLASS_3, 94, 0, 32, x=2);
    p.pad(h[16:], 'vl1t:69-84 aah:57-72', 72); p.hits(h[16:], 'brass:57 trumpet#hit:64', '0 1.5 3 5.5', .3, 88); p.low('tuba', h, '0:0:1.2 1.5:0:1.2 3:0:.8 4:0:1.2 5.5:0:1.2 7:0:.8', 82, 33)
    p.beat('taiko', 'A2', 'X.....x.....x...', vel=80); p.beat('kit', TAMB, '..x...x...x...x.', vel=62); p.beat('kit#ca', CAST, 'x.xxx.x.x.xxx.x.', vel=60); p.beat('timp', 'A2', 'X.....X.....X...', 32, vel=80); p.beat('kit#sn', SD, '....x.......x.oo', 16, vel=70)
    crashes(p, 0, 16, 32); p.level(**{'xylo': -16, 'marimba': -12, 'kit': -19, 'kit#ca': -20, 'kit#sn': -16, 'horn#pad': -13, 'trombone#pad': -14, 'brass': -12, 'trumpet#hit': -13, 'aah': -12, 'tuba': -11, 'taiko': -10})
    return p


# ---------------------------------------------------------------- The Choir: it is singing, and nobody answers

CHOIR = 'Em C Am B7 Em G Am B7 C G/B Am Em C D B7 Em Am Em F#m7b5 B7'
CHOIR_1 = 'B4:3 E5:1|E5:2 C5:2|A4:3 C5:1|B4:4|B4:2 G5:2|D5:3 B4:1|C5:2 A4:2|B4:4'
CHOIR_2 = 'E5:3 G5:1|D5:4|C5:2 E5:2|B4:4|G5:3 E5:1|F#5:2 D5:2|D#5:2 F#5:2|E5:4'
CHOIR_3 = 'C5:2 A4:2|B4:4|A4:2 C5:2|B4:4'
# The answer it would like: the same call, from very far away.
CHOIR_FAR = 'r:3 B4:1|r:2 E5:1 C5:1|r:3 A4:1|r:2 D#5:2|r:2 B4:1 G5:1|r:3 D5:1|r:2 C5:1 A4:1|r:2 F#5:2'
VOICES = 'aah#1:60-76 aah#2:52-67 aah#3:43-59'


def choir():
    p = Piece(120, 40, slow=2, lufs=-18.5)
    h = p.harmony(CHOIR)
    p.pad(h, VOICES, 62); p.low('cb', h, '0:0:4', 52, 34); p.pad(h[8:], 'va:52-66 vc:43-57', 46)
    p.tune('ooh', CHOIR_1, 78); p.tune('solo', CHOIR_FAR, 52, 0, 0); p.tune('ooh', CHOIR_2, 80, 0, 8); p.tune('ooh', CHOIR_3, 74, 0, 16); p.tune('solo', 'r:2 E5:2|r:2 G5:2|r:2 E5:2|r:2 D#5:2', 50, 0, 16)
    p.figure('glock', h[8:16], '. . 3 . . . 2 .', .5, 36, 77); p.beat('bells', 'E4', 'x' + '.' * 31, step=.5, vel=44)
    p.level(**{'aah#1': -12, 'aah#2': -13, 'aah#3': -13, 'ooh': -3, 'solo': -13, 'glock': -24, 'bells': -19}); p.pans = {'solo': .82, 'ooh': .38}; return p


def choir_fight():
    p = Piece(120, 40, lufs=-15.5)
    h = p.harmony(CHOIR, x=2)
    p.pad(h, VOICES, 82); p.figure('vcs', h, '0! 0 1 0 0! 0 2 0', .5, 82, 40); p.low('cbs', h, '0:0:.4 1:0:.4 2:0:.4 3:0:.4 4:0:.4 5:0:.4 6:0:.4 7:1:.4', 88, 34); p.figure('vas', h, '0 2 1 2 0 2 1 2', .25, 58, 57)
    p.figure('vl2s', h[4:], '3! 2 0 1 2 3 1 2', .25, 60, 64); p.tune('ooh', CHOIR_1, 92, x=2); p.tune('vl1f', CHOIR_1, 84, x=2); p.tune('solo', CHOIR_FAR, 80, 0, 0, x=2)
    p.tune('ooh', CHOIR_2, 96, 0, 16, x=2); p.tune('vl1f', CHOIR_2, 92, 0, 16, x=2); p.tune('horn', CHOIR_2, 88, -12, 16, x=2); p.tune('ooh', CHOIR_3, 92, 0, 32, x=2); p.tune('trombone', CHOIR_3, 90, -12, 32, x=2); p.pad(h[8:], 'horn#pad:52-67 trombone#pad:43-58', 60)
    p.beat('taiko', 'E2', 'X..x..x.X.....x.', vel=80); p.beat('timp', 'E2', 'X.......x.......', vel=74); p.beat('timp', 'B2', '............x.x.', 16, vel=74); p.beat('bells', 'E4', 'X' + '.' * 63, vel=66); p.roll('kit', TAM, 14, 8, 16, 70, .25); p.roll('kit', TAM, 38, 8, 16, 70, .25); crashes(p, 16)
    p.level(**{'aah#1': -9, 'aah#2': -11, 'aah#3': -11, 'solo': -10, 'horn#pad': -14, 'trombone#pad': -14, 'taiko': -9, 'timp': -10, 'kit': -18, 'bells': -16, 'ooh': -2}); p.pans = {'solo': .82}; return p


def choir_heart():
    """Not a monster's music. It is the same song, with everything it has."""
    p = Piece(120, 40, lufs=-15)
    h = p.harmony(CHOIR, x=2)
    p.pad(h, VOICES, 96); p.pad(h, 'organ:55-72 organ#2:43-58', 70); p.low('tuba', h, '0:0:3.8 4:0:3.8', 84, 34); p.low('cb', h, '0:0:3.8 4:0:3.8', 84, 34)
    p.tune('ooh', CHOIR_1, 98, x=2); p.tune('horn', CHOIR_1, 94, -12, x=2); p.tune('vl1f', CHOIR_1, 88, 0, x=2); p.figure('vcs', h, '0! . 1 0 . 1 2! .', .5, 80, 40); p.figure('vas', h, '2 1 0 1 2 1 0 1', .25, 58, 57)
    p.tune('ooh', CHOIR_2, 104, 0, 16, x=2); p.tune('trumpet', CHOIR_2, 90, 0, 16, x=2); p.tune('vl1f', CHOIR_2, 96, 12, 16, x=2); p.tune('horn', CHOIR_2, 98, -12, 16, x=2); p.figure('harp', h[8:16], '0 1 2 3 4 5 4 3', .25, 64, 52)
    # Then everybody else stops, and it is alone again.
    p.tune('solo', CHOIR_3, 92, 0, 32, x=2); p.pad(h[16:], 'vl1t:69-84 vl2t:60-76', 60)
    p.beat('taiko', 'E2', 'X.......X.......', 0, 32, vel=88); p.beat('timp', 'E2', 'X.....x.X.x.....', 0, 32, vel=82); p.beat('taiko', 'E2', 'X...............', 32, vel=66); p.beat('bells', 'B4', 'X' + '.' * 31, vel=78); crashes(p, 0, 16, vel=90)
    p.swell('vcs', '0:0 31.5:0 33:-14 38:-6 40:0'); p.swell('vas', '0:0 31.5:0 33:-20 38:-8 40:0'); p.swell('organ', '0:0 31:0 33:-12 38:-4 40:0'); p.swell('aah#1', '0:0 31:0 33:-9 38:-3 40:0')
    p.level(**{'aah#1': -7, 'aah#2': -8, 'aah#3': -9, 'organ': -13, 'organ#2': -14, 'solo': 0, 'ooh': -1, 'bells': -15, 'harp': -13, 'taiko': -8, 'tuba': -12}); return p


# ---------------------------------------------------------------- The Gate: two captains who would rather have met another way

GATE = 'Gm Eb Bb F Gm Cm D D7 Eb Bb/D Cm Gm Eb F D D7 Gm Cm,Csus2 Bb Gm Cm Eb D7 D7'
GATE_2 = 'G5:2 F5:.5 Eb5:1.5|D5:3 Bb4:1|C5:2 Eb5:2|D5:4|G5:2 Bb5:2|A5:2 F5:2|F#5:2 A5:2|D5:4'
GATE_3 = 'G3:1.5 Bb3:.5 D4:2|Eb4:1.5 D4:.5 C4:2|F3:1.5 Bb3:.5 D4:2|G3:4|C4:1.5 Eb4:.5 G4:2|G4:1.5 F4:.5 Eb4:2|F#4:2 C4:2|A3:4'


def gate():
    p = Piece(144, 48, slow=2, lufs=-18.5)
    h = p.harmony(GATE)
    p.pad(h, INNER, 58); p.low('cb', h, '0:0:4', 56, 31); p.beat('timp', 'G2', 'x..x....', step=.5, vel=44); p.beat('kit#sn', SD, 'o...o.oo........', 0, step=.25, vel=62)
    p.tune('horn', CORVANE, 74); p.tune('cello', GATE_2, 74, -12, 8); p.tune('oboe', GATE_2, 58, 0, 8)
    # Her theme above his.
    p.tune('vl1', THEME_A, 72, 5, 16); p.tune('horn', GATE_3, 72, 0, 16); p.figure('harp', h[8:], '0 1 2 3 4 3 2 1', .5, 48, 50)
    p.level(**{'timp': -15, 'kit#sn': -23, 'oboe': -10, 'harp': -13}); return p


def gate_fight():
    p = Piece(144, 48, lufs=-15.5)
    h = p.harmony(GATE, x=2)
    p.figure('vcs', h, '0! . 0 0 0 . 0 0 1! . 0 0 0 . 0 0', .25, 80, 43); p.low('cbs', h, '0:0:.4 1:0:.4 2:0:.4 3:0:.4 4:0:.4 5:0:.4 6:0:.4 7:1:.4 7.5:0:.3', 88, 31); p.figure('vas', h, '0 1 2 1', .5, 66, 57)
    p.tune('trumpet', CORVANE, 92, x=2); p.tune('trombone', CORVANE, 94, -12, x=2); p.pad(h[:8], 'vl1t:67-82 vl2t:60-74', 60)
    p.tune('vl1f', GATE_2, 94, 0, 16, x=2); p.tune('horn', GATE_2, 94, -12, 16, x=2); p.hits(h[8:16], 'brass:58 trombone#hit:50', '0 1.5 3 4 5.5', .3, 86); p.figure('vl2s', h[8:], '0 1 2 3! 2 1 2 1', .25, 60, 64)
    p.tune('trumpet', THEME_A, 96, 5, 32, x=2); p.tune('vl1f', THEME_A, 92, 5, 32, x=2); p.tune('trombone', GATE_3, 98, 0, 32, x=2); p.tune('horn', GATE_3, 92, 0, 32, x=2); p.low('tuba', h, '0:0:1.8 2:0:.8 3:1:.8 4:0:1.8 6:0:.8 7:1:.8', 82, 31)
    p.beat('kit#sn', SD, 'X.ooX.x.X.ooX.xx', vel=74); p.beat('timp', 'G2', 'X.....x.X.......', vel=78); p.beat('timp#d', 'D2', '............X.x.', vel=78); p.beat('kit', BD, 'X...............', vel=80); crashes(p, 0, 16, 32)
    p.level(**{'kit#sn': -15, 'timp': -9, 'timp#d': -12, 'kit': -12, 'brass': -12, 'trombone#hit': -13, 'tuba': -11}); return p


def gate_duel():
    """The Noctuary. Both themes at once, and a salute at the end of it."""
    p = Piece(144, 48, lufs=-14.8)
    h = p.harmony(GATE, x=2)
    p.figure('vcs', h, '0! 0 0 1 0 0 1 0 0! 0 0 2 0 0 2 1', .25, 82, 43); p.low('cbs', h, '0:0:.3 .5:0:.3 1.5:0:.3 2:0:.3 3:0:.3 4:0:.3 4.5:0:.3 5.5:0:.3 6:0:.3 7:1:.3', 92, 31); p.figure('vas', h, '2 1 0 1 2 1 0 2', .25, 64, 57)
    p.tune('horn', CORVANE, 100, x=2); p.tune('trombone', CORVANE, 98, -12, x=2); p.tune('trumpet', 'r:4|r:4|r:2 G5:1 F5:1|Eb5:4|r:4|r:4|r:2 F5:1 E5:1|C5:4|r:4|r:4|r:2 C5:1 D5:1|Eb5:4|D5:4|D5:4|F#5:4|A5:4', 88)
    p.tune('trumpet', GATE_2, 98, 0, 16, x=2); p.tune('aah', GATE_2, 90, 0, 16, x=2); p.tune('vl1f', GATE_2, 94, 0, 16, x=2); p.tune('horn', THEME_A, 86, -7, 32, x=2); p.figure('vl2s', h, '0! 1 2 3 2 1 2 1', .25, 62, 64)
    p.tune('trumpet', THEME_A, 100, 5, 32, x=2); p.tune('vl1f', THEME_A, 96, 5, 32, x=2); p.tune('ooh', THEME_A, 92, 5, 32, x=2); p.tune('trombone', GATE_3, 102, 0, 32, x=2); p.low('tuba', h, '0:0:1.4 1.5:0:.4 2:0:1.4 3.5:0:.4 4:0:1.4 5.5:0:.4 6:0:1.4 7.5:0:.4', 86, 31)
    p.hits(h[:16], 'brass:58 trumpet#hit:67', '0 1.5 5.5', .3, 88); p.beat('kit#sn', SD, MARCH, vel=76); p.beat('timp', 'G2', 'X..x..x.X..x....', vel=82); p.beat('timp#d', 'D2', '............X.xx', vel=82); p.beat('taiko', 'G2', 'X.......x.......', vel=84); p.beat('bells', 'D4', 'X' + '.' * 127, vel=72)
    crashes(p, 0, 16, 32, vel=90); p.level(**{'kit#sn': -15, 'timp': -8, 'timp#d': -11, 'brass': -12, 'trumpet#hit': -14, 'tuba': -11, 'bells': -16, 'taiko': -10, 'aah': -9, 'ooh': -8}); return p


# ---------------------------------------------------------------- The Penelope: whose lights are out

PENELOPE = 'Dm Bb F C Gm Dm Bb A Dm Dm/C Bb Gm Em7b5 A Dm Gm Em7b5 A'
PENELOPE_1 = 'A4:3 G4:1|F4:2 r:2|A4:2 C5:2|G4:3 r:1|Bb4:3.5 A4:.5|A4:2 F4:2|D5:2 C5:1 Bb4:1|A4:3 r:1'
PENELOPE_2 = 'D5:1 F5:1.5 E5:.5 D5:1|A4:2 D5:2|Bb4:1 D5:1 F5:2|G5:2 D5:2|E5:1 G5:1 Bb5:2|A5:4'
PENELOPE_3 = 'F4:2 D4:2|Bb4:2 G4:2|G4:2 E4:2|C#4:4'


def penelope():
    p = Piece(108, 36, slow=2, lufs=-20)
    h = p.harmony(PENELOPE)
    p.low('cb', h, '0:0:4', 54, 34); p.pad(h[:8], 'vat:50-65 vct:43-57', 40); p.pad(h[8:14], 'glass:69-86 glass#2:60-77', 40); p.pad(h[14:], 'va:50-65 vc:43-57', 46)
    p.tune('cello', PENELOPE_1, 68, -12); p.tune('celesta', 'r:4|r:2 D5:1 F5:1|r:4|r:2 G5:1 E5:1|r:4|r:4|r:4|r:2 E5:1 C#5:1', 44)
    p.beat('timp', 'D2', 'x.x.............' * 2, step=.25, vel=50); p.tune('bassoon', 'r:4|r:4|D3:2 F3:2|G3:3 r:1|r:4|r:4', 54, 0, 8); p.tune('ooh', PENELOPE_3, 60, 0, 14)
    p.roll('kit', TAM, 12, 8, 10, 40, .25); p.level(**{'glass': -13, 'glass#2': -14, 'celesta': -15, 'timp': -12, 'bassoon': -10, 'kit': -20, 'ooh': -8, 'cello': -3, 'vat': -17, 'vct': -17}); return p


def penelope_fight():
    p = Piece(108, 36, lufs=-15.8)
    h = p.harmony(PENELOPE, x=2)
    # No beat to lean on: blows in the dark, and the lament over them.
    p.figure('vcs', h, '0! 0 . . 0! . 0 . . . 1! 0 . 0 . .', .25, 86, 43); p.figure('cbs', h, '0! . . . 0! . . . . . 0! . . . . .', .25, 94, 34); p.figure('vas', h[8:], '0 1 0 1 0 1 0 1', .25, 52, 57)
    p.pad(h, 'vl1t:69-84 vl2t:60-76 vat:52-67', 62); p.tune('horn', PENELOPE_1, 94, x=2); p.tune('vcf', PENELOPE_1, 90, -12, x=2); p.hits(h, 'trombone#hit:50 tuba:38', '0 1 5.5', .4, 92)
    p.tune('vl1f', PENELOPE_2, 94, 0, 16, x=2); p.tune('trumpet', PENELOPE_2, 84, 0, 16, x=2); p.tune('trombone', 'D3:2 Eb3:.5 D3:1.5|A2:4|D3:2 F3:2|C3:4|Bb2:2 D3:2|F3:4|G3:2 D3:2|G2:4|E3:2 G3:2|Bb3:4|A3:4|A2:4', 92, 0, 16)
    p.tune('aah', PENELOPE_3, 96, 0, 28, x=2); p.tune('horn', PENELOPE_3, 96, 0, 28, x=2); p.beat('taiko', 'D2', 'X...X.....X.....X.X...........x.', vel=86); p.beat('timp', 'D2', 'X.x.............X.x.......x.x.xx', vel=80); p.beat('kit', TAM, 'X' + '.' * 63, vel=56)
    crashes(p, 16, 28); p.level(**{'trombone#hit': -10, 'tuba': -10, 'kit': -19, 'taiko': -7, 'timp': -9, 'aah': -8}); return p


# ---------------------------------------------------------------- The Weavers: Ilma, the jump, the lit comet

WONDER = f'DM7 GM7 DM7 GM7 Bm7 Em7 GM7 A7 DM7 GM7 DM7 GM7 Bm7 Em7 GM7 A7 {CH_MAJOR}'
WONDER_2 = 'D5:1.5 A4:.5 A4:2|B4:1 A4:1 F#4:2|A4:3 B4:1|D5:4|D5:1.5 B4:.5 F#4:2|G4:1 A4:1 B4:2|D5:2 B4:2|A4:4'


def wonder():
    p = Piece(152, 48, slow=2, lufs=-18.5)
    h = p.harmony(WONDER)
    p.pad(h[:8], 'vl2:62-76 va:54-69', 48); p.pad(h[8:], INNER, 54); p.low('cb', h[8:], '0:0:4', 50, 38); p.pad(h[:16], 'glass:66-81', 44)
    p.figure('celesta', h[:16], '0 1 2 3 4 3 2 1', .5, 52, 74); p.figure('harp', h, '0 2 4 5 4 2', 1, 54, 50); p.figure('harp', h[16:], '0 1 2 3 4 3 2 1', .5, 54, 50)
    p.tune('flute', WEAVER, 72); p.tune('ooh', WONDER_2, 74, 0, 8); p.tune('vl1', MAJOR, 70, 12, 16); p.tune('horn', MAJOR, 72, 0, 16); p.tune('glock', 'D6:.5 A6:.5 B6:1 r:2', 40, 0, 0); p.tune('glock', 'D6:.5 A6:.5 B6:1 r:2', 40, 0, 10)
    p.level(glass=-17, celesta=-14, glock=-23, harp=-11, horn=-5); return p


def wonder_fight():
    p = Piece(152, 48, lufs=-15.8)
    h = p.harmony(WONDER, x=2)
    p.figure('vcs', h, '0! 0 1 0 0! 0 2 1', .5, 78, 45); p.low('cbs', h, '0:0:.4 1.5:0:.4 2:0:.4 3:1:.4 4:0:.4 5.5:0:.4 6:0:.4 7:1:.4', 88, 38); p.figure('vas', h[:8], '0 1 2 3 2 1 2 1', .25, 60, 57); p.figure('vas', h[8:16], '2! . 1 0 . 1 2 .', .25, 64, 57); p.figure('vas', h[16:20], '3! 2 1 2 0 2 1 2', .25, 60, 57); p.figure('vas', h[20:], '0! 2 1 3 2 1 3 2', .25, 62, 57)
    p.figure('celesta', h[:8], '3! 2 1 2 0 1 2 1', .25, 62, 77); p.figure('celesta', h[8:16], '0! . 2 . 4 . 2 .', .25, 62, 77); p.figure('vl2s', h[8:16], '0! 1 2 3 4 3 2 1', .25, 60, 66); p.figure('vl2s', h[16:20], '3! 2 1 2 0 1 2 1', .25, 60, 66); p.figure('vl2s', h[20:], '0! 1 2 3 4 3 2 1 2 3 4 5 4 3 2 1', .25, 62, 66); p.pad(h, 'horn#pad:54-69 trombone#pad:45-60', 58)
    p.tune('vl1f', WEAVER, 90, x=2); p.tune('trumpet', WEAVER, 84, -12, x=2); p.tune('horn', WONDER_2, 94, 0, 16, x=2); p.tune('ooh', WONDER_2, 86, 0, 16, x=2)
    p.tune('trumpet', MAJOR, 96, 0, 32, x=2); p.tune('horn', MAJOR, 94, 0, 32, x=2); p.tune('vl1f', MAJOR, 92, 12, 32, x=2); p.low('tuba', h, '0:0:1.8 2:0:.8 3:1:.8 4:0:1.8 6:0:.8 7:1:.8', 80, 38)
    p.beat('timp', 'D2', 'X.....x.X.......', vel=74); p.beat('timp#a', 'A2', '............x.x.', vel=74); p.beat('kit#sn', SD, 'x.oox.o.x.ooxooo', 8, vel=68); p.beat('kit', TRI, 'x...x...x...x...', vel=50); p.beat('taiko', 'D2', 'X.....x.........', vel=76); crashes(p, 0, 16, 32)
    p.level(**{'celesta': -13, 'kit': -25, 'kit#sn': -17, 'horn#pad': -14, 'trombone#pad': -14, 'timp': -10, 'timp#a': -13, 'taiko': -11, 'tuba': -12, 'ooh': -8}); return p


# ---------------------------------------------------------------- The Regency, and its dreadnought

MENACE = 'Cm Cm Ab G7 Cm Db Cm G7 Cm Cm Ab G7 Cm Db Cm G7 Cm Fm,Fsus2 Eb Cm Fm Ab G G7 Cm Db Cm G7'
MENACE_2 = 'C4:1.5 Db4:.5 C4:2|G4:3 r:1|Ab4:1.5 G4:.5 Eb4:2|D4:3 r:1|C5:1.5 Ab4:.5 G4:2|F4:1 Eb4:.5 Db4:2.5|C4:4|B3:4'
MENACE_3 = 'C4:2 G3:2|Ab3:1.5 G3:.5 F3:2|G3:1.5 Bb3:.5 Eb4:2|C4:4|F4:2 C4:2|Eb4:1 C4:1 Ab3:2|D4:2 B3:2|G3:4'
MENACE_4 = 'C4:1.5 Db4:.5 C4:2|F4:1 Eb4:.5 Db4:2.5|Eb4:2 C4:2|B3:4'


def menace():
    p = Piece(168, 56, slow=2, lufs=-18)
    h = p.harmony(MENACE)
    p.pad(h, SHIVER, 58); p.low('tuba', h, '0:0:1.6 2.5:0:.4 3:1:.8', 66, 31); p.low('cb', h, '0:0:4', 64, 31); p.beat('timp', 'C3', 'X.........x.....', vel=52)
    p.tune('trombone', REGENCY, 78); p.tune('horn', MENACE_2, 78, 0, 8); p.tune('bassoon', MENACE_2, 66, -12, 8); p.pad(h[8:], 'aah:48-64 organ:43-59', 58)
    p.tune('trombone', MENACE_3, 78, 0, 16); p.tune('vl1', 'r:4|r:4|r:4|G5:2 Eb5:2|r:4|r:4|D5:4|F5:4', 60, 0, 16); p.tune('horn', MENACE_4, 80, 0, 24)
    p.level(tuba=-10, timp=-12, aah=-14, organ=-18, bassoon=-10, vl1=-12); return p


def machine(p, h):
    """The Carrion herself: she does not hurry, because she does not need to."""
    p.low('tuba', h, '0:0:.8 1:0:.8 2:0:.8 3:0:.4 3.5:0:.4 4:0:.8 5:0:.8 6:0:.8 7:1:.8', 92, 31); p.low('cbs', h, ' '.join(f'{b / 2}:0:.4' for b in range(16)), 90, 31); p.figure('vcs', h[:8], '0! 0 0 1 0! 0 1 0', .5, 82, 43); p.figure('vcs', h[8:16], '0! . 0 0 0 . 1 1 0! . 0 0 2 1 0 .', .25, 82, 43); p.figure('vcs', h[16:], '0! 0 2 0 1! 0 2 1', .5, 84, 43)
    p.beat('timp', 'C3', 'X.......X...x.x.', 0, 16, vel=84); p.beat('timp', 'C3', 'X..X..X.X.....xx', 16, 16, vel=84); p.beat('timp', 'C3', 'X.....x.X.x.x.x.', 32, 24, vel=86); p.beat('taiko', 'C2', 'X...x...X...x...', vel=88); p.beat('kit', BD, 'X...............', vel=90)


def menace_siege():
    p = Piece(168, 56, lufs=-15)
    h = p.harmony(MENACE, x=2)
    machine(p, h); p.tune('trombone', REGENCY, 102, x=2); p.tune('horn', REGENCY, 94, x=2)
    # Everybody else, trying to get out of her way.
    p.figure('vl2s', h[:8], '3! 2 1 0 2 1 0 1', .25, 62, 66); p.figure('vl2s', h[8:16], '0! 1 2 1 3 2 1 2', .25, 62, 66); p.figure('vl2s', h[16:], '4! 3 2 3 1 2 0 1', .25, 64, 66); p.pad(h, 'vl1t:69-86', 70); p.tune('mute', 'r:4|r:2 G4:.5 G4:.5 G4:1|r:4|r:2 G4:.5 G4:.5 G4:1|r:4|r:2 C5:.5 C5:.5 C5:1|r:4|r:2 D5:.5 D5:.5 D5:1', 88)
    p.tune('horn', MENACE_2, 98, 0, 16, x=2); p.tune('trombone', MENACE_2, 98, -12, 16, x=2); p.pad(h[8:], VOICES, 82); p.hits(h[8:16], 'brass:55 trumpet#hit:60', '0 1.5 6', .3, 90)
    p.tune('trombone', MENACE_3, 102, 0, 32, x=2); p.tune('vl1f', 'r:4|r:4|r:4|G5:2 Eb5:2|C6:2 Ab5:2|r:4|D5:2 G5:2|F5:4', 90, 0, 32, x=2); p.tune('trumpet', MENACE_4, 96, 0, 48, x=2); p.tune('trombone', MENACE_4, 100, 0, 48, x=2)
    crashes(p, 0, 16, 32, 48, vel=88); p.level(**{'mute': -11, 'aah#1': -12, 'aah#2': -13, 'aah#3': -13, 'brass': -12, 'trumpet#hit': -13, 'tuba': -8, 'kit': -11, 'taiko': -9, 'timp': -9}); return p


def menace_rematch():
    """The same machine, and this time there is an answer."""
    p = Piece(168, 56, lufs=-15)
    h = p.harmony(MENACE, x=2)
    machine(p, h); p.tune('trombone', REGENCY, 100, x=2); p.figure('vas', h[:8], '0 1 2 1 0 1 2 1', .25, 62, 57); p.figure('vas', h[8:16], '2! 1 0 . 2 1 0 .', .25, 62, 57); p.figure('vas', h[16:], '3 2 1 2 0 1 2 1', .25, 62, 57); p.hits(h[:16], 'brass:55 trumpet#hit:60', '3 3.5 7', .3, 88)
    p.tune('trumpet', 'r:4|r:4|r:4|D5:.75 G4:.25 G4:3|r:4|r:4|r:4|D5:.75 G4:.25 G4:3', 92, x=2)
    p.tune('trombone', MENACE_2, 98, -12, 16, x=2); p.tune('vl1f', 'C5:1.5 G5:.5 G5:2|G5:3 r:1|C5:1.5 Ab5:.5 Ab5:2|G5:3 r:1|C5:1.5 G5:.5 G5:2|Ab5:2 F5:2|Eb5:2 G5:2|D5:4', 94, 0, 16, x=2); p.tune('horn', 'C4:1.5 G4:.5 G4:2|G4:3 r:1|C4:1.5 Ab4:.5 Ab4:2|G4:3 r:1|C4:1.5 G4:.5 G4:2|Ab4:2 F4:2|Eb4:2 G4:2|D4:4', 94, 0, 16, x=2)
    p.tune('trumpet', THEME_A, 102, -2, 32, x=2); p.tune('horn', THEME_A, 100, -2, 32, x=2); p.tune('vl1f', THEME_A, 98, 10, 32, x=2); p.tune('aah', THEME_A, 90, -2, 32, x=2); p.figure('vl2s', h[8:16], '3 . 2 . 1 . 2 .', .25, 62, 64); p.figure('vl2s', h[16:], '0! 1 2 3 2 1 2 1', .25, 62, 64); p.pad(h[16:24], 'trombone#pad:43-60', 66)
    p.tune('trombone', MENACE_4, 100, 0, 48, x=2); p.tune('trumpet', 'C5:1.5 G4:.5 C5:2|F5:2 Ab4:2|G5:2 Eb5:2|D5:4', 98, 0, 48, x=2); p.tune('vl1f', 'C5:1.5 G4:.5 C5:2|F5:2 Ab4:2|G5:2 Eb5:2|D5:4', 94, 12, 48, x=2); p.beat('kit#sn', SD, 'x.ooX.o.x.ooX.xo', 16, vel=74)
    crashes(p, 0, 16, 32, 48, vel=88); p.level(**{'brass': -12, 'trumpet#hit': -13, 'tuba': -9, 'kit': -12, 'kit#sn': -16, 'taiko': -10, 'timp': -9, 'trombone#pad': -13, 'aah': -10}); return p


# ---------------------------------------------------------------- Bosses

def boss():
    p = Piece(156, 48, lufs=-15)
    a, b, c = 'Dm Dm Eb Dm Dm Bb A7 A7', 'Gm Gm Dm Dm Eb Eb A7 A7', 'Dm Dm Eb Eb Dm Dm A7 A7'
    h = p.harmony(' '.join([a, a, b, c, b, a]))
    low = 'C4:1.5 Db4:.5 C4:1 G3:1|Eb4:1.5 D4:.5 C4:2|Db4:1.5 F4:.5 Ab4:2|G4:3 r:1|C4:1.5 Db4:.5 Eb4:1 G4:1|Ab4:1.5 G4:.5 Eb4:2|D4:1 F4:1 Ab4:.5 B4:1.5|D5:3 r:1'
    high = 'C5:1.5 Ab4:.5 F4:2|Ab4:1 G4:.5 F4:2.5|G4:1.5 Eb4:.5 C4:2|G4:4|F5:1.5 Db5:.5 Ab4:2|F5:1 Eb5:.5 Db5:2.5|D5:1 F5:1 Ab5:.5 G5:1.5|G5:3 r:1'
    chant = 'A4:3 Bb4:1|A4:4|G4:3 Bb4:1|G4:4|A4:3 D5:1|D5:4|C#5:2 E5:2|A4:4'
    p.figure('vcs', h[:16], '0! . 0 0 0! . 0 0 0! . 0 0 1! . 2 .', .25, 84, 45); p.figure('vcs', h[16:32], '0! 0 1 0 0! 0 2 1', .5, 84, 45); p.figure('vcs', h[32:], '0! 0 0 1 0 0 1 0 0! 0 0 2 1 0 1 2', .25, 84, 45); p.low('cbs', h, '0:0:.4 .5:0:.2 1:0:.4 2:0:.4 2.5:0:.2 3:1:.4 3.5:2:.3', 92, 38); p.low('tuba', h, '0:0:.5 1.5:1:.4 2:0:.5 3.5:0:.4', 90, 38)
    p.tune('trombone', low, 100, -10); p.tune('trombone', low, 100, -10, 8); p.tune('horn', low, 94, 2, 8); p.pad(h[:16], 'vl1t:69-84 vl2t:60-76', 64); p.hits(h[8:24] + h[32:], 'brass:57 trumpet#hit:62', '0 .75 2.5', .25, 90)
    p.tune('trumpet', high, 98, 2, 16); p.tune('vl1f', high, 92, 2, 16); p.pad(h[16:24], VOICES, 82)
    p.tune('aah', chant, 98, 0, 24); p.tune('aah#lo', chant, 92, -12, 24); p.figure('vas', h, '2 1 0 1 2 1 0 1', .25, 62, 57)
    p.tune('horn', high, 98, 2 - 12, 32); p.tune('trumpet', high, 94, 2, 32); p.tune('vl1f', high, 94, 2, 32); p.figure('vl2s', h[32:], '0! 1 2 3 2 1 2 1', .25, 62, 64); p.tune('trombone', low, 102, -10, 40); p.tune('trumpet', low, 96, 2, 40); p.tune('vl1f', low, 96, 14, 40); p.pad(h[40:], VOICES, 86)
    p.beat('timp', 'D2', 'X..X..x.X..X....', vel=84); p.beat('timp#a', 'A2', '............X.xx', vel=84); p.beat('taiko', 'D2', 'X.....x.X.x...x.', vel=86); p.beat('kit#sn', SD, '....X..o....X.xx', 8, 16, vel=74); p.beat('kit#sn', SD, '....X..o....X.xx', 32, 16, vel=74); p.roll('kit#sn', SD, 30, 8, 30, 90, .25)
    crashes(p, 0, 8, 16, 32, 40, vel=88); p.level(**{'kit#sn': -15, 'brass': -12, 'trumpet#hit': -13, 'aah#1': -12, 'aah#2': -13, 'aah#3': -13, 'aah': -4, 'aah#lo': -6, 'timp': -8, 'timp#a': -11, 'taiko': -9, 'tuba': -10}); return p


DUEL = 'Am Am F E7 Am Dm E7 Am'
DUEL_1 = 'A4:1.5 E5:.5 E5:1|D5:.5 C5:1.5 A4:1|F4:1.5 A4:.5 C5:1|B4:3|A4:1.5 C5:.5 E5:1|F5:1 E5:.5 D5:1.5|B4:1 G#4:1 E4:1|A4:3'
DUEL_2 = 'C5:2 A4:1|G4:2 C5:1|F5:2 D5:1|E5:3|D5:1 F5:1 Bb5:1|A5:2 F5:1|D5:1 B4:1 A4:1|G#4:3'


def duel():
    """Commander Vane: quick, exact, and sadder than she lets on."""
    p = Piece(138, 64, 3, lufs=-15)
    b = 'F C/E Dm Am Bb F Bm7b5 E7'
    h = p.harmony(' '.join([DUEL, DUEL, b, DUEL, DUEL, b, DUEL, DUEL]))
    p.figure('vas', h[:24], '0! 1 2 1 0 1 2 1 3 2 1 2', .25, 64, 57); p.figure('vap', h[24:32], '0! . 1 2 . 1', .5, 66, 57); p.figure('vas', h[32:48], '2! 1 0 1 3 1 0 1 2 1 0 1', .25, 64, 57); p.figure('vas', h[48:], '0! 2 1 2 3! 2 1 2 4! 2 1 2', .25, 66, 57)
    p.low('cbs', h[:16], '0:0:.4 1:1:.3 1.5:0:.3 2:2:.4', 84, 33); p.low('cbs', h[16:32], '0:0:.4 1.5:1:.3 2.5:0:.3', 80, 33); p.low('cbs', h[32:], '0:0:.4 .5:0:.3 1:1:.3 1.5:0:.3 2:2:.4 2.5:1:.3', 86, 33); p.figure('vcs', h[8:32], '0! . 0 1 . 0', .5, 76, 45); p.figure('vcs', h[32:56], '0! 0 1 0 2 1', .5, 78, 45); p.figure('vcs', h[56:], '0! 0 0 1 1 1 2! 2 1 1 0 0', .25, 78, 45)
    p.tune('cello', DUEL_1, 92); p.tune('violin', DUEL_1, 90, 12, 8); p.tune('cello', DUEL_1, 82, 0, 8); p.tune('vl1f', DUEL_2, 88, 0, 16); p.tune('horn', DUEL_2, 82, -12, 16); p.pad(h[16:24], 'vl2f:60-74 vcf:45-60', 62)
    # Blade and answer.
    p.tune('cello', 'A3:1.5 E4:.5 E4:1|D4:.5 C4:1.5 A3:1|r:3|r:3|A3:1.5 C4:.5 E4:1|F4:1 E4:.5 D4:1.5|r:3|r:3', 90, 0, 24); p.tune('violin', 'r:3|r:3|F5:1.5 A5:.5 C6:1|B5:3|r:3|r:3|B5:1 G#5:1 E5:1|A5:3', 90, 0, 24)
    p.tune('trumpet', DUEL_1, 90, 0, 32); p.tune('trombone', DUEL_1, 84, -12, 32); p.tune('vl1f', DUEL_2, 94, 0, 40); p.tune('ooh', DUEL_2, 88, 0, 40); p.tune('horn', DUEL_2, 88, -12, 40); p.pad(h[40:48], 'vl2f:60-74 trombone#pad:45-60', 62)
    p.tune('trumpet', DUEL_1, 94, 0, 48); p.tune('violin', DUEL_1, 94, 12, 48); p.tune('cello', DUEL_1, 88, 0, 56); p.tune('horn', DUEL_1, 84, -12, 56); p.figure('vl2s', h[32:], '3! 2 1 2 0 1', .25, 58, 64)
    p.beat('timp', 'A2', 'X.....x.....', 8, 16, vel=74); p.beat('timp', 'A2', 'X.....x...x.', 32, 32, vel=78); p.beat('kit#sn', SD, '....x..ox.o.', 8, 16, vel=66); p.beat('kit#sn', SD, '....X..xX.x.', 32, 24, vel=72); p.beat('kit', CAST, 'x..x..x.x.x.', 24, 8, vel=60)
    crashes(p, 16, 32, 48); p.level(**{'kit#sn': -16, 'kit': -19, 'timp': -9, 'trombone#pad': -14, 'ooh': -8, 'violin': -3, 'cello': -1}); return p


# ---------------------------------------------------------------- The sewing box

TOYBOX = 'D D A7 A7 A7 A7 D D G G D D A7 A7 D D G G D D A7 A7 D D Bm Bm F#m F#m G G A7 A7 D D A7 A7 A7 A7 D D'
TOYBOX_1 = 'F#5:1 A5:1 D6:1|C#6:1 B5:1 A5:1|G5:1 B5:1 E6:1|C#6:3|E5:1 G5:1 C#6:1|B5:1 A5:1 G5:1|F#5:1 E5:1 F#5:1|D5:3|B5:1 D6:1 G6:1|F#6:1 E6:1 D6:1|A5:1 D6:1 F#6:1|D6:3|C#6:1 E6:1 G6:1|E6:1 C#6:1 A5:1|D6:3|D6:3'
TOYBOX_2 = 'B5:1 r:1 D6:1|G6:2 D6:1|A5:1 r:1 D6:1|F#6:3|E6:1 r:1 C#6:1|G5:2 A5:1|F#5:1 A5:1 D6:1|D6:3|D6:1 C#6:1 B5:1|F#5:3|A5:1 B5:1 C#6:1|F#5:3|G5:1 B5:1 D6:1|G6:2 B5:1|A5:1 C#6:1 E6:1|G6:3'
TOYBOX_3 = 'F#5:1 A5:1 D6:1|C#6:1 B5:1 A5:1|G5:1 B5:1 E6:1|C#6:3|E5:1 G5:1 C#6:1|B5:1 A5:1 G5:1|E5:1 F#5:1 C#5:1|D5:3'


def toybox():
    p = Piece(112, 40, 3, lufs=-18.5)
    h = p.harmony(TOYBOX)
    p.low('harp', h, '0:0:.8', 66, 45); p.figure('harp#up', h, '. 1 2', 1, 48, 57); p.tune('musicbox', TOYBOX_1, 78); p.tune('celesta', TOYBOX_2, 74, 0, 16); p.tune('musicbox', TOYBOX_3, 76, 0, 32); p.tune('celesta', TOYBOX_3, 60, 0, 32)
    p.pad(h[16:32], 'va:54-69 vc:45-60', 40); p.tune('clarinet', 'D4:2 B3:1|D4:3|F#4:2 D4:1|A4:3|G4:2 E4:1|E4:3|D4:2 F#4:1|A4:3|F#4:2 D4:1|B3:3|C#4:2 A3:1|C#4:3|D4:2 B3:1|G4:3|E4:3|C#4:3', 52, 0, 16)
    p.level(**{'harp#up': -13, 'celesta': -6, 'clarinet': -11, 'va': -17, 'vc': -17}); return p


def toybox_fight():
    """The same tune, wound far too tight."""
    p = Piece(112, 40, 3, lufs=-15.8)
    h = p.harmony(TOYBOX)
    p.low('tuba', h, '0:0:.5', 94, 38); p.low('cbs', h, '0:0:.4 1.5:0:.3 2.5:1:.3', 88, 33); p.hits(h, 'brass:57 horn#oom:54 vaf:62', '1 2', .3, 80); p.figure('vcs', h[:16], '0! 0 1 0 2 1 0! 0 1 0 2 1', .25, 78, 45); p.figure('vcs', h[16:32], '0! . 0 . 1 .', .25, 78, 45); p.figure('vcs', h[32:], '0! 1 2 3 2 1 0! 1 2 3 2 1', .25, 78, 45); p.figure('vl2s', h[8:], '0 1 2 3 2 1', .25, 62, 66)
    p.tune('xylo', TOYBOX_1, 88); p.tune('musicbox', TOYBOX_1, 90); p.tune('trumpet', TOYBOX_1, 88, -12);
    p.tune('vl1f', TOYBOX_2, 92, 0, 16); p.tune('horn', TOYBOX_2, 90, -24, 16); p.tune('trombone', 'G2:1 r:1 B2:1|D3:3|F#3:1 r:1 D3:1|A2:3|E3:1 r:1 C#3:1|A2:3|D3:1 r:1 F#3:1|D3:3|B2:1 C#3:1 D3:1|F#3:3|C#3:1 B2:1 A2:1|F#2:3|G2:1 B2:1 D3:1|G3:3|A2:1 C#3:1 E3:1|A3:3', 92, 0, 16)
    p.tune('trumpet', TOYBOX_3, 96, -12, 32); p.tune('xylo', TOYBOX_3, 92, 0, 32); p.tune('musicbox', TOYBOX_3, 92, 0, 32); p.tune('trombone', TOYBOX_3, 92, -24, 32); p.tune('vl1f', TOYBOX_3, 92, 0, 32)
    p.beat('taiko', 'D2', 'X.....x...x.', vel=84); p.beat('timp', 'D2', 'X.......x.x.', 16, vel=78); p.beat('kit#sn', SD, '....x.oox.oo', vel=68); p.beat('temple', 'D4', 'x.x.x.x.x.x.', vel=64); crashes(p, 0, 16, 32)
    p.level(**{'xylo': -12, 'musicbox': -8, 'horn#oom': -13, 'brass': -13, 'vaf': -14, 'kit#sn': -16, 'temple': -20, 'timp': -10, 'taiko': -9}); return p


# ---------------------------------------------------------------- Home, and the scenes that need a piece to themselves

HOME = 'F Dm7 Bb C7 F Dm7 Gm7 C7 Bb F/A Gm7 F Bb C/Bb Am7 C7sus F Dm7 Bb C7 F Dm7 Gm7 C7 Bb C Am Dm Gm F/A Bb C7'


def home():
    """Aboard ship. People talk over it, so it rests as often as it speaks."""
    p = Piece(72, 32, lufs=-19)
    h = p.harmony(HOME)
    p.pad(h[:8], 'vl2:60-74 va:53-67', 48); p.pad(h[8:24], INNER, 52); p.pad(h[24:], 'vl1#p:67-81 vl2:60-74 va:53-67', 44); p.low('vc', h[:8], '0:0:4', 48, 46); p.low('cb', h[8:24], '0:0:4', 48, 36); p.low('cbp', h, '0:0:1', 50, 38)
    p.figure('harp', h[:8] + h[16:], '0 1 2 3 4 . . .', .5, 50, 53); p.figure('harp', h[8:16], '0 . 2 . 3 . . .', .5, 46, 53)
    p.tune('oboe', MAJOR, 66, 3); p.tune('cello', 'D4:1 F4:1 Bb4:2|A4:3 F4:1|G4:1 Bb4:1 D5:2|C5:4|D5:1.5 C5:.5 Bb4:2|G4:1 C5:1 E5:2|C5:2 A4:2|G4:3 r:1', 68, -12, 8)
    p.tune('horn', MAJOR, 66, 3, 16); p.tune('clarinet', 'r:4|r:4|D4:2 F4:2|E4:3 r:1|r:4|r:4|D4:2 Bb4:2|G4:3 r:1', 54, 0, 16)
    p.tune('clarinet', 'r:1 D5:1 F5:1 D5:1|E5:2 C5:2|C5:3 A4:1|A4:2 F4:2|r:1 G4:1 Bb4:1 D5:1|C5:4|r:4|r:4', 60, 0, 24)
    p.level(**{'harp': -8, 'vc': -14, 'cbp': -13, 'vl1#p': -15, 'horn': -4, 'cello': -4, 'clarinet': -8}); return p


def theme():
    p = Piece(118, 34, loop=False, lufs=-15)
    h = p.harmony(' '.join(['Dm A7'] + [CH_A, CH_B] * 2))
    p.roll('timp', 'D2', 0, 6, 50, 96); p.pad(h[:2], SHIVER, 66); p.roll('kit#sn', SD, 1, 4, 30, 100, .25)
    full = h[2:]
    p.pad(full, INNER, 66); p.low('tuba', full, '0:0:.8 1:1:.8 2:0:.8 3:1:.8', 82, 38); p.figure('vcs', full, '0! . 0 0 0! . 0 0 0! . 0 0 1! . 2 .', .25, 74, 45); p.low('cbs', full, '0:0:.4 1:0:.4 2:0:.4 3:1:.4', 86, 38); p.figure('vl2s', h[18:], '0 1 2 3 2 1 2 1', .25, 60, 64)
    for s, lead in ((2, 'horn'), (18, 'trumpet')):
        p.tune(lead, THEME_A, 98, 0, s); p.tune('trombone', THEME_A, 86, -12, s); p.tune('trumpet', THEME_B, 98, 0, s + 8); p.tune('ooh', THEME_B, 90, 0, s + 8); p.beat('kit#sn', SD, MARCH, s, 16, vel=74); p.beat('timp', 'D2', 'X.......X.....x.', s, 16, vel=74); p.beat('kit', BD, 'X.......X.......', s, 16, vel=76)
    p.tune('vl1f', THEME_B, 90, 12, 10); p.tune('aah', THEME_A, 86, 0, 18); p.tune('vl1f', THEME_A, 92, 12, 18); p.tune('horn', THEME_B, 90, -12, 26); p.tune('vl1f', THEME_B, 94, 12, 26); crashes(p, 2, 10, 18, 26, vel=88)
    p.level(**{'kit#sn': -15, 'kit': -13, 'timp': -9, 'tuba': -11, 'aah': -9}); return p


def sunrise():
    """The Nightforge falls: Vane's tune gives out, the roof comes in, and then there is light on the ice."""
    p = Piece(84, 26, loop=False, lufs=-17)
    h = p.harmony(f'Am Am F E Dm Asus {CH_MAJOR} {CH_MAJOR} G A7 D D')
    p.pad(h[:4], 'va:52-67 vc:43-57', 44); p.tune('cello', 'A3:3 E4:1|D4:.5 C4:1.5 A3:2|F3:2 A3:1 C4:1|B3:4', 72)
    p.pad(h[4:6], SHIVER, 64); p.roll('timp', 'D2', 3.75, 5, 30, 88); p.roll('kit', TAM, 4, 4, 30, 80, .25); p.low('cb', h[4:], '0:0:4', 60, 38); p.note('vl1', 81, 20, 7.8, 50)
    p.pad(h[6:14], INNER, 52); p.figure('harp', h[6:], '0 1 2 3 4 3 2 1', .5, 54, 50); p.tune('ooh', MAJOR, 72, 0, 6); p.tune('oboe', 'r:4|r:4|r:2 D5:2|E5:3 r:1|r:4|D5:2 B4:2|r:4|E5:3 r:1', 58, 0, 6)
    p.pad(h[14:], 'vl2:57-74 va:52-67 vc:43-58 trombone#pad:43-55', 68); p.tune('horn', MAJOR, 88, 0, 14); p.tune('vl1', MAJOR, 88, 12, 14); p.tune('trumpet', MAJOR, 80, 0, 14); p.tune('aah', MAJOR, 80, 0, 14); p.beat('timp', 'D2', 'X.......', 14, 8, step=.5, vel=70)
    last = 'G4:1 B4:1 D5:2|E5:1 D5:.5 C#5:1.5 E5:1|D5:4|D5:4'
    p.tune('trumpet', last, 88, 0, 22); p.tune('horn', last, 88, 0, 22); p.tune('vl1', last, 90, 12, 22); p.roll('timp', 'D2', 24, 7, 80, 40); crashes(p, 14, 24, vel=80)
    p.level(**{'trombone#pad': -14, 'kit': -17, 'oboe': -9, 'trumpet': -5, 'timp': -10, 'aah': -10}); p.swell('all', '0:-1 4:0 6:-3 13:-1.5 14:0 26:0'); return p


def finale():
    p = Piece(84, 40, loop=False, lufs=-17.5)
    h = p.harmony(' '.join([CH_MAJOR] * 4) + ' D Bm7 G A7 D Bm7 Em7 D')
    p.pad(h[:16], INNER, 50); p.pad(h[16:32], INNER, 60); p.pad(h[32:], INNER, 50); p.figure('harp', h, '0 1 2 3 4 3 2 1', .5, 52, 50); p.low('cb', h[8:], '0:0:4', 54, 38)
    p.tune('oboe', 'r:4|F#5:2 D5:2|B4:2 D5:2|E5:4|F#5:1.5 A5:.5 D5:2|B4:2 D5:2|G5:1.5 F#5:.5 E5:2|E5:4', 68); p.tune('ooh', MAJOR, 76, 0, 8); p.tune('horn', MAJOR, 82, 0, 16); p.tune('cello', MAJOR, 76, -12, 16)
    p.tune('trumpet', MAJOR, 92, 0, 24); p.tune('aah', MAJOR, 86, 0, 24); p.tune('vl1', MAJOR, 88, 12, 24); p.low('tuba', h[24:32], '0:0:1.9 2:1:1.9', 80, 38); p.beat('kit#sn', SD, MARCH, 24, 8, vel=62); p.beat('timp', 'D2', 'X.......', 24, 8, step=.5, vel=78); crashes(p, 24, vel=80)
    p.tune('ooh', MAJOR.rsplit('|', 1)[0] + '|D5:4', 72, 0, 32); p.level(**{'kit#sn': -20, 'tuba': -11, 'timp': -10, 'aah': -9}); return p


PIECES = [theme, saturn, saturn_fight, menace, menace_siege, menace_rematch, lament, lament_run, mars, mars_fight, harbor, harbor_fight, moon, moon_fight, jupiter, jupiter_fight, forge, forge_fight,
          duel, sunrise, reef, reef_fight, glass, glass_fight, choir, choir_fight, choir_heart, gate, gate_fight, gate_duel, penelope, penelope_fight, wonder, wonder_fight, toybox, toybox_fight, boss, home, finale]


# ---------------------------------------------------------------- proof-reading

def clashes(p):
    """Two players a semitone apart for longer than a passing note, when the chord under them does not ask for it."""
    under = lambda t: next((parse(c)[1] for a, d, c in p.chords if a <= t < a + d), [])
    ns = sorted((at, at + d, k, who) for who, k, at, d, _ in p.notes if who.split('#')[0] not in HITS | {'bells'})
    out = []
    for i, (a, b, k, w) in enumerate(ns):
        for a2, b2, k2, w2 in ns[i + 1:]:
            if a2 >= b:
                break
            over = min(b, b2) - max(a, a2)
            if (k - k2) % 12 in (1, 11) and over * p.spb >= .6:
                t = max(a, a2) + .01
                if not {k % 12, k2 % 12} <= set(under(t)):
                    out.append((round(t / p.beats / p.slow, 2), w, k, w2, k2, round(over, 2)))
    return out


def sameness(p):
    """How much of the most repeated eight bars (as heard) is note for note what another eight bars were."""
    n = 8 * p.beats
    part = {}
    for who, k, at, d, _ in p.notes:
        part.setdefault(int((at + .01) // n), set()).add((who, k, round(at % n, 2)))
    v = [s for i, s in part.items() if (i + 1) * n <= p.bars * p.beats]
    return max(len(a & b) / max(len(a), len(b)) for i, a in enumerate(v) for b in v[i + 1:])


def proof():
    built = {}
    for f in PIECES:
        try:
            built[f.__name__] = f()
        except AssertionError as e:
            print(f'{f.__name__}: {e}')
    bad = 0
    for name, p in built.items():
        first = built[name.split('_')[0]]
        assert (p.bpm, p.bars, p.beats) == (first.bpm, first.bars, first.beats), f'{name} does not keep step with its family'
        c = clashes(p)
        bad += len(c)
        print(f'{name:15} {p.bpm:3} bpm {p.bars:2} bars {p.seconds():6.1f}s {len(p.notes):5} notes, {sameness(p):4.0%} at most of any 8 bars heard before, {len(c)} clashes', *c[:6], sep='\n    ' if c else ' ')
    return bad


def fingerprint(p):
    engine = (HERE / 'orchestra.py').read_bytes()
    return hashlib.sha1(engine + repr((p.bpm, p.bars, p.beats, p.loop, p.lufs, p.notes, p.levels, p.pans, p.curves)).encode()).hexdigest()[:12]


synth = None


def work(job):
    global synth
    import tinysoundfont
    name, font = job
    if synth is None:
        s = tinysoundfont.Synth(gain=-12, samplerate=SR)
        synth = s, s.sfload(font)
    a = globals()[name]().render(*synth)
    pcm = (np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', '64k', str(OUT / f'{name}.ogg')], input=pcm, check=True)
    return name, f'{name}: {len(a) / SR:.2f}s peak {np.abs(a).max():.2f}'


if __name__ == '__main__':
    if sys.argv[1:] == ['check']:
        sys.exit(proof() > 0)
    OUT.mkdir(parents=True, exist_ok=True)
    lock = json.loads(LOCK.read_text()) if LOCK.exists() else {}
    # Retain the original written parts for study and the harmony check.
    # The release uses the orchestral sessions in inside.py and wardroom.py.
    live = {'forge', 'forge_fight', 'duel', 'home', 'reef', 'reef_fight'}
    if live.intersection(sys.argv[2:]):
        sys.exit('Use tools/audio/inside.py or wardroom.py for these recordings')
    prints = {f.__name__: fingerprint(f()) for f in PIECES if f.__name__ not in live}
    want = sys.argv[2:] or [n for n, h in prints.items() if lock.get(n) != h or not (OUT / f'{n}.ogg').exists()]
    with ProcessPoolExecutor(min(6, len(want) or 1)) as pool:
        for name, said in pool.map(work, [(n, sys.argv[1]) for n in want]):
            print(said, flush=True)
            lock[name] = prints[name]
    LOCK.write_text(json.dumps({n: lock[n] for n in prints if n in lock}, indent=1) + '\n', newline='\n')
