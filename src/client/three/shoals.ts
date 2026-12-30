/** The Reef. The orbit is full of unlit silhouettes. In a close pass
 * the missing stern exposes a whole section of the ship to space. */
import * as THREE from 'three';
import { WATCH } from '../../story/reef.ts';
import { ease, pulse } from './lastWatch.ts';
import { driveFire, rupture } from './misjump.ts';
import { orihime, VESSELS } from './ships.ts';
import type { FilmSet } from './stages.ts';
import { dice, type Kit, type V3 } from './toon.ts';
import { expanse } from './universe.ts';

const {PI,sin,cos}=Math;
const keel='#101d33', hull='#3a6071', pale='#779d98', deck='#234255', brass='#ba8e62';
const axis:V3=[0,0,PI/2];

function water(s:FilmSet) {
  s.gate=16/9;
  s.light('#defadf',2.05,'#a8cced','#0a2052',1.02,[.45,.84,-.31],
    {rim:'#7af9dc',shade:'#112554',warm:'#b7ffee',reach:1450});
  expanse(s,'reef');
  s.drift(312,[1700,840,930],3.6,'#bfffea',[-9,2,0]);
  s.para=.43;
}

/** A transport in section. Split transfer ribs and spilled wiring
 * describe both the original direction of travel and the point of entry. */
export function salvor(k:Kit) {
  k.loft([[-95,35,-25,21,3],[-88,36,-26,23,3],[81,30,-21,22,3],
    [108,25,-17,21,2],[155,10,5,18],[166,4,11,16]],hull,{n:14});
  k.loft([[-91,29,-28,-19,3],[88,27,-24,-15,3],[151,9,4,12]],deck,{n:12});
  k.loft([[-96,34,16,24,4],[88,30,19,24,3],[158,12,15,20]],pale,{n:12});
  k.loft([[44,19,21,25],[62,20,21,37],[87,18,21,37],[112,10,20,23]],hull);
  k.box(24,7,34,keel,{at:[72,38,0],r:1});
  k.box(28,2,38,pale,{at:[72,42,0],r:.7});
  for(let i=0;i<8;i++) k.box(1.5,4,1.6,hull,{at:[84,38,-15.75+i*4.5],bare:true});
  k.limb([63,41,-4],[41,79,-3],1.8,.64,pale);
  k.limb([53,60,-10],[53,60,9],.83,.81,brass);
  k.limb([54,59,0],[38,64,-13],.53,.53,pale,{mirror:true});
  for(let i=0;i<6;i++) {
    const x=-75+i*21;
    k.box(20,9,51,i%3===0?hull:deck,{at:[x,26,0],r:1.3});
    k.box(18,2,19,hull,{at:[x-.4,30,12],mirror:true,r:.5});
    k.box(1.38,3,42,i%2?hull:pale,{at:[x+8,31,0],r:.4});
    k.box(3.3,28,4,i%2?hull:pale,{at:[x,0,36-i*.58],r:1,mirror:true});
    k.box(6.9,4,5,deck,{at:[x,-6,36-i*.58],r:.75,mirror:true});
    for(let j=0;j<4;j++) k.box(2.2,1.7,2,keel,{at:[x-8+j*4,8,35.44-i*.63],mirror:true,bare:true});
  }
  k.limb([-87,1,36],[108,2,26],1.28,1.32,brass,{mirror:true});
  k.limb([-92,-11,34],[100,-8,27],2,1.8,deck,{mirror:true});
  k.limb([68,30,0],[165,23,0],1.5,1.5,brass);
  for(const [x,r,colour] of [[-95,31,deck],[-97,26,keel],[-98,17,hull],[-99,14,keel]] as const)
    k.tube(r,r*.95,2.4,colour,{at:[x,-1,0],rot:axis,s:[.74,1,1],n:18});
  const rand=dice(731);
  for(let i=0;i<29;i++){
    const a=PI*2*i/29, y=21*sin(a),z=30*cos(a), end=-102-rand()*48;
    k.limb([-77,y,z],[end,y*(.91+.71*rand()),z*(.73+.94*rand())],1.6+rand()*5,.32,i%4?deck:hull,{n:4});
    if(i%3) k.limb([-94,.48*y,.48*z],[end-17*rand(),y*.82,z*.87],1.2,.51,i%7?keel:brass,{n:4});
  }
}

/** Distant ships share two batches. Use a flat keel and silhouette
 * at this distance. Their starboard lamps are the only points of heat. */
function lost(k:Kit) {
  const r=dice(2329);
  const dark=['#1a3b4b','#1e2b45','#354e5c','#40626d'];
  for(let i=0;i<212;i++) {
    const z=-930-r()*4560;
    const t=i/212*PI*3.4;
    const x=(z-900)*(.41*sin(t)+.19*(r()-.5));
    const height=.093*cos(t*.62)+.34*(r()-.5);
    const y=(780-z)*(height+(x*x<.068*(z-980)**2?Math.sign(height)*.056:0));
    const a=r()*6.28,b=r()-.5,c=r()*2-1;
    const rot:V3=[a,b,c];
    const size=.18+r()*.7;
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot));
    function pt(dx:number,dy:number,dz=0):V3 {
      const v=new THREE.Vector3(dx,dy,dz).multiplyScalar(size).applyQuaternion(q);
      return [v.x+x,v.y+y,v.z+z];
    }
    const col=dark[i%4]!;
    k.loft([[-111,16,-10,15],[-48,22,-17,20],[71,15,-10,14],[107,4,2,9]],col,
      {at:[x,y,z],rot,s:size,n:5,bare:true});
    const block=(x:number,y:number,w:number,h:number,d:number)=>k.box(w,h,d,col,{at:pt(x,y),rot,s:size,r:0,bare:true});
    if(i%3===0) {block(-24,24,59,17,28);block(-39,42,6,21,4);}
    else if(i%3===1) {block(-12,0,112,36,52);block(45,18,28,31,18);}
    else {block(-46,-13,111,17,21);block(-67,26,74,14,19);}
    // Missing engine blocks share a single point of entry.
    if(i%3!==0) {
      const extent=125+r()*38;
      k.limb(pt(-98,-7),pt(-extent,-14,4),3.33*size,.8*size,col,{n:4,bare:true});
      k.limb(pt(-95,8),pt(-extent+16,13,-7),4*size,.45*size,col,{n:4,bare:true});
      k.box(6,5,7,i%2?'#ff673c':keel,{at:pt(-108,3,-2),rot,s:size,glow:i%2?1.5:0,bare:true});
      k.box(19,4,9,col,{at:pt(-extent-23,17,8),rot:[a+1,b-.45,c+.68],s:size,bare:true});
    }
    if(i%4!==1) k.box(8.2,6.3,6.8,'#ffc284',{at:pt(53,14,13),glow:i%2?2.3:1.6,bare:true});
  }
}

function field(s:FilmSet) {
  s.make('longWatchFleet',lost);
  const random=dice(4505);
  for(let i=0;i<14;i++) {
    const z=-390-100*(i%7);
    const x=(i%7-3)*224-78+random()*120;
    const y=(i<7?1:-1)*(148+random()*189);
    const g=s.make('salvor',salvor,x,y,z,random()*5,.19+random()*.53);
    const c=(random()-.5)*1.4;
    const wink=s.glow('#ff945a',120,1.6,71,38,21);
    g.add(wink);
    s.tick(({t})=>{
      const k=pulse((t+i*.86)%3.77,.62,.18);
      wink.scale.setScalar(30+143*k);
    });
    g.rotation.x=random()*PI;
    s.tick(({t})=>{g.rotation.z=c+sin(i)*t*.023;});
  }
}

/** Across the damage band drift fragments small enough to push by hand. */
function flotsam(s:FilmSet,x:number,y:number,z:number) {
  const rnd=dice(4191);
  for(let i=0;i<15;i++){
    const start=new THREE.Vector3(x+(rnd()-.5)*440,y+(rnd()-.5)*182,z+(rnd()-.5)*306);
    const g=s.make('hullSplinter'+i%3,k=>{
      k.box(7,1.2,4,hull,{r:.26});
      if(i%3) k.limb([-3,0,-1],[-10,1.4,-1],.81,.21,pale);
      if(i%3===2) k.box(1,2,4,brass,{at:[-.7,.5,0],r:.23});
    },0,0,0,0,.24+rnd()*1.4);
    const v=start.clone().sub(new THREE.Vector3(x,y,z)).normalize().multiplyScalar(3.2+rnd()*10);
    s.tick(({t})=>{
      g.position.copy(start).addScaledVector(v,t);
      g.rotation.set(i+t*.26,i*2-t*.29,t*.19);
    });
  }
}

export function missedFold(s:FilmSet) {
  water(s);
  rupture(s);
}

export function reveal(s:FilmSet) {
  water(s); field(s);
  const flagship=orihime();
  const vessel=s.craft(flagship,0,0,0,-.11,.8,{thrust:.33,thirdDrive:0});
  driveFire(s,flagship.root,-20,.44,-.01);
  const barge=s.make('salvor',salvor,-501,-185,173,.64,2.25);
  barge.rotation.x=.38;barge.rotation.z=.25;
  const broken=s.make('salvor',salvor,484,209,52,-.46,1.53);
  broken.rotation.z=-.22;
  flotsam(s,-477,-46,105);
  s.tick(({t})=>{
    vessel.position.set(-102+t*23,-16+t*.86,40-t*5);
    barge.position.x=-262-t*62;
    barge.position.y=-247;
    barge.rotation.z=.16+t*.022;
    broken.rotation.x=.14+t*.054;
  });
  s.cam([-220,-16,555],[214,115,1340],[-56,-12,-24],[19,26,-183],30);
}

/** The hunter turns its eye on us from the mouth of a broken hull. */
export function stern(s:FilmSet) {
  water(s);
  const hunter=s.craft(VESSELS.mirage!(),-76,-6,-301,-.26,1.42,{thrust:.06});
  const debris=s.make('salvor',salvor,-18,-122,47,2.72,2.41);
  debris.rotation.z=-.15;
  const eye=s.glow('#6cffe2',0,1,0,0,0);
  flotsam(s,139,-26,55);
  s.tick(({t})=>{
    hunter.position.x=-162+21*t;
    eye.position.copy(hunter.localToWorld(new THREE.Vector3(70,22,0)));
    eye.scale.setScalar(pulse(t,2.83,.28)*217);
    debris.position.x=-170+36*t;
    debris.rotation.x=.18-.06*t;
  });
  s.cam([202,25,450],[287,52,293],[0,0,-84],[60,27,-170],24);
}

export function breakPort(s:FilmSet) {
  water(s); field(s);
  const flagship=orihime();
  const ship=s.craft(flagship,0,0,0,.16,1.3,{thrust:1.2,thirdDrive:0});
  driveFire(s,flagship.root,-40,.21,-.01);
  const center=WATCH.pass-WATCH.turn;
  for(let i=0;i<3;i++){
    const torp=s.make('reefTube',k=>{
      k.tube(4.66,5,34,'#76313b',{rot:axis});
      k.ball(8,4.77,4.77,'#ffd4a1',{at:[17,0,0],glow:2.36});
      k.limb([-18,0,0],[-504,0,0],4.22,.17,'#f66c35',{glow:1.74,bare:true});
    });
    const tail=s.glow('#ff744f',67,1,0,0,0);
    s.tick(({t})=>{
      const d=t-center-i*.19;
      torp.position.set(d*1750,31+i*33,203-[42,396,8][i]!+d*165);
      torp.rotation.set(.21,-.094,.072);
      torp.visible=tail.visible=Math.abs(d)<1.24;
      tail.position.copy(torp.position);tail.position.x-=48;
    });
  }
  s.tick(({t})=>{
    const v=ease(t,.01,1.71);
    ship.position.set(-129+61*t,-84*v+33*ease(t,2,4),-14-61*t);
    ship.rotation.y=.11+.94*v;
    ship.rotation.x=-.22-.7*pulse(t,1.29,.82);
    ship.rotation.z=-.46*pulse(t,.78,.57)+.18*ease(t,1.99,4);
  });
  s.roll=-.088;
  s.jolt(center,.97).jolt(center+.4,.45).cam([36,52,795],[271,9,737],[-46,-13,-18],[128,-57,-246], 30);
}

export function wreckage(s:FilmSet, relief:boolean) {
  water(s);field(s);
  const dead=VESSELS.mirage!();
  // The engines can no longer kick the hull, or light it from within.
  const hunter=s.add(dead.root,0,0,0,.4,1.3);
  for(const child of hunter.children.slice(1))child.visible=false;
  dead.skin.solid.color.set('#8d9cb1');
  const breach=s.make('Mirage breach',k=>{
    const r=dice(72);
    k.ball(33,13,9,keel,{at:[-26,8,29],n:13});
    for(let i=0;i<21;i++) {
      const a=i*PI*2/21;
      const [x,y]=[-26+cos(a)*32,8+sin(a)*12];
      const z=31+r()*4;
      k.limb([x,y,z-8],[x+r()*18,y+sin(a)*13,z+r()*22],4.65,1.21,i%4?deck:hull,{n:4});
      if(i%3) k.ball(2+r()*3,.3+r()*.62,1.63,i%4?'#d44922':'#ffd674',{at:[x-2,y,36],glow:1.35,bare:true});
    }
  });
  hunter.add(breach);
  const mark=s.glow('#ff7342',78,1.6,-24,7,43);
  hunter.add(mark);
  flotsam(s,-105,42,52);
  if(relief) {
    const home=s.craft(orihime(),0,-10,-211,-.23,1.22,{thrust:.45});
    s.tick(({t})=>{home.position.set(241+t*29,-33+10*t,-211-14*t);});
    s.cam([215,15,526],[-223,133,1350],[79,9,-11],[76,21,-152],28);
  } else {
    s.cam([148,88,293],[223,18,760],[7,12,-38],[0,2,-50],26);
  }
  s.tick(({t})=>{
    hunter.position.x=relief?-17-t*15:32-t*4;
    hunter.rotation.z=.04+t*.013;
    hunter.rotation.x=(relief?-.13:.13)+t*.018;
    // Only a few emergency lights are left. One last reply, then dark.
    const live=relief ? 1-ease(t,1.11,5.52) : 1-.61*ease(t,2.74,6.38);
    dead.skin.light.color.setRGB(.024+.14*live,.023+.13*live,.05+.086*live);
    const signal=relief ? 1-ease(t,3.7,5.59) : pulse(t,2.06,.14)+pulse(t,2.36,.12);
    mark.scale.setScalar(16+172*signal);
    if(relief)mark.visible=t<5.58;
  });
}

/** The same torn-out engine section on three different passenger ships.
 * Rows of lit compartments stop at empty bearings and severed gas lines. */
export function crossSection(s:FilmSet) {
  water(s);
  const plate=(k:Kit)=>{
    const r=dice(8721);
    k.tube(21,19,6,'#10101f',{at:[-100,-1,0],rot:axis,n:21});
    for(let j=-2;j<=2;j++){
      const y=j*7;
      const count=3-Math.floor(Math.abs(j)*.51);
      k.box(12,.82,16*count+3,'#553443',{at:[-105,y-3.52,0],r:.1});
      for(let i=-count;i<count;i++){
        const z=8*i+4;
        k.box(9,6.4,.64,'#374153',{at:[-105,y,z-4],r:.15});
        const live=i+j===0||i===-1;
        k.box(1,5.3,6.44,live?'#ff894b':'#2f2336',{at:[-103.6,y,z],glow:live?1.56:0});
        k.box(2,.47,3.08,live?'#ffe5a3':'#4d3547',{at:[-106,y+2.62,z],glow:live?2:0});
        for(const offset of [-1.81,1.81]){
          k.box(1.43,2.58,2.57,'#111525',{at:[-108,y-2.23,z+offset],r:.32});
          k.box(.73,1.49,2.58,'#191a30',{at:[-108.64,y-.8,z+offset],r:.29});
        }
      }
    }
    for(let i=0;i<34;i++){
      const a=2*PI*i/34,c=cos(a),b=sin(a);
      const p:V3=[-110-r()*24,21*b,27*c];
      const z=r()*8-4;
      k.limb([-94,17*b,c*24],p,3.34,.91,'#221622',{n:4});
      k.limb(p,[p[0]-r()*5,p[1]+z*.41,p[2]+z],.52,.14,i%2?'#ff813f':'#c3483b',{n:5,glow:1.92});
      k.limb([-102,17*b,25*c],[p[0],p[1]+3,p[2]],1.19,.58,'#864339',{n:5});
    }
    // Eccentric rim of the sheared-off drive.
    for(let i=0;i<11;i++){
      const a=i*.342+1.37;
      k.limb([-137,28*cos(a),27*sin(a)],[-137,28*cos(a+.342),27*sin(a+.342)],1.75,1.75,'#946751');
      k.limb([-137,28*cos(a),27*sin(a)],[-93,23*cos(a-.02),33*sin(a-.02)],1.11,.98,brass);
    }
  };
  const start=[[-15,-22,41,.84],[83,52,-93,-.38],[53,-57,-83,1.71]] as const;
  for(const [i,[x,y,z,roll]] of start.entries()){
    const barge=s.make('salvor',salvor);
    barge.add(s.make('Severed passenger decks',plate));
    if(i)barge.scale.setScalar(i===1?.87:.64);
    const heat=s.glow('#ff7c36',64,1,-119,-7,8);
    barge.add(heat);
    s.tick(({t})=>{
      barge.position.set(x+t*(i+1),y-1.21*t,z+3*t);
      barge.rotation.set(roll+t*.067,-.174*i,i*.08-.15);
      heat.scale.setScalar(53+12*sin(t*5+i)+36*pulse(t,1.02*i,.26));
    });
  }
  flotsam(s,-165,-2,-52);
  s.roll=-.057;
  s.cam([-314,41,72],[-412,62,143],[-113,-1,38],[-57,6,-24],26.72);
}
