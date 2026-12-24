import { star } from './baron.ts';
import { INK, PINK, blob, blobPath, gouache, grin, hose, line, pen, pieEye, round, shoe, type Ctx, type Pt } from './ink.ts';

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

/** Standing scenery. Origin at the base centre. */
export function drawProp(c: Ctx, kind: string, i: number): void {
  const r = pen(i + 3);
  if (kind === 'spool') {
    blob(c, round(0, -8, 66, 24, r, 0.01), '#b97a3d', { line: 6 });
    gouache(c, () => blobPath(c, [[-46, -112], [0, -104], [46, -112], [52, -64], [46, -18], [0, -8], [-46, -18], [-52, -64]]), '#3f7f8c', { line: 6, dx: -12, dy: -6 });
    c.globalAlpha = 0.4;
    for (let y = -98; y < -18; y += 9) line(c, [[-48, y], [0, y + 11], [48, y]], 2.5);
    c.globalAlpha = 1;
    blob(c, round(0, -120, 64, 23, r, 0.01), '#d79c57', { line: 6, dx: -4, dy: -4 });
    blob(c, round(0, -122, 17, 6, r, 0.01), INK, { line: 2, shade: 0 });
  } else if (kind === 'button') {
    blob(c, round(0, -14, 68, 46, r, 0.01), '#8d2c3f', { line: 6 });
    blob(c, round(0, -26, 66, 44, r, 0.01), '#cf4f5f', { line: 6, dx: -6, dy: -6 });
    c.beginPath();
    c.ellipse(0, -26, 47, 30, 0, 0, Math.PI * 2);
    c.lineWidth = 4;
    c.stroke();
    for (const [x, y] of [[-15, -35], [15, -35], [-15, -17], [15, -17]] as const) blob(c, round(x, y, 7, 5, r), INK, { line: 1, shade: 0 });
  } else if (kind === 'lamp') {
    // The rest point: a sewing-machine lamp with a kindly glow.
    blob(c, round(0, -6, 46, 16, r, 0.01), '#3b4a5a', { line: 6 });
    hose(c, [-4, -10], [6, -128], 30, 11, '#3b4a5a');
    blobPath(c, round(26, -112, 40 + (i % 2) * 3, 34 + (i % 2) * 3, r));
    c.fillStyle = 'rgba(255,226,130,.55)';
    c.fill();
    blob(c, round(26, -114, 17, 20, r), '#ffe9a0', { line: 4.5, shade: 0.06 });
    gouache(c, () => blobPath(c, [[-6, -158], [36, -160], [66, -122], [44, -118], [-2, -118], [-20, -126]]), '#2f9c95', { line: 6 });
    pieEye(c, 21, -108, 4, 6, i % 8 === 7 ? 'shut' : 'open');
    pieEye(c, 33, -108, 4, 6, i % 8 === 7 ? 'shut' : 'open');
  } else if (kind === 'grave') {
    for (const [x, y, f] of [[-14, -8, '#d8432f'], [12, -8, '#e3a72f'], [0, -20, '#2f9c95']] as const) {
      blob(c, round(x, y + Math.sin(i) * 2, 15, 11, r), f, { line: 4, dx: -2, dy: -3 });
      for (const k of [-4, 4]) blob(c, round(x + k, y + Math.sin(i) * 2, 1.6, 1.6, r), INK, { line: 0.5, shade: 0 });
    }
  }
}

/** Dressmaker's pin, pointing right. */
export function drawPin(c: Ctx, pink: boolean, i: number): void {
  const r = pen(i + 1);
  line(c, [[-24, 0], [26, 0]], 9);
  line(c, [[-24, 0], [24, 0]], 4, '#eef3f0');
  blob(c, round(-24, 0, 14, 14, r), pink ? PINK : '#f2c230', { line: 4.5, dx: -3, dy: -3 });
  if (pink) star(c, -24, 0, 7 + (i % 2) * 2, '#fff', 4, i * 0.5);
}

export function drawThrownNeedle(c: Ctx, i: number): void {
  line(c, [[-90, 0], [-120, i % 2 ? 14 : -14], [-150, 0]], 5, '#fff3cf');
  gouache(c, () => blobPath(c, [[-70, -7], [-54, -11], [40, -8], [104, 0], [40, 8], [-54, 11], [-70, 7]]), '#eef3f0', { line: 6, dx: 0, dy: -4 });
  line(c, [[-60, 0], [-40, 0]], 6);
}

export type FxKind = 'pow' | 'star' | 'puff' | 'spark';
export const FX_FRAMES: Record<FxKind, number> = { pow: 5, star: 5, puff: 6, spark: 5 };

export function drawFx(c: Ctx, kind: FxKind, i: number): void {
  const t = i / (FX_FRAMES[kind] - 1);
  const r = pen(i * 7 + kind.length);
  if (kind === 'puff') {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.4;
      const d = 12 + t * 34;
      const q = 21 * (1 - t * 0.8);
      if (q > 2) blob(c, round(Math.cos(a) * d, Math.sin(a) * d * 0.7 - t * 14, q, q * 0.9, r, 0.05, 9), '#fbf0d6', { line: 4, shade: 0.1, dx: -3, dy: -4 });
    }
  } else if (kind === 'pow' || kind === 'spark') {
    const size = (kind === 'pow' ? 62 : 48) * [0.6, 1, 0.9, 0.6, 0.3][i]!;
    star(c, 0, 0, size, kind === 'pow' ? '#f2c230' : PINK, 8, i * 0.3);
    star(c, 0, 0, size * 0.55, '#fffdf0', 7, i * -0.4);
  } else {
    star(c, 0, 0, 24 * (1 - t * 0.7), '#fff3cf', 5, i * 0.5);
  }
}
