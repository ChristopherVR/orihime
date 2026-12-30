import { brass, front, ink, lamp, navy } from './lastWatch.ts';
import type { Kit } from './toon.ts';

const { PI } = Math;
const enamel='#23405d',glass='#71e6d3';

export function reliefDesk(k:Kit) {
  k.box(107,47,21,enamel,{at:[0,51,155],r:4});
  k.box(109,2,23,brass,{at:[0,73.68,155],r:.62});
  k.box(110,3.3,24,ink,{at:[0,75,155],r:1.12});
  k.box(105,16,5,navy,{at:[0,66,165],r:1});
  for(const x of [-47,-31,-14,9,24,41]) {
    k.box(8,1.2,2,x===9?glass:lamp,{at:[x,71,167],glow:1.22,r:.29});
    for(let i=0;i<7;i++) k.box(1.29,5.8,.9,ink,{at:[x+i*1.72-5,64,168],r:.27,bare:true});
  }
  for(const x of [-50,1,38,50]) {
    k.limb([x,76,155],[x,83,155],1.6,1.44,brass);
    k.tube(2.3,2.3,2,ink,{at:[x,77.5,155],n:16});
  }
  k.limb([-51,83,155],[2,83,155],1.6,1.6,brass);
  k.limb([37,83,155],[51,83,155],1.6,1.6,brass);
  for(let j=-3;j<=3;j++) {
    k.box(4.8,23.8,4.3,enamel,{at:[-28+j*4.92,86,165],r:.59});
    k.box(4.2,1,4.23,ink,{at:[-28+j*4.92,96,165],r:.19});
  }
  k.box(36,26,2,ink,{at:[-28,86,168],r:1.48});
  k.box(36,24,1.1,enamel,{at:[-28,86,169],r:.65});
  for(const x of [-42,-14]) {
    for(let i=0;i<6;i++)k.box(1.4,6.7,1,ink,{at:[x+i*.94-2.35,88,169.4],bare:true});
    for(const y of [77,96]) k.tube(.49,.49,1.6,brass,{at:[x,y,169],rot:front,n:6});
  }
  for(const r of [4.94,3.82,1.67]) k.torus(r,.22,brass,{at:[-28,87,169.75],bare:true});
  k.box(19,3,12,navy,{at:[14,78,149],r:1.38});
  for(let i=0;i<4;i++){
    k.box(2.81,3,6,brass,{at:[7.73+i*4.12,79.26,149],r:.44});
    k.box(1.8,.74,2,glass,{at:[7.73+i*4.12,80.65,147],glow:1.21,r:.17});
  }
  k.box(15,3,12,enamel,{at:[-40,78,144],r:1});
  for(const x of [-44.12,-35.88])k.box(2,5.3,9,brass,{at:[x,80,144],r:.39});
  k.box(5.8,1,9,ink,{at:[-40,79.7,144],r:.38});
}

export function routeLever(q:Kit) {
    q.limb([0,0,0],[0,7,0],1.28,1.27,brass,{n:14});
    q.limb([-5.9,7,0],[5.9,7,0],1.42,1.42,'#a7483e',{n:16});
    for(const x of [-5.44,5.44])q.tube(1.64,1.64,1.06,brass,{at:[x,7,0],rot:[0,0,PI/2],n:14});
  }
