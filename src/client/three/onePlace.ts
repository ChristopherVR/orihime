/** She always won. The camera stays on the knot long enough to see
 * him undo it and start again as she goes past. */
import * as THREE from 'three';
import { NIGHT, PIER } from '../../story/nightforge.ts';
import { familyGloves } from './grips.ts';
import { glove } from './keptPlace.ts';
import { at, brass, contact, ease, flex, ink, lamp, pulse } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

const {PI,sin,cos}=Math;
const grain='#ffdf9e',sea='#144765',knit=familyGloves.daughter;
const race=NIGHT.race-PIER.memoryIn, shoes=NIGHT.lace-PIER.memoryIn, win=NIGHT.win-PIER.memoryIn;

function footfalls(s:FilmSet,actor:Figure3,ground:THREE.Group){
  const dots=(['L','R'] as const).map(side=>{
    const ankle=actor.root.getObjectByName('Ankle.'+side)!;
    const shade=s.add(new THREE.Group());
    ground.add(shade);
    contact(s,shade,0,0,9.47,5.22,.239);
    return {ankle,shade};
  });
  return ()=>{
    for(const {ankle,shade} of dots){
      const foot=at(ankle,3.19,-5.47,0);
      shade.position.copy(foot).setY(0);
      shade.rotation.y=actor.root.rotation.y;
      shade.scale.setScalar(Math.max(.13,1-foot.y/17));
      shade.visible=actor.root.visible;
    }
  };
}

function laces(s:FilmSet,boy:Figure3){
  const boot=boy.root.getObjectByName('Ankle.L')!;
  const holes=s.make('Boot with copper eyes',k=>{
    const hide='#3a2c38',leather='#67453d',edge='#8d6250';
    k.loft([[3.7,2.8,-.81,.083],[5.29,3.32,-2.18,.593,2.53],[8.5,3.76,-4.47,-.814,2.51],
      [11.17,2.987,-4.47,-1.91,2.72],[12.86,1.16,-4.68,-3.41]],hide,{n:24});
    k.loft([[-4.9,3.02,-3.87,-1.72],[-4.32,3.31,-4.29,.31,2.6],[.01,3.87,-4.74,.71],
      [1.78,3.91,-4.76,-.881]],leather,{n:18});
    k.lock([[7.64,-3.79,3.83],[7.6,-1.51,3.62],[7.27,-.13,2.55],[7.42,-.064,.15],
      [7.68,-.39,-2.74],[7.89,-1.67,-3.68],[7.89,-3.89,-3.92]],.218,edge,{n:17});
    for(const d of [-1,1]){
      const at=(x:number,y:number,z:number):V3=>[x,y,z*d];
      k.lock([at(-4.91,-3.82,2.62),at(-3.68,-2.87,3.46),at(-2.36,-1.32,3.77),at(.54,.27,3.87)],
        .24,edge,{n:12});
      k.lock([at(-4.55,-4.61,3.12),at(2.48,-4.61,4.21),at(8.07,-4.61,4.03),at(11.21,-4.61,3.26),
        at(12.84,-4.41,1.22)],.245,'#865746',{n:15});
      k.lock([at(4.91,-1.43,2.7),at(3.92,1.31,2.47),at(3.97,5.22,2.67),at(3.76,8.82,2.5)],.783,
        leather,{n:14});
      for(let j=0;j<8;j++)k.limb(at(.21+j*1.21,-4.61,4.17),at(.68+j*1.21,-4.58,4.22),.093,.086,grain,{n:6,bare:true});
    }
    for(let i=0;i<4;i++)for(const d of [-1,1]){
      const a=2.2*d;
      k.torus(.61,.18,brass,{at:[4.63,1.38+i*2.31,a],rot:[0,PI/2,0],n:9});
      if(i<3)k.limb([4.64+.236*d,1.38+i*2.31,a],[4.83+.239*d,3.69+i*2.31,-a],.29,.28,grain,{n:6});
    }
  });
  boot.add(holes);
  const hands=(['R','L'] as const).map(side=>{
    const d=side==='R'?1:-1;
    const grip=glove(s,boy,side,knit);
    // Pinch the lace between the distal pads. The rest of the fingers
    // follow with progressively greater curl towards the little finger.
    grip.flex(0,-.149,.409,1.153,.42,-.103);
    grip.oppose(.834,-.12,-.032,.377);
    const tip=s.make('Lace ferrule',k=>{
      k.tube(.26,.269,1.08,brass,{at:[0,-.47,0],n:9});
      k.tube(.286,.286,.25,ink,{at:[0,-1.04,0],n:9});
    });
    return {d,grip,lace:flex(s,.22,grain),endLoop:flex(s,.21,grain),tip};
  });
  const pose=(t:number)=>{
    const tie=t>=shoes-.22&&t<win+.12;
    const tighten=pulse(t,shoes+1.19,.54)+pulse(t,shoes+3.45,.51);
    for(const {d,grip,lace,endLoop,tip} of hands){
      grip.hand.visible=lace.line.visible=endLoop.line.visible=tip.visible=tie;
      if(!tie)continue;
      const cross=sin(3.04*t+d*.24);
      const turn=.263+.104*cross-.211*tighten;
      const point=at(boot,.17+1.47*cross,17.31+3.27*tighten+.77*sin(6*t),d*(9.82+4.74*tighten+.71*cross));
      grip.wrist(point,boy.root.rotation.y+.14+turn*d,-.231+.15*tighten,
        d*(.101+.26*tighten-.17*cross),[11,39,d*27]);
      grip.flex(1,-.014,.31+.29*tighten,.997+.119*tighten,.58,.025);
      grip.flex(2,.029,.417+.227*tighten,1.19,.76,.064);
      grip.flex(3,.081,.52+.22*tighten,1.22,.784,.155);
      const end=at(grip.hand,7.61,-3.68,3.29);
      const start=at(boot,4.84,8.31,d*2.24);
      const long=start.distanceTo(end)+.92*(1-tighten);
      lace.pose(start,end,long,.28*cross);
      // He feeds the same piece of cord between his fingers twice.
      // The free ends shorten as he draws the eyelets taut.
      const rest=13.81-long;
      const drop=at(boot,2.11+.36*cross,-4.23,d*(1.67+1.35*tighten)).sub(at(boot,0,0,0)).setLength(.936*rest);
      tip.position.copy(end).add(drop);
      endLoop.pose(end,tip.position,rest,.26*cross);
      tip.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),drop.normalize());
    }
  };
  return {boot,pose,props:hands.flatMap(({grip,lace,endLoop,tip})=>[grip.hand,lace.line,endLoop.line,tip])};
}

/** Integral of a constant pace into a linear stop. */
function distance(t:number,speed:number,stop:number,duration:number){
  const slow=Math.max(0,Math.min(duration,t-stop));
  return speed*(Math.min(t,stop)-race+slow-.5*slow*slow/duration);
}

export function onePlace(s:FilmSet,girl:Figure3,boy:Figure3){
  const kit=laces(s,boy);
  const ground=s.add(new THREE.Group());
  const shadow=[footfalls(s,boy,ground),footfalls(s,girl,ground)];
  s.make('The fishing village',k=>{
    k.box(3820,158,841,'#542843',{at:[0,-73,2202]});
    k.box(3940,29,54,'#372137',{at:[0,-6,1799]});
    for(let j=-10;j<=10;j++){
      const x=j*182+36*sin(4*j),h=95+43*cos(4*j),z=2027+87*sin(9*j);
      const width=136+32*sin(3*j);
      k.box(width,h,162,j%2?'#634154':'#874041',{at:[x,h/2,z]});
      k.tube(width*.835,36,71,ink,{at:[x,h+35,z],n:4,rot:[0,PI/4,0]});
      k.box(width+12,6,186,'#cf7850',{at:[x,h-5,z]});
      k.box(43,51,3,ink,{at:[x-20,25,z-81]});
      if(j%3===0)k.box(31,139,29,'#553447',{at:[x+19,h+26,z-57]});
      for(let i=0;i<5;i++)k.box(9,19,2,lamp,{at:[x+24*(i-2),h-26,z-81],glow:1.32,r:0});
      k.limb([x+37,10,z],[x+37,h+148,z],8,5,ink);
      const u=x+79;
      if(j%2===0){
        k.limb([u,0,z],[u,h+138,z],6,5,ink);
        k.limb([u-42,h+108,z],[u+42,h+108,z],3,3,ink);
        k.limb([u,h+108,z],[u-330,h+67,z+52],1.2,1.1,ink);
      }
      k.tube(84,41,h+194,'#402644',{at:[x-77,(h+194)/2,2600+184*sin(j)],n:7});
    }
  });
  const ship=s.make('First speck on the horizon',k=>{
    k.loft([[-156,31,-1,17],[-97,45,-17,30],[92,41,-12,32],[161,13,11,36]],ink);
    k.box(138,49,51,sea,{at:[-3,36,0]});
    k.box(163,6,58,ink,{at:[-3,65,0]});
    k.box(74,39,41,sea,{at:[-14,77,0]});
    k.box(87,6,46,ink,{at:[-14,97,0]});
    k.limb([-49,39,0],[-49,147,0],6.1,3.2,ink);
    k.limb([-126,18,0],[-49,139,0],1,.8,ink);
    k.limb([101,22,0],[-49,139,0],1,.8,ink);
    for(let i=0;i<8;i++)k.box(12.1,14,53,lamp,{at:[-59+16.41*i,46,0],glow:2.1});
    k.box(66,9,43,lamp,{at:[-14,83,0],glow:1.2});
  });
  const beam=s.glow('#ffefbc',117,1,0,0,0);
  const pose=(t:number)=>{
    const age=Math.max(t,race);
    ship.position.set(-986+48*t,-60+2.31*sin(t),-1417+5*t);
    ship.rotation.set(.019*sin(t),.21,.016*sin(t+1.5));
    beam.position.copy(at(ship,-49,147,2));
    beam.material.opacity=.38+1.7*pulse(t,3.67,.48)+.93*pulse(t,17.79,.75);

    const dz=distance(age,112,16.51,1.42);
    const lead=distance(age,137,10.51,1.11);
    const az=1459-dz,bz=1399-lead;
    const look=ease(t,7.07,8.79)-ease(t,9.62,10.32);
    const kneel=ease(t,shoes-.89,shoes+.26);
    const pride=ease(t,win+.08,win+1.78);
    const stop=ease(t,16.51,17.94);
    const see=ease(t,win+.26,win+1.82);
    const tired=.12*sin(5.2*t)*stop;
    girl.wind=.65+.19*cos(t*2.4)-.27*stop;
    boy.wind=.57+.22*sin(t*1.6)-.29*kneel;
    girl.root.position.set(-25+14*stop,0,az);
    boy.root.position.set(21,0,bz);
    girl.root.rotation.y=PI/2+.062*sin(t*.73)-.49*see;
    boy.root.rotation.y=PI/2+.38*look+.036*sin(t*.77);
    s.lights.aim(0,t<win-2.21?bz:az);
    if(t<17.96)girl.sprint(dz/(89*girl.root.scale.x)+.22,89,.281-.2*stop);
    else girl.bendKnees(3.4-1.5*see,.185-.13*see+.023*sin(t*4),-.41*see);
    const smile=pulse(t,6.24,.73);
    girl.holdDirection(-.55*smile-.5*see,.021+.146*stop+tired-.16*see,-.09*smile);
    girl.glance(-.29*smile-.31*see,.08*stop);
    girl.speak('warm',0,pulse(t,6.84,.116)>.52||pulse(t,18.82,.17)>.44);

    if(t<shoes-.84)boy.sprint(lead/(98*boy.root.scale.x)+.31,98,.23+.15*look);
    else boy.kneel(.31+1.157*kneel-.982*pride+.03*sin(t*5),.1+.19*pride,0,kneel);
    boy.leanTowards(.26*look,0);
    boy.holdDirection(1.017*look+.103*pride,-.05-.82*kneel+.974*pride,.052*pride);
    boy.speak(t>win+2.01?'warm':'calm',0,pulse(t,10.37,.12)>.49||pulse(t,21.73,.14)>.53);
    kit.pose(t);
    for(const cast of shadow)cast();

    let eye:V3,aim:V3,lens:number;
    if(t<race){
      const x=ease(t,-.86,race+.73);
      eye=[-382+228*x,55+33*x,22+141*x];
      aim=[-1053,1023-750*x,-7530];
      lens=17.31+12.31*x;
    }else if(t<7.89){
      const x=ease(t,race-.42,8.31);
      eye=[-246+13*x,48+9*x,bz-62+125*x];aim=[-1,52+2*x,bz+24+48*x];lens=34.31+2.13*x;
    }else if(t<shoes){
      const x=ease(t,7.68,12.34);
      eye=[-52+7*x,92-21*x,bz-197+10*x];aim=[-6,69-15*ease(t,10.83,11.99),bz+12];lens=32+5.15*x;
    }else if(t<16.33){
      const a=ease(t,shoes-.64,16.93);
      const ankle=at(kit.boot,0,0,0);
      eye=[ankle.x+59-13*a,15.61+6.65*a,ankle.z-47+19*a];
      aim=[ankle.x-2.61,10.21+.48*a,ankle.z+1.41];lens=28.76+3.14*a;
    }else if(t<win+1.1){
      const a=ease(t,15.89,19.91);
      eye=[-51+34*a,47+19*a,az+247-55*a];aim=[-6,72-5*a,-68];lens=38.21;
    }else{
      const a=ease(t,19.19,24.01);
      const head=boy.eyes(new THREE.Vector3());
      eye=[head.x+44-13*a,head.y+.48-3*a,head.z-74+9*a];
      aim=[head.x-3,head.y-1.38,head.z-1.01];lens=29.91;
    }
    s.cam(eye,eye,aim,aim,lens);
  };
  return {pose,props:[ground,...kit.props]};
}
