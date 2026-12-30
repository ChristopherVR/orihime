/** Vane's last trip across the bay. The camera crosses to the ice
 * only when the boy does. His scarf and the spare seat stay in frame
 * on opposite sides of the cut. */
import * as THREE from 'three';
import { NIGHT } from '../../story/nightforge.ts';
import { jawAt, lipAt } from '../visemes.ts';
import { blackTide } from './blackTide.ts';
import { duffle } from './duffle.ts';
import { familyGloves } from './grips.ts';
import { glove, keepPlace, imprint } from './keptPlace.ts';
import { siblings, young } from './lastFerry.ts';
import { at, brass, contact, ease, ink, lamp, pulse, vec } from './lastWatch.ts';
import { SEAT, hull, occupants, planks } from './passageBoat.ts';
import type { Figure3, FigureLook } from './people.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

const {PI,sin,cos,max}=Math;
const stern=NIGHT.promise+1.61;
const inside=NIGHT.aisle-.3;
const wool=familyGloves.daughter;
const iron='#16152a',steel='#343655';
const left:V3=[-1,45,-29],right:V3=[-1,45,29];

function benchScene(s:FilmSet,girl:Figure3,boy:Figure3) {
  const cloth=duffle(s),coat=cloth.coat;
  const take=glove(s,girl,'L',wool),fold=glove(s,girl,'R',wool);
  const give=glove(s,boy,'R',wool),raise=glove(s,boy,'L',wool);
  const spot=imprint(s);
  const props=[coat,take.hand,fold.hand,give.hand,raise.hand,spot];
  return {props,pose(t:number,bump:number){
    const shift=ease(t,54.74,58.15);
    const settle=ease(t,56.33,58.76);
    const up=ease(t,53.73,55.34)-settle;
    const listen=ease(t,49.31,51.78);
    const rescue=ease(t,55.83,57.11);
    const look=ease(t,56.73,59.38);
    const promise=pulse(t,62.01,.62);
    const miss=ease(t,65.39,68.94);
    const reach=ease(t,68.58,NIGHT.hand);
    const alone=ease(t,NIGHT.hand,75.14);
    const tremor=.16*sin(2.7*t)+.05*sin(t*6.3)-bump*.34;
    const back=ease(t,73.37,75.78);
    const still=ease(t,NIGHT.push,67.61);
    const gap=t>=stern;
    girl.root.position.set(136,SEAT-29.33*girl.root.scale.x,-5);
    girl.root.rotation.y=PI;
    girl.leanTowards(.37*look+.31*miss-.39*reach,.021+.13*listen+.1*up-.092*alone,-.024-.37*reach-.041*bump);
    girl.holdDirection(-.71+.92*listen+.216*rescue+.995*look+.092*miss-.786*reach+.227*alone+.318*back,
      .14-.067*listen-.33*up+.283*look-.139*still-.68*reach+.169*alone+.312*back+.017*sin(2*t),
      .026-.08*listen-.05*look+.063*reach);
    girl.glance(.02+.52*look-.62*reach+.21*alone+.38*back,.08-.41*up-.49*reach+.18*alone+.21*back);
    const blink=pulse(t,49.17,.126)+pulse(t,55.66,.14)+pulse(t,62.59,.112)+pulse(t,71.79,.132)+pulse(t,73.88,.164);
    girl.speak(t>63.39&&t<72.4?'shock':t>58.33||t<54?'sad':'calm',0,blink>.6);
    coat.position.set(121+1.7*settle-1.44*up,45.12+7.74*up-3.14*settle+tremor,30.5-35.1*shift);
    coat.rotation.set(.02+.112*up-.062*shift,.16-.33*shift+.04*sin(1.75*t),-.11+.146*settle);
    const meet=ease(t,55.97,57.22);
    cloth.pose(t,up,settle,rescue,meet*(1-ease(reach,0,.19)));
    const lap=at(coat,4.13,5.5+.433*up,8.24);
    const first=vec(126,39,4).lerp(vec(115,59.67,4),ease(t,54.86,56.12)).lerp(lap,meet);
    first.y+=.93*sin(PI*meet)+1.26*pulse(t,56.314,.347);
    const touch=ease(t,68.34,68.58);
    if(t<68.58)take.place(first,PI-.13*meet*(1-touch),.092-.006*meet-.041*up-.086*touch,.082+.036*touch+.117*(1-meet),.47,left,-.048*touch-.24*(1-meet));
    else keepPlace(take,lap,vec(130.67,SEAT+.041,18.97),reach,PI+1.026,[-1,45,-29+19*reach],spot);
    const corner=at(coat,4.36,5.04+1.72*up,-8.41);
    const other=vec(125,39,-13).lerp(vec(122,58.91,-12),ease(t,55.11,56.27)).lerp(corner,rescue);
    other.y+=2.77*sin(PI*rescue);
    fold.place(other,PI+.138-.34*(1-rescue),.009+.063*rescue-.016*up,.118+.097*(1-rescue),.46,right,.36*(1-rescue));
    // As she takes the weight, her palms follow the wool instead of
    // floating in the world frame when the boat rolls.
    const press=(hand:typeof fold,side:number,grip:number)=>{
      const wrist=at(coat,3.88,side<0?5.72:5.65,8.31*side);
      const q=coat.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-.02*side,PI-.039*side,-.103,'YZX')));
      const from=hand.hand.quaternion.clone();
      hand.wrist(hand.hand.position.clone().lerp(wrist,grip),PI,0,0,side<0?right:left);
      hand.hand.quaternion.slerpQuaternions(from,q,grip);
      hand.join();
      const bones=hand.skeleton.bones;
      const open=grip<1?bones.map(b=>b.quaternion.clone()):null;
      for(let i=0;i<4;i++){
        const curl=[.214,side<0?.166:.171,side<0?.163:.159,
          (side<0?.212:.237)+.039*up][i]!*(.86+.09*i);
        hand.flex(i,(i-1.5)*.076,.086+.43*curl,.067+1.12*curl,.04+.78*curl,.029*(i-1.3));
      }
      hand.oppose(.035,.32,.023,.321);
      if(open) bones.forEach((b,i)=>b.quaternion.slerp(open[i]!,1-grip));
    };
    if(t>56.21)press(fold,-1,ease(t,56.21,57.33));
    if(t>56.37&&reach<.11)press(take,1,ease(t,56.37,57.31)*(1-ease(reach,0,.11)));
    if(t<68.58)spot.visible=false;
    give.hand.visible=raise.hand.visible=!gap;
    if(gap)return;
    boy.skin.solid.color.setRGB(1,1,1);
    boy.root.position.set(136,SEAT-29.33*boy.root.scale.x,30.5);
    boy.root.rotation.y=PI;
    const bow=ease(t,53.16,55.67)-ease(t,57.47,59.13);
    const forward=ease(t,62.49,63.64);
    boy.leanTowards(-.15-.41*bow-.42*look,.069+.17*bow+.32*forward,.15*bow+.034*look);
    boy.holdDirection(-.59+.17*listen-.36*bow-1.08*look+.28*forward,
      .127-.091*listen-.56*bow-.24*look+.064*promise-.082*forward,.036+.068*promise);
    // He mouths her memory of the words. The cut keeps the last
    // sibilant before the hull begins to move.
    const lips=lipAt('forgeOut-pier-8',t-NIGHT.remember);
    boy.speak(t>58.91?'warm':'sad',jawAt(lips,.37),
      pulse(t,52.93,.11)+pulse(t,57.59,.13)+pulse(t,60.3,.12)>.45,lips);
    // As he lifts the packet the right palm turns up and slides
    // under the fold. The left steadies the side until she has it.
    const scoop=ease(t,54.17,55.43);
    const curl=ease(t,54.59,55.41);
    const draw=ease(t,56.5,57.85);
    const palm=at(coat,5.56,-.09-5.08*scoop,-14.8+8.85*curl);
    palm.y-=1.31*sin(PI*scoop);
    palm.lerp(vec(124.68,42.63,22.34),draw);
    palm.x-=2.77*sin(PI*draw);
    palm.y-=2.49*sin(PI*draw);
    const open=ease(t,57.14,58.51);
    give.place(palm,PI+(1-draw)*coat.rotation.y+.04*open,.09*open-.16*(1-scoop)-.018,
      .116-.093*scoop+.068*open,.41,right,1.97+1.21*scoop-2.93*open);
    const free=ease(t,56.97,58.94);
    const high=sin(PI*free);
    const far=at(coat,4.62,.41,15.22-.21*up);
    far.lerp(vec(125.78,42.11,38.83),free);
    far.y+=6.73*high;
    far.z+=6.17*high;
    raise.place(far,PI+(1-free)*coat.rotation.y-.147+.047*free,-.232+.31*free,.132-.034*free,.319,left,-2.12+1.87*free);
  }};
}

/** One crew member comes up the aisle. He signals toward the stern
 * with a lantern. The conversation belongs to the voice on the pier. */
function officer(s:FilmSet) {
  const officer=s.extra({arm:'none',walking:true,outfit:'uniform',size:1.02,
    look:{skin:'#c28665',hair:'#301c28',style:'crop',age:.46,extra:'beard',coat:'#122b41',trim:'#cc9846',eyes:'#4e3628'}},67,-139,-PI/2);
  const hood=s.make('Officer cap',k=>{
    k.tube(10.41,12.5,5.3,'#16263d',{n:14});
    k.tube(10.9,11.2,1,brass,{at:[0,-1,0],n:14});
    k.ball(8.55,1.21,13,ink,{at:[6.21,-2.67,0],rot:[0,0,-.14],n:16});
    k.box(3,3,.93,lamp,{at:[11.11,.41,0],rot:[0,PI/2,.785]});
  });
  const lantern=s.make('Blue storm lamp',k=>{
    k.torus(5,.78,iron,{at:[0,-4.5,0],n:13});
    k.tube(6.67,3.14,3.81,steel,{at:[0,-10,0]});
    k.tube(5,5,12.4,'#ffbe69',{at:[0,-17.35,0],glow:2.1,n:10});
    k.tube(6.37,6.37,3.1,iron,{at:[0,-25.08,0]});
    for(const d of [-1,1])k.limb([d*5,-10,0],[d*5,-25,0],.61,.5,iron);
  });
  const rightHand=glove(s,officer,'R','#be9273','leather');
  const halo=s.glow('#ffac4d',83,1,0,0,0);
  const body=[officer.root,hood,lantern,rightHand.hand,halo];
  return {body,pose(t:number){
    const walk=ease(t,45.41,50.31);
    const point=ease(t,48.91,51.09)-ease(t,53.76,55.27);
    const face=ease(t,49.83,51.46);
    const d=163*walk;
    officer.root.position.set(66,0,-141+d);
    officer.root.rotation.y=-PI/2+.26*face;
    if(walk<1)officer.walk(d/63,63,.069);
    else officer.bendKnees(1.63,.04,.22*point);
    officer.holdDirection(.27*face,-.16-.24*face+.05*point,.02);
    hood.position.copy(officer.headPoint(.2,17.3,0));
    officer.headRotation(hood.quaternion);
    const wrist=at(officer.root,14+17*point,66+42*point+3.22*sin(t*4.36)*(1-walk),24+8*point);
    rightHand.place(wrist,-1.21,-.064,.94,.08,[0,61,39],.51);
    lantern.position.copy(at(rightHand.hand,8.17,-1.17,0));
    lantern.rotation.set(-.21*(1-walk)*cos(6.04*t),.18,.09*sin(t*4.31));
    halo.position.copy(at(lantern,0,-17,0));
    halo.material.opacity=.416+.09*cos(t*7.44);
    for(const o of body)o.visible=t<53.33||t>=NIGHT.openWater;
  }};
}

function pushers(s:FilmSet,boy:Figure3){
  const others:FigureLook[]=['#293959','#633239','#40506c'].map((coat,j)=>{
    const f=young(false);
    return {...f,size:.77+.042*(j%3),outfit:j===1?'jersey':'duffle',scarf:j%2?'#2e4154':'#b48851',
      look:{...f.look,coat,style:j===0?'crop':j===1?'swept':'curls',hair:j===2?'#151321':j?'#4d2c26':'#6e6258',skin:j===2?'#916551':'#d89e78'}};
  });
  const group=others.map((f,j)=>s.extra(f,50*j-108,243,PI/2,'brace'));
  group.splice(3,0,boy);
  const arms=group.map((f,i)=>({
    f,x:[-113,-68,-22,62][i]!,left:glove(s,f,'L',wool),right:glove(s,f,'R',wool),
  }));
  const shadows=arms.map(()=>{
    const ellipse=s.add(new THREE.Group());
    contact(s,ellipse,0,0,21.82,13,.13);
    return ellipse;
  });
  const props=[...arms.flatMap(({f,left,right})=>[f.root,left.hand,right.hand]),...shadows];
  return {props,pose(t:number,drift:number){
    const active=t>=stern;
    for(const [i,{f,x,left,right}] of arms.entries()){
      const a=f===boy;
      shadows[i]!.visible=active;
      left.hand.visible=right.hand.visible=active;
      if(!a)f.root.visible=active;
      if(!active)continue;
      const release=ease(t,NIGHT.push+.33+i*.038,NIGHT.push+1.29+i*.048);
      const strain=.96+.04*cos(t*12.13+2*i)-.93*release;
      const stop=ease(t,NIGHT.push+.81,NIGHT.push+2.77);
      const recover=ease(t,65.46,68.44);
      const signal=a?ease(t,65.91,67.05):0;
      const tremble=ease(t,66.67,68.42);
      const wind=sin(t*5.63+i);
      const shelter=a?.13*recover:ease(t,65.13+i*.64,67.27+i*.74)*[.966,.22,1][i]!;
      const off=i===1?9.31:i===0?6.76:13.47;
      const distance=drift-off*stop-(i===0?2.36:.37)*(1-release);
      if(a)f.play('brace',0,t,1/60,0);
      f.root.position.set(x,-47.56,241+distance);
      f.root.rotation.y=PI/2+.04*sin(i)+(a?-.041*recover:[.41,-.056,.51][i]!*recover);
      shadows[i]!.position.set(x,-47.21,241+distance);
      f.bendKnees(6.53*strain+(a?1.1:2.98+3.17*i)*stop,.073+.557*strain+(a?.015:.112*i)*stop,.05*cos(t*3.61+i));
      const step=(side:number)=>at(f.root,side*14.4*(1-stop)+side*(a?4:1.94+3.27*i),5.72,side*(a?7.82:10.41));
      f.stepTo(59-7.8*strain-(a?0:(i+1)*1.66*recover),{
        R:{at:step(1),turn:PI/2+.04,pitch:0},L:{at:step(-1),turn:PI/2-.05,pitch:0},
      });
      f.leanTowards(a?.076*signal:.173*wind*recover,.077*shelter+.044*tremble,-.093*signal+.037*wind);
      f.holdDirection(-.08-(a?.13:.37+.17*i)*recover,-.21+.41*release+.033*signal-.42*recover*(a?0:i*.5),.035*sin(t*3)+.063*signal);
      f.speak(a?(signal>.64?'warm':signal>.13?'calm':'stern'):i===2?'sad':'shock',0,(t+i*.2)%3<.14);
      f.wind=.73+.18*wind;
      f.skin.night.value=a?.28+.671*tremble:.692+.297*tremble;
      f.skin.solid.color.setRGB(1-.47*tremble,1-.38*tremble,1-.22*tremble);
      for(const [d,grip] of [[1,right],[-1,left]] as const){
        const target=vec(x+d*10.8,13.57,200.88+.84*(f.root.scale.x-.77));
        const high=d===1?signal:0;
        const hug=shelter*(a?(d===1?0:1):d===1?1:.856);
        const wave=sin(6.89*(t-66.67));
        const sink=at(f.root,7+13*high+13*hug+14*sin(PI*high),57+55.73*high+1.2*wind+(34-6*d)*hug,
          d*(17.47-21.7*hug+high*(6.38+6.1*wave)));
        sink.x+=2.83*release*cos(t*3.13+i);
        target.lerp(sink,release);
        target.y+=(i===1?4.33:7.11)*sin(PI*release);
        const roll=d*(-.81*release-.62*hug)+.63*high;
        const pitch=(-1.41+1.61*hug)*release+1.37*(1-release)+high*(2.812+.175*wave);
        grip.place(target,PI/2+d*(.074*release+.89*hug)+high*(.38*wave+.116),pitch,
          .096+.25*release+.14*hug-.327*high,.42+high*.31,[-8+12*high,65+25*high,d*(34+7*high)],roll);
        if(high>0){
          // The wave begins at the elbow. Let the wrist lead the tips
          // on the return, each finger trailing by a different amount.
          for(let j=0;j<4;j++){
            const rest=(1-high)*(.28+.033*j),lag=sin(6.89*(t-66.67)-.151*j);
            grip.flex(j,(j-1.5)*.106+.216*high*lag,.068+rest+.069*lag+.06*j,
              .072+.034*j+rest*1.32,.054+rest*.79);
          }
          grip.oppose(.19+.39*(1-high),.04+.17*(1-high),.04,.39);
        }
      }
    }
  }};
}

/** Each breath is born at the lips, caught by the crosswind and
 * pulled into a wisp. Phase is taken from the film clock on a seek. */
function breath(s:FilmSet,f:Figure3,starts:number[]){
  const fog=s.add(new THREE.Group());
  const puffs=Array.from({length:7},()=>{
    const mist=s.glow('#c3e0f4',8,0,0,0,0);
    fog.add(mist);
    return mist;
  });
  return {fog,pose(t:number){
    const start=starts.find(a=>t>=a&&t<=a+1.53);
    fog.visible=start!=null;
    if(start==null)return;
    const lips=f.headPoint(14.57,-8.4,0);
    const direction=f.headPoint(23.37,-9.1,0).sub(lips);
    puffs.forEach((p,j)=>{
      const age=t-start-.062*j;
      p.visible=age>=0&&age<=1.13;
      if(!p.visible)return;
      const w=age*(1+.061*j);
      p.position.copy(lips).addScaledVector(direction,.27+w*1.38);
      p.position.x-=14.11*w;
      p.position.y+=w*(3.41+2.41*sin(j*4.19+w));
      p.position.z+=2.61*w*cos(3.17*j);
      p.scale.set(4.71+17*w,4.61+8.7*w,1);
      p.material.opacity=.108*sin(PI*age/1.13);
    });
  }};
}

function framing(s:FilmSet,girl:Figure3,boy:Figure3,t:number,drift:number) {
  let eye:V3,aim:V3,lens:number;
  const a=(u:number,v:number)=>ease(t,u-.35,v+.44);
  if(t<43.29){
    const k=a(NIGHT.ice,43.29);
    eye=[231+338*k,2+97*k,-1839+625*k];aim=[21,323-224*k,-119];lens=42.32;
  }else if(t<inside){
    const k=a(43.23,inside);
    eye=[247+64*k,-1+4*k,-812+62*k];aim=[43,-38,-554+27*k];lens=29;
  }else if(t<NIGHT.order) {
    const k=ease(t,45.41,50.31);
    eye=[53,14+19*k,-13+136*k];aim=[69,23+29*k,-141+163*k];lens=33.28;
  }else if(t<53.33) {
    const k=a(NIGHT.order,53.33);
    eye=[-19+14*k,156-19*k,-33-43*k];aim=[116-16*k,79+8*k,1+15*k];lens=41.78;
  }else if(t<NIGHT.coat+.46) {
    const k=a(53.33,NIGHT.coat);
    eye=[38+13*k,81+5*k,-38+16*k];aim=[135,75-4*k,15];lens=29.61;
  }else if(t<59.41){
    const k=a(55.51,59.42);
    eye=[41+6*k,101-15*k,26-29*k];aim=[123,47-8*k,22-24*k];lens=29.74;
  }else if(t<stern){
    const k=a(59.37,stern);
    const head=boy.eyes(new THREE.Vector3());
    eye=[54+18*k,66+3*k,-42+12*k];aim=[head.x-2,head.y-3.7,head.z-11+3*k];lens=25.12;
  }else if(t<65.13){
    const k=a(stern,65.13);
    eye=[224-37*k,-9+29*k,334+23*k];aim=[40+8*k,6,209];lens=35.59;
  }else if(t<68.4){
    const k=a(65.13,68.4);
    eye=[84-7*k,55+71*k,107-129*k];
    aim=[58-14*k,34-27*k,232+drift];
    lens=30.47-3.25*k;
  }else if(t<73.11){
    // Match this composition, hand and timing over the empty place
    // at the end of the letter.
    const k=a(68.4,73.12);
    eye=[62+12*k,91-26*k,51+4*k];aim=[124,41-9*k,14+10.1*k];lens=29.68-4.87*k;
  }else if(t<NIGHT.openWater){
    const k=a(73.11,NIGHT.openWater);
    const head=girl.eyes(new THREE.Vector3());
    eye=[46-42*k,62-1.36*k,59+33*k];aim=[head.x-3,head.y-4-12.44*k,head.z+6+10*k];lens=29.21+3.47*k;
  }else{
    const k=a(NIGHT.openWater,NIGHT.fleet);
    eye=[-421+515*k,590+2270*k,1237-622*k];aim=[0,86-131*k,-157];lens=43.42;
  }
  s.cam(eye,eye,aim,aim,lens);
}

export function iceFerry(s:FilmSet) {
  s.light('#ffbd82',1.07,'#628dff','#343078',.79,[-.53,.261,.62],
    {rim:'#8cdfff',shade:'#121c43',warm:'#e29565',reach:411});
  s.gate=16/9;
  s.para=.25;
  const tide=blackTide(s);
  const ship=s.make('The last ferry',hull);
  const rows=occupants(s);
  const place=planks(s,true);
  rows.all.add(place);
  place.position.set(136,SEAT+.041,13);
  const {sister,boy}=siblings(s,true);
  const captain=officer(s);
  const crossing=benchScene(s,sister,boy);
  const line=pushers(s,boy);
  const lamps=[s.glow('#ffc166',213,.51,0,358,145),s.glow('#ffc778',271,.238,0,64,-166)];
  const lamp=s.add(new THREE.PointLight('#ffbe78',3956,218,1.88),73,110,11);
  const mist=breath(s,boy,[54.18,61.87,65.57,67.26]);
  const cold=breath(s,sister,[52.19,73.93]);
  const sharp=[mist.fog,cold.fog,sister.root,...crossing.props,...line.props,...captain.body];
  const close=[...sharp,rows.all,ship,lamp];
  const shore=[...sharp,ship,tide.shore];
  s.insert={cut:0,side:'after',subjects:close,aperture:.168};
  s.jolt(5.75,.29).jolt(NIGHT.push-NIGHT.ice,.31);
  s.tick(({t})=>{
    t+=NIGHT.ice;
    const u=max(0,t-NIGHT.push);
    const accel=Math.min(4.13,u);
    const drift=25.71*(.5*accel*accel+4.13*(u-accel));
    const jolt=pulse(t,NIGHT.push+.11,.21)-.55*pulse(t,NIGHT.push+.63,.25);
    const ice=t>=stern&&t<68.4;
    const wide=t<inside||t>=NIGHT.openWater;
    place.visible=!wide&&!ice;
    s.insert!.cut=wide?90:0;
    s.insert!.subjects=ice?shore:close;
    const sunset=ease(t,61.97,65.79);
    const dark=ice?ease(t,66.74,68.27):sunset;
    sister.skin.night.value=.171+.682*sunset;
    boy.skin.night.value=.174+.569*dark;
    const wash=ice?.575-.411*dark:wide?.377:.68-.57*sunset;
    s.lights.sun.intensity=wash+.07*sin(t*1.45);
    s.lights.aim(60,ice?196+drift:0);
    s.lights.fill.intensity=ice?.723-.228*dark:wide?.51:.708-.15*sunset;
    lamp.intensity=wide?0:ice?13642-13043*ease(t,66.57,68.31):(1651+152*cos(t*3.1))*(1-.87*sunset);
    lamp.position.set(ice?153:79,ice?50:119,ice?160+drift:61);
    tide.pose(t-NIGHT.ice,drift);
    rows.pose(t,jolt);
    crossing.pose(t,jolt);
    captain.pose(t);
    line.pose(t,drift);
    mist.pose(t);
    cold.pose(t);
    lamps[0]!.material.opacity=.29+.13*sin(t*2.17);
    lamps[1]!.material.opacity=.197-.168*(ease(t,49.52,49.63)-ease(t,53.33,53.69))+.015*sin(t*1.14);
    s.roll=(.0063*sin(t*2.17)-.031*jolt)*(wide?.41:1);
    framing(s,sister,boy,t,drift);
  });
}
