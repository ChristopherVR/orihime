/** The same window at both ends of the transfer. The lamp is on the
 * normal lighting circuit. A relief cell, if delivered, independently
 * keeps the radiator under the window hot through the interruption. */
import * as THREE from 'three';
import { PIER } from '../../story/nightforge.ts';
import { FIELD } from './heavens.ts';
import { young } from './lastFerry.ts';
import { at, brass, ease, ink, lamp, navy, pulse, vec } from './lastWatch.ts';
import { sign } from './railway.ts';
import type { FilmSet } from './stages.ts';
import { dice, type Kit, type V3 } from './toon.ts';

const {PI,sin,cos}=Math;
const ochre='#c2793d',green='#27424a',red='#d62b3b',cream='#f4e1b2';

function frost(s:FilmSet) {
  const air=new THREE.PlaneGeometry(352,132);
  s.own(air);
  const warm={value:0},pass={value:0};
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{warm,pass},
    vertexShader:`varying vec2 panel;
      void main(){panel=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 panel; uniform float warm,pass;
    ${FIELD}
    void main() {
      vec2 q=panel*vec2(2.667,1.);
      float side=abs(fract((q.x-.18)*1.34)-.5);
      float edge=max(1.61*side,abs(q.y-.5)*2.);
      vec2 st=q+vec2(noise(vec3(q*21.,.7)),noise(vec3(q*21.,4.3)))*.031;
      float flakes=noise(vec3(st*21.,1.))*.39+noise(vec3(st*89.,3.))*.22;
      float streak=noise(vec3(st.x*133.,q.y*17.,3.))*.19;
      float k=smoothstep(1.06,1.55,edge+flakes+streak-.39*warm);
      float glint=smoothstep(.96,1.,sin(3.*st.x+1.23*st.y+pass*1.42));
      vec3 light=mix(vec3(.27,.49,.81),vec3(1.,.73,.48),warm);
      gl_FragColor=vec4(mix(light,vec3(.87,.95,1.),k),.053+.39*k+.039*glint);
    }`,
  });
  const ice=s.add(new THREE.Mesh(air,material),0,81,4);
  ice.renderOrder=2;
  return (t:number,k:number)=>{warm.value=k;pass.value=t;};
}

function classroom(k:Kit) {
  k.box(728,12,336,green,{at:[0,-6,-124],r:0});
  k.box(754,219,16,'#9d6748',{at:[0,82,-202],r:0});
  k.box(344,92,6,green,{at:[8,79,-191],r:1.1});
  for(const y of [32,126])k.box(351,6,11,ochre,{at:[8,y,-188]});
  const d=dice(42);
  for(let j=0;j<28;j++){
    const x=299*d()-145,y=43+69*d();
    k.ball(.55,.56,.28,cream,{at:[x,y,-186],n:5,bare:true});
  }
  // Chalk orbits and a child's hand-cut mobile.
  for(const [i,r] of [8,15,21,33].entries()){
    k.torus(r,.56,'#b1c9bf',{at:[-22,79,-186],n:40,bare:true});
    k.ball(1.5,1.5,.49,i===3?red:lamp,{at:[-22+r*cos(i*5),79+r*sin(i*5),-186],bare:true,n:8});
  }
  for(let i=0;i<7;i++) {
    const x=i*45-127,y=89+49*d(),z=-148+98*d();
    k.limb([x,165,z],[x,y,z],.23,.25,ochre,{n:4});
    k.ball(5.4,5.4,5.4,[red,ochre,'#4f8194',cream][i%4]!,{at:[x,y,z],n:11});
    if(!(i%2))k.torus(8.26,.76,brass,{at:[x,y,z],rot:[1.09,.27,.3],n:25});
  }
  for(let j=0;j<3;j++)for(let i=0;i<6;i++){
    const x=-169+65*i+9*j,z=-63-53*j;
    k.box(54,2.7,36,ochre,{at:[x,32,z]});
    for(const side of [-1,1])k.box(3,33,21,navy,{at:[x+22*side,16,z]});
    k.box(21,1.6,17,cream,{at:[x+7,34,z],rot:[0,d()-.5,0]});
    k.box(17,1.37,16,i%2?green:red,{at:[x-11,34,z+5],rot:[0,d()-.5,0]});
  }
  for(const x of [-184,-81,14,111,195]){
    const n=x-22;
    k.box(6,171,12,ink,{at:[n,76,7],r:.6});
    k.box(2.31,172,14,brass,{at:[n,77,7]});
  }
  k.box(532,47,41,navy,{at:[0,9,6],r:1.3});
  k.box(532,73,26,navy,{at:[0,161,4],r:.77});
  for(const y of [35,121]){
    k.box(496,6,22,ink,{at:[0,y,8]});
    k.box(496,2.61,22,brass,{at:[0,y,11]});
  }
  k.box(457,2.31,15,'#b8cadc',{at:[0,38,15]});
  for(let i=0;i<14;i++) {
    const x=24+3.81*i;
    k.box(3.3,33,16,ink,{at:[x,14,13],r:.4});
  }
}

function mitten(k:Kit) {
  k.limb([0,-.96,0],[0,2.74,0],2.74,2.76,red,{n:13});
  k.ball(4.08,5.57,2.64,red,{at:[-.19,6.83,.22],n:15});
  k.limb([-2.16,3.87,.3],[-5.13,6.79,.87],1.97,1.36,red,{n:11});
  k.tube(3,3.16,2.18,cream,{at:[0,1.04,0],n:14});
  for(let i=0;i<11;i++){
    const a=2*PI*i/11;
    k.limb([3*cos(a),.08,3*sin(a)],[3.18*cos(a),2.08,3.18*sin(a)],.24,.21,cream,{n:5,bare:true});
  }
  for(const a of [0,1.047,-1.047]){
    k.box(.58,4.55,.59,cream,{at:[0,6.28,2.84],r:.13,rot:[0,0,a],bare:true});
  }
}

export function schoolHeat(s:FilmSet) {
  s.light('#a3c1ff',1.44,'#9aaad4','#694357',.93,[-.57,.59,.52],
    {rim:'#ffe6ac',shade:'#11204b',warm:'#ffb065',reach:217});
  s.lights.sun.castShadow=false;
  s.scene.background=new THREE.Color('#111631');
  s.make('Schoolhouse',classroom);
  sign(s,'LOWER SCHOOL','SOUTH  QUAY     •     07',99,29,[-71,91,16]);
  const radiator=s.make('Lower school • radiator',k=>{
    for(let i=0;i<14;i++) k.box(2.34,26,1.87,lamp,{at:[24+3.81*i,14,21],r:.19,glow:1.24});
  });
  const rooms=s.make('Desk lamps',k=>{
    for(let i=-3;i<=3;i++){
      k.box(36.8,4.3,4,lamp,{at:[14+i*59,117,-101],glow:1.97});
      k.box(34.6,1.2,4,lamp,{at:[14+i*59,62,-189],glow:1.66});
    }
  });
  const lights=[-1,0,1].map(i=>s.glow('#ffb94a',97,.49,14+59*i,114,-65));
  const pane=frost(s);
  const held=s.districts>=2;
  const pupils=[['#244764','#46251d','#dc9969','crop'],['#844727','#181824','#92553f','curls']] as const;
  const kids=pupils.map(([coat,hair,skin,style],i)=>{
    const small=young(false);
    small.size=i===0?.66:i===1?.607:.704;small.scarf=i===0?'#ec493c':'#e8ac4d';
    small.look={...small.look,style,coat,skin,hair,eyes:i===1?'#8ecac3':'#7d401c',face:{jaw:.38,tilt:.03,eyes:1}};
    const f=s.extra(small,[29,65][i]!,[-12,-22][i]!,-PI/2+.217*i,'idle');
    const head=f.root.getObjectByName('Head joint')!;
    head.scale.multiplyScalar(1.21);
    head.scale.y*=.93;
    f.restMood='sad';
    s.reactions.push([f,'warm'],[f,'shock'],[f,'sad']);
    return f;
  });
  const girl=kids[0]!;
  const hand=s.make('First red mitten',mitten,0,0,0,0,.71);
  const other=s.make('Second red mitten',mitten,0,0,0,0,.71);
  const sun=new THREE.Color('#ffd388'),cold=new THREE.Color('#78a9ff');
  const warm=new THREE.Color('#ffc681'),dim=new THREE.Color('#596fcd');
  s.tick(({t,score})=>{
    const high=(score??0)>=PIER.warm;
    const dark=ease(t,.38,.91)-.61*pulse(t,.83,.081);
    const bright=high?ease(t,.34,1.17):0;
    const power=high?bright:.76*(1-dark);
    rooms.visible=power>.34;
    radiator.visible=held||bright>.42;
    lights.forEach((l,i)=>l.material.opacity=power*(.58+i*.16));
    s.lights.sun.color.copy(cold).lerp(sun,power);
    s.lights.fill.color.copy(dim).lerp(warm,power);
    s.lights.fill.intensity=.4+1.52*power;
    s.lights.sun.intensity=.74+1.56*power;
    s.rim=power>.41?'#ffe39b':'#6fa4ff';
    pane(t,bright);
    const wave=high?ease(t,.9,2.7):0;
    for(const [i,f] of kids.entries()){
      const up=high?ease(t,.62+.17*i,1.32+.17*i):0;
      f.holdDirection(.39-.52*wave+.13*sin(1.3*t)-.163*i,.17+.27*up+.085*sin(t*3+i),-.034-.06*wave);
      f.speak(up>.57?'warm':high||dark>.54?'sad':'shock',0,pulse(t,high?.87+i*.11:.81+.12*i,.1)>.42);
      f.glance(.32-.74*wave,.21+.25*up);
    }
    const play=wave*sin(9.2*t);
    const a=vec(16+2.21*play,50+20.2*wave,-1.01+2.87*wave);
    const b=vec(39,49+1.63*wave,-.76);
    for(const [obj,side,p,sign] of [[hand,'R',a,1],[other,'L',b,-1]] as const){
      girl.reachFrom(side,p,at(girl.root,-1,47,sign*24));
      obj.position.copy(girl.cuff(side));
      obj.rotation.set(.81*(1-(sign===1?wave:0)),sign===1?0:PI,-sign*.18+play*.43,'ZXY');
    }
    const move=ease(t,-.41,high?3.77:2.46);
    const eye:V3=high?[51-11*move,80+11*move,161-63*move]:[-103+69*move,113-19*move,322-41*move];
    const aim:V3=high?[42-8*move,66+3*move,1]:[-21+14*move,77,0];
    s.cam(eye,eye,aim,aim,high?26.74:26.78);
  });
}
