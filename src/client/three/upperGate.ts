/** Watch the evacuation flee, follow Ferry 07 out through the chocks,
 * then send the pressure down into every district below the gate. */
import * as THREE from 'three';
import { wards } from '../../sim/relief.ts';
import { PIER } from '../../story/nightforge.ts';
import { suburbs, ferry } from './armistice.ts';
import { portcullis } from './counterweight.ts';
import { brass, ease, ink, lamp, navy, pulse } from './lastWatch.ts';
import { cosmos } from './orbit.ts';
import { world } from './planets.ts';
import { haze } from './scenery.ts';
import { VESSELS } from './ships.ts';
import type { FilmSet } from './stages.ts';
import { dice,type V3 } from './toon.ts';

const {cos,sin,PI}=Math;
const copper='#a44432',red='#ff6333',blue='#77f7fa';

function colony(s:FilmSet,high:boolean,power=false) {
  s.light('#ffdbad',1.84,'#b687eb','#633267',1.03,[-.54,.78,.51],{rim:'#fe9d5c',shade:'#202144',warm:'#ffb45d',reach:800});
  s.lights.sun.castShadow=false;
  world(cosmos(s,'violet'),'forge',high?{x:.382,y:1.23,r:.81,light:-1.33,full:.48}:
    {x:.31,y:1.67,r:1.19,light:-1.19,full:.3});
  s.scene.fog=new THREE.FogExp2('#6c3356',high?.00032:.00048);
  s.drift(462,[1796,923,1622],2.6,'#ffca8f',[19,25,6],153);
  if(power){
    s.lights.sun.color.set('#e1a8b8');
    s.lights.sun.intensity=1.07;
    s.lights.fill.intensity=.77;
    s.scene.fog=new THREE.FogExp2('#503062',.000354);
  }
  const d=dice(109);
  const glow=s.districts;
  const heat=(t:number)=>t-PIER.light;
  for(const [i,name] of wards.entries()){
    const x=(i-1.5)*516;
    const heated=i<glow;
    for(let j=0;j<5;j++){
      const z=74-j*229;
      const lights=s.make('Ward '+name+' '+j+' '+heated,k=>suburbs(k,13*i+j,heated),x+66*sin(j*42),-247-14*d(),z,0,.92);
      lights.userData.heated=heated;
      if(power && !heated){
        const glow=s.make('Windows '+name+' '+j,k=>suburbs(k,13*i+j,true,true),
          lights.position.x,lights.position.y,lights.position.z,0,.92);
        s.tick(({score=0})=>glow.visible=heat(score)>1.24+.42*i+.242*(4-j));
      }
    }
    const mast=s.make('Mains '+name+' '+heated,k=>{
      k.tube(67,28,358,ink,{at:[0,-126,0],n:8});
      for(let j=0;j<16;j++){
        const y=26-j*15;
        k.tube(44+1.38*j,46+1.31*j,6,brass,{at:[0,y,0],n:8});
        k.tube(43+1.28*j,43+1.29*j,5,heated?lamp:navy,{at:[0,y-6,0],n:8,glow:heated?1.8:0});
      }
      k.tube(26,12,118,navy,{at:[0,87,0],n:8});
      k.limb([0,121,0],[0,239,0],4,1.3,brass);
      k.ball(4,5,4,red,{at:[0,238,0],glow:2.41,n:7});
    },x,-36,-433);
    if(power) {
      // Cold header → sloping rail → riser → mains. Keep the bracing
      // rigid as the hot front passes each collar.
      const start=new THREE.Vector3(0,611,-490);
      const joint=new THREE.Vector3(x,424,-433);
      const branch=joint.clone().sub(start);
      const rail=s.make('Heater '+name,k=>{
        k.limb([0,0,0],[0,branch.length(),0],10.69,8.71,'#ffb055',{bare:true,n:9,glow:1.31});
        k.limb([0,0,9],[0,branch.length(),7],3.9,3.1,'#ffe38c',{bare:true,n:6,glow:1.81});
      },...start.toArray());
      rail.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),branch.normalize());
      const pipe=s.make('Drop to '+name,k=>{
        k.limb([0,0,0],[0,-379,0],12.1,12.1,lamp,{bare:true,n:12,glow:1.72});
      },x,424,-433);
      const trunk=s.make('Mains light '+name,k=>{
        for(let j=0;j<16;j++)k.tube(44.3+1.28*j,44.4+1.29*j,5.16,lamp,{at:[0,-16-15*j,0],n:8,glow:1.9});
      },x,0,-433);
      const front=s.glow('#ff983c',481,0,x,424,-397);
      const hearth=s.glow('#ff8827',1157,0,x,-198,-76);
      const current=s.flare('#ffd170',209,x,0,-377);
      s.tick(({score=0})=>{
        const dt=heat(score)-.42*i,flow=score-PIER.flow;
        const arrival=.12+.073*i;
        const hasCut=score>=PIER.light;
        const railAt=hasCut?ease(dt,-.36,.64):ease(flow,0,.59+arrival);
        rail.visible=railAt>.002;
        rail.scale.y=railAt+.0001;
        const top=hasCut?ease(dt,.58,1.11):.48*ease(flow,.53+arrival,1.56+.21*i);
        pipe.visible=top>.002;
        pipe.scale.y=.0001+top;
        const pressure=ease(dt,1.09,1.49);
        trunk.visible=heated||pressure>.31;
        front.position.lerpVectors(start,joint,railAt);
        front.position.y-=379*top+276*pressure;
        front.position.z+=93;
        front.material.opacity=(hasCut?.92:.39)*railAt*(1-.44*pressure);
        hearth.material.opacity=(heated?.43:.68*ease(dt,1.18,2.71))*(1+.06*sin(score*5.2+i));
        current((.31+.34*pulse(dt,1.42,.43))*(heated?1:pressure));
      });
    }
    if(heated){
      const hot=s.flare('#ff9648',242,0,21,0,mast);
      s.tick(({t})=>hot(.72+.09*sin(t*2.13+i)));
    }
  }
  s.make('Breakwater',k=>{
    for(let i=0;i<24;i++){
      const side=i%2?1:-1;
      const z=-603-1336*d(),x=side*(400+d()*1196),y=344*d();
      k.box(89,624,72,navy,{at:[x,y-281,z],r:0});
      for(const d of [-1,1]){
        k.box(21,493,81,ink,{at:[x+38*d,y-306,z],r:0,bare:true});
        k.box(2.6,351,82,copper,{at:[x+41*d,y-262,z],r:0,bare:true});
        for(let h=0;h<15;h++) if((i+h)%4)
          k.box(14,2.8,73.1,h%4?'#ba929e':lamp,{at:[x+14*d,y-68-h*23,z],r:0,glow:h%4?.47:1});
      }
      k.tube(34,31,81,ink,{at:[x,y+44,z],n:8});
      k.tube(14,5,38,brass,{at:[x,y+89,z],n:8});
      k.ball(3,3,3,red,{at:[x,y+148,z],n:5,glow:2});
      for(let j=0;j<3;j++){
        k.box(98,4,74,copper,{at:[x,y-j*12,z],r:0});
        k.box(81,2,84,lamp,{at:[x,y-j*12-4,z],glow:1.35,r:0});
      }
      k.limb([x,y,z],[x,y+149,z],4,1.5,brass);
    }
  });
}

export function departure(s:FilmSet){
  colony(s,true);
  const boat=ferry(s,0,46,-19,PI/2,1.31,.26);
  s.make('Ferry 07 • holding berth',k=>{
    for(const d of [-1,1]){
      k.box(33,33,513,navy,{at:[65*d,-9,37],r:1});
      k.box(11,3,504,copper,{at:[65*d,8,37],r:0});
      for(let i=0;i<18;i++){
        const z=268-27*i;
        k.box(57,8,21,ink,{at:[65*d,-9,z],r:.74});
        k.box(3,3,13,lamp,{at:[65*d,11,z],r:0,glow:1.67});
      }
      for(let i=0;i<4;i++){
        const z=190-118*i;
        k.limb([65*d,-7,z],[102*d,-299,z],9,19,brass,{n:6});
        k.limb([65*d,-12,z],[106*d,-212,z+127],6,9,ink,{n:5});
      }
    }
  });
  const moon=s.glow('#ff7e55',1380,.47,-85,380,-1910);
  const fleet=Array.from({length:16},(_,i)=>{
    const large=i===4||i===12;
    const size=large?1.35:.69+.14*(i%4);
    const ship=s.craft(large?VESSELS.carrier!():VESSELS.destroyer!(),0,0,0,.39,size*1.47,{thrust:1});
    const flash=s.glow('#f5ddff',173*size,0,0,0,0);
    const streak=s.glow(blue,231*size,0,0,0,0);
    return {ship,flash,streak,go:1.33+(i*1.673%3.08),x:(i%5-2)*498-656,y:347+119*(i%3)+47*sin(i),z:-1031-Math.floor(i/5)*381};
  });
  s.tick(({t})=>{
    const a=ease(t,-.3,5.97);
    const b=ease(t,2.81,5.7);
    const lift=ease(t,0,1.83);
    moon.material.opacity=.22+.42*b;
    boat.position.y=46+2.4*sin(2*t);
    for(const {ship,flash,streak,go,x,y,z} of fleet){
      const u=t-go;
      const l=pulse(u,.017,.18);
      ship.visible=u<.44;
      const dust=245*t+2978*ease(u,-.13,.49);
      ship.position.set(x+dust,y+21*t+.191*dust,z-.41*dust);
      ship.rotation.z=.143;
      flash.position.set(x+go*245+69,y+go*65,z-go*94);
      flash.material.opacity=1.89*l;
      streak.position.copy(flash.position);
      streak.scale.set(1400*l+6,27,1);
      streak.material.opacity=1.61*l;
      streak.material.rotation=.13;
    }
    const eye:V3=[-470+318*a,127+81*a,372-19*a];
    const aim:V3=[-43+76*a,44+302*lift-354*b,-167-511*lift+588*b];
    s.cam(eye,eye,aim,aim,42.2+8*b);
    s.roll=-.051+.083*a;
  });
}

export function lastLaunch(s:FilmSet){
  colony(s,false);
  const slide=portcullis(s,true);
  const hull=ferry(s,0,54,-57,PI/2,1.33,.43);
  s.make('07 cradle',k=>{
    k.box(259,32,1374,ink,{at:[0,-17,90],r:2});
    for(const d of [-1,1]){
      const x=104*d;
      for(let i=0;i<31;i++){
        const z=492-40*i;
        k.box(19,6,39,copper,{at:[x,2,z],r:0});
        k.box(8,7,29,lamp,{at:[x,2.2,z],r:0,glow:1.45});
      }
      k.box(7,7,1092,navy,{at:[d*65,3,0],r:.41});
      k.box(2,2,1092,blue,{at:[d*65,7,0],r:0,glow:1.86});
      for(const z of [-243,-84,75,234,393]){
        k.box(17,36,62,ink,{at:[d*85,8,z]});
        k.limb([d*86,21,z],[d*71,38,z],6,4,brass);
        k.tube(8,6,10,copper,{at:[d*71,39,z],n:7});
      }
    }
  });
  const flares=[-1,1].map(d=>s.flare('#58efff',42,-79,-12,d*39,hull));
  const amber=s.glow('#ff761a',193,.02,-111,149,-277);
  const clear=PIER.clear-PIER.seal;
  s.jolt(.12,.19).jolt(1.8,.27);
  s.tick(({t})=>{
    const u=t/clear,d=583*u*u;
    const z=-74-d;
    hull.position.set(0,52+4.7*ease(t,.1,.9)+55*ease(t,1.81,2.91),z);
    hull.rotation.z=.085*ease(t,1.39,2.71);
    slide(.47+.027*sin(t*35)+.056*pulse(t,1.46,.36)+1.34*ease(t,2.27,2.9));
    amber.material.opacity=.83*pulse(t,1.89,.48);
    const a=ease(t,-.28,2.79);
    const eye:V3=[205-167*a,94-19*a,257-318*a],aim:V3=[-15+14*a,52+21*a,z-16+39*a],lens=33.1+10*a;
    s.roll=.054*sin(1.3*t);
    for(const f of flares)f(.3+.37*ease(t,0,.87));
    s.cam(eye,eye,aim,aim,lens);
  });
}
/** First the reserve begins to move, then the cut releases it. The
 * windows already heated by the player stay lit all the way through. */
export function ferryGate(s:FilmSet){
  colony(s,true,true);

  // A pressurised harbour with a dry dock below the wards. Keep a
  // dark silhouette between the electric lights and the planet's limb.
  const oval:V3=[1,1,.693],top:V3=[PI/2,0,0];
  s.make('Old port',k=>{
    const d=dice(227);
    k.lathe([[0,-250],[1152,-250],[1394,-229],[1406,-256],[1368,-293],
      [1308,-313],[1269,-394],[1120,-398],[987,-528],[649,-628],[494,-881],[27,-942]],
      '#26233f',{n:112,s:oval,bare:true});
    for(const [r,y,t,col] of [[1362,-224,6,brass],[1393,-236,11,copper],[1414,-259,4,lamp],
      [1387,-273,14,navy],[1318,-312,13,brass],[1304,-357,18,ink],[1265,-393,4,lamp],
      [1141,-418,33,ink],[988,-501,27,navy],[958,-559,8,copper],[634,-627,29,brass],
      [538,-818,21,navy]] as const){
      k.torus(r,t,col,{at:[0,y,0],n:103,rot:top,s:[1,.693,1],glow:col===lamp?.93:0,bare:true});
    }
    for(let i=0;i<92;i++){
      const a=i*PI/46;
      const p=(r:number,y:number,angle=a):V3=>[r*sin(angle),y,.693*r*cos(angle)];
      const h=16+d()*36;
      k.box(69,h,38,navy,{at:p(1368,-211),rot:[0,a,0],r:0,bare:true});
      for(let j=1;j<5;j++)k.box(5,3.9,4.5,j%3?lamp:red,
        {at:p(1402,-209+.11*h,a-.021+j*.008),r:0,bare:true,glow:j%3?1.07:1.7});
      if(i%2)continue;
      k.limb(p(1421,-236),p(1141,-456),24,34,ink,{n:6,bare:true});
      k.limb(p(1141,-448),p(644,-693),31,21,navy,{n:6,bare:true});
      k.limb(p(1163,-416),p(662,-685,a+.36),11,19,ink,{n:5,bare:true});
      k.limb(p(1415,-239),p(1228,-422,a+.13),9,6,brass,{n:5,bare:true});
      const ang=a+.044;
      k.limb(p(685,-643,ang),p(462,-1208,ang),72,11,ink,{n:7,bare:true});
      k.ball(14,12,14,red,{at:p(462,-1201,ang),n:5,glow:1.65});
      if(i%4===0){
        k.tube(62,39,251,navy,{at:p(1308,-327),n:8});
        k.tube(54,42,21,brass,{at:p(1308,-239),n:8});
      }
    }
    for (let i=0;i<173;i++) {
      const a=d()*2*PI;
      const arc=d();
      const r=1132+168*arc,h=15+63*d()+(cos(a)<0?156*d():0),w=21+27*d();
      const x=r*sin(a),z=.693*r*cos(a);
      k.box(w,h,w,ink,{at:[x,h*.5-221,z],rot:[0,a,0],r:0,bare:true});
      k.box(w*.77,6,w*.77,navy,{at:[x,h-219,z],rot:[0,a,0],r:0,bare:true});
      if(i%6===1)k.box(3,9,3,red,{at:[x,h-214,z],glow:1.52,r:0});
    }
  },0,0,-487);
  s.make('Distribution rail',k=>{
    // The feeder continues vertically to the spindle above the shield.
    k.tube(42,28,1379,ink,{at:[0,1294,-490],n:15});
    k.tube(46,31,1357,'#ef783a',{at:[0,1294,-490],n:15,glow:.73});
    k.tube(49,67,66,brass,{at:[0,604,-490],n:12});
    for(let j=0;j<16;j++){
      k.tube(57,53,18,ink,{at:[0,666+j*48,-490],n:12});
    }
    for(let i=0;i<4;i++){
      const x=(i-1.5)*516;
      const point=(u:number,p=0):V3=>[x*u,611-187*u+p,-490+57*u];
      k.limb(point(0),point(1),10.23,8.14,ink,{n:9});
      k.limb(point(0,-21),point(1,-21),4.3,3.8,copper,{n:5});
      k.limb(point(0,32),point(1,28),7,5,brass,{n:6});
      const n=i===1||i===2?7:16;
      for(let j=1;j<=n;j++){
        k.limb(point(j/n,-25),point(j/n,32),4.4,4.9,navy,{n:6});
        k.limb(point(j/n-.017),point(j/n),14.8,14.8,brass,{n:8,bare:true});
        k.limb(point(j/n,11),point((j-1)/n,36),3.5,3.1,navy,{n:5});
      }
      k.limb([x,428,-433],[x,65,-433],9,9,copper,{n:8});
      k.tube(26,36,39,ink,{at:[x,424,-433],n:10});
      for(const y of [409,425,439])k.tube(38,38,4,brass,{at:[x,y,-433],n:10});
      for(let j=0;j<9;j++)k.torus(18,3,brass,{at:[x,380-38*j,-433],rot:top,n:12,bare:true});
      for(const sign of [-1,1]){
        k.limb([x+sign*21,416,-433],[x+sign*31,-72,-433],3.6,7,ink,{n:5});
        k.limb([x+sign*26,118,-433],[x+sign*127,-218,-433],5,13,navy,{n:5});
        k.limb([x+sign*39,-51,-433],[x+sign*187,-179,-433],9,16,brass,{n:5});
        for(let j=0;j<8;j++){
          k.box(12,83,9,navy,{at:[x+sign*169,-214,-971+159*j],r:0});
          k.box(5,5,4,red,{at:[x+sign*169,-171,-971+159*j],r:0,glow:1.12});
        }
        k.box(14,14,1181,ink,{at:[x+sign*169,-177,-416],r:0});
        k.box(2,2,1181,brass,{at:[x+sign*169,-168,-416],r:0});
      }
    }
  });
  haze(s,'#735195',.21,[[0,-52,-862,5370,281],[-840,9,-1124,2742,361],
    [871,-82,-64,1953,248],[0,-510,341,3657,318]]);
  const feed=s.glow('#ff831e',1021,0,0,613,-245);
  const pin=s.flare('#ffb234',277,0,613,-398);
  s.tick(({score=0,t})=>{
    const heat=score<PIER.light?.33:.91;
    pin(heat*(.29+.83*pulse(t,.34,.28)));
    feed.material.opacity=heat*(.47+.17*sin(5.2*t));
    s.lights.sun.intensity=1.07+1.12*ease(score-PIER.light,.46,3.96);
    s.lights.sun.color.set('#edd1ff').lerp(new THREE.Color('#ffb757'),ease(score-PIER.light,.14,3.21));
    feed.position.y=739-142*ease(t,.01,.37);
  });
  s.tick(({score=0,t})=>{
    if(score<PIER.light){
      const a=ease(t,-.6,3.4);
      const eye:V3=[463-591*a,299-126*a,1154-492*a],aim:V3=[-101,299-402*a,-399];
      s.cam(eye,eye,aim,aim,37.42);
    }else {
      const a=ease(t,-.56,4.8);
      const eye:V3=[-504+854*a,461-545*a,952+816*a],aim:V3=[-136+218*a,236-306*ease(t,-.19,3.97),-411];
      s.cam(eye,eye,aim,aim,44.31);
    }
  });
}
