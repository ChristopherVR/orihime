/** The same moving chair in the film set, the portrait lens and aboard.
 * All controls and wrist targets live in chair space, even as it turns. */
import type { Transmission } from '../../story/edit.ts';
import { at, brass, digit, ease, front, ink, lamp, navy } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import { seat } from './scenery.ts';
import { glowSprite, part, type Kit, type V3 } from './toon.ts';

const { PI, sin } = Math;
/** The armrest, fingertip and the close-up cameras share this mark. */
export const KEY_DEPTH=30.96;
const leather='#423148',enamel='#23405d',wood='#76392f',claret='#722b3e';
const gold='#dfa350',ivory='#ffe8b4',teal='#54eedb';

function base(k:Kit) {
  seat(k,'#6a2c38','#d9a94e');
  for(const z of [-1,1]) {
    k.box(22,4,6,'#7a4430',{at:[2,46,z*15.4],r:1.6,gloss:.5});
    k.box(3,20,4,'#d9a94e',{at:[-6,35,z*15.4],r:.6});
  }
}

/** Coordinates in the seat: +z looks down the bridge, -x is Maro's right. */
function upholstery(k:Kit) {
  // The frame rakes away behind the bun when she looks up at the plot.
  k.box(47,74,7,claret,{at:[0,67,-22.83],r:3.3});
  k.box(40,69,5,'#8a3940',{at:[0,69,-21.09],r:2.4});
  k.box(35,26,5,leather,{at:[0,87,-20.29],r:2.36});
  k.box(41,4,8,brass,{at:[0,103,-21.59],r:1.73,gloss:.5});
  k.box(41,1,2,gold,{at:[0,102,-18.24],r:.42});
  for(const d of [-1,1]){
    k.box(6,70,11,brass,{at:[21*d,70,-14.67],r:2});
    k.box(5,67,7,wood,{at:[21*d,70,-11.84],r:1.63});
    k.box(1.14,62,1.6,gold,{at:[21*d,69,-7.92],r:.47});
    k.box(5,52,6,claret,{at:[17.81*d,65,-10.27],r:2.86});
    k.box(6.32,6.32,2,gold,{at:[21*d,88,-8.68],rot:[0,0,PI/4],r:.43});
    k.box(3,3,2,ink,{at:[21*d,88,-7.91],rot:[0,0,PI/4],r:.3});
    k.limb([d*17,101,-18.07],[d*5,107,-18.07],1.4,1.4,brass);
    for(const y of [43,47,51,58,64,70,76])
      k.tube(.77,.77,.94,gold,{at:[d*22.8,y,-8.2],rot:front,n:7,bare:true});
    // The bridge intercom is inset into the arm. Knee and elbow
    // clearance stays the same as the underlying deck chair.
    k.box(9,20,30,navy,{at:[d*17.2,37,6],r:1.9});
    k.box(9.8,4,47,brass,{at:[d*17.9,46,11],r:1.41});
    k.box(9.3,3.8,38,leather,{at:[d*17.9,47.19,6.5],r:1.47});
    k.box(9.2,6.3,11,enamel,{at:[d*17.9,48.1,KEY_DEPTH-.26],r:1});
    for(const q of [-1,0,1])k.box(1.45,1.12,.76,q?gold:teal,{at:[d*17.91+q*2.32,49,KEY_DEPTH+5.29],glow:1.19,r:.21});
  }
  for(let i=-1;i<=1;i++){
    k.box(6,6,3,gold,{at:[9*i,104-1.88*Math.abs(i),-18.03],rot:[0,0,PI/4],r:.5});
    k.box(3,3,2,ink,{at:[9*i,104-1.88*Math.abs(i),-16.72],rot:[0,0,PI/4],r:.25});
  }
  for(let i=0;i<2;i++)for(const z of [18,21,24]){
    k.box(3,1.39,2,i?brass:ink,{at:[16.1+i*3.57,51.24,z],r:.34});
  }
}

function transmitter(k:Kit) {
  k.box(11.86,4.7,14.67,brass,{at:[0,-2.75,0],r:1.92});
  k.box(11.54,3.1,14.32,ink,{at:[0,-1.41,0],r:1.46});
  k.tube(4.92,4.89,.49,'#52627e',{at:[0,.24,0],n:42});
  k.tube(4.34,4.64,.61,ink,{at:[0,.32,0],n:42});
  k.torus(4.54,.176,gold,{at:[0,.52,0],n:48,rot:[PI/2,0,0]});
  for(const d of [-1,1]){
    for(let n=-1;n<=1;n++)
      k.box(.46,.33,1.12,n===0?lamp:'#59799b',{at:[4.75*d,.19,n*1.77],r:.13});
    k.box(1.89,.46,1.42,'#294364',{at:[3.28*d,.14,5.49],r:.23});
  }
}

function channelKey(k:Kit){
  k.tube(3.82,4.08,1.46,'#145270',{at:[0,-.75,0],n:42,gloss:.76});
  k.torus(3.73,.188,teal,{at:[0,-.064,0],n:42,rot:[PI/2,0,0],glow:1.16});
  k.tube(.52,.51,.17,ivory,{at:[0,-.01,0],n:14,glow:1.38});
  // Radio waves, engraved on the key itself.
  for(const d of [-1,1])for(const r of [1.4,2.51]){
    for(let n=0;n<10;n++){
      const point=(a:number):V3=>[r*d*Math.cos(a),.017,r*sin(a)];
      k.limb(point((n-5)*.157),point((n-4)*.157),.18,.18,ivory,{n:7,bare:true,glow:1.28});
    }
  }
}

function pressHand(k:Kit){
  k.limb([0,0,0],[0,.28,4.41],2.55,2.64,leather,{n:12});
  k.limb([0,0,0],[0,.02,1.11],2.74,2.74,brass,{n:12});
  k.ball(3.41,1.82,3,leather,{at:[0,.42,4.71]});
  k.box(4.36,.61,3.61,navy,{at:[0,2.26,4.11],r:.27});
  k.box(1.62,.42,1.62,gold,{at:[0,2.54,4.17],rot:[0,.785,0],r:.21});
  for(let i=0;i<3;i++){
    const x=(i-1.5)*1.61,z=8.77+.61*i;
    digit(k,[[x,0,5.56],[x-.17,.58,7.23],[x-.14,-.45,z],[x-.01,-1.7,z-.37]],.88,leather);
    k.limb([x-.2,.44,7.29],[x-.2,.33,7.55],.89,.89,navy,{bare:true});
  }
  digit(k,[[2.19,-.07,3.86],[3.86,-.43,5.46],[4.04,-1.09,7.19]],1.17,leather);
}

function index(k:Kit){
  digit(k,[[0,0,0],[.21,.14,2.47],[.27,-.62,4.89],[.29,-1.43,6.52]],.94,leather);
  k.limb([.19,.03,2.74],[.19,-.043,3.11],.88,.88,navy,{bare:true});
  k.ball(.76,.38,.83,'#ba7543',{at:[.29,-1.85,6.43],n:12});
}

function restingHand(k:Kit){
  k.limb([0,0,0],[.19,.13,4.61],2.55,2.75,leather,{n:11});
  k.limb([0,0,0],[0,.02,.92],2.76,2.76,brass,{n:11});
  k.ball(3.51,1.91,3.03,leather,{at:[.1,.27,4.99]});
  k.box(3.6,.57,3.26,navy,{at:[.25,2.33,4.34],r:.26});
  k.box(1.22,.42,1.21,gold,{at:[.25,2.54,4.34],rot:[0,.64,0],r:.21});
  for(let i=0;i<4;i++){
    const x=(i-1.5)*1.63,z=10-.58*Math.abs(i-1);
    digit(k,[[x,0,5.59],[x+.18,.49,7.13],[x+.2,-.28,z],[x+.28,-1.08,z+.58]],.91,leather);
  }
  digit(k,[[-2.11,-.31,3.57],[-3.74,-.58,4.98],[-3.74,-1.84,6.91]],1.14,leather);
}

export function commandChair(m:Figure3) {
  const {skin}=m;
  const make=(name:string,draw:(k:Kit)=>void,x=0,y=0,z=0,yaw=0)=>{
    const mesh=part(skin,'set:'+name,draw);
    mesh.name=name;
    mesh.position.set(x,y,z);
    mesh.rotation.y=yaw;
    return mesh;
  };
  const glow=(color:string,width:number,k:number,x:number,y:number,z:number)=>{
    const sprite=glowSprite(color,width,k);
    sprite.position.set(x,y,z);
    return sprite;
  };
  const chair=make('command',base);
  const arm=make('Command chair arms',upholstery,0,0,0,PI/2);
  chair.add(arm);
  const panel=make('Chair comms',transmitter,-17.91,51.17,KEY_DEPTH);
  const key=make('Channel key',channelKey,0,1.49,0);
  const hand=make('Transmit glove',pressHand);
  const finger=make('Transmit index',index,2.29,.23,5.48);
  const left=make('Port armrest glove',restingHand,17.51,53.62,14.23);
  const signal=make('Channel live',k=>{
    k.torus(4.38,.23,teal,{at:[0,.65,0],n:48,rot:[PI/2,0,0],glow:1.63});
    for(const d of [-1,1])
      k.box(4.1,.54,1.03,teal,{at:[2.28*d,.15,5.76],glow:1.73,r:.23});
  });
  const status=make('Live circuit',k=>{
    for(const d of [-1,1]){
      k.box(1.87,15,.8,teal,{at:[21*d,77,-6.68],r:.38,glow:.87});
      k.box(2.9,2.9,1,teal,{at:[21*d,88,-7.31],rot:[0,0,PI/4],r:.31,glow:1.14});
      k.box(8.3,.99,.67,teal,{at:[d*17.91,47.38,KEY_DEPTH+5.31],r:.28,glow:1.52});
    }
  });
  const route=glow(teal,17,.06,0,1.49,0);
  const meters=[-1,1].map(d=>{
    const light=glow('#4ff7ec',16,.3,21*d,78,-5);
    const strips=make('Live level '+d,k=>{
      for(let n=0;n<8;n++)k.box(2.66,.84,.79,n===7?ivory:teal,
        {at:[0,n*1.57,0],r:.11,glow:1.36});
    },21*d,70,-6.06);
    status.add(light,strips);
    return {light,strips};
  });
  panel.add(key,signal,route);
  hand.add(finger);
  arm.add(panel,hand,left,status);
  function pose(t:number,fingerDown=0,press=0,live=false,voice=0,shaking=0,cue=0) {
    const lift=sin(PI*fingerDown);
    const tremor=shaking*(.58*sin(34*t)+.28*sin(47.21*t)+.24*sin(27.74*t));
    // Maro keeps the key down through the transmission. The pad travels
    // with it, including the last fraction of a millimetre of spring travel.
    key.position.y=1.49-.79*press;
    finger.rotation.x=.19*(1-fingerDown)-.33*lift+.084*tremor;
    hand.rotation.set(.047*tremor,-.076*tremor,.054*tremor);
    hand.position.set(-17.43-3.06*fingerDown-1.4*lift+.47*tremor,
      53.55+1.11*fingerDown+4.68*lift-.79*press+1.51*shaking+.48*tremor,
      KEY_DEPTH-17.41+5.41*fingerDown-1.63*shaking);
    m.reachFrom('R',at(hand,0,0,0),at(arm,-23.6-1.6*lift,55.05,-1.2));
    m.reachFrom('L',at(left,0,0,0),at(arm,23.6,55.05,-1.2));
    status.visible=live;
    signal.visible=live||cue>.28;
    route.material.opacity=.06+.35*cue+(live?.37+.14*voice:0);
    for(const {light,strips} of meters){
      light.material.opacity=.16+.17*voice;
      strips.scale.y=.11+.93*voice+.07*sin(9.61*t);
    }
  }
  function dispose() {
    route.material.dispose();
    for(const {light} of meters)light.material.dispose();
  }
  function transmit(t:number, call:Transmission|undefined, voice:number, lead=.45, tail=.36) {
    if(!call)return pose(t);
    const {t:time,len}=call;
    const touch=-Math.min(.105,lead/3);
    const reach=ease(time,-lead,touch)-ease(time,len+.08,len+tail);
    const press=ease(time,touch,0)-ease(time,len,len+.08);
    pose(t,reach,press,time>=0&&time<len,voice);
  }
  return {chair,arm,pose,transmit,dispose};
}
