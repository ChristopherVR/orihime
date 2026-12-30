import * as THREE from 'three';
import type { WeaponKind } from '../../sim/items.ts';
import { WEAPONS } from '../../sim/data.ts';
import { followThrough } from '../../sim/player.ts';
import { placeArm } from './grips.ts';

const { min,max } = Math;
const ease = (n:number)=> n<=0 ? 0 : n>=1 ? 1 : n*n*(3-2*n);
const mix = THREE.MathUtils.lerp;

/** Ticks since the simulation started the swing. Fractional ticks also let
 * the armory slow the same movement down for the illustrated controls. */
export interface Attack { index:number; heavy:boolean; tick:number; trace?:boolean }

/** The preview chains light attacks on the same frame as holding the
 * button. An optional heavy strike is shown after the final recovery. */
export function sequence(weapon:WeaponKind, tick:number, part:'light'|'heavy'|'both'):Attack|undefined {
  const {light,heavy}=WEAPONS[weapon];
  if (part!=='heavy') {
    for (const [index,s] of light.entries()) {
      const length=index===light.length-1 ? s.windup+s.active+s.recover : followThrough(s);
      if (tick<length) return {index,tick,heavy:false};
      tick-=length;
    }
  }
  if (part!=='light' && tick<heavy.windup+heavy.active+heavy.recover) return {index:0,tick,heavy:true};
}

/** A hand position relative to the pelvis, in actor axes, plus the three
 * rotations of the cutting edge. Positive azimuth swings to the right. */
type Key = readonly [x:number, y:number, z:number, azimuth:number, elevation:number, bank:number, twist:number, lean:number];
interface Action {
  ready:Key;
  contact:Key;
  exit:Key;
  leading:'R'|'L';
  grip?:[rear:number, forward:number];
  high?:boolean;
  both?:boolean;
}

const sabre:Action[]=[
  { leading:'R',ready:[11,35,34,1.89,.41,-1.04,-.87,-.11],contact:[47,21,7,-.11,-.13,-1.4,.2,.21],exit:[25,13,-24,-1.88,-.19,-1.28,.93,.33] },
  { leading:'L',ready:[18,22,-24,-1.78,-.29,1.15,.96,.1],contact:[46,20,4,-.05,.01,1.16,.21,.22],exit:[13,41,30,1.82,.51,1.26,-.72,.18] },
  { leading:'R',ready:[4,17,27,.53,.15,-.15,-.84,-.18],contact:[57,17,1,-.03,-.05,-.31,.56,.34],exit:[57,14,0,-.01,-.13,-.61,.64,.46] },
  { leading:'R',high:true,ready:[-1,60,21,.17,2.19,.06,-.46,-.28],contact:[50,21,5,-.08,-.23,-.13,.37,.49],exit:[35,3,3,-.19,-.59,-.2,.57,.7] },
];
const maul:Action[]=[
  { leading:'R',grip:[-13,7],ready:[12,38,15,1.38,.98,-.97,-.96,-.13],contact:[32,20,2,0,-.16,-1.17,.14,.21],exit:[19,10,-14,-1.4,-.21,-1.05,1.07,.37] },
  { leading:'L',grip:[-13,7],ready:[18,16,-18,-1.71,.07,1.19,.96,.02],contact:[29,20,-2,.05,.04,1.07,.08,.32],exit:[16,39,11,1.63,.78,1.13,-.89,.11] },
  { leading:'R',grip:[-13,7],high:true,ready:[18,47,4,.05,2.12,.06,-.34,-.27],contact:[34,18,1,0,-.35,.01,.17,.5],exit:[32,7,2,0,-.46,-.11,.22,.74] },
];
const pike:Action[]=[
  { leading:'L',grip:[-27,-4],ready:[-9,18,19,-.18,-.02,.26,-.95,.02],contact:[27,19,3,-.03,-.07,-.12,.09,.27],exit:[15,24,9,-.11,.18,-.3,-.47,.15] },
  { leading:'L',grip:[-27,-4],ready:[-6,8,22,-.28,.1,.21,-1.14,.05],contact:[29,12,3,-.03,.1,-.2,.08,.31],exit:[18,20,5,-.17,.24,-.34,-.16,.11] },
  { leading:'R',grip:[-7,14],ready:[9,22,15,1.84,.35,-.91,-1.08,-.04],contact:[26,16,2,-.04,.02,-1.3,.16,.26],exit:[11,14,-12,-1.94,-.08,-1.4,1.16,.31] },
  { leading:'L',grip:[-31,-12],ready:[-11,8,23,-.12,.1,.21,-1.18,-.18],contact:[38,18,3,-.02,.017,-.28,.07,.55],exit:[38,16,0,.02,-.04,-.41,.11,.57] },
];
const claws:Action[]=[
  { leading:'R',ready:[13,36,29,1.3,.26,-1.2,-.65,0],contact:[46,18,3,-.11,.03,-1.38,.34,.3],exit:[32,15,-15,-.92,-.21,-1.3,.74,.32] },
  { leading:'L',ready:[12,20,-29,-1.2,-.16,1.23,.67,.12],contact:[47,19,-3,.11,.04,1.33,-.31,.33],exit:[36,31,14,.84,.2,1.52,-.78,.19] },
  { leading:'R',ready:[12,13,24,.8,-.19,-.12,-.92,.27],contact:[48,20,1,-.03,.09,-.44,.45,.23],exit:[36,37,1,-.12,.77,-.22,.58,.04] },
  { leading:'L',both:true,ready:[10,37,-32,-1.04,.09,1.01,.07,-.05],contact:[49,20,-6,.05,.04,1.27,-.14,.41],exit:[37,9,-3,.03,-.35,.67,-.16,.57] },
  { leading:'R',both:true,ready:[0,25,31,1.49,.4,-1.05,-.24,-.19],contact:[46,16,8,-.1,.02,-1.16,.04,.48],exit:[41,15,4,.04,-.21,-1.06,.03,.42] },
];
const sets={sabre,maul,pike,claws};

export function motion(weapon:WeaponKind, attack:Attack) {
  const {heavy,index,tick}=attack;
  const list=sets[weapon];
  const plan=heavy ? list.at(-1)! : list[index]!;
  const {windup,active,recover}=heavy ? WEAPONS[weapon].heavy : WEAPONS[weapon].light[index]!;
  const arrival=windup;
  const launch=arrival - Math.min(heavy ? 7 : weapon==='maul'?5:3,windup*.59);
  const coast=arrival+active+min(4,recover*.14);
  // Both parts share a nonzero derivative at impact. In particular, never
  // settle into the backhand pose before its damage window has opened.
  const through=tick>=arrival;
  const a=through ? plan.contact : plan.ready;
  const b=through ? plan.exit : plan.contact;
  const u=THREE.MathUtils.clamp(through ? (tick-arrival)/(coast-arrival) : (tick-launch)/(arrival-launch),0,1);
  const blend=through ? 1-(1-u)**2 : u*u;
  const at=(i:0|1|2|3|4|5|6|7)=>mix(a[i],b[i],blend);
  const engage=ease((tick+1)/max(1,launch));
  const relax=ease((tick-coast)/max(1,windup+active+recover-coast));
  const shift=ease((tick-launch+1)/(arrival-launch+1));
  const drive=engage*(1-relax);
  const front=plan.leading==='R' ? 1:-1;
  // Wind the hips away, then push off the back foot on the strike.
  const stride=front*mix(-.32,.76,shift);
  const load=(heavy ? .28 : .09)*ease(tick/max(1,launch));
  const weight=mix(.18,.44,shift)+load;
  const body={
    x:mix(-2,heavy?13:6,shift),y:-2.7-6.4*shift-load*14,
    twist:at(6),lean:at(7),wide:.21+load*.22,
    lR:weight+stride*.7,kR:-weight-max(0,stride)*.29,
    lL:weight-stride*.7,kL:-weight+min(0,stride)*.29,
    head:at(7)*.42+.014,look:at(6)*-.18,tip:front*.045*(1-2*shift),
    aL:.75-1.5*shift,aLx:.29,eL:1.07-.53*shift,
    aR:.75-1.5*shift,aRx:.29,eR:1.07-.53*shift,
  };
  return {plan,drive,body,pos:new THREE.Vector3(at(0),at(1),at(2)),angle:at(3),pitch:at(4),bank:at(5),
    tracing:tick>=launch && tick<coast,heavy};
}
export type Stroke=ReturnType<typeof motion>;

type Sockets=Record<'aR'|'aL'|'eR'|'eL'|'wrist',THREE.Group>;
const axisX=new THREE.Vector3(1,0,0);
const length=Math.hypot(.6,20.5);
const correction=-Math.atan2(.6,20.5);
const axisZ=new THREE.Vector3(0,0,1);

/** Project the pair onto the intersection of both arms' reach spheres.
 * The grip is a rigid body, so only its translation may change here. */
export function seatGrip(point:THREE.Vector3,delta:THREE.Vector3,right:THREE.Vector3,left:THREE.Vector3) {
  const center=left.clone().sub(delta);
  const radius=20+length-.001;
  const offset=center.clone().sub(right);
  // Disjoint spheres can only arise if the actual grip is longer than
  // both arms together. Never allow a zero-length pole direction.
  if (offset.lengthSq()>4*radius*radius) throw new Error('Grip outside arm span');
  const clamp=(p:THREE.Vector3,c:THREE.Vector3)=>p.sub(c).clampLength(0,radius).add(c);
  const view=point.clone();
  if (clamp(view,right).distanceToSquared(center)<=radius*radius) return view;
  view.copy(point);
  if (clamp(view,center).distanceToSquared(right)<=radius*radius) return view;
  // Both constraints bind. Project directly onto the common circle.
  const origin=right.clone().lerp(center,.5);
  const r=Math.sqrt(Math.max(0,radius*radius-offset.lengthSq()*.25));
  const normal=offset.normalize();
  view.copy(point).sub(origin);
  return view.addScaledVector(normal,-view.dot(normal)).setLength(r).add(origin);
}

/** Keep the painted edge in torso coordinates while the elbow turns.
 * The glove and sword share the same centre, just ahead of the forearm. */
export function gripAt(j:Sockets, fist:THREE.Group, which:'R'|'L', point:THREE.Vector3,
  direction:THREE.Quaternion, drive:number, elevation:number) {
  const arm=j[`a${which}`], lower=j[`e${which}`];
  const grip=which==='R'?j.wrist:fist;
  const initialA=arm.quaternion.clone(), initialE=lower.quaternion.clone();
  // Blend the cutting edge in the torso frame. Slerping the wrist alone
  // would also inherit both moving arm rotations during the recovery.
  const edge=initialA.clone().multiply(initialE).multiply(grip.quaternion).slerp(direction,drive);
  const side=which==='R'?1:-1;
  // Rotate the elbow out progressively as the blade rises. Selecting
  // either pole at a threshold used to flip the arm in a single frame.
  const raised=THREE.MathUtils.smoothstep(elevation,1.04,1.57);
  const pole=new THREE.Vector3(-.44, -1+1.48*raised,side*.77);
  placeArm(arm,lower,point,pole,length);
  lower.rotateZ(correction);
  arm.quaternion.slerp(initialA,1-drive);
  lower.quaternion.slerp(initialE,1-drive);
  grip.quaternion.copy(arm.quaternion).multiply(lower.quaternion).invert().multiply(edge);
}

/** Poses an articulated guard hand at a point on the weapon shaft.
 * Local shoulder and elbow lengths are fixed even at full extension. */
export function grasp(s:Stroke, weapon:WeaponKind, hip:THREE.Group, chest:THREE.Group, j:Sockets, fist:THREE.Group):number {
  const {plan,drive}=s;
  const inverse=chest.quaternion.clone().invert();
  const basis=inverse.clone().multiply(hip.quaternion.clone().invert());
  const along=(side:number)=>basis.clone().multiply(new THREE.Quaternion().setFromEuler(
    new THREE.Euler(s.bank*side,-s.angle*side,s.pitch,'YZX')));
  const local=(side:number)=>s.pos.clone().multiply(new THREE.Vector3(1,1,side)).applyQuaternion(basis)
    .sub(chest.position.clone().applyQuaternion(inverse));
  const solve=(which:'R'|'L',point:THREE.Vector3,direction:THREE.Quaternion)=>
    gripAt(j,fist,which,point,direction,drive,plan.high ? s.pitch : 0);
  if (plan.grip) {
    const [rear,forward]=plan.grip;
    const direction=along(1);
    const delta=axisX.clone().applyQuaternion(direction).multiplyScalar(forward-rear);
    const right=seatGrip(local(1),delta,j.aR.position,j.aL.position);
    solve('R',right,direction);
    solve('L',right.clone().add(delta),direction);
    return -rear*drive;
  }
  if (weapon==='claws') {
    const primary=plan.leading;
    const claw=(which:'L'|'R',side:number)=>{
      const q=along(side);
      if(which==='L') q.multiply(new THREE.Quaternion().setFromAxisAngle(axisZ,.4));
      solve(which,local(side),q);
    };
    claw(primary,1);
    if (plan.both) claw(primary==='R'?'L':'R',-1);
  } else solve('R',local(1),along(1));
  return 0;
}
