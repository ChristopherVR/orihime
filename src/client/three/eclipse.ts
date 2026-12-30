/** From the last ferry seen from above to the Regent's flagship on
 * precisely the same bearing. The last glint is over Earth. */
import * as THREE from 'three';
import { castOf } from '../../story/cast.ts';
import { NIGHT } from '../../story/nightforge.ts';
import { Earth } from './heavens.ts';
import { glove } from './keptPlace.ts';
import { at, brass, ease, ink, lamp, pulse } from './lastWatch.ts';
import { cosmos } from './orbit.ts';
import { VESSELS } from './ships.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';
import { host } from './war.ts';
import { wrapSun } from './weaving.ts';

const {PI,cos,sin}=Math;
const red='#90162c',dark='#241124',hot='#ffd18c';
const relay=89.02-NIGHT.fleet,latch=NIGHT.shadow-NIGHT.fleet,order=latch+1.13;
const shadow=102.86-NIGHT.fleet;

function conquerors(s:FilmSet){
  const parade=host(s,[
    {rate:'heavy',n:29,box:[6500,376,4450],at:[-238,83,-3261],s:1.11,turn:PI/2},
    {rate:'raider',n:84,box:[5687,221,3941],at:[0,-228,-775],s:1.8,turn:PI/2},
    {rate:'dart',n:112,box:[4260,203,2456],at:[0,-122,-611],s:1.44,turn:PI/2},
  ],{fire:0,k:.61,haze:'#471833'});
  const lead=s.craft(VESSELS.carrion!(),0,0,0,PI/2,1.64,{thrust:.66});
  const escorts=Array.from({length:18},(_,i)=>{
    const carrier=i%4<2,side=i%2?-1:1;
    const big=i<8?1.42:1.13;
    const ship=s.craft((carrier?VESSELS.carrier:VESSELS.destroyer)!(),0,0,0,PI/2,big,{thrust:.82});
    return {ship,x:side*(412+((i>>1)%3)*380),z:233-552*Math.floor(i/6)+side*37,y:21+94*sin(i)};
  });
  return (t:number)=>{
    const on=t<relay;
    lead.visible=parade.root.visible=on;
    lead.position.z=176-89*t;
    parade.root.position.z=61-71*t;
    for(const {ship,x,y,z} of escorts){
      ship.visible=on;
      ship.position.set(x,y,z-81*t);
    }
  };
}

/** The warden in the past is silent, even while the woman who is
 * remembering this is speaking. The glove moves the seal mechanically. */
function council(s:FilmSet){
  const vane=s.extra({look:castOf('tessaly').look,outfit:'coat',soft:true,arm:'none',cape:'#781c38'},0,1,PI/2,'brace');
  vane.root.name='Vane at the Regent’s table';
  vane.restMood='stern';
  s.reactions.push([vane,'calm'],[vane,'sad']);
  const table=s.make('Solar relay',k=>{
    k.tube(24,13.9,49,ink,{at:[0,24.5,0],n:8});
    k.tube(13,25,22,red,{at:[0,60,0],n:8});
    k.tube(25,25,7,ink,{at:[0,71,0],n:20});
    k.tube(23,23,1.5,brass,{at:[0,74.79,0],n:32});
    k.tube(21,21,1.7,dark,{at:[0,75.02,0],n:48});
    for(let i=0;i<36;i++){
      const a=i*PI/18;
      k.box(.76,.41,i%3?1.43:4.13,i%3?brass:lamp,{at:[18*sin(a),76,18*cos(a)],rot:[0,a,0],r:0,glow:i%3?.23:1.18});
    }
    for(let j=0;j<3;j++)k.torus(8.21+j*2.46,.37,j%2?brass:red,{at:[0,76,0],rot:[PI/2,0,0],n:36});
    for(let j=0;j<6;j++)k.tube(14.32+j*1.37,14.51+j*1.37,1,brass,{at:[0,53+j*2.93,0],n:11});
  },16,0,-34);
  const key=s.make('Pall seal',k=>{
    k.tube(7.83,7.83,6,'#80333d',{at:[0,-3,0],n:28});
    k.torus(7.42,.45,hot,{rot:[PI/2,0,0],n:39,glow:2.31});
    k.tube(6.75,6.75,.41,'#dd2d18',{n:32,glow:1.21});
    k.box(6.4,.41,6.4,brass,{rot:[0,PI/4,0],at:[0,.25,0],r:.15});
    k.box(4.2,.42,4.2,'#fff9a8',{rot:[0,PI/4,0],at:[0,.48,0],r:.15,glow:1.74});
  });
  const arch=s.make('Windows of the Regent',k=>{
    for(const side of [-1,1]){
      k.box(526,6,13,dark,{at:[0,39+128*(side+1),-144],r:0});
      for(let i=0;i<3;i++){
        const x=side*(111+i*129),z=-149+i*129;
        k.limb([x,0,z],[x*1.21,276,z-24],14,7,dark,{n:7});
        k.limb([x,14,z+9],[x*1.21,276,z-16],3.1,2.5,brass,{n:7});
        k.limb([x,61,z],[x*.37,241,z-14],7.6,2.1,ink);
        k.limb([x,69,z],[x*.37,249,z-14],.83,.47,lamp,{glow:.98});
      }
    }
    for(let i=0;i<15;i++){
      const x=(i-7)*32;
      k.box(8,8,2,brass,{at:[x,38,-136],rot:[0,0,PI/4],r:.2});
    }
    k.box(498,294,74,dark,{at:[0,128,256],r:1});
    k.torus(124,11,red,{at:[0,162,206],n:42});
    for(let j=0;j<9;j++)k.torus(129+j*8,1.53,brass,{at:[0,162,215],n:46});
    k.box(89,89,12,red,{rot:[0,0,PI/4],at:[0,151,209]});
  });
  const glow=s.glow('#ff5026',28,.3,16,83,-34);
  const right=glove(s,vane,'R','#371936','regency');
  return {sharp:[vane.root,right.hand,table,key,glow],pose(t:number){
    const on=t>=relay&&t<order;
    vane.root.visible=right.hand.visible=table.visible=key.visible=arch.visible=glow.visible=on;
    if(!on)return;
    const bow=ease(t,9.74,13.86),lift=ease(t,10.11,13.79);
    const press=ease(t,latch-.29,latch+.28);
    const pause=pulse(t,13.44,.617);
    vane.wind=.21;
    vane.bendKnees(1.4+.49*press,.09+.123*bow+.075*press,.08*bow);
    vane.leanTowards(-.17,.033*press);
    vane.holdDirection(-.41+.39*bow,.089-.65*bow-.052*press+.013*sin(2.53*t),.029);
    vane.glance(-.51+.41*bow,-.34*bow);
    vane.speak(t<9.64?'calm':t<12.26?'sad':'stern',0,pulse(t,10.42,.23)>.35);
    key.position.set(16,81.03-4.64*press,-34);
    const wrist=at(vane.root,11,62.48,26.76);
    wrist.lerp(at(key,0,2.91,6.12),lift);
    wrist.y+=19.84*sin(PI*lift)+3.64*(1-press)+pause*.81;
    right.place(wrist,PI/2-.38*(1-lift),-.41+.451*press,.36*(1-lift)+.1*(1-press),lift,[1,65,43]);
    glow.material.opacity=.177+.056*sin(t*5)+.91*press;
  }};
}

export function eclipse(s:FilmSet){
  s.light('#ffdc8b',1.82,'#a69de6','#843651',.9,[-.51,.36,-.56],
    {shade:'#341248',warm:'#ff9346',rim:'#ff994a',reach:370});
  cosmos(s,'fire');
  s.lights.sun.castShadow=false;
  s.para=.22;
  const parade=conquerors(s);
  const bridge=council(s);
  const p:V3=[-592,311,-3747];
  const cloth=wrapSun(s,789,p,true);
  const glare=s.glow('#ff9647',3820,.49,...p);
  const halo=s.glow('#ff641b',3520,.71,-562,338,-3084);
  const earth=new Earth(921,[-1,.57,.45]);
  s.add(earth.root,918,-261,-1412);
  earth.root.name='Earth under the Pall';
  const flare=s.flare('#ffbc57',584,-83,298,-3054);
  const sparks=new Float32Array(1200);
  const g=new THREE.BufferGeometry();
  const pos=new THREE.BufferAttribute(sparks,3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',pos);
  s.own(g);
  const cursor=new THREE.Vector3();
  const scatter=s.add(new THREE.Points(g,new THREE.PointsMaterial({
    color:new THREE.Color('#ffde9a').multiplyScalar(1.9),size:24,transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,
  })));
  scatter.frustumCulled=false;
  s.insert={subjects:bridge.sharp,cut:relay,side:'after',aperture:.253};
  s.tick(({t})=>{
    parade(t);
    bridge.pose(t);
    s.insert!.cut=t<order?relay:50;
    const dawn=ease(t,order-.73,shadow+2.31);
    const dark=ease(t,shadow-.27,24.04);
    glare.material.opacity=.78-.66*dawn;
    halo.material.opacity=.53-.467*dawn;
    const front=cloth.material.uniforms.progress!.value=-2.71+5.66*dawn;
    cloth.rotation.set(.097,-.39+t*.009,-.26);
    earth.root.visible=t>=shadow;
    earth.root.rotation.set(.33,1.97+t*.009,-.36);
    earth.set(21+t,.04+.103*dark,1-.43*dark,dark);
    flare(t>=order?.35*pulse(t,19.72,.67):0);
    scatter.visible=t>=order&&t<shadow+1.1;
    if(scatter.visible){
      for(let i=0;i<400;i++){
        const a=-1.35+(i%100)*.027;
        const b=front+.139*cos(i*971)+.266*sin(i*.437);
        const r=862+37*cos(i*14);
        const v=cursor.set(r*cos(a)*sin(b),r*sin(a),r*cos(a)*cos(b));
        v.applyQuaternion(cloth.quaternion).add(cloth.position);
        pos.setXYZ(i,v.x,v.y,v.z);
      }
      pos.needsUpdate=true;
    }
    let eye:V3,aim:V3,lens:number;
    if(t<relay){
      const k=ease(t,-1.1,relay+1.14);
      eye=[61+227*k,2036-1861*k,581+952*k];aim=[0,31+83*k,171-1176*k];lens=42.38;
    }else if(t<10.91){
      const k=ease(t,relay-.41,11.24);
      eye=[-26+12*k,102+9*k,-127+28*k];aim=[.4,106+4*k,-6];lens=29.83-7.34*k;
    }else if(t<13.82){
      const k=ease(t,10.77,14.15);
      eye=[86-14*k,101+19*k,171-26*k];aim=[14,111,-58];lens=31.61;
    }else if(t<order){
      const k=ease(t,13.41,order+.61);
      eye=[-26-17*k,131-22*k,-75+17*k];aim=[14,83,-31];lens=24.4;
    }else if(t<shadow){
      const k=ease(t,order-.74,shadow+.52);
      eye=[128-481*k,-31+172*k,-2073+1640*k];aim=[-507,310,-3747];lens=39.72;
    }else{
      const k=ease(t,shadow-1,25.81);
      eye=[-108+94*k,207-105*k,964+361*k];aim=[316+104*k,31-124*k,-1669];lens=47.36;
    }
    s.cam(eye,eye,aim,aim,lens);
  });
}
