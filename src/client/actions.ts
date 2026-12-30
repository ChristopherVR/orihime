import { PLAYER, SHIP, STRIDER, swingOf, weaponOf } from '../sim/data.ts';
import { followThrough, isInvulnerable, isParrying, parryOf, primaryDelay, rollOf, secondaryDelay, specialCost } from '../sim/player.ts';
import type { Player } from '../sim/types.ts';
import { specialOf } from './special.ts';

export type Move = 'attack' | 'shoot' | 'heavy' | 'dodge' | 'parry' | 'special' | 'heal' | 'thread';
export const symbols = {
  attack: 'M12 2v6 M12 16v6 M2 12h6 M16 12h6 M12 4a8 8 0 1 0 .01 0 M12 12h.01',
  shoot: 'M3 14l4-6h13l1 4H10l-3 7H4l2-6 M15 12l-2 3h-3',
  heavy: 'M4 20l4-7 7-8 6-2-2 6-8 7z M6 13l-3 1 1-5 6-1 M11 18l-1 3 5-1 1-6',
  dodge: 'M4 6l6 6-6 6 M12 6l6 6-6 6',
  parry: 'M12 3l8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6z M12 7v9',
  heal: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  thread: 'M9 6h7 M8 18h7 M7 9l10 6 M3 3h5L7 21H2z M16 3h5l1 18h-5z',
  use: 'M13 3h8v18h-8 M3 12h12 M10 7l5 5-5 5',
  sword: 'M6 18L3 21 M3 12l9 9 M7 15L17 4l4-1-1 5L9 17',
  breaker: 'M9 7l8 8-4 4L5 11z M8 15l-6 6 M14 3l7 7 M10 3l11 11 M18 2l4 4',
  stomp: 'M6 11l6-7 6 7 M12 5v12 M2 15l5 5h10l5-5',
  mine: 'M5 5l2.5 2.5 M19 5l-2.5 2.5 M5 19l2.5-2.5 M19 19l-2.5-2.5 M12 5a7 7 0 1 0 .01 0 M12 9a3 3 0 1 0 .01 0',
  lance: 'M2 22L14 6l8-4-4 8z M6 9L3 7 M15 18l2 3 M10 5V2 M20 14h2',
  swarm: 'M12 2l4 11-4-3-4 3z M4 9l3 10-3-2-3 2z M20 9l3 10-3-2-3 2z M12 14v7',
  shock: 'M2 12h5l2-3 3 7 3-9 2 5h5 M4 7a10 10 0 0 1 16 0 M4 17a10 10 0 0 0 16 0',
  field: 'M12 2a10 10 0 1 0 .01 0 M12 7v10 M7 12h10',
  beam: 'M9 18L3 21l3-6L21 3z M2 9l4 1 M13 18l1 4 M3 3l5 4 M17 15l4 5',
};

export function iconFor(p: Player, move: Move): string {
  if (move === 'special') {
    if (p.craft === 'ship') return p.d.cannon ? symbols.beam : symbols.swarm;
    return { kaito: symbols.lance, juno: symbols.swarm, mira: symbols.shock, reyes: symbols.field }[p.hero];
  }
  if (p.craft === 'foot' && move === 'attack') return symbols.sword;
  if (p.craft === 'foot' && move === 'heavy') return symbols.breaker;
  if (p.craft === 'strider' && move === 'dodge') return symbols.stomp;
  if (p.craft === 'skiff' && move === 'heavy') return symbols.mine;
  return symbols[move];
}

export function moveName(p: Player, move: Move): string {
  switch (move) {
    case 'attack': return p.craft === 'foot' ? 'Attack' : 'Guns';
    case 'shoot': return 'Gun';
    case 'heavy': return { foot:'Heavy', strider:'Rockets', wing:'Torpedo', ship:'Missiles', skiff:'Charge' }[p.craft];
    case 'dodge': return { foot:'Roll', strider:'Jump', wing:'Burn', ship:'Burn', skiff:'Boost' }[p.craft];
    case 'parry': return p.craft === 'ship' ? 'Screen' : p.craft === 'foot' ? 'Parry' : 'Deflect';
    case 'thread': return 'Line';
    case 'special': return specialOf(p).short;
    case 'heal': return 'Repair';
  }
}

type Mode = 'ready' | 'active' | 'recover' | 'spent' | 'charged' | 'building' | 'jammed' | 'chain' | 'empty' | 'vent';
interface Reading {
  mode: Mode;
  fill: number;
  /** Value centred on a dimmed glyph, e.g. 2.8s of reload. */
  value?: string;
  /** Small corner value while the glyph is still visible. */
  tag?: string;
}
const ready: Reading = { mode:'ready', fill:1 };
const active: Reading = { mode:'active', fill:1 };
const empty: Reading = { mode:'empty', fill:0 };
const spent: Reading = { mode:'spent', fill:0 };
const seconds = (ticks: number) => (Math.ceil(ticks / 6) / 10).toFixed(1) + 's';
function reload(left: number, delay: number): Reading {
  return { mode:'recover', fill:1 - left / delay, value:delay >= 60 ? seconds(left) : undefined };
}

/** Resource availability. A ready move may be queued in the recovery of a swing.
 * Always read the predicted actor so a network correction also corrects the clock. */
export function reading(p: Player, move: Move): Reading {
  switch (move) {
    case 'attack':
    case 'heavy': {
      if (p.craft !== 'foot') {
        const left = move === 'attack' ? p.cool : p.cool2;
        return left ? reload(left, move === 'attack' ? primaryDelay(p) : secondaryDelay(p)) : ready;
      }
      if (p.state === move) {
        const s = swingOf(p);
        const next = followThrough(s);
        const hit = p.t >= s.windup && p.t < s.windup + s.active;
        const mode = hit ? 'active' : p.t >= next && p.stamina > 0 ? 'chain' : 'recover';
        return { mode, fill:Math.min(1,p.t / next), tag:move === 'attack' ? `${p.combo+1}/${weaponOf(p).light.length}` : undefined };
      }
      return p.stamina <= 0 ? spent : ready;
    }
    case 'shoot': {
      if (p.jam) return { mode:'jammed', fill:1 - p.heat / 100, value:'Jam' };
      if (p.heat > 0) return { mode:'vent', fill:p.heat / 100 };
      return p.cool ? reload(p.cool, primaryDelay(p)) : ready;
    }
    case 'dodge':
      if (p.craft === 'strider' && p.jumpCool) return reload(p.jumpCool,STRIDER.leap.cooldown);
      if (p.state === 'dodge' && isInvulnerable(p)) return active;
      if (p.state === 'dodge') return reload(rollOf(p).ticks-p.t,rollOf(p).ticks);
      return p.stamina <= 0 ? spent : ready;
    case 'parry':
      if (isParrying(p)) return { mode:'active', fill:(parryOf(p).to - p.t + 1)/parryOf(p).to };
      if (p.state === 'parry') return reload(parryOf(p).ticks-p.t,parryOf(p).ticks);
      return p.stamina <= 0 ? spent : ready;
    case 'heal':
      if (p.state === 'heal' && p.t < PLAYER.heal.at) return { mode:'active', fill:p.t/PLAYER.heal.at };
      if (p.flasks <= 0) return empty;
      return { mode:p.hp < p.d.maxHp ? 'ready' : 'spent', fill:p.hp < p.d.maxHp ? 1 : 0, tag:String(p.flasks) };
    case 'thread': return p.state === 'thread' ? active : p.stamina > 0 ? ready : spent;
    case 'special': {
      if (p.state === 'charge') return { mode:'active', fill:p.t/SHIP.charge, value:seconds(SHIP.charge - p.t) };
      if (p.state === 'special' || p.state === 'beam') return active;
      const k = p.meter / specialCost(p);
      return k >= 1 ? { mode:'charged', fill:1, tag:k >= 2 ? '×2' : '' } : { mode:'building', fill:k, value:Math.floor(k * 100)+'%' };
    }
  }
}
