import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import { civilian } from './travellers.ts';
import type { Tracks } from './footprints.ts';
import { adultWrist, childWrist, handhold, littleFingers } from './grips.ts';

/** One pair of hands from the harbour through the evacuation. */
export function family(s: FilmSet, walking = false) {
  const outfit = civilian(0);
  const mother = s.extra({
    ...outfit, outfit: 'duffle', soft: true, walking,
    look: { ...outfit.look, style: 'bun', age: .39, hair: '#573336', coat: '#285267', skin: '#b57b53' },
  }, 158, -24, 1.5);
  const daughter = s.extra({ ...civilian(1, .69), outfit: 'duffle', scarf:'#e5bb87', walking }, 102, -22, 1.67);
  const clasp = s.make('Family handhold', handhold);
  const fingers = s.make('Little fingers', littleFingers, -3.2, .02, 1.57);
  clasp.add(fingers);
  // These gloves replace the two open hands at the ends of the sleeves.
  clasp.traverse(o => o.userData.wrists = { [mother.root.id]: 'left', [daughter.root.id]: 'right' });
  mother.root.name = 'Mother';
  daughter.root.name = 'Daughter';
  const hand = new THREE.Vector3(), pole = new THREE.Vector3();
  const grip = (squeeze: number) => {
    fingers.rotation.y = -.095 + .17*squeeze;
    fingers.rotation.z = -.04 + .1*squeeze;
    mother.reach('L', clasp.localToWorld(hand.copy(adultWrist)), pole.set(-.72,-1,-.36));
    daughter.reach('R', clasp.localToWorld(hand.copy(childWrist)), pole.set(-.31,-1,.36));
  };
  return { mother, daughter, clasp, grip };
}

export function walkTogether(s: FilmSet, x: number, z: number, size: number, speed: number, snow?: Tracks) {
  const { mother, daughter, clasp, grip } = family(s, true);
  const winter = !!snow;
  snow?.line(x+26*size,z,speed,size,64,0,5.1);
  snow?.line(x-26*size,z+4*size,speed,.69*size,64,.27,5.1);
  for (const g of [mother.root, daughter.root, clasp]) g.scale.multiplyScalar(size);
  mother.root.rotation.y = daughter.root.rotation.y = Math.PI / 2;
  const adult = new THREE.Vector3(), child = adult.clone(), target = adult.clone();
  s.tick(({t}) => {
    const depth = z - speed*t;
    const phase = speed*t/(size*64);
    const step = 2*Math.PI*phase;
    mother.root.position.set(x + 26*size,0,depth);
    daughter.root.position.set(x - 26*size,0,depth + 4*size);
    mother.walk(phase,64,winter ? .127 : .053);
    daughter.walk(phase/.69 + .27,64,winter ? .096 : .057);
    const answer = THREE.MathUtils.smoothstep(t,2.3,3.7) * (1-THREE.MathUtils.smoothstep(t,4.1,5.67));
    const ask = THREE.MathUtils.smoothstep(t,1.74,3.11) * (1-THREE.MathUtils.smoothstep(t,3.8,4.92));
    mother.eyes(adult);
    daughter.eyes(child);
    mother.lookAtPoint(target.set(adult.x,adult.y + (winter?-6:4),depth-54*size).lerp(child,answer*.73));
    daughter.lookAtPoint(target.set(child.x,child.y+9*size,depth-54*size).lerp(adult,ask*.82));
    clasp.position.set(x, size*(59.8+Math.sin(step)*.91+1.26*answer), depth-size*(7.1 + Math.cos(step)*3.74));
    clasp.rotation.set(.105*Math.sin(step),-.1,.08+.09*answer);
    grip(.35+.61*answer);
  });
}
