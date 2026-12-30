import { SIGNAL } from '../../story/passage.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';
import { at, brass, contact, ease, focus, ink, lamp, navy, pulse } from './lastWatch.ts';
import { capstan, drone, railway, sign, valley } from './railway.ts';
import { relayRail } from './relayRail.ts';
import { ardenSteel } from './ardenSteel.ts';
import { register } from './register.ts';

const { PI,cos,sin }=Math;

function pair(s:FilmSet,platform=false){
  const x=platform?41:85;
  const k=s.actor('kaito',-x,6,-.31,'idle',{scarf:'#d12639'});
  const v=s.actor('tessaly',x,0,-PI+.27,platform?'idle':'brace',{cape:'#b52c50'});
  k.restMood='stern';
  v.restMood=platform?'sad':'stern';
  s.reactions.push([k,'warm'],[v,'warm'],[k,'shock'],[v,'stern'],[v,'sad']);
  for(const f of [k,v])contact(s,f.root,0,0,28,17);
  return {k,v};
}
const camera=(s:FilmSet,eye:V3,aim:V3,fov=28)=>s.cam(eye,eye,aim,aim,fov);

export function eastLine(s:FilmSet){
  valley(s);
  railway(s);
  const {k,v}=pair(s);
  const sword=ardenSteel(s,k);
  const purge=drone(s);
  const a=capstan(s,1);
  a.star.visible=false;
  const flash=s.flare('#fa7d33',134,-159,7,-42);
  s.beam([329,177,-117],[-159,7,-42],'#ff684e',3.3,7.28,.19);
  s.jolt(7.52,.93);
  const spark=Array.from({length:25},()=>s.make('Rail ricochet',g=>g.box(1.4,13,1,lamp,{r:0,glow:2.33})));
  const rail=relayRail(s,v);
  focus(s,k.root,v.root,...rail.props,purge,...sword.props);
  s.insert!.aperture=.31;
  s.tick(({t,speaker})=>{
    const flinch=pulse(t,7.69,.32), sound=ease(t,7.26,7.82)-ease(t,9.08,10.07);
    const look=ease(t,13.81,14.69)-ease(t,20.22,21.29);
    const knock=pulse(t,SIGNAL.roof,.138)+pulse(t,SIGNAL.roof+SIGNAL.gap,.138);
    const brace=.32+.21*sin(t*1.7);
    k.wind=.63+brace*.4;
    v.wind=.29+brace*.13;
    k.leanTowards(-.27*sound+.28*look,.21*flinch+.03);
    const release=ease(t,5.62,6.98);
    sword.pose(t,1-release,0,0,flinch*.57);
    v.leanTowards(.11*sound,.131*flinch+.02+.092*knock);
    rail.pose(t,SIGNAL.roof);
    k.holdDirection(.36-.86*look+.63*sound-.17*pulse(t,5.47,.89),-.1-.48*look-.39*flinch+.15*pulse(t,9.21,.41),.057*sin(t*1.31));
    v.holdDirection(-.27+.152*pulse(t,21.7,1.1)+.22*sound,-.05-.45*flinch-.115*knock-.071*pulse(t,22.96,.52),.033*cos(t*2));
    k.glance(look?-.66*look:sound*.71-.03,.072-.19*look);
    v.glance(.25*sound-.19*(speaker==='kaito'?1:0),-.045);
    const u=t-7.46;
    purge.visible=u>-.88&&u<4.7;
    purge.position.set(327-132*u,177+43*u+11*sin(t*7),-117-67*u*u);
    purge.rotation.z=.32-.41*u;
    flash(1.62*pulse(t,7.51,.14));
    spark.forEach((b,j)=>{
      b.visible=u>=0&&u<1.31;
      if(!b.visible)return;
      b.position.set(-159+329*u*cos(j*1.36),7+(83+11*j)*u-u*u*343,-42+u*155*sin(j*4.2));
      b.rotation.z=j-7*u;
    });
    let eye:V3=[3,83,386],aim:V3=[0,82,0],fov=27;
    if(t<4.15){
      const q=ease(t,-.8,5.1);
      eye=[279-249*q,154-96*q,648-246*q];aim=[2,32+42*q,-14];fov=38;
    }else if(t<5.52){
      eye=[-24+t,106,81-3*t];aim=[66,110,3];fov=26.2;
    }else if(t<7.18){
      const q=ease(t,5.19,7.52);
      eye=at(k.root,81-13*q,85+8*q,-27-9*q).toArray();
      aim=at(k.root,16,68.7+.7*q,-9+12.7*q).toArray();
      fov=23.61+4.3*q;
    }else if(t<8.97){
      eye=[44+14*u,72,403];aim=[4,87+11*u,0];fov=31;
    }else if(t<11.23){
      eye=[26,112,76-3*(t-9)];aim=[-64,109,8];fov=24.2;
    }else if(t<13.76){
      eye=[-31,113-2*(t-11),86];aim=[62,110,1];fov=24;
    }else if(t<20.77){
      eye=[67,101+3*(t-14),139];aim=[-52,100,8];fov=23.7;
    }else if(t<22.47){
      eye=[27,111,75];aim=[-65,110,7];fov=21.8;
    }else if(t<25.29){
      eye=[-8,103,64-4*(t-22)];aim=[67,110.4,3];fov=20.7;
    }else if(t<27.84){
      eye=[25,103,92-5*(t-25)];aim=[-62,109,8];fov=23.7;
    }else if(t<31.54){
      eye=[-88,106+6*(t-28),185];aim=[46,90,1];fov=26.5;
    }else if(t<33.61){
      eye=[36,112,81];aim=[-63,110,5];fov=23;
    }else if(t<SIGNAL.roof-.94){
      const q=ease(t,33.4,SIGNAL.roof-.26);
      eye=[-24+18*q,91+14*q,86-26*q];aim=[65+3*q,110.4,2];fov=26-4*q;
    }else{
      const q=ease(t,SIGNAL.roof-1.21,SIGNAL.roof+1.96);
      eye=at(rail.bar,55-12*q,21-5*q,-66+5*q).toArray();
      aim=at(rail.bar,-2,11.34-.19*q,-15).toArray();
      fov=27.96+3.82*q;
    }
    camera(s,eye,aim,fov);
  });
}

export function schoolTrain(s:FilmSet) {
  valley(s);railway(s);
  sign(s,'SCHOOL','MELAS     /     SPECIAL     07',178,55,[952,-94,104]);
  const wing=drone(s),other=drone(s);
  s.glow('#ffd28c',298,1.2,3101,-139,18,.12);
  s.tick(({k,t})=>{
    for(const [i,o] of [wing,other].entries()){
      o.position.set(2850-227*t+i*324,105+i*64+22*cos(t*4-i),-51+i*186);
      o.rotation.z=.31*sin(t*2.2+i);
    }
    if(k<.55){
      const a=ease(k,-.29,.68);
      camera(s,[3657-762*a,236-145*a,522+412*a],[2651-889*a,-76,0],35);
    }else {
      const a=ease(k,.35,1.13);
      camera(s,[1338-492*a,-144+91*a,482-107*a],[1138-374*a,-97,62],33);
    }
  });
}

function depot(s:FilmSet){
  valley(s,false);
  s.floor('#77453e',-.5,4800);
  s.make('Melas stop',g=>{
    for(let i=-8;i<=8;i++){
      g.box(94,8,541,i%4?'#977063':'#a97661',{at:[i*96,-4,0],r:0});
      if(i%3===0){
        g.box(19,480,32,ink,{at:[i*96,141,-183]});
        g.box(25,119,38,brass,{at:[i*96,31,-183]});
        g.box(26,14,59,lamp,{at:[i*96,97,-183],glow:1.33});
        g.limb([i*96,172,-183],[i*96,262,66],5,5,navy);
      }
    }
    g.box(1530,31,435,navy,{at:[0,269,-45]});
    g.box(1530,11,44,brass,{at:[0,252,-179]});
    g.box(1530,12,8,lamp,{at:[0,232,-175],glow:1.64});
    for(const y of [40,65])g.box(1510,5,6,brass,{at:[0,y,-187]});
    for(const z of [-146,169])g.box(1513,1.6,12,lamp,{at:[0,-.7,z]});
    for(let i=-6;i<=6;i++){
      const x=i*233;
      g.box(232,292,226,'#6f3634',{at:[x,-13,-640]});
      g.box(187,94,266,'#301f35',{at:[x,32,-640]});
      for(let k=0;k<4;k++)g.box(39,79,276,lamp,{at:[x+45*(k-1.5),33,-640],glow:1.3});
      g.box(214,14,259,brass,{at:[x,114,-640]});
    }
  });
  sign(s,'MELAS','EAST    /    PLATFORM   06',226,64,[131,176,-173]);
  s.drift(181,[870,254,383],3,'#ffce82',[-49,4,-16],90);
}

export function platform(s:FilmSet){
  depot(s);
  const {k,v}=pair(s,true);
  const list=register(s,k,v);
  focus(s,k.root,v.root,...list.props);
  s.tick(({t})=>{
    const count=1-ease(t,1.13,2.32)+ease(t,6.23,7.41)-ease(t,14.02,15.12);
    const write=ease(t,8.33,9.5)-ease(t,14.46,15.52);
    const pass=ease(t,26.93,29.15);
    const grip=ease(t,28.18,29.79);
    const into=ease(t,30.21,32.23);
    const trust=ease(t,18.13,20.86);
    const read=ease(t,29.5,31.1)-ease(t,34.21,35.53);
    k.wind=.3+.17*cos(1.9*t);
    v.wind=.1+.12*sin(t*1.33);
    const draw=ease(t,27.22,29.36)-ease(t,30.77,32.19);
    k.leanTowards(-.071*read+.172*draw,.05+.043*grip+.08*draw);
    const reach=ease(t,27.24,29.11)-ease(t,30.31,32.14);
    v.leanTowards(.04-.172*reach,.04+.16*reach);
    k.holdDirection(.22+.05*cos(t),-.04-.3*read-.19*count+.045*sin(t*2.1),.05*sin(t));
    v.holdDirection(-.18-.084*trust+.08*cos(1.5*t),-.07-.51*count-.2*pass*(1-into)+.042*sin(t*1.4),-.041*cos(t));
    k.glance(-.08-.17*read,-.18*read);
    v.glance(.13*(1-count)+write*.18*cos(t*14),-.19*count);
    list.pose(t);
    const bob=.42*sin(1.3*t);
    if(t<4.31)camera(s,[4+10*t,83+bob,257-13*t],[1,86,3],31);
    else if(t<7.57)camera(s,[64,105,73-3*(t-5)],[-23,110,5],24);
    else if(t<10.41)camera(s,[-57,117,65-(t-8)*5],[23,108,4],24.9);
    else if(t<12.72)camera(s,[48,108,73],[-24,111,6],23.8);
    else if(t<15.06)camera(s,[36,143,23+4*(t-13)],[10,74,6],26.8);
    else if(t<18.01)camera(s,[-46,112,69],[23,111,3],22.1);
    else if(t<22.09)camera(s,[55-4*(t-18),106,74],[-23,111,6],24);
    else if(t<25.91)camera(s,[-53,98,64-3*(t-22)],[24,111,2],20.3);
    else if(t<28.54)camera(s,[65,109,71],[-25,111,6],22.2);
    else if(t<32.74)camera(s,[7-4*(t-29),145,45+4*(t-29)],[-3-8*into,78,14],32);
    else if(t<38.11)camera(s,[-56+2*(t-33),102+bob,59-1.2*(t-33)],[25,111,2],20);
    else camera(s,[-12-11*(t-38),91,259+14*(t-38)],[-1,89.62,2],26.3);
  });
}
