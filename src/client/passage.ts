import {
  atBrake, canMend, ESCORT, PASSAGE_HEALTH, pointsFree, RAIL, railBeat, railTask, repairWindow, shielding, tenderY,
  type Passage, type PassageId, type Runner,
} from '../sim/passage.ts';
import { Btn, type PlayerInput } from '../sim/types.ts';
import { clamp } from '../sim/math.ts';
import { HEROES } from '../sim/items.ts';
import { RADIO, type RadioId } from '../story/radio.ts';
import { castOf } from '../story/cast.ts';
import { radioLine } from '../story/voice.ts';
import { hush, hushWhileAway, preload, sfx, speak } from './audio.ts';
import { codesOf, keyFor, label, type ActionId, type Device } from './bindings.ts';
import { el, glyph } from './dom.ts';
import { read, setUiOpen, type padEdges } from './input.ts';
import { subtitles } from './presentation.ts';
import type { Local, Session, View } from './session.ts';
import { crossingSet } from './three/crossing.ts';
import type { Screen } from './three/screen.ts';

const names=['Release the brake','Free Vane','Throw the points'];
const tasks=['Front brake','Rear winch','Junction'];
const pause='M7 5v14M17 5v14';
const idle={mx:0,my:0,ax:0,ay:0,buttons:0};
const ground=()=>({x:0,y:0});
const number=(i:number)=>String(i).padStart(2,'0');
const put=(e:HTMLElement,text:string)=>{if(e.textContent!==text)e.textContent=text;};
const set=(e:HTMLElement,cls:string,on:boolean)=>e.classList.toggle(cls,on);
const pos=(e:HTMLElement,x:number,y:number)=>{e.style.left=x+'%';e.style.top=y+'%';};
const blank=()=>el('i');

/** One local thumb drives the ship, the other has three independently
 * captured actions. Releases outside the control cannot leave a button on. */
class DeckTouch {
  private readonly handle=el('b');
  private readonly stick=el('div','passage-stick','',this.handle);
  private readonly buttons=Array.from({length:3},()=>el('button'));
  private mx=0;
  private my=0;
  private held=new Map<number,number>();
  readonly root=el('div','passage-touch','',this.stick,el('div','passage-keys','',...this.buttons));
  constructor(){
    let finger=-1;
    const aim=(e:PointerEvent)=>{
      if(finger!==e.pointerId)return;
      const r=this.stick.getBoundingClientRect(), d=r.width*.39;
      const x=(e.clientX-r.x-r.width/2)/d,y=(e.clientY-r.y-r.height/2)/d;
      const m=Math.max(1,Math.hypot(x,y));
      this.mx=x/m;this.my=y/m;
      this.handle.style.transform=`translate(${this.mx*d}px,${this.my*d}px)`;
    };
    this.stick.onpointerdown=e=>{
      finger=e.pointerId;
      this.stick.setPointerCapture(finger);
      aim(e);
    };
    this.stick.onpointermove=aim;
    this.stick.onlostpointercapture=e=>{
      if(finger!==e.pointerId)return;
      finger=-1;this.mx=this.my=0;
      this.handle.style.transform='';
    };
    this.buttons.forEach((b,i)=>{
      b.onpointerdown=e=>{
        b.setPointerCapture(e.pointerId);
        this.held.set(e.pointerId,[Btn.Interact,Btn.Dodge,Btn.Attack][i]!);
        set(b,'pressed',true);
      };
      b.onlostpointercapture=e=>{set(b,'pressed',false);this.held.delete(e.pointerId);};
    });
  }
  reset(rail:boolean){
    this.mx=this.my=0;
    this.handle.style.transform='';
    this.held.clear();
    this.buttons.forEach((b,i)=>{
      put(b,(rail?['Hold','Jump','Slash']:['Mend','Shield','Fire'])[i]!);
      set(b,'pressed',false);
    });
  }
  sample():Omit<PlayerInput,'seq'>{
    let buttons=0;
    for(const b of this.held.values())buttons|=b;
    return {buttons,mx:this.mx,my:this.my,ax:0,ay:0};
  }
}

/** The prompt follows the nearest relevant control, independently of the
 * subtitle clock. The route diagram doubles as the signal on the roof. */
export class PassagePlayer {
  private readonly where=el('small');
  private readonly goal=el('h1');
  private readonly detail=el('p');
  private readonly stand=el('div','passage-goal','',this.where,this.goal,this.detail);
  private readonly gauge=Array.from({length:PASSAGE_HEALTH},blank);
  private readonly who=el('b');
  private readonly spare=el('small');
  private readonly fuel=el('div','passage-fuel','',this.who,el('div','','',...this.gauge),this.spare);
  private readonly top=el('div','passage-strip');
  private readonly cart=el('i','mover');
  private readonly vane=el('i','wingmate');
  private readonly objective=el('i','winch');
  private readonly tip=el('strong');
  private readonly keys=el('div','passage-bindings');
  private readonly bottom=el('div','passage-help','',this.tip,this.keys);
  private readonly words=el('p','subtitle');
  private readonly touch=new DeckTouch();
  private readonly progress=el('i');
  private readonly pinName=el('span');
  private readonly pin=el('div','passage-pin','',this.pinName,el('div','','',this.progress),glyph('M5 7l7 7 7-7'));
  private readonly badges=Array.from({length:4},()=>el('b','passage-unit'));
  private readonly partner=el('b','passage-unit vane','Vane');
  private readonly timing=el('div','passage-signal','',el('i'),el('i'));
  private readonly waves=Array.from({length:3},(_,i)=>el('i','',number(i+1)));
  private readonly menu=el('button','passage-menu','',glyph(pause));
  private readonly resume=el('button','','Resume');
  private readonly assist=el('button','','Hand over to crew');
  private readonly exit=el('button','','Leave game');
  private readonly rules=el('p');
  private readonly title=el('h2');
  private readonly dialog=el('div','passage-pause','',el('article','','',
    el('small','','Orihime   /   Operations'),this.title,this.rules,this.resume,this.assist,this.exit));
  private readonly root=el('section','passage-game','',
    this.stand,this.top,this.fuel,this.pin,...this.badges,this.partner,this.menu,this.words,this.bottom,this.touch.root,this.dialog);
  private readonly screen:Screen;
  private set?:ReturnType<typeof crossingSet>;
  private route:PassageId|null=null;
  private device:Device='keys';
  private online=false;
  private panel=0;
  private prev?:Passage;
  private said=new Set<RadioId>();
  private until=0;
  private hurt=-500;
  private focusIndex=0;
  private assistRequested=false;
  onSkip:(id:PassageId)=>void=()=>{};
  onLeave:()=>void=()=>{};
  constructor(host:HTMLElement,screen:Screen){
    this.screen=screen;
    this.root.hidden=this.dialog.hidden=true;
    this.menu.setAttribute('aria-label','Mission menu');
    this.dialog.setAttribute('role','dialog');
    this.dialog.setAttribute('aria-modal','true');
    this.dialog.setAttribute('aria-label','Mission menu');
    this.goal.setAttribute('aria-live','polite');
    this.menu.onclick=()=>this.pause();
    this.resume.onclick=()=>this.pause(false);
    this.assist.onclick=()=>{
      if(this.panel!==2){
        this.panel=2;
        put(this.rules,this.rail?'The crew will finish the rescue. You’ll meet Vane at Melas station.':
          'The crew will bring the ferry through. Only batteries already saved will reach Pluto.');
        put(this.assist,this.online?'Vote to hand over':'Confirm handover');
        this.select(1);
      }else if(this.route){
        this.assistRequested=true;
        this.onSkip(this.route);
        this.pause(false);
      }
    };
    this.exit.onclick=()=>{
      if(this.panel!==3){
        this.panel=3;
        put(this.rules,'Leave this mission and return to the menu?');
        put(this.exit,'Confirm departure');
        this.select(2);
      }else {this.pause(false);this.onLeave();}
    };
    host.append(this.root);
  }

  get playing(){return this.route;}
  get paused(){return this.panel!==0;}
  private get rail(){return this.route==='redRun';}
  private keyName(action:ActionId){
    if(this.device==='touch')return action==='interact'?this.rail?'Hold':'Mend':action==='dodge'?this.rail?'Jump':'Shield':'Attack';
    if(this.device.startsWith('pad')&&(action==='left'||action==='right'||action==='up'))return 'Stick';
    const key=codesOf(this.device,action);
    if(action==='attack'&&key[0]?.startsWith('Mouse')&&key[1])return label(key[1]);
    return keyFor(this.device,action);
  }
  private bind(label:string,action:ActionId){
    return el('span','','',el('kbd','',this.keyName(action)),document.createTextNode(label));
  }
  play(p:Passage,s:Session){
    this.route=p.kind;this.prev=undefined;
    this.online=s.online;
    this.device=s.locals[0]?.device??'keys';
    this.until=0;this.hurt=-500;this.said.clear();
    this.assistRequested=false;
    this.root.hidden=false;this.dialog.hidden=this.words.hidden=true;
    this.root.dataset.route=p.kind;
    this.touch.root.hidden=!s.locals.some(l=>l.device==='touch');
    this.touch.reset(this.rail);
    set(this.root,'thumbs-on',!this.touch.root.hidden);
    put(this.exit,s.chapter?'Leave chapter':'Return to title');
    this.exit.dataset.normal=this.exit.textContent;
    this.top.replaceChildren(...(this.rail?[...Array.from({length:4},blank),this.cart,this.vane,this.objective,this.timing]:this.waves));
    const move=this.device.startsWith('pad')?'Stick':this.rail?this.keyName('left')+' '+this.keyName('right'):
      (['up','left','down','right'] as const).map(a=>this.keyName(a)).join(' ');
    this.keys.replaceChildren(el('span','','',el('kbd','',move),document.createTextNode(this.rail?'Run':'Fly')),
      this.bind(this.rail?'Jump':'Shield','dodge'),this.bind(this.rail?'Slash':'Fire','attack'),this.bind(this.rail?'Hold to use':'Mend','interact'));
    this.set=crossingSet(p);
    preload(['catch','rap','reply_rap','winch','swing_light','hit','parry','shoot_wing','hull','rock_break','support','door','ratchet','evade_cue']);
  }
  stop(){
    if(!this.route)return;
    if(this.paused)this.pause(false);
    this.route=null;
    this.root.hidden=true;
    this.set?.set.dispose();
    this.set=undefined;
    this.prev=undefined;
    hush();
  }
  private select(index:number) {
    this.focusIndex=(index+3)%3;
    [this.resume,this.assist,this.exit][this.focusIndex]!.focus({preventScroll:true});
  }
  pause(on=!this.paused){
    if(!this.route)return;
    this.panel=Number(on);
    this.dialog.hidden=!on;
    this.touch.reset(this.rail);
    setUiOpen(on);
    if(!this.online)hushWhileAway(on||document.hidden);
    if(on){
      put(this.title,this.online?'Crew still in action':'Mission paused');
      put(this.rules,this.rail?'Jump the couplings. Cut down the red drones and hold the brass wheel. At the junction listen for two knocks before you throw the points.':
        'Shoot red rockets. A blue ring needs your shield. Fly beside the ferry and hold Mend to transfer power. Keep five or six sections lit to save a cell for Pluto.');
      put(this.assist,'Hand over to crew');
      put(this.exit,this.exit.dataset.normal!);
      this.select(0);
    }else (document.activeElement as HTMLElement|null)?.blur();
  }
  key(e:KeyboardEvent){
    if(e.code==='Escape'){e.preventDefault();this.pause();return;}
    if(!this.paused)return;
    if(e.code==='ArrowDown'||e.code==='ArrowUp'||e.code==='Tab'){
      e.preventDefault();this.select(this.focusIndex+(e.code==='ArrowUp'||e.shiftKey?-1:1));
    }
  }
  pad(e:ReturnType<typeof padEdges>){
    if(e.menu||this.paused&&e.back)return this.pause();
    if(!this.paused)return;
    if(e.up||e.down)this.select(this.focusIndex+(e.up?-1:1));
    if(e.ok)[this.resume,this.assist,this.exit][this.focusIndex]!.click();
  }
  read(l:Local){
    if(this.paused)return idle;
    return l.device==='touch'?this.touch.sample():read(l.device,idlePosition,ground);
  }
  private say(id:RadioId,time:number){
    if(this.said.has(id)||time<this.until)return;
    this.said.add(id);
    const l=RADIO[id][0]!;
    speak(radioLine(id,0));
    this.words.replaceChildren(el('b','',castOf(l.who).name),l.text);
    this.words.hidden=subtitles==='Off';
    set(this.words,'larger',subtitles==='Large');
    this.until=time+(id==='brakeOff'?83:198);
  }
  private sound(p:Passage,rank:number) {
    const old=this.prev;
    if(!old)return;
    if(old.time===p.time)return;
    if(p.time>=this.until)this.words.hidden=true;
    if(p.phase===3&&old.phase!==3)sfx('support',.75);
    if(p.lastHit!==old.lastHit){sfx(this.rail?'hit':'hull',.58);this.hurt=p.time;}
    if(p.lastBlock!==old.lastBlock)sfx('rock_break',.49);
    if(p.restarts!==old.restarts)sfx('door',.56);
    if(p.phase!==old.phase&&!p.complete)sfx(this.rail?'ratchet':'catch',.68);
    if(p.progress&&!old.progress)sfx(this.rail?'lever':'winch',.42);
    for(const u of p.crew){
      const then=old.crew.find(a=>u.id===a.id);
      if(!then)continue;
      if(u.guard>then.guard)sfx('parry',.52);
      if(u.leap>then.leap)sfx('dodge',.51);
      if(u.swing>then.swing)sfx('swing_light',.51);
      if(u.fired>then.fired)sfx('shoot_wing',.39);
    }
    if(this.rail){
      if(p.phase===1){
        if(p.age<70)this.say('brakeOff',p.time);
        else if(p.age>84)this.say('pinned',p.time);
      }
      if(p.phase===2&&p.age<130)this.say('doubleKnock',p.time);
      const beat=railBeat(p),prior=railBeat(old);
      if(beat>=0){
        const cycle=prior<0||prior>beat;
        if(beat<RAIL.second&&cycle)sfx('rap',.81);
        if(beat>=RAIL.second&&(cycle||prior<RAIL.second))sfx('reply_rap',.85);
      }
    }else{
      if(p.heat>old.heat&&old.restarts===p.restarts)sfx('heal',.62);
      if(p.heat<5&&p.phase<3)this.say(repairWindow(p,rank)>69?'screenRepair':'screenHits',p.time);
      if(p.enemies.some(q=>q.type==='flare'&&q.id>old.serial))sfx('evade_cue',.57,.54);
    }
  }
  private train(p:Passage,u:Runner){
    const task=railTask(p);
    put(this.where,'Mars    /    The East Line    ' + number(Math.min(3,p.phase+1))+' / 03');
    put(this.who,HEROES[u.hero].name);
    put(this.spare,u.hp?'Roof detail':'Rejoining…');
    put(this.goal,names[p.phase]??'Line clear');
    const front=task.x>u.x,near=atBrake(p,u);
    const gap=RAIL.gaps.find(x=>(x-u.x)*(front?1:-1)>0&&Math.abs(x-u.x)<178);
    const beat=railBeat(p);
    this.timing.hidden=beat<0;
    [...this.timing.children].forEach((m,i)=>m.classList.toggle('ring',beat>=i*RAIL.second&&beat<i*RAIL.second+21));
    const text=p.phase===0?'Get to the first car':p.phase===1?'Lift the spar at the rear':'Wait for Vane’s second knock';
    put(this.detail,p.complete?'All 76 passengers aboard':text);
    const hold=this.device==='touch'?'Hold':'Hold '+this.keyName('interact');
    const cue=this.device==='touch'?'Jump':this.keyName('dodge')+'  ·  Jump';
    put(this.tip,p.complete?'Melas station ahead':near?!pointsFree(p)?beat<0?'Wait for Vane':'One knock…':hold+'  ·  '+tasks[p.phase]:
      gap&&!u.leap?cue+' the gap':p.enemies.some(q=>!q.hit&&Math.abs(q.x-u.x)<260)?'Slash the approaching drone':front?'Run to the right   →':'←   Run back to Vane');
    this.cart.style.left=100*u.x/RAIL.length+'%';
    this.vane.style.left=100*p.vaneX/RAIL.length+'%';
    this.objective.style.left=100*task.x/RAIL.length+'%';
    const pt=this.set!.point(task.x,143);
    const x=clamp(pt.x,9,91);
    pos(this.pin,x,clamp(pt.y,29,57));
    this.progress.style.width=p.progress/task.hold*100+'%';
    put(this.pinName,(x>pt.x?'‹  ':'')+tasks[Math.min(p.phase,2)]+(x<pt.x?'  ›':''));
    set(this.pin,'ready',near&&pointsFree(p));
  }
  private flight(p:Passage,u:Runner,rank:number) {
    const repair=canMend(p,u);
    const rest=repairWindow(p,rank)>85&&!p.enemies.some(q=>q.type!=='shot'&&!q.hit);
    put(this.where,'Jupiter    /    Battery   '+number(Math.min(3,p.phase+1))+' / 03');
    put(this.goal,p.complete?'Ferry clear':rest&&p.heat<ESCORT.safe?'Restore power':'Protect the ferry');
    put(this.who,'Ferry   07');
    put(this.spare,p.saves+' / 3 cells saved');
    put(this.detail,p.complete?'On course for Pluto':rest&&p.heat<ESCORT.safe?'The gate needs four lit sections':
      shielding(u)?'Shield active':u.guard?'Shield ready in '+(u.guard/60).toFixed(1)+' s':'Shield ready');
    this.waves.forEach((b,i)=>{set(b,'lit',p.phase>i);set(b,'now',p.phase===i);});
    const blue=p.enemies.some(q=>q.type==='flare'&&!q.hit);
    put(this.tip,p.complete?'All 89 aboard':p.heat<6&&repair?'Hold '+(this.device==='touch'?'Mend':this.keyName('interact'))+' to transfer power':
      rest&&p.heat<6?'Fly left to repair the ferry':blue?'Shield the blue ring':'Fire down the red rockets');
    const pt=this.set!.point(ESCORT.ferry,tenderY(p)+69);
    pos(this.pin,clamp(pt.x,9,91),pt.y);
    put(this.pinName,p.heat<6?repair?'Transfer':'Mend':'Ferry 07');
    this.progress.style.width=(p.heat===6?100:p.progress*100/ESCORT.recharge)+'%';
    set(this.pin,'ready',repair&&p.heat<6);
  }
  update(dt:number,v:View,local:Local[]){
    const p=v.scene?.passage;
    if(!p||!this.set)return;
    const u=p.crew.find(a=>a.id===local[0]?.pid)??p.crew[0];
    this.set.render(this.screen,p,this.paused&&!this.online?0:dt);
    if(!u)return;
    const rank=v.campaign.difficulty;
    this.sound(p,rank);
    if(this.rail)this.train(p,u);
    else this.flight(p,u,rank);
    if(this.assistRequested)put(this.tip,'Handover requested   ·   '+v.scene!.ready.length+' / '+v.players.length);
    this.pin.hidden=!!p.complete;
    const hp=this.rail?u.hp:p.heat;
    this.gauge.forEach((g,i)=>set(g,'lit',i<hp));
    set(this.root,'hurt',p.time-this.hurt<25);
    set(this.fuel,'low',hp<3);
    this.badges.forEach((el,i)=>{
      const member=p.crew[i];
      el.hidden=!member;
      if(!member)return;
      const pt=this.set!.point(member.x,member.y+(this.rail?144:49),22);
      pos(el,clamp(pt.x,4,96),pt.y);
      put(el,member.id===u.id&&p.crew.length===1?'You':HEROES[member.hero].name);
    });
    const pt=this.set.point(p.vaneX,p.vaneY+(this.rail?143:67));
    this.partner.hidden=pt.x<6||pt.x>94||p.complete>0;
    pos(this.partner,pt.x,pt.y);
    set(this.root,'success',!!p.complete);
    this.prev=p;
  }
}
const idlePosition={x:0,y:0};
