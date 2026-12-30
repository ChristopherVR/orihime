/** The open side of the duel arena leads directly onto 07. The airlock
 * projects from the same navy stern plate seen over Mars and Jupiter. */
import * as THREE from 'three';
import { PIER } from '../../story/nightforge.ts';
import { ferry } from './armistice.ts';
import { brokenSabre } from './brokenSabre.ts';
import { portcullis } from './counterweight.ts';
import { at, brass, contact, ease, focus, ink, lamp, navy, pulse } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

const {PI,sin,exp}=Math;
const enamel='#8d3140',gold='#d38149',aqua='#58edf2',white='#fff0ca';
const lip=-1396;

export function berth(s:FilmSet) {
  const cab=ferry(s,0,133,lip-991,PI/2,11.31,.08);
  const dock=s.make('South Quay • passenger lock',k=>{
    k.box(210,6,256,navy,{at:[0,-3,-115],r:0});
    k.box(247,49,245,enamel,{at:[0,203,-115],r:3});
    k.box(242,11,247,brass,{at:[0,189,-115],r:1});
    k.box(86,5,201,lamp,{at:[0,177,-114],r:.4,glow:1.03});
    for(const sign of [-1,1]){
      k.box(78,197,216,enamel,{at:[sign*131,89,-123],r:1.45});
      k.box(19,216,34,navy,{at:[sign*172,96,0]});
      k.box(9,142,14,brass,{at:[sign*166,102,21],r:.4});
      k.box(4,117,11,aqua,{at:[sign*166,102,24],r:.4,glow:1.39});
      for(let i=0;i<5;i++){
        const z=-57-i*39;
        k.box(17,217,11,ink,{at:[95*sign,95,z]});
        k.box(32,8,22,gold,{at:[92*sign,158,z]});
        k.box(25,61,7,lamp,{at:[94*sign,99,z],glow:1.16});
        k.box(8,.57,21,lamp,{at:[74*sign,.76,z],r:0,glow:1.54});
      }
      for(let i=0;i<7;i++){
        k.box(46,13,17,ink,{at:[141*sign,24+22*i,1],r:.4});
        k.box(21,5,11,brass,{at:[141*sign,26+22*i,11],r:.4});
      }
    }
    k.box(278,14,16,ink,{at:[0,173,5],r:3});
    k.box(211,4,19,white,{at:[0,173,6],glow:1.58});
    for(let j=0;j<4;j++)k.box(66,3.2,24,j%2?ink:gold,{at:[0,185+11*j,4],r:.12});
    k.box(255,224,7,ink,{at:[0,84,-177],r:1.3});
    k.box(91,140,7,navy,{at:[0,74,-171],r:1.2});
    k.box(5,140,8,gold,{at:[0,74,-171]});
  },0,0,lip);
  const doors=[-1,1].map(sign=>s.make('Ferry 07 • sliding leaf '+sign,k=>{
    k.box(94,173,9,navy,{at:[sign*47,84,0],r:1.2});
    k.box(82,144,7,enamel,{at:[sign*50,84,3.6],r:1.1});
    k.box(66,99,5,ink,{at:[sign*48,87,6],r:2});
    k.box(6,172,11,gold,{at:[sign*4,85,2],r:.4});
    k.box(2,69,12,aqua,{at:[sign*4,76,3],glow:1.69});
    if(sign<0) {
      for(const y of [59,119])k.box(37,7,4,white,{at:[-46,y,9],r:1});
      for(const x of [-63,-29])k.box(7,61,4,white,{at:[x,89,9]});
    }else{
      k.box(42,7,4,white,{at:[48,119,9]});
      k.limb([67,118,9],[34,56,9],3.6,3.7,white,{n:7});
    }
    for(let j=0;j<4;j++)k.box(13,5,7,brass,{at:[sign*(23+j*16),23,8],rot:[0,0,sign*.56],r:0});
  },0,0,lip-16));
  const bed=s.make('Walk to the ferry',k=>{
    k.box(221,14,1161,navy,{at:[0,-7.1,573],r:0});
    for(let i=0;i<24;i++){
      const z=i*47;
      k.box(162,.48,2,ink,{at:[0,.095,z],r:0});
      for(const sign of [-1,1]) {
        const x=87*sign;
        k.box(13,1.9,32,ink,{at:[x,.4,z],r:0});
        k.box(5,2.3,23,lamp,{at:[x,.45,z],r:0,glow:1.67});
        if(i>18||i%2)continue;
        k.box(22,81,19,ink,{at:[sign*114,22,z],r:2});
        k.tube(6,4,42,brass,{at:[sign*104,63,z],n:8});
        k.tube(3.37,3.74,22,aqua,{at:[sign*104,75,z],glow:1.41,n:9});
        if(i%6===0)k.limb([sign*114,-24,z],[sign*315,-311,z+71],16,38,ink,{n:6});
      }
    }
    for(const sign of [-1,1]){
      k.limb([sign*109,55,0],[sign*109,55,883],3,3,brass,{n:8});
      k.limb([sign*109,41,0],[sign*109,41,883],1.2,1.21,brass,{n:7});
    }
  },0,0,lip);
  const air=s.glow('#ff984a',374,.31,0,159,lip-196);
  s.tick(({t,score})=>{
    const now=score??t;
    const open=ease(now,192.19,193.12)-ease(now,194.51,195.28);
    doors.forEach((door,i)=>door.position.x=(i===0?-1:1)*95*open);
    air.material.opacity=.25*open;
  });
  return [dock,...doors,bed,cab,air];
}

export function breakFree(s:FilmSet) {
  s.gate=16/9;
  s.light('#ffc885',1.98,'#94b1ed','#b0343f',1.16,[.76,.91,.03],
    {rim:'#ffb76a',warm:'#ff9556',shade:'#231640',reach:281});
  s.scene.fog=new THREE.Fog('#703151',303,1821);
  s.scene.background=new THREE.Color('#1d1839');
  const gate=portcullis(s);
  const props=berth(s);
  const kaito=s.actor('kaito',53,-255,PI/2,'brace',{scarf:'#c9293a'});
  const weapon=brokenSabre(s,kaito,true);
  const feet=s.add(new THREE.Group());
  contact(s,feet,0,0,18,34);
  focus(s,...props,kaito.root,feet,...weapon.props);
  s.insert!.aperture=.17;
  s.drift(748,[879,381,2100],2.27,'#ffb058',[16,41,-24],113);
  s.drift(559,[1511,814,2187],6.3,'#ffd69b',[42,65,-17],266);
  s.make('Forge stacks',k=>{
    for(let i=-5;i<=5;i++)for(const sign of [-1,1]){
      const x=sign*(572+119*sin(i*5.19)), z=158*i-744;
      k.tube(46,24,669,ink,{at:[x,112,z],n:7});
      for(let j=0;j<8;j++)k.tube(46,41,23,brass,{at:[x,58*j,z],n:7});
      k.limb([x-32*sign,-341,z],[x-32*sign,533,z],5,3,'#ffa053',{glow:1.7,n:7});
      k.box(128,12,10,ink,{at:[x,49,z],r:0});
    }
  });
  s.jolt(.38,.4).jolt(2.64,.51).jolt(4.14,.32).jolt(7.13,.36);
  s.tick(({t,score})=>{
    const now=score??PIER.run+t;
    const elapsed=now-186.83;
    const last=Math.max(0,now-PIER.ferry);
    const distance=218*(elapsed-last+(1-exp(-2.14*last))/2.14)*(1-exp(-2.41*elapsed));
    const z=2-distance;
    const x=53*(1-ease(t,.04,4.96));
    const phase=distance/108;
    const brace=ease(last,.08,.83);
    kaito.root.position.set(x,0,z);
    kaito.root.rotation.y=PI/2+.059*sin(t*.73)+1.93*brace;
    feet.position.set(x,0,z);
    s.lights.aim(x,z);
    kaito.wind=1.38-.84*brace;
    kaito.sprint(phase,108-56*brace,.37-.22*brace);
    if(brace>.31){
      const plant=ease(brace,.31,1);
      const feet=(side:'R'|'L',sign:number)=>{
        const ankle=kaito.root.getObjectByName('Ankle.'+side)!;
        return {at:at(ankle,0,0,0).lerp(at(kaito.root,-7*sign,5.52,8*sign),plant),
          turn:kaito.root.rotation.y-sign*.11,pitch:0};
      };
      kaito.stepTo(56,{L:feet('L',-1),R:feet('R',1)});
    }
    kaito.holdDirection(.11-.84*pulse(t,2.39,.46)+.69*brace,
      .086+.04*sin(phase*2*PI)-.32*brace,-.09*sin(t*1.5));
    kaito.speak('stern',0,(t+.34)%4.77<.115);
    weapon.pose(now,phase);
    gate(.83+.05*sin(22*t)+1.04*ease(t,1.41,2.09));
    let eye:V3,aim:V3,lens:number;
    if(t<1.89) {
      const a=ease(t,-.5,2.41);
      eye=[74-55*a,51+71*a,z+203+53*a];
      aim=[x,78+15*a,z-91];lens=39.67;
    } else if(t<3.71) {
      const a=ease(t,1.47,4.04);
      eye=[-121+52*a,96+11*a,z-97+13*a];
      aim=[x,97+3*a,z-13];lens=30.26;
    } else {
      const a=ease(t,3.21,7.62);
      eye=[-96+134*a,99-34*a,z+291+59*a];
      aim=[x,86+1.53*a,lip-6+Math.max(0,z-lip)*.33];lens=38.25;
    }
    s.insert!.cut=t<1.89||t>=3.71?10:0;
    s.roll=.02*sin(7*t)*(1-brace);
    s.cam(eye,eye,aim,aim,lens);
  });
}
