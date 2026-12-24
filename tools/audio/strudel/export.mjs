/** Query every track's events and write them to events.json for render.py. */
import { writeFileSync } from 'node:fs';
import { noteToMidi } from '@strudel/core';
import { TRACKS } from './patterns.mjs';

const out = {};
for (const [name, { bpm, bars, pattern }] of Object.entries(TRACKS)) {
  const events = pattern.queryArc(0, bars).filter((h) => h.hasOnset()).map((h) => {
    const v = { ...h.value };
    if (typeof v.note === 'string') v.note = noteToMidi(v.note);
    return { t: h.whole.begin.valueOf(), d: h.duration.valueOf(), ...v };
  });
  events.sort((a, b) => a.t - b.t);
  out[name] = { bpm, bars, events };
  console.log(name, events.length, 'events', [...new Set(events.map((e) => e.s))].join(' '));
}
writeFileSync(new URL('events.json', import.meta.url), JSON.stringify(out));
