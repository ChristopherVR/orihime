/** Split the player's Blender sabre at the jaw of the regulator.
 * Both halves share their unsplit outline right up to the impact frame. */
import * as THREE from 'three';
import { PIER } from '../../story/nightforge.ts';
import { surface } from './armoury.ts';
import { at, ease, pulse, vec } from './lastWatch.ts';
import { armoury } from './models.ts';
import type { Figure3 } from './people.ts';
import { closeHand, followHilt } from './propGrip.ts';
import { fitting } from './fitting.ts';
import type { FilmSet } from './stages.ts';
import type { Kit } from './toon.ts';

const {sin,cos,PI}=Math;
const fracture=39;
const steel='#8fdcff';

export function brokenHalf(k:Kit,tip:boolean) {
  const sign=tip ? 1 : -1;
  for(const part of armoury.assembly('sabre')){
    const g=part.geometry,index=g.index,coords=g.getAttribute('position'),normals=g.getAttribute('normal');
    const n=index?index.count:coords.count;
    const xyz:number[]=[],normal:number[]=[];
    const vertex=(i:number)=>{
      const j=index?index.getX(i):i;
      const p=new THREE.Vector3().fromBufferAttribute(coords,j);
      const d=sign*(p.x-fracture+.526*p.y);
      return {p,d,n:new THREE.Vector3().fromBufferAttribute(normals,j)};
    };
    for(let i=0;i<n;i+=3) {
      const v=[vertex(i),vertex(i+1),vertex(i+2)];
      const poly:typeof v=[];
      for(let j=0;j<3;j++){
        const a=v[j]!,b=v[(j+1)%3]!;
        if(a.d>=0)poly.push(a);
        if((a.d<0)===(b.d<0))continue;
        const u=a.d/(a.d-b.d);
        poly.push({p:a.p.clone().lerp(b.p,u),d:0,n:a.n.clone().lerp(b.n,u).normalize()});
      }
      for(let j=2;j<poly.length;j++)for(const q of [poly[0]!,poly[j-1]!,poly[j]!]){
        xyz.push(q.p.x,q.p.y,q.p.z);
        normal.push(q.n.x,q.n.y,q.n.z);
      }
    }
    if(!xyz.length)continue;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
    surface(k,{...part,geometry:geo},steel);
    geo.dispose();
  }
  // A bevel across the raw section. Just inside each half until it breaks.
  k.limb([37.66+sign*.18,2.56,0],[39.79+sign*.18,-1.48,0],.51,.29,'#d8ffff',{n:7,glow:1.57});
}

export function brokenSabre(s:FilmSet,f:Figure3,flight=false) {
  const base=s.make('Arden hilt',k=>brokenHalf(k,false));
  const tip=flight?undefined:s.make('Arden tip',k=>brokenHalf(k,true));
  const right=fitting(s,f,'R','flight','#f6eee1','Arden sabre hand');
  const palm=right.hand,hold=followHilt(f,right);
  closeHand(right,1,1,0);
  const impact=new THREE.Group();
  const wound=vec(11.87,66.49,-26.53);
  const tilt=1.528;
  impact.rotation.set(tilt,2.064,-1.281,'YZX');
  const contact=at(impact,38.69,.58,0);
  impact.position.copy(wound).sub(contact);
  const crack=flight?undefined:s.glow('#fff3be',63,0,wound.x,wound.y,wound.z+4.71);
  const sparks=flight?[]:Array.from({length:43},(_,i)=>s.make('Shard '+i%4,k=>{
    k.limb([0,0,0],[i%4+3.6,0,0],.47,.08,i%5?'#ffd765':'#7fffff',{glow:2.4,n:5});
  }));
  return {
    props:tip&&crack?[base,tip,palm,crack,...sparks]:[base,palm],
    pose(t:number,run:number){
      const ready=ease(t,124.01,129.12);
      const pull=ease(t,138.06,139.61);
      const seat=ease(t,139.89,PIER.pawl);
      const recoil=ease(t,PIER.break,144.42);
      const back=ease(t,144.4,146.21);
      const go=ease(t,184.47,186.83);
      const lift=10.24*pull*(1-seat);
      const strain=(.055*sin(t*28)+.088*cos(t*53))*seat*(1-recoil);
      const raise=pull*(1-back);
      const stance=at(f.root,13.82+3.14*ready,63.2+.52*sin(2*t),26.5+1.14*cos(t));
      const high=impact.position.clone().add(vec(3.36*pull*(1-seat)+3.2*recoil+strain,lift+1.03*sin(PI*seat)+3.6*recoil,-.43*pull*(1-seat)-7.69*recoil));
      base.position.copy(stance).lerp(high,raise);
      const draw=sin(PI*pull),lower=sin(PI*back);
      base.position.z-=11.66*draw+10.1*lower;
      // Turn the palm over as the guard clears the shoulder. Finish
      // square to the wheel so both halves still share the impact point.
      const swing=pulse(t,138.96,.56);
      base.rotation.set((.69-.4*ready)*(1-raise)+tilt*raise+.097*recoil+.484*draw+.437*lower,
        (1.09+.17*ready)*(1-raise)+2.064*raise+.23*recoil+.288*swing,
        -.76-.129*ready-.392*raise+.45*recoil+.283*swing,'YZX');
      if(run>0 || flight || go>0) {
        const stride=sin(run*2*PI);
        const wrist=at(f.root,11.21+10.14*stride,62.55+.18*stride,27.93);
        base.position.lerp(wrist,go);
        // Carry the broken blade outside his right hip through the turn.
        // Its world yaw crosses the quaternion half-turn during this cut.
        const aim=f.root.rotation.y+PI+.379+.307*stride;
        base.rotation.set(THREE.MathUtils.lerp(base.rotation.x,.623+.321*stride,go),
          THREE.MathUtils.lerp(base.rotation.y,aim,go),
          THREE.MathUtils.lerp(base.rotation.z,-.745-.197*stride,go),'YZX');
      }
      hold(base);
      if(!tip||!crack)return;
      const q=Math.max(0,t-PIER.break);
      if(q===0){
        tip.position.copy(base.position);
        tip.quaternion.copy(base.quaternion);
      }else{
        const u=Math.min(.429,q);
        const pitch=-1.281+1.281*ease(q,.03,.414);
        tip.rotation.set(tilt+(.5*PI-tilt)*ease(q,0,.381),2.064+1.22*u,pitch,'YZX');
        tip.position.set(0,0,0);
        const centre=at(tip,38.69,.58,0);
        tip.position.copy(wound).sub(centre).add(vec(-29*u,Math.max(-64.8,1.2*u-450*u*u),25*u));
      }
      const heat=ease(t,142,PIER.break);
      crack.material.opacity=heat*.37*(1-recoil)+1.77*pulse(t,PIER.break,.077);
      for(const [i,piece] of sparks.entries()){
        const u=t-PIER.break-(i%7)*.009;
        piece.visible=u>=0 && u<.51;
        if(!piece.visible)continue;
        const x=138*sin(i*5.872),y=37+141*sin(i*2.14);
        piece.position.set(wound.x+u*x,wound.y+y*u-357*u*u,wound.z+u*(24+27*cos(i)));
        piece.visible=piece.position.y>0;
        piece.scale.x=1.23-.99*ease(u,.17,.49);
        piece.rotation.z=Math.atan2(y-714*u,x);
      }
    },
  };
}
