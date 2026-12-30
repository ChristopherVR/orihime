/** An orange on the last leg out. The plate, loose segments, handset and
 * both actors move through the same space. The robot follows the fruit. */
import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import type { Kit, V3 } from './toon.ts';
import { cosmos } from './orbit.ts';
import { at, brass, bronze, china, contact, digit, ease, flex, focus, front, frontOf, ink, interior, lamp, navy, pulse, shade, steam, vec } from './lastWatch.ts';

const {sin,cos,PI}=Math;
const table=78.04, ivory='#e3c89c', leather='#452839', red='#86383a';

function galley(s:FilmSet){
  cosmos(s,'navy');
  s.make('Mess / porthole',k=>{
    const steel='#42425b', wood='#532c32';
    for (const sign of [-1,1]){
      k.box(58,60,10,navy,{at:[0,sign*57,0]});
      k.box(180,64,12,navy,{at:[0,sign*118,0]});
      k.box(155,162,10,navy,{at:[sign*103,0,0]});
      k.box(6,125,6,steel,{at:[sign*34,0,5],r:.66});
      k.box(.39,124,1,brass,{at:[sign*32,0,8]});
      for(let i=0;i<9;i++){
        const x=sign*(39.4+i*10.7);
        k.box(10.37,114,1.8,wood,{at:[x,-2.7,4.83],r:.77});
        k.box(.32,114,.38,bronze,{at:[x+sign*4.32,-2.7,5.91]});
      }
    }
    k.lathe([[20,-4],[20,4],[20.3,7.2],[21.35,8.74],[27.4,8.74],[28.43,7.84],[28.79,3],[29.46,0]],steel,{rot:front,n:56});
    for(const [radius,r,c] of [[20,.47,bronze],[21.8,.173,'#bf8b56'],[27.31,.43,brass],[23,.087,ink]] as const)
      k.torus(radius,r,c,{at:[0,0,8.75],n:56,bare:true,gloss:.47});
    for(let n=0;n<24;n++){
      const a=n*PI/12,x=25.13*sin(a),y=25.13*cos(a);
      k.tube(.74,.75,.76,brass,{at:[x,y,9.04],n:8,rot:front});
      k.box(.84,.18,.31,bronze,{at:[x,y,9.41],rot:[0,0,a*.47],bare:true});
    }
    k.box(220,36,6,wood,{at:[0,-45,6],r:1});
    k.box(218,.89,5,brass,{at:[0,-28,8],r:.39});
    k.box(218,3.21,20,bronze,{at:[0,-18.5,12],r:.51});
    k.box(219,.54,1.58,brass,{at:[0,-17.39,22],r:.19});
    k.box(70,3,23,bronze,{at:[-73,1.43,12],r:.79});
    k.box(66,.64,1.24,lamp,{at:[-73,.26,21],glow:1.42});
    for(let i=0;i<8;i++){
      const x=-89+i*6.31,h=4.8+3*sin(i*4.24);
      k.tube(2.83,2.71,h+3,i%2?steel:brass,{at:[x,4.57+h*.5,16],n:17});
      k.tube(2.21,1.81,1.02,brass,{at:[x,6.11+h,16],n:17});
    }
    k.lathe([[6,0],[9,1.47],[9,15.53],[8,17],[2,18],[1,19]],steel,{at:[-73,-16.67,12],n:32});
    k.torus(9.03,.46,brass,{at:[-73,-1.59,12],rot:front});
    k.box(3.2,6.44,4,black,{at:[-73,-8.24,21],r:1});
    k.tube(1.12,1.03,4.33,brass,{at:[-73,-10.74,23],n:12});
    k.box(51,24,16,navy,{at:[61,-4.94,10],r:2});
    for(let n=0;n<6;n++) k.box(31,.79,1.49,ink,{at:[62,-8+2.13*n,18]});
    k.box(4.25,16.5,4.25,brass,{at:[72.6,.7,22],r:2});
    for(let n=0;n<6;n++)k.box(4.68,.76,4.68,n%2?lamp:ink,{at:[72.6,n*1.76-4,22],glow:.69});
  },2.9,119,-55);
  s.make('Pantry light',k=>{
    shade(k);
    k.tube(.37,.37,65,ink,{at:[0,41.23,0]});
  },-49.6,127.36,-24);
  s.glow('#ffb557',59,.34,-49.6,126.36,-18);
  s.glow('#ff9b4a',20,.4,75.7,121,-30);
  s.glow('#7bb9f8',60,.13,1.8,102,-36);
  s.make('Mess / booths',k=>{
    for(const sign of [-1,1]) {
      k.box(52.37,43,7,'#682d36',{at:[sign*37,74,-18.3],r:3.41});
      for(let i=0;i<9;i++){
        const x=sign*(14.46+i*5.61);
        k.box(5.61,40,5.61,red,{at:[x,74,-15.3],r:2.63});
        k.lock([[x-2.64,58,-13.7],[x-2.64,91,-13.7],[x,94,-14.1],[x+2.64,91,-13.7]],.17,brass,{n:26});
      }
    }
  });
  s.drift(116,[154,101,70],.36,'#fac989',[.48,1.63,0],102);
}

const black='#21162a';
function phoneBase(k:Kit) {
  k.box(19.37,4.61,13.74,bronze,{at:[0,2.36,0],r:.71});
  k.box(19.23,6.54,13.51,ivory,{at:[0,4.03,0],rot:[.13,0,0],r:1.25});
  k.box(17.31,1.56,5.31,'#ac8459',{at:[0,7.39,-3],r:.42});
  for(let i=0;i<9;i++)k.box(.32,2.34,.28,bronze,{at:[-7.1+i*.74,4.3,6.92],rot:[.13,0,0]});
  for(const x of [-6.7,6.7]) {
    k.box(4.36,1.93,1.11,ivory,{at:[x,8.4,-.64],r:.51});
    k.box(4.36,2.08,1.11,ivory,{at:[x,8.4,-5.37],r:.51});
  }
  k.tube(1.13,1.22,2.3,brass,{at:[9.52,4,1.38],rot:[0,0,PI/2]});
  k.box(5.6,.97,.29,brass,{at:[4.03,4.7,6.99],r:.14});
}

/** Receiver origin at the earpiece. The knuckles face away from the cheek. */
function handset(k:Kit) {
  k.lock([[.11,0,0],[-1.92,-2.76,1.12],[-2.13,-6.51,3.93],[-1.83,-9.51,6.02],[-.18,-11.74,7.61]],1.46,ivory,{n:13});
  for(const [y,z] of [[0,0],[-11.44,7.61]] as const) {
    k.lathe([[.05,-2.11],[1.9,-1.82],[2.51,-1.14],[3.07,1.37],[3.28,2.13],[2.89,2.79],[.01,2.83]],ivory,
      {at:[.27,y,z],rot:[0,0,-PI/2],n:26});
    k.torus(3.12,.18,brass,{at:[2.02,y,z],rot:[0,PI/2,0],n:24});
    k.torus(2.79,.23,ivory,{at:[-1.17,y,z],rot:[0,PI/2,0],n:25});
    k.tube(1.17,1.12,1.83,bronze,{at:[-.77,y,z],rot:[0,0,PI/2],n:13});
  }
  k.tube(.56,.58,2.24,bronze,{at:[-.54,-14.41,7.49]});
  k.limb([-5.77,-11.71,5.17],[-3.99,-5.61,3.38],2.04,1.93,leather);
  k.ball(1.78,3.37,2.86,leather,{at:[-4.53,-6.97,3.06],rot:[-.49,0,-.12]});
  for(let i=0;i<4;i++){
    const y=-4.76-1.31*i,z=3.67+i*.77;
    digit(k,[[-5.37,y,z-.46],[-4.43,y+.71,z+1.28],[-2.24,y+.77,z+1.67],[-.46,y+.32,z+.86]],.728-.041*i,leather);
  }
  digit(k,[[-5.22,-8.91,1.97],[-4.69,-6.22,.73],[-2.93,-5.32,.26],[-1.1,-4.41,1.18]],.911,leather);
}

/** A segment, flat edge uppermost. The rind, pith and the pulp inside
 * the crescent have different light responses. */
function slice(k:Kit) {
  const rind:V3[]=[];
  for(let i=-7;i<=7;i++){
    const a=i*PI/16;
    rind.push([2.44*sin(a),-1.56*cos(a)+.69,0]);
  }
  k.lock(rind,.48,'#ee701f',{n:23,glow:.72});
  k.ball(2.36,1.04,.87,'#f89d28',{at:[0,-.11,0],glow:.85,n:17});
  k.lock([[-2.3,.56,0],[-.81,.74,0],[1.47,.89,0],[2.29,.61,0]],.231,'#ffe793',{n:11,bare:true});
  for(let j=-3;j<=3;j++){
    const a=j*.34, x=1.59*sin(a), y=-1.08*cos(a)+.58;
    k.ball(.284,.716,.277,j%3?'#ffba2d':'#ff961e',{at:[x,y,.618],rot:[0,0,a],n:7,glow:.92,bare:true});
    k.ball(.089,.163,.094,'#fff7be',{at:[x+.054,y+.123,.89],rot:[0,0,a],glow:.53,bare:true,n:6});
  }
}

function pinch(k:Kit) {
  k.ball(2.69,2.77,2.79,leather,{at:[4.49,-6.78,1.65],n:18});
  k.limb([4.68,-6.77,1.65],[3.38,-2.29,.36],2.24,1.7,leather);
  k.ball(2.43,2.46,1.92,leather,{at:[3.03,-3.69,.76],rot:[0,0,.16]});
  // Forefinger beneath the piece and thumb above. The three spare
  // fingers fold into the palm.
  digit(k,[[3.92,-3.16,1.51],[3.64,-1.28,1.84],[2.2,-.48,1.33],[.51,-.67,1.04]],.783,leather);
  digit(k,[[3.37,-4.82,-.41],[1.85,-3.16,-1.03],[1.06,-1.31,-1.19],[.64,-.14,-1.17]],.982,leather);
  for(let i=0;i<3;i++){
    const x=3.61+i*.11,y=-3.25-i*1.16;
    digit(k,[[x,y,1.94],[1.83,y+.39,2.68],[.41,y+.48,1.76],[.67,y+.13,.42]],.729-.054*i,leather);
  }
  k.torus(1.94,.089,brass,{at:[4.21,-5.83,1.56],rot:[PI/2,0,.29],n:18,bare:true});
}

function slide(k:Kit) {
  const glove='#dad3c9';
  k.limb([17.32,3.41,-1.83],[12.49,3.67,.21],2.26,2.38,glove);
  k.ball(3.71,1.74,3.36,glove,{at:[13.24,3.74,.38],rot:[0,.19,.112]});
  for(let i=0;i<4;i++){
    const x=9.74+i*.36,z=3.47-i*1.74;
    digit(k,[[13.47,3.51,z-.74],[x+.61,3.56,z],[x-.68,2.21,z+.19],[x-.89,1.16,z+.28]],.85-.046*i,glove);
  }
  digit(k,[[16.1,3.24,1.16],[14.21,2.96,3.84],[11.93,2.79,5.08],[10.56,1.38,5.91]],1,glove);
}

function breakfast(s:FilmSet) {
  const desk=s.make('Galley / inlaid maple', k=>{
    k.box(194,6,56,bronze,{at:[0,-3,0],r:2.41});
    for(let i=0;i<9;i++){
      const z=i*5.96-23.84;
      k.box(192,.74,5.93,i%2?'#8d5142':'#864c3b',{at:[0,-.37,z],glow:.89,r:.135});
      for(let j=0;j<3;j++) k.lock([[-95,.008,z-2.03+j*1.56],[-29,.008,z-1.84+j*1.56],[44,.008,z-2.08+j*1.56],
        [92,.008,z-1.98+j*1.56]],.031,'#a66645',{bare:true,n:9});
    }
    k.box(191,.55,.91,brass,{at:[0,-.79,27.64]});
  },0,table,31.54);
  const peel=s.make('Orange / peel',k=>{
    const pts:V3[]=[[-6,.4,0],[-4.1,.84,.32],[-2.1,2.87,.64],[.83,3.19,.43],[2.27,1.24,0],[5.42,.37,-.57],[6,.47,.02]];
    for(let i=-2;i<=2;i++){
      const strip=pts.map(([x,y,z],j):V3=>[x,y+.149*i*sin(j-.41),z+i*.42]);
      k.lock(strip,.37,i===2?'#e16e26':'#ffa326',{bare:i<2,n:19});
      k.lock(strip.map(([x,y,z]):V3=>[x,y+.172,z]),.24,'#ffd265',{bare:true,n:19});
    }
  },-14.24,table,33.67,.13);
  contact(s,peel,0,0,8.7,3.2);
  const phone=s.make('Galley / shortwave',phoneBase,-42.7,table,31.67,-.08,.817);
  const stein=s.make('Mess / coffee',china,40.68,table,30.37,-.45,1.31);
  const steamers=steam(s,40.68,table+7.81,30.37,17.5);
  contact(s,phone,0,0,16.5,12);
  contact(s,stein,-.6,0,6);
  const bowl=s.make('Mess / fruit bowl', k=>{
    k.lathe([[.1,.12],[6.17,.16],[8.88,.43],[11.42,2.01],[11.3,2.32],[10.94,2.47],
      [10.27,2.44],[8.05,1.1],[5,.76],[.1,.76]],'#f4d8b4',{n:47});
    for (const r of [9.83,11.15]) k.torus(r,.146,brass,{at:[0,r<10?2.17:2.37,0],n:43,rot:front});
    slide(k);
  },13.17,table,16.12);
  contact(s,bowl,-.7,.04,14);
  for(const [x,y,z,a,b] of [[1.18,2.21,4.38,.18,-.06],[-3.17,2.36,4.1,.66,.19],[5.64,2.38,1.47,-.83,-.2],
    [3.07,2.34,-3.76,.32,.14],[-2.12,2.42,-4.09,-.62,-.12],[-5.89,2.24,-2.11,1.84,.14],[.08,2.39,-.06,1.19,-.07],
    [-1.41,4.21,1.28,-.28,.63],[2.79,4.01,-.42,.14,-.68]] as const){
    const fruit=s.make('Tangerine',slice,x,y,z,a);
    fruit.rotation.z=b;
    bowl.add(fruit);
  }
  const piece=s.make('Tangerine',slice);
  piece.name='Mira / tangerine';
  const ear=s.make('Corded handset',handset);
  const cord=flex(s,.234,'#d89c50',.715);
  const palm=s.make('Pick up the fruit',pinch);
  return {bowl,piece,ear,cord,palm,phone,props:[bowl,peel,piece,ear,palm,cord.line,desk,phone,stein,steamers]};
}

export function orange(s:FilmSet) {
  interior(s,1);
  s.light('#ffdaad',2.37,'#948bba','#8d5549',.89,[.78,.57,.26],{rim:'#ffb680',shade:'#271b48',warm:'#ffad71',reach:315});
  galley(s);
  const {bowl,piece,ear,cord,palm,phone,props}=breakfast(s);
  const mira=s.actor('mira',-33.57,-3.37,frontOf+.51,'sit',{},22.62);
  const doc=s.actor('reyes',34.8,-4.67,frontOf-.68,'sit',{},23.2);
  const pip=s.actor('pip',3.1,-7.33,frontOf,'idle',{},34.12);
  pip.root.scale.setScalar(.493);
  mira.restMood=doc.restMood='warm';
  s.reactions.push([mira, 'calm']);
  const face=new THREE.Quaternion().setFromAxisAngle(vec(0,1,0),PI/2);
  const rest=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,-.754,-2.584,'YXZ'));
  const hold=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.14,-.051,.155,'YXZ'));
  const from=at(phone,10.43,4,1.37);
  const light=s.glow('#ffb444',37,.106,-45,126,25);
  focus(s,...props,mira.root,doc.root,pip.root,light);
  s.tick(({t})=>{
    const push=ease(t,.56,2.38), reply=ease(t,1.48,2.89), touch=ease(t,2.03,3.48);
    const lift=ease(t,3.65,5.43), offer=ease(t,5.38,6.48);
    const nod=pulse(t,5.94,.28), smile=ease(t,5.05,5.85);
    const turn=ease(t,2.32,3.06), wink=(t>2.39&&t<2.56)||(t>5.52&&t<5.69);
    mira.leanTowards(.09*touch,.127+.181*reply+.036*nod,-.006-.024*touch);
    mira.holdDirection(-.13+.164*reply+.188*offer,-.116-.212*reply+.153*lift-.092*nod,.084-.043*smile+.017*sin(t*2));
    mira.glance(.48*(ease(t,1.33,1.48)-turn)+.53*ease(t,5.41,5.54),-.14-.33*reply+.43*smile);
    mira.speak(smile>.1?'warm':'calm',0,wink);
    doc.leanTowards(-.16-.091*push,.332+.06*push-.012*smile,-.007*push);
    doc.holdDirection(.02-.16*turn,-.251-.091*push+.194*turn+.018*sin(t*2.17),.035+.055*turn);
    doc.glance(-.51*turn,-.21+.25*ease(t,1.97,2.06));
    doc.speak('warm',0,t>.9&&t<1.036 || t>4.28&&t<4.41);

    ear.position.copy(mira.headPoint(.29,-1.84,16.02));
    mira.headRotation(ear.quaternion).multiply(face);
    mira.reach('R',at(ear,-5.72,-11.47,5.31),vec(.43,-1,.6));
    cord.pose(from,at(ear,-.54,-15.51,7.49),33,.61*sin(t*1.43));

    bowl.position.x=9.17-push*10.14;
    bowl.position.z=22.8-1.56*push;
    doc.reachFrom('L',at(bowl,17.13,3.89,-1.71),vec(38-4*push,85.62,24.21));
    const resting=at(bowl,-6.43,2.61,1.34);
    const raised=mira.headPoint(20.3,-12.61,-3.77);
    piece.position.copy(resting).lerp(raised,lift);
    piece.position.z+=1.5*sin(lift*PI);
    piece.rotation.set(.07*lift,.14-.36*lift,.38+.042*sin(t*2.31));
    palm.position.copy(vec(-15.37,table+3.24,23.37)).lerp(piece.position,touch);
    palm.position.y+=3.95*sin(touch*PI);
    palm.quaternion.copy(rest).slerp(hold,lift);
    mira.reachFrom('L',at(palm,4.68,-6.79,1.65),vec(-26.3,83.5,10.3));

    const glance=ease(t,.79,1.94), up=ease(t,4.38,5.23);
    pip.root.position.y=35.37+.72*sin(t*2.74)+1.74*up+1.28*pulse(t,4.82,.24);
    pip.holdDirection(.58-.73*glance-.45*up,-.29+.47*up,.061*sin(t*2.49)+.21*up);
    pip.setMood(t>4.32&&t<5.22?'shock:open':t>2.32&&t<2.51?'shut':'open');
  });
  s.cam([11.26,115.6,163.7],[-7,109.4,151],[1.04,96.1,0],[-3,96.9,0],29.99);
}
