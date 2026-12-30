/** Shared lighting and props for the last calls. One unit is about
 * 14 mm at the height of an adult actor. */
import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import type { Kit, V3 } from './toon.ts';

const {sin,cos,PI,sqrt,max} = Math;
export const lamp='#ffcd78', brass='#b07944', bronze='#613b30', navy='#2e2d44', ink='#161329';
export const front:V3=[PI/2,0,0];
export const ease=THREE.MathUtils.smoothstep;
export const pulse=(t:number,at:number,width:number)=>Math.exp(-(((t-at)/width)**2));
export const vec=(...v:V3)=>new THREE.Vector3(...v);
export const frontOf=-PI/2;
export const at=(root:THREE.Object3D,...p:V3)=>root.localToWorld(vec(...p));

export function interior(s:FilmSet,side=1) {
  s.gate=16/9;
  s.light('#ffe5c5',2.17,'#9896d2','#634865',1.24,[.72*side,.37,.89],
    {rim:'#93c6fa',shade:'#301b49',warm:'#ffbd76',reach:325});
  s.lights.sun.castShadow=false;
  s.para=.39;
}

export function focus(s:FilmSet, ...subjects:THREE.Object3D[]) {
  s.insert={cut:0,side:'after',aperture:.248,subjects};
}

/** The dark seam on each knuckle is formed by the cut of the leather.
 * Each successive segment has a smaller pad and tapers at the fingertip. */
export function digit(k: Kit, points:V3[], r:number, colour:string, bare=false) {
  const n=points.length;
  for(let i=1;i<n;i++){
    const h=r*(1-.21*(i-1)/(n-1));
    k.limb(points[i-1]!,points[i]!,h,h*(i===n-1?.72:.87),colour,{bare});
  }
  k.ball(.66*r,.65*r,.66*r,colour,{at:points[n-1]!,n:8,bare:true});
}

/** A flexible lead hangs between moving terminals. Keep its length by
 * solving for the sag along gravity. Parallel transport of the cross
 * section avoids a half turn where a strand happens to be vertical. */
export function flex(s:FilmSet, radius:number, colour:string, coil=0) {
  const rings=coil ? 296 : 43, around=7, count=(rings+1)*around;
  const buffer=new Float32Array(count*3), normals=new Float32Array(count*3);
  const idx:number[]=[];
  for(let i=0;i<rings;i++) for(let j=0;j<around;j++){
    const a=i*around+j,b=i*around+(j+1)%around;
    idx.push(a,b,a+around,b,b+around,a+around);
  }
  const g=new THREE.BufferGeometry();
  const pos=new THREE.BufferAttribute(buffer,3).setUsage(THREE.DynamicDrawUsage);
  const norm=new THREE.BufferAttribute(normals,3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',pos);
  g.setAttribute('normal',norm);
  g.setIndex(idx);
  const line=s.add(new THREE.Mesh(g,new THREE.MeshToonMaterial({color:colour,side:THREE.DoubleSide})));
  line.name=coil?'Coiled handset cord':'Headset lead';
  line.frustumCulled=false;
  s.own(g);
  const path=Array.from({length:rings+1},()=>new THREE.Vector3());
  const axis=new THREE.Vector3(),normal=new THREE.Vector3(),binormal=new THREE.Vector3();
  const frame=(dir:THREE.Vector3,i:number)=>{
    if(i===0) normal.set(0,0,1);
    if(Math.abs(normal.dot(dir))>.999) normal.set(1,0,0);
    binormal.crossVectors(dir,normal).normalize();
    normal.crossVectors(binormal,dir);
  };
  const pose=(a:THREE.Vector3,b:THREE.Vector3,length:number,swing=0)=>{
    const dx=b.x-a.x, dy=b.y-a.y, dz=b.z-a.z;
    // Sum the lengths of the chords in an eight-part trial parabola.
    let lo=0, hi=max(length*.56,1);
    for(let j=0;j<9;j++){
      const sag=(lo+hi)*.5;
      let len=0;
      for(let k=0;k<8;k++){
        const h=(k+.5)-4;
        len+=sqrt(dx*dx+(dy+h*sag)**2+(dz-h*swing)**2)*.125;
      }
      if(len<length)lo=sag; else hi=sag;
    }
    for(let i=0;i<=rings;i++){
      const u=i/rings, d=4*u*(1-u), p=path[i]!;
      p.lerpVectors(a,b,u);
      p.y-=lo*d;
      p.z+=swing*d;
      if(coil){
        frame(axis.set(dx,dy-4*lo*(1-2*u),dz+4*swing*(1-2*u)).normalize(),i);
        const turn=u*PI*54, h=coil*ease(d,0,.32);
        p.addScaledVector(normal,h*cos(turn)).addScaledVector(binormal,h*sin(turn));
      }
    }
    for(let i=0;i<=rings;i++){
      const p=path[i]!;
      frame(axis.subVectors(path[Math.min(rings,i+1)]!,path[max(0,i-1)]!).normalize(),i);
      for(let j=0;j<around;j++){
        const u=j*2*PI/around,n=i*around+j;
        const x=normal.x*cos(u)+binormal.x*sin(u);
        const y=normal.y*cos(u)+binormal.y*sin(u);
        const z=normal.z*cos(u)+binormal.z*sin(u);
        pos.setXYZ(n,p.x+x*radius,p.y+y*radius,p.z+z*radius);
        norm.setXYZ(n,x,y,z);
      }
    }
    pos.needsUpdate=norm.needsUpdate=true;
  };
  return {line,pose};
}

/** Warm enamel, fire-gilt rim and a ring of shadow cast onto the table. */
export function china(k:Kit) {
  const ivory='#f1d3ab';
  k.lathe([[.05,.06],[2.61,.06],[2.76,.39],[3.35,6.63],[3.28,6.78],[3.09,6.76],[2.96,6.51],[2.54,2.86],[.05,2.86]],ivory,{n:40});
  for(const h of [.47,5.8,6.54])k.torus(2.73+.099*h,.091,brass,{at:[0,h,0],rot:front,n:32,gloss:.47,bare:true});
  k.lock([[2.79,5.71,0],[5.76,5.44,0],[5.57,3.07,0],[3.04,1.41,0]],.47,ivory,{n:17});
  k.tube(2.97,2.97,.18,'#4e2324',{at:[0,6.06,0],n:32});
  k.torus(2.82,.11,'#b47942',{at:[0,6.13,0],rot:front,bare:true});
}

/** A soft contact edge under small props. Keep it on the parent so that a
 * plate and its shadow slide across the table at exactly the same speed. */
export function contact(s:FilmSet,root:THREE.Object3D,x:number,z:number,r:number,depth=r,y=.033) {
  const cloud=new THREE.CircleGeometry(1,48);
  s.own(cloud);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 q; void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q; void main(){gl_FragColor=vec4(.009,.003,.014,.63*(1.-smoothstep(.28,1.,length(q))));}',
  });
  const shade=new THREE.Mesh(cloud,material);
  shade.scale.set(r,depth,1);
  shade.position.set(x,y,z);
  shade.rotation.x=-PI/2;
  root.add(shade);
}

export function steam(s:FilmSet,x:number,y:number,z:number,h=14) {
  const group=s.add(new THREE.Group(),x,y,z);
  group.name='Rising steam';
  for(let i=0;i<27;i++){
    const fog=s.glow('#ffe6d5',1,.049,0,0,0);
    group.add(fog);
    s.tick(({t})=>{
      const v=(i/27+t*.38)%1;
      const fan=v*(sin(6.4*v+t*1.69)+.36*sin(8.73*v-1.53*t));
      fog.position.set(fan*1.57+(i%2-.5)*(1+2*v),v*h,.7*sin(5*v+2*t));
      fog.material.opacity=.038*sin(PI*v);
      fog.scale.set(2+3*v,3.77+4*v,1);
    });
  }
  return group;
}

export function shade(k:Kit){
  k.lathe([[10.77,.04],[10.46,1.34],[8.61,3.27],[6.1,5.4],[4.9,6.33],[3.46,7.04],[1.26,7.29]],bronze,{n:42,gloss:.52});
  k.tube(10.87,10.77,.471,brass,{at:[0,.19,0],n:42,gloss:.59});
  k.tube(10.51,10.7,.32,'#ffe099',{at:[0,-.046,0],n:42,glow:1.17});
  k.ball(3.7,2.65,3.7,'#fff6bf',{at:[0,.92,0],glow:1.56,n:21});
  k.torus(3.54,.224,brass,{at:[0,6.99,0],rot:front,n:28});
  k.tube(1.57,1.49,2.43,brass,{at:[0,8.18,0]});
  for (let i=0;i<12;i++){
    const t=i*PI/6;
    k.lock([[sin(t)*10.5,.61,cos(t)*10.5],[sin(t)*8.71,3.31,cos(t)*8.71],
      [sin(t)*4.86,6.42,cos(t)*4.86]],.07,'#d4924b',{bare:true,n:9});
  }
}
