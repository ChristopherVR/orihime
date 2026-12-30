/** Two bridges on a single channel. Her heat exchangers and the
 * heated streets under the forge use the same amber concentric ribs. */
import * as THREE from 'three';
import { SIGNAL } from '../../story/passage.ts';
import { helm } from './quarterdeck.ts';
import { BRIDGE } from '../../sim/bridge.ts';
import { at, brass, ease, focus, front, ink, interior, lamp, navy, pulse } from './lastWatch.ts';
import { cosmos } from './orbit.ts';
import { world } from './planets.ts';
import { soundSignal } from './relayRail.ts';
import { VESSELS, wing } from './ships.ts';
import type { FilmSet } from './stages.ts';
import { dice, type Kit, type V3 } from './toon.ts';

const {sin,cos,PI}=Math;
const enamel='#71273a',copper='#c57344',cream='#edc9a0',aqua='#5dd7e9',fire='#ff9440';
const bow:V3=[0,0,PI/2];

/** South Quay 07. Most of the lift is in the two outriggers so the middle
 * stays empty for people. The engine lights also carry her turn signal. */
export function ferry(s:FilmSet,x=0,y=0,z=0,yaw=0,scale=1,thrust=1) {
  const hull=s.make('Ferry 07 • main',k=>{
    k.loft([[-67,14,-13,12],[-60,22,-17,19],[-35,27,-21,24],[29,27,-21,24],[53,20,-11,21],[71,9,3,19]],enamel);
    k.loft([[-67,19,-11,12],[-45,28,-14,17,2.5],[31,28,-14,17,2.5],[59,18,-6,16],[72,9,5,15]],cream);
    k.loft([[-41,15,14,29],[5,14,10,32],[33,11,15,28],[55,2,12,20]],navy);
    k.loft([[13,10,21,33],[24,14,21,34],[39,10,21,29],[44,2,22,23]],lamp,{glow:1.22});
    for(const i of [-1,0,1]){
      k.limb([11+i*4,21,11],[26+i*4,34,9],1,1.16,enamel,{mirror:true});
      k.tube(3.6,3.3,12,ink,{at:[-31+i*8,29,9],mirror:true});
      k.torus(3.6,.65,brass,{at:[-31+i*8,35,9],rot:front,mirror:true,n:12});
    }
    k.box(97,11,3,ink,{at:[-8,5,26],r:1,mirror:true});
    for(let i=0;i<14;i++){
      k.box(4.5,6,1.2,lamp,{at:[i*6.6-51,5,28],glow:1.42,mirror:true,r:.25});
    }
    // The two-tone stern and number stay legible when the angle reverses
    // from the lifeboat cradle to the approach from Jupiter.
    k.box(5.21,25,36,brass,{at:[-65.46,.5,0],r:1.21});
    k.box(1.19,22,32,navy,{at:[-68.58,.5,0],r:.68});
    for(const z of [-1,1]) {
      k.box(2,4,2.3,z===1?'#61edbd':'#fe5255',{at:[-69,6,14*z],glow:1.4});
      for(const y of [-7,-2,3,8])k.box(4.8,2.04,5.81,ink,{at:[-65,y,18.16*z],r:.44});
    }
    k.box(2,4,27,ink,{at:[-69,-8,0]});
    for(const [y,z,w,h] of [[6.2,-5,6,1.55],[-4.3,-5,6,1.55],[.94,-8,1.55,10.4],[.94,-2,1.55,10.4],[6.2,6,8,1.55]] as const)
      k.box(.91,h,w,cream,{at:[-69.42,y,z],r:.18,glow:.42});
    k.limb([-69.47,6.44,9.48],[-69.47,-5.12,3.31],1.11,.92,cream,{n:6,glow:.54});
    k.box(106,3,4,brass,{at:[-8,-5,27],mirror:true,r:.25});
    k.box(117,2.3,4,enamel,{at:[-8,-8,26.5],mirror:true,r:.37});
    for(const i of [-1,1]){
      k.limb([i*29,8,17],[i*40-7,-11,41],6,4,brass,{mirror:true});
      k.limb([i*26,10,17],[i*38-4,-11,41],4,3,ink,{mirror:true});
    }
    k.loft([[-72,5,-3,3],[-64,9,-10,10],[-51,10,-11,11],[29,10,-11,11],[52,5,-6,8],[61,1,4,6]],enamel,{at:[0,-12,39],mirror:true});
    for(let i=0;i<7;i++){
      k.torus(10.72,1.72,i%2?brass:fire,{at:[-49+i*11,-12,39],rot:[0,PI/2,0],n:16,mirror:true,glow:i%2?0:1.1});
    }
    k.tube(10,7,7,brass,{at:[-69,-12,39],mirror:true,rot:bow});
    k.tube(6.3,6.1,5,aqua,{at:[-73,-12,39],mirror:true,rot:bow,glow:2.2});
    for(let j=-1;j<2;j++)k.box(17,2,10,copper,{at:[-59,-2+j*7,17],mirror:true,r:.46});
    k.limb([0,18,-6],[-4,58,-6],2.1,.96,brass);
    k.box(25,1,3,brass,{at:[-4,46,-6],r:0});
    k.ball(1.55,1.6,1.57,'#ff1c26',{at:[-4,59,-6],glow:2.61});
  },x,y,z,yaw,scale);
  for(const d of [-1,1]){
    const bloom=s.flare(aqua,36,-78,-12,d*39,hull);
    s.tick(({t})=>bloom(thrust*(.78+.055*sin(t*19+d))));
  }
  return hull;
}

export function jupiter(s:FilmSet,action=false){
  s.light('#ffdbb6',2.14,'#c3cdfa','#8c5563',1.16,[-.76,.58,.36],{rim:'#ffcc82',shade:'#231657',warm:'#ffb25e',reach:710});
  s.lights.sun.castShadow=false;
  const sky=cosmos(s,'violet');
  world(sky,'jupiter',action?{x:.26,y:1.49,r:1.29,light:-2.28,tilt:-.26}:{x:.28,y:.88,r:.85,light:-2.08,tilt:-.4});
  s.drift(538,[2600,1501,2460],2.1,'#ffe1b6',[-97,1,0]);
  s.gate=1.75;
  s.para=.38;
}
export function batteryLine(s:FilmSet) {
  jupiter(s);
  const skiff=ferry(s,0,0,0,-.32,1.19);
  const escort=s.craft(wing('#dd773e'),-340,-83,142,.02,.98);
  const batteries=[[-134,186,-772],[148,61,-415],[443,108,-328],[716,41,-352]] as const;
  batteries.forEach(([x,y,z],i)=>{
    const ship=s.craft(VESSELS.platform!(),x,y,z,2.42,1.36+i*.23);
    ship.rotation.z=.36+i*.09;
    const spot=s.flare('#ff5836',98,x,y,z+81);
    s.tick(({t})=>spot(ease(t,2.11+i*.23,4.21+i*.23)*(.75+.13*sin(t*9))));
  });
  s.beam([403,102,-233],[-141,-81,-56],'#ff693a',3.2,4.84,.22);
  s.beam([106,64,-330],[-290,-49,234],'#ff5037',3.3,5.56,.31);
  s.jolt(4.98,.4);
  s.tick(({t,k})=>{
    skiff.position.set(-162+32*t,21*sin(t*1.04),-39+t*14);
    skiff.rotation.x=.19*sin(t*1.41);
    escort.position.set(-405+112*t,-43-24*sin(t*1.5),96+34*t);
    escort.rotation.x=-.47*cos(t*1.64);
    s.roll=-.08+.2*k;
    const q=ease(t,-.9,6.72);
    const eye:V3=[-427+448*q,163-98*q,491+159*q],aim:V3=[-98+172*q,18+45*q,-19-61*q];
    s.cam(eye,eye,aim,aim,29);
  });
}

export function suburbs(k:Kit,i:number,powered=true,windowsOnly=false){
  const rnd=dice(404+i);
  for(let j=-4;j<=4;j++){
    const w=19+rnd()*39,h=18+rnd()*168, x=j*65;
    const z=rnd()*104,layers=Math.floor(h/9);
    if(!windowsOnly){
      k.box(w,h,w,navy,{at:[x,h*.5,z],r:0});
      k.box(w+3,2,w+4,brass,{at:[x,h,z],r:0});
    }
    for(let n=1;n<layers;n++){
      if(rnd()<.16)continue;
      const a=rnd();
      if(!powered)continue;
      k.box(a>.62?w*.8:w*.49,2.37,w+1.4,a>.4?lamp:fire,{at:[x,9*n,z],r:0,bare:true,glow:.62+a*.94});
      if(n%3===2)k.box(w+.76,1.72,w*.46,fire,{at:[x,n*9,z],r:0,bare:true,glow:1.1});
    }
    if(!windowsOnly && (j===1||j===-2)) {
      k.tube(w*.43,2,w,brass,{at:[x,h+w*.5,z],n:6});
      k.tube(1,1,31,navy,{at:[x,h+w+7,z],n:5});
      k.ball(1.72,2,1.72,'#ff5329',{at:[x,h+w+23,z],glow:1.87,n:6});
    }
  }
}

/** The underside of the forge. Whole districts draw heat from each
 * descending pipe. The ring and the city turn on different axes. */
export function colony(s:FilmSet){
  cosmos(s,'navy');
  s.light('#f8ac7f',1.61,'#99bade','#2e1942',.84,[.12,1,.21],{rim:'#ffac71',warm:'#fb8243',shade:'#221052'});
  s.lights.sun.castShadow=false;
  s.scene.fog=new THREE.FogExp2('#463458',.00061);
  s.floor('#221836',-10,5500);
  const ring=s.make('Reflected light of the forge',k=>{
    for(let j=0;j<6;j++)k.torus(485+j*66,14+j*2,j%2?brass:ink,{n:64,rot:front});
    for(const a of [493,565,811])k.torus(a,4,fire,{rot:front,at:[0,-23,0],glow:1.85,n:96});
    for(let j=0;j<42;j++){
      const a=2*PI*j/42,d=cos(a),h=sin(a);
      k.limb([462*d,31,462*h],[836*d,-14,836*h],9,16,navy,{n:5});
      k.limb([625*d,0,625*h],[665*d,-164,665*h],7,3,copper,{n:5});
      k.ball(4.8,8,4.8,lamp,{at:[665*d,-164,665*h],glow:1.8,n:6});
    }
  },0,674,-470);
  for(let i=0;i<7;i++){
    const a=2*i*PI/7;
    const x=553*cos(a),z=-470+553*sin(a);
    s.make('District feeder',k=>{
      k.tube(52,19,796,ink,{at:[0,335,0],n:12});
      for(let j=0;j<16;j++){
        const y=19+j*42;
        k.tube(61,52,7,copper,{at:[0,y,0],n:14});
        k.tube(60,57,3,fire,{at:[0,y-7,0],n:14,glow:1.7});
      }
      for(let j=0;j<7;j++){
        const az=2*j*PI/7;
        k.limb([235*sin(az),0,235*cos(az)],[33*sin(az),349,33*cos(az)],5,3,copper);
      }
    },x,0,z);
    s.glow(fire,350,.64,x,109,z+81,.066);
  }
  for(let row=0;row<10;row++)for(let col=0;col<6;col++){
    s.make('Old ward '+(row*5+col)%7,k=>suburbs(k,(row*5+col)%7),col*587-1504+(row%2)*183,0,519-row*206);
  }
  const cab=ferry(s,-184,246,438,.13,.45);
  s.tick(({t,k})=>{
    ring.rotation.y=.068*t;
    cab.position.set(-328+96*t,202+35*k,368-82*t);
    const eye:V3=[402-567*k,349-48*k,1102-302*k],aim:V3=[-65+134*k,307-92*k,-209];
    s.cam(eye,eye,aim,aim,37);
    s.roll=.115*(1-k);
  });
  s.drift(680,[2044,692,1800],3.42,'#ffb868',[4,22,-8],209);
}

function cabin(s:FilmSet,x:number){
  s.make('Ferry 07 • chart house',k=>{
    k.box(559,9,500,navy,{at:[0,-5,0],r:0});
    k.box(557,9,494,ink,{at:[0,223,0],r:0});
    for(let j=-2;j<=2;j++){
      const u=j*103;
      k.box(110,65,46,enamel,{at:[u,31,-132]});
      k.box(93,28,47,ink,{at:[u,49,-131]});
      k.box(93,3,47,lamp,{at:[u,65,-132],glow:1.41});
      k.box(10,208,18,copper,{at:[u-49,132,-143],rot:[-.18,0,0]});
      k.box(5,177,19,brass,{at:[u-38,132,-143],rot:[-.18,0,0]});
      k.box(113,54,29,navy,{at:[u,212,-161]});
      k.box(71,5,24,lamp,{at:[u,183,-158],glow:1.5});
    }
    k.box(28,241,472,enamel,{at:[243,102,0]});
    for(let j=0;j<16;j++)k.box(35,171,5,brass,{at:[240,95,-150+24*j]});
    k.torus(89,8,brass,{at:[219,127,0],rot:[0,PI/2,0]});
    k.torus(75,3,fire,{at:[219,127,0],rot:[0,PI/2,0],glow:1.62});
    for(const z of [-1,1]){
      k.box(40,195,13,navy,{at:[129,94,z*32]});
      k.tube(6,6,184,copper,{at:[114,98,z*42]});
      k.tube(3,3,81,fire,{at:[109,130,z*48],glow:1.62});
    }
  },x);
  const rail=s.make('Ferry 07 • voice rail',k=>{
    k.box(27,54,161,enamel,{at:[0,-38,0],r:2});
    k.box(37,3,169,copper,{at:[0,-10,0],r:.48});
    for(let i=-2;i<=2;i++){
      k.tube(1.5,1.8,15,copper,{at:[0,-6,i*38]});
      k.box(3,3,29,aqua,{at:[17,-17,i*32],glow:1.3});
    }
  },x,66,0,-PI+.68);
  rail.position.add(at(rail,33,0,0).sub(rail.position));
  for(const j of [-1,1])s.glow('#ff9a5b',203,.21,x+108,132,j*39);
  return rail;
}

function channels(s:FilmSet,after:boolean) {
  const captain=helm(s);
  s.tick(({t})=>captain.comms(t));
  interior(s,-1);
  const x=1411;
  const rail=cabin(s,x);
  const {x:px,z,yaw}=BRIDGE.pilot;
  const k=s.actor('kaito',px,z,yaw,'work');
  const v=s.actor('tessaly',x,0,-PI+.68,'brace');
  v.restMood='stern';
  k.restMood=after?'warm':'shock';
  s.reactions.push([v,'sad'],[v,'warm'],[k,'stern'],[k,'warm']);
  const ring=s.make('Ferry call lamp',g=>{
    g.box(53,11,12,ink,{at:[12,0,-6],r:.68});
    g.box(53,1,12,brass,{at:[12,5.6,-6],r:.22});
    g.box(49,25,11,navy,{at:[12,-17,-6],r:.93});
    g.box(46,1.3,14,copper,{at:[12,-10,-6],r:.56});
    g.box(15,4,51,ink,{at:[6,-20,-26],r:.55});
    g.tube(3.57,3.57,2,copper,{rot:front,at:[0,0,-1.2]});
    for(let i=0;i<9;i++)g.box(.82,5,.9,brass,{at:[6+i*1.7,0,.13],r:.08});
    for(let i=0;i<3;i++)g.box(2,1.1,.93,lamp,{at:[24+i*4,0,.13],glow:1.35,r:.11});
    g.torus(2.52,.47,brass,{n:14});
    g.ball(2,2,.81,aqua,{glow:2.2,n:12});
  },122,66,104);
  const glow=s.glow(aqua,54,.9,122,66,107);
  const signal=soundSignal(s,v,rail,170);
  focus(s,k.root,v.root,...signal.props,ring,glow);
  s.insert!.aperture=.32;
  const call=(e:V3,a:V3,f=24)=>s.cam(e,e,a,a,f);
  s.tick(({t,speaker})=>{
    const knock=after?0:pulse(t,SIGNAL.ferry,.09)+pulse(t,SIGNAL.ferry+SIGNAL.gap,.09);
    const remembers=after?ease(t,20.01,23.24):0;
    const dark=after?ease(t,12.69,14.8):1;
    const lower=after?ease(t,19.85,23.71)-ease(t,28.1,31.91):pulse(t,17.02,.88);
    const hang=after?ease(t,37.87,40.1):0;
    const over=speaker==='tessaly';
    v.restMood=after?(remembers?'sad':'warm'):'stern';
    k.restMood=after&&t>12.6?'stern':after?'warm':'shock';
    k.holdDirection(.18-.095*dark-.13*knock,.032-.27*hang+.03*sin(2.2*t),.053*sin(t*1.1));
    v.leanTowards(.18-.07*lower,-.096+.081*lower);
    signal.pose(t,after?null:SIGNAL.ferry);
    v.holdDirection(.035+.092*sin(.67*t),-.049-.21*lower+.033*sin(2.63*t),.045*cos(.7*t));
    v.glance(-.1-.19*Number(over)*.7,-.14*lower);
    k.glance(.136+.09*knock,-.11-.17*hang);
    glow.scale.setScalar(11+knock*21);
    glow.material.opacity=.09+.56*knock;
    const bob=.51*sin(1.34*t);
    if(!after&&t<.99){
      const a=ease(t,-.07,1.19);
      call(at(rail,52-11*a,13+7*a,-71+7*a).toArray(),at(rail,-2,11-1.5*a,-16).toArray(),28.6);
    }else if(!after&&t<1.98)call([132+t*3,76,179-t*6],[129,66,104],19.2);
    else if(after ? (t<4.73||t>=8.16&&t<11.04||t>=15.36&&t<19.86||t>=27.96&&t<31.88||t>=38.65)
                  : (t>=5.47&&t<10.18||t>=14.02&&t<18.08||t>=23.08)) {
      const shift=after&&t>13?.64:after?.21:.43;
      const u=after&&t>38?ease(t,38.19,42.2):.35*(1+cos(t*.56));
      const wide=after&&t<4.73 ? 1-.61*ease(t,0,5) : !after&&t>23?.46:0;
      // Dolly on the crew side of the navigation hologram. Open the
      // lens on the establishing shot to keep Kaito and Maro in view.
      const dx=101-13*u+64*wide,dz=50-29*shift+67*wide;
      const dolly=Math.min(1,104/Math.hypot(dx,dz));
      const fov=21+4.4*u+1.4*wide,y=88+bob-9*wide;
      call([98+dx*dolly,y+(91+bob+11*shift-y)*dolly,69+dz*dolly],
        [98,y,69],360/PI*Math.atan(Math.tan(fov*PI/360)/dolly));
    } else {
      const wait=after&&t>29;
      const step=wait?ease(t,29,38):.41*(1+cos(t*.41));
      const near=wait?.71:.13;
      const wide=!after&&t<5.47?.72-.45*step:after&&t>10&&t<16?.65:0;
      call([x-62+15*step-36*wide,108+6*cos(.9*t)+19*wide,118-26*near+53*wide],[x-19,112+bob-12*wide,6],24-2.4*near+2*wide);
    }
  });
}
export const listSignal=(s:FilmSet)=>channels(s,false);
export const homeSignal=(s:FilmSet)=>channels(s,true);
