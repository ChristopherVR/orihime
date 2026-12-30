import { GUNS, PLAYER, WEAPONS } from '../sim/data.ts';
import { DT, type Campaign, type Player } from '../sim/types.ts';
import { AFFIXES, affixValue, baseOf, derive, itemPower, type Bag, type Derived, type Item, type Perk, type WornSlot } from '../sim/items.ts';

/** Hero and suit bonuses already apply here. Target armour, states such as
 * stagger, random critical hits and the damage cap only apply on impact. */
const number = (n:number) => String(Math.round(n*10)/10);
const seconds = (ticks:number) => Number((ticks*DT).toFixed(2))+' s';
const percent = (n:number) => number(n*100)+'%';
export function slotFor(bag:Bag,item:Item,choice?:WornSlot):WornSlot {
  const type=baseOf(item.base).slot;
  if(type!=='module') return type;
  const pair=['module1','module2'] as const;
  return pair.find(s=>bag.worn[s]===item.uid) ?? pair.find(s=>!bag.worn[s])
    ?? (choice==='module2'?'module2':'module1');
}

export function projectGear(p:Pick<Player,'hero'|'stats'>,bag:Bag,c:Campaign,item:Item,choice?:WornSlot) {
  // A workshop quote has uid 0. That value means "empty slot" in a bag.
  // Give only the projected copy its future id before doing socket lookup.
  const owned=item.uid!==0;
  const trial=owned ? item : {...item,uid:bag.nextUid};
  const slot=slotFor(bag,trial,choice);
  const current=bag.items.find(i=>i.uid===bag.worn[slot]);
  const worn=current?.uid===trial.uid;
  const next=worn?bag:{...bag,items:owned?bag.items:[...bag.items,trial],worn:{...bag.worn,[slot]:trial.uid}};
  return {slot,current,worn,after:derive(p.hero,p.stats,next,'foot',c)};
}

/** Combine rolled and built-in modifiers to show what an item actually adds. */
export function attributes(i:Item) {
  type Key=Item['affixes'][number][0];
  const modifiers=new Map(Object.entries(baseOf(i.base).bonus) as [Key,number][]);
  for(const a of i.affixes)modifiers.set(a[0],(modifiers.get(a[0])??0)+affixValue(a,i));
  return Array.from(modifiers,([key,v])=>({key,name:AFFIXES[key].name,value:(v>0?'+':'')+percent(v)}));
}

const perks: Record<Perk,(stats:Derived)=>string> = {
  riposte: d=>`Parry a melee attack to strike back for ${number(38*d.melee)} damage.`,
  longline: ()=> 'A linked thread reaches 40% farther and deals 40% more damage.',
  dawnlight: ()=> 'A successful parry restores 12 health.',
  ricochet: ()=> 'Shots bounce to a nearby enemy for 70% of their damage.',
  coldgun: ()=> 'The cooling jacket vents heat twice as fast.',
  laststand: ()=> 'Once per rest, survive a fatal blow with 30% health.',
  phase: ()=> 'Stay invulnerable for an extra tenth of a second when you roll.',
  magnet: ()=> 'Pick up salvage from three times as far away.',
  medic: d=>`Repairing also restores ${number(28*d.heal)} health to nearby allies.`,
};
export function performanceOf(i:Item,d:Derived) {
  const b=baseOf(i.base);
  type Line=[key:string,value:string];
  const rows:Line[]=[];
  const extra:Line[]=[];
  if(b.weapon) {
    const {light,heavy}=WEAPONS[b.weapon];
    rows.push(['Light chain',light.map(hit=>number(hit.damage*d.melee)).join(' › ')],
      ['Heavy',number(heavy.damage*d.melee)]);
    extra.push(['Chain stamina',String(light.reduce((s,m)=>s+m.stamina,0))],
      ['Heavy stamina',String(heavy.stamina)],
      ['Heavy windup',seconds(heavy.windup)],
      ['Heavy stagger',number(heavy.poise*d.poise)]);
  } else if(b.gun) {
    const gun=GUNS[b.gun];
    rows.push([gun.pierce?'Piercing shot':'Shot damage',number(gun.damage*d.gun)+(gun.count>1?' × '+gun.count:'')],
              ['Shots per sec',number(1/(gun.cool*DT))]);
    extra.push(['Heat per shot',number(gun.heat)],['Cooling per sec',number(PLAYER.cooling*(d.perks.includes('coldgun')?2:1))],
      ['Refire time',seconds(gun.cool)],['Stagger per hit',number(gun.poise*d.poise)]);
  } else if(b.slot==='suit') {
    rows.push(['Health',String(d.maxHp)],['Resist',percent(d.armor)]);
    extra.push(['Speed',number(d.speed)],['Roll stamina',number(PLAYER.dodge.stamina*d.roll)]);
  }
  const bonus=itemPower(i);
  let power='';
  if(bonus>0) {
    if(b.weapon || b.gun) power=`+${percent(bonus)} ${b.weapon?'melee':'gun'} damage from level and quality`;
    if(b.slot==='suit') power=`+${percent(bonus*.25)} health and +${percent(bonus*.12)} resistance from level and quality`;
  }
  return {rows,extra,power,effect:b.perk?perks[b.perk](d):''};
}
