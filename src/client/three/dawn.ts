/** The electrical limit and the instant of contact are both on the
 * same timeline as the calls in Three Seconds. */
import { KEY_DEPTH } from './commandChair.ts';
import * as THREE from 'three';
import { SUN } from '../../story/luna.ts';
import { helm } from './quarterdeck.ts';
import { column, lever } from './command.ts';
import { brakeWrist, clench } from './counterweight.ts';
import { at, brass, ease, focus, front, frontOf, ink, lamp, navy, pulse, vec } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';
import { video } from '../video.ts';

const {sin,cos,PI}=Math;
const red='#d3332b', ivory='#eee0be', blue='#68e6f8';

const aim=(n:number)=>1.96-3.92*n/120;
export function powerAt(t:number){
  return 17+9*ease(t,SUN.cover,24.25)
    +54*ease(t,SUN.route+.86,SUN.eighty)
    +20*ease(t,SUN.eighty+.37,SUN.hundred)
    +20*ease(t,50.47,SUN.overload);
}

/** A baked dial face sits under a live hand, glass lip and clamp. */
function meter(s:FilmSet,bed:THREE.Group){
  const dial=s.make('Dawn ammeter',k=>{
    k.box(14,26,6,navy,{at:[0,-28,-1],r:1});
    k.tube(21.14,21.4,4.62,navy,{rot:front,n:58});
    k.torus(20.49,1.34,brass,{at:[0,0,2.3],n:64,gloss:.96});
    k.torus(19.47,.51,ink,{at:[0,0,2.61],n:64});
    for(const sign of [-1,1]){
      k.box(46,3.46,4.76,ink,{at:[0,14*sign,0],r:.63});
      for(const x of [-21,21])k.tube(1.16,.88,1.54,brass,{at:[x,14*sign,3],rot:front,n:8});
    }
  });
  bed.add(dial);dial.position.set(64.6,87,0);dial.rotation.y=-PI/2;
  const face=document.createElement('canvas');
  face.width=face.height=768;
  const ctx=face.getContext('2d')!;
  ctx.translate(384,384);
  const grad=ctx.createRadialGradient(0,0,60,0,0,394);
  grad.addColorStop(0,'#fff5de');grad.addColorStop(.8,'#edc890');grad.addColorStop(1,'#9d623e');
  ctx.fillStyle=grad;ctx.fillRect(-384,-384,768,768);
  ctx.beginPath();ctx.arc(0,0,332,-PI/2-aim(100),-PI/2-aim(120));ctx.lineWidth=74;
  ctx.strokeStyle='#c84027';ctx.stroke();
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(let j=0;j<=60;j++){
    const n=j*2,a=-aim(n);
    ctx.save();ctx.rotate(a);ctx.fillStyle=n>=100?'#fff2c7':'#202133';
    ctx.fillRect(-3,-357,j%5?5:9,j%5?28:63);
    ctx.restore();
    if(j%10===0){
      ctx.font='bold 52px Georgia,serif';
      ctx.fillStyle=n>=100?'#982627':'#35243b';
      ctx.fillText(String(n),244*sin(a),-244*cos(a));
    }
  }
  ctx.fillStyle='#752336';ctx.font='bold 33px sans-serif';ctx.fillText('DAWN    /    %',0,167);
  ctx.fillRect(-128,205,256,4);
  ctx.font='bold 23px sans-serif';ctx.fillText('MAX     3   SEC',0,248);
  const map=new THREE.CanvasTexture(face);map.colorSpace=THREE.SRGBColorSpace;
  const glass=new THREE.Mesh(new THREE.CircleGeometry(19.6,64),new THREE.MeshBasicMaterial({map}));
  s.own(glass.geometry,map);
  glass.position.z=2.72;dial.add(glass);
  const pointer=s.make('Output arm',k=>{
    // Leave the numerals unobstructed. Two narrow tines frame the
    // indicated value and meet at the illuminated tip above the scale.
    k.limb([0,-4,0],[0,9.1,0],1.06,.47,ink,{n:6});
    k.limb([0,0,.49],[0,9,.49],.45,.15,red,{n:6});
    for(const d of [-1,1]){
      k.limb([0,8.89,.22],[d*3.12,10.76,.22],.27,.146,red,{n:6});
      k.limb([d*3.12,10.76,.22],[d*3.12,14.24,.22],.147,.133,red,{n:6});
      k.limb([d*3.12,14.24,.22],[0,16.36,.22],.135,.24,red,{n:6});
    }
    k.limb([0,16,.28],[0,18.42,.28],.96,.12,ink,{n:8});
    k.tube(1.79,2.22,1.23,brass,{at:[0,0,.49],rot:front});
    k.tube(.86,.86,1.53,ink,{at:[0,0,.89],rot:front});
  });
  dial.add(pointer);pointer.position.z=3.87;
  const leak=s.flare('#ff4417',16,18,-7,5,dial);
  return (n:number,t:number)=>{
    pointer.rotation.z=aim(n)+(.007+.031*ease(n,97,120))*sin(45*t);
    leak(ease(n,100,120)*(.26+.094*sin(8*t)));
  };
}

function breaker(s:FilmSet,live:boolean) {
  const station=helm(s);
  const x=30,z=121,yaw=frontOf-.14;
  const mira=s.actor('mira',x,z,yaw,'brace');
  const captain=station.m;
  const scout=s.actor('kaito',-71,8,frontOf+.29,'brace');
  for(const actor of [mira,captain,scout]){
    actor.restMood='stern';
    for(const feel of ['stern','sad','shock','calm'] as const)s.reactions.push([actor,feel]);
  }
  const bed=s.make('Bow supply',column,x,0,z,yaw);
  const handle=s.make('Cannon throttle',lever);
  bed.add(handle);
  handle.position.set(35,54,0);
  const dial=meter(s,bed);
  const lock=s.make('Safety collar',g=>{
    g.torus(4.18,1.64,red,{n:24});
    g.limb([0,4,0],[0,11,0],2.18,2.47,red);
    g.box(6,4.4,3.68,brass,{at:[0,10.72,0],r:.97});
  });
  handle.add(lock);lock.position.set(0,29,20);
  const gloves=(['R','L'] as const).map(side=>{
    const sign=side==='R'?1:-1;
    const hand=s.make('Supply grip '+side,k=>clench(k,'#553042','#d05b48',brass,sign));
    bed.add(hand);
    return {hand,side,sign};
  });
  const gage=s.glow('#ff5b24',169,.03,x,91,z+54);
  const arc=s.glow('#ffe6bd',231,.035,-37,118,267);
  focus(s,bed,mira.root,...station.subjects,scout.root);
  s.insert!.aperture=.39;
  if(live)s.jolt(SUN.overload-SUN.route,.37);
  s.tick(({t:local,speaker})=>{
    const t=(live?SUN.route:SUN.bridge)+local;
    const fast=ease(t,SUN.route,SUN.eighty);
    const value=powerAt(t);
    const surge=ease(value,98,120);
    const light=video.flash==='low'?.29:1;
    dial(value,t);
    const heat=(surge*.36+fast*.24)*light;
    gage.material.opacity=.046+heat*(.76+.17*sin(t*12.94));
    s.lights.sun.intensity=2.07-fast*.96+heat*.21;
    s.lights.sun.color.set('#ffe2ad').lerp(new THREE.Color('#ff8163'),surge);
    arc.material.opacity=.05+.31*fast*light;
    lock.rotation.z=1.68*ease(t,20.6,SUN.cover)+.13*pulse(t,SUN.cover,.116);
    const click=pulse(t,SUN.cover,.21)+pulse(t,24.05,.22);
    const call=live?pulse(t,40.48,.88):pulse(t,21.46,.92);
    const shove=pulse(t,43.91,.32)+pulse(t,SUN.hundred,.21)+pulse(t,52.24,.33);
    const faceCaptain=ease(t,17.38,19.56)-ease(t,22.19,23.72)+ease(t,28.01,29.92)-ease(t,39.77,41.81);
    const faceLever=1-faceCaptain;
    const glance=ease(t,24.41,25.24)-ease(t,28.12,28.96);
    const lookBack=ease(t,12.14,13.07)-ease(t,16.62,17.22);
    scout.bendKnees(2.11,.17+.052*sin(t),.19);
    scout.holdDirection(.24+.26*pulse(t,13,.96),-.127+.168*call+.047*sin(t*2),.012);
    scout.glance(.15+.34*call,-.13);
    captain.leanTowards(-.061+.13*lookBack,.124+.073*glance+.017*sin(t*2),.024);
    captain.holdDirection(.31-.328*ease(t,17.05,17.94)+.26*lookBack+.073*sin(t*1.41),
      -.036-.169*glance-.094*pulse(t,38.21,.31)+.033*sin(2.17*t),.04+.051*pulse(t,32.24,.7));
    captain.glance(.24*lookBack,-.21*glance);
    station.comms(t);
    mira.bendKnees(3.7+1.61*shove,.248-.119*faceCaptain+.066*shove,-.261*faceCaptain);
    mira.holdDirection(-.01-.92*faceCaptain+.114*call,-.27*faceLever+.156*call-.057*click+.186*surge,.05+.077*faceCaptain);
    mira.glance(-.76*faceCaptain,-.38*faceLever+.11*surge);
    if(speaker!=='mira')mira.speak('stern',0,pulse(t,31.7,.119)>.5);
    if(speaker!=='maro')captain.speak(fast>.1?'shock':'stern',0,pulse(t,35.72,.119)>.44);
    handle.rotation.z=.013+.107*ease(t,23.14,24.12)+.23*fast+.173*ease(t,45.58,46.54)+.236*surge+.019*shove;
    for(const {hand,side,sign} of gloves){
      hand.position.set(0,29,sign*14.72).applyQuaternion(handle.quaternion).add(handle.position);
      hand.rotation.z=-.059+.31*handle.rotation.z;
      mira.reach(side,at(hand,...brakeWrist),vec(-.72,-1,.69*sign));
    }
    const ride=(eye:V3,aim:V3,lens:number)=>s.cam(eye,eye,aim,aim,lens);
    const cockpit=(x:number,y:number,z:number):V3=>at(bed,x,y,z).toArray();
    if(t<12.84)station.shot([65-9*local,72,136-5*local],[2,80+2*local,8],27.9);
    else if(t<SUN.surface)ride([-63,119,98],[-73,111,19],24.31);
    else if(t<22.81||t>=28.41&&t<31.71||t>=34.01&&t<37.07||t>=39.54&&t<43.23||t>52.58){
      const back=t<31?ease(t,18.11,24.12):t<39?ease(t,34,37.2):ease(t,39.1,43.5);
      ride([-52+38*back,111+7*back,224-13*back],[27,110.5-1.32*back,126],t>51?20.41:24.72);
    }else if(t<24.85||t>=43.23&&t<44.39){
      ride(cockpit(63,94,51),cockpit(29,81,8),29.2);
    }else if(t<27.13||t>=31.71&&t<34.01||t>=37.07&&t<39.54){
      const a=ease(t,24.76,38.49);
      station.shot([-43+21*a,86-3*a,126-29*a],[-2,85.36,8],24.72-3.7*a);
    }else{
      const a=ease(t,44.32,47.63);
      ride(cockpit(26+3*a,96-8*a,6-5*a),cockpit(64.6,86.48,.66+3*surge),70.83-2.03*surge);
    }
  });
}
export const redLine=(s:FilmSet)=>breaker(s,false);
export const overdrive=(s:FilmSet)=>breaker(s,true);

export function fireOrder(s:FilmSet){
  const station=helm(s);
  const captain=station.m;
  focus(s,...station.subjects);
  captain.restMood='stern';
  s.light('#ffa053',1.51,'#969fd7','#4e3868',.78,[.78,.28,.16],
    {rim:'#ff7537',shade:'#312046',warm:'#db5745',reach:352});
  s.tick(({t})=>{
    const thrust=ease(t,.1,.64);
    captain.leanTowards(-.09,.161+.131*thrust,.04);
    captain.holdDirection(.11-.091*thrust,.011-.087*thrust,.04+.03*thrust);
    captain.glance(.24-.16*thrust,.04-.14*thrust);
    station.comms(t);
    station.shot([18-9*thrust,78-4*thrust,97-12*thrust],[2,86,12],24.06);
  });
}

/** Juno can barely hold the wheel. A match cut to the captain's own
 * hand on her armrest answers the pilot before Maro says a word. */
export function blindFlight(s:FilmSet){
  const station=helm(s);
  s.light('#b7defc',1.26,'#7187bd','#42366a',.88,[-.17,.76,.7],{rim:'#73fafb',shade:'#1e2355',warm:'#eecea2',reach:358});
  s.lights.sun.castShadow=false;
  const j=s.actor('juno',-16,115,frontOf,'brace',{onAir:true});
  const m=station.m;
  j.restMood=m.restMood='sad';
  s.reactions.push([j,'sad'],[m,'sad'],[m,'stern'],[j,'shock']);
  const desk=s.make('Dawn • steering gear',k=>{
    k.box(88,9,39,ink,{at:[0,4,11],r:3});
    k.box(56,81,24,navy,{at:[0,44,12],r:5});
    for(const d of [-1,1]){
      k.box(4.2,72,27,brass,{at:[19*d,43,11],r:.75});
      k.box(24,4,28,ink,{at:[27*d,74,12],r:1.9});
      for(let i=0;i<4;i++) {
        k.tube(2.22,2.44,3,ink,{at:[27*d,76,1+6*i]});
        k.tube(1.87,2.11,2,i===0?blue:lamp,{at:[27*d,77,1+6*i],glow:1.3});
      }
    }
    k.tube(16.5,16.5,21,ink,{at:[0,82,15],rot:front,n:28});
    k.torus(13.5,2.31,brass,{at:[0,82,25],n:36});
    k.tube(11.72,11.72,8,navy,{at:[0,82,26],rot:front,n:26});
    k.torus(9,.75,blue,{at:[0,82,30],n:32,glow:1.21});
    k.tube(7,7,5,ink,{at:[0,82,32],rot:front,n:8});
  },-16,0,145);
  const wheel=s.make('Dawn • control yoke',k=>{
    k.tube(6.2,6.2,16,brass,{at:[0,-6,7],rot:front,n:12});
    k.limb([-21,-5,0],[21,-5,0],2.77,2.77,navy);
    k.tube(5.4,5.4,7,ink,{at:[0,-6,0],rot:front,n:12});
    for(const side of [-1,1]){
      k.limb([10*side,0,0],[22*side,0,0],2.09,2.09,brass);
      for(const x of [8,22])k.tube(3.44,3.44,2,red,{at:[x*side,0,0],rot:[0,0,PI/2],n:12});
      k.limb([21*side,-5,0],[22*side,0,0],2.29,2.29,ink);
      k.limb([8*side,0,0],[1*side,-5,0],1.8,2.44,ink);
    }
  },-16,88,145);
  const grips=(['L','R'] as const).map(side=>{
    const sign=side==='R'?1:-1;
    const glove=s.make('Pilot grip '+side,k=>clench(k,ivory,navy,brass,sign));
    wheel.add(glove);
    glove.position.set(-15*sign,0,0);
    glove.rotation.y=frontOf;
    return {glove,side,sign};
  });
  const ember=s.glow('#fba653',276,.81,-75,103,224);
  const lampLight=s.glow('#6fceff',113,.44,-17,84,171);
  focus(s,...station.subjects,j.root,desk,wheel);
  s.insert!.aperture=.359;
  s.tick(({t:dt,speaker})=>{
    const t=dt+SUN.dark;
    const look=ease(t,71.61,73.89)-ease(t,78.07,81.33);
    const steady=ease(t,75.93,SUN.answer);
    const recover=ease(t,79.46,83.41);
    const give=ease(t,SUN.answer,81.02);
    const gold=ease(t,63.41,69.57);
    ember.material.opacity=(1-.79*gold)*.5;
    lampLight.material.opacity=.22+.17*cos(t*2);
    s.lights.sun.intensity=.793+gold*.64+.57*steady;
    s.lights.sun.color.set('#729acb').lerp(new THREE.Color('#ffd0ae'),.47*gold+.53*give);
    const shake=(.23+.77*ease(t,70.91,SUN.shake))*(1-.93*give);
    const roll=shake*(.042*sin(39.2*t)+.037*sin(46.21*t)+.014*sin(33*t));
    wheel.rotation.z=roll;
    wheel.position.set(-16+shake*.16*sin(52*t),88+shake*.34*sin(t*38.4),145);
    j.bendKnees(3.21+.75*look,.194+.167*look-.12*give,.08*look-.22*give);
    j.holdDirection(-.04-1.05*give+.28*recover,-.12-.49*look+.076*recover,.11*look+.04*sin(t));
    j.glance(.14-.84*give,-.27-.31*look);
    if(speaker!=='juno')j.speak(t<72?'shock':'sad',0,pulse(t,72.85,.137)>.4||pulse(t,80.88,.173)>.31);
    for(const {glove,side,sign} of grips)j.reach(side,at(glove,...brakeWrist),vec(-.63,-1,.57*sign));
    m.leanTowards(-.09-.13*look,.13+.12*look-.071*recover,.04*look);
    m.holdDirection(-.11-.349*look+.31*recover,-.039-.54*look+.1*steady-.14*pulse(t,79.86,.31),-.048+.031*sin(1.38*t));
    m.glance(-.12+.31*recover,-.12-.44*look);
    if(speaker!=='maro')m.speak('sad',0,pulse(t,77.83,.27)>.37||pulse(t,81.29,.13)>.4);
    station.comms(t,undefined,0,(.21+.78*steady)*(1-.87*recover));
    const view=(eye:V3,aim:V3,lens:number)=>s.cam(eye,eye,aim,aim,lens);
    if(t<66.31){
      const u=ease(t,62,67.76);
      view([114-54*u,107+12*u,286-35*u],[-71+41*u,104,112],27.97);
    }else if(t<73.49){
      const u=ease(t,66,73.88);
      view([30-19*u,119-12*u,255-44*u],[-15,110-3*look,122],22.62);
    }else if(t<SUN.answer){
      const u=ease(t,73.26,SUN.answer+.32);
      view([-72+9*u,124-16*u,176-14*u],[-27,89,145],25.37-3.5*u);
    }else if(t<79.73){
      const u=ease(t,SUN.answer-.06,79.97);
      station.shot([-63+12*u,68+3*u,KEY_DEPTH+5+7*u],[-18,53,KEY_DEPTH-4],21.74);
    }else if(t<83.21){
      const u=ease(t,79.24,83.36);
      station.shot([-42+18*u,85+4*u,96-15*u],[-3,86,8],23.87);
    }else{
      const u=ease(t,82.81,86.69);
      view([-78-16*u,119+6*u,208-16*u],[-23-8*u,109,116],22.63);
    }
  });
}
