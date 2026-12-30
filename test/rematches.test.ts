import { expect,it } from 'vitest';
import { cleanProfile } from '../src/net/protocol.ts';
import { hitPlayer,stepPending } from '../src/sim/combat.ts';
import { Trial } from '../src/sim/drills.ts';
import { BOSSES } from '../src/sim/enemies/bosses.ts';
import { HERO_IDS } from '../src/sim/items.ts';
import { setState } from '../src/sim/player.ts';
import { REMATCHES, type Rematch } from '../src/sim/rematches.ts';
import { STAGES } from '../src/sim/stages.ts';
import { type HeroId } from '../src/sim/types.ts';
import { addPlayer,createWorld,newCampaign } from '../src/sim/world.ts';
import { inside } from '../src/sim/zone.ts';
import { bot,input,seeded } from './helpers.ts';

function launch(c:Rematch,hero:HeroId) {
  const w=createWorld(7017,newCampaign());
  const p=addPlayer(w,cleanProfile({hero}))!;
  const trial=new Trial(c);
  trial.begin(w);
  return {w,p,trial};
}

it('offers each boss exactly once, in its own arena with the full complement of escorts',()=>{
  expect(REMATCHES.map(c=>c.boss).sort()).toEqual(Object.keys(BOSSES).sort());
  for (const c of REMATCHES) {
    const {w,p}=launch(c,'kaito');
    const room=STAGES[c.stage].rooms[c.room]!;
    expect(inside(room.area,p.x,p.y,26)).toBe(true);
    expect(w.active).toBe(c.room);
    expect(w.players[0]!.craft).toBe(c.craft);
    const enemies=w.enemies.filter(e=>e.kind===c.boss);
    expect(enemies).toHaveLength(c.boss==='warden'?2:1);
    expect(enemies.every(e=>e.state==='wake')).toBe(true);
    if (c.boss==='carrion') expect(w.enemies.filter(e=>e.parent===enemies[0]!.id)).toHaveLength(4);
    expect(w.scene).toBeNull();
  }
});

for(const c of REMATCHES) {
  it(c.title+' has a gold clear with ordinary simulator equipment and inputs',()=>{
    let golds=0;
    for(const hero of HERO_IDS){
      const {w,p,trial}=launch(c,hero);
      const fight=bot(w,.77,seeded(8));
      while (!trial.outcome && w.tick<60*c.seconds) {
        w.events=[];
        const i=input({...fight(p),seq:w.tick+1});
        if(w.enemies.some(e=>e.state==='plead')) i.buttons=0;
        trial.tick(w,new Map([[p.id,[i]]]));
      }
      expect(trial.outcome).toBeDefined();
      expect(Number.isFinite(trial.score)).toBe(true);
      if (trial.medal===3) {
        expect(trial.health).toBeGreaterThanOrEqual(.5);
        if (c.boss==='leviathan') expect(trial.spared).toBe(true);
        else expect(trial.ticks).toBeLessThanOrEqual(c.par*60);
        golds++;
      }
      expect(w.campaign.done).toEqual([]);
      expect(w.campaign.seen).toEqual([]);
      expect(w.scene).toBeNull();
      expect(w.sortie.signals).toBe(0);
      expect(w.sortie.result).toBeUndefined();
      const score=trial.score;
      trial.tick(w,new Map());
      expect(trial.score).toBe(score);
    }
    expect(golds).toBeGreaterThan(0);
  });
}

it('awards one successful evasion per roll across lingering hits and grace',()=>{
  const {w,p}=launch(REMATCHES[1]!,'mira');
  const hit={damage:12,x:p.x-40,y:p.y,parryable:false,enemy:0,knock:10};
  setState(p,'dodge');
  for (let n=0;n<6;n++) hitPlayer(w,p,hit);
  p.pending={ ...hit,t:2 };
  stepPending(w,p);
  expect(w.events.filter(e=>e.e==='evade')).toHaveLength(1);
  setState(p,'free');
  p.pending={ ...hit,t:2 };
  setState(p,'dodge');
  stepPending(w,p);
  hitPlayer(w,p,hit);
  expect(w.events.filter(e=>e.e==='evade')).toHaveLength(2);
});
