/** The first voices from home. Kaito listens to the same receiver as Juno.
 * The spare cup meets his right ear before either of them laughs. */
import * as THREE from 'three';
import { cosmos } from './orbit.ts';
import { type Kit, type V3, WASH } from './toon.ts';
import type { FilmSet } from './stages.ts';
import { canvas, radioFace, receiver } from './station.ts';
import { at, brass, bronze, digit, ease, flex, focus, front, frontOf, ink, interior, lamp, navy, pulse, vec } from './lastWatch.ts';

const {sin,cos,PI}=Math;
const steel='#b0a796', wool='#f6cb9d', black='#242035';
const axis:V3=[0,0,PI/2];
function ear(k:Kit) {
  for (const [x,r,h,c] of [[-.47,3.82,2.5,black],[-1.23,3.7,1.34,navy],[-1.05,3.82,.28,steel],
    [-1.94,3.28,.54,black],[-2.19,2.8,.18,brass],[-2.34,2.54,.21,ink],[-2.48,1.29,.18,steel]] as const) {
    k.tube(r,r,h,c,{at:[x,0,0],n:32,rot:axis,gloss:c===black?.14:.46});
  }
  for(let i=0;i<18;i++){
    const t=i*PI/9;
    k.box(.3,.32,.84,navy,{at:[-2.54,1.99*sin(t),1.99*cos(t)],rot:[-t,0,0],r:.13,bare:true});
  }
  k.torus(3.12,1.14,'#e3b47d',{at:[1.27,0,0],rot:[0,PI/2,0],n:34});
  for(let i=0;i<31;i++){
    const t=i*2*PI/31;
    k.ball(1.24+.107*sin(i*5.35),1.24,1.48,i%4? wool:'#efc498',
      {at:[1.29+.18*sin(i*4.8),3.24*sin(t),3.24*cos(t)],rot:[-t,0,0],n:9,bare:true,gloss:WASH});
  }
  k.box(1.89,2.24,2.25,steel,{at:[-.58,-3.69,0],r:.39});
  k.tube(.68,.57,2.43,black,{at:[-.56,-5.24,0],n:8});
  k.tube(.73,.73,.4,brass,{at:[-.56,-5.88,0],n:9});
}

/** Circumaural monitor. X points forward in the head, right is local +Z.
 * The spring goes over the curls before disappearing behind the far side. */
export function monitor(k:Kit) {
  {
    const sign=1;
    const pad=(x:number,y:number,z:number):V3=>[x,y,sign*z];
    for(const [z,r,h,c] of [[11.21,3.84,2.55,wool],[12.35,3.96,.88,'#eed5b0'],[13.14,3.79,1.19,steel],
      [13.86,3.57,.64,black],[14.31,2.99,.36,navy],[14.58,2.59,.38,steel],[14.82,1.66,.28,black]] as const)
      k.tube(r,r,h,c,{at:pad(2.13,-.8,z),rot:front,n:28,gloss:.33});
    for(let i=0;i<34;i++){
      const t=i*PI/17;
      k.ball(1.19,.97,2.07,i%4? wool:'#e9bc8e',
        {at:[2.13+3.27*cos(t),-.81+3.31*sin(t),10.39+.22*sin(t*15)],rot:[0,.083*sin(t*5),t],n:10,bare:true,gloss:WASH});
    }
    k.box(1.18,7.38,1.04,steel,{at:pad(2.04,2.47,14.95),rot:[0,0,-.065],r:.32});
    k.tube(.73,.74,1.16,brass,{at:pad(1.99,-.78,15.22),rot:front,n:12});
    k.lock([pad(2.19,4.15,14.77),pad(2.25,8.43,13.3),pad(1.56,12.73,8.1),pad(.6,13.56,0)],.91,black,{n:22});
    k.lock([pad(2.9,4.15,15.06),pad(2.91,8.43,13.67),pad(2.12,12.81,8.21),pad(1.25,13.83,0)],.33,steel,{n:22});
    k.box(1.63,2.66,1.63,navy,{at:pad(2.33,4.84,14.9),rot:[-sign*.21,0,-.1],r:.25});
    for(const y of [4.07,4.59])k.box(.16,.17,.8,lamp,{at:pad(3.16,y,14.75),glow:.65});
  }
}

/** The padded back sits in the palm, with four separate fingers resting
 * on its near edge and a thumb hooked underneath the cable socket. */
function offered(k:Kit,glove='#34283b') {
  ear(k);
  k.limb([-4.32,-5.46,1.1],[-3.67,-.56,.71],2.39,2.36,glove);
  k.ball(1.83,3.23,2.71,glove,{at:[-3.9,-1.28,.91],rot:[0,.15,-.31],n:18});
  for(let i=0;i<4;i++){
    const top=2.62-1.36*i, end=.22+.44*sin(i*2.3);
    digit(k,[[-4.17,top-1.84,1.85],[-3.19,top-.64,3.03],[-1.48,top,3.77],[end,top-.08,3.74]],.722-.036*i,glove);
    k.lock([[-4.44,top-1.72,2.32],[-3.19,top-.36,3.65],[-1.53,top+.27,4.38]],.079,'#997e79',{tip:.03,n:8,bare:true});
  }
  digit(k,[[-4.57,-3.29,-.62],[-3.47,-1.1,-1.85],[-2.1,.46,-2.92],[-.64,.96,-3.12]],.99,glove);
}

function microphone(s:FilmSet){
  const mic=s.make('Ribbon microphone',k=>{
    k.box(7.9,13.6,6.86,bronze,{r:3.42});
    k.box(7.36,11.8,6.72,'#271d27',{at:[0,0,.48],r:3.33});
    for(let i=-5;i<=5;i++) {
      const y=i*.919,w=3.27-.045*i*i;
      k.lock([[-w,y,1.31],[-w+.67,y,3.25],[0,y,3.99],[w-.67,y,3.25],[w,y,1.31]],.207,brass,{n:10,bare:true});
    }
    k.box(1.18,11.16,.66,brass,{at:[0,0,4.07],r:.31});
    k.tube(.85,.82,.59,'#dda561',{at:[0,1.14,4.51],rot:front,n:12});
    k.lock([[-5.03,.41,0],[-5.04,6.42,0],[-4.29,8.37,0],[0,8.71,0],[4.29,8.37,0],[5.04,6.42,0],[5.03,.41,0]],.41,brass,{n:24});
    k.tube(1.37,1.57,1.69,brass,{at:[0,9.34,0]});
    k.tube(.81,1.06,32,ink,{at:[0,25.3,0]});
    for (const sign of [-1,1])k.tube(1.34,1.46,2.68,brass,{at:[4.29*sign,.41,0],rot:axis});
  },-28.53,117.3,21,-.42);
  s.tick(({t})=>{
    mic.rotation.z=-.142+.034*sin(t*1.63);
    mic.position.x=-28.52+1.17*sin(t*1.63);
  });
  return mic;
}

function shortwave(s:FilmSet) {
  cosmos(s,'navy');
  s.make('Radio booth',k=>{
    k.box(200,12,12,navy,{at:[0,89,-30],r:2});
    for(const side of [-1,1]){
      k.box(81,135,14,navy,{at:[side*85,98,-47],r:2});
      for(const x of [41.67,43.4]) k.box(.38,123,.96,brass,{at:[x*side,102,-40.1]});
      k.box(4.24,150,7,'#433749',{at:[side*42,99,-44],r:.71});
      k.box(89,1.13,4,brass,{at:[0,95.67,-32]});
      k.box(4.4,123,7,navy,{at:[side*17,112,-48],rot:[0,0,-.174*side],r:1.23});
      for(let i=-1;i<4;i++)
        k.tube(.49,.48,.38,brass,{at:[41.73*side,95+12*i,-40.31],rot:front,n:8});
      k.box(17,43,10,'#5c2c35',{at:[side*21.61,87,-12],rot:[-.16,0,0],r:3.8});
      for(let i=0;i<5;i++) k.box(3.58,38,4,'#753539',{at:[side*(14.72+3.43*i),87,-8],rot:[-.16,0,0],r:1.65});
    }
    k.box(138,2,12,ink,{at:[0,92,-35],r:.54});
    k.box(30,94,21,ink,{at:[47.7,109,-23],r:1.34});
    for(let j=-2;j<2;j++){
      k.box(31,5.87,8,navy,{at:[48.4,117.3+17*j,-13],r:.57});
      for(let i=0;i<10;i++) {
        const x=35.92+i*2.71,y=117.3+17*j;
        k.box(1.6,3.86,2.03,ink,{at:[x,y,-9],r:.38});
        k.box(.95,.94,.64,i%3===2?'#78b9bd':lamp,{at:[x,y+.67,-7.87],glow:.75+(i+2*j+14)%4*.25});
        k.box(.97,1.32,.64,'#676177',{at:[x,y-.61,-7.87]});
      }
    }
  });
  for(let i=-1;i<2;i++){
    const radio=s.make('radio-set',receiver,48,125.76+i*17,-10,-.13,.026);
    const plate=canvas(s,1260,586,.39,23,radioFace);
    radio.add(plate);
    const g=s.glow('#ff9727',13,.3,45.6,125.76+i*17,-7);
    s.tick(({t})=>{g.material.opacity=.22+.11*sin(t*3.54+i*3.6);});
  }
  for(const x of [35.92,38.63,41.34]){
    const g=s.glow('#ff8a38',6.36,.37,x,117.97,-6.1);
    s.tick(({t})=>{g.material.opacity=.1+.44*Math.abs(sin(4.64*t+x)*cos(2.13*t));});
  }
  s.glow('#6a94ed',78,.14,-24,116,-33);
  s.drift(122,[146,91,82],.47,'#dcc9b4',[.42,1.58,.03],110);
}

export function sisters(s: FilmSet) {
  interior(s,-1);
  shortwave(s);
  const mic=microphone(s);
  const j=s.actor('juno',-17.8,0,frontOf+.37,'sit',{onAir:true},23);
  const k=s.actor('kaito',20.41,3.81,frontOf-.51,'sit',{},25.79);
  j.restMood=k.restMood='warm';
  s.reactions.push([k, 'calm']);
  const right=s.make('Cloud monitor',monitor);
  const spare=s.make('Spare earpiece',offered);
  const lead=flex(s,.238,black);
  const desk=vec(2,88,23);
  const axis=new THREE.Quaternion().setFromAxisAngle(vec(0,1,0),PI/2);
  const initial=new THREE.Quaternion().setFromAxisAngle(vec(0,0,1),-.93);
  const air=s.glow('#ff9c47',63,.126,36,127,13);
  const moon=s.glow('#699fea',51,.14,-28,127,10);
  focus(s,j.root,k.root,right,spare,lead.line,mic,air,moon);
  s.tick(({t})=>{
    const turn=ease(t,.54,1.63), pass=ease(t,1.01,3.02), meet=ease(t,1.77,3.64);
    const join=ease(t,3.35,4.33), grin=ease(t,4.24,4.91)-ease(t,6.88,7.71);
    const peal=pulse(t,4.91,.28)+.8*pulse(t,5.54,.26)+.57*pulse(t,6.18,.37);
    const lookBack=ease(t,6.38,7.78);
    const jTilt=.078+.132*turn+.105*peal-.064*lookBack;
    j.leanTowards(.12*turn,.128+sin(t*2.41)*.017-.054*peal,-.031-.037*join);
    j.holdDirection(-.075+.31*turn-.16*grin,.036+.071*turn+.16*grin+.043*peal,-jTilt);
    j.glance(.18+.66*ease(t,.39,.57)-.41*grin,-.106+.183*turn);
    j.speak('warm',grin*(.47+.5*peal),grin>.73||pulse(t,.971,.11)>.52||pulse(t,8.55,.11)>.58,grin>.32?2:0);
    const answer=pulse(t,5.71,.37)+.76*pulse(t,6.53,.29);
    k.leanTowards(-.048*meet,.078+.14*meet-.035*answer+.018*sin(2.14*t),.146*meet);
    k.holdDirection(.31-.36*meet-.124*lookBack,-.168+.057*meet+.077*answer-.036*lookBack,
      -.059+.304*meet+.034*answer+.032*sin(t*2.24));
    k.glance(-.16-.69*ease(t,1.27,1.42)+.69*join-.63*ease(t,6.51,6.67),-.223+.19*meet);
    k.speak(t<3.38?'calm':'warm',.43*answer,(t>3.17&&t<3.34)||(t>5.48&&t<5.92)||pulse(t,7.96,.114)>.44,answer>.48?1:0);

    right.position.copy(j.eyes(new THREE.Vector3()));
    j.headRotation(right.quaternion);
    const offer=vec(-5.92,96.84+.4*sin(t*2.36),14.2);
    spare.position.copy(offer).lerp(k.headPoint(3.73,-1.26,18.56),pass);
    spare.position.z+=5.32*sin(PI*pass);
    spare.position.y+=2.31*sin(PI*pass);
    k.headRotation(spare.quaternion).multiply(axis).slerp(initial,1-pass);
    j.reach('L',at(spare,-4.53,-6.09,1.17),vec(.74,-1,.8));
    lead.pose(at(spare,-.57,-6.26,0),desk,36,2.87+.96*sin(t*2.41)*sin(PI*pass));
  });
  s.cam([-6.19,109,137],[6.9,112,103],[-3.31,109.21,0],[.32,112.4,0],22.43);
}
