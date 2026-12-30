/** The mains regulator, measured from the bearings out. The ship's
 * electrician can see the dial from either side of the wheel. */
import { Group } from 'three';
import { plinth } from './courtDeck.ts';
import { PIER } from '../../story/nightforge.ts';
import { at, brass, ease, front, ink, lamp, pulse } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import type { Kit } from './toon.ts';

const {PI,sin,cos}=Math;
const red='#aa233b',gold='#ffc464',blue='#8de5ed',iron='#382137',enamel='#23172a';
const height=67,back=-27,radius=20;

function pedestal(k:Kit) {
  plinth(k);
  k.tube(23.5,22,2.5,iron,{at:[0,1.25,-47],n:12});
  k.tube(21.7,18.2,4.5,brass,{at:[0,4,-47],n:12});
  k.tube(17.3,12.8,7.4,ink,{at:[0,8,-47],n:12});
  k.tube(12.5,11.8,53,iron,{at:[0,35,-47],n:12});
  for(const y of [13,17,53,61])k.tube(14.1,14,2.5,brass,{at:[0,y,-47],n:12});
  for(const d of [-1,1]){
    k.limb([11*d,7,-39],[9*d,59,-41],1.82,1.72,brass,{n:9});
    k.box(2.7,32,.68,red,{at:[d*5.66,35,-35],r:.1});
    k.box(1.24,29,.81,lamp,{at:[d*5.66,35,-34.69],r:0,glow:1.27});
    // Heating mains disappear through the deck behind the governor.
    k.limb([0,48,-49],[d*19,48,-61],6,5.9,iron,{n:11});
    k.limb([19*d,48,-61],[19*d,2,-61],5.8,5.8,red,{n:11});
    for(const h of [3,12,39,43])k.tube(6.8,6.8,2.1,brass,{at:[19*d,h,-61],n:12});
    k.box(2.86,27,3.8,brass,{at:[d*12.61,86,-49],rot:[0,0,.174*d]});
  }
  k.tube(16,16,15.4,iron,{at:[0,height,-46.9],rot:front,n:24});
  k.tube(8.6,8.7,14,brass,{at:[0,height,-34.8],rot:front,n:16});
  k.torus(14.8,1.35,brass,{at:[0,height,-38.35],n:36});
  // Stationary jaw. The broken pawl and the sabre both seat here.
  k.box(17,11.7,6.6,iron,{at:[20,64.44,-37.8],r:1.2});
  k.box(12,5,4.2,brass,{at:[21.6,62.41,-33.63],r:.7});
  k.tube(3.8,3.8,5.4,enamel,{at:[26,64,-30],rot:front,n:8});
  k.tube(2.8,2.8,2.84,gold,{at:[26,64,-26.5],rot:front,n:6});
}

function pressure(k:Kit) {
  k.tube(14.36,14.41,8,enamel,{rot:front,n:40});
  k.tube(13.25,13.31,1.2,iron,{at:[0,0,4.31],rot:front,n:40});
  k.torus(13.8,1.05,brass,{at:[0,0,4],n:56});
  k.torus(12.71,.25,gold,{at:[0,0,4.93],n:48,glow:.84});
  k.torus(11.83,.55,red,{at:[0,0,4.86],n:41,rot:[0,0,-.428],arc:1.45,glow:1});
  k.torus(11.83,.55,blue,{at:[0,0,4.86],n:24,rot:[0,0,1.09],arc:.49,glow:1.24});
  for(let i=0;i<=32;i++){
    const a=PI*1.142-i*.126;
    const ht=i%4?1.19:2.44;
    k.box(i%4?.18:.335,ht,.38,i<20?'#f8c87a':'#ff613d',
      {at:[(11-ht/2)*cos(a),(11-ht/2)*sin(a),5.13],rot:[0,0,a-PI/2],r:0,glow:1.32});
  }
  k.box(14.31,.56,.39,brass,{at:[0,-4.7,5.14],r:0});
  for(const x of [-4.1,-2.05,0,2.05,4.1])k.box(1.15,2.23,.44,brass,{at:[x,-7.54,5.13],r:0});
  k.tube(2.2,2.14,2,brass,{at:[0,0,6.25],rot:front,n:12});
  k.tube(1.39,1.26,1.3,red,{at:[0,0,7],rot:front,n:6});
}

function wheel(k:Kit) {
  k.torus(radius,2.4,red,{n:64});
  k.torus(radius,.66,gold,{at:[0,0,1.98],n:64});
  k.torus(radius-1.92,.46,brass,{at:[0,0,-1.05],n:56});
  k.tube(6.3,4.5,9.7,brass,{at:[0,0,-.62],rot:front,n:12});
  k.tube(3.66,3.5,3.54,ink,{at:[0,0,3.69],rot:front,n:6});
  k.box(3.47,3.47,1.3,gold,{at:[0,0,5.31],rot:[0,0,.785],glow:.94});
  for(let i=0;i<4;i++){
    const a=i*PI/2+PI/4;
    k.limb([2*cos(a),2*sin(a),.34],[20*cos(a),20*sin(a),0],2.81,1.73,brass,{n:6});
    k.limb([5*cos(a),5*sin(a),2.4],[20*cos(a),20*sin(a),1.23],.57,.41,gold,{n:7});
  }
  for(let i=0;i<30;i++){
    const a=i*PI/15;
    k.box(2.09,2.81,3.42,brass,{at:[19.52*cos(a),19.52*sin(a),-2.73],rot:[0,0,a],r:.14});
  }
}

function handles(k:Kit) {
  // Both handles are parallel to the bearing. The long extension clears
  // the seal and leaves the near hand visible from the public gallery.
  for(const [x,y,length] of [[-radius,0,20],[0,radius,48]] as const){
    k.tube(3.05,3.48,6.56,brass,{at:[x,y,1],rot:front,n:12});
    k.tube(2.04,2.05,length,iron,{at:[x,y,length/2+1],rot:front,n:16});
    if(length===48)k.tube(2.41,2.33,23,brass,{at:[x,y,16],rot:front,n:12});
    for(const d of [length-14,length-12.76,length-.8,length+1])
      k.tube(2.54,2.55,.85,gold,{at:[x,y,d],rot:front,n:14});
    k.tube(2.92,2.75,1.91,brass,{at:[x,y,length+1.66],rot:front,n:16});
    k.tube(2.31,1.88,.77,red,{at:[x,y,length+2.71],rot:front,n:9});
    k.tube(1.39,1.15,.49,lamp,{at:[x,y,length+3.23],rot:front,n:7,glow:1.18});
  }
}

export function sluice(s:FilmSet) {
  const column=s.make('Mains valve',pedestal);
  const gauge=s.make('Pressure dial',pressure,0,103,-48);
  const needle=s.make('Mains needle',k=>{
    k.limb([0,-3.16,0],[0,10.6,0],1.14,.19,'#ff512b',{n:6,glow:1.49});
    k.limb([.17,.31,.62],[.17,10.21,.19],.34,.06,'#ffffd9',{n:5,glow:2.06});
  },0,103,-41.96);
  const crank=s.make('Regulator',wheel,0,height,back);
  const pins=s.make('Crank handles',handles,0,height,back);
  const latch=s.make('Catch',k=>{
    k.box(5.01,13.3,4.9,red,{at:[0,5,-1.88],r:.76});
    k.tube(2.73,2.42,6.83,brass,{at:[0,10,0],rot:front,n:8});
    k.box(2.15,2.15,1.46,gold,{at:[0,10,3.31],rot:[0,0,.785]});
    k.limb([0,10,-2],[-6,6,-2],2.68,1.82,brass,{n:5});
  },26,64,-27.63);
  const tooth=s.make('Sheared tooth',k=>k.limb([0,0,0],[-3,-2,-1],1.98,.5,brass,{n:5}));
  const light=s.glow(blue,34,0,3,113,-41);
  const jaw=s.glow('#ff8137',34,0,20,70,-27);
  const gleam=s.add(new Group(),0,0,0);
  for(const sign of [-1,1]){
    const glow=s.glow('#ff963b',69,1,sign*16,26,-50);
    gleam.add(glow);
  }
  const carriage=[column,gauge,needle,crank,latch,pins].map(part=>({part,y:part.position.y}));
  return {
    pins, props:[column,gauge,needle,crank,latch,tooth,light,jaw,gleam,pins],
    pose(t:number) {
      // The lock stays below deck during the duel and the confession.
      // Travel is absolute so scrubbing never leaves a floating dial.
      const rise=ease(t,PIER.hoist,PIER.raised-.075);
      const travel=(rise-1)*123-.72*pulse(t,PIER.raised+.016,.063);
      for(const {part,y} of carriage){
        part.visible=rise>0;
        part.position.y=y+travel;
      }
      // Retracted pins clear the sill. Extend them once the hub is above it.
      pins.scale.z=.16+.84*ease(t,PIER.hoist+.91,PIER.raised+.085);
      const effort=ease(t,128.48,131.44),strain=ease(t,129,131.27);
      const snap=pulse(t,PIER.break+.14,.121),fail=pulse(t,135.76,.36);
      const slip=.137*fail+.269*snap+.059*pulse(t,141.39,.356);
      const tremble=(.007+.021*fail+.029*snap+.023*ease(t,PIER.fire,PIER.core))*sin(35.4*t);
      crank.rotation.z=-1.046+1.217*effort-slip+strain*(tremble+.0053*sin(13*t));
      pins.rotation.z=crank.rotation.z;
      needle.rotation.z=1.94-2.201*ease(t,129.3,131.8)+slip*1.85+.94*tremble*strain
        +.032*sin(t*11.3)*strain-.146*ease(t,221.77,227)+2.11*ease(t,236.01,PIER.flash);
      const lift=ease(t,135.17,135.59),shear=ease(t,135.57,136.19);
      latch.rotation.z=-.96+.83*lift-1.89*shear+.37*pulse(t,135.64,.05)+.053*sin(28*t)*pulse(t,136.19,.46);
      const u=Math.max(0,t-135.61);
      tooth.visible=u<.534 && lift>0;
      tooth.position.set(19+32*u,70+43*u-401*u*u,-30+111*u);
      tooth.rotation.set(14*u,0,21*u);
      jaw.material.opacity=.79*fail+.53*pulse(t,PIER.pawl,.08)+1.27*snap;
      light.material.opacity=ease(t,130.9,131.64)*(.23+.11*sin(6.14*t))*(1-.87*fail-.85*snap);
      gleam.visible=t>=131.16;
      gleam.scale.setScalar(.04+.96*ease(t,131.12,132.51));
      return {left:at(crank,-radius,0,13.12),right:at(crank,0,radius,41.16)};
    },
  };
}
