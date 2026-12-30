/** The closing montage. All positions, including foreground lights and
 * interceptor paths, are functions of the local clock so cuts can be scrubbed. */
import * as THREE from 'three';
import { ALL_CREWS, recovered, wingRank } from '../../sim/support.ts';
import { sisters } from './sisters.ts';
import { orange } from './mess.ts';
import { logbook } from './logbook.ts';
import { earthlight } from './groundStation.ts';
import { lookout } from './lookout.ts';
import type { FilmSet } from './stages.ts';
import { glowTexture } from './toon.ts';
import { milkyWay } from './universe.ts';
import { cosmos } from './orbit.ts';
import { orihime } from './ships.ts';
import { interceptor } from './kite.ts';
import { ledger, receiverLamp, windowLamp, endTitle } from './station.ts';

const { sin, cos } = Math;

function light(s: FilmSet) {
  s.gate = 16/9;
  return s.light('#ffe5b7', 1.93, '#8a9de4', '#6a5079', 1.2, [.62,.61,-.34],
    {rim:'#ffe8a9', shade:'#2a2466', warm:'#ffcf95', reach:1200});
}

function outbound(s: FilmSet) {
  milkyWay(cosmos(light(s)),.73,.35,.6,.32,.26);
  const ship = s.craft(orihime(), 0, 0, 0, -.37, 1.45, {thrust:1});
  s.tick(({t,k}) => {
    ship.position.set(-145 + t * 36, 9*sin(t*.58)-30, 90-t*34);
    ship.rotation.set(.06*cos(.51*t), -.58+.46*k,.041+.07*k);
  });
  s.drift(260,[1500,770,900],5.5,'#d6daff',[-64,-7,31]);
  s.cam([156,27,453], [-230,175,794], [-8,2,0],[55,17,0],35);
}

function honourFlight(s: FilmSet) {
  milkyWay(cosmos(light(s)),.34,.44,.79,.37,.26);
  const ship = s.craft(orihime(), 0, 0, 0, .41, 1.2);
  s.tick(({t})=>ship.position.set(-115+21*t,54+5*t,-330-8*t));
  const n = recovered(s.records ?? {});
  const rank = wingRank(n);
  // Even on a voyage with no rescues the ship's own scout makes the crossing.
  // With more people on the wing additional pairs join the salute.
  const pairs = Math.ceil(rank/2);
  for (let i = -pairs; i <= pairs; i++) {
    const craft = interceptor(n === ALL_CREWS);
    const g = s.add(craft.root,0,0,0,0,.98);
    s.own(craft);
    s.tick(({t}) => {
      const u = t - 2.94 - .55*Math.abs(i);
      const bank = THREE.MathUtils.smoothstep(u, -1.6, 1.8);
      const side = Math.sign(i);
      g.position.set(-53 + u*134, -19 + i*39 + 4*u + bank*(31+6*i), 178 - u*52 - Math.abs(i)*45);
      g.rotation.set((.44+side*.17)*cos(.86*u) - .27 + bank*side*.43, .40+.24*bank, .045+bank*(.08+side*.12));
      craft.set(t+.1*i,.68 + bank*.19);
    });
  }
  s.drift(180,[1660,880,1060],5,'#c7daff',[-170,0,70]);
  s.cam([-35,92,864],[152,-112,702],[-174,-40,30],[82,32,-90],40);
}

function lonelyStar(s: FilmSet) {
  const sky = cosmos(light(s));
  milkyWay(sky,.57,.355,.44,.34,.28);
  const ship = s.craft(orihime(),0,0,0,1.11,1);
  const gleam = s.glow('#ffede1',125,0,0,0,0);
  const streak = s.add(new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('dot'),
    color:'#ffc890', transparent:true, blending:THREE.AdditiveBlending, depthWrite:false})));
  s.tick(({k,t})=>{
    const u=k*k;
    ship.position.set(-112+183*k, 45 + 32*k+120*u, 190-447*t-4200*u);
    ship.rotation.set(-.1*k, 1.25+.29*k,.045);
    const flash = Math.exp(-(((t-3.88)/.61)**2));
    gleam.position.copy(ship.position);
    streak.position.copy(ship.position);
    gleam.scale.setScalar(440+1000*flash);
    streak.scale.set(2700*flash,26,1);
    gleam.material.opacity = flash;
    streak.material.opacity = .94*flash;
  });
  endTitle(s);
  s.cam([0,10,788],[0,15,1020],[0,6,0],[0,6,0],34);
}

export const ending = {
  receiverLamp, windowLamp, ledger, outbound, honourFlight, lonelyStar,
  sisters, orange, logbook, earthlight, lookout,
};
