import type { TrackId } from '../sim/stages.ts';
import { RECORDS, recording, duration, type Recording } from '../story/records.ts';
import { glyph, el } from './dom.ts';
import { loadText, saveText } from './save.ts';
import { turntable as deck, sfx } from './audio.ts';

const art=import.meta.glob<string>(['./art/*.webp','./art/films/*.webp','./art/painted/{nightforge,last-star}.webp'],{eager:true,query:'?url',import:'default'});
const sleeve=(t:Recording)=>art['./art/'+t.sleeve+'.webp']!;
const tabs=['All','Club','Orbit','Battle','Orchestra','Favourites'] as const;
type Tab=typeof tabs[number];
const two=(n:number)=>String(n).padStart(2,'0');
const star='M12 2.7l2.97 6.06 6.64.96-4.81 4.69 1.14 6.61L12 17.91l-5.94 3.11 1.14-6.61-4.81-4.69 6.64-.96z';
const play='M6 3.5v17l14-8.5z', pause='M8 5v14m8-14v14';
const listed=new Set(RECORDS.map(t=>t.id));
const starred=new Set(loadText('favourite-records').split(',').filter((id):id is TrackId=>listed.has(id as TrackId)));
const hint=(b:HTMLButtonElement,title:string)=>{
  b.title=title;
  b.setAttribute('aria-label',title);
};
function control(label:string,path:string,action:()=>void,cls='') {
  const b=el('button','record-key '+cls,'',glyph(path));
  b.type='button';
  hint(b,label);
  b.onclick=action;
  return b;
}
function active(b:HTMLButtonElement,on:boolean) {
  b.setAttribute('aria-pressed',String(on));
}
const select=(t:Recording,category:Tab)=>category==='All'||t.genre===category||(category==='Favourites'&&starred.has(t.id));

/** The ship's local player. Reuse the same controls while playing or
 * scrubbing so the native range thumb keeps capture through an audio load. */
export class Jukebox {
  private category:Tab='All';
  private readonly needle=el('input');
  private readonly cover=el('img','sleeve');
  private readonly label=el('img');
  private readonly title=el('h2');
  private readonly artist=el('small');
  private readonly tag=el('span');
  private readonly count=el('small');
  private readonly time=el('time');
  private readonly end=el('time');
  private readonly current=el('section','now-playing');
  private readonly grooves=el('div','grooves');
  private readonly spine=el('div','record-shelf');
  private readonly filters=el('nav','genres');
  private readonly catalog=el('section','club-catalogue');
  private readonly startStop=control('Play record',play,()=>this.toggle(),'toggle-disc');
  private readonly stop=control('Stop record','M6 6h12v12H6z',()=>deck.stop(),'stop-disc');
  private readonly repeat=control('Repeat record','M16 3l4 4-4 4M4 11v-1a3 3 0 0 1 3-3h13M8 21l-4-4 4-4m12 0v1a3 3 0 0 1-3 3H4',()=>{
    deck.repeat=!deck.repeat;
    active(this.repeat,deck.repeat);
  });
  private readonly favourite=control('Favourite',star,()=>this.save(this.selected),'favourite');
  private keys: {id:TrackId; button:HTMLButtonElement; fav:HTMLButtonElement}[]=[];
  private lastId:TrackId|null=null;
  private state='';
  private peaks:number[]=[];
  private dragging=false;
  private dirty=false;
  private lastTime=-1;

  constructor() {
    this.cover.alt=this.label.alt='';
    const jacket=el('div','jacket','',el('div','vinyl','',this.label),this.cover);
    const timeline=el('div','waveform','',this.grooves,this.needle);
    this.needle.type='range';
    this.needle.min='0';
    this.needle.step='.05';
    this.needle.setAttribute('aria-label','Seek record');
    this.needle.onpointerdown=()=>{this.dragging=true;};
    const commit=()=>{
      if(this.dirty && deck.id) deck.seek(Number(this.needle.value));
      this.dirty=this.dragging=false;
    };
    this.needle.onpointerup=this.needle.onpointercancel=this.needle.onlostpointercapture=commit;
    this.needle.onchange=commit;
    this.needle.oninput=()=>{
      this.dirty=true;
      this.paintTime(Number(this.needle.value));
      if(!this.dragging) commit();
    };
    active(this.repeat,deck.repeat);
    const group=el('div','turn-keys','',
      control('Previous record','M5 4v16M19 5 8 12l11 7z',()=>this.step(-1)),this.startStop,
      control('Next record','M19 4v16M5 5l11 7-11 7z',()=>this.step(1)),this.stop,this.repeat);
    this.current.append(jacket,
      el('div','release','',el('div','','',this.artist,this.title),this.favourite),
      el('div','playhead','',timeline,el('div','groove-time','',this.time,this.tag,this.end)),group);
    this.filters.setAttribute('aria-label','Filter records');
    for(const tab of tabs) {
      const b=el('button','',tab==='Favourites'?'':tab);
      b.type='button';
      if(tab==='Favourites') {b.append(glyph(star)); hint(b,tab);}
      b.onclick=()=>this.filter(tab);
      this.filters.append(b);
    }
    this.spine.setAttribute('aria-label','Track list');
    this.catalog.append(el('div','catalog-heading','',el('h2','','Soundtrack'),this.count),this.filters,this.spine);
    this.filter('All');
  }
  get selected() {return deck.id ?? 'club1';}
  private get pool() {return RECORDS.filter(t=>select(t,this.category));}
  private get queue() {
    const pool=this.pool;
    return (pool.length?pool:RECORDS).map(t=>t.id);
  }
  private launch(id:TrackId) {
    deck.play(id,this.queue);
    this.dragging=this.dirty=false;
    this.update();
  }
  toggle() {
    if (!deck.id) return this.launch(this.queue[0]!);
    deck.toggle();
    this.update();
  }
  step(delta:-1|1) {
    const queue=this.queue;
    const i=deck.id?queue.indexOf(deck.id):-1;
    const index=i===-1?(delta>0?0:queue.length-1):(i+delta+queue.length)%queue.length;
    this.launch(queue[index]!);
    this.spine.querySelector('.record-row.live')?.scrollIntoView({block:'nearest'});
  }
  private save(id:TrackId) {
    if(!starred.delete(id)) starred.add(id);
    saveText('favourite-records',[...starred].join(','));
    sfx('ui_move',.45);
    if(this.category==='Favourites') {
      const old=this.keys.findIndex(k=>k.id===id);
      const replace=this.spine.contains(document.activeElement);
      this.filter('Favourites');
      if(replace) (this.keys[Math.max(0,Math.min(old,this.keys.length-1))]?.fav ?? this.filters.lastElementChild as HTMLButtonElement).focus();
    }
    this.sync();
  }
  private filter(tab:Tab) {
    this.category=tab;
    Array.from(this.filters.children).forEach((q,i)=>active(q as HTMLButtonElement,tabs[i]===tab));
    this.spine.replaceChildren();
    this.keys=[];
    const pool=this.pool;
    this.count.textContent=pool.length+' '+(pool.length===1?'record':'records')+'  ·  '+Math.round(pool.reduce((a,t)=>a+t.seconds,0)/60)+' min';
    if(!pool.length) {
      this.spine.append(el('div','empty-shelf','',glyph(star),el('h3','','No favourites yet'),el('p','','Select the star beside a record to keep it here.')));
    }
    for (const t of pool) {
      const thumb=el('img');
      thumb.alt='';
      thumb.loading='lazy';
      thumb.src=sleeve(t);
      const dots=el('span','equaliser','',el('i'),el('i'),el('i'),el('i'));
      const b=el('button','track','',el('span','index','',el('i','',two(RECORDS.indexOf(t)+1)),dots),
        thumb,el('span','track-name','',el('b','',t.title),el('small','',t.genre)),el('time','',duration(t.seconds)));
      b.type='button';
      b.dataset.k='track-'+t.id;
      b.onclick=()=>deck.id===t.id?this.toggle():this.launch(t.id);
      const fav=control('Favourite '+t.title,star,()=>this.save(t.id),'favourite');
      this.spine.append(el('div','record-row','',b,fav));
      this.keys.push({id:t.id,button:b,fav});
    }
    this.sync();
    this.spine.scrollTop=0;
  }
  private sync() {
    active(this.favourite,starred.has(this.selected));
    hint(this.favourite,starred.has(this.selected)?'Remove favourite':'Add favourite');
    const first=this.keys.find(k=>k.id===deck.id) ?? this.keys[0];
    for(const {id,button,fav} of this.keys) {
      const on=deck.id===id;
      active(button,on);
      active(fav,starred.has(id));
      button.parentElement!.classList.toggle('live',on);
      button.toggleAttribute('data-first',first?.id===id);
    }
  }
  page():Node[] {
    this.dragging=this.dirty=false;
    this.state='';
    this.lastId=null;
    this.update();
    return [this.current,this.catalog];
  }
  private paintTime(seconds:number) {
    const length=Number(this.needle.max);
    const label=duration(seconds);
    this.needle.value=String(seconds);
    this.grooves.style.setProperty('--played',100*seconds/Math.max(length,.1)+'%');
    if(this.time.textContent!==label) {
      this.time.textContent=label;
      this.needle.setAttribute('aria-valuetext',label+' of '+this.end.textContent);
    }
    this.lastTime=seconds;
  }
  update() {
    const id=this.selected;
    const live=deck.id!==null;
    const state=!live?'Ready':deck.failed?'Retry':deck.paused?'Paused':deck.running?'Now playing':'Loading';
    const changed=this.lastId!==id;
    const item=recording(id);
    if(changed || this.state!==state) {
      this.state=state;
      this.lastId=id;
      this.needle.disabled=this.stop.disabled=!live;
      this.tag.textContent=state;
      this.current.classList.toggle('spinning',deck.running);
      this.spine.classList.toggle('spinning',deck.running);
      const hold=live&&!deck.paused&&!deck.failed;
      this.startStop.replaceChildren(glyph(hold?pause:play));
      hint(this.startStop,deck.failed?'Retry record':hold?'Pause record':'Play record');
      if(changed) {
        this.cover.src=this.label.src=sleeve(item);
        this.title.textContent=item.title;
        this.artist.textContent=`No. ${two(RECORDS.indexOf(item)+1)}   /   ${item.genre}`;
      }
      const length=deck.length||item.seconds;
      this.needle.max=String(length);
      this.end.textContent=duration(Math.round(length));
      this.time.textContent='';
      this.lastTime=-1;
      this.sync();
    }
    if(this.peaks!==deck.waveform) {
      this.peaks=deck.waveform;
      // A static clipping mask lets the playhead sweep along the sound
      // envelope without recalculating a node per sample on each frame.
      const path=this.peaks.map((h,i)=>{
        const half=Math.round(3+h*47);
        return 'M'+(i*5+2.5)+' '+(50-half)+'v'+(2*half);
      }).join('');
      const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(this.peaks.length*5||1)+' 100" preserveAspectRatio="none"><path d="'+path+'" stroke="white" stroke-width="3.2" stroke-linecap="round"/></svg>';
      this.grooves.style.setProperty('--audio-shape','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
    }
    if(!this.dragging && Math.abs(this.lastTime-deck.position)>.025) this.paintTime(deck.position);
  }
}
