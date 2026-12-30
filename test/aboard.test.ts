import { expect, test } from 'vitest';
import { ROCK } from '../src/sim/data.ts';
import { ERRANDS, ERRAND_IDS, hasNews, isPaid, isRipe, isUnlocked, talkFor, type Feature } from '../src/sim/errands.ts';
import { MISSIONS, STAGES } from '../src/sim/stages.ts';
import { Btn, type World } from '../src/sim/types.ts';
import { act, crewSpots } from '../src/sim/world.ts';
import { cleanAction, cleanCampaign } from '../src/net/protocol.ts';
import { mergeCampaign } from '../src/client/save.ts';
import { TALKS, TALK_IDS, talkOf } from '../src/story/talks.ts';
import { party, run } from './helpers.ts';

/** Walk up to somebody and hear them out. */
function chat(w: World, who: string, pick = 0): string | null {
  const at = crewSpots(w).find((s) => s.who === who || s.look === who)!;
  Object.assign(w.players[0]!, { x: at.x, y: at.y });
  const id = talkFor(w.campaign, at);
  if (id) act(w, w.players[0]!.id, { a: 'talk', id, pick });
  return id;
}
const aboard = (campaign = {}) => party('orihime', ['kaito'], campaign);

test('a second shell can cross the face of a rock shattered earlier in the same tick',()=>{
  const { w } = party('moon',['mira']);
  const i = STAGES.moon.props.findIndex(o=>o.kind==='rock');
  const rock=STAGES.moon.props[i]!;
  w.rocks[i]=1;
  w.enemies=[];
  for(const id of [23,24])w.shots.push({
    kind:'shell',id,owner:0,x:rock.x-rock.r*.85-3,y:rock.y,vx:1260,vy:0,
    damage:14,poise:0,r:4,life:30,pierce:false,homing:0,pink:false,hit:[],
  });
  run(w,1);
  expect(w.events.filter(v=>v.e==='shatter')).toHaveLength(1);
  expect(w.shots.map(b=>b.id)).toEqual([24]);
});

test('asteroids chip, then break, stop being in the way, and pay a little', () => {
  const { w, ps: [p] } = party('moon', ['mira'], { told: { maro1: 0 } });
  const i = STAGES.moon.props.findIndex((o) => o.kind === 'rock');
  const rock = STAGES.moon.props[i]!;
  expect(w.rocks[i]).toBe(Math.round(rock.r * ROCK.hp));
  Object.assign(p!, { x: rock.x - rock.r - 150, y: rock.y });
  const seen = new Set<string>();
  const before = p!.scrap;
  for (let t = 0; t < 1500 && !(w.broken & (1 << i)); t++) {
    w.enemies = [];
    run(w, 1, () => ({ ax: 1, ay: 0, buttons: t % 2 ? Btn.Attack : 0 }));
    for (const e of w.events) seen.add(e.e);
  }
  expect([...seen]).toEqual(expect.arrayContaining(['chip', 'shatter']));
  expect(p!.scrap).toBeGreaterThan(before);
  // Straight through where it was
  Object.assign(p!, { x: rock.x - rock.r - 60, y: rock.y });
  run(w, 90, () => ({ mx: 1 }));
  expect(p!.x).toBeGreaterThan(rock.x);
});

test('the ship under burn goes straight through a rock, and wrecks do not break', () => {
  const { w, ps: [p] } = party('moon', ['kaito']);
  const i = STAGES.moon.props.findIndex((o) => o.kind === 'rock');
  const rock = STAGES.moon.props[i]!;
  Object.assign(p!, { x: rock.x - rock.r - 260, y: rock.y, stamina: 999 });
  run(w, 120, (_, t) => ({ mx: 1, buttons: t % 40 < 2 ? Btn.Dodge : 0 }));
  expect(w.broken & (1 << i)).toBeTruthy();
  STAGES.moon.props.forEach((o, k) => o.kind === 'wreck' && expect(w.rocks[k]).toBe(0));
});

test('the chart waits for the captain, and the bench for Mira', () => {
  const { w, ps: [p] } = aboard();
  expect(act(w, p!.id, { a: 'travel', to: 'moon' })).toMatch(/captain/i);
  expect(isUnlocked(w.campaign, 'workshop', ['kaito'])).toBe(false);
  expect(chat(w, 'maro')).toBe('maro1');
  expect(chat(w, 'mira')).toBe('mira1');
  expect(isUnlocked(w.campaign, 'chart') && isUnlocked(w.campaign, 'workshop', ['kaito'])).toBe(true);
  expect(act(w, p!.id, { a: 'travel', to: 'moon' })).toBeNull();
});

test('the interface opens a part at a time, and never closes again', () => {
  const steps: string[][] = [[], ['saturn'], ['saturn', 'mars'], ['saturn', 'mars', 'harbor'], ['saturn', 'mars', 'harbor', 'moon']];
  const all: Feature[] = ['gear', 'training', 'days', 'chart', 'workshop', 'journal', 'jukebox'];
  const open = steps.map((done) => all.filter((f) => isUnlocked(cleanCampaign({ done }), f)));
  expect(open[0]).toEqual([]);
  expect(open[1]).toEqual([]);
  expect(open[2]).toEqual(['gear', 'training', 'days']);
  expect(open[3]).not.toContain('chart');
  expect(open[4]).toEqual(expect.arrayContaining(['chart', 'workshop', 'jukebox']));
  open.forEach((o, i) => i && expect(o).toEqual(expect.arrayContaining(open[i - 1]!)));
});

test('nobody can be talked to from across the ship, or told something twice', () => {
  const { w, ps: [p] } = aboard();
  Object.assign(p!, { x: STAGES.orihime.start.x, y: 99999 });
  act(w, p!.id, { a: 'talk', id: 'maro1', pick: 0 });
  expect(w.campaign.told.maro1).toBeUndefined();
  chat(w, 'maro');
  expect(talkFor(w.campaign, { who: 'maro' })).not.toBe('maro1');
});

test('every errand can be given, done and paid for, and pays once', () => {
  // Everything behind us, so that only the talking is left
  const { w, ps: [p] } = aboard({ done: MISSIONS });
  for (let round = 0; round < 60; round++) {
    for (const s of crewSpots(w)) if (hasNews(w.campaign, s)) chat(w, (s.look ?? s.who)!);
    for (const id of ERRAND_IDS) if (w.campaign.errands[id] !== undefined) w.campaign.errands[id] = Math.max(w.campaign.errands[id]!, ERRANDS[id].n);
  }
  // Kaito is being played, so his own errand is the one that cannot be asked for
  const theirs = ERRAND_IDS.filter((id) => ERRANDS[id].who !== 'kaito');
  expect(theirs.filter((id) => !isPaid(w.campaign, id))).toEqual([]);
  expect(p!.scrap).toBeGreaterThanOrEqual(theirs.reduce((a, id) => a + ERRANDS[id].pays.scrap, 0));
  const had = p!.scrap;
  for (let i = 0; i < 5; i++) for (const s of crewSpots(w)) chat(w, (s.look ?? s.who)!);
  expect(p!.scrap).toBe(had);
  expect(crewSpots(w).filter((s) => s.kind === 'crew' && hasNews(w.campaign, s))).toEqual([]);
});

test('shooting rocks counts toward the errand only once it has been given', () => {
  const { w } = party('moon', ['mira'], { errands: { iron: ERRANDS.iron.n - 1 } });
  const i = STAGES.moon.props.findIndex((o) => o.kind === 'rock');
  const rock = STAGES.moon.props[i]!;
  w.rocks[i] = 1;
  Object.assign(w.players[0]!, { x: rock.x - rock.r - 150, y: rock.y });
  run(w, 60, (_, t) => ({ ax: 1, ay: 0, buttons: t % 2 ? Btn.Attack : 0 }));
  expect(isRipe(w.campaign, 'iron')).toBe(true);
  expect(w.campaign.errands.wager).toBeUndefined();
});

test('conversations hang together: everything they name exists, and every errand has a start and an end', () => {
  for (const id of TALK_IDS) {
    const t = talkOf(id);
    for (const a of t.after ?? []) expect(TALKS, `${id} after ${a}`).toHaveProperty(a);
    if (t.chose) expect(talkOf(t.chose[0] as never).ask?.length, id).toBeGreaterThan(t.chose[1]);
    if (t.ask) expect(t.ask.length, id).toBe(2);
  }
  for (const id of ERRAND_IDS) {
    expect(TALK_IDS.filter((t) => talkOf(t).gives === id).length, id).toBeGreaterThan(0);
    expect(TALK_IDS.filter((t) => talkOf(t).ends === id).length, id).toBeGreaterThan(0);
  }
});

test('what has been said survives saves and merges, and nonsense does not', () => {
  const c = cleanCampaign({ told: { maro1: 1, nobody: 3, mira1: 'x' }, errands: { iron: 4, gold: 9, wager: -5 } });
  expect(c.told).toMatchObject({ maro1: 1 });
  expect(c.told).not.toHaveProperty('nobody');
  expect(c.errands.iron).toBe(4);
  expect(c.errands).not.toHaveProperty('gold');
  const m = mergeCampaign(cleanCampaign({ errands: { iron: 2 }, told: { reyes1: 0 } }), c);
  expect(m.errands.iron).toBe(4);
  expect(m.told).toMatchObject({ maro1: 1, reyes1: 0 });
  expect(cleanAction({ a: 'talk', id: 'maro1', pick: 1 })).toMatchObject({ a: 'talk', id: 'maro1', pick: 1 });
  expect(cleanAction({ a: 'talk', id: '__proto__', pick: 0 })).toBeNull();
});
