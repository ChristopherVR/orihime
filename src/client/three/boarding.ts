/** Inside the Shield. Let both pilots play the joke in one cabin.
 * The engine lever and the lamp above it share the first beat of the launch. */
import { brakeWrist, clench } from './counterweight.ts';
import { at, brass, ease, focus, front, frontOf, ink, interior, lamp, navy, pulse, vec } from './lastWatch.ts';
import { cosmos } from './orbit.ts';
import type { FilmSet } from './stages.ts';
import type { Kit, V3 } from './toon.ts';

const {PI,sin}=Math;
const rail='#4a5671', body='#2a3048', gasket='#101126', rust='#803039', blue='#61edec';

function seats(k:Kit) {
  for (const side of [-1,1]) {
    const x=side*25;
    k.box(38,51,6,body,{at:[x,82,-15],r:3.1});
    k.box(36,47,4,rust,{at:[x,83,-11],r:1.69});
    for(let i=-2;i<=2;i++){
      k.box(6.9,42,3.61,'#98453d',{at:[x+6.6*i,84,-9.1],r:1.64});
    }
    k.box(21,26,7,ink,{at:[x,113,-18],r:2.36});
    k.box(23,23,5,body,{at:[x,114,-14],r:2.18});
    for(let i=-1;i<=1;i++) k.box(6.7,18,5,'#492331',{at:[x+i*6.3,113,-12.5],r:1.62});
    for(const d of [-1,1]){
      const r=x+14.5*d;
      k.limb([r,86,-15],[r,105,-12],3.58,3.58,body);
      k.limb([r,104,-12],[x+10*d,117,-16],3.58,2.32,rail);
      k.box(5,10,2.68,ink,{at:[r,99.6,-9],r:.63});
      for(let i=-1;i<=1;i++)k.box(3.49,1.17,.38,i===1?lamp:brass,{at:[r,100+2.11*i,-7.55],glow:i===1?1:.1});
    }
    k.box(6,68,13,body,{at:[side*4.26,56,24],r:1.64});
    k.tube(6,6,13,brass,{at:[side*2.67,71,26],rot:[0,0,PI/2]});
    k.box(37,42,8,ink,{at:[x,69,48],r:1.87,rot:[-.28,0,0]});
    k.box(35.61,1.41,12.4,rail,{at:[x,90,43.5],r:.61});
    k.box(34,1.94,.39,brass,{at:[x,77,50],r:.21});
    for(let i=-4;i<=4;i++){
      const u=x+i*3.41;
      k.box(1.62,2.57,1.71,i%3?body:rust,{at:[u,91,44],r:.38});
      k.box(1.24,1.16,1.81,i%2?lamp:blue,{at:[u,91.9,44],r:.33,glow:.98});
    }
  }
}

function canopy(k:Kit) {
  k.box(124,17,121,body,{at:[0,40,6]});
  for(const side of [-1,1]) {
    for(let i=0;i<3;i++) {
      const s=56-i*4;
      k.lock([[side*s,70,-42],[side*s,130,-42],[side*(s-16),150,-42],[side*(s-46),155,-42]],i?1.07:3.76,i===1?brass:rail);
    }
    k.lock([[side*49,136,-40],[side*54,147,-13],[side*64,164,53]],3.11,body);
    k.lock([[side*48,136,-38],[side*53,146,-12],[side*63,162,54]],.48,lamp);
    k.box(33,75,86,navy,{at:[side*66,69,-2],r:6});
    k.box(12,31,17,rail,{at:[side*53,107,-4],r:2.34});
    k.box(9.18,28,2,ink,{at:[side*53,108,4],r:1.54});
    for(let i=-3;i<4;i++) {
      k.box(5.21,2.13,1.32,i%3?brass:lamp,{at:[side*53,109+i*3.33,5],r:.64,glow:i%3?.3:1.17});
    }
  }
  k.box(122,5,9,ink,{at:[0,104,-46],r:.85});
  k.box(118,.91,4,brass,{at:[0,106.78,-47],r:.28});
  k.box(3.73,85,4,navy,{at:[1.84,118,-47],r:.78,rot:[0,0,-.124]});
  for(let j=0;j<4;j++){
    const z=-94-75*j;
    k.box(560,23,39,ink,{at:[0,57,z],r:3});
    k.box(560,2,13,brass,{at:[0,69,z],r:1});
    for(let i=-5;i<=5;i++) {
      const x=i*47;
      k.box(36,3,9,i%2?lamp:blue,{at:[x,61,z+21],glow:.92});
      if(j<3&&i%2===0) {
        k.limb([x,61,z],[x+27,219,z],3,3,body,{n:8});
        k.limb([x,61,z],[x-26,219,z],3,3,body,{n:8});
      }
    }
  }
}

export function twoSeats(s: FilmSet) {
  interior(s,-1);
  cosmos(s,'violet');
  s.make('Shuttle glazing',canopy);
  const chairs=s.make('Shuttle pilots',seats);
  const lever=s.make('Shuttle throttle',k=>{
    k.tube(2.23,2.23,13,brass,{at:[0,6.5,0],n:9});
    k.tube(1.18,1.18,8.5,rail,{at:[0,13,0],n:10});
    k.tube(2.12,2.12,15,gasket,{at:[0,17,0],n:13,rot:front});
    for(const d of [-1,1]) k.tube(2.41,2.41,2.1,brass,{at:[0,17,d*7.32],rot:front,n:10});
  },0,71,26,frontOf);
  const hand=s.make('Shuttle pilot glove',k=>clench(k,'#fff1d1',rust,lamp,-1));
  const brace=s.make('Co-pilot handle',k=>{
    for(const dz of [-7.75,7.75]) {
      k.limb([13,0,dz],[19,0,dz],2.14,2.14,ink,{n:10});
      k.limb([0,0,dz],[13,0,dz],2.14,2.14,rail,{n:10});
      k.tube(2.62,2.62,2.31,brass,{at:[0,0,dz],n:12,rot:front});
    }
    k.tube(2.03,2.03,19,ink,{rot:front,n:14});
    clench(k,'#f7ebd3',rust,brass);
  },17,87,27,frontOf);
  const j=s.actor('juno',-23,0,frontOf+.16,'sit',{},24.24);
  const k=s.actor('kaito',23.6,0,frontOf-.16,'sit',{},26.37);
  j.restMood='warm';
  k.restMood='stern';
  s.reactions.push([k,'warm'],[j,'calm']);
  const ignition=s.glow('#ffbc63',104,.28,-38,103,-68);
  const cold=s.glow('#61e8ff',79,.27,39,126,-53);
  focus(s,j.root,k.root,chairs,lever,hand,brace,cold,ignition);
  s.insert!.aperture=.286;
  s.tick(({t,mouth,blink,lip,speaker})=>{
    const see=ease(t,1.83,2.61),reply=ease(t,3.83,5.29);
    const swallow=pulse(t,9.42,.26);
    const forward=ease(t,9.36,10.69);
    const launch=ease(t,11.21,12.4);
    const start=ease(t,10.74,11.25)-ease(t,11.26,11.66);
    const laugh=pulse(t,10.72,.123)+.64*pulse(t,10.95,.121)+.4*pulse(t,11.14,.105);
    const junoNod=.124*pulse(t,4.42,.32)+.121*pulse(t,9.16,.151);
    const look=see-forward;
    j.leanTowards(.19*look,.071+.173*see-.12*forward+.123*launch,-.078*look+.081*launch);
    j.holdDirection(.038+.77*look+.047*start,.076+.12*look-junoNod+.12*start-.121*forward,
      -.054-.14*look+.082*start);
    j.glance(.22+.74*ease(t,1.35,1.68)-.95*ease(t,9.23,9.49),.123-.09*see-.383*forward+.23*launch);
    j.speak(t<2.1?'calm':'warm',speaker==='juno'?(laugh>.18?Math.max(mouth,.43*laugh):mouth):0,
      (speaker==='juno'&&blink)||laugh>.23||pulse(t,1.79,.14)>.56,(speaker==='juno'&&laugh<.18)?lip:laugh>.23?1:0);
    const turn=reply-ease(t,11.34,12.62);
    const recoil=pulse(t,4.67,.38);
    k.leanTowards(-.22*turn,.122-.18*recoil-.082*swallow-.117*launch,.14*launch);
    k.holdDirection(-.039-.77*turn,.028+.091*recoil-.096*turn-.12*swallow+.14*pulse(t,6.43,.54),.052+.112*turn);
    k.glance(-.2-.72*ease(t,3.31,3.63)+.86*ease(t,11.33,11.58),.136-.22*reply-.34*swallow);
    k.speak(t>10.31?'warm':'stern',speaker==='kaito'?mouth:0,
      (speaker==='kaito'&&blink)||swallow>.65||pulse(t,4.58,.137)>.47,speaker==='kaito'?lip:0);
    lever.rotation.z=.415-.73*launch;
    hand.position.copy(at(lever,0,17,0));
    hand.rotation.set(0,frontOf,.24*lever.rotation.z,'YZX');
    j.reachFrom('L',at(hand,...brakeWrist),vec(-12,79,-2));
    k.reachFrom('R',at(brace,...brakeWrist),vec(11.5,75,3));
    ignition.material.opacity=.21+.33*launch;
    cold.material.opacity=.28+.12*sin(1.53*t)+.39*launch;
    let eye:V3,aim:V3,angle:number;
    if(t<2.84) {
      const u=ease(t,-.24,3.47);
      eye=[41-12*u,112+4*u,169-19*u];aim=[4-2*u,108,4];angle=26.4;
    } else if(t<5.36 || t>=8.39&&t<9.73) {
      const u=t<5.36?ease(t,2.54,5.59):1;
      eye=[31-10*u,119-5*u,70-4*u];aim=[-17.9,112,4];angle=t<5.36?26.71:20.82;
    } else if(t<8.39) {
      const u=ease(t,5.08,8.78);
      eye=[-24+11*u,115+5*u,77-3*u];aim=[20,115,5];angle=24.82;
    } else {
      const u=ease(t,9.14,12.72);
      eye=[-28+21*u,121-26*u,124+53*u];aim=[-2,109-7.3*u,6];angle=28;
    }
    s.roll=-.039*launch;
    s.cam(eye,eye,aim,aim,angle);
  });
}
