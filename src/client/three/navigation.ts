/** The deck's navigation table, shared by exterior cutaways, interiors
 * and the chart interaction. +z is the pilot's side, facing aft. */
import { type Kit, dice } from './toon.ts';

const {PI,sin,cos}=Math;
const navy='#23325b',brass='#d9a94e',turquoise='#6feadb',blue='#72beff';
const flat:[number,number,number]=[PI/2,0,0];

export function navigation(k:Kit){
  k.lathe([[46,0],[46,4],[38,8],[21,14],[21,36],[41,44],[44,49],[44,55],[40,58],[0,58]],navy,{n:32});
  for(const [y,r] of [[6,42],[14,21],[40,31],[55,44]] as const)
    k.torus(r,1.63,brass,{at:[0,y,0],n:48,rot:flat,gloss:.72});
  for(let i=0;i<16;i++){
    const a=PI*i/8;
    k.box(3.1,18,1.4,i%2?brass:blue,{at:[21*sin(a),25,21*cos(a)],rot:[0,a,0],r:.65,glow:i%2?undefined:1.15});
  }
  k.tube(36,36,2,'#101a3b',{at:[0,58,0],n:48});
  for(const r of [14,28,36])k.torus(r,.63,turquoise,{at:[0,59,0],rot:flat,n:48,glow:1.4});
  for(let i=0;i<32;i++){
    const a=i*PI/16;
    k.box(i%4?.8:1.35,.62,i%4?2:4,'#ffdc93',{at:[32*sin(a),59.3,32*cos(a)],rot:[0,a,0],r:0,glow:1.23});
  }
  k.box(80,7,18,brass,{at:[0,55,35],r:3.4});
  k.box(78,4,16,navy,{at:[0,58,35],r:1.6});
  for(let i=-6;i<=6;i++){
    k.box(4.8,1.7,6,'#47619b',{at:[i*5.67,60,35],r:.78});
    k.box(3.2,.57,1.52,i%3?turquoise:'#ffcd77',{at:[i*5.67,61,34],glow:1.53,bare:true});
  }
  for(const d of [-1,1]){
    k.box(10,5,43,navy,{at:[42*d,55,6],r:2});
    k.box(7,5,24,'#492839',{at:[42*d,56,12],r:2.4});
    k.tube(4,4,5,brass,{at:[42*d,58,-9],n:12});
    k.tube(3,3,1,turquoise,{at:[42*d,61,-9],glow:1.5,n:12});
    k.limb([42*d,55,-14],[44*d,84,-32],2,1.7,brass);
    const angle=-.19*d;
    const panel=(x:number,y:number,z:number):[number,number,number]=>{
      const depth=z*cos(.42)-y*sin(.42);
      return [40*d+x*cos(angle)+depth*sin(angle),83+y*cos(.42)+z*sin(.42),-30-x*sin(angle)+depth*cos(angle)];
    };
    const rot:[number,number,number]=[-.42,angle,0];
    k.box(27,19,4,navy,{at:panel(0,0,0),r:1.43,rot});
    k.box(24,16,1,'#13203e',{at:panel(0,0,2),rot});
    for(let j=0;j<7;j++){
      const h=2.1+6*(.5+.5*sin(1.2*j+d));
      k.box(1.85,h,.62,d>0?'#ffdc91':turquoise,{at:panel((j-3)*2.94,h/2-5,2.7),rot,bare:true,glow:1.14});
    }
    k.box(20,1,.65,blue,{at:panel(0,5.36,2.7),rot,bare:true,glow:1.15});
  }
}

export function ephemeris(k:Kit){
  const pick=dice(8);
  for(let i=0;i<105;i++){
    const a=i*.21+pick()*.15,q=9+i*.59,t=a+(i%2?PI:0);
    const r=i%13?.6+pick()*.5:1.71;
    k.ball(r,r,r,i%9?blue:'#ffdc98',{at:[cos(t)*q,(pick()-.5)*8,sin(t)*q],glow:1.62,n:5});
  }
  k.ball(4,4,4,'#fff2c9',{glow:1.84,n:14});
  k.torus(48,.52,blue,{rot:flat,n:64,glow:1.28});
  k.torus(63,.49,turquoise,{rot:[PI/2+.39,.6,.08],n:64,glow:1.32});
  const route=[[-44,6,27],[-18,7,34],[0,8,0],[21,10,-8],[51,11,-39]] as const;
  for(let j=0;j<route.length;j++){
    const p=route[j]!;
    k.ball(2.31,2.31,2.31,'#ffdba3',{at:[...p],glow:1.78,n:8});
    if(j>0)k.limb([...route[j-1]!],[...p],.64,.64,'#ffd28b',{glow:1.4,n:6,bare:true});
  }
}

export function mapPosition(t:number){
  return {yaw:t*.24,height:109+3.4*sin(t*1.09)};
}
