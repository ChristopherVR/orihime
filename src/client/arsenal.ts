import type { Player, ShotKind } from '../sim/types.ts';

/** Each numbered file is a new performance. Rotate the takes globally so two
 * people firing the same weapon together don't double an identical waveform. */
const triples = new Set([
  'shoot_wing',
  'shoot_strider',
  'shoot_skiff',
  'shoot_pistol',
  'shoot_repeater',
  'shell',
  'flak',
  'enemy_bolt',
  'hit',
  'boom_small',
]);
export const takes = (name: string) => (triples.has(name) ? [name, name + '_2', name + '_3'] : [name]);

export class Effects {
  private last = new Map<string, number>();
  private cursor = new Map<string, number>();

  next(name: string, now: number, gap: number, source = 0) {
    // Gate a gun by the pilot using it. Crowd effects still share a limit so
    // an entire formation of drones can't bury a close shot or radio call.
    const key = source ? name + '/' + source : name;
    if (now - (this.last.get(key) ?? -Infinity) < gap) return;
    this.last.set(key, now);
    const turn = this.cursor.get(name) ?? 0;
    this.cursor.set(name, turn + 1);
    const files = takes(name);
    const fixed = name.startsWith('ui') || name === 'charge' || name === 'cannon' || name === 'barrage_lock' || name === 'watch_call';
    return {
      file: files[turn % files.length]!,
      // A second, coprime cycle avoids a repeated accent every third round.
      rate: fixed ? 1 : [1, 1.017, 0.991, 1.008, 0.979][turn % 5]!,
    };
  }
}

export function gunSound(kind: ShotKind, who: number, player?: Player): [string, number] {
  if (!who) {
    if (kind === 'shell') return ['enemy_shell', 0.49];
    if (kind === 'torpedo') return ['torpedo', 0.46];
    return ['enemy_bolt', 0.38];
  }
  if (kind === 'shell') return ['shell', 0.68];
  if (kind === 'missile') return ['missile', 0.69];
  if (player?.craft === 'strider') return ['shoot_strider', 0.54];
  if (player?.craft === 'skiff') return ['shoot_skiff', 0.55];
  if (player?.craft === 'wing') return ['shoot_wing', 0.53];
  const gun = player?.d.gunKind ?? (kind === 'lance' ? 'lancer' : 'pistol');
  return ['shoot_' + gun, gun === 'repeater' ? 0.56 : 0.69];
}
