/** The relief band on the forward deck. All the hand, cable, operator,
 * lighting and lens cues use the clock of the same radio performance. */
import { KEY_DEPTH } from './commandChair.ts';
import { ORDERS, WATCH } from '../../story/reef.ts';
import { relayPost } from './relay.ts';
import { helm } from './quarterdeck.ts';
import { ease, focus, frontOf, pulse } from './lastWatch.ts';
import type { Beat, FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

const {sin}=Math;

function lens(s:FilmSet,eye:V3,aim:V3,fov=26) {
  s.cam(eye,eye,aim,aim,fov);
}

function broadcast(s:FilmSet,after:boolean,recover=false) {
  const {m,shot,comms,subjects}=helm(s);
  const {j,light,glow,patch,subjects:radio}=relayPost(s);
  const k=s.actor('kaito',-71,8,frontOf+.29,'brace');
  k.root.visible=!after;
  focus(s,k.root,j.root,...subjects,...radio);
  for(const [f,feels] of [[j,['sad','shock','stern','shout']],[k,['shock','stern','shout']]] as const)
    for(const feel of feels)s.reactions.push([f,feel]);
  if(recover) {
    s.jolt(.16,.44);
    s.light('#ffd1ab',1.83,'#a296f3','#512f48',1.18,[.69,.61,.31],
      {rim:'#ff7537',shade:'#312046',warm:'#db5745',reach:352});
  }
  s.tick((b:Beat)=>{
    const t=b.t+(after?ORDERS.log:recover?WATCH.recover:WATCH.desk);
    const heard=after ? 0 : pulse(t,WATCH.hail,.24)+pulse(t,WATCH.second,.22)+pulse(t,WATCH.chorus,.29)+pulse(t,WATCH.reply,.27);
    const live=after?ease(t,ORDERS.touch,ORDERS.live)-ease(t,ORDERS.off,41.16):0;
    const command=after?0:ease(t,66.86,67.6);
    const relay=after?ease(t,ORDERS.patch-.41,ORDERS.patch)-ease(t,42.67,43.4):0;
    const listen=after ? ease(t,14.04,15.78)-ease(t,18.44,20.83)+ease(t,26.88,27.39)-ease(t,27.4,27.97)+ease(t,50.76,53.31)
      : ease(t,19.74,21.12)-ease(t,25.76,27.14)+ease(t,54.89,56.08)-ease(t,62.52,63.69);
    const wince=after?pulse(t,23.8,.6):pulse(t,63.69,.19);
    const towards=after ? 1-ease(t,26.91,28.54)+ease(t,50.96,53.44)
      : ease(t,20.72,23.94)-ease(t,26.11,27.18)+ease(t,52.01,52.96)-ease(t,62.34,63.83);
    const glance=after?pulse(t,28.04,.41):0;
    j.leanTowards(-.31*listen+.027*sin(t*1.71),.14-.08*listen+.008*sin(t*3.08)+.027*heard-.13*command,-.057*listen);
    j.holdDirection(-1.14*listen+.11*command+.036*sin(t*1.93)-.44*glance,
        (after?-.28+.39*listen:-.13+.25*listen+.19*command)-.114*wince-.32*glance,.069*listen+.064*heard);
    j.glance(-.83*listen-.29*heard+.23*command,after?-.27+.42*listen:-.16+.13*listen+.17*command);
    const closed=after?pulse(t,23.8,.48)+pulse(t,40.48,.56):pulse(t,18.07,.077)+pulse(t,63.71,.11);
    if(b.speaker!=='juno')j.speak(after?'sad':t<14.29?'stern':'shock',0,closed>.43||pulse(t,18.49,.109)>.42);
    m.leanTowards(-.068*towards,.084+.044*live+.176*command,-.028*towards);
    m.holdDirection(.25*(1-towards)-.1*pulse(t,29.74,.81),.016-.052*towards-.033*live-.39*pulse(t,29.86,.97)+.13*command,
      .04*towards+.069*live+.026*sin(t*1.72));
    m.glance(.27-.26*towards-.27*live,-.056-.154*live+.13*command-.53*pulse(t,29.88,.93));
    if(b.speaker!=='maro')m.speak(after?'sad':'stern',0,pulse(t,23.92,.24)>.44||pulse(t,28.19,.158)>.46||pulse(t,40.19,.23)>.48);
    k.holdDirection(.15-.22*ease(t,45,46)-.74*ease(t,63.5,64.91),.07-.16*ease(t,47,49),.036);
    if(b.speaker!=='kaito')k.speak(after?'sad':'stern',0,pulse(t,47.61,.09)>.38);
    if(recover){
      const steady=ease(b.t,0,1.04),turn=ease(b.t,.2,1.19);
      m.leanTowards(-.13+.18*steady,.26-.16*steady,.12-.17*steady);
      m.holdDirection(-.29+.89*turn,-.28+.37*steady-.068*pulse(b.t,1.67,.35),-.12+.15*steady);
      m.glance(-.28+.89*ease(b.t,.06,.73),-.24+.42*steady);
      j.bendKnees(5-2*steady,.21-.11*steady,.09);
      j.holdDirection(-.39*turn,-.25+.18*steady,.061);
      k.holdDirection(.25+.27*steady,-.21+.26*steady,.09);
      light.material.color.set('#ff5827');
    }
    patch(relay);
    comms(t,after?'mirage':'engineering',b.speaker==='maro'?b.mouth:0);
    light.material.opacity=.12+.71*heard;
    if(recover){
      // Keep both hand and face in the gate until the key has latched.
      const u=.12*ease(b.t,-.22,1.4)+.88*ease(b.t,.7,2.64);
      const flash=.5+.5*sin(5.34*t);
      s.lights.sun.intensity=1.54+.42*flash;
      glow.material.opacity=.32+.25*flash;
      light.material.opacity=.59+.38*flash;
      s.roll=.05*(1-u);
      shot([-67+57*u,73+12*u,169-64*u],[1+4*u,76+11*u,8],30.3-2*u);
    } else if(after){
      if(t<10.18) {
        const u=ease(t,6,10);
        lens(s,[102-37*u,117+8*u,270-34*u],[-63+19*u,102,124],27.85);
      } else if(t<15.47 || (t>18.11&&t<26.54)){
        const u=ease(t,10,26);
        lens(s,[-64-6*listen,115+3*u,215-12*u],[-27-4*listen,107.4+3*listen,124],25.9);
      } else if(t<27.96) {
        shot([-38+12*ease(t,14,26),83,106],[-2,87,7],25.89);
      } else if(t<28.96){
        lens(s,[-72,101,162],[-40,84,144],27.2);
      } else if(t<29.98){
        const u=ease(t,28.54,30.11);
        shot([-72+8*u,102-14*u,112-11*u],[-6,78-6*u,9],33.77);
      } else if(t<31.83){
        const u=ease(t,29.63,32.02);
        shot([-49+14*u,79+4*u,KEY_DEPTH+25-6*u],[-18,54,KEY_DEPTH-4+3*u],27.56);
      } else if(t<36.21) {
        const u=ease(t,31.67,36.47);
        shot([32+7*u,88-2*u,116-15*u],[-.61,84.6,10],24.48-1.37*u);
      } else if(t<ORDERS.horn) {
        const u=ease(t,36.17,41.55);
        shot([62+5*u,86,78-10*u],[.63,85.15,11],25.38);
      } else {
        const u=ease(t,52.36,ORDERS.glass);
        shot([-68+34*u,82+11*u,125+18*u],[-3,81-3*u,5],25.54);
      }
    } else if(t<24.08||t>=26&&t<32.42||t>=55.76&&t<58.93||t>=60.59&&t<64.66){
      const u=ease(t,16,20),close=t>19.84;
      if(close)lens(s,[-68-24*listen,119,209-17*listen],[-28-5*listen,107.32+5.3*listen,124],24.81);
      else lens(s,[116-28*u,115+7*u,279-25*u],[-66+4*u,101+4*u,113],25.43);
    } else if(t<35.04||t>52.3&&t<64.51||t>67.05){
      const shout=t>=58.93;
      if(shout)shot([29-53*command,80-12*command,106-27*command],[1+4*command,86,10],24.5+5*command);
      else shot([-67+23*ease(t,21,35),79,113],[0,85,9],25.18);
    } else {
      const u=ease(t,45.23,48.56);
      lens(s,[-38-12*u,118,81+9*u],[-73,111,17],27.3-.88*u);
    }
  });
}

export const surge=(s:FilmSet)=>broadcast(s,false,true);
export const reliefBand=(s:FilmSet)=>broadcast(s,false);
export const lastOrders=(s:FilmSet)=>broadcast(s,true);
