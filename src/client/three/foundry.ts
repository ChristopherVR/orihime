import * as THREE from 'three';
import { foundry } from './models.ts';
import { glowSprite, Kit, part, Skin, type V3 } from './toon.ts';

const { PI,cos,sin }=Math;
const metal=new Skin();
type Casting='Grille'|'Lip'|'Wheel'|'Shuttle'|'Spindle';

function casting(k:Kit,piece:Casting,at:V3=[0,0,0],turn=0,size=1) {
  for (const {geometry,finish,color} of foundry.assembly(piece)) {
    const heat=finish==='glass'?.97:finish==='red'?.82:finish==='core'?1.44:undefined;
    k.add(geometry,'#'+color.getHexString(),{
      at,rot:[0,turn,0],s:size,bare:!!heat||piece==='Lip'||piece==='Grille',
      glow:heat,gloss:finish==='brass'?.75:.28,
    });
  }
}

function wheel() {
  const root=new THREE.Group();
  const drive=part(metal,'foundry drive',k=>casting(k,'Wheel'));
  const shuttle=part(metal,'foundry shuttle',k=>casting(k,'Shuttle'));
  const strings=part(metal,'pall threads',k=>{
    for (let i=-8;i<=8;i++) {
      const x=i*12;
      k.limb([x,-410,39],[x*1.24,640,39],i%3===0?1.7:.85,1.07,i%3===0?'#ff9046':'#c6544b',{glow:i%3===0?.86:.49,bare:true,n:4});
    }
  });
  const haze=glowSprite('#ff642d',440,.74);
  haze.userData.ownMaterial=true;
  haze.position.z=69;
  root.add(drive,strings,shuttle,haze);
  shuttle.position.z=56;
  return {root,tick(t:number){
    drive.rotation.z=t*.47;
    shuttle.position.y=105*sin(t*1.39+.3*sin(t*1.39));
    haze.material.opacity=.55+.21*cos(t*2.78);
  }};
}

/** The south causeway carries the party in, and the northern one unfolds
 * beyond the boss. Keep the camera side of the bowl below the floor. */
export function loomCourt(open:boolean) {
  const root=new THREE.Group();
  const rim=part(metal,'ruling '+open,k=>{
    for(let i=0;i<48;i++) {
      const a=(i+.5)*PI/24;
      const x=sin(a)*640,z=-cos(a)*640;
      if(Math.abs(x)<148 && (z>0||open)) continue;
      casting(k,'Lip',[x,0,z],-a);
      if(z<-120) casting(k,'Grille',[x,6,z],-a);
    }
    for (const s of [-1,1]) {
      for(const i of [2,7,11]) {
        const a=s*i*PI/24;
        const r=i===2?769:724;
        casting(k,'Spindle',[r*sin(a),-16,-r*cos(a)],-a,i===2?1.16:.9);
      }
    }
  });
  root.add(rim);
  const rolls:{side:number;i:number;spindle:ReturnType<typeof wheel>}[]=[];
  for (const side of [-1,1]) {
    for(const i of [4.5,9]){
      const a=side*i*PI/24;
      const spindle=wheel();
      const r=833;
      spindle.root.position.set(r*sin(a),93,-r*cos(a));
      spindle.root.rotation.y=-a;
      spindle.root.scale.setScalar(i===9?.87:1.21);
      root.add(spindle.root);
      rolls.push({side,i,spindle});
    }
  }
  return {root,tick(t:number){for (const {side,i,spindle} of rolls) spindle.tick(side*t+.72*i);}};
}

/** The small mills between the quay and the distant smelter. These
 * appear behind the actors when looking back from the north rim. */
const stone='#231933',iron='#382441',edge='#573044',brass='#a56044';
function chimney(k:Kit,x:number,z:number,base:number,h:number,r:number) {
  k.tube(r*1.28,r,h,stone,{at:[x,base+h/2,z],n:12});
  for(const f of [.12,.71,.94]){
    const size=r*(1.36-.25*f);
    k.tube(size,size,7,edge,{at:[x,base+f*h,z],n:12});
    k.tube(size,size,1.8,brass,{at:[x,base+f*h+4.5,z],gloss:.64,n:12});
  }
  k.tube(r*1.14,r*1.21,15,iron,{at:[x,base+h,z],n:12});
  k.tube(r*.92,r*.89,2,'#fa8240',{at:[x,base+h+8,z],glow:1.82,n:12});
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    k.box(3.7,15,4,'#ff9844',{r:0,at:[x+cos(a)*r*1.13,base+h-24,z+sin(a)*r*1.13],glow:.98});
  }
}

function mill(k:Kit,h:number,loft:boolean) {
  k.box(142,h,128,stone,{r:0,at:[0,h/2,0]});
  k.box(158,11,145,iron,{r:0,at:[0,h,0]});
  k.box(147,3,137,brass,{r:0,at:[0,h-12,0],gloss:.42});
  for(const z of [-1,1]){
    for(const x of [-1,1]){
      k.box(17,h+19,21,iron,{r:0,at:[62*x,h/2,64*z]});
      k.box(6,119,3,brass,{r:0,at:[62*x,h-53,76*z]});
    }
    for(let j=0;j<4;j++) {
      const y=h-52-j*54;
      k.box(108,31,6,'#130e25',{at:[0,y,z*64],r:0});
      for(let i=-3;i<=3;i++){
        const on=(i*11+j*17+z)%5;
        if(!on)continue;
        k.box(7,loft?20:12,2,on<0?'#ec7138':'#ffb969',
          {at:[i*14,y,z*68],r:0,glow:Math.abs(on)===2?1.27:.44});
      }
    }
  }
}

export const mills:((k:Kit)=>void)[]=[
  k=>{
    mill(k,308,false);
    chimney(k,-31,0,312,221,24);
    chimney(k,36,24,312,161,17);
    chimney(k,36,-32,312,182,17);
  },
  k=>{
    mill(k,397,true);
    k.box(106,46,96,iron,{r:0,at:[0,423,0]});
    chimney(k,0,0,445,79,20);
    for(const side of [-1,1]){
      k.tube(7,4,158,edge,{at:[side*48,473,0],n:6});
      k.limb([side*48,542,0],[side*48,582,0],4.4,.1,brass,{n:6});
      k.box(13,13,13,'#ff6a37',{r:0,at:[side*48,552,0],rot:[0,0,.78],glow:1.3});
    }
  },
  k=>{
    // Bronze spokes, a recessed hub and two bearings down in the lava.
    k.torus(138,14,iron,{at:[0,142,0],n:32});
    for(const side of [-1,1]){
      k.torus(138,3.2,brass,{at:[0,142,14*side],n:32,gloss:.44});
      k.box(42,189,23,stone,{at:[0,60,side*39],r:0});
    }
    k.tube(34,34,114,edge,{at:[0,142,0],rot:[PI/2,0,0],n:12});
    for(let i=0;i<18;i++){
      const a=i*PI/9;
      k.box(17,19,23,edge,{at:[cos(a)*155,142+sin(a)*155,0],rot:[0,0,a],r:0});
      if(i%2===0)k.box(116,8,13,brass,{at:[cos(a)*81,142+sin(a)*81,0],rot:[0,0,a],gloss:.25,r:0});
    }
  },
];
