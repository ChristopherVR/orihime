/** The rescue wing’s three-dimensional interceptor. Keep the two material
 * batches and the optional gold livery shared across every flight. */
import * as THREE from 'three';
import { kite as piece } from './models.ts';
import { type Kit, part, Plume, Skin } from './toon.ts';


export function fuselage(k: Kit, gold=false, ejected=false, paint?: string) {
  for (const name of ['hull','markings','bell','rims','steel','canopy','glint','heat']) {
    if (ejected && (name==='canopy' || name==='glint')) continue;
    const { geometry, color } = piece(name);
    const tone = name==='markings' && (gold || paint) ? paint ?? '#ffc350' : '#' + color.getHexString();
    const glow = name==='heat' ? 2.41 : name==='glint' ? 1.14 : undefined;
    k.add(geometry,tone,{
      glow, gloss:name==='canopy' ? .87 : name==='steel' || name==='rims' ? .63 : .24,
      paint(p,v) {
        if (glow) return;
        p.multiplyScalar(.74+.28*THREE.MathUtils.smoothstep(v.y,-4,6));
        if(name==='canopy') p.multiplyScalar(.54+.74*THREE.MathUtils.smoothstep(v.y,6,12));
      }
    });
  }
}

export function interceptor(gold=false, ejected=false) {
  const skin=new Skin(0,true);
  const root=part(skin,'kite-'+Number(gold)+'-'+Number(ejected),k=>fuselage(k,gold,ejected));
  root.name=gold?'Kite • Gold flight':'Kite';
  const lights=new Set<THREE.Material>();
  const motors=[-14.1,14.1].map(z=>{
    const jet=new Plume(79,13,gold?'#ffc154':'#46eaff');
    jet.root.position.set(-36,.5,z);
    jet.root.traverse(m=>{
      if(m instanceof THREE.Mesh || m instanceof THREE.Sprite) lights.add(m.material);
    });
    root.add(jet.root);
    return jet;
  });
  return {
    root,
    set(t:number,thrust=1) { for(const motor of motors) motor.set(thrust,t); },
    dispose() {
      skin.dispose();
      for (const m of lights) m.dispose();
    },
  };
}
