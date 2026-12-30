/** The same Regency meshes used in the playable duel. Dimensions are in
 * scene units. The long axis of each blade is +X and the edge is in XY. */
import { Euler, Group, Quaternion, Vector3 } from 'three';
import { PIER } from '../../story/nightforge.ts';
import { regencyKit } from './guard.ts';
import { at, contact, ease } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import { basis, closeHand, offset, pad, VANE_HILT, VANE_ROLL } from './propGrip.ts';
import { fitting } from './fitting.ts';
import type { FilmSet } from './stages.ts';

import { onCourt, swordPose, yaw } from './steel.ts';
const axis=new Vector3(1,0,0);

export function surrender(s:FilmSet,f:Figure3) {
  const blade=s.make('Vane long sword',k=>regencyKit(k,'Drawn'));
  const other=s.make('Vane parrying sword',k=>regencyKit(k,'Parrying'));
  onCourt(other);
  const right=fitting(s,f,'R','regency','#44203e','Surrender glove');
  const palm=right.hand;
  const shade=s.add(new Group(),0,0,0);
  const edge=s.add(new Group(),0,0,0);
  contact(s,shade,0,0,14,4.5);
  contact(s,edge,0,0,41,3.3);
  const light=s.glow('#ffab66',27,.73,0,0,0);
  const start=new Group();
  swordPose(start,PIER.loose);
  const turn=new Quaternion(),frame=new Euler(),roll=new Quaternion();
  const wrist=new Vector3();
  const reset=new Quaternion().setFromEuler(new Euler(.17,-.23,-.63,'YZX'));
  return {
    props:[blade,other,palm,shade,edge,light],
    pose(t:number){
      swordPose(blade,t);
      const alpha=ease(t,PIER.loose,PIER.steel);
      shade.position.copy(at(blade,8,0,0)).setY(.17);
      edge.position.copy(at(blade,43,1,0)).setY(.18);
      shade.rotation.y=edge.rotation.y=yaw;
      shade.scale.setScalar(.01+.99*alpha);
      edge.scale.setScalar(.09+.91*alpha);
      light.position.copy(at(blade,8,0,4.515)).setY(.85);
      light.material.opacity=.69*Math.exp(-Math.abs(t-PIER.steel)*21);
      palm.visible=t<PIER.memoryIn;
      if(!palm.visible)return;
      // Uncurl four fingers against the basket, draw the thumb back
      // alongside the pommel, then let gravity pull the hilt clear.
      const q=t-PIER.loose-.077;
      const draw=ease(q,-.1,.18),lift=ease(q,-.03,.24);
      const rest=ease(t,1.31,2.62);
      const close=1-ease(q,-.23,.08);
      const thumb=1-ease(q,-.109,.27);
      const socket=t<PIER.loose?blade:start;
      roll.setFromAxisAngle(axis,VANE_ROLL);
      turn.copy(socket.quaternion).multiply(roll);
      wrist.set(VANE_HILT-.43*draw,offset+4.45*draw,pad+3.47*lift)
        .applyQuaternion(turn).add(socket.position).lerp(at(f.root,22.71,38.2,20.51),rest);
      turn.multiply(basis).slerp(reset,rest);
      frame.setFromQuaternion(turn,'YZX');
      right.wrist(wrist,frame.y,frame.z,frame.x,[17.4-13.3*rest,48.3,11.4+9.4*rest]);
      closeHand(right,close,thumb,.367*rest);
      palm.userData.holding=q<-.23;
    },
  };
}
