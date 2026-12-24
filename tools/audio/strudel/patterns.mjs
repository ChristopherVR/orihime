/**
 * Club and battle music for Orihime, as Strudel patterns. One cycle is one 4/4 bar.
 * `orbit` picks a mixer bus in render.py: 1 drums, 2 bass, 3 chords and arps, 4 leads.
 * Buses 2 and 3 duck under the kick.
 */
import { arrange, note, s, saw, setStringParser, sine, stack } from '@strudel/core';
import { mini } from '@strudel/mini';

setStringParser(mini);
const on = (bus, ...pats) => stack(...pats).orbit(bus);
const drums = (...p) => on(1, ...p);
const bass = (...p) => on(2, ...p);
const keys = (...p) => on(3, ...p);
const lead = (...p) => on(4, ...p);

// The Orihime theme: rising fifth, turn, fall (THEME_A in ../score.py), eight bars over Dm Gm F Dm Gm Bb A7 A7.
const THEME =
  '<[d4@3 a4 a4@4] [bb4@3 a4 g4@4 a4@8] [f4@3 c5 c5@2 bb4@2] [a4@3 ~] [g4@3 d5 d5@3 c5] [bb4 a4 g4 f4] [e4@3 f4 g4@2 e4@2] [a4@3 ~]>';
const theme = () => note(THEME);
const THEME_ROOTS = '<d2 g1 f1 d2 g1 bb1 a1 a1>';
const THEME_CHORDS = '<[d4,f4,a4] [d4,g4,bb4] [c4,f4,a4] [d4,f4,a4] [d4,g4,bb4] [d4,f4,bb4] [c#4,e4,a4] [c#4,g4,a4]>';

const riser = (bars) => s('riser').slow(bars).gain(0.5);
const crash = () => s('crash').gain(0.55);
const fill = () => s('~ ~ ~ [sd sd [sd sd] sd]').gain(0.6);

// ---------------------------------------------------------------- club1: the crew club, deep and warm

function club1() {
  const kick = s('bd*4').gain(0.95);
  const hats = stack(s('[~ hh]*4').gain(0.42), s('shaker*16').gain('[.12 .06 .2 .06]*4'), s('~ ~ ~ [~ ~ ~ oh]').gain(0.3));
  const clap = s('~ cp ~ cp').gain(0.55);
  const rim = s('[~ ~ ~ rim] [~ ~ rim ~] ~ [~ rim ~ ~]').gain(0.3);
  const chords = note('<[f3,a3,c4,e4] [f3,a3,c4,e4] [f3,a3,bb3,d4] [e3,g3,bb3,d4]>').struct('[~ x ~ ~] [x ~ ~ x] [~ ~ x ~] [~ x ~ ~]')
    .s('fm').decay(0.35).sustain(0.25).release(0.25).gain(0.4).room(0.4).delay(0.25);
  const pad = note('<[d3,a3,e4,f4] [d3,a3,e4,f4] [g3,bb3,d4,a4] [c3,g3,bb3,e4]>').s('pad').attack(0.4).release(0.6).lpf(sine.range(700, 1900).slow(16)).gain(0.3).room(0.5);
  const low = note('<[d2 ~ ~ d2] [d2 ~ ~ c2] [g1 ~ ~ g1] [c2 ~ ~ a1]> <[~ d2 ~ ~] [~ ~ f2 ~] [~ g1 ~ bb1] [~ ~ c2 ~]> <[a1 ~ ~ ~] [d2 ~ ~ ~] [d2 ~ ~ ~] [c2 ~ ~ ~]> <[~ c2 ~ d2] [~ a1 c2 ~] [~ f2 ~ g2] [~ bb1 ~ c2]>')
    .s('sub').lpf(520).decay(0.22).sustain(0.5).gain(0.75);
  const vibes = theme().slow(2).s('gm_vibes').gain(0.62).room(0.5).delay(0.35);
  const answer = note('<~ [~ ~ a5 ~] ~ [~ g5 e5 d5]>').s('fm').decay(0.5).sustain(0).gain(0.22).room(0.6).delay(0.5);
  return arrange(
    [8, stack(drums(kick, hats), keys(pad))],
    [8, stack(drums(kick, hats, clap, rim), bass(low), keys(pad, chords.lpf(saw.range(500, 3000).slow(8))))],
    [16, stack(drums(kick, hats, clap, rim, crash().slow(16)), bass(low), keys(pad, chords.lpf(3000)), lead(answer, vibes))],
    [8, stack(drums(s('shaker*16').gain('[.1 .05 .16 .05]*4'), riser(8)), keys(pad, chords.lpf(1400)), lead(theme().s('gm_flute').gain(0.5).room(0.7).delay(0.4)))],
    [16, stack(drums(kick, hats, clap, rim, s('ride*4').gain(0.2), crash().slow(16)), bass(low), keys(pad, chords.lpf(3600)), lead(answer))],
    [4, stack(drums(kick, hats), keys(pad))],
  );
}

// ---------------------------------------------------------------- club2: harder, one acid line that will not let go

function club2() {
  const kick = s('bdh*4').gain(1);
  const hats = stack(s('hh*16').gain('[.2 .1 .34 .1]*4'), s('[~ oh]*4').gain(0.3));
  const clap = stack(s('~ cp ~ cp').gain(0.6), s('~ sd ~ sd').gain(0.3));
  const acid = (lo, hi, bars) => note('<[d2 d2 d3 d2 f2 d2 c3 d2 d2 a2 d2 d3 d2 eb2 d2 c2] [d2 d2 d3 d2 f2 d2 a2 d2 bb1 bb2 bb1 d3 c2 c3 c2 e2]>')
    .s('acid').lpf(saw.range(lo, hi).slow(bars)).lpq(9).lpenv(2.2).decay(0.11).sustain(0.1).gain(0.5);
  const rumble = note('<d1 d1 bb0 c1>').struct('[~ x x x]*4').s('sub').lpf(160).decay(0.1).sustain(0.6).gain(0.55);
  const stab = note('<[d4,f4,a4] [d4,f4,a4] [d4,f4,bb4] [c4,e4,g4]>').struct('x ~ ~ x ~ ~ x ~').s('supersaw').decay(0.16).sustain(0.2).release(0.12).lpf(4200).gain(0.36).room(0.3).delay(0.25);
  const hook = note('<[d5 ~ a5 ~ ~ g5 f5 ~] [e5 ~ f5 ~ d5 ~ ~ ~] [d5 ~ a5 ~ ~ bb5 a5 ~] [g5 ~ e5 ~ c5 ~ ~ ~]>').s('supersaw').decay(0.18).sustain(0.35).release(0.15).lpf(5200).gain(0.34).room(0.35).delay(0.35);
  const pad = note('<[d3,a3,f4] [d3,a3,f4] [bb2,f3,d4] [c3,g3,e4]>').s('pad').attack(0.3).release(0.4).lpf(1500).gain(0.34).room(0.5);
  return arrange(
    [8, stack(drums(kick, hats), bass(acid(250, 700, 8)))],
    [8, stack(drums(kick, hats, clap, riser(8)), bass(acid(500, 1900, 8), rumble))],
    [16, stack(drums(kick, hats, clap, crash().slow(8)), bass(acid(900, 2600, 16), rumble), keys(stab), lead(hook))],
    [6, stack(keys(pad, stab.lpf(900).gain(0.2)), lead(hook.gain(0.2)))],
    [2, stack(drums(s('<[sd*8] [sd*16]>').gain(saw.range(0.2, 0.65).slow(2)), riser(2)), keys(pad))],
    [16, stack(drums(kick, hats, clap, s('ride*8').gain(0.16), crash().slow(8)), bass(acid(1200, 3200, 16), rumble), keys(stab), lead(hook, hook.add(note(12)).gain(0.12)))],
    [8, stack(drums(kick, hats), bass(acid(1400, 260, 8)))],
  );
}

// ---------------------------------------------------------------- club3: two in the morning, half the lights off

function club3() {
  const beat = stack(s('bd ~ [~ bd] ~').gain(0.8), s('~ rim ~ sd').gain(0.42), s('hh*8').gain('[.24 .12]*4').swingBy(1 / 3, 4), s('<~ ~ ~ [~ ~ ~ oh]>').gain(0.24));
  const ep = note('<[f3,a3,c4,e4] [d3,g3,bb3,f4] [d3,f3,a3,c4] [c#3,g3,bb3,e4]>').struct('x@3 [~ x] ~@4').s('fm').decay(1.1).sustain(0.3).release(0.7).gain(0.4).room(0.5).delay(0.2);
  const low = note('<[d2@3 a1] [g1@3 d2] [bb1@3 f1] [a1@3 e2]>').s('sub').lpf(380).attack(0.02).decay(0.5).sustain(0.6).gain(0.7);
  const air = note('<[a3,e4] [bb3,f4] [a3,d4] [g3,e4]>').s('pad').attack(0.9).release(1).lpf(sine.range(500, 1300).slow(8)).gain(0.3).room(0.7);
  const vib = note('<[~ e5 ~ c5] [~ ~ d5 ~] [~ a4 c5 ~] [~ ~ e5 g5]>').s('gm_vibes').gain(0.4).room(0.6).delay(0.45);
  const horn = note('<[d5@3 a4] [bb4@2 g4 ~] [f4@3 a4] [e4@4]>').s('gm_mutetrumpet').gain(0.42).room(0.6).delay(0.25);
  return arrange(
    [4, stack(keys(air, ep))],
    [8, stack(drums(beat), bass(low), keys(air, ep))],
    [8, stack(drums(beat, s('shaker*16').gain(0.07)), bass(low), keys(air, ep), lead(vib))],
    [4, stack(keys(air, ep.lpf(900)), lead(vib))],
    [8, stack(drums(beat, s('shaker*16').gain(0.07)), bass(low), keys(air, ep), lead(horn))],
    [4, stack(drums(beat), bass(low), keys(air, ep))],
  );
}

// ---------------------------------------------------------------- skirmish: wave fights on foot

function skirmish() {
  const beat = stack(s('[bdh ~ ~ bdh] ~ [~ ~ bdh ~] ~').gain(0.95), s('~ sd ~ [sd ~ ~ sd]').gain(0.72), s('hh*8').gain('[.4 .22]*4'), s('~ ~ ~ [~ ~ oh ~]').gain(0.3));
  const gallop = (roots) => note(roots).struct('[x ~ x x]*4').s('acid').lpf(1100).lpq(3).lpenv(1.2).decay(0.1).sustain(0.35).gain(0.55);
  const chug = (roots) => note(roots).add(note('[0,7]')).add(note(12)).struct('[x ~ x x] [x ~ x x] [x ~ x x] [x ~ ~ x]').s('gm_distguitar').clip(0.55).gain(0.3);
  const vamp = '<d2 d2 bb1 c2 d2 d2 f1 a1>';
  const vampCh = '<[d4,f4,a4] [d4,f4,a4] [d4,f4,bb4] [c4,e4,g4] [d4,f4,a4] [d4,f4,a4] [c4,f4,a4] [c#4,e4,a4]>';
  const stab = (ch) => note(ch).struct('[x ~ ~ x] ~ [~ ~ x ~] ~').s('gm_brass').clip(0.7).gain(0.55).room(0.25);
  const arp = (ch) => note(ch).arp('[0 1 2 1]*4').add(note(12)).s('square').decay(0.08).sustain(0.15).lpf(3200).gain(0.17).delay(0.25);
  return arrange(
    [4, stack(drums(s('bdh ~ ~ ~').gain(0.9), s('hh*16').gain(saw.range(0.05, 0.4).slow(4)), riser(4)), bass(gallop('d2').lpf(saw.range(250, 1100).slow(4))))],
    [8, stack(drums(beat, crash().slow(8)), bass(gallop(vamp)), keys(chug(vamp), stab(vampCh)))],
    [16, stack(drums(beat, crash().slow(8), fill().mask('<0!7 1>')), bass(gallop(THEME_ROOTS)), keys(chug(THEME_ROOTS), arp(THEME_CHORDS)), lead(theme().add(note(12)).s('supersaw').lpf(4800).sustain(0.8).release(0.1).gain(0.3).room(0.3).delay(0.2), theme().s('gm_brass').gain(0.7)))],
    [6, stack(drums(s('[bdh ~ ~ bdh] ~ ~ ~').gain(0.8), s('[tom ~ tom tom]*2').gain(0.35)), bass(note('<bb1 bb1 c2 c2 a1 a1>').s('sub').lpf(300).sustain(1).gain(0.6)), keys(note('<[d3,f3,bb3] [d3,f3,bb3] [c3,e3,g3] [c3,e3,g3] [c#3,e3,a3] [e3,g3,c#4]>').s('gm_strings').gain(0.75).room(0.4)))],
    [2, stack(drums(s('<[sd*8] [sd*16]>').gain(saw.range(0.25, 0.7).slow(2)), riser(2)), bass(gallop('a1')))],
    [8, stack(drums(beat, s('ride*8').gain(0.16), crash().slow(4), fill().mask('<0!7 1>')), bass(gallop(vamp)), keys(chug(vamp), stab(vampCh), arp(vampCh)))],
    [4, stack(drums(beat), bass(gallop('<d2 d2 c2 a1>')))],
  );
}

// ---------------------------------------------------------------- swarm: dogfights

function swarm() {
  const breaks = stack(s('[bdh ~ ~ ~] [~ ~ ~ ~] [~ ~ bdh ~] [~ ~ ~ ~]').gain(0.95), s('~ sd ~ sd').gain(0.7), s('[~ ~ ~ sd] [~ ~ ~ ~] [~ sd ~ ~] [~ ~ ~ ~]').gain(0.22), s('hh*16').gain('[.34 .14 .24 .14]*4'));
  const reese = (roots) => note(roots).s('reese').lpf(sine.range(260, 1100).slow(2)).attack(0.01).sustain(1).release(0.05).gain(0.6);
  const roots = '<d2 d2 bb1 bb1 g1 g1 a1 a1>';
  const ch = '<[d4,f4,a4] [d4,f4,c5] [d4,f4,bb4] [d4,f4,a4] [d4,g4,bb4] [d4,g4,a4] [c#4,e4,a4] [c#4,g4,a4]>';
  const arp = (c, lo, hi, n) => note(c).arp('[0 1 2 1 0 2 1 2]*2').add(note(12)).s('sawtooth').decay(0.09).sustain(0.1).lpf(saw.range(lo, hi).slow(n)).lpq(3).gain(0.24).delay(0.3);
  const pings = note('<[~ d6 ~ ~ ~ ~ a5 ~] [~ ~ ~ ~ f6 ~ ~ ~]>').s('sine').decay(0.12).sustain(0).gain(0.24).room(0.5).delay(0.5);
  const trem = (c) => note(c).struct('x*8').s('gm_strings').gain(0.5).room(0.3);
  const call = theme().slow(2).add(note(12));
  return arrange(
    [8, stack(drums(s('hh*16').gain('[.24 .08 .16 .08]*4'), riser(8)), keys(arp(ch, 500, 2600, 8)), lead(pings))],
    [16, stack(drums(breaks, crash().slow(8)), bass(reese(roots)), keys(arp(ch, 2200, 3600, 8), trem(ch).gain(0.35)), lead(pings))],
    [16, stack(drums(breaks, s('ride*8').gain(0.12), crash().slow(8), fill().mask('<0!7 1>')), bass(reese(THEME_ROOTS)), keys(arp(THEME_CHORDS, 2600, 4200, 8)), lead(theme().s('gm_trumpet').gain(0.72).room(0.3), theme().s('supersaw').lpf(3800).gain(0.24).delay(0.25)))],
    [8, stack(drums(s('bdh ~ ~ ~').gain(0.8), s('hh*8').gain(0.12)), bass(note('<d1 d1 bb0 bb0>').s('sub').lpf(200).sustain(1).gain(0.6)), keys(trem('<[d4,f4,a4] [d4,g4,bb4] [d4,f4,bb4] [c#4,e4,a4]>')), lead(call.s('gm_choir').gain(0.8).room(0.6)))],
    [16, stack(drums(breaks, s('ride*8').gain(0.14), crash().slow(4), fill().mask('<0!7 1>')), bass(reese(roots)), keys(arp(ch, 3000, 5200, 16), trem(ch).gain(0.4)), lead(pings, note('<[d5 ~ a5 ~] [f5 ~ e5 d5] [d5 ~ bb5 ~] [a5 ~ f5 ~] [g5 ~ d5 ~] [bb5 ~ a5 g5] [a5 ~ e5 ~] [c#6 ~ a5 ~]>').s('supersaw').decay(0.2).sustain(0.4).lpf(4200).gain(0.26).delay(0.35)))],
  );
}

// ---------------------------------------------------------------- pursuit: a boss who has stopped being polite

function pursuit() {
  const beat = stack(s('bdh bdh [bdh bdh] bdh').gain(0.9), s('~ sd ~ sd').gain(0.75), s('hh*16').gain('[.36 .14 .26 .14]*4'), s('~ ~ ~ [~ tom tom tom]').gain(0.4));
  const roots = '<d2 d2 eb2 d2 f2 e2 bb1 a1>';
  const ch = '<[d4,f4,a4] [d4,f4,a4] [eb4,g4,bb4] [d4,f4,a4] [f4,ab4,c5] [e4,g4,bb4] [d4,f4,bb4] [c#4,e4,g4]>';
  const run = (r) => note(r).add(note('[0 0 12 0 0 1 0 12 0 0 7 0 6 0 3 1]')).s('acid').lpf(sine.range(700, 2400).slow(4)).lpq(6).lpenv(1.6).decay(0.09).sustain(0.2).gain(0.5);
  const power = (r) => note(r).add(note('[12,19]')).struct('[x x ~ x] [x ~ x x] [~ x x ~] [x x x x]').s('gm_distguitar').clip(0.5).gain(0.3);
  const hits = (c) => note(c).struct('[x ~ ~ x] [~ ~ x ~] [~ x ~ ~] [x ~ ~ ~]').s('gm_brass').clip(0.6).gain(0.65).room(0.25);
  const chant = (c) => note(c).s('gm_choir').gain(0.8).room(0.5);
  return arrange(
    [4, stack(drums(s('[tom tom ~ tom]*2').gain(0.5), riser(4)), bass(run('d2')), keys(chant('<[d3,a3,d4] [d3,a3,d4] [eb3,bb3,eb4] [c#3,g3,e4]>')))],
    [16, stack(drums(beat, crash().slow(4), fill().mask('<0!7 1>')), bass(run(roots)), keys(power(roots), hits(ch), chant(ch).gain(0.5)))],
    [8, stack(drums(s('bdh*4').gain(0.8), s('hh*16').gain(0.16), riser(8)), bass(run('<d2 d2 g1 g1 bb1 bb1 a1 a1>').lpf(saw.range(300, 2600).slow(8))), lead(note('<[d5@3 eb5] [d5@2 a4@2] [g5@3 f5] [eb5@2 d5@2] [f5@3 ab5] [g5@2 f5@2] [e5@3 g5] [c#5@4]>').s('supersaw').lpf(3600).gain(0.3).room(0.4).delay(0.3)))],
    [16, stack(drums(beat, s('ride*8').gain(0.14), crash().slow(4), fill().mask('<0!7 1>')), bass(run(THEME_ROOTS)), keys(power(THEME_ROOTS), chant(THEME_CHORDS).gain(0.55)), lead(theme().s('gm_brass').gain(0.85), theme().add(note(12)).s('supersaw').lpf(5200).gain(0.26).delay(0.2), theme().add(note(-12)).s('gm_trombone').gain(0.7)))],
    [4, stack(drums(s('bdh ~ ~ ~').gain(0.9), s('<~ ~ ~ [sd*16]>').gain(saw.range(0.2, 0.7))), bass(note('<d1 eb1 d1 a0>').s('reese').lpf(500).sustain(1).gain(0.6)), keys(chant('<[d3,f3,a3] [eb3,g3,bb3] [d3,f3,a3] [c#3,g3,a3]>')))],
  );
}

export const TRACKS = {
  club1: { bpm: 123, bars: 60, pattern: club1() },
  club2: { bpm: 131, bars: 64, pattern: club2() },
  club3: { bpm: 88, bars: 36, pattern: club3() },
  skirmish: { bpm: 150, bars: 48, pattern: skirmish() },
  swarm: { bpm: 172, bars: 64, pattern: swarm() },
  pursuit: { bpm: 162, bars: 48, pattern: pursuit() },
};

