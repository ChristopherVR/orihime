import { BAG_SIZE, RARITY, baseOf, type Bag } from '../sim/items.ts';
import { FINISHES, FINISH_NAMES, PLAN_IDS, PRINTS, planCount, planRank, quote, type Finish } from '../sim/plans.ts';
import { SIGNALS, type Mission } from '../sim/rescue.ts';
import { STAGES } from '../sim/stages.ts';
import type { Campaign, Player } from '../sim/types.ts';
import type { Action } from '../sim/world.ts';
import { Armoury } from './armoury.ts';
import { PLACES, contact } from './atlas.ts';
import { sfx } from './audio.ts';
import { RARITY_COLORS } from './colors.ts';
import { button, el, glyph } from './dom.ts';
import { attributes, performanceOf, projectGear } from './gearData.ts';
import type { Icons } from './icons.ts';

const lock='M5 10H19v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3';
const check='M4 12l5 5L20 6';
const craft='M5 4h14v13H5zM8 20h8M9 11l2 2 4-5';
const pulse='M2 12h5l3-7 4 14 3-7h5';

export class WorkshopPlans {
  readonly model=new Armoury();
  private selected:Mission;
  private finish:Finish='original';
  private pending?:{uid:number,base:string,at:number};
  private made?:number;
  private readonly refresh:()=>void;
  constructor(c:Campaign,refresh:()=>void) {
    this.refresh=refresh;
    this.selected=PLAN_IDS.find(id=>planRank(c,id)) ?? 'saturn';
  }
  dispose(){ this.model.dispose(); }
  private choose(mission:Mission) {
    this.selected=mission;
    this.made=undefined;
    this.finish='original';
    sfx('ui_move',.54);
    this.refresh();
  }
  step(n:number) {
    this.choose(PLAN_IDS[(PLAN_IDS.indexOf(this.selected)+n+PLAN_IDS.length)%PLAN_IDS.length]!);
    document.querySelector<HTMLButtonElement>('[data-k="plan-'+this.selected+'"]')?.focus({focusVisible:true});
  }
  /** Local and network games both wait until the host returns the item. */
  check(bag:Bag) {
    const job=this.pending;
    if (!job)return;
    const item=bag.items.find(i=>i.uid===job.uid && i.base===job.base);
    if(item) {
      this.pending=undefined;
      if(PRINTS[this.selected].base===item.base)this.made=item.uid;
      sfx('levelup',.61);
      this.refresh();
    } else if(performance.now()-job.at>8500) {
      this.pending=undefined;
      this.refresh();
    }
  }
  page(c:Campaign,p:Player,bag:Bag,icons:Icons,act:(action:Action)=>void,inspect:(uid:number)=>void):Node[] {
    const list=el('nav','plan-index');
    list.setAttribute('aria-label','Rescue plans');
    const counter=el('div','plan-count','',el('b','','Recovered'),el('span','',planCount(c)+' / '+PLAN_IDS.length));
    const book=el('section','plan-book','',counter,list);
    for(const id of PLAN_IDS) {
      const def=PRINTS[id],rank=planRank(c,id);
      const title=baseOf(def.base).name;
      const option=button('','plan-entry',()=>this.choose(id));
      option.dataset.k='plan-'+id;
      option.setAttribute('aria-pressed',String(this.selected===id));
      const label=!rank?'No crews saved':rank===2?'Tuning available':'Plan recovered';
      option.setAttribute('aria-label',[title,label].join(' · '));
      option.classList.toggle('unbuilt',!rank);
      option.append(icons.item(quote(c,id,'original').item,p.hero,120),
        el('span','','',el('b','',title),el('small','',!rank && contact(c,id)==='hidden'?'Hidden route':PLACES[id].name)),
        glyph(!rank?lock:rank===2?pulse:check));
      if(this.selected===id) {
        option.dataset.first='';
        requestAnimationFrame(()=>{
          if(!option.isConnected)return;
          const rel=option.getBoundingClientRect(),area=list.getBoundingClientRect();
          if(rel.top<area.top || rel.bottom>area.bottom) list.scrollTop+=rel.top-area.top-(area.height-rel.height)/2;
          if(rel.left<area.left || rel.right>area.right) list.scrollLeft+=rel.left-area.left-(area.width-rel.width)/2;
        });
      }
      list.append(option);
    }

    const mission=this.selected;
    const {item,rank,cost,unlocked}=quote(c,mission,this.finish);
    const def=baseOf(item.base);
    const view=this.model.stage(item,p.hero,PLAN_IDS.indexOf(mission),PLAN_IDS.length);
    const isHidden=!rank && contact(c,mission)==='hidden';
    const canTune=rank===2;
    const tune=el('div','plan-tuning');
    const course=el('section','plan-origin','',
      el('b','',isHidden?'Uncharted signal':STAGES[mission].title),
      el('span','',!rank?'Save either crew to recover this plan.':canTune?'Both crews aboard. Select a tuning.':'Save the second crew to unlock tuning.'));
    const calls=el('div','plan-calls');
    for(const [i,call] of SIGNALS[mission].entries()) {
      const saved=!!((c.records[mission]?.signals??0)&(1<<i));
      calls.append(el('span',saved?'answered':'','',glyph(saved?check:pulse),
        document.createTextNode(isHidden?'Unknown':call.name)));
    }
    course.append(calls);
    for(const choice of FINISHES) {
      const b=button(FINISH_NAMES[choice],'',()=>{
        this.made=undefined;
        this.finish=choice;
        sfx('ui_move',.55);
        this.refresh();
      });
      b.disabled=choice!=='original' && !canTune;
      b.setAttribute('aria-pressed',String(this.finish===choice));
      if(b.disabled)b.prepend(glyph(lock));
      b.dataset.k='finish-'+choice;
      tune.append(b);
    }
    view.append(course,tune);
    const preview=projectGear(p,bag,c,item);
    const {effect,rows,power}=performanceOf(item,preview.after);
    const details=el('div','plan-info');
    if(rows.length)details.append(el('dl','rack-facts','',
      ...rows.map(([k,v])=>el('div','','',el('dt','',k),el('dd','',v)))));
    details.append(el('p','blurb',effect||def.blurb));
    const line=(name:string,value:string,hi=false)=>el('li',hi?'tuned':'','',el('span','',name),el('strong','',value));
    const affixes=el('ul','alloy-lines','',
      ...attributes(item).map(({name,value,key})=>line(name,value,this.finish!=='original'&&key===item.affixes.at(-1)?.[0])));
    if(power)details.append(el('p','plan-level',power));
    details.append(affixes);
    if(!rank) details.prepend(el('p','plan-lock','',glyph(lock),document.createTextNode('Awaiting rescue')));
    const ready=this.made && bag.items.some(i=>i.uid===this.made);
    const full=bag.items.length>=BAG_SIZE;
    const pay=p.scrap>=cost.scrap && p.cores>=cost.cores;
    const build=button(ready?'View in loadout':this.pending?'Building…':full?'Bag full':!unlocked?'Locked':pay?'Build':'Need materials','main',()=>{
      if(ready)return inspect(this.made!);
      if(this.pending)return;
      this.pending={uid:bag.nextUid,base:item.base,at:performance.now()};
      act({a:'build',mission,finish:this.finish});
      this.refresh();
    });
    build.disabled=!ready && (!pay||!unlocked||full||!!this.pending);
    build.dataset.k='assemble';
    if(!ready && !build.disabled)build.prepend(glyph(craft));
    const bill=el('div','plan-bill','',
      el('span',p.scrap<cost.scrap?'short':'','',el('b','',String(cost.scrap)),document.createTextNode(' scrap')),
      ...(cost.cores?[el('span',p.cores<cost.cores?'short':'','',el('b','',String(cost.cores)),document.createTextNode(cost.cores===1?' core':' cores'))]:[]));
    const actions=el('div','plan-foot','',ready?el('strong','built','',glyph(check),document.createTextNode('In your bag')):bill,build);
    if(full && !ready)actions.append(button('Open bag','',()=>inspect(bag.worn.weapon)));
    const info=el('section','plan-data','',el('div','plan-title','',
      el('span','',RARITY[item.rarity]+' · Level '+item.level),
      el('h2','',def.name)),
      details,actions);
    info.style.setProperty('--r',RARITY_COLORS[item.rarity]!);
    info.classList.toggle('complete',!!ready);
    return [book,view,info];
  }
}
