/** The challenge starts on the same seal, with both officers on the
 * same marks as the last frame of the parley. */
import { Group } from 'three';
import { contact, ease, focus, pulse } from './lastWatch.ts';
import { swordCourt } from './offer.ts';
import { ardenSteel } from './ardenSteel.ts';
import { saluteSteel } from './swordplay.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

const {sin,PI}=Math;

export function onGuard(s:FilmSet,challenge=false) {
  const k=s.actor('kaito',0,42,PI/2,'brace',{scarf:'#c9293a'});
  k.restMood='stern';
  s.reactions.push([k,'sad'],[k,'stern']);
  const floor=s.add(new Group());
  contact(s,floor,0,0,31,18);
  const sword=ardenSteel(s,k);
  s.tick(({t,speaker})=>{
    const now=challenge?46+t:t;
    const walk=challenge?1:ease(t,-.3,3.43);
    const distance=155*walk;
    k.root.position.z=197-distance;
    floor.position.copy(k.root.position);
    floor.rotation.y=PI/2;
    const defend=ease(now,20.67,23.43)-ease(now,27.31,30.36)+.82*ease(now,49.65,51.22);
    const plea=ease(now,22.29,24.13)-ease(now,25.36,26.74);
    const lower=ease(now,39.19,40.48)-ease(now,41.76,43.19);
    const worry=pulse(now,5.83,.67)+.74*pulse(now,35.77,1.04);
    const earth=pulse(now,33.12,.67);
    const answer=challenge?pulse(t,5.97,.43):0;
    const glance=challenge?0:ease(t,11.54,12.93)-ease(t,18.19,21.32);
    const face=challenge?1:ease(t,2.63,3.98);
    const decide=ease(now,49.84,51.32);
    k.wind=.37+.156*sin(2.13*now)+.39*decide;
    if(walk<1)k.walk(distance/62+.24,62,.14);
    else k.bendKnees(2.3+1.23*defend+1.61*answer,.067+.106*defend+.062*earth+.017*sin(2*now),-.26*glance+.071*defend-.119*lower);
    k.holdDirection(-.05-.69*glance+.27*lower-.073*worry,-.011-.32*(1-face)+.039*glance-.11*answer+.018*sin(2.81*now)
      -.349*lower-.077*worry+.039*earth,-.026+.047*defend+.039*worry);
    k.glance(-.21*glance+.184*lower,.036*face-.31*lower-.17*worry);
    if(speaker!=='kaito')k.speak(challenge?'stern':'sad',0,(t+.32)%4.15<.121);
    const step=sin(distance/62*2*PI+.7)*(1-ease(walk,.69,1));
    const reach=ease(now,38.27,41.77);
    sword.pose(now,reach,step,plea,decide);
  });
  return {k,props:[k.root,floor,...sword.props]};
}

export function parleyCourt(s:FilmSet) {
  s.light('#ffe3ac',1.84,'#b7b6ff','#ad3f47',1.17,[.36,.71,.64],
    {rim:'#ff9349',shade:'#402155',warm:'#ff8840',reach:368});
  swordCourt(s,false);
  const vane=s.actor('tessaly',0,-220,-PI/2,'brace',{arm:'twin',cape:'#d8406e'},0,
    t=>saluteSteel(0,0,0,0,0,.014*sin(2.42*t)));
  const floor=s.add(new Group(),0,0,-220);
  contact(s,floor,0,0,46,23);
  const {k,props}=onGuard(s);
  vane.restMood='stern';
  for(const feel of ['sad','warm','stern'] as const)s.reactions.push([vane,feel]);
  focus(s,vane.root,floor,...props);
  s.insert!.aperture=.324;
  s.tick(({t,speaker})=>{
    vane.wind=.28+.18*sin(t*2.17);
    const window=ease(t,12.72,14.27)-ease(t,20.77,22.48);
    const loss=pulse(t,20.57,.87);
    const spare=ease(t,34.05,38.51)-ease(t,41.45,44.71);
    const notice=pulse(t,35.46,.96);
    vane.leanTowards(.18*window,.04*loss);
    vane.holdDirection(.02+.794*window-.11*loss-.47*ease(t,41.55,45.89),
      .009+.051*window-.193*loss-.198*notice-.22*ease(t,39.83,43.5),.083*spare+.017*sin(t*2));
    vane.glance(.61*window-.27*ease(t,40.1,43.31),-.03-.36*notice);
    if(speaker!=='tessaly')vane.speak(loss>.21?'sad':spare>.46?'warm':'stern',0,
      (t+.88)%3.83<.13||loss>.94);
    let eye:V3,aim:V3,lens:number;
    const v=ease(t,0,4.72);
    if(t<4.38){
      eye=[392-94*v,87+33*v,38+29*v];aim=[0,74,-27-71*v];lens=33.8;
    }else if(t<8.01||t>=21.27&&t<25.91||t>=30.99&&t<34.52||t>=42.03&&t<44.72){
      const a=ease(t,t<9?4.21:t<28?21.03:t<36?30.74:41.73,t<9?8.56:t<28?26.38:t<36?34.82:45.21);
      const ask=t>21&&t<26;
      eye=[76-28*a,111+8*a,-82+31*a];aim=[2,108.6+.91*deflect(t)-(ask?4:0),k.root.position.z-8];
      lens=ask?28.92:t<9?21.54:18.93;
    }else if(t<12.3||t>=25.91&&t<30.99||t>=34.52&&t<39.63){
      const a=ease(t,t<15?7.74:t<33?25.45:34.11,t<15?13.25:t<33?31.5:40.16);
      const remember=t>34.51;
      eye=[(remember?1:.91)*(71-19*a),98+13*a,-105-19*a];
      aim=[1,107.96+2.18*a-1.99*notice,-211];lens=remember?19.27:20.88;
    }else if(t<21.27){
      const a=ease(t,17.06,21.71);
      eye=[97-48*a,116-11*a,-141+18*a];aim=[5,111.68-1.18*a,-208];lens=20.61;
    }else if(t<42.03){
      const a=ease(t,39.39,42.24);
      eye=[-43+24*a,95-12*a,-43+14*a];aim=[-8,68.49,26];lens=21.6-1.44*a;
    }else{
      const a=ease(t,44.41,46.71);
      eye=[157+94*a,79-18*a,174+89*a];aim=[0,86-9*a,-107-35*a];lens=31.07;
    }
    s.cam(eye,eye,aim,aim,lens);
  });
}
function deflect(t:number){return .5*sin(2*t)-pulse(t,25.8,.46);}
