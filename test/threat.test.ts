import { expect, test } from 'vitest';
import { footprint, threat, type BossView } from '../src/client/threat.ts';
import { damageEnemy, setEnemy } from '../src/sim/combat.ts';
import { DIFFICULTIES } from '../src/sim/difficulty.ts';
import { BOSSES, stepBoss } from '../src/sim/enemies/bosses.ts';
import { LEAP_FLIGHT } from '../src/sim/enemies/moves.ts';
import { STAGES, type StageId } from '../src/sim/stages.ts';
import type { BossKind, Enemy, HeroId } from '../src/sim/types.ts';
import { spawnEnemy, stepCombat } from '../src/sim/world.ts';
import { envOf } from '../src/sim/zone.ts';
import { party } from './helpers.ts';

const cast: HeroId[] = ['reyes', 'juno', 'mira', 'kaito'];
const kinds = Object.keys(BOSSES) as BossKind[];

function encounter(kind: BossKind, seats = 1, difficulty = 1, loop = 0) {
  const stage = (Object.keys(STAGES) as StageId[]).find(id => STAGES[id].rooms.some(r =>
    !r.siege && r.waves.flat().some(o => o.k === kind)))!;
  const i = STAGES[stage].rooms.findIndex(r => r.waves.flat().some(o => o.k === kind));
  const { w, ps } = party(stage, cast.slice(0, seats), { difficulty, loop });
  w.scene = null;
  w.active = i;
  w.enemies.length = 0;
  const room = STAGES[stage].rooms[i]!;
  const spot = room.waves.flat().find(o => o.k === kind)!;
  const e = spawnEnemy(w, kind, spot.x, spot.y, i) as Enemy & BossView;
  const p = ps[0]!;
  e.target = p.id;
  return { w, e, p, env: envOf(w), area: room.area };
}

test('all phases and party sizes show the true windup and recovery, across difficulties and repeat voyages', () => {
  const seen = new Set<string>();
  let cases = 0;
  for (const kind of kinds) for (const difficulty of DIFFICULTIES.keys()) for (const seats of [1, 2, 3, 4]) for (const loop of [0, 3]) {
    const def = BOSSES[kind];
    const { w, e, env } = encounter(kind, seats, difficulty, loop);
    for (const [id, m] of Object.entries(def.moves)) for (let phase = m.phase; phase <= def.phases.length + 1; phase++) {
      e.phase = phase;
      e.hp = e.maxHp;
      setEnemy(e, 'windup', id);
      const t = threat(w, e);
      if (!t.label || t.k !== 0 || (t.cue === 'parry') !== (m.tell?.kind === 'fan' && m.tell.pink))
        throw new Error(`Missing or incorrect cue for ${kind}.${id}`);
      const tickUntil = (next: string, ticks: number) => {
        const from = e.state;
        for (let i = 0; i < ticks && e.state === from; i++) stepBoss(w, e, env);
        if (e.state !== next || e.t !== 0) throw new Error(`${kind}.${id} ${phase} / ${seats}P: expected ${next} on tick ${ticks}, got ${e.state} ${e.t}`);
      };
      for (let i = 1; i < t.poseTicks; i++) stepBoss(w, e, env);
      if (e.state !== 'windup' || e.t !== t.poseTicks - 1) throw Error('late cue ' + kind + id);
      tickUntil('active', 1);
      const active = threat(w, e);
      if (active.poseTicks !== m.active || active.k < t.k) throw Error('incorrect active time ' + kind + id);
      setEnemy(e, 'recover');
      const rest = threat(w, e).poseTicks;
      for (let i = 1; i < rest; i++) stepBoss(w, e, env);
      if (e.state as string !== 'recover' || e.t !== rest - 1) throw Error('early opening ' + kind + id);
      tickUntil('stalk', 1);
      seen.add(kind + '.' + id);
      cases++;
    }
  }
  expect(seen.size).toBe(84);
  expect(cases).toBeGreaterThan(5000);
});

test('a ram marks the actual length traveled up to a wall and triggers its true stagger window', () => {
  const { w, e, p, env } = encounter('picket');
  Object.assign(p, { x: e.x + 330, y: e.y });
  e.phase = 2;
  e.dx = 1;
  e.dy = 0;
  setEnemy(e, 'windup', 'ram');
  const a = footprint(w, e, threat(w, e))!;
  expect(a.kind).toBe('ram');
  const startX = e.x;
  while (e.state === 'windup' || e.state === 'active') stepBoss(w, e, env);
  expect(e.state).toBe('stagger');
  expect(e.x - startX).toBeLessThanOrEqual(a.len! + .1);
  expect(e.x - startX).toBeGreaterThan(a.len! - 10);
  const warning = threat(w, e);
  expect(warning.cue).toBe('critical');
  expect(warning.poseTicks).toBe(140);
  const hp = e.hp;
  damageEnemy(w, e, 100, 0, null, e);
  expect(hp - e.hp).toBe(150);
  for (let i = 0; i < e.stun; i++) stepBoss(w, e, env);
  expect(threat(w, e).cue).toBeUndefined();
});

test('a leap tracks its landing spot, finishes filling before damage and leaves no phantom zone', () => {
  const { w, e, p, env, area } = encounter('walker');
  Object.assign(p, { x: 210, y: -3840, iframes: 0 });
  setEnemy(e, 'windup', 'stomp');
  BOSSES.walker.moves.stomp!.start!(w, e, p, area);
  const show = () => footprint(w, e, threat(w, e));
  expect(show()).toMatchObject({ x: p.x, y: p.y, r: 150, hot: false });
  while (e.state === 'windup') stepBoss(w, e, env);
  p.x += 64;
  const hp = p.hp;
  for (let i = 0; i < LEAP_FLIGHT; i++) {
    expect(threat(w, e).k).toBeLessThan(1);
    stepBoss(w, e, env);
  }
  expect(p.hp).toBe(hp);
  expect(threat(w, e).k).toBe(1);
  expect(show()).toMatchObject({ x: p.x, y: p.y, hot: true });
  stepBoss(w, e, env);
  expect(p.hp).toBeLessThan(hp);
  expect(show()).toBeUndefined();
});

test('teleports cannot paint a spurious hazard at zero and thrusts include every forward step', () => {
  const { w, e } = encounter('tessaly');
  setEnemy(e, 'active', 'step');
  expect(footprint(w, e, threat(w, e))).toBeUndefined();
  setEnemy(e, 'windup', 'lunge');
  const a = footprint(w, e, threat(w, e))!;
  expect(a.r + a.len! + 26).toBeCloseTo(400 * .86 + 6 * 26);
  expect(a.half).toBe(.19);
});

test('warnings on beams finish with the actual delay, after the first stage of the attack', () => {
  const { w, e } = encounter('sovereign');
  e.phase = 2;
  setEnemy(e, 'windup', 'prism');
  while (e.state === 'windup') stepCombat(w, new Map());
  expect(threat(w, e).k).toBeLessThan(1);
  do {
    stepCombat(w, new Map());
    const beam = w.hazards.find(h => h.from === e.id)!;
    expect(!!beam.delay).toBe(threat(w, e).k < 1);
  } while (threat(w, e).k < 1);
});

test('the Mirage answers on the relief band before firing, even at the fastest tempo',()=>{
  for (const difficulty of DIFFICULTIES.keys()) for (const phase of [1,2,3]) for (const id of ['spread','ambush']) {
    const { w,e,p,env }=encounter('mirage',1,difficulty,3);
    e.phase=phase;
    p.room=e.room;
    p.x=e.x-604;
    p.y=e.y;
    p.dx=1;
    p.dy=0;
    const step=()=>stepBoss(w,e,env);
    const echo=()=>w.events.filter(event=>event.e==='echo');
    setEnemy(e,'wake');
    for(let i=0;i<96;i++)step();
    expect(echo()).toEqual([{e:'echo',x:e.x,y:e.y}]);
    w.events=[];
    if(id==='spread'){
      for(const move of Object.keys(BOSSES.mirage.moves))
        if(move!==id)e.mem.cooldowns[move]=w.tick+100;
      setEnemy(e,'stalk');
      e.pause=0;
      step();
    } else {
      setEnemy(e,'active','vanish');
      // Force the chain roll following the jump. It must sound at the
      // new position, with no second return from the old location.
      w.rng=0;
      const from=e.x;
      for(let i=0;i<BOSSES.mirage.moves.vanish!.active;i++) step();
      expect(e.x).toBeLessThan(from-800);
    }
    expect(e.state).toBe('windup');
    expect(e.move).toBe(id);
    const {poseTicks}=threat(w,e);
    expect(poseTicks/60).toBeGreaterThan(.295);
    expect(echo()).toEqual([{e:'echo',x:e.x,y:e.y}]);
    for(let i=0;i<poseTicks;i++)step();
    expect(w.shots).toHaveLength(0);
    step();
    expect(w.shots).toHaveLength(id==='spread'?4:15);
    expect(echo()).toHaveLength(1);
    setEnemy(e,'recover');
    expect(threat(w,e).cue).toBe(phase<3?'search':'fire');
  }
});
