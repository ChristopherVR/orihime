import { expect, test } from 'vitest';
import { cleanAction, cleanBag, cleanCampaign } from '../src/net/protocol.ts';
import { BAG_SIZE, baseOf, MAX_LEVEL, salvageValue } from '../src/sim/items.ts';
import { FINISHES, PLAN_IDS, planRank, PRINTS, quote } from '../src/sim/plans.ts';
import { extract, newSortie, SIGNALS } from '../src/sim/rescue.ts';
import { MISSIONS, STAGES } from '../src/sim/stages.ts';
import { act } from '../src/sim/world.ts';
import { performanceOf, projectGear } from '../src/client/gearData.ts';
import { party } from './helpers.ts';

const record=(signals:number)=>({stars:1,signals,ticks:600,clears:1});
const make={a:'build',mission:'harbor',finish:'edge'} as const;
const shop=()=>{
  const {w,ps}=party('orihime',['mira','kaito'],{done:['saturn','mars','harbor'],records:{harbor:record(3)}});
  const bench=STAGES.orihime.spots!.find(s=>s.kind==='bench')!;
  w.scene=null;
  for (const p of ps) Object.assign(p,{x:bench.x,y:bench.y,cores:4,scrap:1500});
  return {w,p:ps[0]!,other:ps[1]!,bag:w.bags.get(ps[0]!.id)!};
};

test('all thirteen rescue pairs supply distinct, affordable plans, including on the next voyage',()=>{
  expect([...PLAN_IDS].sort()).toEqual([...MISSIONS].sort());
  expect(new Set(PLAN_IDS.map(key=>PRINTS[key].base)).size).toBe(PLAN_IDS.length);
  for(const mission of PLAN_IDS) for(const finish of FINISHES) for(const loop of [0,1,5]) {
    const data={done:[mission],records:{[mission]:record(3)},loop};
    const {item,unlocked,cost}=quote(data,mission,finish);
    expect(unlocked).toBe(true);
    expect(item.level).toBe(Math.min(STAGES[mission].level+loop*8,MAX_LEVEL));
    expect(item.rarity).toBeGreaterThanOrEqual(baseOf(item.base).min??0);
    expect(item.rarity).toBeLessThanOrEqual(4);
    expect(item.affixes.every(([key])=>!!key)).toBe(true);
    expect(new Set(item.affixes.map(([key])=>key)).size).toBe(item.rarity);
    expect(salvageValue(item)).toBeLessThan(cost.scrap);
    expect(SIGNALS[mission]).toHaveLength(2);
  }
});

test('a signal recovered on a later run unlocks tuning, replaying a save does not award it twice',()=>{
  const {w}=party('harbor',['juno']);
  w.sortie.signals=2;
  extract(w);
  expect(planRank(w.campaign,'harbor')).toBe(1);
  expect(w.sortie.result?.recovered).toBe(2);
  expect(quote(w.campaign,'harbor','original').unlocked).toBe(true);
  expect(quote(w.campaign,'harbor','drive').unlocked).toBe(false);
  w.sortie=newSortie();
  w.sortie.signals=2;
  extract(w);
  expect(w.sortie.result?.recovered).toBeUndefined();
  w.sortie=newSortie();
  w.sortie.signals=1;
  extract(w);
  expect(w.sortie.result?.recovered).toBe(1);
  expect(planRank(cleanCampaign(w.campaign),'harbor')).toBe(2);
});

test('authority chooses the item, affixes and price and charges only the owner at the bench',()=>{
  const {w,p,other,bag}=shop();
  const request=cleanAction({...make,uid:599,rarity:4,cost:0,item:{base:'lamp',plus:10}});
  expect(request).toEqual(make);
  const before={coins:p.scrap,cores:p.cores,uid:bag.nextUid};
  const {item,cost}=quote(w.campaign,make.mission,make.finish);
  expect(act(w,p.id,request!)).toBeNull();
  expect(bag.items.at(-1)).toEqual({...item,uid:before.uid});
  expect(p.scrap).toBe(before.coins-cost.scrap);
  expect(p.cores).toBe(before.cores-cost.cores);
  expect(other.scrap).toBe(before.coins);
  expect(w.bags.get(other.id)!.items).toHaveLength(3);
  expect(w.dirty.has(p.id)).toBe(true);
  expect(cleanBag(bag,p.hero)).toEqual(bag);
  expect(p.d.gunBase).toBe('scatter');
  expect(act(w,p.id,{a:'equip',uid:before.uid,slot:'sidearm'})).toBeNull();
  expect(p.d.gunKind).toBe('repeater');
  expect(p.d.gunBase).toBe('coldrepeater');
  expect(p.d.perks).toContain('coldgun');
  expect(cleanAction({...make,mission:'orihime'})).toBeNull();
  expect(cleanAction({...make,finish:'boost'})).toBeNull();
});

test('location, crew, money and capacity gates never consume currency or turn purchases into scrap',()=>{
  const {w,p,bag}=shop();
  const deny=(why:RegExp)=>{
    const before=structuredClone([p.scrap,p.cores,bag]);
    expect(act(w,p.id,make)).toMatch(why);
    expect([p.scrap,p.cores,bag]).toEqual(before);
  };
  w.campaign.records={};
  deny(/Rescue/);
  w.campaign.records.harbor=record(1);
  deny(/Both/);
  w.campaign.records.harbor=record(3);
  p.cores=0;
  deny(/scrap or cores/);
  p.cores=3;
  const {x}=p;
  p.x=600;
  deny(/Workshop/);
  p.x=x;
  while(bag.items.length<BAG_SIZE)bag.items.push({...bag.items[0]!,uid:bag.nextUid++});
  deny(/bag/);
});

test('item comparison and equipment agree on each socket and the exact perk that will be replaced',()=>{
  const {w,p,bag}=shop();
  const add=(id:'box'|'mars'|'vault')=>{
    const item={...quote(w.campaign,id,'original').item,uid:bag.nextUid++};
    bag.items.push(item);
    return item;
  };
  const a=add('box'),b=add('mars'),c=add('vault');
  Object.assign(bag.worn,{module1:a.uid,module2:b.uid});
  const preview=projectGear(p,bag,w.campaign,c,'module2');
  expect(preview.current).toBe(b);
  expect(preview.after.perks).toEqual(['longline','dawnlight']);
  expect(bag.worn.module2).toBe(b.uid);
  expect(performanceOf(c,preview.after).effect).toContain('12 health');
  expect(act(w,p.id,{a:'equip',slot:'module2',uid:c.uid})).toBeNull();
  expect(p.d.perks).toEqual(preview.after.perks);
});

test('all 52 previews match the actual refit, including the temporarily empty module sockets',()=>{
  for(const mission of PLAN_IDS) for(const finish of FINISHES) {
    const {w,p,bag}=shop();
    w.campaign.records[mission]=record(3);
    const {item}=quote(w.campaign,mission,finish);
    const held=structuredClone(bag);
    const trial=projectGear(p,bag,w.campaign,item);
    expect(bag).toEqual(held);
    expect(item.uid).toBe(0);
    expect(act(w,p.id,{a:'build',mission,finish})).toBeNull();
    expect(act(w,p.id,{a:'equip',slot:trial.slot,uid:bag.items.at(-1)!.uid})).toBeNull();
    expect(p.d).toEqual(trial.after);
  }
});
