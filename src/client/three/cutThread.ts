/** One continuous bearing from Orihime's bow to the hot knot. At the
 * instant of separation the two bundles share every strand end. */
import * as THREE from 'three';
import { PIER } from '../../story/nightforge.ts';
import { video } from '../video.ts';
import { ease, pulse, vec } from './lastWatch.ts';
import { nightworks } from './nightworks.ts';
import { cosmos } from './orbit.ts';
import { orihime } from './ships.ts';
import type { FilmSet } from './stages.ts';
import { dice, type V3 } from './toon.ts';
import { PALL } from './weaving.ts';

const {cos,sin,PI}=Math;
const knot:V3=[-155,25,-282];
const hit=PIER.impact-PIER.launch;

function threads(s:FilmSet) {
  const d=dice(87);
  const positions:number[]=[],route:number[]=[],strands:number[]=[],triangles:number[]=[];
  const sides=6,stations=44;
  for(let i=0;i<42;i++){
    const a=i*2.39996,thick=i<7?2.17:.78+.52*d();
    const r=3.66+10.73*d();
    for(const sign of [-1,1]){
      const index=positions.length/3;
      const at:V3=sign===1
        ?[325+36*d(),85+46*cos(a),-58+52*sin(a)]
        :[-319-319*d(),-118-d()*96,248*sin(a)+51];
      for(let j=0;j<=stations;j++){
        for(let k=0;k<sides;k++){
          const t=k*2*PI/sides;
          positions.push(j/stations,cos(t)*thick,sin(t)*thick);
          route.push(...at,sign);
          strands.push(a,r,i%5);
          const m=index+j*sides+k,n=index+j*sides+(k+1)%sides;
          if(j<stations)triangles.push(m,n,m+sides,m+sides,n,n+sides);
        }
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('route',new THREE.Float32BufferAttribute(route,4));
  g.setAttribute('strand',new THREE.Float32BufferAttribute(strands,3));
  g.setIndex(triangles);
  s.own(g);
  const m=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:{age:{value:-hit}},
    vertexShader:`attribute vec4 route;
      attribute vec3 strand;
      uniform float age;
      varying float heat,sheen,edge,tint;
      void main(){
        float a=strand.x;
        float side=route.w;
        float t=position.x;
        float elapsed=max(0.,age-.27*fract(a*.281));
        float loose=smoothstep(0.,.81,elapsed);
        float fraction=smoothstep(.0,2.74+.43*cos(a),elapsed);
        float x=mix(t,1.,fraction);
        float curve=pow(1.-x,1.4);
        vec3 p=route.xyz*x;
        p.y+=side*sin(x*3.14159)*(26.+(1.-side)*6.7*cos(a));
        float phase=a+side*x*12.+age*1.11;
        float r=strand.y*curve*(1.+.137*sin(x*13.+age*4.));
        p.yz+=r*vec2(cos(phase),sin(phase));
        // A transverse wave runs back along each loose end. Sections
        // at the spindles stay anchored as the broken bundle recoils.
        float wave=elapsed*7.1-t*6.1+.48*a;
        float whip=loose*curve*exp(-2.2*abs(elapsed*.43-t));
        p+=vec3(64.*side,133.*sin(wave),117.*cos(wave))*whip;
        float twist=2.82*age+side*t*19.;
        p.yz+=position.yz*(1.-fraction);
        heat=mix(.091,.91,step(0.,side))+.08*strand.z;
        heat+=exp(-.36*abs(t*44.-age*37.))*2.71*step(0.,age);
        sheen=.51+.49*cos(twist+a);
        edge=1.-smoothstep(0.,.07,t);
        tint=position.y*.36;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float heat,sheen,edge,tint;
      void main(){
        vec3 iron=mix(vec3(.016,.008,.032),vec3(.081,.063,.122),sheen);
        vec3 fire=mix(vec3(.79,.099,.011),vec3(1.77,.776,.16),sheen);
        vec3 c=mix(iron,fire,smoothstep(.39,1.35,heat));
        c+=vec3(2.3,1.72,.74)*(smoothstep(1.17,2.41,heat)+edge*.72);
        gl_FragColor=vec4(c*(.97+.27*tint),1.);
      }`,
  });
  const bundle=s.add(new THREE.Mesh(g,m),...knot);
  bundle.name='Weft of the Nightforge';
  bundle.frustumCulled=false;
  return (age:number)=>{
    bundle.visible=age<3.51;
    m.uniforms.age!.value=age;
  };
}

export function forgeFall(s:FilmSet){
  const {cage,orb,thread,glow}=nightworks(s,true);
  thread.visible=false;
  const pull=threads(s);
  const target=vec(...knot);
  const model=orihime(),port=model.spinal!;
  const course=Math.atan2(548,477),scale=1.32;
  const ship=s.craft(model,-632,63,266,course,scale,({t})=>({
    power:ease(t,-.42,hit-.19)*(1-ease(t,hit,hit+.51)),thrust:.53+.28*ease(t,hit+.3,hit+3),
  }));
  ship.name='Orihime at the cut';
  ship.rotation.order='YZX';
  const light=s.glow('#98ecff',421,0,...knot);
  const coil=s.glow('#ffc059',231,.52,...knot);
  const hot=s.flare('#fff7bc',319,...knot);
  const brightness=video.flash==='low'?.39:1;
  const charge=s.glow('#85daff',314,0,0,0,0);
  const winch=s.make('Ferrule at the knot',k=>{
    for(const i of [-1,0,1]){
      k.tube(21,22,4,i?'#9f5836':'#2e274a',{at:[i*5,i*1.8,0],rot:[0,0,-1.19],n:12});
      k.torus(21,1.6,'#ffc369',{at:[i*5,i*1.8,0],rot:[0,PI/2,.381],n:24,glow:1.21});
    }
  },...knot);
  // Pitch accounts for the slight bob under thrust as well as the
  // offset above the midline of the ship. Both are visible at the muzzle.
  s.tick(({t})=>{
    const age=t-hit;
    const move=t*32.16-9.8*pulse(age,.27,.39);
    const rise=ease(age,.57,3.57);
    ship.position.set(-632+cos(course)*move,63+6.17*t+212*rise,266-sin(course)*move);
    const delta=target.clone().sub(ship.position);
    const muzzle=(port.position.y+model.root.position.y)*scale;
    ship.rotation.y=course-.38*rise;
    ship.rotation.z=Math.atan2(delta.y,Math.hypot(delta.x,delta.z))-Math.asin(muzzle/delta.length())+.632*rise;
    ship.rotation.x=-.72*rise;
    // The ship begins to bank only once the beam has ended.
    const u=pulse(age,.04,.39);
    port.getWorldPosition(charge.position);
    charge.material.opacity=brightness*(.41*ease(t,0,hit)+.53*u)*(1-ease(age,.19,.82));
    model.skin.flash.value.setRGB(.064*u,.248*u,.46*u);
    pull(age);
    const coilLight=pulse(age,.05,.136);
    winch.visible=age<.14;
    coil.material.opacity=.46*(1-ease(age,0,.38))+.08*sin(t*7.15)*(1-ease(age,0,.38));
    light.material.opacity=brightness*(coilLight+.53*pulse(age,.14,.66));
    hot(brightness*(.34*ease(t,-.11,hit)+1.39*coilLight)*(1-ease(age,.23,1.1)));
    const strain=ease(age,.23,4.52);
    cage.rotation.y=.51+.03*t+1.68*strain;
    cage.rotation.x=-.34*strain;
    cage.rotation.z=.66*strain;
    cage.scale.setScalar(1-.248*strain);
    glow.material.opacity=.441+.22*strain+.07*sin(t*8.7);
    orb.material.uniforms.uSize!.value=118+17*strain+10*strain*sin(13.7*t);
    let eye:V3,aim:V3,lens:number;
    if(t<hit+.18){
      const a=ease(t,-.71,hit+.91);
      eye=[-861+216*a,131-122*a,889-147*a];
      aim=[-351+219*a,49-11*a,-21-184*a];lens=37.9-3.6*a;
      s.roll=-.049+.036*a;
    }else{
      const a=ease(age,-.34,4.93);
      eye=[-133+136*a,31+196*a,18+843*a];
      aim=[-152+302*a,18+93*a,-281];lens=36.57+7.7*a;
      s.roll=.051-.156*a;
    }
    s.cam(eye,eye,aim,aim,lens);
  });
  s.fire(port,target,'#70eaff',38,hit-.18,.402,1.26);
  s.blast(...knot,48,hit).blast(-366,-101,-161,63,hit+2.13).blast(-639,-39,-417,78,hit+3.5);
  s.groupImpacts();
  s.jolt(hit-.171,.28).jolt(hit,.62).jolt(hit+2.16,.23);
}

/** The slit in the Pall is the source of the dawn below. The coarse
 * ribbon follows the same bias as the cloth in Vane's memory, the fine
 * strands on each edge peel away one by one across a stellar surface. */
export function whiteSun(s:FilmSet){
  cosmos(s,'navy');
  const m=new THREE.ShaderMaterial({
    uniforms:{time:{value:0}},
    vertexShader:`varying vec3 vP,vN,vE;
      void main(){
        vec4 q=modelViewMatrix*vec4(position,1.);
        vP=normalize(position);
        vN=normalMatrix*normal;
        vE=-q.xyz;
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader:`varying vec3 vP,vN,vE;
      uniform float time;
      ${PALL}
      void main(){
        vec3 p=normalize(vP);
        float facing=clamp(dot(normalize(vN),normalize(vE)),0.,1.);
        vec2 q=vec2(atan(p.x,p.z),asin(clamp(p.y,-1.,1.)));
        vec3 silk=spunPall(p,3.07,facing,.71).rgb;
        vec3 cloth=vec3(.004,.003,.016)+silk*.31;
        float off=q.y+.08*sin(2.*q.x)-.046;
        float y=abs(off);
        float tip=.984*time-.061-abs(q.x-.057);
        float open=smoothstep(.095,1.92,time);
        float width=(.012+.118*open)*smoothstep(-.02,.62,tip);
        float warp=q.x+.09*sin(3.*q.y);
        float edgeY=width*(.81+.28*n(vec2(warp*6.,sign(off))));
        float loose=h(vec2(floor(warp*21.3),sign(off)));
        float strand=thread(warp*21.3,.39,fwidth(warp*21.3));
        float fringe=(.1+.47*loose)*strand;
        float slit=edgeY*(1.-fringe*(1.-smoothstep(.17,1.61,tip)))-y;
        float a=max(.0012,.59*fwidth(y));
        float tear=smoothstep(-a,a,slit)*smoothstep(.0,.005,edgeY);
        float flare=exp(-17.*abs(slit))*smoothstep(-.09,.31,tip);
        float fire=.48*n(q*11.+time*.24)+.29*n(q*37.)+.23*n(q*171.);
        vec3 star=mix(vec3(1.23,.34,.027),vec3(1.72,.893,.251),smoothstep(.31,.62,fire+.11*facing));
        cloth+=vec3(.93,.21,.024)*flare*(.19+.482*open+.51*strand);
        cloth+=vec3(1.28,.413,.092)*pow(1.-facing,6.);
        gl_FragColor=vec4(mix(cloth,star,tear),1.);
      }`,
  });
  const sun=s.add(new THREE.Mesh(new THREE.SphereGeometry(442,144,96),m),0,0,-218);
  sun.name='First light through the Pall';
  s.own(sun.geometry);
  const haze=s.glow('#f88336',1946,0,11,4,-209);
  const gleam=s.glow('#ff9239',1326,0,27,17,241);
  const beam=s.glow('#ffcc7d',931,0,26,20,249);
  beam.material.rotation=.29;
  const accent=s.flare('#fff1ab',246,16,21,248);
  s.tick(({t})=>{
    m.uniforms.time!.value=t;
    sun.rotation.set(.024,t*.017,.453);
    const light=ease(t,.07,1.59);
    const flash=video.flash==='low'?.41:1;
    haze.material.opacity=.27+.39*light;
    beam.scale.set(673+834*light,9+38*light,1);
    beam.material.opacity=flash*(.32*light+.65*pulse(t,.53,.21));
    gleam.material.opacity=flash*(.037+.216*light);
    accent(flash*(.52*pulse(t,.417,.2)+.33*light));
    const k=ease(t,-.97,2.68);
    const eye:V3=[79-181*k,78-76*k,1584-417*k];
    const aim:V3=[9-77*k,9,-173];
    s.cam(eye,eye,aim,aim,38.78-3.6*k);
  });
}
