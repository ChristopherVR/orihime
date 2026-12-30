import * as THREE from 'three';
import { dice } from '../three/toon.ts';

const tau=2*Math.PI;
let seal:THREE.CanvasTexture|undefined;

/** The Nightforge revolves around a single solar loom. Drawing the brass,
 * engraved rulings and oxidised steel in one atlas keeps the whole court
 * to a single draw and lets shadows fall continuously over the inlay. */
export function courtSeal() {
  if(seal) return seal;
  if(typeof document==='undefined')return new THREE.Texture();
  const size=2048;
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=size;
  const c=sheet.getContext('2d')!;
  const scale=size/1240;
  c.translate(size/2,size/2);
  c.scale(scale,scale);
  const rand=dice(943);
  type Paint=string|CanvasGradient;
  const rim='#987461',ink='#17162a',brass='#e1af69',light='#a18e98';
  const radial=(stops:[number,string][])=>{
    const g=c.createRadialGradient(0,0,0,0,0,620);
    for(const [at,color] of stops) g.addColorStop(at/620,color);
    return g;
  };
  const line=(d:string,paint:Paint,w:number)=>{
    c.lineWidth=w;c.strokeStyle=paint;c.stroke(new Path2D(d));
  };
  const shape=(d:string,paint:Paint,edge?:Paint,w=1.25)=>{
    const path=new Path2D(d);
    c.fillStyle=paint;c.fill(path);
    if (edge) {c.lineWidth=w;c.strokeStyle=edge;c.stroke(path);}
  };
  const ring=(r:number,paint:Paint,w:number)=>{
    c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=w;c.strokeStyle=paint;c.stroke();
  };
  const repeat=(n:number,draw:(i:number)=>void)=>{
    for(let i=0;i<n;i++) { c.save();c.rotate(tau*i/n);draw(i);c.restore(); }
  };
  const pin=(x:number,y:number,r:number)=>{
    for(const [dy,a,color] of [[0,r+1.7,ink],[0,r,light],[.88,r-.45,'#494354']] as const){
      c.fillStyle=color;c.beginPath();c.arc(x,y+dy,a,0,tau);c.fill();
    }
  };
  c.fillStyle=radial([[0,'#6c5a65'],[252,'#474358'],[470,'#343044'],[539,'#3d303c'],[620,'#211929']]);
  c.fillRect(-622,-622,1244,1244);

  // Overlapping honed plates. A spoke never runs into the contrast rim
  // of the next ring. Large changes of value stay near the outer edge.
  for (const [inner,outer,n] of [[206,324,16],[326,485,32],[488,568,32],[571,620,64]] as const) {
    c.save(); if (n===32 && inner===326) c.rotate(tau/64);
    repeat(n,(i)=>{
      const arc=tau/n;
      c.beginPath();c.arc(0,0,outer,0,arc);
      c.arc(0,0,inner,arc,0,true);c.closePath();
      c.fillStyle=i%3===0?'#15142721':i%3===1?'#d7ccdc09':'#3f3d580d';
      c.fill();
      c.fillStyle=ink;
      c.fillRect(inner,0,outer-inner,1.9);
      c.fillStyle='#c9acb55e'; c.fillRect(inner,2,outer-inner,1);
      if(inner>300) { pin(inner+10,9,2.03);pin(outer-10,-8,1.83); }
    });
    c.restore();
    ring(inner,ink,3.6);ring(inner+2.25,rim,1.2);
    ring(outer-2,'#676074',1.4);
  }
  // The Vane insignia is echoed in a circle of sixteen long needles.
  repeat(16,i=>{
    const bright=i%4===0;
    const end=bright?464:425;
    const d=`M-27 -217 L-9 -296 L0 -${end} L9 -296 L27 -217 L0 -234Z`;
    shape(d,bright?'#68514e':'#4c4350',ink,2);
    shape(`M0 -${end} L-6 -281 L-23 -222 L0 -245 Z`,bright?'#897064':'#615361');
    line(d,bright?'#c29b72':'#967962',1.54);
    shape('M0 -269L8 -247L0 -229L-8 -247Z',ink,rim,2);
    if(bright) shape('M0 -257L4 -246L0 -238L-4 -246Z','#ef8f60');
    c.rotate(tau/32);
    line('M0 -220Q-12 -264 0 -309Q12 -264 0 -220Z','#ac8e7966',1.65);
    line('M0 -347L0 -426','#161729a1',2);
  });
  ring(472,'#786071',1);ring(478,'#1e1a2b',5);ring(478,rim,1.2);
  ring(496,'#96715a',2);ring(501,ink,3);ring(504,rim,1);
  ring(536,ink,58);
  ring(536,'#42333e',47);
  ring(515,brass,1.8);ring(553,rim,2.5);
  repeat(32,i=>{
    shape('M-39 -546L-18 -536L-39 -525L-27 -536Z','#916352');
    shape('M39 -546L18 -536L39 -525L27 -536Z','#76505a');
    shape('M0 -558L16 -536L0 -515L-16 -536Z',ink,rim,2.5);
    shape('M0 -550L8 -536L0 -523L-8 -536Z',i%4===0?'#f6a561':'#775863');
    line('M0 -551L-9 -536L-1 -524',brass,1.62);
  });
  ring(565,ink,9);ring(564,brass,2.5);ring(584,'#241d2d',28);
  repeat(96,i=>{
    c.fillStyle=i%3===0?'#de804d':'#93604b';c.fillRect(-1.7,-592,3.4,14);
    c.fillStyle='#644751'; c.fillRect(-8,-590,1.8,7);
  });
  ring(599,ink,9);ring(601,'#ed8958',3.7);ring(612,rim,2);
  // Eight filaments run into the shuttle. The staggered hairlines are
  // wide enough to survive the oblique mip levels at combat distance.
  ring(193,ink,15);ring(191,rim,4);ring(200,brass,2);
  repeat(64,i=>{
    c.fillStyle=i%4===0?brass:'#806363';
    c.fillRect(-1.45,-196,2.9,i%4?7:12);
  });
  ring(175,'#534355',21);ring(178,ink,2.2);ring(167,rim,1.3);
  repeat(8,i=>{
    shape('M-14 -153Q-66 -119 -34 -75Q-51 -113 -14 -153Z','#ab846b');
    shape('M-7 -162Q-46 -111 -26 -62Q-28 -105 -7 -162Z','#806369');
    c.rotate(tau/16);
    const d='M0 -177L12 -121L9 -97L0 -78L-9 -97L-12 -121Z';
    shape(d,ink,rim,2.45);
    shape('M0 -172L-7 -119L0 -90L7 -119Z',i%2?'#7e5b60':'#ab8367');
    line('M0 -163L0 -118','#463646',2);
  });
  ring(77,ink,6);ring(78,'#ba8a65',2.36);
  const metal=c.createLinearGradient(-34,-88,38,92);
  metal.addColorStop(0,'#f9cf95');metal.addColorStop(.51,'#8c6259');metal.addColorStop(.53,'#b38168');metal.addColorStop(1,'#694957');
  c.save();c.scale(.93,1.26);
  const jewel='M0 -99L35 -16L0 97L-35 -16Z';
  shape(jewel,ink,metal,6);
  shape('M0 -73L24 -13L0 65L-24 -13Z','#763b4d',metal,2.3);
  shape('M0 -58L-16 -14L0 44L15 -14Z','#9c4d55');
  shape('M0 -54L-16 -14L0 -7Z','#c07268');
  shape('M48 4L64 -49L86 -59L72 -10L49 21L12 53L39 20Z',metal,ink);
  c.scale(-1,1);
  shape('M48 4L64 -49L86 -59L72 -10L49 21L12 53L39 20Z',metal,ink);
  c.restore();

  // Brushed finish, scored arcs left by dragging the huge lengths of
  // filament. Fixed seed prevents the patina from swimming between rooms.
  for(let i=0;i<2300;i++){
    const a=rand()*tau;
    c.strokeStyle=i%2?'#ffc8a81d':'#11182937';
    c.lineWidth=.21+rand()*.67;c.beginPath();
    c.arc(0,0,14+Math.sqrt(rand())*600,a,a+rand()**3*.92+.017);c.stroke();
  }
  for(let i=0;i<8800;i++){
    c.fillStyle=i%2?'#ceb6ad35':'#1f15274f';
    const x=rand()*1240-620, y=rand()*1240-620;
    c.fillRect(x,y,rand()**6*4+.49,rand()*1.35+.31);
  }
  seal=new THREE.CanvasTexture(sheet);
  seal.name='Vane • court engraving';
  seal.colorSpace=THREE.SRGBColorSpace;
  seal.anisotropy=4;
  return seal;
}
