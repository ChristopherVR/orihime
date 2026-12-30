/** The ship overruns the failing fold. Space on the far side is dark
 * until each part of the hull crosses the moving edge of the light. */
import * as THREE from 'three';
import { WATCH } from '../../story/reef.ts';
import { drawn } from './cel.ts';
import { ease, pulse, vec } from './lastWatch.ts';
import { orihime, type Craft3 } from './ships.ts';
import type { FilmSet } from './stages.ts';
import { dice, type V3 } from './toon.ts';

const {PI,sin,cos,exp,max}=Math;
const seam=-224;
const centre:V3=[seam,9,0];

function plane(ship:Craft3) {
  for(const material of [ship.skin.solid,ship.skin.light,ship.skin.ink]){
    const program=material.customProgramCacheKey();
    const previous=material.onBeforeCompile.bind(material);
    material.customProgramCacheKey=()=>program+'-misjump';
    material.onBeforeCompile=(shader,gl)=>{
      previous(shader,gl);
      shader.vertexShader='varying float vHorizon;\n'+shader.vertexShader.replace('#include <project_vertex>',
        `#include <project_vertex>
        vHorizon = (modelMatrix*vec4(transformed,1.)).x + ${-seam}.0;`);
      shader.fragmentShader='varying float vHorizon;\n'+shader.fragmentShader
        .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(vHorizon<0.)discard;')
        .replace('#include <opaque_fragment>',`outgoingLight += vec3(.24,1.1,2.2)*(1.-smoothstep(0.,11.,vHorizon));
        #include <opaque_fragment>`);
    };
  }
}

function aperture(s:FilmSet) {
  const root=s.add(new THREE.Group(),...centre);
  const aureole=s.flare('#6298ff',565,...centre);
  const entering=s.flare('#dafaff',183,...centre);
  const core=s.make('Fold aperture',k=>{
    for(const r of [118,126,131])k.torus(r,r===118?2.11:.38,r===118?'#e5ffff':'#6f94ff',{rot:[0,PI/2,0],n:96,glow:3});
    for(let i=0;i<65;i++){
      const a=i*PI*2/65;
      k.limb([-86,106*cos(a-.06),106*sin(a-.06)],[0,117*cos(a),117*sin(a)],.16,i%5?.26:1.61,'#86a9ff',{glow:2.1,n:4,bare:true});
    }
  });
  root.add(core);
  // A disc with its own depth separates the two skies. Its shock travels
  // outwards across the cut hull as the spindle lets go.
  const membrane=new THREE.Mesh(new THREE.CircleGeometry(119,112),new THREE.ShaderMaterial({
    vertexShader:'varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    uniforms:{clock:{value:0},heat:{value:0}},
    fragmentShader:`varying vec2 p;uniform float clock,heat;
    void main(){
      float r=length(p); float a=atan(p.y,p.x);
      float v=sin(a*19.+r*25.+clock*3.)*.037+sin(a*7.-clock*3.+r*15.)*.039;
      float band=pow(max(0.,sin(45.*r*r+clock*6.+4.*v)),11.);
      vec3 color=mix(vec3(.014,.018,.096),vec3(.12,.54,1.55),r*r*r+.19*band+v);
      color+=vec3(.16,.44,.72)*heat*(.28+band);
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,side:THREE.DoubleSide,
  }));
  root.add(membrane);
  membrane.rotation.y=PI/2;
  membrane.position.x=-1.8;
  s.own(membrane.geometry,membrane.material);
  const r=dice(2132);
  const shards=Array.from({length:26},(_,i)=>{
    const width=.48+r()*1.2;
    const ray=s.make('Torn fold '+i%4,k=>{
      for(let j=0;j<7;j++){
        const angle=(j-3)*.028;
        k.limb([0,129*cos(angle),129*sin(angle)],[0,129*cos(angle+.028),129*sin(angle+.028)],width,width,i%2?'#52a8fa':'#dbffff',{glow:2.16,n:4,bare:true});
      }
    });
    const a=PI*2/26*i;
    return {ray,a,speed:r()*89+36,turn:r()*3.4-1.72};
  });
  s.tick(({t})=>{
    const open=ease(t,0,1.07);
    const fraction=1-ease(t,3.12,3.49);
    const jolt=pulse(t,WATCH.tear,.26);
    const burst=pulse(t,3.35,.18);
    root.visible=t<3.52;
    root.scale.set(1,.041+open*fraction*(1-.23*jolt),.041+open*fraction*(1+.24*jolt));
    core.rotation.x=.62*t+t*t*.3;
    membrane.material.uniforms.clock!.value=t;
    membrane.material.uniforms.heat!.value=burst+.6*jolt;
    aureole(pulse(t,.57,.32)*.92+.41*jolt+.52*burst);
    entering((.6+.29*sin(11*t))*ease(t,.91,1.11)*(1-ease(t,3.21,3.56)));
    for(const {ray,a,speed,turn} of shards){
      const d=max(0,t-WATCH.tear);
      ray.visible=t<4.59&&d>0;
      if(!ray.visible)continue;
      const b=a+.69*d;
      ray.position.set(seam+61*turn*d,centre[1]+cos(b)*speed*d,sin(b)*speed*d);
      ray.rotation.set(b,d*turn*.3,d*turn*.21);
      ray.scale.setScalar(1-ease(d,1.19,2.27));
    }
  });
}

/** Hot gas vents along the nozzle axis. Blue coolant and metal scale
 * from the ruptured bell keep the ship's forward momentum. */
export function driveFire(s:FilmSet,body:THREE.Group,ignite:number,linger=1,stop=Infinity){
  const r=dice(3181);
  const socket=vec(-118,-11,7);
  const source=new THREE.Group();body.add(source);
  source.position.copy(socket);
  const flare=s.flare('#ffa14e',111,0,0,0,source);
  const hot=s.glow('#ffa129',51,1.6,-7,0,0);
  source.add(hot);
  const metal=s.make('Burnt nozzle',k=>{
    k.tube(4.33,4.46,.9,'#290e29',{at:[.4,0,0],rot:[0,0,PI/2],n:18});
    k.torus(3.88,.56,'#fd7a28',{rot:[0,PI/2,0],glow:1.74,n:18});
    for(let j=0;j<11;j++){
      const a=2*PI*j/11;
      k.limb([.3,3.23*cos(a),3.23*sin(a)],[-2-r()*6,4.77*cos(a),4.77*sin(a)],.87,.13,j%3?'#763240':'#f7a14b',{n:4});
    }
  });
  source.add(metal);
  const gas=Array.from({length:34},(_,i)=>{
    const fire=i<15;
    const mark=drawn(fire?'fire':'cloud',i*4.11,fire?'#ffad54':i%2?'#514453':'#796278',.035);
    source.add(mark);
    return {mark,fire,offset:r(),speed:r()*29+46,dy:13*r()-11,dz:r()*29-6,sz:r()*.56+.72};
  });
  const sparks=Array.from({length:36},(_,i)=>{
    const sliver=s.make('Drive sparks '+i%4,k=>k.limb([0,0,0],[-2.62,0,0],.122,.018,i%4?'#ffba49':'#fcffff',{n:4,glow:2.6,bare:true}));
    source.add(sliver);
    return {sliver,offset:r(),speed:r()*125+80,dy:r()*98-49,dz:r()*64-21};
  });
  s.tick(({t})=>{
    const d=t-ignite;
    source.visible=d>0;
    if(d<=0)return;
    const bang=pulse(d,.1,.155)+.46*pulse(d,7.41,.17)+.52*pulse(d,9.04,.28);
    const feed=Number.isFinite(stop)?1-ease(t,stop-.08,stop+.38):1;
    const pressure=(.58+.1*sin(t*21)+.09*sin(t*38)+.31*bang)*linger*feed;
    flare(bang*linger*feed);
    hot.scale.setScalar((58+23*bang)*pressure);
    for(const {mark,fire,offset,speed,dy,dz,sz} of gas){
      const life=fire?.69:2.29;
      const a=(d/life+offset)%1;
      const age=life*a;
      mark.visible=age<=d&&(!fire||t-age<stop);
      const spread=fire?.65:1;
      mark.position.set(-age*speed,age*dy*spread,age*dz*spread);
      mark.material.uniforms.uK!.value=a;
      mark.material.uniforms.uSize!.value=(fire?16+pressure*11:9+44*a)*sz*linger*(fire?1:.55+feed*.45);
    }
    for(const {sliver,offset,speed,dy,dz} of sparks){
      const age=(offset+d)%1;
      sliver.visible=age<=d&&age<.86&&t-age<stop;
      sliver.position.set(-age*speed,age*dy,age*dz);
      sliver.rotation.z=-Math.atan2(dy,speed);
      sliver.rotation.y=Math.atan2(dz,speed);
      sliver.scale.setScalar(linger*(1.54+bang)*(.91-age));
    }
  });
}

export function rupture(s:FilmSet) {
  aperture(s);
  const craft=orihime();
  plane(craft);
  const ship=s.craft(craft,0,0,0,0,1.21,({t})=>({
    thrust:.17+.88*(1-ease(t,3.52,4.74)),
    thirdDrive:1-ease(t,WATCH.fire-.05,WATCH.fire+.01),
    limp:t<3.31,
    loom:t>2.7?pulse(t,3.53,.24):0,
  }));
  driveFire(s,craft.root,WATCH.fire,1,WATCH.off);
  const metal=dice(37291);
  for(let i=0;i<21;i++){
    const chip=s.make('Drive plate '+i%4,k=>{
      k.box(2.27,.61,1.3,i%2?'#f0be8a':'#5f4054',{r:.17});
      k.box(.3,.12,1.1,'#ff7443',{at:[-.68,.34,0],glow:1.4});
    });
    const vel=vec(-metal()*34,-6-29*metal(),35*metal()+9);
    s.tick(({t})=>{
      const d=t-WATCH.fire-i*.022;
      chip.visible=d>0;
      if(!chip.visible)return;
      chip.position.set(-100+68*d,-8,14).addScaledVector(vel,d);
      chip.rotation.set(d*.83,i+d*2,d*1.71);
    });
  }
  s.jolt(WATCH.tear,1.34).jolt(3.36,1.03).jolt(WATCH.fire,.93).jolt(11.53,.39);
  s.tick(({t})=>{
    const u=t-3.46;
    const x=u<0?-50+u*178:-50+u*32+146*(1-exp(-u*.92))/.92;
    const drop=ease(t,3.06,6.71),p=1-ease(t,7.33,14.81);
    ship.position.set(x,8-42*drop-1.4*u,0);
    ship.rotation.set(-.14*pulse(t,2.6,.71)-.47*pulse(t,5.34,1.25)+.16*sin(1.12*t)*drop,
      .27*drop*p,-.217*pulse(t,4.99,1.09)+.041*sin(.83*t)*drop,'YZX');
    craft.skin.flash.value.setRGB(.57,.144,.02).multiplyScalar((.52+.47*sin(t*8)**2)*ease(t,4.1,4.24)*(1-.8*ease(t,WATCH.off,WATCH.exhaust)));
    craft.skin.contact.value.set(-117,-11,7,1/780);
    let eye:V3,aim:V3,angle:number;
    if(t<5.47){
      const a=ease(t,.14,5.47);
      eye=[247-204*a,76+42*a,651+248*a];
      aim=[-233+246*a,9-52*a,0];angle=31;
    }else if(t<WATCH.engine){
      const a=ease(t,5.47,WATCH.engine);
      eye=[x-496+134*a,82-78*a,578+97*a];aim=[x-77,-43,8];angle=27.16;
    }else{
      const a=ease(t,WATCH.engine,WATCH.desk);
      const point=craft.root.localToWorld(vec(-117,-11,7));
      eye=[point.x-126-117*a,point.y-32+87*a,point.z+118+218*a];
      aim=[point.x+4+57*a,point.y+7,point.z];angle=26.22;
    }
    s.cam(eye,eye,aim,aim,angle);
  });
}
