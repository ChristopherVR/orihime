import { baseOf, HEROES, HERO_IDS, starterBag, type Bag } from '../sim/items.ts';
import type { HeroId, Player } from '../sim/types.ts';
import { CAST } from '../story/cast.ts';
import { developing, PaintedPortrait, warmPortrait } from './portraits.ts';
import { calm } from './presentation.ts';
import { sfx } from './audio.ts';
import { slotColor } from './colors.ts';
import { el, glyph } from './dom.ts';
import { moveFocus, pressFocused } from './focus.ts';
import type { Icons } from './icons.ts';
import { padEdges, pads, setUiOpen } from './input.ts';
import { fits, Showcase, type Fit } from './three/showcase.ts';
import type { Screen } from './three/screen.ts';

const zoom = 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M16 16l5 5M7.5 10.5h6';
const insignia = {
  kaito:'M3 21l4-4 M4 13l7 7 M8 12L18 3l3-1-1 4-9 9 M12 5l2 2 M17 10l2 2',
  mira:'M5 17L17 5M6 20l-2-2a2 2 0 0 1 0-3l8-8a5 5 0 0 1 7-5l-4 4 3 3 4-4a5 5 0 0 1-5 7l-8 8a2 2 0 0 1-3 0Z',
  juno:'M2 9l9-5 10 5-9 11L2 9zM3 10l9 3 9-3M12 4v9',
  reyes:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
};
const special = {
  kaito:'Line up targets and fire through the whole formation.',
  mira:'Break a crowd with a shockwave that expands in every direction.',
  juno:'Launch six homing missiles in a fan.',
  reyes:'Deploy a healing field for six seconds. Allies can share it.',
};
const symbol = 'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z';
const control = (label:string, path:string, run:()=>void, cls='') => {
  const b = el('button',cls,'',glyph(path),el('span','',label));
  b.type='button';
  b.setAttribute('aria-label',label);
  b.title=label;
  b.onclick=run;
  return b;
};
export const inspect = (onOpen:()=>void, caption='Inspect') =>
  control(caption,'M12 2l9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10',onOpen,'inspect');

type Context = { choose:(hero:HeroId)=>void } | { player:Player; bag:Bag; preview?:boolean };
const navigation: Record<string,'up'|'down'|'left'|'right'> = { ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down' };

/** Full-screen, modeless to the network. Inspecting a live loadout keeps the
 * existing pause owner and controller, and never changes the equipment. */
export class OfficerFile {
  private readonly root = el('dialog','officer-file');
  private readonly picture = new PaintedPortrait();
  private readonly hint = el('span','','Drag to rotate');
  private readonly lens = el('div','file-lens','',this.picture.sheet);
  private inStudio = false;
  private time = 0;
  private readonly identity = el('div','file-id');
  private readonly talents = el('div','file-skills');
  private readonly stats = el('div','file-stats');
  private readonly equipment = el('div','file-equipment');
  private readonly cast = el('div','file-roster');
  private readonly number = el('span','file-number');
  private readonly accept = el('button','file-select');
  private readonly rotate = control('Rotate','M5 16C-2 12 3 7 12 7s14 5 7 9M9 14l-4 2 1 4',()=>this.spin());
  private readonly pose = control('Salute',symbol,()=>this.live()?.perform(),'file-action');
  private readonly wardrobe = fits.map(fit => {
    const b=el('button','',fit);
    b.onclick=() => this.dress(fit);
    return b;
  });
  private scene: Showcase | null = null;
  private context: Context | null = null;
  private id: HeroId = 'kaito';
  private mode: Fit = 'Portrait';
  private drag: {id:number; x:number; y:number} | null = null;

  constructor(icons:Icons) {
    const back = control('Back','M20 12H4m7-7-7 7 7 7',()=>this.close(),'file-back');
    this.cast.append(...HERO_IDS.map(id => {
      const b = el('button','', '', icons.bust(id), el('span','',HEROES[id].name));
      b.onclick=()=>this.select(id);
      b.title = CAST[id].name;
      return b;
    }));
    this.accept.onclick = () => {
      const c=this.context;
      this.close();
      if (c && 'choose' in c) c.choose(this.id);
    };
    const controls = el('div','file-tools','', this.rotate,
      control('Zoom in',zoom+'M10.5 7.5v6',()=>this.live()?.magnify(1.17)),
      control('Zoom out',zoom,()=>this.live()?.magnify(1/1.17)),
      control('Reset view','M3 4v6h6M3 10a9 9 0 1 1 2 8',()=>this.reset()));
    const costumes = el('div','file-looks','',...this.wardrobe);
    const hint = el('div','file-hint','',glyph('M2 12h20M6 8l-4 4 4 4M18 8l4 4-4 4'),this.hint);
    this.lens.setAttribute('aria-label','3D character. Drag to rotate or use Q and E.');
    this.root.append(
      el('header','file-rail','',back,el('div','','Flight roster',this.number)),
      el('div','file-stage','',this.lens,controls,hint,el('div','file-camera','',costumes,this.pose)),
      el('section','file-body','', this.identity, this.stats, this.talents, this.equipment, this.cast, this.accept),
    );
    this.root.setAttribute('aria-label','Officer file');
    this.root.addEventListener('cancel',e => { e.preventDefault();this.close(); });
    this.lens.onpointerdown = e => {
      if (!e.isPrimary) return;
      this.lens.setPointerCapture(e.pointerId);
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    };
    this.lens.onpointermove = e => {
      const d=this.drag;
      if (!d || d.id!==e.pointerId) return;
      const scale=5/Math.max(320,this.lens.offsetWidth);
      this.live()?.turn((e.clientX-d.x)*scale,(e.clientY-d.y)*scale*.56);
      d.x=e.clientX; d.y=e.clientY;
    };
    this.lens.onlostpointercapture = () => { this.drag=null; };
    this.lens.addEventListener('wheel',e => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      this.live()?.magnify(Math.exp(-e.deltaY*.001));
    },{passive:false});
    window.addEventListener('keydown',e => {
      if (!this.root.open || e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopImmediatePropagation();
      const arrow=navigation[e.code];
      if (arrow) moveFocus(this.root,arrow);
      else if (e.code==='Escape') this.close();
      else if (e.code==='KeyQ' || e.code==='KeyE') this.live()?.turn(e.code==='KeyE'?.16:-.16);
      else if (e.code==='Equal' || e.code==='Minus') this.live()?.magnify(e.code==='Equal'?1.13:1/1.13);
      else if (e.code==='KeyR') this.reset();
      else if (e.code==='PageUp' || e.code==='PageDown') this.cycle(e.code==='PageUp'?-1:1);
      else if (/^Digit[1-4]$/.test(e.code)) this.dress(fits[Number(e.code.slice(5))-1]!);
      else return;
      e.preventDefault();
    },true);
    document.body.append(this.root);
  }
  get open() { return this.root.open; }
  show(id:HeroId, ctx:Context) {
    if (this.open) return;
    this.scene = new Showcase();
    this.context=ctx;
    this.cast.hidden=!('choose' in ctx);
    this.mode=this.cast.hidden?'Field kit':'Portrait';
    setUiOpen(true);
    this.select(id);
    this.root.showModal();
    this.accept.focus({preventScroll:true});
    this.root.scrollTop=0;
    sfx('ui_ok',.58);
  }
  close() {
    if (!this.open) return;
    this.drag = null;
    this.root.close();
    this.scene?.dispose();
    this.scene=null;
    setUiOpen(this.cast.hidden === true);
    this.context=null;
    sfx('ui_move',.27);
  }
  private select(id:HeroId) {
    const ctx=this.context!;
    this.id=id;
    warmPortrait(id);
    const h=HEROES[id];
    this.root.dataset.officer = id;
    const index=HERO_IDS.indexOf(id);
    this.number.textContent=`0${index+1} / 04`;
    const [trait,ability] = h.passive.split(': ');
    const stats='player' in ctx?ctx.player.d:null;
    const stat=(name:string,n:number)=>el('div','', '', el('small','',name),el('strong','',String(Math.round(n))));
    this.identity.replaceChildren(el('p','', '',glyph(insignia[id]),el('span','',h.title)),el('h1','',CAST[id].name));
    this.talents.replaceChildren(
      el('article','','',glyph(symbol),el('div','','',el('b','',h.special),el('p','',special[id]))),
      el('article','','',glyph('M12 2L3 6v6q1 6 9 10 8-4 9-10V6l-9-4M8 12l3 3 5-6'),el('div','','',el('b','',trait),el('p','',ability![0]!.toUpperCase()+ability!.slice(1)))),
    );
    this.stats.replaceChildren(stat('Health',stats?.maxHp??h.hp),stat('Stamina',stats?.maxStamina??h.stamina),stat('Speed',stats?.speed??h.speed));
    this.stats.setAttribute('aria-label',stats?'Current stats':'Base stats');
    this.cast.querySelectorAll('button').forEach((b,i)=> b.setAttribute('aria-pressed',String(i===index)));
    this.accept.replaceChildren(el('span','','choose' in ctx?'Select '+h.name:'Return to loadout'),glyph('M3 12h18m-7-7 7 7-7 7'));
    this.dress(this.mode);
  }
  private dress(mode: Fit) {
    this.mode=mode;
    this.inStudio=mode!=='Portrait';
    this.time=0;
    const ctx=this.context!;
    const bag='bag' in ctx ? ctx.bag : starterBag(this.id);
    const equipped=(slot:'weapon'|'sidearm'|'suit')=>bag.items.find(i=>i.uid===bag.worn[slot]);
    this.equipment.replaceChildren(el('small','','bag' in ctx ? ctx.preview ? 'Preview' : 'Equipped' : 'Starting kit'),
      ...(['weapon','sidearm','suit'] as const).map(k=>{
        const i=equipped(k);
        return el('span','', i?baseOf(i.base).name+(i.plus?' +'+i.plus:''):'Empty');
      }));
    this.wardrobe.forEach((b,i)=>b.setAttribute('aria-pressed',String(fits[i]===mode)));
    const label=mode==='Field kit'?'Attack':'Salute';
    this.pose.setAttribute('aria-label',this.pose.title=label);
    this.pose.lastElementChild!.textContent=label;
    this.scene!.load(this.id,mode,bag,'player' in ctx?slotColor(ctx.player.slot):undefined);
    if (this.open) sfx('ui_move',.42);
  }
  private live() { this.inStudio=true; return this.scene; }
  private reset() {
    this.scene?.reset();
    this.inStudio=this.mode!=='Portrait';
  }
  private spin() { const scene=this.live(); if(scene) scene.auto=!scene.auto; }
  private cycle(delta:number) {
    if (this.cast.hidden) this.dress(fits[(fits.indexOf(this.mode)+delta+fits.length)%fits.length]!);
    else this.select(HERO_IDS[(HERO_IDS.indexOf(this.id)+delta+HERO_IDS.length)%HERO_IDS.length]!);
  }
  draw(screen:Screen, dt:number) {
    for (const p of pads()) {
      const e=padEdges(p.index);
      if (e.back || e.menu) { this.close(); return; }
      if (e.prev || e.next) this.cycle(e.prev?-1:1);
      if (e.alt) this.live()?.perform();
      if (e.left || e.right || e.up || e.down) moveFocus(this.root,e.left?'left':e.right?'right':e.up?'up':'down');
      if (Math.hypot(e.lookX,e.lookY)>.22) this.live()?.turn(e.lookX*dt*2.7,e.lookY*dt*1.4);
      if (e.ok) pressFocused();
    }
    if (!this.scene) return;
    this.time+=dt;
    const painted=!this.inStudio && this.picture.show(this.id,!calm && (this.time+1.32)%4.31<.117,0);
    if (!painted) this.picture.hide();
    const hint=painted?'Drag for 3D view':'Drag to rotate';
    this.scene.art=painted || (!this.inStudio && developing(this.id));
    if (hint!==this.hint.textContent) {
      this.hint.textContent=hint;
      this.lens.setAttribute('aria-label',painted?'Illustration. Drag or use Q and E for the 3D model.':'3D character. Drag to rotate or use Q and E.');
    }
    const state=String(this.scene.auto);
    if (this.rotate.getAttribute('aria-pressed')!==state) this.rotate.setAttribute('aria-pressed',state);
    this.scene.draw(screen,dt,this.lens.getBoundingClientRect());
  }
}
