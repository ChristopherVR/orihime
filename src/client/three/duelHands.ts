/** Vane's gloves travel with the actor. The original grip pivots and
 * edge markers still define every damaging sweep. Once she yields both
 * blades are posed in her own frame so the short one can leave her hand. */
import { Euler, Group, MathUtils, Quaternion, Vector3 } from 'three';
import { cuffLength, placeArm } from './grips.ts';
import { gloveRig, type Glove } from './fitting.ts';
import { basis, closeHand, leftBasis, offset, pad, VANE_HILT, VANE_ROLL } from './propGrip.ts';
import type { Figure3 } from './people.ts';
import { parryPose, plantPose, slip } from './steel.ts';

const axis=new Vector3(1,0,0);
const ease=MathUtils.smoothstep;
const {atan2}=Math;
/** Rotate about the weapon's long axis to put the heel of the hand on
 * the elbow side of the grip, even through a roll of the blade. */
function wrap(g:Glove,grip:Group,sign:number,along:number){
  const frame=sign>0?basis:leftBasis;
  const tilt=atan2(sign*pad,offset);
  const pole=new Vector3(),turn=new Quaternion();
  const {hand}=g;
  return ()=>{
    turn.copy(grip.quaternion).invert();
    pole.copy(grip.position).negate().applyQuaternion(turn);
    turn.setFromAxisAngle(axis,atan2(pole.z,pole.y)-tilt).premultiply(grip.quaternion);
    hand.position.set(along,offset,sign*pad).applyQuaternion(turn).add(grip.position);
    hand.quaternion.copy(turn).multiply(frame);
    g.join(true);
  };
}

export function duelHands(f:Figure3,main:Group,off:Group,short:Group){
  const {root}=f;
  const rot=new Quaternion(),turn=new Quaternion(),inv=new Quaternion();
  const pole=new Vector3(),point=new Vector3();
  const stance=new Group(),loose=new Group();
  parryPose(loose,slip);
  const rest=new Quaternion().setFromEuler(new Euler(-.6,.18,-1.12,'YZX'));
  function dress(side:'L'|'R',grip:Group){
    const g=gloveRig(f,side,'regency','#44203e','Sword glove.'+side);
    const {hand}=g;
    const sign=side==='R'?1:-1;
    const frame=side==='R'?basis:leftBasis;
    const elbow=grip.parent!;
    elbow.add(hand);
    const start=grip.position.clone();
    closeHand(g,1,1,0);
    const hold=wrap(g,grip,sign,VANE_HILT);

    function seat(o:Group,pose:Group){
      const parent=o.parent!;
      parent.worldToLocal(o.position.copy(root.localToWorld(point.copy(pose.position))));
      parent.getWorldQuaternion(inv).invert();
      o.quaternion.copy(pose.quaternion).premultiply(root.getWorldQuaternion(turn)).premultiply(inv);
    }

    function lower(k:number){
      const right=side==='R';
      const q=k-slip;
      const release=right?0:ease(q,-.022,.096);
      const settle=right?0:ease(q,.04,.54);
      const anchor=right?stance:loose;
      const down=ease(k,.09,.68);
      const roll=right?VANE_ROLL+.32*(1-down):Math.PI/2+.514;
      rot.setFromAxisAngle(axis,roll).premultiply(anchor.quaternion);
      point.set(VANE_HILT-1.21*release,offset+4.13*release,sign*(pad+3.45*release))
        .applyQuaternion(rot).add(anchor.position);
      if(!right)point.lerp(pole.set(23,37,-18.5),settle);
      rot.multiply(frame).slerp(rest,settle);
      if(right)pole.set(12+5.4*down,75-26.7*down,13.2-1.8*down);
      else pole.set(18,86-16*down,-32);
      f.reachFrom(side,root.localToWorld(point),root.localToWorld(pole));
      hand.position.set(0,-cuffLength,0);
      hand.quaternion.copy(elbow.getWorldQuaternion(inv).invert()).multiply(root.getWorldQuaternion(turn)).multiply(rot);
      g.join();
      if(!right)closeHand(g,1-ease(q,-.076,.034),1-ease(q,-.038,.077),.458*settle);
      if(right)seat(grip,stance);
      else{
        // Keep the socket on her palm even after the blade has left it.
        grip.position.copy(hand.position).add(point.set(offset,-pad,-VANE_HILT).applyQuaternion(hand.quaternion));
        seat(short,stance);
      }
    }
    function reset(){
      grip.position.copy(start);
      closeHand(g,1,1,0);
    }
    return {hold,lower,reset,dispose:g.dispose};
  }
  const r=dress('R',main),l=dress('L',off);
  let fallen=false;
  return {
    reset(){
      if(!fallen)return;
      fallen=false;
      r.reset(); l.reset();
      short.position.set(0,0,0);
      short.quaternion.identity();
    },
    hold(){r.hold();l.hold();},
    lower(k:number){
      fallen=true;
      plantPose(stance,k);r.lower(k);
      parryPose(stance,k);l.lower(k);
    },
    dispose(){r.dispose();l.dispose();},
  };
}

/** The landing party carries the same fitted gloves as the cast on
 * the pier. Keep the gameplay sockets under the original fencing rig. */
export function landingHands(f:Figure3,main:Group,off:Group,colour:string) {
  const r=gloveRig(f,'R','flight',colour,'Boarding glove.R');
  const l=gloveRig(f,'L','flight',colour,'Boarding glove.L');
  const fore=main.parent! as Group,arm=fore.parent! as Group,chest=arm.parent!;
  fore.add(r.hand);
  off.parent!.add(l.hand);
  const right=wrap(r,main,1,0),left=wrap(l,off,-1,0);
  closeHand(r,1,1,0);
  const rot=new Quaternion(),inv=new Quaternion(),old=new Quaternion(),shoulder=new Quaternion();
  const point=new Vector3(),pole=new Vector3();
  // Kaito opens the next shot with the guard below his hip and his
  // point turned out past his right boot. The longer pike needs room.
  const pitch=f.weapon==='pike'?-.424:f.weapon==='maul'?-.567:-.76;
  const low=new Quaternion().setFromEuler(new Euler(.69,-Math.PI+.49,pitch,'YZX'));

  function lower(weight:number) {
    shoulder.copy(arm.quaternion);
    old.copy(fore.quaternion);
    arm.updateWorldMatrix(true,false);
    f.root.localToWorld(point.set(13.82,63.2,27.64));
    chest.worldToLocal(point);
    placeArm(arm,fore,point,pole.set(-10,-14,6),-main.position.y);
    arm.quaternion.slerp(shoulder,1-weight);
    fore.quaternion.slerp(old,1-weight);
    rot.copy(low).premultiply(f.root.getWorldQuaternion(inv));
    rot.premultiply(fore.getWorldQuaternion(inv).invert());
    main.quaternion.slerp(rot,weight);
  }
  function open(hand:Glove,side:number,curl:number) {
    hand.hand.position.set(0,-cuffLength,0);
    hand.hand.quaternion.copy(side>0?basis:leftBasis);
    hand.relax(curl,.41);
    hand.join();
  }
  return {
    pose(guard:number,stowed:boolean,second:boolean) {
      if(stowed)open(r,1,.23);
      else {
        if(guard>0)lower(guard);
        closeHand(r,1,1,0);
        right();
      }
      if(second){
        closeHand(l,1,1,0);
        left();
      } else open(l,-1,(stowed?.23:.48)-guard*.26);
    },
    dispose(){r.dispose();l.dispose();},
  };
}
