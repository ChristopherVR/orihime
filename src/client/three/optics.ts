import * as THREE from 'three';
import type { Kit, V3 } from './toon.ts';

/** Mira's glass is domed. The reflected strips follow the convex surface
 * so their silhouette foreshortens with the same lens as the brass rim. */
export function goggles(k: Kit, s: number) {
  const rot: V3 = [0,-s*.273,-1.024];
  const tilt = new THREE.Euler(...rot);
  const axis = new THREE.Vector3(0,1,0).applyEuler(tilt);
  const center = new THREE.Vector3(15.03,12.84,s*5.88);
  const at = (h:number) => center.clone().addScaledVector(axis,h).toArray();
  const ring = (r:number, height:number, tube:number, color:string) => {
    k.add(new THREE.TorusGeometry(r,tube,6,36).rotateX(-Math.PI/2), color, {at:at(height),rot,bare:true,gloss:.63});
  };
  k.tube(4.86,4.69,2.73,'#2b1f2a',{at:at(-1.23),rot,n:32});
  k.tube(4.55,4.59,1.47,'#845937',{at:at(.33),rot,n:32,gloss:.48});
  k.tube(4.53,4.4,.89,'#b1814f',{at:at(1.19),rot,n:32,bare:true,gloss:.53});
  k.tube(4.18,4.17,.28,'#e9bd77',{at:at(1.54),rot,n:32,bare:true,gloss:.65});
  k.tube(3.86,3.84,.21,'#241c28',{at:at(1.7),rot,n:32,bare:true});
  ring(4.66,-.27,.163,'#684233');
  ring(4.54,.57,.063,'#ffdd90');
  ring(4.54,.72,.073,'#492a26');
  ring(4.16,1.61,.13,'#ffe09e');
  ring(3.77,1.8,.119,'#5f412f');
  for (let i=0; i<6; i++) {
    const a=i*Math.PI/3;
    const p=new THREE.Vector3(4.49*Math.cos(a),.19,4.49*Math.sin(a)).applyEuler(tilt).add(center);
    k.ball(.184,.18,.18,'#efc993',{at:p.toArray(),n:6,bare:true,gloss:.4});
  }
  const height=(x:number,z:number)=>1.865+.49*(1-(x*x+z*z)/13.69);
  const lens=new THREE.SphereGeometry(1,36,10,0,Math.PI*2,0,Math.PI/2);
  // Evenly spaced meridians, parabolic crown and a steep roll into the seal.
  const pos=lens.getAttribute('position');
  for(let i=0; i<pos.count; i++){
    const x=pos.getX(i)*3.69,z=pos.getZ(i)*3.69;
    pos.setXYZ(i,x,height(x,z),z);
  }
  lens.computeVertexNormals();
  const deep=new THREE.Color('#082536'), surface=new THREE.Color('#0c6069');
  const window=new THREE.Color('#6ad5c8');
  const world=new THREE.Vector3();
  const invMatrix=new THREE.Matrix4().makeRotationFromEuler(tilt).invert();
  k.add(lens,'#124b52',{at:at(0),rot,bare:true,gloss:.13,
    paint: (c,p)=>{
      world.copy(p).sub(center).applyMatrix4(invMatrix);
      const {x,z} = world;
      const rim=Math.min(1,(x*x+z*z)/13.64);
      const reflection=Math.exp(-((x+1.1)**2*.17+(z+.56)**2*.28));
      c.copy(deep).lerp(surface,(1-x/3.7)*.47).lerp(window,reflection*.44)
        .multiplyScalar((1.2-.56*rim**2)*(1+.23*Number(Math.abs(x-z*.87)<1)));
    }});
  const streak = (x0:number,z0:number,x1:number,z1:number,radius:number,color:string) => {
    const path: THREE.Vector3[]=[];
    for(let i=0;i<=9;i++){
      const t=i/9, x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;
      path.push(new THREE.Vector3(x,height(x,z)+.038,z).applyEuler(tilt).add(center));
    }
    k.lock(path.map(v=>v.toArray()),radius,color,{n:10,tip:.02,glow:1.06});
  };
  streak(-2.11,-2.56,1.94,2.31,.26,'#98f0e5');
  streak(-2.56,-1.93,-.76,.06,.096,'#d5fff5');
  streak(-1.15,-1.49,1.11,1.09,.081,'#e4fff6');
}
