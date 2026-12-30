import * as THREE from 'three';
import { LEAP_FLIGHT, type Move } from '../../sim/enemies/moves.ts';
import { gripAt } from './fencing.ts';

type Hand = 'R' | 'L';
type Cut = Hand | 'both';
type Steel = readonly [x:number, y:number, z:number, yaw:number, rise:number, roll:number];
type Pose = { R:Steel; L:Steel; twist:number; lean:number; x:number; sink:number; lead:number };
interface Step { prepare:Pose; hit:Pose; pass:Pose; edge:Cut; heavy?:boolean }

const ease=(t:number)=>THREE.MathUtils.smoothstep(t,0,1);
const mix=THREE.MathUtils.lerp;
const mirror=([x,y,z,a,b,c]:Steel):Steel=>[x,y,-z,-a,b,-c];
function pose(R:Steel,L:Steel,twist:number,lean:number,x:number,sink:number,lead:number):Pose {
  return { R,L,twist,lean,x,sink,lead };
}
const opposite=(k:Pose)=>pose(mirror(k.L),mirror(k.R),-k.twist,k.lean,k.x,k.sink,-k.lead);
function between(a:Pose,b:Pose,u:number) {
  if (u<=0) return a;
  if (u>=1) return b;
  const hand=(s:Hand):Steel=>{
    const f=(i:number)=>mix(a[s][i]!,b[s][i]!,u);
    return [f(0),f(1),f(2),f(3),f(4),f(5)];
  };
  return pose(hand('R'),hand('L'),mix(a.twist,b.twist,u),mix(a.lean,b.lean,u),
    mix(a.x,b.x,u),mix(a.sink,b.sink,u),mix(a.lead,b.lead,u));
}

// Targets relative to the pelvis. One sword clears the striking arm's
// path before the weight changes. The Warden uses a broad, low return.
const low:Steel=[5,6,30,1.65,-.35,-.39];
const rear:Steel=[-12,14,32,2.1,.17,-1.12];
const high:Steel=[7,59,28,1.35,1.12,-1.19];
const show:Steel=[26,32,24,.54,1.08,-.12];
const cross:Steel=[32,26,16,-.56,.68,-.52];
const level:Steel=[54,21,6,-.05,-.065,-1.38];
const sweep:Step={
  prepare:pose([3,39,37,1.94,.46,-1.14],mirror(low),-.91,-.11,-6,7,-.34),
  hit:pose(level,mirror(rear),.36,.28,11,10,.76),
  pass:pose([32,10,-14,-1.71,-.26,-1.32],mirror(high),.97,.38,14,14,.77),
  edge:'R'
};
const back:Step={
  prepare:pose([28,10,-15,-1.96,-.35,1.32],mirror(high),1.04,.36,-1,15,.68),
  hit:pose([54,18,5,-.06,.04,1.42],mirror(rear),.13,.29,16,14,.8),
  pass:pose([6,51,33,1.78,.71,1.07],mirror(cross),-.83,.04,10,8,.65),
  edge:'R',heavy:true
};
const slash:Step={
  prepare:pose([8,44,34,1.71,.67,-1.06],mirror(low),-.74,-.12,-4,5,-.32),
  hit:pose(level,mirror(rear),.46,.27,10,9,.73),
  pass:pose([31,14,-9,-1.24,-.28,-1.27],mirror(rear),.89,.35,12,13,.72),
  edge:'R'
};
// Her counter and finish travel through the front foot. Reach the
// painted arc without scaling her face and hands up to boss size.
const second:Step={
  prepare:pose(high,[-2,12,-32,-1.91,-.23,-1.22],.87,.23,3,11,.54),
  hit:pose(rear,[53,17,-4,.07,.12,-1.13],-.37,.35,29,13,-.79),
  pass:pose(low,[31,47,9,1.41,.62,-1.22],-.94,.19,23,9,-.72),edge:'L'
};
// Two blades through the same arc at different heights. The wrists never
// cross. The off-hand edge passes below the right-hand guard.
const finish:Step={
  prepare:pose([0,44,36,1.84,.57,-1.13],[1,20,-35,-1.76,-.24,-1.28],-.13,-.23,-8,9,.1),
  hit:pose([46,33,12,-.23,-.12,-1.17],[47,8,-11,.24,.08,-1.37],.06,.4,38,16,.87),
  pass:pose([33,31,5,-1.18,-.08,-1.44],[34,8,-4,1.23,.03,-1.39],.13,.56,35,17,.83),
  edge:'both',heavy:true
};
const lunge:Step={
  prepare:pose([4,21,25,-.2,.09,-.32],mirror(cross),-.93,.19,-9,13,-.41),
  hit:pose([61,20,1,-.01,0,-.42],mirror(rear),.61,.49,16,14,.8),
  pass:pose([64,14,1,-.01,-.07,-.64],mirror(rear),.64,.59,20,17,.87),
  edge:'R',heavy:true
};
const snare:Step={
  prepare:pose([31,42,20,-.94,.21,-.28],[24,15,-16,.92,.4,.54],-.16,-.14,-5,3,-.36),
  hit:pose([45,32,14,-.25,-.13,-.89],[43,14,-12,.24,.16,.81],0,.31,10,9,-.68),
  pass:pose([49,28,18,-.15,-.09,-.36],[48,22,-17,.16,-.03,.43],0,.28,13,9,-.69),
  edge:'both'
};
const vault:Step={
  prepare:pose([14,10,27,1.21,-.46,-1.15],[14,10,-27,-1.21,-.46,1.15],0,.52,-3,20,.22),
  hit:pose([2,62,24,.21,2.13,-.18],[2,62,-24,-.21,2.13,.18],0,-.27,3,2,.39),
  pass:pose([36,4,14,.06,-.69,-.24],[36,4,-14,-.06,-.69,.24],0,.75,16,17,.49),
  edge:'both',heavy:true
};
const folded=pose([31,31,11,-.72,.7,-.26],[38,23,-8,.71,.71,.26],.2,-.09,-4,4,.37);
const wings=pose([24,36,34,1.18,.02,-1.26],[29,31,-32,-1.22,.04,1.19],-.13,.06,5,6,-.43);
const shots:Step={
  prepare:pose(show,mirror(show),.17,-.07,-3,4,.35),
  hit:pose([44,30,18,-.12,.03,-.47],[44,30,-18,.12,.03,.47],0,.2,7,11,.61),
  pass:pose([37,31,23,.43,.34,-.65],[37,31,-23,-.43,.34,.65],0,.07,2,9,.53),
  edge:'both'
};
const rockets:Step={prepare:folded,hit:pose(high,mirror(high),0,-.15,-3,4,.29),pass:wings,edge:'both'};
const dance:Step={prepare:folded,hit:wings,pass:opposite(folded),edge:'both'};
const fan:Step={
  prepare:pose(high,mirror(low),-.65,-.03,-5,8,-.58),
  hit:pose([50,28,9,-.12,.035,-1.27],mirror(rear),.35,.32,11,12,.65),
  pass:pose([34,10,-5,-1.14,-.38,-1.04],mirror(high),.75,.35,11,13,.66),
  edge:'R'
};
const star:Step={
  prepare:folded,
  hit:pose([44,43,16,.41,.61,-.48],[41,13,-21,-.42,-.49,.45],.02,.07,9,9,.7),
  pass:pose([41,18,21,.47,-.4,-.45],[42,43,-16,-.42,.63,.5],-.11,.22,11,10,.64),
  edge:'both'
};
const steps:Record<string,Step>={cut:sweep,back,lunge,vault,shots,rockets,slash,second,finish,snare,
  dance,waves:fan,cross:star,step:{prepare:vault.prepare,hit:wings,pass:slash.prepare,edge:'both'}};

export interface DuelBeat {
  move:string;
  act:'wind'|'act'|'rest';
  k:number;
  span:number;
  attack:Move;
}
export type TwinStroke=ReturnType<typeof blades>;
type Transition={pose:Pose; drive:number};

/** Moving into a chained cut, carry the previous follow-through into the
 * next windup. Recovery runs only when the simulation really gives a rest. */
export function blades({move,act,k,span,attack}:DuelBeat, chain?:Transition) {
  const step=steps[move]!;
  const {prepare,hit,pass,heavy=false}=step;
  const tick=act==='wind' ? (k-1)*span : act==='act' ? k*span : attack.active+k*span;
  const launch=heavy ? 8 : 5;
  let drive=1, turn=0, heel=0, position=prepare, edge:Cut|undefined;
  if (tick<0) {
    const ready=ease((k*span)/Math.min(14,span-launch));
    drive=mix(chain?.drive??0,1,ready);
    if (chain) position=between(chain.pose,prepare,ready);
    // Loosen at the end of anticipation. At the first damage tick both
    // the leading wrist and the cutting edge have reached the contact key.
    if (tick>=-launch) {
      position=between(prepare,hit,((tick+launch)/launch)**2);
      edge=step.edge;
    }
  } else if (move==='vault') {
    const drop=ease((tick-LEAP_FLIGHT+9)/10);
    position=between(hit,pass,drop);
    if (drop>0 && drop<1) edge='both';
  } else if (move==='shots' || move==='waves' || move==='dance') {
    const fan=move==='waves', spin=move==='dance';
    const {gap,waves}=attack.cadence!;
    const last=waves-1;
    const wave=Math.min(last,Math.floor(tick/gap));
    const phase=tick-wave*gap;
    const flip=wave%2===1;
    // A pair of recoil beats for the gun burst. Blade waves alternate
    // sides on the same simulation ticks that launch each fan.
    if (spin) {
      // Each new burst lands on the opposite foot. A complete turn ends
      // facing the target as the fourth and last ring leaves the blades.
      if (wave<last) {
        const stride=phase/gap;
        turn=2*Math.PI*(wave+ease(stride))/last;
        heel=(flip?-1:1)*Math.sin(Math.PI*stride)**2;
      }
      const from=flip ? opposite(hit) : hit;
      const highGuard=flip ? opposite(pass) : pass;
      const to=flip ? hit : opposite(hit);
      position=phase<10 ? between(from,highGuard,ease(phase/10)) :
        wave<last ? between(highGuard,to,ease((phase-10)/10)) : highGuard;
      if (phase<8 || phase>=12 && wave<last) edge='both';
    } else {
      const from=flip && fan ? opposite(hit) : hit;
      const out=flip && fan ? opposite(pass) : pass;
      const to=flip || !fan ? hit : opposite(hit);
      const pull=flip || !fan ? prepare : opposite(prepare);
      if (phase<=5) position=between(from,out,1-(1-phase/5)**2);
      else if (wave===last) position=out;
      else if (phase<gap-4) position=between(out,pull,ease((phase-5)/(gap-9)));
      else position=between(pull,to,((phase-gap+4)/4)**2);
      if (phase<6) edge=fan ? flip ? 'L' : 'R' : 'both';
      else if (wave<last && phase>=gap-4) edge=fan ? flip ? 'R' : 'L' : 'both';
    }
  } else if (move==='cross' || move==='rockets' || move==='step') {
    position=between(hit,pass,act==='rest' ? 1 : ease(k));
    if (tick<=6) edge='both';
  } else {
    const u=Math.min(1,tick/6);
    position=between(hit,pass,1-(1-u)**2);
    if (u<1) edge=step.edge;
  }
  if (act==='rest') drive=1-ease((k-.13)/.8);
  const lift=move==='vault' && act==='act' ? Math.sin(Math.PI*k) : 0;
  return holdSteel(position,drive,heel,lift,turn,heavy,edge);
}

function holdSteel(position:Pose,drive=1,heel=0,lift=0,turn=0,heavy=false,edge?:Cut) {
  const {twist,lean,x,sink,lead}=position;
  const bend=.18+sink*.017;
  const body={
    x:x*(1-Math.abs(heel)),y:-sink-3*Math.abs(heel),twist,lean,wide:.21+sink*.007-.16*Math.abs(heel),tip:-twist*.067-.091*heel,
    lR:bend+lead*.7+lift*.71,kR:-bend-Math.max(0,lead)*.3-.72*lift,
    lL:bend-lead*.7-lift*.27,kL:-bend+Math.min(0,lead)*.3-1.08*lift,
    head:lean*.4+.035,look:-.24*twist,tilt:twist*.067,
  };
  return { pose:position, body, drive, heavy, edge, turn, heel, aloft:lift>.02 };
}

/** The same wrists and foot planting as the duel. Raise the long blade
 * through the salute, invite with the off hand and snap to point. */
export function saluteSteel(lift:number,call:number,draw:number,cut:number,settle:number,breath:number): TwinStroke {
  const still = pose([4, 3, 28,1.12,-.68,-.62],[-2,8,-28,-1.48,-.57,.66],-.12,.04,0,1,.13);
  const guard = pose([28.7,28,9,-.25,1.46,-.26],[4,9,-32,-1.51,-.28,.38],-.22,.018,0,2,.15);
  const invite = pose([20,26,18,.58,1.27,-.59],[42,22,-13,-.18,.08,1.06],.39,.12,2,5,-.39);
  const coil = pose([9,38,34,1.93,.78,-1.1],[22,22,-27,-.53,.75,.27],-.76,-.045,-3,4,-.27);
  const point = pose([49,30,8,-.09,.058,-1.16],[-5,7,-29,-1.75,-.43,.64],.41,.17,7,8,.5);
  const ready = pose([28,22,24,.2,.31,-.51],[19,26,-22,-.71,.67,.21],.13,.09,1,5,.33);
  let p = between(still,guard,lift);
  p = between(p,invite,call);
  p = between(p,coil,draw);
  p = between(p,point,cut);
  p = between(p,ready,settle);
  return holdSteel({...p,lean:p.lean+breath});
}

export function crossSwords(s:TwinStroke,hip:THREE.Group,chest:THREE.Group,j:Parameters<typeof gripAt>[0],fist:THREE.Group) {
  const inverse=chest.quaternion.clone().invert();
  const basis=inverse.clone().multiply(hip.quaternion.clone().invert());
  const origin=chest.position.clone().applyQuaternion(inverse);
  for (const side of ['R','L'] as const) {
    const [x,y,z,a,p,b]=s.pose[side];
    const point=new THREE.Vector3(x,y,z).applyQuaternion(basis).sub(origin);
    const q=basis.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(b,-a,p,'YZX')));
    gripAt(j,fist,side,point,q,s.drive,p);
  }
}

/** Each game actor owns one history. Cinematic poses have no combat clock. */
export class Duel {
  private previous?:TwinStroke;
  private chain?:Transition;
  private last?:string;
  sample(beat?:DuelBeat):TwinStroke|undefined {
    if (!beat || !steps[beat.move]) {
      this.previous=this.chain=this.last=undefined;
      return;
    }
    if (this.last!==beat.move) {
      this.chain=beat.act==='wind' ? this.previous : undefined;
      this.last=beat.move;
    }
    return this.previous=blades(beat,this.chain);
  }
}
