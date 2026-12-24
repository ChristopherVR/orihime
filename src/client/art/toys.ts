import { blob, gouache, grin, hose, line, pen, pieEye, shoe, type Ctx, type Pt } from './ink.ts';

export type LintAnim = 'sleep' | 'hop' | 'windup' | 'leap' | 'recover' | 'stagger';
export const LINT_FRAMES: Record<LintAnim, number> = { sleep: 6, hop: 6, windup: 3, leap: 2, recover: 4, stagger: 4 };

/** Lint bunny: a dust ball with bad intentions. */
export function drawLint(c: Ctx, anim: LintAnim, i: number): void {
  const r = pen(i * 13 + anim.length);
  const t = i / LINT_FRAMES[anim];
  const s = Math.sin(t * Math.PI * 2);
  const stretch = { sleep: 0.82 + s * 0.05, hop: 1 + s * 0.14, windup: 0.66 + i * 0.03, leap: 1.12, recover: 0.8 + s * 0.05, stagger: 0.9 }[anim];
  const lift = anim === 'hop' ? Math.max(0, s) * 20 : anim === 'leap' ? 24 : 0;
  c.save();
  c.translate(0, -lift);
  for (const x of [-12, 13]) {
    hose(c, [x, -14], [x + (anim === 'leap' ? -14 : 0), -2], 3, 6);
    shoe(c, x + (anim === 'leap' ? -14 : 0), -2, 8, anim === 'leap' ? 0.6 : 0, '#6b3a22', r);
  }
  c.translate(0, -32 * stretch - 4);
  c.rotate(anim === 'leap' ? 0.25 : anim === 'stagger' ? s * 0.3 : 0);
  c.scale(1 / Math.sqrt(stretch), stretch);
  for (const x of [-13, 12]) {
    const flop = anim === 'sleep' || anim === 'recover' ? 18 : 0;
    blob(c, [[x - 6, -22], [x - 9 + flop, -56 + flop], [x + 3 + flop, -64 + flop], [x + 9 + flop * 0.6, -50 + flop], [x + 7, -22]], '#a39aa6', { line: 4.5, dx: -2, dy: -2 });
  }
  const fuzz: Pt[] = [];
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2;
    const q = (k % 2 ? 27 : 35) + r() * 4;
    fuzz.push([Math.cos(a) * q, Math.sin(a) * q * 0.94]);
  }
  gouache(c, () => {
    c.beginPath();
    fuzz.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }, '#b9b0bb', { line: 4.5, shade: 0.2, dx: -5, dy: -6 });
  const mood = anim === 'sleep' ? 'shut' : anim === 'stagger' ? 'cross' : anim === 'recover' ? 'shut' : 'angry';
  pieEye(c, -2, -6, 7.5, 11, mood, [0.5, 0.2], -0.3);
  pieEye(c, 16, -6, 7, 10.5, mood, [0.5, 0.2], 0.3);
  if (anim === 'windup' || anim === 'leap') grin(c, 8, 9, 13, 11, 5);
  else line(c, [[1, 11], [8, 14], [15, 11]], 3);
  c.restore();
}
