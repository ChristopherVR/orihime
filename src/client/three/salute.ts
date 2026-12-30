import { Group } from 'three';
import { CHALLENGE } from '../../story/nightforge.ts';
import { onGuard } from './parley.ts';
import { swordCourt } from './offer.ts';
import { contact, ease, focus, pulse, vec } from './lastWatch.ts';
import { saluteSteel } from './swordplay.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

const { PI, sin } = Math;
const { lift, salute, signal, flick, control } = CHALLENGE;
function stance(t:number) {
  return saluteSteel(
    ease(t,lift,salute),ease(t,signal-.51,signal+.27)-ease(t,6.94,7.71),
    ease(t,9.77,10.99),ease(t,flick-.17,flick+.11),ease(t,11.54,12.28),
    .014*sin(2.42*t)+.039*pulse(t,6.24,.22)
  );
}

function camera(s:FilmSet,t:number) {
  let eye:V3,at:V3,fov:number;
  s.roll=0;
  s.insert!.cut=t<1.63 ? 1.63 : 0;
  if (t<1.63) {
    const k=ease(t,-1,3);
    eye=[261-103*k,69-27*k,286-111*k];
    at=[0,75,-148]; fov=29.63;
  } else if (t<3.94) {
    const k=ease(t,1.12,4.52);
    eye=[79-31*k,108+5*k,-117-12*k];
    at=[2,109,-214]; fov=19.7;
  } else if (t<5.45) {
    const k=ease(t,3.24,6.11);
    eye=[-147+173*k,41+43*k,-11-63*k];
    at=[-7,83+23*k,-213]; fov=37.4;
  } else if (t<7.29) {
    const k=ease(t,5.21,7.75);
    eye=[47-9*k,115+2*k,-64+15*k];
    at=[1,110-2*k,33]; fov=21.7;
    s.roll=.046-.036*k;
  } else if (t<10.56){
    const k=ease(t,6.91,11.17);
    eye=[62-47*k,111-5*k,-122-31*k];
    at=[0,111.1,-211]; fov=19.7;
  } else {
    const k=ease(t,10.35,control);
    eye=[-100-19*k,47+67*k,14+261*k];
    at=[0,87-11*k,-208]; fov=25.7;
  }
  s.cam(eye,eye,at,at,fov);
}

/** Stand on the same tile as at the beginning of the encounter. The
 * second blade is a feint. It precedes the real attack in the same way
 * as her second-phase parry check. */
export function bladeSalute(s:FilmSet) {
  s.light('#ffe3ac',1.84,'#b7b6ff','#ad3f47',1.17,[.36,.71,.64],
    {rim:'#ff9349',shade:'#402155',warm:'#ff8840',reach:368});
  swordCourt(s,false);
  const vane=s.actor('tessaly',0,-220,-PI/2,'brace',{arm:'twin',cape:'#d8406e'},0,stance);
  vane.restMood='stern';
  s.reactions.push([vane,'shout'],[vane,'warm']);
  const floor=s.add(new Group(),0,0,-220);
  contact(s,floor,0,0,46,23);
  const hilt=vane.root.getObjectByName('Grip.R')!;
  const shine=s.glow('#ffe7c2',66,.62,0,0,0);
  const line=s.glow('#fff7e7',114,1.71,0,0,0);
  const tip=vec(0,0,0);
  const {props}=onGuard(s,true);
  focus(s,vane.root,shine,line,floor,...props);
  s.insert!.aperture=.42;
  s.jolt(flick+.05,.31).rays(flick-.16,.32,.22);
  s.tick(({t,speaker})=>{
    const sizeUp=ease(t,.55,2.47);
    const beckon=pulse(t,6.26,.46);
    const smile=ease(t,7.21,8.09)-ease(t,10.05,10.74);
    const thrust=pulse(t,11.34,.18);
    vane.holdDirection(-.44+.414*sizeUp+.067*smile-.072*thrust,
      -.21+.22*sizeUp-.094*pulse(t,3.63,.44)+.082*beckon-.038*thrust+.013*sin(t*3.5),
      .042-.166*pulse(t,3.36,.71)+.074*smile-.033*thrust);
    vane.glance(-.18+.19*sizeUp-.13*smile,-.15+.076*sizeUp-.11*beckon);
    if (speaker!=='tessaly' && t>7.29 && t<10.61) vane.speak('warm',0,t<7.41);
    const u=ease(t,4.33,5.14);
    vane.tip.getWorldPosition(tip);
    const hot=pulse(t,4.79,.121);
    shine.visible=line.visible=hot>.01;
    if (shine.visible) {
      shine.position.lerpVectors(hilt.getWorldPosition(shine.position),tip,.15+.86*u);
      shine.position.z+=5;
      line.position.copy(shine.position);
      shine.material.opacity=.69*hot;
      line.material.opacity=1.46*hot;
      line.scale.set(128*hot,3.74,1);
      line.material.rotation=.075;
    }
    camera(s,t);
  });
}
