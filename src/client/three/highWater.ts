/** Illumination from the open forge. The core falls in stages, so the
 * last light on Vane arrives well after the light reaches the wards. */
import * as THREE from 'three';
import { PIER } from '../../story/nightforge.ts';
import { drawn } from './cel.ts';
import { ease, ink, pulse } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import type { FilmSet } from './stages.ts';
import { dice } from './toon.ts';
import { video } from '../video.ts';

const {PI,sin,cos}=Math;

/** Sections of the broken race peel back around the pier. Each outboard
 * shackle drops only after its neighbour has let go. The camera rises
 * through a rain of ash between two curtains of heavier, faster slag. */
function furnace(s:FilmSet) {
  const d=dice(3474);
  const blast=s.add(new THREE.Group(),-266,116,-362,.593);
  const radius=329,links=26;
  const arc=2*PI/links;
  const metal='#552d33',ore='#ff9344',flare='#fff6a1';
  const rims=Array.from({length:links},(_,i)=>{
    const a=arc*i;
    const plate=s.make('Rim of the well '+i%2,k=>{
      k.torus(radius,13.6,ink,{arc,n:9});
      k.torus(radius+12,11,metal,{arc,n:9});
      k.torus(radius-14,3.01,ore,{arc,n:9,glow:1.7});
      k.torus(radius+9,4,ore,{arc,n:9,glow:1.24,at:[0,0,9.4]});
      k.torus(radius*.64,6.21,ink,{arc,n:11});
      k.torus(radius*.648,2.1,flare,{arc,n:11,at:[0,0,7.7],glow:1.93});
      k.torus(radius*.54,2.8,ore,{arc,n:11,at:[0,0,-18],glow:1.68});
      k.box(57,29,31,ink,{at:[radius,2,0],r:1});
      k.box(34,16,19,metal,{at:[radius,2,12],r:1});
      k.limb([radius,0,12],[radius*.54,0,-18],8.5,2.4,metal,{n:6});
      k.limb([radius,0,12],[radius*.64,43,0],7.4,2.7,ink,{n:6});
      k.limb([radius+17,0,0],[radius+166+19*(i%2),0,0],10,1,metal,{n:5});
      k.limb([radius+26,0,6],[radius+93,0,5],4.31,.86,ore,{n:6,glow:2.1});
      k.box(22,22,5,flare,{at:[radius,1,24],rot:[0,0,.7854],r:0,glow:1.22});
    });
    blast.add(plate);
    return {a,plate,life:222.14+d()*2.98,spin:d()-.5};
  });
  const heart=s.make('Heat column',k=>{
    for(const r of [152,111,103,92,77])k.torus(r,2,ore,{n:48,glow:1.35});
    k.torus(64,5,flare,{n:48,glow:1.97});
    for(let j=0;j<41;j++){
      const x=621*(d()-.5),y=172+126*d();
      k.limb([x,-151,0],[x,y,0],d()*6+1,.43,j%4?ore:flare,{n:4,glow:1.67});
    }
    k.limb([0,-426,-10],[0,1158,-10],35,5.1,flare,{glow:2.41,n:10});
    k.ball(47,47,47,'#fff8db',{glow:3.12,n:20});
  },0,0,-16);
  blast.add(heart);
  const seam=s.flare('#ff9e4b',633,-7,0,44,blast);
  const sky=s.glow('#ff5427',1782,.57,0,0,-60);
  blast.add(sky);
  const path=s.add(new THREE.Group(),-113,2,-182,.593);
  for(const y of [-2,3]) {
    const reflection=s.glow(y>0?'#ffaf30':'#fb2939',709,y>0?.61:.86,0,y,0);
    path.add(reflection);
    reflection.scale.y=y>0?74:196;
  }
  const flood=Array.from({length:56},(_,i)=>{
    const back=i%3;
    const size=back?148+62*d():96+34*d();
    const x=back?1002*(d()-.5):((i%2?1:-1)*(80+d()*262));
    const z=back?-86+56*d():d()*132;
    const plume=drawn('fire',d()*62,'#ffbc76',back?.09:.04);
    path.add(plume);
    return {x,z,plume,size,h:back?320:99,offset:d(),span:1.59+d()*1.88};
  });
  const count=1420;
  const ash=new Float32Array(count*3);
  const motes=Array.from({length:count},()=>({x:d()-.5,y:d(),z:d()-.5,rate:d()}));
  const geometry=new THREE.BufferGeometry();
  s.own(geometry);
  const position=new THREE.BufferAttribute(ash,3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',position);
  const sparks=s.add(new THREE.Points(geometry,new THREE.PointsMaterial({
    color:'#ffe79f',size:1.75,transparent:true,fog:false,depthWrite:false,blending:THREE.AdditiveBlending,
  })),0,0,0);
  sparks.frustumCulled=false;
  return (t:number)=>{
    path.visible=blast.visible=sparks.visible=t>=PIER.fire;
    if(!blast.visible)return;
    const dt=t-PIER.fire;
    const low=video.flash==='low';
    const rip=ease(t,222.38,PIER.core);
    const close=t>=PIER.face;
    const surge=pulse(t,222.91,.88)+pulse(t,224.73,.59);
    const wave=close?.73:.51+.35*rip+.077*sin(t*4.15);
    const bright=low?.67:close?.94:.856;
    blast.rotation.z=dt*.045;
    heart.rotation.z=-dt*.045;
    heart.scale.x=1+.18*surge;
    seam((wave+surge*.16)*bright);
    sky.material.opacity=(wave+.31*surge)*bright;
    for(const item of rims){
      const q=Math.min(1.76,Math.max(0,t-item.life));
      const r=84*q*q,a=item.a;
      item.plate.position.set(cos(a)*r,sin(a)*r-87*q*q,q*item.spin*291);
      item.plate.rotation.set(.27*q*item.spin,.53*q*item.spin,a+.51*q*item.spin,'ZXY');
      item.plate.visible=q<1.73;
    }
    for(const {plume,x,z,h,offset,size,span} of flood){
      const age=(offset+dt/span)%1;
      plume.position.set(x+age*57+17*sin(t*1.51+x),-21+age**1.4*h,z);
      const u=plume.material.uniforms;
      u.uK!.value=.08+age*.8;
      u.uSize!.value=bright*size*Math.min(1,.28+age*6)*(.69+.44*rip+.122*surge);
    }
    sparks.material.size=close?.58:2.19;
    sparks.material.opacity=close?.64:1;
    for(let i=0;i<count;i++){
      const {x,y,z,rate}=motes[i]!;
      const p=(y+dt*(.24+.58*rate))%1;
      const drift=17*rate;
      position.setXYZ(i,x*864+drift*sin(dt*2.14+y*86)+p*174-158,
        -4+351*p*p,z*471+drift*cos(dt*4+rate*54));
    }
    position.needsUpdate=true;
  };
}

export function highWater(s:FilmSet,vane:Figure3) {
  const heat=furnace(s);
  const {sun,fill}=s.lights;
  const start=sun.color.clone(),fire=new THREE.Color('#ffaf47'),end=new THREE.Color('#fff7ca');
  const mist=s.scene.fog!;
  const dark=mist.color.clone(),smoke=new THREE.Color('#b5472f');
  const sky=fill.color.clone(),flame=new THREE.Color('#ff8653');
  const blue=new THREE.Color('#73cfff'), horizon=new THREE.Color('#431f3f');
  const glow=s.glow('#ffdb86',480,0,-84,67,-192);
  const hot=s.glow('#fff3cb',480,0,41,164,-339);
  return {props:[] as THREE.Object3D[],pose(t:number) {
    heat(t);
    const wide=t>=PIER.fire && t<PIER.core;
    const burn=ease(t,PIER.launch,PIER.fire);
    const last=ease(t,236.72,PIER.flash);
    const blink=burn*(.83+.087*Math.sin(t*11.67)+.074*Math.cos(t*6.13));
    const gust=burn*(.943+.044*sin(2.13*t)+.013*cos(3.33*t));
    const phase=.5+.33*sin(3.98*t)+.17*cos(5.26*t);
    vane.updraft(.62*blink+.38*burn,gust*phase,gust*(1-phase));
    sun.color.copy(start).lerp(fire,blink).lerp(end,last);
    const ring=ease(t,204.41,204.77)-ease(t,206.17,208.66);
    fill.color.copy(sky).lerp(flame,blink).lerp(blue,last+ring);
    sun.intensity=wide?.41+.09*blink:1.72+.81*blink-.4*last;
    fill.intensity=wide?.34:.91+.4*blink+.6*ring-.271*last;
    mist.color.copy(dark).lerp(smoke,blink).lerp(horizon,last);
    glow.material.opacity=blink*(wide?.23:.46);
    hot.material.opacity=.41*blink+.32*last;
    const lost=ease(t,109.37,112.92)-ease(t,114.4,117.33);
    vane.tear(.33*lost+.64*ease(t,205.93,208.61)+.36*ease(t,237.26,239.16),
      ease(t,239.05,242.42)**1.17);
    vane.skin.flash.value.copy(fire).multiplyScalar((wide?0:.017*blink)*(1-last)+.16*ease(t,242.21,PIER.flash));
  }};
}
