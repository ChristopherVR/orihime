/** The last sight on the Reef. The widening fracture in the folded-light
 * objective leads to a field of stars and a replacement made of sand. */
import * as THREE from 'three';
import { ARRIVAL, ORDERS } from '../../story/reef.ts';
import { brakeWrist, clench } from './counterweight.ts';
import { groundWalkers } from './footprints.ts';
import { helm } from './quarterdeck.ts';
import { at, brass, ease, focus, front, frontOf, ink, navy, pulse, vec } from './lastWatch.ts';
import { cosmos } from './orbit.ts';
import { planet } from './planets.ts';
import type { FilmSet } from './stages.ts';
import type { Kit, V3 } from './toon.ts';

const {PI,sin,cos}=Math;
const satin='#eed09b',gold='#a56036',copper='#d16b3e',rubber='#423043',bore='#194677';
const rails=16.42;

function objective(k:Kit) {
  // Captive ring, retaining dogs, index marks and two insulated grips.
  k.tube(13.7,13.9,4.5,navy,{rot:front,n:64});
  k.torus(13.48,1.1,gold,{at:[0,0,.8],n:64});
  k.torus(13.66,.56,brass,{at:[0,0,-1.8],n:64});
  k.torus(12.71,.46,satin,{at:[0,0,2.34],n:64});
  k.torus(12.15,.38,ink,{at:[0,0,2.36],n:64,bare:true});
  k.tube(12,12,.48,bore,{at:[0,0,2.21],rot:front,n:64});
  for(let i=0;i<84;i++){
    const a=i*PI/42;
    k.box(i%7?.11:.28,i%7?.54:.89,.19,i%7?brass:satin,
      {at:[13.53*cos(a),13.53*sin(a),2.22],rot:[0,0,a-PI/2],bare:true});
    if(i%21===10){
      k.box(3.17,3.62,6.32,gold,{at:[13.39*cos(a),13.39*sin(a),0],rot:[0,0,a-PI/2],r:.52});
      k.tube(.79,.69,.4,satin,{at:[13.39*cos(a),13.39*sin(a),3.31],rot:front,n:6});
    }
  }
  for(const sign of [-1,1]){
    k.tube(1.35,1.35,14,rubber,{at:[sign*rails,0,0],n:14});
    for(const y of [-6,6]) {
      k.box(5.8,2.4,4,brass,{at:[sign*14.95,y,0],r:.49});
      k.tube(.68,.68,1,navy,{rot:front,at:[sign*14.46,y,2],n:6});
    }
  }
}

/** The two halves catch different reflections as the prop is tilted.
 * Define the branches once in the local tangent plane of the glass. */
function splitGlass(s:FilmSet) {
  const surface=new THREE.CircleGeometry(11.99,96);
  const pane=new THREE.Mesh(surface,new THREE.ShaderMaterial({
    vertexShader:`
      varying vec2 p;
      varying vec3 eye;
      void main() {
        vec4 view=modelViewMatrix*vec4(position,1.);
        eye=normalize(-view.xyz)*mat3(modelViewMatrix);
        p=uv*2.-1.;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying vec3 eye;
      float lineSegment(vec2 a,vec2 b) {
        vec2 ab=b-a;
        return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));
      }
      void main() {
        float q=p.y;
        float x=-.48+.38*clamp((q+.99)/.33,0.,1.)+.22*clamp((q+.66)/.43,0.,1.)
          -.23*clamp((q+.23)/.212,0.,1.)+.44*clamp((q+.018)/.238,0.,1.)
          -.164*clamp((q-.22)/.19,0.,1.)+.28*clamp((q-.41)/.59,0.,1.);
        vec2 tip=vec2(.324,.22);
        float f=abs(p.x-x);
        float cracks=min(lineSegment(tip,vec2(.574,.38)),lineSegment(vec2(.574,.38),vec2(.96,.42)));
        cracks=min(cracks,lineSegment(vec2(.574,.38),vec2(.656,.76)));
        cracks=min(cracks,lineSegment(vec2(-.11,-.018),vec2(-.53,.26)));
        cracks=min(cracks,lineSegment(vec2(-.53,.26),vec2(-.864,.32)));
        cracks=min(cracks,lineSegment(vec2(-.53,.26),vec2(-.43,.58)));
        cracks=min(cracks,lineSegment(vec2(-.11,-.658),vec2(-.42,-.49)));
        float side=step(p.x,x);
        vec2 at=p+eye.xy*.55+.16*side;
        float r=length(p);
        float angle=atan(at.y,at.x);
        float band=pow(abs(sin(angle*6.+.35*sin(22.*angle))),6.);
        float ref=dot(at,vec2(.68,-.84));
        vec3 color=mix(vec3(.024,.025,.153),vec3(.05,.463,.86),pow(r,3.));
        color+=vec3(.31,.38,.95)*band*(.089+.42*pow(r,6.));
        color+=vec3(.17,.05,.211)*side;
        color+=vec3(.21,.37,.49)*smoothstep(.51,.545,-ref)*(1.-smoothstep(.68,.69,-ref));
        color+=vec3(.24,.21,.53)*smoothstep(.77,.8,ref);
        color+=vec3(.24,.86,.94)*smoothstep(.89,.901,r)*(1.-smoothstep(.903,.913,r));
        color+=vec3(.19,.42,.68)*pow(max(0.,1.-abs(.47-length(at))),12.);
        color+=vec3(.15,.35,.55)*exp(-min(f,cracks)*18.);
        float aa=max(.002,fwidth(p.x));
        color=mix(color,vec3(.012,.009,.052),1.-smoothstep(.025,.025+aa,min(f,cracks*2.)));
        color=mix(color,vec3(1.54,.8,.47),1.-smoothstep(.006,.006+aa,abs(p.x-x-.027)));
        color=mix(color,vec3(1.4,2.,2.3),1.-smoothstep(.006,.006+aa,min(abs(p.x-x+.021),cracks)));
        gl_FragColor=vec4(.64*color,1.);
      }`
  }));
  pane.name='Split crystal';
  pane.position.z=2.53;
  s.own(surface);
  return pane;
}

// Marks are in ship coordinates. Mira takes seven straight steps, plants
// her outside foot, then turns on the other two to present the lens.
const floor=26;
function tread(step:number,side:1|-1){
  const mark=(n:number):V3=>n<8?[-419+27*n,150+side*5.1,-.075*side]
    :n===8?[-206,149,.76]:side===1?[-206,137,1.62]:[-219,131,1.99];
  const n=side===1?0:1;
  const a=n+2*Math.floor((step-n)/2);
  const [x0,z0,y0]=mark(a),[x1,z1,y1]=mark(a+2);
  const lift=ease(step-a,1.09,2);
  const swing=sin(PI*lift);
  const distance=Math.min(1,Math.hypot(x0-x1,z0-z1)/43);
  return {
    at:vec(x0+(x1-x0)*lift,floor+5.5+8.14*distance*swing,z0+(z1-z0)*lift+side*1.31*swing),
    turn:y0+(y1-y0)*lift,pitch:-.197*distance*sin(2*PI*lift),
  };
}

export function fourthStar(s:FilmSet) {
  const stage=helm(s);
  const captain=stage.m;
  const m=s.actor('mira',-432,150,0,'brace',{walking:true},floor);
  const r=s.actor('reyes',-166,66,-2.24,'atEase',{},floor);
  const lens=s.make('Objective',objective);
  lens.add(splitGlass(s));
  const light=s.glow('#73faff',26,.3,3.88,2.64,2.66);
  lens.add(light);
  const grips=(['R','L'] as const).map((side,i)=>{
    const sign=i?1:-1;
    const hand=s.make('Lens glove.'+side,k=>clench(k,'#f0ede4',copper,brass,sign));
    hand.position.set(rails*sign,0,0);
    hand.rotation.set(-PI/2,frontOf-.16*sign,.06,'YZX');
    lens.add(hand);
    return {hand,side,sign};
  });
  focus(s,m.root,r.root,...stage.subjects,lens);
  for(const f of [m,r])for(const feel of ['warm','stern','shock'] as const)s.reactions.push([f,feel]);
  s.tick(b=>{
    const t=b.t+ORDERS.glass;
    const hear=ease(t,57.91,58.63);
    const turn=ease(t,58.28,61.96);
    const lift=ease(t,60.74,ORDERS.liftLens)-ease(t,62.86,64.81);
    const answer=ease(t,68.92,70.41);
    const star=ease(t,71.32,72.92);
    const home=ease(t,79.62,81.81);
    const back=ease(t,73.34,78.51);
    const lookDown=pulse(t,62.27,.95);
    stage.door.open(t);
    stage.swivel(-.3-1.04*turn+.93*back);
    captain.leanTowards(-.12*hear+.18*star,.066+.092*lift-.074*back,.032*turn);
    captain.holdDirection(-.68*hear+.67*turn+.53*answer-.13*back,
      .019+.203*hear-.313*lookDown+.165*star-.088*home,.047-.093*turn+.042*home);
    captain.glance(-.71*hear+.62*turn+.52*star,.16*hear-.47*lookDown+.18*star);
    if(b.speaker!=='maro')captain.speak(t<58.62?'sad':t<73?'stern':'calm',0,
      pulse(t,58.04,.14)>.46||pulse(t,63.02,.09)>.42);
    stage.comms(t);
    const step=Math.min(ARRIVAL.landings-1,(t-ARRIVAL.heel)/ARRIVAL.step);
    const weight=1-ease(step,8,10);
    const bend=ease(step,7.21,9.61);
    const h=Math.min(1,Math.max(0,(step-7)/2));
    // Hermite braking, constant speed before the first turning step.
    const x=step<7?-432.5+27*step:-243.5+54*h-15*h*h-8*h*h*h;
    const z=150-16*ease(step,7.48,9.92);
    const yaw=1.838*bend-.261*answer-.99*star+.19*home;
    const phase=PI*step,rock=sin(phase)*weight;
    m.root.position.set(x,floor,z);
    m.root.rotation.y=1.838*bend;
    const height=59.17-weight*(1.89+1.1*cos(2*phase-.44));
    m.stepTo(height,{R:tread(step,1),L:tread(step,-1)});
    m.leanTowards((yaw-1.838*bend)*.46+.062*cos(phase)*weight+.081*lift,
      .04+.057*weight-.042*star,.044*rock);
    const glance=ease(t,58.32,59.69)-ease(t,60.39,62.16);
    const nod=pulse(t,65.22,.29)+.58*pulse(t,67.73,.46);
    m.holdDirection(.077+.57*glance-.84*answer-.94*star+.38*home,
      -.08-.159*glance-.154*lookDown-.137*nod+.387*star-.16*home,
      -.044+.029*rock+.1*nod-.043*answer);
    m.glance(.13+.73*glance-.63*answer-.28*star+.27*home,
      -.09-.27*glance-.23*lookDown+.45*star);
    if(b.speaker!=='mira')m.speak(t<69?'stern':home>.36?'warm':'shock',0,
      pulse(t,63.43,.091)>.42||pulse(t,69.29,.14)>.38||pulse(t,79.39,.14)>.41);
    // The two wrists and the fracture stay in crystal space through
    // the stride, lift and pivot. Its weight dampens the body motion.
    lens.position.copy(at(m.root,26.9+1.41*lift,79.16+12.14*lift-3.8*answer+
      (height-59.17)*.6+.29*sin(2*t),.56*rock));
    lens.rotation.set(-.28+.19*lift-.18*answer,PI/2+m.root.rotation.y-.06+.071*rock-.16*answer,
      -.086+.213*lift+.047*rock-.15*answer,'YXZ');
    light.material.opacity=.19+.49*pulse(t,61.84,.25)+.082*star;
    for(const {hand,side,sign} of grips)
      m.reachFrom(side,at(hand,...brakeWrist),at(m.root,-6,69,-sign*25));
    r.leanTowards(.19*answer+.41*star,.034-.06*star,-.031);
    r.holdDirection(-.26+.47*answer+1.31*star-.98*home,-.061+.053*answer+.32*star-.26*home,
      .04-.081*answer+.03*sin(t*1.7));
    r.glance(-.4+.6*answer+.71*star-.68*home,-.14+.53*star-.34*home);
    if(b.speaker!=='reyes')r.speak(t<66.82?'stern':'warm',0,pulse(t,65.29,.13)>.4);
    const view=(eye:V3,aim:V3,lens:number)=>s.cam(eye,eye,aim,undefined,lens);
    if(t<58.79){
      const u=ease(t,57.07,59.08);
      view([-151-5*u,118+3*u,14+6*u],[-281-9*u,109+9*u,99+11*u],34.41);
    }else if(t<60.99){
      const u=ease(t,58.41,61.52);
      view([-88+14*u,69+39*u,178-24*u],[x+8,93+29*u,z],40.73-9.43*u);
    }else if(t<63.14){
      const u=ease(t,60.76,63.5);
      // Hold both grips in frame inside the arc between the two officers.
      const pos=at(lens,6-10*u,9-3*u,50-8*u);
      view(pos.toArray() as V3,[lens.position.x,lens.position.y+.72+u,lens.position.z],46.6+4.48*u);
    }else if(t<64.7){
      stage.shot([-36,91,84],[0,88,7],28.49);
    }else if(t<69.06){
      const u=ease(t,64.41,69.09);
      view([-265+19*u,145-3*u,30+10*u],[-213,134+3*u,134],25.99-2.33*u);
    }else if(t<ORDERS.world){
      const u=ease(t,68.79,73.25);
      view([-192+48*u,141,160+9*u],[-171+8*u,137,70],25.13);
    }else{
      const u=ease(t,78.47,82.39);
      view([-35-15*u,134+7*u,169-6*u],[-207,123,99],29.44);
    }
  });
  groundWalkers(s,m.root,floor);
}

export function kharisOrbit(s:FilmSet){
  s.gate=16/9;
  s.light('#ffebab',2.08,'#d0cdff','#4d1f6a',1.15,[-.63,.56,.54],{rim:'#fcaed2',shade:'#311943',reach:1100});
  const sky=cosmos(s,'violet');
  const o={x:.613,y:.458,r:.347,tilt:.37,open:.013,full:.19,light:-2.33};
  const mount=new THREE.Group();
  const glass=planet('kharis',sky.time,o);
  mount.add(glass);
  sky.body(mount,o);
  s.drift(635,[1160,720,1040],1.56,'#ead5ff',[-7,2,0]);
  // Only the fourth light has a visible disc as the field narrows.
  const spark=s.glow('#ffe2ab',.74,.8,0,0,.04);
  const flare=s.glow('#fffadc',.31,1.1,0,0,.04);
  mount.add(spark,flare);
  for(let i=0;i<3;i++){
    const pin=new THREE.Group();
    pin.add(s.glow('#abdaff',.63,1.07,0,0,0),s.glow('#fff5ce',.26,1.5,0,0,0));
    sky.body(pin,{x:o.x+.067+.063*i,y:o.y-.049-.037*i-.024*(i%2),r:.047});
  }
  s.tick(({t})=>{
    const u=ease(t,.09,4.33);
    glass.scale.setScalar(.014+.844*u+.067*ease(t,3.14,6.66));
    glass.rotation.y=.063*t;
    spark.material.opacity=.87*(1-ease(t,.44,2.04));
    flare.material.opacity=1.51*(1-ease(t,.28,1.56));
  });
  s.cam([0,0,781],[33,32,667],[0,0,0],[82,32,1],28.3);
}
