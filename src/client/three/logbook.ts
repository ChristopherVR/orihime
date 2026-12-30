/** A stored greeting. The small image inside the brass frame is shot in
 * the same tick by another camera, so a seek can land mid-salute. */
import * as THREE from 'three';
import { milkyWay } from './universe.ts';
import { cosmos } from './orbit.ts';
import type { FilmSet } from './stages.ts';
import { dice, type Kit } from './toon.ts';
import { at, brass, bronze, china, contact, digit, ease, focus, front, frontOf, interior, lamp, navy, pulse, shade, steam, vec } from './lastWatch.ts';

const {sin,cos,PI}=Math;
const bed=90.51, gold='#db9d52', walnut='#45232a', gilt='#ffcb75';
const touch=2.28;

function recorded(s:FilmSet,frame:THREE.Group) {
  // The old promenade of the Penelope. Out of shot of the cabin camera.
  const mark=2800;
  s.make('Penelope / promenade',k=>{
    k.box(117,110,2,'#222243',{at:[0,108,-41]});
    const n=dice(341);
    for(let i=0;i<156;i++)k.ball(.32,.32,.32,i%2?'#ced5ff':'#d3e8fe',{at:[69*(n()-.5),88+55*n(),-37],glow:.42+1.21*n(),n:5});
    k.box(116,36,16,navy,{at:[0,70,-21]});
    for(const y of [89,83,79])k.box(116,.87,.84,brass,{at:[0,y,-12]});
    for(const sign of [-1,1]){
      k.box(13,102,8,'#756c79',{at:[sign*24,109,-27],rot:[0,0,-.07*sign],r:2.6});
      k.box(1.53,102,2,brass,{at:[sign*19,109,-22],rot:[0,0,-.07*sign]});
      for (let i=0;i<9;i++)k.box(2.11,3.62,2,lamp,{at:[sign*22,80+i*6.77,-22],glow:.82});
    }
  },mark);
  const elias=s.actor('elias',mark,0,frontOf+.15,'idle');
  elias.restMood='warm';
  s.reactions.push([elias, 'calm']);
  const camera=new THREE.PerspectiveCamera(16.24,.75,4,328);
  camera.position.set(mark,104,184);
  camera.lookAt(mark,105,0);
  const surface=new THREE.WebGLRenderTarget(396,528,{type:THREE.HalfFloatType});
  s.own(surface);
  s.projection={camera,surface};
  const plane=new THREE.PlaneGeometry(13.87,18.47);
  const mat=new THREE.MeshBasicMaterial({map:surface.texture,color:'#ffd39a'});
  const memory=new THREE.Mesh(plane,mat);
  memory.name='Elias / picture glass';
  s.own(plane);
  frame.add(memory);
  memory.position.set(0,10.76,.862);
  const gleam=s.glow('#fff2b5',2.93,.09,0,0,0);
  frame.add(gleam);
  gleam.position.set(-6.71,2.03,1.42);
  s.tick(({t})=>{
    const wake=ease(t,touch,touch+.41), flicker=pulse(t,touch+.12,.09);
    const salute=ease(t,touch+.8,touch+2.11);
    const lift=ease(t,touch+.3,touch+1.26);
    elias.holdDirection(-.48+.317*lift,.062-.16*pulse(t,touch+2.6,.33)+.029*lift,
      -.054-.075*lift+.014*sin(2.13*t)*wake);
    elias.glance(.13+.46*ease(t,touch+.21,touch+.36)-.68*lift,0);
    elias.handToHeart(salute);
    elias.speak(lift<.4?'calm':'warm',0,t>touch+.58&&t<touch+.764);
    mat.color.setRGB(.79+.24*wake+.96*flicker,.57+.35*wake+.84*flicker,.35+.53*wake+.57*flicker);
    gleam.material.opacity=.16+.58*wake+.23*flicker;
  });
}

function picture(k:Kit) {
  k.box(16.56,21.07,1.41,bronze,{at:[0,10.66,0],r:.61});
  for(const side of [-1,1]){
    const strip=(x:number,y:number,r:number,d:number,c:string)=>{
      k.box(r,2*y+r,d,c,{at:[x*side,10.76,.681],r:.181,gloss:.61});
      k.box(2*x+r,r,d,c,{at:[0,10.76+y*side,.681],r:.181,gloss:.54});
    };
    strip(7.6,9.923,1.387,.39,brass);
    strip(8.084,10.37,.334,.63,gold);
    strip(7.09,9.39,.34,.472,gilt);
    strip(7.54,9.87,.077,.518,walnut);
    for(const top of [-1,1]) {
      const x=side*7.35,y=10.76+9.61*top;
      k.ball(.454,.454,.288,gilt,{at:[x,y,1],gloss:.62,n:11});
      for (let j=1;j<7;j++) {
        const n=.43+j*.281;
        k.ball(.09,.09,.12,gold,{at:[x-n*side,y+.188*top,1],n:6,bare:true});
        k.ball(.09,.09,.12,gold,{at:[x+.234*side,y-n*top,1],n:6,bare:true});
      }
    }
    k.box(1.87,13.43,.86,walnut,{at:[4.7*side,5.6,-4.17],rot:[.51,0,0]});
    k.box(2.68,.47,4.99,gold,{at:[6*side,.27,-.74],r:.18});
  }
}

/** The hand bends slightly as the fingertips come to rest on the bevel. */
function touchGlass(k:Kit) {
  const skin='#dda481', highlight='#f5be98', shadow='#a86852';
  k.limb([.03,0,0],[4.66,1.53,0],2.11,2.54,skin);
  k.ball(3.27,1.36,2.91,skin,{at:[4.29,1.43,.08],rot:[0,0,.19],n:19});
  digit(k,[[1.91,.43,-1],[4.21,.46,-2.51],[6.61,-.32,-2.94],[8.04,-.74,-2.26]],.937,skin);
  for(let i=0;i<4;i++){
    const z=i*1.43-1.92, l=[10.78,11.26,10.59,9.62][i]!;
    const dip=.139*i;
    digit(k,[[5.28,2.04-dip,z],[7.26,2.33-dip,z+.1],[l-1.69,1.73-dip,z+.18],[l,.61-dip,z+.419]],
      .786-.042*i,skin);
    k.lock([[3.19,2.82,z*.82],[6.12,2.57-dip,z],[7.49,2.94-dip,z],[l-1.59,2.22-dip,z+.23]],.058,shadow,{bare:true,n:12});
    k.ball(.601,.179,.382,highlight,{at:[l-.13,.98-dip,z+.412],rot:[0,0,-.65],n:8,bare:true});
  }
  k.lock([[.03,1.64,1.22],[2.36,2.12,1.84],[5.29,2.12,2.22]],.072,shadow,{bare:true,tip:.01});
}

function notebook(k:Kit) {
  const hide='#31212d';
  k.box(21.7,1.21,15.78,'#cf985f',{at:[.16,1.07,.21],r:.22});
  for(const y of [.29,1.91]){
    k.box(22.53,.54,16.51,hide,{at:[0,y,0],r:.21,glow:1.24});
    for(const side of [-1,1]){
      k.box(1.62,.58,1.63,brass,{at:[10.42,y,side*7.45],r:.22,gloss:.57});
      k.box(21.13,.14,.11,brass,{at:[0,y+.224,7.36*side],bare:true});
    }
  }
  k.box(2.61,2.16,16.63,walnut,{at:[-10,.99,0],r:.99});
  for(const z of [-6,-4,4,6]) k.box(2.77,2.27,.39,brass,{at:[-10,.99,z],r:.17});
  for(let i=0;i<4;i++){
    const a=i*PI/2;
    k.limb([0,2.37,0],[3.37*cos(a),2.27,2.72*sin(a)],.843,.028,gilt,{n:5,gloss:.64});
  }
}

function cabin(s:FilmSet){
  milkyWay(cosmos(s,'navy'),.558,.286,.246,.46,.267);
  s.make('Aft cabin / chart alcove',k=>{
    k.box(236,87,17,walnut,{at:[0,49,-60],r:3.27});
    for(let i=-11;i<12;i++)k.box(9.79,74,5,bronze,{at:[i*10,48,-51.46],r:.38});
    k.box(250,6,16,navy,{at:[0,93.48,-53],r:1.46});
    k.box(249,1,14,brass,{at:[0,90,-53]});
    for(const side of [-1,1]){
      k.lock([[90*side,84,-54],[64*side,97,-54],[61*side,132,-54],[72*side,176,-54]],4.12,navy,{n:36});
      k.lock([[88*side,85,-50],[62*side,97,-50],[59*side,132,-50],[70*side,176,-50]],.57,brass,{n:36});
      for(let i=0;i<7;i++) k.tube(.54,.59,.89,brass,{at:[side*(4+i*8),93,-44.71],rot:front,n:9});
    }
    k.box(27,52,10,'#52253a',{at:[-43,88,-14],rot:[0,.27,.1],r:4.81});
    for(let n=-3;n<=3;n++) k.box(4.53,49.66,7,'#712f3f',{at:[-42+n*3.63,89,-9],rot:[0,.21,.1],r:2.06});
  });
  s.drift(91,[109,78,56],.37,'#d4bf9c',[-1.12,.68,0],110);
}

function gooseneck(k:Kit){
  k.lathe([[.2,.16],[5.93,.16],[6.28,.64],[5.87,1.03],[2.42,1.73],[1.17,2.21],[1.01,20.45]],bronze,{n:45,gloss:.53});
  k.lock([[0,20,0],[0,28,0],[-2.42,33.16,0],[-6.23,35.08,0],[-9,35.24,0]],.93,brass,{n:21});
  for(const [y,r] of [[1.07,5.6],[3.14,1.34],[4.36,1.11],[18.4,1.29],[19.46,1.26],[26.36,1.21]] as const)
    k.torus(r,.26,gold,{at:[0,y,0],rot:front,n:27,gloss:.63});
  k.lock([[-.64,2.3,.72],[-.61,10,.72],[-.67,18,.71]],.112,gilt,{bare:true,glow:.36});
  k.tube(1.57,1.47,2.92,brass,{at:[-8.3,35.19,.24],rot:front});
  k.tube(.86,.86,3.23,gilt,{at:[-8.3,35.19,.24],rot:front});
}

function bureau(s:FilmSet){
  const desk=s.make('Chart desk',k=>{
    k.box(71,5.4,69,walnut,{at:[0,-2.73,0],r:2.68});
    k.box(70.54,.57,68.43,bronze,{at:[0,-.33,0],r:.28,glow:1.02});
    k.box(71.11,.3,69.07,brass,{at:[0,-1.64,0],r:.14});
    for(let i=0;i<23;i++) k.box(69.23,.081,.071,i%6?'#784339':walnut,{at:[0,-.04,-31.6+2.81*i],bare:true,glow:.93});
  },37.26,bed,-2);
  const frame=s.make('Brass picture frame',picture,19.37,bed+.24,-2.93);
  frame.rotation.set(-.146,-.403,0,'YXZ');
  contact(s,desk,-17.03,-.84,13,4.49);
  recorded(s,frame);
  const book=s.make('Dispatches / bound ledger',notebook,20.44,bed,18.41,-.38);
  contact(s,book,0,0,16.27,12.41);
  const cup=s.make('Cabin / tea',china,34.42,bed,-6,.19,.85);
  contact(s,cup,0,0,5.4);
  const tea=steam(s,34.42,bed+5.59,-6);
  const stem=s.make('Reading lamp',gooseneck,42,bed,-13);
  const bell=s.make('Reading lamp / shade',shade,33.61,bed+26.74,-13,0,.92);
  bell.rotation.z=-.104;
  const pool=s.glow('#ffad45',35,.42,32.79,bed+25.73,-9,.028);
  const air=s.glow('#ffc970',11,.29,33.48,bed+25.55,-9,.035);
  const rim=s.glow('#ffd083',21,.14,24.28,bed+20.04,2);
  const glint=s.glow('#ffe296',6,.18,11.47,bed+19.43,-7);
  s.tick(({t})=>{glint.material.opacity=.03+pulse(t,3.66,.47)*.58;});
  return {frame,props:[frame,desk,book,cup,tea,stem,bell,pool,air,rim,glint]};
}

export function logbook(s:FilmSet) {
  interior(s,1);
  s.light('#ffe1bc',2.23,'#ae9fc9','#794753',1.09,[.71,.42,.86],{shade:'#211044',rim:'#cc9367',warm:'#ffce73',reach:306});
  cabin(s);
  const {frame,props}=bureau(s);
  const captain=s.actor('maro',-25.98,-1.28,-.69,'sit',{cape:undefined},22.03);
  captain.restMood='sad';
  s.reactions.push([captain, 'warm']);
  const hand=s.make('Maro / touch',touchGlass);
  const star=s.glow('#b3d6ff',6.28,.31,4,125,-28);
  const trail=s.make('Falling star',k=>k.limb([-10,-2.13,0],[0,0,0],.013,.124,'#c7dcff',{glow:1.63}));
  focus(s,...props,captain.root,hand,star,trail);
  const corner=at(frame,-6.71,2.03,1.61);
  const start=vec(-5.61,bed+3.78,18.14);
  const endAngle=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.41,.52,-.298,'YXZ'));
  const first=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.38,.091,-.198,'YXZ'));
  const finger=vec(10.78,.61,-1.5);
  s.tick(({t})=>{
    const reach=ease(t,.32,touch), hold=ease(t,1.91,2.31), bend=pulse(t,1.34,.51);
    const soften=ease(t,4.28,5.67), breath=sin(t*1.93);
    captain.leanTowards(.075*reach,.136+.049*reach-.05*soften+.009*breath,-.013);
    captain.holdDirection(.258+.082*hold-.038*soften,-.267+.042*ease(t,2.45,3.67)-.066*pulse(t,6.06,.49)+.012*breath,.064-.11*soften);
    captain.glance(.38+.59*ease(t,1.95,2.09)-.43*hold,-.29+.16*ease(t,2.21,2.47));
    const shut=t>1.63&&t<1.76||t>5.14&&t<5.61;
    captain.speak(t<5.28?'sad':'warm',0,shut);
    hand.quaternion.copy(first).slerp(endAngle,reach);
    const target=corner.clone().sub(finger.clone().applyQuaternion(endAngle));
    hand.position.copy(start).lerp(target,reach);
    hand.position.y+=bend*2.94+.21*breath*(1-hold);
    captain.reachFrom('R',at(hand,.21,0,0),vec(-17,85+4.54*reach,18.36));
    star.position.set(5+6*(t-3.54),122+1.26*(t-3.54),-12);
    star.material.opacity=.8*pulse(t,3.67,.57);
    trail.position.copy(star.position);
    trail.scale.setScalar(Math.max(.0001,pulse(t,3.56,.42)));
  });
  s.cam([11,110,131],[-1.19,111.61,107],[3.78,104.84,0],[-2.77,104.79,0],23.43);
}
