import type { World } from './types.ts';

/**
 * A jump through the loom, in ticks since it began. Three knots run down the thread and cross the eye at the
 * moments in `pulls`; the whole crew pulls together and the best hand at each knot is the one that counts.
 */
export const JUMP = { pulls: [400, 590, 760], fold: 850, out: 1110, end: 1530, near: 48, clean: 6, fair: 15, lag: 75 } as const;
/** Two points a knot. This many or more is a clean stitch; at least `FAIR` is a sound one. */
export const [CLEAN, FAIR] = [5, 3];

export interface Stitch {
  /** Best pull at each knot: 0 missed, 1 fair, 2 clean. */
  best: number[];
  /** Who has had their go at which knot, as player * 4 + knot. */
  tried: number[];
}
export const newStitch = (): Stitch => ({ best: [0, 0, 0], tried: [] });
export const stitchScore = (s: Stitch) => s.best.reduce((a, b) => a + b, 0);

/** Which knot a pull at `t` was meant for, or -1 if none was close. */
export const knotAt = (t: number) => JUMP.pulls.findIndex((p) => Math.abs(p - t) <= JUMP.near);
export const gradeOf = (t: number, knot: number) => {
  const off = Math.abs(JUMP.pulls[knot]! - t);
  return off <= JUMP.clean ? 2 : off <= JUMP.fair ? 1 : 0;
};

/**
 * `t` is the moment the player saw when they pulled. It is judged as they saw it, so a slow line is no
 * handicap, but it has to be a moment the jump has reached and not one long gone.
 */
export function pull(w: World, pid: number, t: number): void {
  const s = w.scene;
  if (!s?.stitch || t > s.t + 8 || t < s.t - JUMP.lag) return;
  const knot = knotAt(t);
  const mark = pid * 4 + knot;
  if (knot < 0 || s.stitch.tried.includes(mark)) return;
  s.stitch.tried.push(mark);
  s.stitch.best[knot] = Math.max(s.stitch.best[knot]!, gradeOf(t, knot));
}
