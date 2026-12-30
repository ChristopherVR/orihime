/** After the Nightforge duel. The court is in world scale. Both reaching
 * hands are articulated props with a cuff pivot and their own finger curl. */
import * as THREE from 'three';
import { PIER } from '../../story/nightforge.ts';
import { portcullis } from './counterweight.ts';
import { berth } from './throughLocks.ts';
import { sluice } from './sluice.ts';
import { brokenSabre } from './brokenSabre.ts';
import { valveHands } from './valveHands.ts';
import { pierCamera } from './pierCamera.ts';
import { highWater } from './highWater.ts';
import { courtDeck } from './courtDeck.ts';
import { loomCourt } from './foundry.ts';
import { COURT } from './steel.ts';
import { surrender } from './surrender.ts';
import { contact, ease, focus, pulse, vec } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import { dice } from './toon.ts';

const { PI,cos,sin }=Math;
const ink='#261629';
export function swordCourt(s:FilmSet,open:boolean) {
  const court=loomCourt(open);
  s.scene.add(court.root);
  s.annex.push(()=>{
    // These materials and baked meshes are shared with the playable stage.
    court.root.removeFromParent();
    court.root.traverse(o=>{ if (o instanceof THREE.Sprite) o.material.dispose(); });
  });
  s.tick(({t})=>court.tick(t*.67));
  courtDeck(s,open);
  s.scene.fog=new THREE.Fog(open?'#321b39':'#731d31',340,open?950:1320);
  s.scene.background=new THREE.Color(open?'#120f28':'#461426');
  s.drift(490,[872,293,762],2.86,'#ffa04c',[11,24,-5],116);
  s.drift(132,[617,329,473],1.58,'#fff9c5',[-7,19,-8],120);
  for(let i=-6;i<=6;i++) s.glow('#ff5c25',723,open?.16:.31,i*172,150,-954,1.12+i*.1);
}

function wreck(s:FilmSet) {
  swordCourt(s,true);
  const d=dice(944);
  s.make('fallen truss',k=>{
    for(let i=0;i<64;i++){
      const a=d()*2*PI,r=85+450*d(),x=r*cos(a),z=r*sin(a),h=1.1+8*d();
      k.box(h*(.65+d()),h,h*(.55+2*d()),i%5?'#351d37':'#8a493c',{at:[x,h*.28,z],rot:[d()*.61,a,d()*.43],r:.3});
      if(i%3===0) k.box(3*h,1,h*.5,'#ff8536',{at:[x,h*.18,z+2*h],glow:.86,rot:[0,a,0],r:0});
    }
  });
  const scatter=s.add(new THREE.Group(),0,0,0);
  contact(s,scatter,-35,2,46,26);
  contact(s,scatter,47,0,31,21);
  const embers:THREE.Group[]=[];
  for(let i=0;i<43;i++){
    const ember=s.make('roof slag '+i%4,k=>{
      const l=1+3.5*d();
      k.box(l,3*l,1.3*l,ink,{rot:[0,0,.03],r:.3});
      k.box(l*.75,l*.44,l*1.31,'#ff913b',{at:[.12,-l,0],glow:1.5,r:.12});
    });
    ember.position.set(400*d()-200,450,-214*d()-47);
    embers.push(ember);
  }
  s.jolt(PIER.steel,.12).jolt(PIER.raised,.106).jolt(135.63,.27).jolt(PIER.pawl,.19).jolt(PIER.break,.68)
    .jolt(162.72,.123).jolt(PIER.fire+.17,.29).jolt(222.71,.59).jolt(225.12,.36);
  s.tick(({t})=>{
    embers.forEach((piece,i)=>{
      const time=t-(i<9?135.68:i<20?144.03:i<29?220.54:222.56)-(i%9)*.179;
      piece.visible=time>=0;
      if(!piece.visible) return;
      const h=9+(i%4);
      piece.position.y=Math.max(h,171+9*(i%7)-441*time*time);
      piece.rotation.z=.94*i+Math.min(.55,time)*6;
      piece.rotation.x=.86+Math.min(.55,time)*2.66;
    });
  });
  return scatter;
}

export function theOffer(s:FilmSet) {
  s.gate=16/9;
  s.light('#ffdfa8',1.68,'#9fb4fe','#4e2656',.91,[.56,.65,.57],{rim:'#81d0ff',shade:'#23163c',warm:'#ffb767',reach:284});
  s.para=.21;
  const ground=wreck(s),gate=portcullis(s);
  berth(s);
  const valve=sluice(s);
  const vane=s.actor('tessaly',COURT.x,0,COURT.yaw,'brace',{cape:'#d8406e'});
  const kaito=s.actor('kaito',47,2,-PI+.16,'brace',{scarf:'#c9293a'});
  vane.restMood='sad';
  kaito.restMood='stern';
  s.reactions.push([kaito,'sad'],[kaito,'stern'],[vane,'sad'],[vane,'warm'],[vane,'stern'],[vane,'shock'],[vane,'calm']);
  const weapon=surrender(s,vane);
  const blade=brokenSabre(s,kaito);
  const hands=valveHands(s,vane,kaito);
  const storm=highWater(s,vane);
  const props=[ground,vane.root,kaito.root,...weapon.props,...valve.props,...blade.props,...hands.props,...storm.props];
  focus(s,...props);
  s.insert!.aperture=.39;
  const close=[vane.root,...hands.props.slice(1),...storm.props];
  const reverse=[kaito.root,hands.props[0]!,...blade.props];
  const duet=[vane.root,kaito.root,...hands.props,...blade.props,valve.pins];
  s.tick(({t,speaker,delivery})=>{
    const still=t<PIER.memoryIn;
    const active=t<PIER.run;
    const rise=ease(t,PIER.stand,PIER.raised);
    const start=ease(t,125.24,128.68);
    const turn=ease(t,128.63,131.55);
    const bend=pulse(t,135.84,.36)+1.4*pulse(t,144.19,.34);
    const strain=pulse(t,131.24,.96)+.84*bend+.24*sin(3.89*t)*turn;
    const heat=ease(t,PIER.launch,PIER.core);
    const home=ease(t,234.1,240.87);
    const peace=ease(t,165.47,170.3)-ease(t,175.7,180.74);
    const hear=ease(t,204.2,205.92)-ease(t,207.83,210.07);
    const reach=ease(t,158.5,161.34);
    const lean=ease(t,152.21,156.34)-ease(t,170.37,175.7);
    const inhale=.021*sin(t*2.63)+.017*cos(t*3.81);
    // Reflected blue from the open lock passes over her as she looks
    // away. In the last shot it comes from the ferry on her left.
    vane.skin.night.value=.33*ease(t,9.21,13.43)*(1-ease(t,109.22,114.37))
      +.126*pulse(t,122.5,2.14)+.25*pulse(t,205,1.74);
    const look=ease(t,3.82,6.52)-.54*ease(t,8.68,11.98)-.36*ease(t,13.44,15.12)
      +.89*ease(t,108.4,112.18)-.42*ease(t,112.17,115.73)+.49*ease(t,117.09,119.37);
    const sink=2+3.98*start+2.5*strain+3*heat-3.73*home;
    const leanOn=.12+.138*start+.058*reach+.051*strain+.115*heat-.128*home+.57*inhale;
    const shoulder=.16+.055*start+.15*reach-.074*heat;
    if(rise<1) {
      const bow=.371-.158*look+inhale+.23*pulse(t,123.79,.51);
      vane.skin.sway.value.set(5.67+.78*sin(2.2*t),2.79+.683*cos(2.84*t));
      if(rise===0)vane.kneel(bow,.12,0);
      else vane.standFromKnee(rise,bow,sink,leanOn,shoulder);
      // Her eyes move first, before the sound of the catch. He follows.
      const glance=ease(t,123.22,123.46)-ease(t,124.43,125.39);
      const lid=ease(t,123.44,124.09)-ease(t,124.72,125.52);
      vane.holdDirection(.171+.021*look-.084*pulse(t,12.77,1.61)+.373*lid,
        -.316+.596*look-.127*pulse(t,114.48,1.63)+.018*sin(t*3.13)-.301*rise-.574*lid,
        (-.085+.116*pulse(t,119.6,3.27))*(1-rise));
      vane.glance(.212*look-.28*pulse(t,11.54,1.59)+.48*glance,
        -.26+.48*look+.13*ease(t,14,14.77)-.813*glance-.32*rise);
    } else {
      vane.bendKnees(sink,leanOn,shoulder);
    }
    vane.wind=.22+.08*sin(3.14*t)+turn*.13+heat*(1.21+.53*sin(6.39*t));
    kaito.wind=.31+.12*sin(1.62*t)+.16*turn;
    const go=ease(t,184.51,186.83);
    const launch=Math.max(0,t-186.83);
    const run=Math.min(2,launch)*218*(1-Math.exp(-2.41*launch));
    const facing=-PI+.16-1.73*go;
    kaito.root.rotation.y=facing;
    kaito.root.position.set(47+6*go,0,2-run);
    kaito.root.visible=active;
    const high=pulse(t,139.63,.61);
    if(launch>0)kaito.sprint(run/108,108,.37);
    else kaito.bendKnees(2.67+2.75*start+2.67*strain+2.8*lean-4.75*high,
      .106+.232*start+.078*lean+.03*strain-.081*high-.217*go+.011*sin(2.77*t),-.08-.161*start+.148*go);
    const eyes=vane.eyes(vec(0,0,0));
    const his=kaito.eyes(vec(0,0,0));
    const handle=vec(0,85,10);
    const broken=vec(13.3,69.7,-27.5);
    const inspect=ease(t,127.33,128.81)-ease(t,144.6,146.8);
    const down=ease(t,159.92,161.74)-ease(t,163.3,165.67);
    const attempt=ease(t,134.49,136.7)-ease(t,144.12,146.7);
    if(active){
      const check=pulse(t,7.06,.511)+.63*pulse(t,125.65,.31);
      const avert=pulse(t,113.29,1.64)+.48*pulse(t,151.49,1.07);
      const aim=eyes.clone().lerp(handle,inspect+down).lerp(broken,attempt);
      const follow=ease(t,123.94,124.61)-ease(t,125.14,126.09);
      if(follow>0)aim.lerp(vec(0,80*rise,-32),.641*follow);
      aim.y+=15*pulse(t,142.94,.935)-27*avert-15*pulse(t,178.94,1.4);
      if(go>0)kaito.holdDirection(-.16-.52*sin(PI*go),-.088-.14*sin(PI*go),.017);
      else kaito.lookAtPoint(aim,.017*sin(2.39*t)-.098*check+.133*(inspect+down)-.064*peace);
      const close=pulse(t,178.03,.73);
      if(speaker!=='kaito'||delivery===1)kaito.speak(still?'stern':'sad',0,(t+.69)%4.87<.132||close>.86);
    }
    if(rise===1) {
      const look=ease(t,125.87,128.03)-ease(t,144.77,146.38)+.41*pulse(t,152.92,1.06);
      const ferry=ease(t,186.15,188.1);
      const aim=his.clone().lerp(handle,look).lerp(broken,attempt).lerp(handle,down);
      aim.lerp(vec(35,104,-58),ferry);
      if(heat>0)aim.lerp(vec(25,58,-15),heat);
      aim.lerp(vec(68,129,-27),home);
      if(ferry>0) {
        vane.holdDirection(.24+.66*ferry-.32*heat-.344*home,
          .07-.266*hear-.41*heat+.416*home+inhale,.008+.117*home);
        vane.glance(-.08-.11*hear-.24*home,-.22*hear+.36*home-.13*ease(t,240.5,242.4));
      }
      else {
        vane.lookAtPoint(aim,-.054*peace+.18*(look+down)+.015*sin(3.4*t)-.08*bend);
        if(t>=164.27 && t<183.08) {
          const admit=ease(t,168.74,170.46)-ease(t,173.17,175.68);
          const part=ease(t,178.6,180.84);
          vane.holdDirection(.217+.053*admit+.043*part,-.051-.112*admit+.069*part+inhale,.143-.111*admit);
          vane.glance(-.04+.16*admit,-.083-.26*admit+.14*part);
        }
      }
    }
    if(speaker!=='tessaly'||delivery===1) {
      const blink=(t+.91)%4.38<.121||pulse(t,10.59,.5)>.67||pulse(t,114.42,.51)>.53
        ||pulse(t,163.74,.5)>.68||pulse(t,206.39,1.32)>.54||pulse(t,224.32,.96)>.72||t>241.91;
      vane.speak(home>.91?'calm':peace>.48||hear>.81||home>.62?'warm':(t>127 && t<157 || heat>0 && home<.36)?'stern':'sad',0,blink);
    }
    const {left,right}=valve.pose(t);
    gate(.42*ease(t,132.1,136.2)+.41*ease(t,184.57,187.33));
    weapon.pose(t);
    for(const o of blade.props)o.visible=active;
    if(active)blade.pose(t,run/108);
    hands.pose(t,left,right);
    storm.pose(t);
    const shot=pierCamera(s,t);
    s.insert!.subjects=t>=160.46 && t<183.08?duet:shot==='vane'?close:shot==='kaito'?reverse:props;
  });
}
