/** The licensed passage through the shield. One thread carrier crosses
 * the bow to reveal the forge. The second hides Blue Flight under its keel. */
import * as THREE from 'three';
import { ferry } from './armistice.ts';
import { APPROACH } from '../../story/nightforge.ts';
import { nightworks } from './nightworks.ts';
import { ease } from './lastWatch.ts';
import { shuttle } from './ships.ts';
import type { FilmSet } from './stages.ts';
import type { Kit, V3 } from './toon.ts';
import { video } from '../video.ts';

const {PI,sin}=Math;
const steel='#614262', red='#933739', dark='#2b2033', iron='#4e3542', gold='#d09650';
const light='#ffb447', jet='#f74b37';
const axle:V3=[0,0,-PI/2];

/** Reels wound with the same black filament as the shield. */
function packet(k:Kit) {
  k.loft([[-166,12,-4,12,4],[-157,26,-11,24,3],[-113,34,-22,29,4],
    [-101,29,-19,21,3],[91,29,-19,21,3],[110,35,-32,24,3],[142,26,-22,39,3],[177,9,12,43,3],
    [184,4,27,41,3]],iron,{n:20});
  k.loft([[-158,16,9,19],[-119,29,11,36],[81,22,12,33],[151,24,22,46],[183,3,34,42]],red);
  k.loft([[-154,11,-12,-3],[-120,24,-29,-10],[109,23,-29,-11],[146,19,-23,4],[167,6,-7,21]],dark);
  k.box(232,4,6,gold,{at:[-5,34,0],r:1.6});
  k.limb([125,32,0],[202,57,0],4,1,gold);
  k.limb([122,41,0],[125,69,0],2,.7,red);
  k.ball(1.41,1.41,1.41,'#ff7061',{at:[125,69,0],glow:2});
  // Bridge, rangefinder and the two checkered access strips.
  k.box(35,17,32,steel,{at:[-117,39,0],r:2});
  k.box(38,5,36,dark,{at:[-117,48,0],r:2});
  k.box(37,2.1,35,light,{at:[-116,48,0],glow:1.33});
  k.box(41,3,40,gold,{at:[-117,52,0],r:1});
  k.tube(5.6,7.62,14,red,{at:[-117,60,0],n:8});
  k.box(3,4,46,steel,{at:[-117,68,0],r:1});
  for(const sign of [-1,1]) {
    k.limb([146,27,sign*18],[183,22,sign*5],2.71,1,gold);
    k.box(172,2.1,2.1,gold,{at:[0,-24,25*sign],r:.4});
    k.box(83,1.61,1.93,light,{at:[13,-27,22*sign],r:.38,glow:1.36});
    k.limb([71,-24,sign*18],[97,-34,sign*15],3.7,3.4,red);
    for(let i=0;i<20;i++)
      k.box(3,1.96,2.06,i%3?light:'#ffdec0',{at:[-109+i*12,19.3,sign*28.2],r:.3,glow:1.3});
    for(let i=0;i<5;i++){
      const x=-84+41*i;
      // Grooved drum with side plates and hoops facing forward.
      const z=sign*38.5;
      k.tube(18,18,39,dark,{at:[x,-3,z],rot:axle,n:20});
      for(let j=-1;j<=1;j++){
        k.tube(18.6,18.6,1.42,j?steel:gold,{at:[x+j*7.8,-3,z],rot:axle,n:20});
      }
      for(const d of [-1,1]) {
        k.tube(21,21,3.35,red,{at:[x+16*d,-3,z],rot:axle,n:18});
        k.tube(19.6,19.6,1.46,gold,{at:[x+18.1*d,-3,z],rot:axle,n:18});
      }
      k.box(5.81,2.2,67,iron,{at:[x+16,4,23.5*sign],r:.19});
      k.box(3.24,2.11,2.14,light,{at:[x+16,4,58*sign],glow:1.33});
      k.box(9.1,3.9,36,red,{at:[x,-28.5,0],r:.8});
      k.box(5.17,.48,7.6,light,{at:[x,-30.58,11*sign],r:0,glow:1.3});
    }
    for(const y of [0,14]) {
      k.tube(10,11,25,dark,{at:[-157,y,sign*17],rot:axle,n:12});
      k.tube(9,9,3,gold,{at:[-169,y,sign*17],rot:axle,n:12});
      k.tube(7,7,2,jet,{at:[-170,y,sign*17],rot:axle,n:12,glow:1.92});
    }
  }
}

function hauler(s:FilmSet,angle:number,size:number) {
  const ship=s.make('Pall thread transport',packet,0,0,0,angle,size);
  const fire=[-17,17].map(z=>s.flare('#ff7331',77,-173,6,z,ship));
  s.tick(({t})=>{
    for(const f of fire) f((.81+.057*sin(t*11))*(video.flash==='low'?.56:1));
  });
  return ship;
}

const plane=136;
const lane:V3=[15,30,plane];
/** Fixed world position for all faces of the moving aperture. The
 * scalloped edge of the weave draws back around an authorised freight hull. */
function shield(s:FilmSet) {
  const geometry=new THREE.PlaneGeometry(4200,2300);
  const uniforms={clock:{value:0},radius:{value:0},hit:{value:0}};
  const mesh=s.add(new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      uniform float clock,radius,hit;
      void main(){
        vec2 uv=mat2(.819,-.574,.574,.819)*p/37.;
        float r=length(p);
        float a=atan(p.y,p.x);
        float d=r-radius-.86*sin(a*16.-clock*2.);
        float front=max(0.,1.-abs(p.y+19.*sin(p.x*.008+clock)-65.*cos(clock*.75))/160.);
        float halo=exp(-max(0.,r-90.)*.006);
        vec2 w=abs(fract(uv+.5)-.5);
        vec2 fw=max(fwidth(uv),vec2(.0001));
        vec2 thread=(1.-smoothstep(vec2(.006),fw+.012,w))*min(vec2(1.),.025/fw);
        float wave=exp(-abs(r-mod(clock*89.,431.))*.041);
        float web=(thread.x+thread.y)*(.026+.039*front+.3*hit*halo+.057*wave);
        float rim=exp(-abs(d)*.115)+1.75*exp(-abs(d-9.)*.99)+.26*exp(-abs(d-17.)*1.82);
        float stream=pow(abs(cos(8.*a+clock+min(d,80.)*.017)),32.)*exp(-abs(d-7.)*.02);
        vec3 col=vec3(.12,.56,1.)*(web+hit*(.23*halo+.42*rim+.23*stream));
        col+=vec3(.54,.91,1.)*hit*(rim*.45+exp(-abs(d-19.)*.89)*.41);
        gl_FragColor=vec4(col,smoothstep(-1.,2.,d));
      }`,
  })),...lane);
  mesh.name='Regency shield';
  s.own(geometry);
  return (t:number,open:number)=>{
    uniforms.clock.value=t;
    uniforms.radius.value=90*open;
    uniforms.hit.value=open*(video.flash==='low'?.57:1);
  };
}

/** The freighter's stern clears the lens just as the horns enter. */
export function shadow(s:FilmSet) {
  nightworks(s);
  const near=hauler(s,0,1.37);
  const freight=hauler(s,PI/2,1);
  const gate=shield(s);
  const seven=ferry(s,0,0,0,PI/2,.75);
  s.tick(({t})=>{
    seven.visible=t>15.5;
    seven.position.set(lane[0]-78+4*sin(t*1.2),-12+5*sin(t*.7),plane-89*(t-18.48));
    near.position.set(-574+t*176,94-14*t,586);
    near.visible=t<6.7;
    freight.position.set(lane[0],49,plane-126*(t-18.52));
    freight.visible=t>15.5;
    gate(Math.max(0,t-16),ease(t,16.14,17.26)*(1+.49*(1-ease(t,19.32,20.14))));
    if(t<APPROACH.ferry) {
      const u=ease(t,-1.3,10.42);
      const eye:V3=[-481+209*u,51-102*u,804-113*u];
      const aim:V3=[99+37*u,64+26*u,-229];
      s.cam(eye,eye,aim,aim,37.6+7*u);
      s.roll=.031*(1-u);
    } else {
      const u=ease(t,16.14,20.66);
      const eye:V3=[-286+117*u,-23+9*u,451+37*u];
      const aim:V3=[18,-12+31*u,129+44*u];
      s.cam(eye,eye,aim,aim,34.6);
      s.roll=-.127+.1*u;
    }
  });
}

export function slipstream(s:FilmSet) {
  const {glow,orb}=nightworks(s);
  const freighter=hauler(s,PI/2,1);
  const tender=s.craft(shuttle(),0,0,0,PI/2,.63,({t})=>({thrust:.7+.56*ease(t,.26,2.41)}));
  const gate=shield(s);
  const after=s.flare('#7adaff',36,-33,3,0,tender);
  s.tick(({t})=>{
    const close=ease(t,1.76,4.78), joined=ease(t,.33,2.47), glide=ease(t,3.56,6.21);
    const z=plane+108*(3.3-t);
    glow.material.opacity=.42-.24*close;
    orb.material.uniforms.uSize!.value=96-15*close;
    freighter.position.set(lane[0],49,z);
    tender.position.set(lane[0]-104*(1-joined)+31*glide,-71+64*joined-36*glide,z+105-96*joined-29*glide);
    tender.rotation.order='YZX';
    tender.rotation.y=PI/2-.32*(1-joined)-.2*glide;
    tender.rotation.x=.48*(1-joined)-.223*glide;
    tender.rotation.z=.26*(1-joined)-.27*glide;
    gate(t,1-ease(t,4.82,6.11));
    after(.32+.18*joined+.065*sin(12*t));
    // Let the cargo overtake the camera as the shield shuts behind it.
    // Interpolate in the moving hull frame until the lens reaches the gate.
    const u=ease(t,-.24,3.16);
    const pass=ease(t,2.1,4.19);
    const eye:V3=[-211+198*u+112*close,-114+39*u+53*close,
       (z+155+47*u)*(1-pass)+(324+28*close)*pass];
    const aim:V3=[-83+94*u+39*glide,-47+58*u-5*glide,z+63-79*u];
    s.roll=.162-.206*u+.14*glide;
    s.cam(eye,eye,aim,aim,38+9*u-15*close);
  });
}
