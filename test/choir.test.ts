import { expect, test } from 'vitest';
import { cleanCampaign } from '../src/net/protocol.ts';
import { addHazard, damageEnemy, isTargetable } from '../src/sim/combat.ts';
import { CHOIR, SHIP } from '../src/sim/data.ts';
import { OVERHEAD } from '../src/sim/support.ts';
import { Btn, type World } from '../src/sim/types.ts';
import { spawnEnemy } from '../src/sim/world.ts';
import { edit } from '../src/story/edit.ts';
import { allLines } from '../src/story/voice.ts';
import { enter, party, run } from './helpers.ts';

function beforeCall() {
  const { w, ps } = party('choir', ['kaito','juno']);
  enter(w, 2);
  run(w, 1);
  w.scene = null;
  const e = w.enemies.find(o => o.kind === 'leviathan')!;
  const [p, wing] = [ps[0]!,ps[1]!];
  Object.assign(e, { state:'active', t:42, phase:3, move:'aria', hp:Math.round(e.maxHp*.26) });
  Object.assign(p,{ x:e.x-630, y:e.y, dx:1, dy:0 });
  Object.assign(wing,{ x:e.x-300, y:e.y-64, dx:1, dy:0 });
  w.enemies = [e];
  const spore = spawnEnemy(w,'spore',e.x-150,e.y+130,e.room);
  spore.state = 'stalk';
  addHazard(w,{kind:'beam',x:e.x,y:e.y,r:20,a:0,len:1700,damage:400,life:200,delay:38,from:e.id});
  w.events.length = 0;
  // A large hit on the last phase would otherwise kill it mid-attack.
  damageEnemy(w,e,999999,700,p,p,'dawn');
  run(w,1);
  expect(e.hp).toBe(Math.ceil(e.maxHp*CHOIR.call));
  expect(e.state).toBe('plead');
  expect(w.enemies).toEqual([e]);
  expect(isTargetable(e)).toBe(false);
  expect(w.events).toContainEqual(expect.objectContaining({e:'song',moment:'call'}));
  expect(w.hazards).toHaveLength(0);
  return {w,e,p,wing};
}

function exit(w: World) {
  for (const p of w.players) Object.assign(p,{x:5660,y:0,vx:0,vy:0});
  run(w,1);
  const id = w.scene!.id;
  w.scene!.ready = w.players.map(p => p.id);
  run(w,1);
  expect(w.scene?.id).toBe('rollCall');
  expect(cleanCampaign(w.campaign).seen).toContain(id);
  return id;
}

test('the crew can lower their guns, even with a cannon, missiles and a rescue strike committed', () => {
  const {w,e,p,wing}=beforeCall();
  const hp = e.hp;
  w.sortie.support[wing.id]={ window:0,firstShot:0,cooldown:840,
    flight:{x:e.x,y:e.y,angle:0,age:OVERHEAD-2,rank:6,target:e.id,name:'Blue 1'} };
  Object.assign(p,{state:'charge',t:SHIP.charge-4});
  run(w,CHOIR.listen-1,(who,i) => ({buttons:who === wing && i<30 ? Btn.Attack | Btn.Heavy : 0, ax:1}));
  expect(w.events.some(q => q.e==='flyby')).toBe(true);
  expect(w.events.some(q => q.e==='cannon')).toBe(true);
  expect(w.complete).toBe(false);
  expect(e.hp).toBe(hp);
  run(w,1);
  expect(w.complete).toBe(true);
  expect(w.sortie.choirSpared).toBe(true);
  expect(w.events).toContainEqual(expect.objectContaining({e:'song',moment:'reply'}));
  expect(w.events.some(q=>q.e==='victory' || q.e==='boom' || q.e==='poof')).toBe(false);
  expect(e.move).toBe('farewell');
  run(w,370);
  expect(w.enemies).not.toContain(e);
  expect(exit(w)).toBe('choirOut');
});

test('either seat can resume combat, but only after the cue and only by attacking', () => {
  for (const pilot of [0,1]) {
    const {w,e,p}=beforeCall();
    run(w,CHOIR.grace+22,(_,t) => ({buttons:t===6 ? Btn.Parry : 0}));
    expect(e.state).toBe('plead');
    run(w,12,who => ({buttons:who===w.players[pilot] ? Btn.Attack : 0,ax:1}));
    expect(e.state).not.toBe('plead');
    expect(w.events.filter(q=>q.e==='song' && q.moment==='broken')).toHaveLength(1);
    damageEnemy(w,e,e.maxHp,1,p,p);
    run(w,1);
    expect(w.sortie.choirSpared).toBe(false);
    expect(w.events).toContainEqual({e:'victory'});
    expect(exit(w)).toBe('choirLost');
  }
});

test('each cut uses exactly the right recordings, even when unlocked in the other order', () => {
  const quiet=edit('choirLost'), reply=edit('choirOut');
  expect(reply.cues.some(l=>l.who==='juno')).toBe(true);
  expect(quiet.cues.some(l=>l.who==='juno')).toBe(false);
  expect(quiet.effects.some(l=>l.name==='choir_reply')).toBe(false);
  expect(reply.effects.some(l=>l.name==='choir_reply')).toBe(true);
  const lines = allLines();
  for (const cue of [...quiet.cues,...reply.cues]) {
    expect(lines.filter(q => q.id===cue.clip && q.line.who===cue.who && q.line.text===cue.text)).toHaveLength(1);
  }
  expect(cleanCampaign({ seen:['choirLost','choirOut'] }).seen).toEqual(expect.arrayContaining(['choirLost','choirOut']));
});
