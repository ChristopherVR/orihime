import { JUMP } from '../sim/jump.ts';
import { RADIO, type RadioId } from './radio.ts';

/** Seconds into Mira's engineering demonstration. The sound edit and the
 * projection share the moment the test fails and the moment the key seats. */
const fail = 4.08;
const test = fail - 0.74;
const project = 7.06;
const lock = 8.44;
const fly = 9.29;
function smooth(a: number, b: number, t: number): number {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
}
export const LOOM = {
  test,
  fail,
  lock,
  project,
  fly,
  aperture(t: number) {
    const trial = smooth(test, test + 0.19, t) * (1 - smooth(fail - 0.17, fail, t));
    return trial + smooth(lock, lock + 0.64, t);
  },
  spindle(t: number) {
    return smooth(project, lock, t);
  },
  transit(t: number) {
    return smooth(fly, 12.84, t);
  },
};

/** The arrival shot has seven seconds of score. Use complete sentences from
 * the signed takes, entering in the breath before a sentence. The subtitle
 * and the audio both use this edit, including for a late co-op arrival. */
function call(id: RadioId, at: number, offset = 0) {
  const { who, text } = RADIO[id][0]!;
  const start = offset ? text.indexOf('. ') + 2 : 0;
  return { id, at, offset, who, text: text.slice(start) };
}
export const JUMP_CALLS = {
  spin: call('jumpSpin', 24),
  fold: call('jumpFold', JUMP.pulls[2] + 34),
  out: call('jumpOut', JUMP.out + 30, 2.345),
  clean: call('jumpClean', JUMP.out + 156, 2.44),
  fair: call('jumpFair', JUMP.out + 177),
  rough: call('jumpRough', JUMP.out + 177, 1.23),
};
