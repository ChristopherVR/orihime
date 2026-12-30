import * as THREE from 'three';
import { baseOf, type Item, type Bag, WORN } from '../sim/items.ts';
import type { HeroId } from '../sim/types.ts';
import { el, glyph, button } from './dom.ts';
import { displayItem, type Icons } from './icons.ts';
import { RARITY_COLORS } from './colors.ts';
import { calm } from './presentation.ts';
import { turntable } from './three/drydock.ts';
import { portraitSky } from './three/portraitSky.ts';
import { Lights, type Screen } from './three/screen.ts';
import { rimLight } from './three/toon.ts';

const symbols = {
  closer: 'M5 12h14M12 5v14', farther: 'M5 12h14',
  reset:'M5 9a8 8 0 1 1 .2 7M4 4v6h6',
  orbit:'M6 9C3 10 2 11 2 13c0 3 6 5 10 5s10-2 10-5c0-2-1-3-4-4M9 15l3 3-3 3M7 12V5l5-3 5 3v7l-5 3Z',
  previous:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6',
};
function control(icon:keyof typeof symbols,title:string,run:()=>void) {
  const b=button('','rack-command',run);
  b.append(glyph(symbols[icon]));
  b.dataset.k='rack-'+icon;
  b.setAttribute('aria-label',title);
  b.title=title;
  return b;
}

/** One continuous rack, even when a selected item becomes equipped. */
export class Armoury {
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.PerspectiveCamera(19,1,.5,2700);
  private readonly sky=portraitSky(this.scene);
  private readonly lights=new Lights(180);
  private readonly pivot=new THREE.Group();
  private readonly horizon=new THREE.Group();
  private readonly area=el('div','rack-lens');
  private readonly spin=control('orbit','Auto-rotate',()=>this.rotate(!this.auto));
  private readonly readout=el('output','rack-mag','100%');
  private active?:ReturnType<typeof displayItem>;
  private order:number[]=[];
  private key='';
  private size=0;
  private tall=0;
  private flat=false;
  private time=0;
  private yaw=0;
  private pitch=0;
  private auto=false;
  private zoom=1;
  private scale=1;
  private angle=0;
  private tilt=0;
  constructor() {
    for (const star of this.sky.sky.children) if (star instanceof THREE.Points) {
      star.material.opacity*=.57;
      star.material.size*=.74;
    }
    this.lights.set('#ffe2bb',2.25,'#c8d7ff','#bc8e9c',1.4,[.57,.66,.84]);
    this.lights.aim(0,0);
    this.lights.sun.castShadow=false;
    this.scene.add(this.lights.root,this.horizon);
    this.horizon.add(this.pivot);
    this.area.setAttribute('role','img');
    turntable(this.area,(dx,dy)=>this.turn(dx,dy));
    this.area.ondblclick=()=>this.reset();
    this.area.onwheel=e=>{
      if(e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      this.magnify(-Math.sign(e.deltaY));
    };
  }
  reset() {
    this.rotate(false);
    this.yaw=-.31;
    this.pitch=.18;
    this.zoom=1;
  }
  rotate(on:boolean) {
    this.auto=on;
    this.spin.setAttribute('aria-pressed',String(on));
  }
  turn(x:number,y:number) {
    if(Math.abs(x)+Math.abs(y)<1e-6)return;
    this.rotate(false);
    this.yaw-=x;
    this.pitch=THREE.MathUtils.clamp(this.pitch+y,-Math.PI*.49,Math.PI*.49);
  }
  magnify(delta:number) { this.zoom=THREE.MathUtils.clamp(this.zoom+delta*.2,.65,2.6); }
  private orderOf(bag:Bag) {
    const uids=new Set(bag.items.map(i=>i.uid));
    this.order=this.order.filter(id=>uids.has(id));
    for(const id of [...WORN.map(k=>bag.worn[k]), ...uids])
      if (uids.has(id) && !this.order.includes(id)) this.order.push(id);
    return this.order;
  }
  step(bag:Bag,uid:number,delta:number) {
    const order=this.orderOf(bag);
    return order[(Math.max(0,order.indexOf(uid))+delta+order.length)%order.length] ?? 0;
  }
  private mount(item:Item,hero:HeroId) {
    const key=hero+':'+item.base+':'+item.rarity;
    if(key===this.key)return;
    this.key=key;
    const base=baseOf(item.base);
    const color=RARITY_COLORS[item.rarity]!;
    this.area.setAttribute('aria-label',base.name+'. Drag to orbit, wheel to zoom, double-click to reset.');
    this.sky.nebula.material.uniforms.band!.value.set(color).multiplyScalar(.49);
    this.pivot.clear();
    this.active?.skin.dispose();
    this.active=displayItem(item,hero);
    const {tilt,skin}=this.active;
    skin.width.value=.00128;
    tilt.rotation.set(0,base.slot==='suit'?-Math.PI*.5:0,0);
    this.pivot.add(tilt);
    const bounds=new THREE.Box3().setFromObject(tilt,true);
    tilt.position.sub(bounds.getCenter(new THREE.Vector3()));
    const dims=bounds.getSize(new THREE.Vector3());
    this.size=Math.max(dims.x,dims.z);
    this.tall=dims.y;
    this.flat=!!base.weapon||!!base.gun;
    this.reset();
    this.scale=1;
    this.angle=this.yaw-(calm?0:.24);
    this.tilt=this.pitch;
  }

  stage(item:Item,hero:HeroId,index:number,count:number) {
    this.mount(item,hero);
    const type={weapon:'Melee',sidearm:'Sidearm',suit:'Suit',module:'Module'}[baseOf(item.base).slot];
    const display=el('section','rack');
    display.style.setProperty('--r',RARITY_COLORS[item.rarity]!);
    const frame=el('div','rack-stage','',this.area,
      el('div','rack-index','',el('b','',String(index+1).padStart(2,'0')),el('span','',' / '+String(count).padStart(2,'0')),el('em','',type)),
      el('div','rack-tools','',
        control('farther','Zoom out',()=>this.magnify(-1)),this.readout,
        control('closer','Zoom in',()=>this.magnify(1)),this.spin,control('reset','Reset view',()=>this.reset())),
      el('div','rack-guide','',glyph('M8 17 4 14l4-3M4 14c-1.3-.78-2-1.8-2-3 0-3 4.48-5 10-5s10 2 10 5-3 4.68-8 5'),el('span','','Drag to rotate')));
    display.append(frame);
    return display;
  }
  page(item:Item,hero:HeroId,bag:Bag,icons:Icons,select:(uid:number)=>void) {
    const order=this.orderOf(bag);
    const count=order.length;
    const display=this.stage(item,hero,order.indexOf(item.uid),count);
    const roll=el('nav','rack-roll');
    roll.setAttribute('aria-label','Choose a piece of equipment');
    for(const uid of order) {
      const other=bag.items.find(i=>i.uid===uid)!;
      const slot=button('','rack-option',()=>select(uid));
      slot.dataset.k='rack-'+uid;
      slot.setAttribute('aria-current',String(uid===item.uid));
      slot.setAttribute('aria-label',baseOf(other.base).name);
      slot.style.setProperty('--r',RARITY_COLORS[other.rarity]!);
      if(Object.values(bag.worn).includes(uid))slot.append(glyph('M4 12l5 5L20 6'));
      slot.append(icons.item(other,hero));
      roll.append(slot);
      if(uid===item.uid) requestAnimationFrame(()=>{
        if(slot.isConnected) roll.scrollLeft=slot.offsetLeft-(roll.clientWidth-slot.clientWidth)/2;
      });
    }
    const move=(n:number)=>select(this.step(bag,item.uid,n));
    const row=el('div','rack-tray','',control('previous','Previous item',()=>move(-1)),roll,control('next','Next item',()=>move(1)));
    if(count===1)row.querySelectorAll('button').forEach(b=>b.disabled=true);
    display.append(row);
    return display;
  }
  draw(screen:Screen,dt:number) {
    const area=this.area.getBoundingClientRect();
    if(!this.active||!area.width||!area.height)return false;
    this.time+=dt;
    const t=calm?0:this.time;
    const a=calm?1:1-Math.exp(-dt*13);
    if(this.auto)this.yaw-=dt*.78;
    this.angle+=(this.yaw-this.angle)*a;
    this.tilt+=(this.pitch-this.tilt)*a;
    this.scale+=(this.zoom-this.scale)*a;
    const readout=Math.round(this.scale*100)+'%';
    if(this.readout.textContent!==readout)this.readout.textContent=readout;
    const {camera}=this;
    const h=innerHeight,w=innerWidth;
    const aspect=area.width/area.height;
    const bank=this.flat?Math.min(.39,.48/aspect)*Math.min(1,this.size/this.tall*.3):0;
    this.horizon.rotation.z=bank+.009*Math.sin(t*.94);
    this.pivot.rotation.set(this.tilt,this.angle,0);
    this.pivot.position.y=.007*this.size*Math.sin(t*1.2);
    const visible=1.21*Math.max(this.size/aspect,this.tall*Math.cos(bank)+this.size*Math.sin(bank));
    const distance=Math.max(this.size,this.tall)*2.26;
    camera.position.set(0,0,distance);
    camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(.5*visible*h/area.height/distance));
    camera.zoom=this.scale;
    camera.setViewOffset(w,h,(w-area.width)/2-area.left,(h-area.height)/2-area.top,w,h);
    this.sky.sky.position.copy(camera.position);
    this.sky.sky.rotation.y=.023*Math.sin(this.angle);
    this.sky.nebula.material.uniforms.shift!.value=.016*t+.14*Math.sin(this.angle);
    rimLight.value.set('#80d7ff').multiplyScalar(1.08);
    screen.plain();
    screen.glow(.395);
    const u=screen.finish.uniforms;
    u.uBlack!.value=u.uFade!.value=u.uPunch!.value=0;
    u.uGrade!.value=.09;
    u.uShade!.value.set('#201d48');
    u.uSun!.value.set('#ffe0ad');
    screen.render(this.scene,camera,t);
    return true;
  }
  dispose() {
    this.active?.skin.dispose();
    this.sky.dispose();
    this.lights.sun.dispose();
    this.scene.clear();
  }
}
