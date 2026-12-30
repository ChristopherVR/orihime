/** Juno's station, with the two headset cups and the lever wired to the chair. */
import { brakeWrist, clench } from './counterweight.ts';
import { reliefDesk, routeLever } from './reliefDesk.ts';
import { at, brass, frontOf, vec } from './lastWatch.ts';
import { monitor } from './sisters.ts';
import type { FilmSet } from './stages.ts';

export function relayPost(s:FilmSet){
  const white='#f2e3d5';
  const j=s.actor('juno',-22,123,frontOf-.17,'brace',{onAir:true});
  const desk=s.make('Relief band',reliefDesk);
  const cup=s.make('Cloud monitor',monitor);
  const pilot=s.make('Channel rail glove',q=>clench(q,white,'#2e7973',brass));
  pilot.position.set(-6.74,83,155);
  pilot.rotation.set(0,frontOf,.03,'YZX');
  const key=s.make('Route to chair',routeLever,-40,80,144);
  const control=s.make('Relay glove',q=>clench(q,white,'#2e7973',brass,-1),.1,7,0,frontOf);
  key.add(control);
  const light=s.glow('#58ffe3',24,1,-28,96,165);
  const glow=s.glow('#ffa54c',38,.31,-40,85,146);
  function patch(relay:number){
    key.rotation.x=-.46+.94*relay;
    j.reachFrom('L',at(pilot,...brakeWrist),vec(-3.3,76,118));
    j.reachFrom('R',at(control,...brakeWrist),vec(-44,76,111));
    cup.position.copy(j.eyes(vec(0,0,0)));
    j.headRotation(cup.quaternion);
    glow.material.opacity=.1+.51*relay;
  }
  return {j,light,glow,patch,subjects:[desk,cup,pilot,key,light,glow]};
}
