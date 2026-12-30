import { ILLUSTRATIONS, type Illustration } from './illustrations.ts';
import type { FilmId } from '../story/films.ts';
import { el, glyph } from './dom.ts';
import { sfx } from './audio.ts';
import type { padEdges } from './input.ts';
import './artBook.css';

const two = (i:number)=>String(i).padStart(2,'0');
const fit = (v:number,limit:number)=>Math.max(-limit,Math.min(limit,v));
const arrows = ['M16 4l-8 8 8 8','M8 4l8 8-8 8'] as const;
const magnify = 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6 M10 7v6';
const shrink = 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6';

function control(label:string, path:string, run:()=>void, cls='leaf') {
  const b = el('button',cls,'',glyph(path));
  b.title = label;
  b.setAttribute('aria-label', label);
  b.onclick = run;
  return b;
}

/** Crop just the relevant painting from each sheet. Native images share
 * their decoded storage with dialogue and only visible thumbs need load. */
function plate(page: Illustration, preview=false) {
  const img=el('img');
  const mat=el('span','art-mat','',img);
  if (page.portrait) mat.classList.add('cel');
  img.alt=preview ? '' : page.title;
  img.draggable=false;
  if (preview) img.loading='lazy';
  img.onload=()=>{
    const [W,H]=[img.naturalWidth,img.naturalHeight];
    const [x,y,w,h]=page.art.frame??[0,0,W,H];
    mat.style.setProperty('--art-ratio',String(w/h));
    Object.assign(img.style,{width:W/w*100+'%',height:H/h*100+'%',left:-x/w*100+'%',top:-y/h*100+'%'});
    mat.classList.add('ready');
  };
  img.onerror=()=>mat.replaceChildren(el('span','art-missing','Picture unavailable'));
  img.src=page.art.file;
  return mat;
}

export class ArtBook {
  readonly root=el('section','art-book');
  private readonly title=el('h3');
  private readonly collection=el('small','kicker');
  private readonly counter=el('span','leaf-counter');
  private readonly mount=el('button','art-mount');
  private readonly thumbs=el('div','filmstrip');
  private readonly zoom=control('Enlarge',magnify,()=>this.toggle(),'art-zoom');
  private readonly pages: Illustration[];
  private readonly close: ()=>void;
  private index=-1;
  private enlarged=false;
  private x=0;
  private y=0;
  private scale=1;

  constructor(unlocked: FilmId[], film: FilmId, close:()=>void) {
    this.pages=ILLUSTRATIONS.filter(a=>unlocked.includes(a.film));
    const viewport=new ResizeObserver(()=>{
      if (this.enlarged) this.pan(0,0);
      this.reveal();
    });
    viewport.observe(this.root);
    this.close=()=>{viewport.disconnect();close();};
    const back=control('Back to films','M20 12H4 M10 6l-6 6 6 6',()=>this.back(),'reel-back');
    back.append(el('span','','Films'));
    const bar=el('header','','',back,el('h2','','Art book'),this.counter,this.zoom);
    const heading=el('div','art-title','',this.collection,this.title);
    heading.setAttribute('aria-live','polite');
    const left=control('Previous illustration',arrows[0],()=>this.step(-1));
    const right=control('Next illustration',arrows[1],()=>this.step(1));
    const caption=el('div','caption-row','',left,heading,right);
    this.root.append(bar,this.mount,caption,this.thumbs);
    this.thumbs.setAttribute('role','group');
    this.thumbs.setAttribute('aria-label','Illustrations');
    for(const [i,page] of this.pages.entries()) {
      const b=el('button','folio-thumb','',plate(page,true));
      b.title=page.title+' · '+page.collection;
      b.setAttribute('aria-label',b.title);
      b.onclick=()=>this.turn(i);
      this.thumbs.append(b);
    }
    this.thumbs.onwheel=e=>{
      if(Math.abs(e.deltaY)>Math.abs(e.deltaX)) {
        this.thumbs.scrollLeft+=e.deltaY;
        e.preventDefault();
      }
    };
    this.gestures();
    this.turn(Math.max(0,this.pages.findIndex(a=>a.film===film)));
  }
  focus():void {
    this.mount.focus({preventScroll:true,focusVisible:false});
    this.reveal();
  }
  back():void {
    if(this.enlarged)this.toggle();
    else this.close();
  }
  step(direction:number):void {
    this.turn((this.index+direction+this.pages.length)%this.pages.length);
  }
  private turn(index:number) {
    if(index===this.index)return;
    if(this.index!==-1)sfx('ui_move',.28,0,50);
    this.index=index;
    const page=this.pages[index]!;
    this.title.textContent=page.title;
    this.collection.textContent=page.collection;
    this.counter.textContent=two(index+1)+' / '+two(this.pages.length);
    this.mount.replaceChildren(plate(page));
    this.mount.title=page.title;
    this.root.dataset.film=page.film;
    this.thumbs.querySelectorAll('button').forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(index===i));
      b.tabIndex=i===index?0:-1;
    });
    this.reveal();
    this.resize(1);
  }
  private reveal() {
    const b=this.thumbs.children[this.index] as HTMLElement;
    if (b && this.thumbs.clientWidth) this.thumbs.scrollLeft=b.offsetLeft+(b.offsetWidth-this.thumbs.clientWidth)/2;
  }
  private toggle() {
    this.resize(this.enlarged?1:2);
  }
  private resize(next:number,px=.5,py=.5) {
    const k=next<1.045?1:Math.min(4,next);
    const box=this.mount.getBoundingClientRect();
    const x=(px-.5)*box.width, y=(py-.5)*box.height;
    this.x=x+(this.x-x)*k/this.scale;
    this.y=y+(this.y-y)*k/this.scale;
    this.scale=k;
    this.enlarged=k>1;
    this.root.classList.toggle('close-look',this.enlarged);
    this.zoom.replaceChildren(glyph(this.enlarged?shrink:magnify),el('span','',this.enlarged?'Fit':'Enlarge'));
    this.zoom.title=this.enlarged?'Fit to frame':'Enlarge';
    this.zoom.setAttribute('aria-label',this.zoom.title);
    this.zoom.setAttribute('aria-pressed',String(this.enlarged));
    this.mount.setAttribute('aria-label',this.zoom.title+' · '+this.title.textContent);
    this.pan(0,0);
  }
  private pan(dx:number,dy:number) {
    const mat=this.mount.firstElementChild as HTMLElement;
    this.x=fit(this.x+dx,Math.max(0,(mat.offsetWidth*this.scale-this.mount.clientWidth)/2));
    this.y=fit(this.y+dy,Math.max(0,(mat.offsetHeight*this.scale-this.mount.clientHeight)/2));
    mat.style.transform='translate('+this.x+'px,'+this.y+'px) scale('+this.scale+')';
  }
  private gestures() {
    const area=this.mount;
    let origin=0,startY=0,x=0,y=0,distance=0,moved=false;
    const fingers=new Map<number,PointerEvent>();
    area.onpointerdown=e=>{
      if(e.button!==0)return;
      area.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,e);
      if(fingers.size===1) {
        x=origin=e.clientX; y=startY=e.clientY; moved=false;
      } else moved=true;
    };
    area.onpointermove=e=>{
      if(!fingers.has(e.pointerId))return;
      fingers.set(e.pointerId,e);
      if (fingers.size===2) {
        const [a,b]=[...fingers.values()];
        const d=Math.hypot(a!.clientX-b!.clientX,a!.clientY-b!.clientY);
        if(distance>2)this.resize(this.scale*d/distance);
        distance=d;
        return;
      }
      if (Math.hypot(e.clientX-origin,e.clientY-startY)>6)moved=true;
      if(this.enlarged)this.pan(e.clientX-x,e.clientY-y);
      x=e.clientX; y=e.clientY;
    };
    area.onlostpointercapture=e=>{
      if(!fingers.delete(e.pointerId))return;
      if(!fingers.size && !this.enlarged && distance===0 && Math.abs(x-origin)>42 && Math.abs(x-origin)>Math.abs(y-startY))
        this.step(x>origin?-1:1);
      distance=0;
      const next=fingers.values().next().value;
      if(next){ x=origin=next.clientX; y=startY=next.clientY; }
    };
    area.onpointercancel=e=>{ fingers.delete(e.pointerId); distance=0; moved=true; };
    area.onclick=e=>{
      if(!e.detail)return this.toggle();
      if(moved)return;
      const box=area.getBoundingClientRect();
      this.resize(this.enlarged?1:2,(e.clientX-box.x)/box.width,(e.clientY-box.y)/box.height);
    };
    area.onwheel=e=>{
      e.preventDefault();
      const box=area.getBoundingClientRect();
      this.resize(this.scale*(e.deltaY<0?1.21:1/1.21),(e.clientX-box.x)/box.width,(e.clientY-box.y)/box.height);
    };
  }
  key(e:KeyboardEvent):boolean {
    const k=e.code;
    if(e.ctrlKey||e.metaKey||e.altKey)return false;
    if(k==='Escape')this.back();
    else if(k==='PageUp'||k==='PageDown')this.step(k==='PageUp'?-1:1);
    else if(k==='Home'||k==='End')this.turn(k==='Home'?0:this.pages.length-1);
    else if(k==='KeyZ')this.toggle();
    else if(k==='Equal'||k==='Minus')this.resize(this.scale*(k==='Equal'?1.35:1/1.35));
    else if(this.enlarged&&k.startsWith('Arrow'))this.pan(k==='ArrowLeft'?62:k==='ArrowRight'?-62:0,k==='ArrowUp'?62:k==='ArrowDown'?-62:0);
    else if(k==='ArrowLeft'||k==='ArrowRight')this.step(k==='ArrowLeft'?-1:1);
    else if(k==='ArrowUp'||k==='ArrowDown')this.step(k==='ArrowUp'?-1:1);
    else return false;
    e.preventDefault();
    return true;
  }
  pad(e:ReturnType<typeof padEdges>,dt:number) {
    if(e.back)return this.back();
    if(e.ok || e.alt)this.toggle();
    if(e.left || e.prev)this.step(-1);
    if(e.right || e.next)this.step(1);
    if(this.enlarged && Math.hypot(e.lookX,e.lookY)>.19)this.pan(-e.lookX*810*dt,-e.lookY*810*dt);
  }
}
