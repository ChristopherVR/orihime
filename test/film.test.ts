import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { TICK_RATE } from '../src/sim/types.ts';
import { WAKE_TICKS } from '../src/sim/enemies/bosses.ts';
import { SHIP } from '../src/sim/data.ts';
import { STAGES } from '../src/sim/stages.ts';
import { Effects, gunSound, takes } from '../src/client/arsenal.ts';
import { footfall } from '../src/client/three/travellers.ts';
import { act, playScenes } from '../src/sim/world.ts';
import { party, run } from './helpers.ts';
import { JUMP } from '../src/sim/jump.ts';
import { cutToAction, edit, transmission } from '../src/story/edit.ts';
import { ARRIVAL, ORDERS, WATCH } from '../src/story/reef.ts';
import { SIGNAL } from '../src/story/passage.ts';
import { REELS } from '../src/story/films.ts';
import { programme } from '../src/story/replay.ts';
import { chapterTrack } from '../scripts/chapters.ts';
import { NIGHT, PIER } from '../src/story/nightforge.ts';
import { JUMP_CALLS, LOOM } from '../src/story/loom.ts';
import { RADIO_LEAD, RADIO_TAIL } from '../src/story/radio.ts';
import { SCENES, sceneOf, type SceneId } from '../src/story/scenes.ts';
import { allLines, radioLine } from '../src/story/voice.ts';
import times from '../src/story/voice-times.json' with { type: 'json' };
import cast from '../tools/audio/eleven.lock.json' with { type: 'json' };
import sound from '../tools/audio/sound.lock.json' with { type: 'json' };
import masters from '../tools/audio/voices.lock.json' with { type: 'json' };

const audio = join(import.meta.dirname, '../public/audio');
const lines = allLines();

test('Blue One departs on Maro’s order and clears the pad before Mira’s call', () => {
  const { cues, effects, total } = edit('descent');
  const order = cues.at(-1)!;
  expect(order.who).toBe('maro');
  const cut = cutToAction(order.from, order.len);
  expect(effects.find(e => e.name === 'burn')?.from).toBeCloseTo(cut);
  expect(total - cut).toBeGreaterThan(2);
  expect(seconds('sfx/liftoff')).toBeGreaterThan(3);
  expect(seconds('sfx/liftoff')).toBeLessThan(RADIO_LEAD + times['r-marsStart-0'] + RADIO_TAIL);
});

test('even a pilot already on the ridge hears both recovery calls before departure', () => {
  const site = STAGES.mars.recovery!;
  // Include the radio lead and tail, even if the crew holds the site from the first tick.
  const gap = RADIO_LEAD + RADIO_TAIL;
  const queued = Math.max(0, times['r-marsDig-0'] + gap - site.ticks / TICK_RATE);
  expect(site.approach / TICK_RATE).toBeGreaterThan(queued + times['r-marsDone-0'] + gap);
  expect(Math.abs(site.approach / TICK_RATE - seconds('sfx/shuttle'))).toBeLessThan(.05);
});

/** The final sample position in an Opus stream includes the encoder's lead-in. */
function seconds(path: string): number {
  const b = readFileSync(join(audio, path + '.ogg'));
  const skip = b.readUInt16LE(b.indexOf('OpusHead') + 10);
  return (Number(b.readBigUInt64LE(b.lastIndexOf('OggS') + 6)) - skip) / 48000;
}

test('every line has a single master and plays within one tick of its subtitle timing', () => {
  const ids = lines.map(({ id }) => id).sort();
  expect(Object.keys(times).sort()).toEqual(ids);
  expect(Object.keys(masters).sort()).toEqual(ids);
  expect(readdirSync(join(audio, 'voice')).sort()).toEqual(ids.map((id) => id + '.ogg').sort());
  for (const [id, t] of Object.entries(times)) {
    expect(t, id).toBeGreaterThan(.1);
    expect(Math.abs(t - seconds('voice/' + id)), id).toBeLessThan(1 / 60);
  }
});

test('the protected takes match the script, speaker, direction and delivery', () => {
  for (const [studio, takes] of Object.entries({ eleven: cast, sound })) {
    const recorded = Object.keys(masters).filter((id) => masters[id as keyof typeof masters].startsWith(studio + ':'));
    expect(recorded.sort()).toEqual(Object.keys(takes).sort());
    for (const [id, take] of Object.entries(takes)) {
      const line = lines.find((c) => c.id === id)?.line;
      expect(line, id).toMatchObject({ text: take.text, who: take.actor });
      expect(line?.how?.feel ?? 'calm', id).toBe(take.feel);
      expect(masters[id as keyof typeof masters], id).toBe(studio + ':' + take.take);
      if (studio === 'sound') {
        const print = readFileSync(join(audio, 'voice', id + '.ogg'));
        expect(createHash('sha256').update(print).digest('hex').slice(0, 16), id).toBe(take.take);
      }
    }
  }
});

test('Vane finishes the rematch call before the first windup', () => {
  expect(RADIO_LEAD + seconds('voice/r-forgeVane-0')).toBeLessThan(WAKE_TICKS / TICK_RATE);
});

test('the rail, ferry and junction teach the same pair of metal knocks',()=>{
  for(const [film,first] of [['underRed',SIGNAL.roof],['twoKnocks',SIGNAL.ferry]] as const){
    const hits=edit(film).effects.filter(e=>['rap','reply_rap','catch'].includes(e.name));
    expect(hits.map(e=>e.name)).toEqual(['rap','reply_rap']);
    expect(hits[0]!.from+SIGNAL.lead).toBeCloseTo(first);
    expect(hits[1]!.from+SIGNAL.lead).toBeCloseTo(first+SIGNAL.gap);
  }
  expect(edit('passengerList').effects.find(e=>e.name==='pen_strokes')?.from).toBeCloseTo(9.11);
});

test('The last ferry, two knocks, the collapse and the empty place share the Nightforge clock', () => {
  const { cues, effects, total, starts } = edit('forgeOut');
  const scene = SCENES.forgeOut;
  expect(seconds('music/' + scene.music)).toBeCloseTo(total, 2);
  expect(total).toBe(PIER.end);
  expect(cues).toHaveLength(44);
  const inserts=scene.shots.flatMap(s=>s.inserts??[]);
  expect(inserts.slice(0,3)).toEqual([
    {art:'harborWatch',from:PIER.memoryIn,until:NIGHT.ice},
    {art:'iceFerry',from:NIGHT.ice,until:NIGHT.fleet},
    {art:'eclipse',from:NIGHT.fleet,until:PIER.memoryOut},
  ]);
  expect(inserts).toContainEqual({art:'breakFree',from:PIER.run,until:PIER.seal});
  expect(inserts).toContainEqual({art:'lastLaunch',from:PIER.seal,until:PIER.clear});
  expect(inserts).toContainEqual({art:'forgeFall',from:PIER.launch,until:PIER.fire});
  expect(inserts).toContainEqual({art:'coreOpens',from:PIER.core,until:PIER.light});
  expect(inserts).toContainEqual({art:'whiteSun',from:PIER.flash,until:PIER.quiet});
  const bulbs=inserts.filter(i=>i.art==='schoolHeat');
  expect(bulbs.map(i=>i.from)).toEqual([PIER.school,PIER.warm]);
  const release=cues.find(c=>c.from===PIER.cut)!;
  expect(release.who).toBe('kaito');
  expect(release.from).toBeGreaterThan(PIER.second);
  expect(release.from+release.len).toBeLessThan(PIER.launch);
  expect(effects.find(e=>e.name==='ice_parts')!.from+.13).toBeCloseTo(NIGHT.push);
  expect(effects.find(e => e.name === 'past_tide')?.from).toBeCloseTo(PIER.memoryIn);
  expect(effects.find(e => e.name === 'implosion')!.from + .66).toBeCloseTo(PIER.impact);
  const strikes=effects.filter(e=>e.name==='rap'||e.name==='reply_rap');
  expect(strikes).toHaveLength(2);
  expect(strikes[0]!.from + .05).toBeCloseTo(PIER.first);
  expect(strikes[1]!.from + .05).toBeCloseTo(PIER.second);
  expect(effects.find(e=>e.name==='fallen_steel')!.from+.695).toBeCloseTo(PIER.steel);
  expect(effects.find(e=>e.name==='sea_air')!.from).toBeCloseTo(PIER.letter);
  expect(effects.find(e=>e.name==='turn_page')!.from+.38).toBeCloseTo(PIER.turn);
  const reply=cues.at(-1)!;
  expect(reply.clip).toBe('forgeOut-post-2');
  expect(reply.from+reply.len).toBeLessThan(PIER.place);
  expect(total-PIER.place).toBeGreaterThan(20);
  expect(cues.filter(c=>c.who==='kaito').map(c=>c.text).join(' ')).not.toMatch(/Tessaly|Ren\b/);
  expect(starts.slice(-2)).toEqual([PIER.stitch,PIER.letter]);
  expect(effects.find(e => e.name === 'fold')!.from).toBeGreaterThan(PIER.stitch);
  expect(PIER.letter - PIER.stitch).toBeGreaterThan(11);
  expect(total-PIER.second).toBeGreaterThan(10);
});

test('dialogue finishes before the next cut or reply and all film effects are in the mix', () => {
  for (const id of Object.keys(SCENES) as SceneId[]) {
    if (id === 'jump' || id === 'rollCall' || id === 'redRun' || id === 'blueRun') continue; // Interactive scenes run on the simulation clock.
    const { total, starts, cues, effects } = edit(id);
    expect(starts[0]).toBe(0);
    for (const [i, from] of starts.entries()) expect(starts[i + 1] ?? total, id).toBeGreaterThan(from);
    for (const [i, c] of cues.entries()) {
      expect(c.from, c.text).toBeGreaterThanOrEqual(starts[c.shot]!);
      expect(c.from + c.len, c.text).toBeLessThanOrEqual(Math.min(starts[c.shot + 1] ?? total, cues[i + 1]?.from ?? total));
    }
    for (const e of effects) {
      expect(e.from).toBeGreaterThanOrEqual(0);
      expect(e.from, id).toBeLessThan(total);
      expect(existsSync(join(audio, 'sfx', e.name + '.ogg')), e.name).toBe(true);
    }
  }
});

test('the growing hall gives the food deadline a pause before the answer from Lys', () => {
  const shots = SCENES.saturn.shots;
  const n = shots.findIndex(s => s.art === 'harvest');
  expect(shots.slice(n - 1, n + 2).map(s => s.art)).toEqual(['shelter', 'harvest', 'receiver']);
  const { cues } = edit('saturn');
  const deadline = cues.find(c => c.shot === n)!;
  const reply = cues.find(c => c.shot === n + 1)!;
  expect(deadline.text).toMatch(/four hundred and twelve days of food/i);
  expect(reply.from - deadline.from - deadline.len).toBeGreaterThanOrEqual(6.95);
});

test('the crew sees a route to Mars before the escape and crosses it on Maro’s order', () => {
  const sighting = edit('rearguard');
  const reveal = sighting.cues.find(c => c.who === 'kaito' && /Mars/.test(c.text))!;
  expect(SCENES.rearguard.shots[reveal.shot]!.art).toBe('passage');
  expect(reveal.how?.cut).toBe('open');
  expect(sighting.effects.find(e => e.name === 'fold')!.from).toBeLessThan(reveal.from);
  const run = lines.filter(l => /^r-saturn(Run|Aim|Last|Out)-/.test(l.id));
  expect(run.length).toBeGreaterThanOrEqual(4);
  for (const { line } of run) expect(line.text).not.toMatch(/wait|keep clear|Penelope|fold/i);

  const arrival = edit('alone');
  const order = arrival.cues.at(-1)!;
  expect(order).toMatchObject({ who: 'maro', how: { cut: 'open' } });
  expect(SCENES.alone.shots[order.shot]).toMatchObject({ outro: 'transit' });
  const burn = cutToAction(order.from, order.len);
  const fx = arrival.effects.filter(e => e.from >= burn);
  expect(fx.map(e => e.name)).toEqual(['burn', 'flyby', 'fold']);
  expect(fx[0]!.from).toBe(burn);
  expect(fx[2]!.from).toBeCloseTo(burn + 1.8);
  expect(arrival.total - burn).toBeGreaterThan(3.09); // iris has fully closed
});

test('the crew has a source for the dreadnought’s call sign even if they divert first', () => {
  const unknown = /\b(?:Carrion|Wardens?|Dreadn[oa]ught)\b/i;
  for (const id of ['saturn','carrionCome','rearguard','alone','descent','marsContact','message','homecoming'] as const) {
    for (const shot of sceneOf(id).shots) expect(shot.caption ?? '', id).not.toMatch(unknown);
    for (const cue of edit(id).cues) expect(cue.text, id).not.toMatch(unknown);
  }
  for (const line of lines.filter(l => /^r-(saturn|mars)/.test(l.id))) expect(line.line.text, line.id).not.toMatch(unknown);
  for (const id of ['carrionIn', 'secretPenelope'] as const) {
    const scene = sceneOf(id);
    const record = scene.shots.findIndex(s => /Regency[\s\S]*Carrion/.test(s.caption ?? ''));
    expect(record).toBeGreaterThanOrEqual(0);
    const { starts, cues } = edit(id);
    for (const cue of cues.filter(c => /Carrion/.test(c.text))) expect(cue.from).toBeGreaterThan(starts[record]!);
  }
});

test('the Loom fails on cue and the projected ship can pass only with the Spindle', () => {
  const cut = edit('homecoming');
  const shot = SCENES.homecoming.shots.findIndex(s => s.art === 'loomTest');
  const from = cut.starts[shot]!;
  const cues = cut.cues.filter(c => c.shot === shot);
  expect(LOOM.fail - LOOM.test).toBeCloseTo(.74);
  expect(LOOM.aperture(LOOM.test + .35)).toBe(1);
  expect(LOOM.aperture(LOOM.fail)).toBe(0);
  expect(LOOM.spindle(LOOM.project)).toBe(0);
  expect(LOOM.spindle(LOOM.lock)).toBe(1);
  expect(LOOM.fail + from).toBeLessThan(cues[0]!.from + cues[0]!.len);
  expect(LOOM.project + from).toBeGreaterThan(cues[1]!.from);
  expect(LOOM.fly + from).toBeGreaterThan(cues[2]!.from);
  const end = cut.starts[shot + 1]! - from;
  expect(LOOM.transit(end)).toBe(1);
  for (let t = 0; t < end; t += 1 / 60) {
    if (t > LOOM.fail && t < LOOM.lock) expect(LOOM.aperture(t)).toBe(0);
    if (LOOM.transit(t) > 0) expect(LOOM.aperture(t)).toBe(1);
  }
  for (const [at, name] of [[LOOM.test, 'loom'], [LOOM.fail, 'radio_close'], [LOOM.lock, 'lock']] as const) {
    expect(cut.effects.some(f => f.name === name && f.from === from + at)).toBe(true);
  }
});

test('Orihime clears the ice once before the cut to Juno', () => {
  const launch = edit('launch');
  expect(SCENES.launch.shots.filter(s => s.art === 'launch')).toHaveLength(1);
  expect(launch.effects.filter(f => f.name === 'burn')).toHaveLength(1);
  expect(launch.effects.filter(f => f.name === 'rock_break')).toHaveLength(2);
});

test('every synchronised score runs to its last frame', () => {
  for (const [name, scene] of Object.entries(SCENES)) {
    if (!('duration' in scene) || scene.duration === undefined) continue;
    const score = seconds('music/' + scene.music);
    if ('segue' in scene && scene.segue === scene.music) {
      const room = STAGES.nightforge.rooms.find(r => r.scene === name);
      expect(room?.music).toBe(scene.music);
      expect(score).toBeGreaterThan(scene.duration+60);
    } else expect(score,name).toBeCloseTo(scene.duration, 3);
  }
  expect(seconds('music/' + SCENES.carrionCome.segue)).toBeGreaterThanOrEqual(50);
});

test('weapon samples rotate without suppressing another pilot and track the cannon timer', () => {
  const bank = new Effects();
  expect(bank.next('shell', 0, 38, 1)?.file).toBe('shell');
  expect(bank.next('shell', 0, 38, 1)).toBeUndefined();
  expect(bank.next('shell', 0, 38, 2)?.file).toBe('shell_2');
  expect(bank.next('shell', 650, 38, 1)?.file).toBe('shell_3');
  expect(bank.next('shell', 1310, 38, 1)?.file).toBe('shell');
  expect(gunSound('shell', 0)[0]).not.toBe(gunSound('shell', 1)[0]);
  expect(gunSound('torpedo', 0)[0]).not.toBe(gunSound('missile', 1)[0]);
  expect(seconds('sfx/charge')).toBeCloseTo(SHIP.charge / TICK_RATE, 2);
  for (const name of ['charge', 'cannon']) {
    for (const ms of [0, 3000, 6000]) expect(bank.next(name, ms, 45)?.rate).toBe(1);
  }
  for (const gun of ['shoot_pistol', 'shoot_repeater', 'shoot_strider', 'shoot_wing', 'shoot_skiff', 'shell', 'flak', 'hit', 'enemy_bolt', 'boom_small']) {
    const files = takes(gun).map((id) => readFileSync(join(audio, 'sfx', id + '.ogg')));
    expect(files).toHaveLength(3);
    expect(files[0]!.equals(files[1]!)).toBe(false);
    expect(files[1]!.equals(files[2]!)).toBe(false);
  }
});

test('station and ice evacuees plant each shoe and advance the other foot along their path', () => {
  for (const stride of [60, 63, 66]) {
    for (let frame = -120; frame < 120; frame++) {
      const u = frame / 60;
      const a = footfall(u, stride);
      const b = footfall(u + 1 / 60, stride);
      const advance = b.x - a.x + stride / 60;
      expect(advance).toBeGreaterThanOrEqual(-1e-10);
      if (a.lift === 0 && b.lift === 0) expect(advance).toBeCloseTo(0, 8);
      expect(Math.min(a.lift, footfall(u + .5, stride).lift)).toBeCloseTo(0);
    }
  }
});

test('the opening runs to the handoff at Saturn', () => {
  const opening = edit('saturn');
  expect(seconds('music/' + SCENES.saturn.music)).toBeCloseTo(opening.total, 2);
  expect(opening.starts).toHaveLength(SCENES.saturn.shots.length);
  expect(SCENES.saturn.shots.slice(-2).map(s=>s.art)).toEqual(['chargeLine','eject']);
  const order=opening.cues.at(-1)!;
  const cut=opening.starts.at(-1)!;
  const signal=opening.effects.find(e=>e.name==='mayday')!;
  expect(order.from+order.len).toBeLessThan(cut);
  expect(signal.from).toBeCloseTo(cut+.61,2);
  expect(opening.total-cut).toBeCloseTo(2.33,2);
});

test('a first skip vote cannot pull the rest of the party out of the three-minute film', () => {
  const { w, ps } = party('saturn', ['kaito', 'juno']);
  playScenes(w, ['saturn'], null);
  const skip = (index: number) => act(w, ps[index]!.id, { a: 'ready', scene: 'saturn' });
  expect(skip(0)).toBeNull();
  expect(skip(0)).toBeNull();
  run(w, Math.ceil((edit('saturn').total + 3) * TICK_RATE));
  expect(w.scene?.ready).toEqual([ps[0]!.id]);
  expect(skip(1)).toBeNull();
  run(w, 1);
  expect(w.scene).toBeNull();
  expect(w.stage).toBe('saturn');
  expect(w.campaign.seen).toContain('saturn');
});

test('a missing cinema vote cannot strand the party after the full score', () => {
  const { w } = party('saturn', ['kaito', 'juno']);
  playScenes(w, ['saturn'], null);
  run(w, Math.ceil((edit('saturn').total + 30) * TICK_RATE));
  expect(w.scene).toBeNull();
});

test('Maro opens the intercom from her chair and Mira walks through the open doors',()=>{
  const inside=edit('reefIn'),outside=edit('reefOut');
  for(const reel of [inside,outside]){
    expect(reel.effects.filter(e=>e.name==='handset'||e.name==='transmit')).toHaveLength(0);
    const active=reel.effects.find(e=>e.name==='channel_open')!;
    const on=reel===inside?WATCH.intercom:ORDERS.live;
    expect(active.from+.036).toBeCloseTo(on,5);
    expect(reel.cues.find(c=>c.from>on)?.who).toBe('maro');
  }
  const order=outside.cues.find(c=>c.clip==='reefOut-0-5')!;
  expect(order.text).toMatch(/open a channel/i);
  expect(order.from+order.len).toBeLessThan(ORDERS.touch);
  const voice=outside.cues.filter(c=>c.from>=ORDERS.live&&c.from<ORDERS.off);
  expect(voice.map(c=>c.who)).toEqual(['maro','maro']);
  expect(voice.at(-1)!.from+voice.at(-1)!.len).toBeLessThan(ORDERS.off);
  const boots=outside.effects.filter(e=>e.name.startsWith('deck_boot_'));
  expect(boots).toHaveLength(ARRIVAL.landings);
  for(const [n,sound] of boots.entries())
    expect(sound.from+.036).toBeCloseTo(ARRIVAL.heel+n*ARRIVAL.step,5);
  for(const [name,t] of [['channel_clear',ORDERS.off],['door_part',ORDERS.unlock],['door_seal',ORDERS.close]] as const)
    expect(outside.effects.find(e=>e.name===name)!.from+.036).toBeCloseTo(t,5);
  const report=outside.cues.find(c=>c.clip==='reefOut-1-0')!;
  expect(report.from).toBeGreaterThan(ORDERS.open);
  expect(report.from).toBeLessThan(ORDERS.close);
  expect(report.from+report.len).toBeGreaterThan(ORDERS.liftLens);
});

test('Maro keys the launch broadcast between sentences and releases it for the engineer', () => {
  const { cues, effects } = edit('launch');
  const order = cues.find(c => c.clip === 'launch-0-2')!;
  expect(order.text).toMatch(/\. All hands,/);
  const live = order.from + order.channel!.offset;
  expect(live).toBeCloseTo(11.35, 3);
  expect(effects.find(f => f.name === 'channel_open')!.from).toBeCloseTo(live - .036, 3);
  expect(transmission(cues,order.from)).toBeUndefined();
  const key = transmission(cues,live)!;
  expect(key.insert).toBe(true);
  expect(key.t).toBeCloseTo(0, 6);
  expect(key.len + live).toBeCloseTo(order.from + order.len, 6);
  expect(transmission(cues,15)).toBeUndefined();
  const doctor = edit('glassOut');
  expect(doctor.cues.filter(c => c.who === 'maro').every(c => !c.channel)).toBe(true);
  expect(doctor.effects.some(e => e.name === 'channel_open')).toBe(false);
});

test('all three jump outcomes fit the score and leave a pause between the two voices', () => {
  const { spin, fold, out, clean, fair, rough } = JUMP_CALLS;
  expect([out.text, clean.text, fair.text, rough.text]).toEqual([
    'We are through!', 'I have power to spare, so every weapon aboard is charged.',
    'That will hold. I would not lean on it.', 'I would not call that sewing.',
  ]);
  for (const last of [clean,fair,rough]) {
    let end = 0;
    for (const cue of [spin, fold, out, last]) {
      const len = (times as Record<string,number>)[radioLine(cue.id,0)]!;
      expect(cue.offset).toBeLessThan(len);
      expect(cue.at / TICK_RATE - end).toBeGreaterThan(.29);
      end = cue.at / TICK_RATE + len - cue.offset;
    }
    expect(JUMP.end / TICK_RATE - end).toBeGreaterThan(.29);
  }
});

test('long replays have ordered chapter stops between lines with a matching frame', () => {
  for (const id of REELS) {
    const {cues,total} = edit(id);
    const entries = programme[id];
    expect(!!entries,id).toBe(total>60);
    if (!entries) continue;
    expect(entries[0]?.[0]).toBe(0);
    entries.forEach(([from,frame,title],i)=>{
      expect(frame,title).toBeGreaterThan(from);
      expect(frame,title).toBeLessThan(entries[i+1]?.[0] ?? total);
      expect(cues.some(c=>c.from < from && c.from+c.len > from),title).toBe(false);
      expect(existsSync(join(import.meta.dirname,'../src/client/art/programme',id+'-'+i+'.webp')),title).toBe(true);
    });
  }
});

test('a review excerpt keeps only its chapters and shifts their timestamps', () => {
  const part = chapterTrack('forgeOut',160,20)!;
  expect(part.match(/\[CHAPTER\]/g)).toHaveLength(3);
  expect(part).toContain('START=0\nEND=8120\ntitle=Come with me');
  expect(part).toContain('START=19010\nEND=20000\ntitle=The crossing');
  expect(chapterTrack('title',0,30)).toBeNull();
});
