/** The empty place on both shores. Wrist heights are in actor units,
 * measured from the top of the plank, so the two ages share a gesture. */
import * as THREE from 'three';
import { fitting, type Glove } from './fitting.ts';
import { contact, ease } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

export function glove(s:FilmSet,f:Figure3,side:'L'|'R',colour:string,style:'knit'|'leather'|'flight'|'regency'='knit'){
  return fitting(s,f,side,style,colour,f.root.name+' '+side+' glove');
}

export function imprint(s:FilmSet){
  const shadow=s.add(new THREE.Group());
  shadow.name='Reserved place';
  contact(s,shadow,4.86,0,6.78,5.02,.064);
  contact(s,shadow,2.82,0,4.27,3.32,.052);
  for(const [x,z] of [[5.87,4.69],[10.66,3.19],[11.13,.86],[10.89,-1.33],[9.44,-3.25]] as const)
    contact(s,shadow,x,z,3.74,1.33,.058);
  return shadow;
}

/** She lifts her hand from his coat, reaching out with the index finger.
 * The little finger settles last. It is a hand at rest, never a salute. */
export function keepPlace(glove:Glove,start:THREE.Vector3,rest:THREE.Vector3,k:number,yaw:number,pole:V3,shadow:THREE.Group,forward=Math.PI){
  const {scale}=glove;
  const point=start.clone().lerp(rest,k);
  const arc=Math.sin(Math.PI*k);
  point.y+=2.433*k*scale+7.8*arc;
  const angle=yaw-(yaw-forward)*(1-ease(k,0,.79));
  glove.wrist(point,angle,-.096*k-.29*arc,-.048*(1-k)-.176*arc,pole);
  for(let i=0;i<4;i++){
    const pad=ease(k,.63+.066*i,.945+.018*i);
    const drift=1-pad;
    glove.flex(i,[-.174,-.018,.093,.29][i]!*(.41+.59*k),
      [.062,.06,.044,.081][i]!+(.114+.018*i)*drift,
      [.121,.089,.127,.135][i]!+(.153+.043*i)*drift,.092+.136*drift,.068*(i-1.21)*drift);
  }
  glove.oppose(.216-.311*k,.064+.193*(1-k),.028*(1-k),.24);
  shadow.visible=k>.51;
  shadow.position.copy(point).setY(rest.y);
  shadow.rotation.y=angle;
  shadow.scale.setScalar(scale*ease(k,.58,1));
}
