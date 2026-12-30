/** A contact transmitter built into 07's pressure hull. Its blue coil
 * is the other end of the channel Vane used to hail us over Jupiter. */
import * as THREE from 'three';
import { PIER } from '../../story/nightforge.ts';
import { suburbs } from './armistice.ts';
import { brokenHalf } from './brokenSabre.ts';
import type { Glove } from './fitting.ts';
import { fold } from './gestures.ts';
import { glove } from './keptPlace.ts';
import { brass, ease, focus, ink, lamp, navy, pulse, vec } from './lastWatch.ts';
import { cosmos } from './orbit.ts';
import { world } from './planets.ts';
import type { FilmSet } from './stages.ts';
import { dice, type V3 } from './toon.ts';

const {PI,cos,sin,max}=Math;
const red='#843046',gold='#c78c4a',teal='#57eff3',cream='#efbe84';
const end:V3=[0,0,-PI/2];
const point:V3=[-24.75,75,12];
const seat=17;

function compartment(s:FilmSet,after:boolean) {
  world(cosmos(s,'violet'),'forge',{x:.34,y:1.48,r:1.17,light:-1.13,full:after?.49:.34});
  s.light('#ffc391',1.92,'#8195e3','#84354b',1.045,[-.59,.36,.57],
    {rim:after?'#ffd381':'#96deff',shade:'#22193f',warm:'#ffa05a',reach:243});
  s.lights.sun.castShadow=false;
  s.para=.41;
  s.drift(236,[1051,463,933],1.49,'#ffb568',[83,-31,0],64);
  const city=s.add(new THREE.Group(),0,-132,-389);
  for(let j=0;j<9;j++) {
    const block=s.make('Below the ferry '+j,k=>suburbs(k,j,j<s.districts||after),
      190*(j%3)-82,0,-Math.floor(j/3)*187,.047*j,.39);
    city.add(block);
  }
  s.tick(({score=0,t})=>{
    city.position.x=-(after?t:score-PIER.clear)*26-84;
    city.position.y=-19-(after?17*t:6*(score-PIER.clear));
  });
  const bronze=s.make('07 • after saloon',k=>{
    k.box(519,6,531,navy,{at:[0,-3,0],r:0});
    k.box(505,16,470,ink,{at:[0,171,0],r:0});
    k.box(16,202,437,red,{at:[147,82,0]});
    k.box(445,45,16,red,{at:[0,21,-74]});
    k.box(445,17,16,red,{at:[0,155,-74]});
    for(const y of [45,141]) {
      k.box(443,11,20,ink,{at:[0,y,-70]});
      k.box(445,3,22,gold,{at:[0,y+1,-70]});
    }
    for(let i=-2;i<=2;i++) {
      const x=i*83+39;
      k.box(14,174,24,red,{at:[x,86,-73]});
      k.box(14,111,11,brass,{at:[x,88,-65]});
      k.box(7,98,19,navy,{at:[x,82,-64]});
      k.box(2,51,25,gold,{at:[x,74,-66]});
      k.box(56,3,15,lamp,{at:[x+41,153,-65],r:0,glow:1.44});
    }
    for(const z of [-27,26,81,135]){
      k.box(9,167,6,brass,{at:[139,83,z]});
      k.box(7,112,5,lamp,{at:[137,94,z],r:0,glow:1.14});
      k.box(395,9,9,gold,{at:[0,162,z]});
    }
    // The tapping post sits alongside the window. Leave the eyeline
    // past its top clear to the school lights below the port side.
    k.box(9.3,141,31,navy,{at:[-37,70,12],r:1.4});
    k.box(13,81,27,red,{at:[-37,56,12],r:2});
    k.box(13.2,2.5,30,gold,{at:[-37,95,12],r:.34});
    for(let j=0;j<6;j++)k.box(7,1,21,ink,{at:[-33.6,98+j*2.86,12],r:.3});
    for(const z of [-2,26]){
      k.tube(1.21,1.22,158,brass,{at:[-30.91,79,z],n:9});
      k.tube(2.47,2.42,19,ink,{at:[-30.91,48,z],n:9});
      for(const y of [37,57])k.tube(2.52,2.61,2,gold,{at:[-30.91,y,z],n:10});
    }
  });
  const bench=s.make('07 • port bench',k=>{
    k.box(39,11,155,ink,{at:[16,20,4],r:3});
    k.box(44,7.4,157,red,{at:[17,26.72,4],r:3.21});
    k.box(48,2,156,brass,{at:[16,21,4]});
    for(const z of [-49,3,55]){
      k.box(9,47,49,red,{at:[33,51,z],rot:[0,0,-.13],r:3.54});
      k.box(9,6,49,gold,{at:[36,75,z],rot:[0,0,-.13],r:1});
      k.box(5,43,41,navy,{at:[30,50,z],rot:[0,0,-.13],r:1.76});
      k.box(34,23,14,navy,{at:[18,10,z]});
    }
  });
  const hilt=s.make('Broken sword on cushion',k=>brokenHalf(k,false),12,36,-32,2.98,1);
  hilt.rotation.set(PI/2,-1.74,.007,'YZX');
  const under=s.glow('#ff9933',156,.21,-36,112,-94);
  const overhead=s.glow('#ffb949',216,.47,77,135,-89);
  return [bronze,bench,hilt,under,overhead];
}

function receiver(s:FilmSet){
  const plate=s.make('07 • sounding plate',k=>{
    k.tube(13,12.4,4.3,brass,{rot:end,at:[-5.21,0,0],n:40});
    k.tube(11.71,11.57,3.49,ink,{rot:end,at:[-3,0,0],n:32});
    k.tube(7.66,7.41,2.91,'#81452e',{rot:end,at:[-1.455,0,0],n:32});
    k.torus(7.77,.47,cream,{rot:[0,PI/2,0],at:[-.62,0,0],n:36});
    k.torus(8.94,.65,'#225469',{rot:[0,PI/2,0],at:[-.9,0,0],n:36});
    for(let i=0;i<32;i++) {
      const a=i*PI/16;
      k.tube(.53,.51,1,i%4?brass:teal,{at:[-1.14,10.47*cos(a),10.47*sin(a)],rot:end,n:5,glow:i%4?0:1.05});
    }
    for(let i=-2;i<=2;i++) {
      const wide=i%3===0?2.23:4.47;
      k.box(.073,wide,.58,'#3c2330',{at:[-.036,.33,i*1.74],r:.07});
      k.box(.077,wide,.33,'#d18f5f',{at:[-.038,.43,i*1.74+.37],r:0});
    }
    for(const i of [-1,1]) k.box(.16,1.06,1.06,'#dba051',{at:[.069,5*i,0],rot:[.785,0,0],r:.06});
  },...point);
  const ring=s.make('07 • open circuit',k=>{
    k.torus(8.94,.66,teal,{rot:[0,PI/2,0],at:[-.67,0,0],glow:1.8,n:54});
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      k.tube(.317,.34,1.32,teal,{at:[-.74,10.47*cos(a),10.47*sin(a)],rot:end,n:5,glow:3.61});
    }
  },...point);
  const air=s.glow(teal,54,.43,point[0]+1.41,point[1],point[2]+1.34);
  const wave=s.make('07 • outgoing',k=>k.torus(9,.17,teal,{rot:[0,PI/2,0],glow:2.1,n:49}),...point);
  return {props:[plate,ring,air,wave],send(t:number){
    const u=t-(t>=PIER.second?PIER.second:PIER.first);
    const response=u>=0&&u<.274;
    const voice=t>PIER.cut-.47&&t<PIER.launch;
    ring.visible=response||voice;
    wave.visible=response;
    wave.scale.setScalar(1+max(0,u)*1.67);
    air.material.opacity=response?.393*(1-ease(u,.024,.29)):voice?.31+.09*sin(18*t):.056;
  }};
}

const roll=.013,tilt=.453,bearing=PI-.369;

/** Three knuckles present at a bias. Measure the leading surface once
 * at full closure in the same orientation as the stroke. */
function knuckles(g:Glove) {
  fold(g,0);
  g.hand.rotation.set(roll,bearing,tilt,'YZX');
  g.hand.updateMatrixWorld(true);
  const mesh=g.hand.getObjectByName('Glove') as THREE.SkinnedMesh;
  const v=vec(0,0,0);
  let most=0;
  for(let i=0;i<mesh.geometry.getAttribute('position').count;i++){
    mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
    most=max(-v.x,most);
  }
  return most;
}

function rail(s:FilmSet,after:boolean){
  const cabin=compartment(s,after);
  const radio=receiver(s);
  const f=s.actor('kaito',seat,0,-PI+.014,'sit',{scarf:'#c9293a'});
  f.root.name='Passenger 07';
  f.restMood='sad';
  s.reactions.push([f,'stern'],[f,'sad'],[f,'warm']);
  const near=glove(s,f,'L','#f6eee1','flight');
  const fist=near.hand;
  fist.name='Knock';
  const front=knuckles(near);
  const hand=glove(s,f,'R','#f6eee1','flight');
  focus(s,f.root,hand.hand,fist,...radio.props,...cabin);
  const props=s.insert!.subjects;
  s.insert!.aperture=.39;
  const d=dice(3283),pins=Array.from({length:37},()=>[d()*2*PI,d()] as const);
  s.make('Dock lights',k=>pins.forEach(([a,h])=>k.ball(1.11,1.16,1.16,lamp,
    {at:[127*cos(a),h*112,147*sin(a)],glow:1.46,n:6})));
  s.tick(({t,score,speaker,delivery})=>{
    const q=score??(after?PIER.answer:PIER.clear)+t;
    const fall=after?1:ease(q,204.7,209.29);
    const up=ease(q,197.77,199.19);
    const pull=ease(q,202.56,203.4);
    const a=q-PIER.first,b=q-PIER.second;
    const hit=(d:number)=>d<=0?ease(d,-.19,0):1-ease(d,0,.247);
    const strike=hit(a)+hit(b);
    const tension=pulse(q,199.22,1.31);
    const release=ease(q,209.71,210.71)-ease(q,212.18,213.86);
    const stop=ease(q,213.33,214.64);
    const hear=after?ease(t,.33,2.93):0;
    const back=after?ease(t,2.41,4.24):0;
    const lean=.12+.131*up+.078*strike+.078*fall-.14*release+.087*stop-.206*hear;
    f.leanTowards(-.21-.141*strike+.165*fall,lean+.021*sin(3.25*q),.057*tension);
    const city=ease(q,199.1,200.46)-ease(q,202.03,203.32);
    f.holdDirection(.098-.21*up-.67*city+.047*strike+.231*fall+.33*hear,
      -.32+.187*up-.23*city-.22*fall+.33*release-.05*stop+.46*hear+.019*sin(q*3.41),
      .11-.19*city-.12*release+.049*back);
    f.glance(-.1-.92*city+.17*fall,-.22-.27*city+.27*release+.26*hear);
    if(speaker!=='kaito'||delivery===1)f.speak(back>.63?'warm':q>203.22&&q<204.61?'stern':'sad',0,
      pulse(q,199.41,.134)>.52||pulse(q,209.21,.673)>.33||pulse(q,213.77,.69)>.53||(after&&t>1.78&&t<3.51));
    const gap=(14.1-11.17*up+7.31*pull+.59*sin(q*2.7)*(1-pull))*(1-strike);
    const loose=.39*(1-up)+.94*fall;
    const pos=vec(point[0]+front+gap,point[1]-2.51-(1-up)*27.5+1.41*(1-strike)*sin(3.6*q),point[2]+3.61+1.89*(1-strike));
    const rest=vec(-1.4,44.1,11.45);
    pos.lerp(rest,fall);
    const turn=bearing-.146*(1-strike)+.015*fall+.344*(1-up);
    const pitch=tilt-.8*(1-up)+.103*(1-strike)*up-.91*fall;
    near.wrist(pos,turn,pitch,roll+.173*(1-strike)-.129*fall,[.1,42,-24]);
    fold(near,loose);
    fist.userData.contact=fist.position.x-front-point[0];
    hand.place(vec(-1.31,43.25+1.3*tension,-12),PI+.19,.02,.31,.26,[-11,38,29]);
    radio.send(q);
    let eye:V3,aim:V3,lens:number;
    const view=q<PIER.school;
    s.insert!.subjects=q>=208.77?[f.root,hand.hand,fist,...radio.props]:props;
    if(view){
      const k=ease(q,197.37,200.71);
      eye=[-13-3*k,98-15*k,147-38*k];aim=[-3,72+8*k,7];lens=30.71;
    }else if(q<PIER.first-.53){
      const k=ease(q,201.9,203.32);
      eye=[-38+4*k,93-4*k,56+3*k];aim=[2,88,-1];lens=22.47;
    }else if(q<PIER.back){
      const k=ease(q,202.92,205.16);
      eye=[6-9*k,95-11*k,61-4*k];aim=[-17.91,73.2,14.6];lens=22.61;
    }else if(!after){
      const k=ease(q,208.22,214.76);
      eye=[-41-12*k,76+8*k,63-13*k];aim=[2,88-2*stop,1];lens=22.44;
    }else {
      const k=ease(t,-.26,4.57);
      eye=[-11-19*k,76+11*k,129-29*k];aim=[-5,78+10*hear,4];lens=30-11*k;
    }
    s.cam(eye,eye,aim,aim,lens);
  });
}

export const aboard=(s:FilmSet)=>rail(s,false);
export const hearsHer=(s:FilmSet)=>rail(s,true);
