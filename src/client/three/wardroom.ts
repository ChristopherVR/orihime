import { brass, ink, lamp, navy } from './lastWatch.ts';
import type { Kit } from './toon.ts';

const { PI, sin } = Math;
const wood='#76392f',claret='#722b3e',gold='#dfa350';

export function wardroomLeaf(k:Kit,sign:number) {
  const c=(z:number)=>z*sign;
  k.box(5.8,153,43,'#262441',{at:[-3,76,c(21.5)],r:.52});
  k.box(3,148,40,wood,{at:[.2,76,c(21.5)],r:1.64,gloss:.45});
  k.box(.73,142,33,claret,{at:[2,76,c(21.5)],r:.3});
  k.box(2.1,151,2.3,brass,{at:[2,75,c(1.62)],r:.39});
  k.box(1.1,147,.81,gold,{at:[2.7,75,c(3.73)],bare:true});
  for(const y of [33,118]){
    k.box(1,31,24,navy,{at:[2.19,y,c(22)],r:.47});
    k.box(1.26,29,21,wood,{at:[2.36,y,c(22)],r:.51});
  }
  for(const y of [-1,1]){
    k.limb([2.8,76+y*30,c(6)],[2.8,76+y*6,c(32)],1.05,.97,brass);
    k.limb([2.8,76+y*9,c(27)],[2.8,76+y*18,c(38)],.36,.35,gold);
  }
  for(let i=0;i<24;i++){
    const b=PI*(i/24-.5),a=b+PI/24;
    k.limb([3,76+18*sin(b),c(18*Math.cos(b))],[3,76+18*sin(a),c(18*Math.cos(a))],1,1,gold,{bare:true});
  }
  k.box(2,12,12,gold,{at:[3,76,c(8.54)],rot:[PI/4,0,0],r:.54});
  k.box(2,9,9,ink,{at:[3.56,76,c(8.54)],rot:[PI/4,0,0],r:.76});
  k.box(1,4,4,lamp,{at:[4.7,76,c(8.54)],rot:[PI/4,0,0],glow:1.32});
}
