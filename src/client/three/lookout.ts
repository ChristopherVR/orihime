/** On the far side of the gate. Five rigged actors share a rail.
 * Hands stay in contact through each turn of the shoulders. */
import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import { milkyWay } from './universe.ts';
import { cosmos } from './orbit.ts';
import type { HeroId } from '../../sim/types.ts';
import { type Kit, type V3 } from './toon.ts';
import { brass, bronze, ease, ink, lamp, navy, pulse } from './lastWatch.ts';

const {sin,PI}=Math;
const steel='#4c556c',trim='#d9a159',y=72.84,z=-26.7;

function canopy(k:Kit) {
  // Keep the great pane free of mullions across the actors' eyelines.
  k.box(452,52,22,navy,{at:[0,9,-88]});
  k.box(452,3.51,24,brass,{at:[0,34,-88]});
  for(const side of [-1,1]){
    const x=side*174;
    const arch=(w:number,depth:number,r:number,c:string)=>{
      const points:V3[]=[[189,16],[184,88],[165,154],[104,201],[0,205]]
        .map(([a,b]):V3=>[side*(a!-w),b!,depth]);
      k.lock(points,r,c,{n:31});
    };
    arch(0,-85,14,navy); arch(7,-77,2.1,bronze); arch(11,-78,.71,trim);
    arch(-8,-68,5,steel); arch(-8,-59,.86,navy);
    k.box(79,216,62,ink,{at:[side*218,113,-93]});
    for(let j=0;j<4;j++) k.box(3.83,8,2.61,j===3?'#67d9e6':lamp,{at:[x,129-9.1*j,-70],rot:[0,0,.18*side],r:.153,glow:1.16});
    k.box(64,59,47,navy,{at:[side*161,38,-40],rot:[0,-.32*side,0],r:5.47});
    k.box(62,.97,40,brass,{at:[side*161,66.94,-40],rot:[0,-.32*side,0]});
    k.box(56,22,8,steel,{at:[side*162,75,-41],rot:[-.38,-.32*side,0],r:2.13});
    k.box(53,18,5,ink,{at:[side*161,75,-38],rot:[-.38,-.32*side,0],r:1.15});
    for(let row=0;row<4;row++)for(let i=0;i<11;i++){
      const w=i-5, d=22.4+w*1.33+row*1.36;
      const x=side*(157+4*w);
      k.box(3.27,1.14,1.5,(i+row)%3?'#cf894f':'#5fc8dc',
        {at:[x,74.1+(row-1.68)*2.55,-d-6.7],rot:[-.38,-.32*side,0],glow:row%2===0?.95:1.37});
    }
    for(const y of [26,35,59]){
      k.box(56.4,.49,4.6,y===35?lamp:brass,{at:[side*153,y,-16],rot:[0,-.32*side,0],glow:y===35?.95:0});
    }
  }
}

function barrier(k:Kit) {
  k.limb([-156,y,z],[156,y,z],2.39,2.39,brass,{n:26,gloss:.68});
  k.limb([-155,y+1.71,z+1.57],[155,y+1.71,z+1.57],.19,.19,'#fff1b4',{n:9,glow:.89});
  for(const q of [37.54,40.77,56.21]) k.limb([-153,q,z],[153,q,z],.73,.73,brass,{n:12});
  for(const side of [-1,1]) for(let i=0;i<3;i++){
    const x=side*(24+i*46);
    k.tube(2.31,1.48,y,brass,{at:[x,y/2,z],n:14});
    for(const h of [40.7,56.2,73.71]){
      k.tube(2.07,2.19,1.83,bronze,{at:[x,h,z],n:15});
      k.tube(2.17,2.26,.46,trim,{at:[x,h+.97,z],n:15});
    }
    k.limb([x-3,y,z],[x+3,y,z],2.73,2.73,trim,{gloss:.58});
  }
}

function pair(s:FilmSet,who:HeroId,x:number,turn:number,when:number){
  const officer=s.actor(who,x,who==='kaito'||who==='reyes'?-1.46:0,PI/2,'brace');
  officer.restMood='warm';
  const grip=s.add(new THREE.Group(),x,y,z,PI/2);
  grip.name=who+' / rail';
  const conversation=who==='mira'||who==='juno';
  s.tick(({t})=>{
    const beat=t-when;
    const shift=ease(beat,.72,2.22)-ease(beat,4.62,6.41);
    const glance=ease(beat,.49,.68)-ease(beat,4.42,4.62);
    const tilt=sin(t*1.43+when)*.021;
    const laugh=pulse(beat,3.03,.326);
    const yaw=turn*(.064+.097*sin(.72*t+when)+shift*(conversation?1.788:.62));
    const blink=(beat>.89&&beat<1.01)||(beat>5.12&&beat<5.26);
    officer.leanTowards(turn*(.037+(conversation?.474:.2)*shift),-.089-.072*shift-.046*laugh,-turn*.045*shift);
    officer.holdDirection(yaw,.204-.237*shift-.107*laugh+tilt,turn*(.048+.124*shift)+tilt);
    officer.glance(turn*(.13+.45*glance),.129-.21*glance);
    officer.speak('warm',.31*laugh,blink,conversation && laugh>.41?1:0);
    officer.braceAt(grip);
  });
}

export function lookout(s:FilmSet){
  s.gate=16/9;
  s.light('#ffdcb7',2.08,'#8ca4ef','#654766',1.44,[-.62,.48,.246],
    {shade:'#22144f',rim:'#ffd68d',warm:'#ffc48e',reach:469});
  s.lights.sun.castShadow=false;
  s.para=.34;
  const cosmosView = cosmos(s, 'navy');
  milkyWay(cosmosView, .569, .262, .659, .298, .437, true);
  milkyWay(cosmosView, .227, .293, .047, -.24, .29);
  s.make('Atlas / upper canopy',canopy);
  s.make('Atlas / brass rail',barrier);
  s.floor('#232844',0,471);
  pair(s,'kaito',-101,-1,.67);
  pair(s,'mira',-50,-1,0);
  pair(s,'juno',50,1,.31);
  pair(s,'reyes',101,1,.84);
  const captain=s.actor('maro',0,7,PI/2,'atEase');
  s.tick(({t})=>{
    const turn=ease(t,3.83,5.58)-ease(t,5.98,7.43);
    captain.holdDirection(-.114-.211*turn,.221-.232*turn,.036*sin(.85*t));
  });
  s.glow('#ff9739',136,.19,21,151,-111,.13);
  s.glow('#6377eb',293,.28,-82,125,-96);
  s.drift(178,[321,167,201],.91,'#daa47c',[.73,3.28,0],120);
  s.cam([-11,92,260],[7,80,337],[1.3,103,0],[0,94,0],33.2);
}
