import * as THREE from 'three';
import type { Glove } from './fitting.ts';
import { at, ease, vec } from './lastWatch.ts';
import type { V3 } from './toon.ts';

const {PI}=Math;
const shape=[
  [-.14527,.3785,.30329,.1371],[-.015,.39036,.25234,.13078],
  [.083,.39856,.22068,.17408],[.21,.40612,.26442,.20441],
] as const;
const rx=(n:number)=>new THREE.Matrix4().makeRotationX(n);
const rz=(n:number)=>new THREE.Matrix4().makeRotationZ(n);
const hand=rz(.507).multiply(rx(-PI/2+.01337)).multiply(rz(.20788));
const flip=(x:number,z:number)=>new THREE.Matrix4().makeScale(x,1,z);
const orient=(m:THREE.Matrix4)=>new THREE.Quaternion().setFromRotationMatrix(m);
const basis=[orient(hand),orient(flip(-1,1).multiply(hand).multiply(flip(1,-1)))];

/** In the page's own frame the ink faces +Z. The thumb is on the
 * ink side, the other four pads on the verso. Reflect both axes for
 * the other hand so that the thumb still faces the wrist's midline. */
export function paperGrip(g:Glove,leaf:THREE.Group,width:number,u:number,angle=0,release=0,depth=0) {
  const side=g.hand.scale.z>0?-1:1;
  const {scale}=g;
  const atEdge=width*.5+4.27528*scale;
  const local=vec(side*(atEdge+9.2*release),u-3.5*scale-1.93*release,-1.16233*scale-depth);
  const turn=new THREE.Quaternion().setFromAxisAngle(vec(0,0,1),angle);
  const point=at(leaf,...local.applyQuaternion(turn).toArray());
  const align=leaf.quaternion.clone().multiply(turn).multiply(basis[side<0?0:1]!);
  return {point,align,release};
}

export function pressPaper(g:Glove,{point,align,release}:ReturnType<typeof paperGrip>,pole:V3,travel=0) {
  const angle=new THREE.Euler().setFromQuaternion(align,'YZX');
  g.wrist(point,angle.y,angle.z,angle.x,pole);
  const open=ease(release,0,.632);
  for(const [i,[fan,a,b,c]] of shape.entries()){
    const drift=[-.174,-.018,.093,.29][i]!;
    const flex=[.062,.06,.044,.081][i]!+.114+.018*i;
    const mid=[.121,.089,.127,.135][i]!+.153+.043*i;
    g.flex(i,fan*(1-travel)+.41*drift*travel,(a-.119*open)*(1-travel)+flex*travel,
      (b-.07*open)*(1-travel)+mid*travel,c+(.228-c)*travel,.068*(i-1.21)*travel);
  }
  g.oppose(.97322-.75722*travel,.04044+.21656*travel,
    (.07169+.221*open)*(1-travel)+.028*travel,.60889-.36889*travel);
}
