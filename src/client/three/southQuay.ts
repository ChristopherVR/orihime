import { pier, soundings } from './lastFerry.ts';
import { brass, contact, ease, focus, ink, pulse } from './lastWatch.ts';
import { planks, SEAT } from './passageBoat.ts';
import { correspondence, place, turn } from './reading.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

const {PI,sin,cos}=Math;
const reach=place-2.21;
function bench(s:FilmSet){
  const oak='#89432e';
  const seat=s.make('Bench at South Quay',k=>{
    for(let j=0;j<4;j++){
      const x=-14+9.36*j;
      k.box(9.21,3.4,109,j%2?'#804132':'#a75434',{at:[x,SEAT-1.7,0],r:.49});
      for(const side of [-1,1])k.tube(.82,.91,.24,brass,{at:[x,SEAT,42*side],n:8});
    }
    for(const z of [-42,42]){
      k.box(37,4.12,6,ink,{at:[0,SEAT-5.441,z]});
      for(const d of [-1,1]){
        k.box(5.84,22,6.28,oak,{at:[d*13,11,z],rot:[0,0,d*.091]});
        k.box(7.7,5,7.4,ink,{at:[d*14,2.52,z]});
        k.limb([d*14,3,z],[0,24,z],1.3,1.45,brass,{n:5});
      }
    }
    k.box(8,6,88,oak,{at:[0,18.33,0]});
  },0,0,0,-PI/2);
  const surface=planks(s,false);
  surface.position.y=SEAT+.041;
  seat.add(surface);
  for(const side of [-1,1])contact(s,seat,0,42*side,26,8);
  contact(s,seat,0,0,25,65);
  contact(s,seat,-3,-11.69,21,24,SEAT+.116);
  return seat;
}

/** The hand crosses a cut between two worlds, the camera keeping the
 * same side of the wrist and the same diagonal across the bench. */
export function seaLetter(s:FilmSet){
  soundings(s,'quay');
  const deck=pier(s,false),seat=bench(s);
  const f=s.actor('kaito',11.69,0,PI/2,'sit',{scarf:'#c62c33'});
  f.root.position.y=SEAT-29.33*f.root.scale.x;
  f.root.name='Reader';
  const mail=correspondence(s,f);
  // In Kaito's own view the camera is inside the collar. Keep the
  // forearms, hands, paper and lap. The high collar is behind the eye.
  const collar=f.root.getObjectByName('Chest')!.children.filter(o=>!o.name.startsWith('Upper arm.'));
  for(const side of ['L','R']){
    const arm=f.root.getObjectByName('Upper arm.'+side)!;
    collar.push(...arm.children.filter(o=>!o.name.startsWith('Forearm.')));
  }
  for(const feel of ['sad','warm','calm'] as const)s.reactions.push([f,feel]);
  focus(s,...deck,seat,f.root,...mail.props);
  s.lights.sun.castShadow=false;
  s.para=.19;
  s.gate=16/9;
  s.tick(({t})=>{
    const read=ease(t,1.17,3.67);
    const smile=ease(t,8.82,10.46)-ease(t,16.34,18.57);
    const stack=ease(t,turn-.51,turn+1.03)-ease(t,turn+2.28,turn+3.48);
    const look=ease(t,place+.72,place+2.56);
    const across=ease(t,place+4.49,place+8.61);
    const linger=ease(t,reach-.84,place+.07);
    const arm=ease(t,reach-.17,place-.1);
    const sit=ease(t,place+.39,place+5.51);
    const laugh=pulse(t,15.97,.16)+.63*pulse(t,16.26,.22);
    const breath=.48*sin(t*1.87)+.34*sin(t*.87+.26);
    f.wind=.41+.29*sin(t*1.8)+.117*cos(t*.674);
    f.leanTowards(.036-.068*stack+.209*linger-.16*across,
      .146+.036*read+.016*breath+.038*laugh+.013*linger-.112*sit,
      .017-.017*stack-.336*arm);
    const closed=pulse(t,4.13,.131)+pulse(t,8.69,.129)+pulse(t,10.98,.162)+pulse(t,16.11,.322)+
      pulse(t,18.46,.176)+pulse(t,23.57,.122)+pulse(t,25.56,.506)+pulse(t,30.13,.172)+pulse(t,36.82,.21);
    f.holdDirection(.03+.061*read+.19*stack+.824*linger-.216*look-.531*across+.032*breath,
      -.728+.24*read-.034*smile-.086*laugh-.195*linger+.315*look+.432*across+.015*sin(t*2.37),
      -.037-.087*smile+.142*linger-.088*across);
    f.glance(.226*sin(t*3.14)*(1-linger)+.37*linger-.47*across,-.45+.12*smile+.46*across);
    // We hear him reading in his head.
    f.speak(smile>.4||t>30.48?'warm':t>17.1?'sad':'calm',0,closed>.56);
    mail.pose(t);
    const subjective=t>=4.32&&t<8.84||t>=12.61&&t<17.22;
    for(const piece of collar)piece.visible=!subjective;
    if(!subjective)f.seaBreeze(t,f.wind);
    s.camera.near=subjective?19:3;
    s.insert!.aperture=subjective?.161:.228;
    let eye:V3,aim:V3,lens:number;
    if(t<4.32){
      const a=ease(t,-1.13,5.24);
      eye=[89-21*a,119-22*a,298-118*a];aim=[-32+13*a,87,-72];lens=37.9;
    }else if(t<8.84){
      const a=ease(t,3.94,9.54);
      eye=[17-4*a,91-4*a,11+3*a];aim=[10.8,61.087-1.4*a,-31.11];lens=38.11;
    }else if(t<12.61){
      const a=ease(t,8.02,13.09);
      eye=[-61+19*a,78-6*a,-81+11*a];aim=[12,85-1*a,-11];lens=22.17;
    }else if(t<17.22){
      const a=ease(t,12.68,16.14);
      eye=[14-17*a,88-3*a,13-3*a];aim=[10.26-11*a,61+1.87*a,-29.81];lens=40.41-6.13*a;
    }else if(t<22.49){
      const a=ease(t,17.04,22.93);
      eye=[-42-6*a,107-29*a,-97+17*a];aim=[-4-19.51*a,47-13.72*a,-15];lens=30.4-6.81*a;
    }else if(t<30.57){
      const a=ease(t,21.92,31.42);
      eye=[-59-22*a,98-28*a,-91+38*a];aim=[1.8+2.8*a,86+2.7*a,-6];lens=23.7-3.91*a;
    }else{
      const a=ease(t,28.04,43.07);
      eye=[48+36*a,92+98*a,201+308*a];aim=[-13-41*a,89+37*a,-130];lens=34.9+3.71*a;
    }
    s.cam(eye,eye,aim,aim,lens);
  });
}
