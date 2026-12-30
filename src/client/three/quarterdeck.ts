/** Upper deck of the Orihime. The captain, the comms panel, both arms
 * of the chair and the camera travel together as the pedestal swivels. */
import { ORDERS, WATCH } from '../../story/reef.ts';
import { BRIDGE } from '../../sim/bridge.ts';
import { commandChair } from './commandChair.ts';
import { relayPost } from './relay.ts';
import { wardroomLeaf } from './wardroom.ts';
import { bridgeShell } from './decks.ts';
import { at, brass, ease, ink, interior, lamp, navy, pulse } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import type { Kit, V3 } from './toon.ts';

const {PI,sin}=Math;
const enamel='#23405d',wood='#76392f';
const gold='#dfa350',ivory='#ffe8b4';
const side:V3=[0,PI/2,0];

/** The aft wall really is open to the passage. Both leaves withdraw into
 * its thickness before sliding behind the jambs. Z=150 is the centre line. */
function threshold(k:Kit){
  k.box(15,74,97,navy,{at:[-5,189,0],r:1});
  k.box(194,9,134,navy,{at:[-97,-4.5,0],r:.3});
  k.box(194,6,134,enamel,{at:[-97,165,0]});
  k.box(7,170,136,ink,{at:[-194,80,0]});
  k.torus(42,5,brass,{at:[-190,85,0],rot:side,n:40});
  k.torus(33,2,ivory,{at:[-189,85,0],rot:side,n:40,glow:1.32});
  k.box(1,104,4,brass,{at:[-191,84,0]});
  for(const x of [-171,-116,-61,-14]){
    k.box(30,3,53,ivory,{at:[x,155,0],r:1.4,glow:1.04});
    k.box(5,4,116,'#733e33',{at:[x+16,158,0]});
    k.box(1,.16,112,'#657599',{at:[x,.08,0],bare:true});
  }
  for(const d of [-1,1]){
    k.box(195,170,6,'#30315b',{at:[-98,82,61*d]});
    k.box(192,.33,2.1,lamp,{at:[-96,.13,37*d],glow:1});
    k.box(189,5,4,'#f28d51',{at:[-96,34,57*d],glow:1.07});
    k.box(189,4,5,brass,{at:[-96,86,56*d]});
    for(const x of [-169,-114,-59,-12]){
      k.box(7,160,8,enamel,{at:[x,79,51*d],r:1});
      k.limb([x,119,d*52],[x,156,d*24],4.1,4.1,gold);
      k.box(1.6,52,2,ivory,{at:[x+4,91,49*d],glow:1.26});
    }
    k.box(9,155,15,ink,{at:[3,76,48*d],r:3});
    k.box(4,149,7,wood,{at:[8,76,49*d],r:1.3});
    k.lathe([[8,0],[8,7],[4,13],[4,135],[7,140],[7,151],[0,151]],brass,
      {at:[10,0,49*d],n:18,gloss:.72});
    k.box(1.7,119,.9,gold,{at:[14,75,48*d],r:.25});
    k.box(6,151,2,brass,{at:[2,75,40*d],r:.68});
    k.box(2,142,1,ivory,{at:[6,75,39*d],glow:1.24,bare:true});
    for(const y of [14,32,69,114,136])k.box(4,3,11,gold,{at:[8,y,48*d],r:.67});
    k.limb([3,136,39*d],[3,150,28*d],4,4,brass);
  }
  k.box(24,1,79,'#596685',{at:[5,.16,0],r:.3});
  for(const x of [0,3,6])k.box(.9,.34,79,ink,{at:[x,.62,0],bare:true});
  k.box(13,13,112,navy,{at:[6,154,0],r:3});
  k.box(14,3,105,brass,{at:[7,150,0],r:1});
  k.box(2,2,62,lamp,{at:[13.5,155,0],glow:1.7,r:.33});
  for(let i=-1;i<=1;i++) k.box(6,5,5,brass,{at:[14,155,9*i],rot:[PI/4,0,0],r:.5});
}

function wardroom(s:FilmSet){
  const frame=s.make('Wardroom passage',threshold,BRIDGE.hatch.x,BRIDGE.upper,BRIDGE.hatch.z);
  const leaves=[-1,1].map(d=>{
    const panel=s.make('Wardroom door '+d,k=>wardroomLeaf(k,d));
    frame.add(panel);
    return {d,panel};
  });
  const light=s.glow('#ffb561',109,.6,-366,117,150);
  const apron=s.glow('#fff09f',61,.51,-318,178,150);
  return {frame,light,apron,open:(t:number)=>{
    const unbolt=ease(t,ORDERS.unlock,ORDERS.unlock+.31)-ease(t,ORDERS.shut-.22,ORDERS.shut);
    const travel=ease(t,ORDERS.unlock+.17,ORDERS.open)-ease(t,ORDERS.close,ORDERS.shut-.15);
    for(const {d,panel} of leaves)panel.position.set(-6.6*unbolt,0,d*42*travel);
    light.material.opacity=.21*travel;
    apron.material.opacity=.09+.14*unbolt;
  }};
}

export function helm(s:FilmSet){
  bridgeShell(s);
  const door=wardroom(s);
  s.make('Quarterdeck side windows',k=>{
    k.box(233,76,14,enamel,{at:[-220,37,235],r:2});
    k.box(233,3,16,brass,{at:[-220,74,235],r:1});
    k.box(233,1.35,4,lamp,{at:[-220,75,228],glow:1.24});
    for(const x of [-328,-242,-151,-112]){
      k.limb([x,74,235],[x-9,237,202],6,4,navy,{n:7});
      k.limb([x,74,229],[x-9,237,198],1.14,.87,gold,{n:7});
      k.limb([x,74,235],[x,27,235],7,7,ink,{n:7});
    }
    k.box(235,19,15,enamel,{at:[-220,216,203],r:3});
    k.box(234,3,6,lamp,{at:[-220,207,198],glow:1.21});
  });
  interior(s,1);
  const {x,z,yaw:base}=BRIDGE.chair;
  const m=s.actor('maro',x,z,base,'sit',{},BRIDGE.upper);
  const {chair,arm,pose,transmit}=commandChair(m);
  s.command=s.add(chair,x,BRIDGE.upper,z,base);
  const subjects=[m.root,chair,door.frame,door.light,door.apron];
  for(const feel of ['calm','sad','stern','shout','shock'] as const)s.reactions.push([m,feel]);
  const local=(p:V3)=>at(arm,...p).toArray() as V3;
  const shot=(eye:V3,aim:V3,fov=26)=>{
    const pos=local(eye);
    s.cam(pos,pos,local(aim),undefined,fov);
  };
  function swivel(yaw:number=base) {
    m.root.rotation.y=chair.rotation.y=yaw;
  }
  function comms(t:number,channel?:'engineering'|'mirage',voice=0,shaking=0){
    const call=channel==='mirage';
    const contact=call?ORDERS.touch:WATCH.intercom-.105;
    const on=call?ORDERS.live:WATCH.intercom;
    const off=call?ORDERS.off:WATCH.desk-.76;
    const approach=call?ORDERS.reach:WATCH.recover+.04;
    const fingerDown=channel?ease(t,approach,contact)-ease(t,off,off+.28):0;
    const press=channel?ease(t,contact,on)-ease(t,off-.08,off):0;
    const live=!!channel && t>=on && t<off;
    const cue=call?pulse(t,ORDERS.patch+.16,.37):0;
    pose(t,fingerDown,press,live,voice,shaking,cue);
  }
  return {m,chair,arm,swivel,shot,comms,transmit,door,subjects};
}

/** Regular watch. The close-ups, exterior voice cutaways and playable
 * jump all take their marks from this arrangement. */
export function bridgeWatch(s:FilmSet) {
  const station=helm(s);
  const {pilot,engineer,upper}=BRIDGE;
  const scout=s.actor('kaito',pilot.x,pilot.z,pilot.yaw,'work');
  const mira=s.actor('mira',engineer.x,engineer.z,engineer.yaw,'work',{scarf:'#ffb02e'});
  const {j:juno,light,patch}=relayPost(s);
  s.actor('reyes',-196,-56,-.45,'idle',{},upper);
  s.actor('pip',-158,2,-.6,'idle',{},upper);
  s.cam([138,132,373],[116,122,346],[-66,87,27],[-62,90,31],31);
  const {m}=station;
  s.tick(({t,speaker,channel,mouth})=>{
    const responding=speaker==='mira'||speaker==='kaito'||speaker==='juno';
    const rhythm=.016*sin(1.92*t);
    const turn=speaker==='mira'?.41:speaker==='juno'?-.34:.065;
    m.holdDirection(turn+rhythm,-.058+rhythm,.026*sin(t*.54));
    m.glance(responding?turn*.46:0,-.1);
    juno.holdDirection(.07,.02+rhythm,0);
    light.material.opacity=channel?.64:.16;
    patch(channel ? ease(channel.t,-.56,-.26)-ease(channel.t,channel.len,channel.len+.35) : 0);
    if(speaker==='maro'){
      mira.holdDirection(.51,.071+rhythm,-.022);
      scout.holdDirection(.49,.035+rhythm,.018);
    }
    station.transmit(t,channel,speaker==='maro'?mouth:0);
  });
  return station;
}
