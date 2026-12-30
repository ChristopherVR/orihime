import { sceneOf } from '../story/scenes.ts';
import { STAGES, type TrackId } from '../sim/stages.ts';
import { inside } from '../sim/zone.ts';
import type { View } from './session.ts';

/** Seconds a fight goes on in the music after the last enemy falls. The next fight often starts sooner than that. */
export const LINGER = 7;
/** Seconds of nothing at all after something big has died. */
export const HUSH = 11;

/** `mars_fight` is the same piece as `mars`, grown: same tempo, key, bars and length. This is the quiet one. */
export const calmOf = (id: TrackId): TrackId => id.split('_')[0] as TrackId;

/** Decides what should be playing. How it gets there is `music()` in audio.ts. */
export class Score {
  inClub = false;
  private stage = '';
  /** The last fight that ended: what it sounded like, whether it ends in silence, and when that is over. */
  private tail: { song: TrackId | null; until: number } | null = null;
  private fighting: { song: TrackId; big: boolean } | null = null;

  /** `now` in seconds. `disc` is what the Airlock Club is playing, and is heard only there. */
  pick(v: View, pid: number | undefined, disc: TrackId | null, now: number): TrackId | null {
    this.inClub = false;
    const def = STAGES[v.stage];
    if (v.scene || v.wipe || v.stage !== this.stage) {
      this.stage = v.stage;
      this.tail = this.fighting = null;
    }
    if (v.scene) return sceneOf(v.scene.id).music;
    if (v.wipe) return null;
    // Running for home is one long chase, fights and all, until somebody can stop to think about it.
    const run = def.barrage && v.done & (1 << def.barrage.after) ? def.barrage.music : undefined;
    if (run) return v.complete ? def.barrage?.coda ?? calmOf(run) : run;

    // The last arena stays live until the crew secures the capsule.
    const room = def.recovery && v.recovery >= 0 && !v.complete ? def.rooms.find((r) => r.goal) : def.rooms[v.active];
    // Not a fight while nobody has noticed you.
    if (room && !(room.quiet && !v.alarm && v.wave === 0)) {
      this.tail = null;
      this.fighting = { song: room.music ?? def.fight, big: !!(room.goal || room.music) };
      return this.fighting.song;
    }
    if (this.fighting) {
      const { song, big } = this.fighting;
      this.tail = { song: big ? null : song, until: now + (big ? HUSH : LINGER) };
      this.fighting = null;
    }
    if (this.tail && now < this.tail.until) return this.tail.song;
    this.tail = null;
    const me = v.players.find((p) => p.id === pid);
    this.inClub = !!(me && def.areas?.some(a => a.music && inside(a.shape, me.x, me.y, 0)));
    return disc && this.inClub ? disc : def.music;
  }
}
