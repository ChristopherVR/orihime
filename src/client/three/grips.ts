import * as THREE from 'three';
import { part, type Kit, type Skin, type V3 } from './toon.ts';

type Arm = 'L' | 'R';
const down = new THREE.Vector3(0, -1, 0);
export const cuffLength = 16.9;

/** A wrist target and an elbow pole in the moving torso's coordinate frame.
 * The upper and lower sleeve keep their actual lengths as the actor turns. */
export function placeArm(upper: THREE.Group, lower: THREE.Group, wrist: THREE.Vector3, pole: THREE.Vector3, length = cuffLength): void {
  const arm = -lower.position.y;
  const dir = wrist.clone().sub(upper.position);
  const reach = Math.min(arm + length - 0.0001, Math.max(Math.abs(arm - length) + 0.0001, dir.length()));
  dir.normalize();
  const along = (arm * arm - length * length + reach * reach) / (2 * reach);
  const out = pole.addScaledVector(dir, -pole.dot(dir)).setLength(Math.sqrt(Math.max(0, arm * arm - along * along)));
  const elbow = out.addScaledVector(dir, along);
  upper.quaternion.setFromUnitVectors(down, elbow.clone().normalize());
  dir.multiplyScalar(reach).sub(elbow).normalize().applyQuaternion(upper.quaternion.clone().invert());
  lower.quaternion.setFromUnitVectors(down, dir);
}

/** A padded grip on each rail. The four fingers curl under the back plate, the thumbs lie on the glass border. */
export function reader(skin: Skin, glove: string) {
  const pad = part(skin, 'reader:' + glove, (k) => {
    k.box(20, 1.65, 26, '#253149', { r: 0.76 });
    k.box(17.8, 0.32, 23.4, '#102333', { at: [0, 0.86, 0], r: 0.28 });
    k.box(16.6, 0.16, 21.7, '#15667a', { at: [0, 1.07, 0], glow: 0.43, r: 0.09 });
    k.box(1.55, 0.1, 20.4, '#6ad7eb', { at: [6.65, 1.2, 0], glow: 0.94, r: 0 });
    for (let i = 0; i < 5; i++) k.box(0.48, 0.12, i === 3 ? 7 : 13, '#9de9ff', { at: [3.7 - 2 * i, 1.23, -2], glow: 0.92, r: 0 });
    k.box(4.4, 0.4, 11, '#556981', { at: [0, -0.91, 0], r: 0.37 });
    for (const z of [-1, 1]) {
      k.box(5.5, 0.62, 0.4, '#d2a252', { at: [5, 0.03, z * 12.94], r: 0.2 });
      k.limb([-6, -2.6, z * 15.7], [-1, -1.3, z * 15.24], 2.03, 2.21, glove);
      for (let i = 0; i < 4; i++) {
        const x = -4.92 + 1.48 * i,
          tip = 10.2 - 1.64 * Math.sin((Math.PI * i) / 3);
        k.limb([x, -1.85, z * 15.1], [x + 0.77, -2.22, z * 12.7], 0.91, 0.82, glove);
        k.limb([x + 0.77, -2.22, z * 12.7], [x + 1.33, -1.74, z * tip], 0.84, 0.68, glove);
      }
      k.limb([-4.9, -1.06, z * 15.1], [-3.16, 1.41, z * 14.18], 1.26, 1.09, glove);
      k.limb([-3.16, 1.41, z * 14.18], [-0.42, 1.8, z * 11.92], 1.1, 0.84, glove);
    }
  });
  pad.name = 'Data tablet';
  return pad;
}

export const padWrist = (side: Arm) => new THREE.Vector3(-6.3, -2.65, side === 'R' ? 15.7 : -15.7);

export function railGloves(skin: Skin, glove: string) {
  return part(skin, 'rail grips:' + glove, (k) => {
    for (const z of [-1, 1]) {
      k.limb([-5.5, 3.4, z * 14], [-0.15, 3.77, z * 14], 2.37, 2.04, glove);
      for (let j = 0; j < 4; j++) {
        const w = z * (11.37 + 1.74 * j);
        k.limb([-1.5, 3.64, w], [2.36, 2.74, w], 1.14, 0.98, glove);
        k.limb([2.36, 2.74, w], [3.17, -0.41, w], 0.98, 0.88, glove);
        k.limb([3.17, -0.41, w], [2.1, -2.16, w], 0.88, 0.74, glove);
      }
      k.limb([-4.9, 3.05, z * 12.7], [-3.3, 1.08, z * 10.01], 1.31, 1.1, glove);
      k.limb([-3.3, 1.08, z * 10.01], [-2.92, -1.13, z * 10.42], 1.11, 0.92, glove);
    }
  });
}
export const barWrist = (side: Arm) => new THREE.Vector3(-5.55, 3.4, side === 'R' ? 14 : -14);

// Torso coordinates. The right hand closes around the left wrist, behind
// the belt. Both elbows are solved from these same cuff targets.
export const restWrist = (side: Arm) => side === 'R'
  ? new THREE.Vector3(-14.17,6.45,5.84)
  : new THREE.Vector3(-11.75,5.43,-4.92);

export function handsBehind(skin: Skin, glove: string) {
  const g = part(skin,'parade rest:'+glove,(k)=>{
    k.limb(restWrist('L').toArray(),[-11.71,4.6,.89],2.19,2.08,glove,{n:12});
    k.ball(1.72,2.55,2.86,glove,{at:[-11.96,4.69,.02],n:12});
    for(let i=0;i<4;i++){
      const y=6.56-i*1.27;
      digit(k,[[-11.77,y,.45],[-11.62,y-.27,2.69],[-11.64,y-.48,5.46-.36*i],[-11.43,y-.75,6.12-.36*i]],.69,glove);
    }
    k.limb(restWrist('R').toArray(),[-14.66,5.76,-.22],2.16,2.31,glove,{n:12});
    k.ball(1.84,2.85,2.97,glove,{at:[-14.73,5.76,-.15],n:14});
    for(let i=0;i<4;i++){
      const z=-3.69+i*1.33;
      digit(k,[[-14.87,5.63,z+.8],[-14.41,3.52,z+.36],[-13.29,2.61,z],[-11.32,2.77,z]],.75,glove);
    }
    digit(k,[[-14.21,6.74,1],[-13.96,7.95,-.78],[-12.69,8.09,-2.39],[-11.46,7.33,-3.19]],.94,glove);
  });
  g.name='Hands behind back';
  return g;
}

export const adultWrist = new THREE.Vector3(3.46, 5.39, -.24);
export const childWrist = new THREE.Vector3(-5.67, -.57, .34);

export const familyGloves = { mother: '#ffedd1', daughter: '#ffc05e' };
const { mother: ivory, daughter: honey } = familyGloves;

/** A tapered, rounded finger. The centre line goes through the knuckles.
 * Closing the distal end avoids a separate ball at every joint. */
function digit(k: Kit, path: V3[], r: number, color: string): void {
  const curve = new THREE.CatmullRomCurve3(path.map((p)=>new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve,16,r,9);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3(), center = new THREE.Vector3();
  for (let i=0;i<=16;i++) {
    curve.getPointAt(i/16, center);
    const radius=(1.1-.24*i/16) * Math.sqrt(Math.max(.0001, 1 - Math.max(0,(i-13)/3)**2));
    for (let j=0;j<10;j++) {
      const a=i*10+j;
      v.fromBufferAttribute(p,a).sub(center).multiplyScalar(radius).add(center);
      p.setXYZ(a,v.x,v.y,v.z);
    }
  }
  g.computeVertexNormals();
  k.add(g,color);
}

/** The mother's left hand hangs vertically around the little palm. Her
 * fingers hook under it, her thumb rests on the knuckle of the index. */
export function handhold(k: Kit): void {
  k.limb(adultWrist.toArray(), [2.08,1.37,-.32],2.29,2.42,ivory,{n:15,bare:true});
  k.ball(2.03,3.01,2.96,ivory,{at:[1.77,1.32,-.38],rot:[-.06,0,-.36],n:18});
  k.limb(childWrist.toArray(),[-2.04,.02,.29],1.59,1.88,honey,{n:14,bare:true});
  k.ball(2.38,1.76,2.16,honey,{at:[-1.54,.23,.18],rot:[-.07,.1,.1],n:16});
  for (let i=0;i<4;i++){
    const z = (i-1.5)*1.34-.36;
    const up = (i-1.27)**2*.22;
    digit(k,[[1.98,.88+up,z],[1.49,-1.45+up,z],[-.18,-2.72+up,z],[-1.96,-2.37+up,z],[-2.85,-1.17+up,z]],.706,ivory);
  }
  digit(k,[[2.43,2.47,1.12],[.91,2.51,1.98],[-.99,2.24,2.04],[-2.22,1.98,2.48],[-3.65,.89,2.39]],.91,ivory);
  digit(k,[[-4.67,-.14,-.19],[-3.46,1.15,-.92],[-2.4,1.72,-1.79],[-1.8,1.58,-2.17]],.57,honey);
}

/** The smaller fingers curl across the gloved thumb, with their pivot
 * still inside the child's palm when the grip relaxes. */
export function littleFingers(k: Kit): void {
  for (let i=0;i<4;i++){
    const y=.87-i*.79;
    const reach=[2.91,3.61,3.34,2.71][i]!;
    digit(k,[[0,y,-.46],[.89,y-.14,.66],[reach*.72,y-.09,1.08],[reach,y+.08,.87],[reach+.44,y+.23,.32]],.447,honey);
  }
}
