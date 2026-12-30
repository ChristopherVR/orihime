/** One right-hand fitting for the sword on Mars, in the court and
 * at the regulator. The blade runs along local X. Y is the spine. */
import { Euler, Matrix4, Quaternion, type Object3D } from 'three';
import type { Glove } from './fitting.ts';
import { cuffLength } from './grips.ts';
import { vec } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import type { V3 } from './toon.ts';

export const offset=5.84,pad=3.18;
const grip=[
  [.852,.59,.619],[.87,.804,.563],[.818,.672,.7],[.605,.439,.511],
] as const;
// X runs from the heel of the hand through the second knuckle.
// The thumb edge faces the guard, the basket covers the curled fingers.
export const basis=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(vec(0,-1,0),vec(0,0,1),vec(-1,0,0)));

export const leftBasis=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(vec(0,-1,0),vec(0,0,-1),vec(1,0,0)));
export const VANE_HILT=-2.86;
export const VANE_ROLL=-.586;

export function closeHand(g:Glove,curl:number,thumb:number,free:number){
  const stretch=1-curl;
  for(const [i,[a,b,c]] of grip.entries()){
    g.flex(i,(i-1.49)*.057*stretch,(.087+.197*free+.02*i)*stretch+a*curl,
      (.122+.39*free+.048*i)*stretch+b*curl,(.044+.26*free+.031*i)*stretch+c*curl);
  }
  g.oppose(.163+.678*thumb,.087-.546*thumb-.57*Math.sin(Math.PI*thumb),.014+.146*thumb,
    .24+1.435*thumb+.31*free);
}

/** The elbow bends in a plane through the shoulder and wrist. Use
 * the back of the held sword to choose that plane, so the gauntlet
 * turns with the blade as the point goes from low guard to the jaw. */
export function followHilt(f:Figure3,g:Glove){
  const orient=new Quaternion(),rot=new Euler();
  const position=vec(0,0,0),pole=vec(0,0,0),delta=vec(0,0,0);
  return (hilt:Object3D)=>{
    orient.copy(hilt.quaternion).multiply(basis);
    rot.setFromQuaternion(orient,'YZX');
    position.set(0,offset,pad).applyQuaternion(hilt.quaternion).add(hilt.position);
    pole.set(-cuffLength,0,0).applyQuaternion(orient).add(position);
    f.root.worldToLocal(pole);
    pole.z+=1.17;
    g.wrist(position,rot.y,rot.z,rot.x,pole.toArray() as V3);
    // The actor has priority during the run. Both halves move together
    // if the hand reaches full extension.
    hilt.position.add(delta.copy(g.hand.position).sub(position));
    g.hand.userData.holding=true;
  };
}
