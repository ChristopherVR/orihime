import * as THREE from 'three';
import { singer } from './models.ts';
import type { Craft3 } from './ships.ts';
import { Skin } from './toon.ts';

const { PI, sin } = Math;
const X = new THREE.Vector3(1,0,0), Y = new THREE.Vector3(0,1,0), Z = new THREE.Vector3(0,0,1);

/** Each instance owns the bones. Its ink shell uses the identical joint palette
 * and weights, so it cannot lag a frame behind a fast-moving fin. */
export function leviathan(): Craft3 {
  const root = singer.rig();
  root.name = 'Singer';
  const skin = new Skin(0, true);
  skin.width.value = .00088;
  const luminous = new THREE.MeshBasicMaterial({vertexColors:true});
  skin.layers.push(luminous);
  const shells: THREE.SkinnedMesh[] = [];
  const rigs = new Set<THREE.Skeleton>();
  root.traverse(mesh => {
    if (!(mesh instanceof THREE.SkinnedMesh)) return;
    const g = mesh.geometry;
    if (!g.hasAttribute('gloss')) {
      g.setAttribute('gloss', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count),1));
      g.setAttribute('onorm',g.getAttribute('normal'));
    }
    rigs.add(mesh.skeleton);
    mesh.material = mesh.name === 'Eyes' ? skin.light : mesh.name === 'Photophores' ? luminous : skin.solid;
    // Fixed envelope includes both ends of every swimming stroke.
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(-44,0,0),385);
    mesh.receiveShadow = mesh.castShadow = mesh.name === 'Whale';
    if (mesh.name !== 'Whale') return;
    const line = mesh.clone(false);
    line.name = 'Contour';
    line.material = skin.ink;
    line.castShadow = line.receiveShadow = false;
    line.bind(mesh.skeleton,mesh.bindMatrix);
    shells.push(line);
  });
  for (const line of shells) root.getObjectByName('Whale')!.parent!.add(line);
  skin.solid.addEventListener('dispose', () => { for (const rig of rigs) rig.dispose(); });
  root.updateMatrixWorld(true);
  const rotation = new THREE.Quaternion();
  function joint(name: string) {
    const bone = root.getObjectByName(name);
    if (!(bone instanceof THREE.Bone)) throw new Error('Missing Singer joint '+name);
    const rest = bone.quaternion.clone();
    const inverse = bone.getWorldQuaternion(new THREE.Quaternion()).invert();
    const [x,y,z] = [X.clone().applyQuaternion(inverse), Y.clone().applyQuaternion(inverse), Z.clone().applyQuaternion(inverse)] as const;
    return (roll: number, yaw: number, pitch: number) => {
      bone.quaternion.copy(rest);
      if (roll) bone.quaternion.multiply(rotation.setFromAxisAngle(x,roll));
      if (yaw) bone.quaternion.multiply(rotation.setFromAxisAngle(y,yaw));
      if (pitch) bone.quaternion.multiply(rotation.setFromAxisAngle(z,pitch));
    };
  }
  const chain = (s:string,n:number,first=0) => Array.from({length:n},(_,i)=>joint(s+(i+first)));
  const chest = joint('Breath'), spine = chain('Spine',7,1);
  const sides = (['L','R'] as const).map(tag=>({
    side:tag==='R'?1:-1, fin:chain('Pectoral'+tag,5), fluke:chain('Fluke'+tag,3), streamer:chain('Feel'+tag,6),
  }));
  return { root, skin, pose(t,s) {
    const a = t * (2*PI/3);
    const force = s.limp ? .33 : 1 + .4*s.power;
    const swing = a + .2*sin(a*.5);
    chest(.083*sin(a*.5), .04*sin(a*.5+.42), s.limp ? -.18 : .038*sin(a)+.025*s.power);
    spine.forEach((turn,j) => {
      const i = j+1;
      turn(.006*sin(a*.5-i*.16),.034*sin(a*.5-i*.5),(.038+i*.018)*sin(swing-i*.43)*force);
    });
    for (const {side,fin,fluke,streamer} of sides) {
      fin.forEach((turn,i)=>turn(-side*((.16-i*.014)*sin(swing-i*.52+.7)*force+s.power*.036),0,0));
      fluke.forEach((turn,i)=>turn(side*.088*sin(swing-3-i*.28),0,.025*sin(a-3.7)));
      streamer.forEach((turn,i)=>turn(0,.085*side*sin(a-i*.74),.135*sin(a-i*.64)));
    }
    luminous.color.setScalar(1.25 + .84*(.5+.5*sin(2*a+.2))**3 + 1.2*s.power);
  }};
}
