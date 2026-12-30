import { cloaked } from './mirage.ts';
import type { EnemyView } from '../net/protocol.ts';
import { scale } from '../sim/combat.ts';
import { CHOIR } from '../sim/data.ts';
import { BOSSES, ROAR_TICKS, WAKE_TICKS, bossTempo, recoveryTicks, windupTicks } from '../sim/enemies/bosses.ts';
import { BURROW_TRACK, LEAP_FLIGHT, LUNGE_STEPS, RAM_EDGE, impactDelay, type Move } from '../sim/enemies/moves.ts';
import { clamp } from '../sim/math.ts';
import { STAGES } from '../sim/stages.ts';
import type { BossKind, World } from '../sim/types.ts';
import { nearestInside, type Shape } from '../sim/zone.ts';

type Battle = Pick<World, 'campaign' | 'stage' | 'players'>;
export type BossView = EnemyView & { kind: BossKind };
export type Warning = 'parry' | 'dodge' | 'fire' | 'hold' | 'immune' | 'search' | 'critical' | 'aim';
export interface Threat {
  move?: Move;
  /** The creature's animation and the time to impact can have different lengths. */
  poseTicks: number;
  cue?: Warning;
  label: string;
  k: number;
  seconds?: number;
}

const names: Record<BossKind, Record<string, string>> = {
  walker: { stomp: 'Stomp', leg: 'Leg sweep', gun: 'Gun burst', ram: 'Charge', barrage: 'Barrage' },
  warden: { cut: 'Sword cut', back: 'Backswing', lunge: 'Lunge', shots: 'Gun burst', rockets: 'Rockets', vault: 'Vault' },
  burrower: { bite: 'Bite', lash: 'Tail lash', dive: 'Burrow', spit: 'Shard volley', spray: 'Shard spray', surge: 'Rush', quake: 'Earthquake' },
  loader: { swing: 'Arm sweep', clamp: 'Claw grab', crates: 'Falling crates', haul: 'Charge', quake: 'Ground slam' },
  tessaly: { slash: 'First cut', second: 'Second cut', finish: 'Final cut', lunge: 'Lunge', snare: 'Snare', step: 'Sidestep', waves: 'Blade waves', dance: 'Blade dance', cross: 'Crossfire' },
  sovereign: { claw: 'Claw', other: 'Second claw', spikes: 'Spikes', prism: 'Prism', gaze: 'Gaze', shards: 'Shards', storm: 'Glass storm', pounce: 'Pounce' },
  baron: { swipe: 'Claw sweep', backhand: 'Backhand', thrust: 'Thrust', fan: 'Pin volley', slam: 'Slam', roll: 'Roll', burst: 'Pin storm' },
  picket: { broadside: 'Broadside', torpedoes: 'Torpedoes', lance: 'Beam', ram: 'Ramming run', mines: 'Mines' },
  mirage: { spread: 'Torpedoes', vanish: 'Warp', ambush: 'Ambush', field: 'Minefield', lance: 'Beam', wolf: 'Crossfire' },
  carrion: { broadside: 'Broadside', torpedoes: 'Torpedoes', launch: 'Fighters', sweep: 'Beam sweep', burst: 'Barrage', flak: 'Flak' },
  leviathan: { note: 'First note', chorus: 'Chorus', spores: 'Spores', swim: 'Rush', hum: 'Sound waves', aria: 'Aria', dive: 'Dive' },
  noctuary: { broadside: 'Broadside', torpedoes: 'Torpedoes', lance: 'Beam', warp: 'Warp', ram: 'Ramming run', mines: 'Mines', everything: 'All guns', net: 'Beam net' },
  lantern: { motes: 'Motes', halo: 'Halo', wheel: 'Spinning rays', flare: 'Flares', flit: 'Blink' },
};

export const contact = (e: BossView) => e.kind === 'warden' ? e.homeX < 0 ? 'A' : 'B' : '';

/** At t=0 the windup has just ended. The first active attack runs on the following tick.
 * Include time aloft, underground, or arming a sweeping beam before the first hit. */
export function threat(view: Battle, e: BossView): Threat {
  const move = BOSSES[e.kind].moves[e.move];
  const tempo = bossTempo(scale(view).tempo, e.phase);
  const wait = (poseTicks: number, label = '', cue?: Warning, seconds?: number): Threat =>
    ({ move, poseTicks, cue, label, seconds, k: 1 - clamp(e.t / poseTicks, 0, 1) });
  switch (e.state) {
    case 'wake': return wait(WAKE_TICKS, 'Incoming', 'immune');
    case 'roar': return wait(ROAR_TICKS, 'Phase ' + e.phase, 'immune');
    case 'plead': return wait(CHOIR.listen, 'Listening', 'hold', (CHOIR.listen - e.t) / 60);
    case 'stagger': return wait(e.stun, 'Staggered', 'critical', (e.stun - e.t) / 60);
    case 'stalk':
    case 'recover': {
      const pose = e.state==='recover' && move ? recoveryTicks(move,tempo) : 60;
      if (cloaked(e)) return wait(pose,e.phase===2?'Cloak failing':'Cloaked','search');
      if (e.state==='recover' && move) return wait(pose,'Recovering','fire');
      if (e.kind==='mirage') return wait(pose,'Exposed','fire');
      break;
    }
    case 'windup':
    case 'active': {
      if (!move) break;
      const wind = windupTicks(move, tempo);
      const tell = move.tell;
      const extra = impactDelay(tell);
      const active = e.state === 'active';
      const elapsed = e.t + (active ? wind : 0);
      const label = names[e.kind][e.move]!;
      const cue = tell?.kind === 'fan' && tell.pink ? 'parry' :
        move.pose === 'dive' && !tell ? 'search' : ['mines', 'field', 'launch', 'spores'].includes(e.move) ? 'aim' : 'dodge';
      return { move, poseTicks: active ? move.active : wind, label, cue, k: Math.min(1, elapsed / (wind + extra)) };
    }
  }
  return wait(60);
}

export interface Footprint {
  x: number; y: number; a: number;
  kind: 'fan' | 'ram';
  r: number;
  half?: number;
  len?: number;
  hot: boolean;
}

/** Use the actual hit shape. A warp has no damaging footprint. After a burrow locks
 * its destination the blast hazard takes over and draws its own warning. */
export function footprint(view: Battle, e: BossView, t: Threat): Footprint | undefined {
  const m = t.move;
  if (!m?.tell || (e.state !== 'windup' && e.state !== 'active')) return;
  const tell = m.tell;
  const active = e.state === 'active';
  const elapsed = active ? e.t : 0;
  const at = { x: e.x, y: e.y, a: Math.atan2(e.dy, e.dx), hot: active };
  switch (tell.kind) {
    case 'leap':
      if (elapsed <= LEAP_FLIGHT) return { ...at, kind: 'fan', x: e.tx, y: e.ty, r: tell.radius, hot: elapsed === LEAP_FLIGHT };
      break;
    case 'burrow':
      if (active && elapsed <= BURROW_TRACK) return { ...at, kind: 'fan', r: tell.radius, hot: false };
      break;
    case 'fan': {
      const step = tell.step ?? 0;
      const first = elapsed < LUNGE_STEPS ? step : 0;
      const len = Math.max(0, LUNGE_STEPS - 1 - elapsed) * step;
      return { ...at, kind: 'fan', x: e.x + e.dx * first, y: e.y + e.dy * first, r: tell.range, half: tell.half, len };
    }
    case 'charge': {
      // Stop at the same tick that would stagger the charging enemy against a wall.
      const area: Shape = STAGES[view.stage].rooms[e.room]?.area ?? { kind: 'circle', x: e.homeX, y: e.homeY, r: 700 };
      let len = 0;
      for (let i = elapsed; i < m.active; i++) {
        len += tell.step;
        const x = e.x + len * e.dx, y = e.y + len * e.dy;
        const [cx, cy] = nearestInside(area, x, y, e.radius);
        if (Math.abs(cx - x) + Math.abs(cy - y) > 1) break;
      }
      return { ...at, kind: 'ram', r: e.radius + RAM_EDGE, len };
    }
  }
}
