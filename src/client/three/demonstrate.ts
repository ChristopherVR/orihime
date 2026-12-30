import type { ActionId } from '../bindings.ts';
import type { WeaponKind } from '../../sim/items.ts';
import { WEAPONS } from '../../sim/data.ts';
import { sequence, type Attack } from './fencing.ts';
import type { Anim } from './people.ts';

interface Demo {
  anim: Anim;
  attack?: Attack;
  k: number;
  turn: number;
  run: number;
  span: number;
  center: number;
}

/** Silent demonstrations using each officer's actual kit. The action
 * pauses for a beat at full extension, then returns to a ready stance.
 * Reduced motion stops on that frame instead of playing a loop. */
export function demonstrate(action:ActionId, elapsed:number, still:boolean, weapon:WeaponKind|null): Demo {
  const phase = elapsed%2.84;
  const sample = (anim:Anim,k=0,turn=-.61,span=171,center=70,run=0)=>({anim,k,turn,span,center,run});
  const pose = (anim:Anim,turn:number,span=169,center=70,at=.65)=>{
    const t = still ? at : Math.min(1,.2+phase*.81);
    return sample(!still && phase>1.96 ? 'idle' : anim,t,turn,span,center);
  };
  switch (action) {
    case 'up': case 'down': case 'left': case 'right':
      return sample('run',0,{up:1.21,down:-1.22,left:-2.84,right:-.29}[action],164,67,.92);
    case 'attack':
    case 'heavy': {
      if (!weapon) return sample('idle');
      const big=action==='heavy';
      const data=big?WEAPONS[weapon].heavy:WEAPONS[weapon].light[0]!;
      const tick=still ? data.windup : phase*35;
      const attack=sequence(weapon,tick,big?'heavy':'light');
      const up=big && (weapon==='sabre' || weapon==='maul');
      return {...sample('idle',0,weapon==='pike'?-.92:-.59,up?203:166,up?85:69),attack};
    }
    case 'dodge': return pose('dodge',-.31,172,57,.23);
    case 'shoot': return pose('aim',-.89,149,76);
    case 'parry': return pose('parry',-.98);
    case 'heal': return pose('heal',-1.11,148);
    case 'thread': return pose('thread',-1.35);
    case 'interact': return pose('tend',-.81);
    case 'special': return pose('special',-.62,201,82);
    case 'bag': return sample('idle',0,-1.12,158);
  }
}
