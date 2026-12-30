/** The three chains pin to the tunic. The enameled wings and their
 * individual drops turn with the guard on each arm. */
import * as THREE from 'three';
import { Form } from './sculpt.ts';
import type { Kit, V3 } from './toon.ts';

const {sin, cos, PI}=Math;
const gold='#ffb950', gilt='#ffdb85', shadow='#461d25', velvet='#2a142d';
type Pattern=(u:number,v:number)=>[number,number];

function ruby(k:Kit,x:number,y:number,z:number,w:number,h:number){
  const mount=(d:number,r:number,col:string,deep:number) => {
    k.slab([[0,r*h],[w*r,0],[0,-h*r],[-w*r,0]],deep,col,
      {rot:[0,PI/2,0],at:[x+d,y,z],gloss:.55,bevel:.049*w,bare:d>0});
  };
  mount(0,1.12,'#220f21',w*.38);
  mount(.16*w,1,gold,w*.32);
  mount(.31*w,.77,'#5c1922',w*.13);
  const colors=['#f50832','#9a0537','#e50925','#ff4283'];
  for(let i=0;i<4;i++){
    const a=i*PI/2;
    const point=(b:number,r:number,d:number)=>[x+w*d,y+h*r*cos(b),z+w*r*sin(b)];
    const g=new THREE.BufferGeometry();
    const pts=[...point(a,.632,.39),...point(a+PI/2,.632,.39),...point(a,.012,.64)];
    g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    g.computeVertexNormals();
    k.add(g,colors[i]!,{bare:true,gloss:.81,glow:.88});
  }
  const at:V3=[x+w*.594,y+.171*h,z+.142*w];
  k.ball(.093*w,.11*h,.094*w,'#fff4c1',{at,n:6,glow:1.07,bare:true});
  if(w>1)k.ball(.038*w,.042*h,.22*w,'#ffe8ba',{at,n:6,glow:.77,bare:true});
}

export function wardenGuard(k:Kit,side:number){
  ruby(k,6.61,2.54,.68*side,2.06,2.72);
  k.torus(.487,.166,gold,{n:12,at:[6.78,-.61,.68*side],rot:[0,PI/2,0],gloss:.73});
  k.limb([6.78,-.91,.68*side],[6.49,-1.84,.68*side],.23,.14,gilt,{gloss:.68,n:7});
  ruby(k,6.49,-3.39,.68*side,.83,1.87);
}

export function wardenClasp(k:Kit){
  const buckle: [number,number][]=[[-3.07,1.81],[3.07,1.81],[3.07,-.69],[0,-2.61],[-3.07,-.69]];
  for(const [scale,x,metal] of [[1.09,9.52,velvet],[1,9.95,gold],[.72,10.35,'#ad5c1f'],[.65,10.56,gilt]] as const){
    k.slab(buckle.map(([a,b])=>[a*scale,b*scale]),.64,metal,{at:[x,5.16,0],rot:[0,PI/2,0],gloss:.63,bevel:.09,bare:scale!==1.09});
  }
  k.limb([10.99,6.26,0],[10.99,3.55,0],.135,.043,'#995324',{n:5});
}

export function wardenTunic(k:Kit,f:Form) {
  for(const s of [-1,1]) {
    const panel:Pattern=(u,v)=>{
      const edge=.26+.62*v+.138*sin(v*PI);
      return [3.52+v*(28.54+1.86*u),s*(.153+.067*v+u*edge)];
    };
    k.add(f.shell(panel,{out:2.71,nu:8,nv:16,thick:1.36}),'#94223b',{
      paint(c,p){c.multiplyScalar(.6+.44*THREE.MathUtils.smoothstep(p.y,6,28));}
    });
    for(const [u,width,color] of [[.016,.31,gold],[.91,.115,gold],[.961,.119,shadow],[1,.251,gold]] as const)
      k.add(f.seam(v=>panel(u,v),width,2.83,24),color,{gloss:.71,bare:true});
    // Raised red points above the yoke, with a darker return facet.
    const a=f.at(31.81,s*.68,2.88).toArray() as V3;
    k.slab([[-1.78,-.18],[1.37,-1.3],[1.81,1.89]],.83,'#a72e43',
      {rot:[-.12,s*PI/2,-.15],at:a,bevel:.08});
    // The outer and inner loops fall to different heights and cross.
    const pin:V3=[8.07,30.12,10.66];
    const loops:V3[][]=[
      [[12.71,26.13,.91],[12.99,25.13,3.43],[12,25.03,6.47],[10.57,26.19,8.92],pin],
      [[11.9,20.44,2.83],[13.5,20.83,3.77],[12.38,22.47,6.97],[10.22,24.79,9.78],pin],
      [[12.41,25.19,1.46],[13.44,22.24,3.68],[12.96,19.44,6.71],[11.17,19.36,8.98],[9.32,21.42,10.72],pin],
    ];
    for(const points of loops){
      const wire=new THREE.CatmullRomCurve3(points.map(([x,y,z])=>new THREE.Vector3(x,y,z*s)));
      k.add(new THREE.TubeGeometry(wire,33,.236,7),gold,{gloss:.69});
      k.add(new THREE.TubeGeometry(wire,33,.071,4),gilt,{at:[.107,.164,0],bare:true,gloss:.77});
    }
    k.ball(.56,.64,.58,gold,{at:[pin[0],pin[1],s*pin[2]],n:9,gloss:.67});
  }
  for (const [span,tone,off] of [[.357,velvet,3.26],[.124,gold,3.47]] as const){
    k.add(f.shell((u,v)=>[2.4+29.8*v,(u-.5)*span],{out:off,thick:.86,nu:5,nv:18}),tone,{gloss:.36});
  }
  for(const [y,width] of [[26.13,2.49],[13.53,1.12]] as const){
    ruby(k,f.at(y,0,4.12).x,y,0,width,1.49*width);
  }
}

/** The fan is cut from two fabrics. The ribs and lining on its concave
 * face remain visible in a frontal shot and in the shoulder reverse. */
export function wardenFan(k:Kit) {
  const f=new Form([[29,7,9,9.4],[35,8.2,11.2,11.94],[42,10,15.2,16.34],[48,12,18.5,20.06],[55,12,19.5,20.36]]);
  const top=(a:number)=>42.17-10.24*cos(a)+.78*sin(a)**2;
  const piece:Pattern=(u,v)=>{
    const a=1.49+u*(2*PI-2.98)+(.5-u)*.19*(1-v);
    return [31+v*(top(a)-31),a];
  };
  k.add(f.shell(piece,{out:0,thick:1.1,nu:42,nv:13}),'#43142b');
  const lining=f.shell(piece,{out:-1.12,thick:0,nu:42,nv:13});
  const idx=lining.index!;
  for(let i=0;i<idx.count;i+=3){
    const b=idx.getX(i);
    idx.setX(i,idx.getX(i+1));
    idx.setX(i+1,b);
  }
  lining.computeVertexNormals();
  k.add(lining,'#bd274c',{glow:.47,bare:true,paint(c,p){c.multiplyScalar(.58+.49*THREE.MathUtils.smoothstep(p.y,33,47));}});
  for(const out of [-1.21,.056]){
    for(let i=0;i<=10;i++){
      k.add(f.seam(t=>piece(i/10,t),.157,out,19),gold,{bare:true,gloss:.51});
    }
    k.add(f.seam(t=>piece(t,.79),.145,out,55),gold,{bare:true,gloss:.51});
  }
  for(const t of [0,1]){
    k.add(f.seam(v=>piece(t,v),.62,-.56,26),gold,{gloss:.63});
    k.ball(.71,.69,.701,gold,{at:f.at(...piece(t,1),-.56).toArray(),gloss:.64,n:12,bare:true});
  }
  k.add(f.seam(t=>piece(t,1),.691,-.55,67),gold,{gloss:.65});
  k.add(f.seam(t=>piece(t,1),.18,-1.16,67),gilt,{bare:true,gloss:.68});
}
