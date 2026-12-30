/** North causeway. Both sides of the launch gate share the rack travel. */
import { brass, digit, ink, lamp } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import type { Kit, V3 } from './toon.ts';

const {PI}=Math;
const copper='#be6943', iron='#40243b', red='#9d2d40', edge='#ffb154', plum='#773548';

/** A bar runs through the knuckles along Z. Keep the cuff as a separate
 * socket so a moving lever can drive the actor's real arm in both sets. */
export const brakeWrist:V3=[-6.64,-.19,0];
export function clench(k:Kit,leather:string,cuff:string,rim:string,thumb=1) {
  k.limb(brakeWrist,[-2.53,.26,0],2.35,2.91,leather,{n:12});
  k.ball(2.71,3.18,3.73,leather,{at:[-2.53,.42,0],n:12});
  k.limb([-6.8,-.19,0],[-5.93,-.17,0],2.61,2.62,rim,{n:14});
  k.box(2.53,.51,4.87,cuff,{at:[-3.25,3.29,0],rot:[0,0,.34],r:.21});
  k.box(1.27,.31,1.27,rim,{at:[-3.23,3.62,0],rot:[0,.785,.34],r:.11,bare:true});
  for(let i=0;i<4;i++){
    const z=thumb*(i-1.5)*1.66,h=i===0?.74:.94,x=i===0?.33:0;
    digit(k,[[-2.82,2.25,z],[.31-x,3.27,z],[2.99-x,2.47,z],[3.21-x,-.54,z*1.06],[1.82-x,-2.18,z]],h,leather);
    k.limb([2.34-x,2.7,z],[2.59-x,2.57,z],h*.94,h*.94,cuff,{n:6,bare:true});
  }
  digit(k,[[-4,0,1.22*thumb],[-2.94,-2.61,2.26*thumb],[.54,-3.32,2.48*thumb],[2.67,-2.27,1.1*thumb]],1.14,leather);
}

export function portcullis(s:FilmSet,dock=false) {
  // Keep room under the descending lower tooth for a running adult.
  s.make(dock?'Launch gantry':'Counterweight frame',k=>{
    for(const d of [-1,1]){
      const x=134*d;
      k.box(52,496,53,ink,{at:[x,240,0],r:0});
      k.box(35,454,13,plum,{at:[x,224,32],r:0});
      k.box(5,456,6,edge,{at:[x-12*d,228,41],r:0});
      k.box(2,436,6,lamp,{at:[x+12*d,233,41],glow:1.6,r:0});
      k.limb([x+3*d,0,0],[x+116*d,210,-16],10,17,iron,{n:6});
      k.tube(48,31,52,copper,{at:[x,25,9],n:8});
      for(let i=0;i<8;i++){
        const y=i*58;
        k.box(48,17,44,brass,{at:[x,y+16,19],r:0});
        k.box(19,19,8,red,{at:[x,y+17,44],rot:[0,0,.785],r:0});
        k.box(7,7,5,edge,{at:[x,y+17,49],rot:[0,0,.785],glow:1.3,r:0});
      }
      // A pair of warning stripes in the bed of the track.
      k.box(3,.56,541,edge,{at:[d*94,.4,-4],r:0,glow:1.14});
    }
    k.torus(134,17,brass,{arc:PI,at:[0,304,0],n:36});
    k.torus(150,4,lamp,{arc:PI,at:[0,304,0],n:36,glow:1.3});
    k.box(361,58,54,iron,{at:[0,308,0],r:2});
    for(const y of [284,308,334])k.box(352,5,6,brass,{at:[0,y,28],r:0});
    if(!dock)k.box(1018,6,1260,iron,{at:[0,-4,-627],r:0});
    else for(const d of [-1,1]){
      k.box(64,284,74,ink,{at:[134*d,-134,0],r:2});
      for(let i=0;i<7;i++)k.box(68,11,79,copper,{at:[134*d,-36*(i+1),0]});
    }
  },0,0,-326);
  const gate=s.make('Falling gate',k=>{
    k.box(224,243,29,iron,{at:[0,140,0],r:0});
    for(let i=-6;i<=6;i++) {
      const x=i*16;
      k.box(13,230,18,i%2?iron:plum,{at:[x,124,12],r:0});
      k.box(1.75,208,1.5,copper,{at:[x-4,114,21],r:0});
      k.tube(1,12,27,brass,{at:[x,13.5,12],n:4});
    }
    k.box(218,12,23,copper,{at:[0,24,13],r:0});
    for(const y of [21,112]) k.box(218,2.5,4,edge,{at:[0,y,25],glow:1.14,r:0});
    for(const d of [-1,1]) for(const i of [0,1,2,3]) {
      const y=29+18*i;
      k.limb([0,y,21],[d*109,y+39,21],6,3,brass,{n:5});
    }
    k.torus(43,4,copper,{at:[0,74,25]});
    k.torus(36,2,edge,{at:[0,74,25],glow:1.45});
    k.box(56,56,8,ink,{at:[0,74,26],rot:[0,0,PI/4],r:0});
    k.ball(17,17,2,red,{at:[0,74,31]});
    k.box(16,16,4,lamp,{at:[0,74,31],rot:[0,0,.785],glow:1.89,r:0});
  },0,264,-330);
  const nimbus=s.glow('#ff9b48',628,.49,19,107,-533);
  const path=s.glow('#ffe3a7',293,.18,-24,83,-392);
  return (down:number)=>{
    gate.position.y=256-111*down;
    nimbus.material.opacity=.68-.32*down;
    path.material.opacity=.59-.24*down;
  };
}
