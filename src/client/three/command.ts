/** First stitch. The drive and its rotating cradle are the same ones
 * visible on the voyage. The lever, gloves and display are on a common bed. */
import { PIER } from '../../story/nightforge.ts';
import { WATCH } from '../../story/reef.ts';
import { brakeWrist, clench } from './counterweight.ts';
import { at, brass, ease, focus, front, ink, lamp, navy, pulse, vec } from './lastWatch.ts';
import { running } from './loom.ts';
import type { FilmSet } from './stages.ts';
import type { Kit, V3 } from './toon.ts';
import { video } from '../video.ts';

const {PI,sin,cos}=Math;
const blue='#80edfc', steel='#606f8a', red='#a73c30', copper='#cc7b46';
const center:V3=[35,54,0];
// Onsets of "three", "two" and "one" on Matilda's countdown.
const firing=[1.05,2.11,3.17].map(onset=>PIER.countdown-PIER.command+onset);
export function column(k:Kit) {
  k.box(42,14,64,ink,{at:[38,7,0],r:1});
  k.box(36,51,61,navy,{at:[38,32,0],r:4});
  for(const side of [-1,1]) {
    const z=side*31;
    k.box(24,56,5,steel,{at:[37,34,z],r:1.7});
    k.tube(17.5,17.5,5.7,navy,{at:[35,54,z],rot:front,n:28});
    k.torus(14.69,1,copper,{at:[35,54,z*1.11]});
    k.tube(6.2,5.8,11.6,steel,{at:[35,54,z],rot:front,n:12});
    k.tube(3.46,3.46,12,ink,{at:[35,54,z],rot:front,n:6});
    for(let i=-3;i<=3;i++) {
      const a=i*PI/14;
      k.box(.86,i%2?1.78:3,.95,blue,{at:[35+sin(a)*11.7,54+cos(a)*11.7,side*34],rot:[0,0,-a],glow:1.29,r:0});
    }
    k.box(31,4.1,1.3,brass,{at:[37,42,z*1.086]});
    for(let i=0;i<4;i++) k.box(15,1.4,2.2,ink,{at:[38,15+i*3.4,z*1.09],r:.06});
    k.limb([55,22,side*24],[79,75,side*24],5.2,3.2,navy,{n:10});
  }
  k.box(16,42,71,navy,{at:[80,72,0],rot:[0,0,-.151],r:3});
  k.box(4.51,24,64,ink,{at:[72,75,0],rot:[0,0,-.151],r:1.32});
  for(const side of [-1,1]) {
    k.box(3,1.2,61,brass,{at:[70+side*1.45,75+10.9*side,0],r:.21});
    for(let j=0;j<3;j++) k.box(1.4,2.41,6.87,j===0?blue:lamp,{at:[68.44,69+6*j,side*23],glow:1.07,r:.17});
  }
  for(let i=0;i<9;i++) k.tube(1.66,1.76,2.1,i%3?ink:red,{at:[86,94,23-i*5.75]});
}

export function lever(k:Kit) {
  for(const d of [-1,1]) {
    const z=d*25;
    k.limb([0,0,z],[0,29,z],5.11,2.96,brass,{n:8});
    k.limb([0,2,z*1.09],[0,28,z*1.09],3.03,1.83,red,{n:8});
    k.tube(4.15,3.9,6,ink,{at:[0,25,z],n:9});
    k.tube(4.58,4.38,6,steel,{at:[0,29,z],rot:front,n:9});
    k.tube(2.12,1.92,7.4,copper,{at:[0,29,z],rot:front,n:8});
    k.tube(1,1,8.1,blue,{at:[0,29,z],rot:front,n:10,glow:1.29});
  }
  k.limb([0,29,-26],[0,29,26],2.17,2.17,ink,{n:13});
  for(const z of [-22,-6,0,6,22])k.tube(2.52,2.52,.79,z===0?blue:brass,{at:[0,29,z],rot:front,n:17});
}

export const threadCall=(s:FilmSet)=>drivePanel(s,false);
export const cutPower=(s:FilmSet)=>drivePanel(s,true);

function drivePanel(s:FilmSet,trip:boolean) {
  const drive=running(s);
  const x=-19,z=256,yaw=-1.07;
  const mira=s.actor('mira',x,z,yaw,'brace');
  mira.restMood='stern';
  s.reactions.push([mira,'warm']);
  const desk=s.make('Aft controls',column,x,0,z,yaw);
  const handle=s.make('Loom pull',lever);
  desk.add(handle);
  handle.position.set(...center);
  const lights=firing.map((when,i)=>{
    const bulb=s.make('Ready '+i,k=>{
      const tint=trip&&i===2?'#ff4e29':i===2?blue:lamp;
      k.tube(3.4,3.4,10,ink,{rot:[0,0,PI/2],n:16});
      k.tube(2.84,2.84,10.3,tint,{rot:[0,0,PI/2],n:16,glow:1.95});
      k.tube(1.46,1.46,10.7,'#fff6de',{rot:[0,0,PI/2],n:16,glow:1.84});
      k.box(3.11,3.11,5.5,tint,{at:[11,17.31,0],glow:1.24,r:.4});
      for(const side of [-1,1]){
        k.box(9,2.04,2.61,tint,{at:[-35,-37.5+3.92*i,side*34-i*13+13],glow:1.08,r:.18});
      }
    });
    desk.add(bulb);
    bulb.position.set(71,76,13-i*13);
    const spark=s.flare(i===2?blue:lamp,15,-5,0,0,bulb);
    return {bulb,spark,when};
  });
  const gloves=(['R','L'] as const).map(side=>{
    const sign=side==='R'?1:-1;
    const glove=s.make('Launch hand '+side,k=>clench(k,'#56343a',red,'#ffc05c',sign));
    desk.add(glove);
    return {sign,side,glove};
  });
  const flash=s.glow('#6ee1ff',431,.7,72,145,180);
  const lampLight=s.glow('#ffab56',214,.29,-193,104,227);
  focus(s,desk,mira.root,flash,lampLight);
  s.insert!.aperture=.36;
  const blueGlow=s.flare('#ffe7c8',428,0,91,45);
  const count=(t:number)=>firing.reduce((v,when)=>v+pulse(t,when+.12,.29),0);
  const contact=WATCH.off-WATCH.isolate;
  if(trip){
    s.light('#ffdbbd',1.78,'#928bc3','#80364b',1.17,[-.21,.74,.88],
      {rim:'#ffa144',shade:'#38214c',warm:'#b33142',reach:297});
    flash.material.color.set('#fc5431');
    s.jolt(contact,.52);
    s.reactions.push([mira,'shout']);
  }else s.jolt(11.57,.44);
  s.tick(({t})=>{
    if(trip){
      // Throw the same lever back through its travel to isolate the
      // third motor. The gloves stay on the crossbar through the stop.
      const hit=pulse(t,contact,.135);
      const cut=ease(t,contact-.58,contact)+.048*hit;
      const lean=ease(t,1,1.96);
      const hot=(.69+.22*sin(t*6.59))*(1-ease(t,contact,contact+.42));
      const shimmer=video.flash==='low'?.33:1;
      s.lights.sun.intensity=1.74+.32*hot*shimmer;
      for(const {bulb,spark,when} of lights){
        const fault=when===firing[2];
        bulb.visible=!fault||t<contact;
        spark(fault?shimmer*hot:.29);
      }
      drive.rotor.rotation.y=drive.lines.rotation.y=1.39+.46*t-.068*t*t;
      drive.lamp.material.opacity=.076+.34*hot;
      blueGlow(.064+.086*cut);
      flash.material.opacity=shimmer*(.141+.81*hot);
      lampLight.material.opacity=.24+.21*hot;
      const motion=ease(t,.12,1.53);
      mira.bendKnees(4+2.9*lean+.76*hit,.104+.24*cut+.077*lean,.055-.19*lean+.16*cut);
      mira.holdDirection(-.42+.61*motion,.064-.41*motion+.14*cut-.057*hit,-.09+.16*lean+.041*hit);
      mira.glance(-.62+.86*ease(t,0,.81),.14-.58*motion+.17*cut);
      handle.rotation.z=.54-.96*cut;
      const focus=ease(t,-.77,1.6);
      if(t<1.63){
        s.cam([x-14+13*focus,114+4*focus,z+112-11*focus],[x,115,z+104],[x+8,112-3*motion,z+9],[x+8,110,z+8],24.6);
      }else{
        const u=ease(t,1.34,3.96);
        const eye:V3=[x-89+53*u,96-12*u,z+88+28*u];
        const aim:V3=[x+12+10*cut,83-2*cut,z+33+10*cut];
        s.cam(eye,eye,aim,aim,24.2);
        s.roll=.053-.089*cut+.022*hit;
      }
    } else {
      const power=ease(t,5.16,11.64);
      const pull=ease(t,10.99,11.66)+.057*pulse(t,11.7,.066);
      const flare=ease(t,11.5,12.41);
      const intensity=video.flash==='low'?.35:1;
      const tick=count(t);
      for(const {bulb,spark,when} of lights) {
        bulb.visible=t>=when;
        spark(bulb.visible?intensity*(.31+.5*pulse(t,when+.12,.147)):0);
      }
      drive.rotor.rotation.y=drive.lines.rotation.y=.49*t+.102*Math.max(0,t-4.84)**2;
      drive.lamp.material.opacity=(.46+.67*power+.11*tick+.38*pull)*intensity;
      blueGlow((.089+.022*power+.052*tick+.68*flare)*intensity);
      flash.material.opacity=(.071+.28*power+.21*tick+1.22*flare)*intensity;
      lampLight.material.opacity=.2+.1*sin(t*3);
      const turn=ease(t,1.41,2.38),wind=ease(t,9.62,10.73);
      const thrust=pulse(t,11.4,.17);
      const nod=.122*pulse(t,1.25,.24)+.033*tick;
      const lean=.344-.067*turn+.127*wind-.357*pull+.023*sin(t*2.37);
      mira.bendKnees(3.11+2.6*wind+3.89*thrust+.76*tick,lean,.071-.17*pull);
      mira.holdDirection(-.49+.61*turn-.24*wind+.14*pull,
        .09-.233*turn-.26*pulse(t,4.25,.84)+.19*wind-.16*thrust+.19*pull-nod,.06+.08*turn-.183*wind+.14*pull);
      mira.glance(-.5+.68*ease(t,1.03,1.51)-.4*wind,.22-.54*turn+.46*wind-.42*thrust);
      handle.rotation.z=-.42+.96*pull+.031*pulse(t,3.17,.43)-.051*wind;
      let eye:V3,aim:V3,fov:number;
      if(t<2.56) {
        const a=ease(t,0,2.82);
        eye=[x-32+22*a,117-11*a,z+114-18*a];aim=[x+7,111,z+9];fov=23.71;
      } else if(t<5.21) {
        const a=ease(t,2.28,5.4);
        eye=[x-187+74*a,99+29*a,z+197-21*a];aim=[x+43,90,z-11];fov=32;
      } else if(t<9.3 && t>=6.14) {
        const a=ease(t,6.34,9.74);
        eye=[x-56+21*a,110-4*a,z+37+21*a];aim=[x+34,80,z+61];fov=30;
      } else if(t<6.14) {
        const a=ease(t,5.1,7.68);
        eye=[x-64+30*a,124-37*a,z+169-66*a];aim=[x+14,100-3*a,z+38];fov=27;
      } else if(t<10.52) {
        const a=ease(t,7.51,10.78);
        eye=[x+8+18*a,112+2*a,z+118-12*a];aim=[x+9,111-.41*a,z+11];fov=21.5;
      } else {
        const a=ease(t,10.32,12.55);
        eye=[x-35-18*a,80+15*a,z+146+29*a];aim=[x+14-10*pull,96+4*pull,z+18];fov=29;
        s.roll=.043-.103*pull;
      }
      s.cam(eye,eye,aim,aim,fov);
    }
    for(const {glove,side,sign} of gloves){
      glove.position.set(0,29,sign*14.72).applyQuaternion(handle.quaternion).add(handle.position);
      glove.rotation.z=-.062+.31*handle.rotation.z;
      mira.reach(side,at(glove,...brakeWrist),vec(-.56,-.89,.67*sign));
    }
  });
}
