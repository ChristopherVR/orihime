/**
 * The house pen. Everything on screen is drawn with these strokes so it all looks like it came
 * off the same animator's desk: confident ink outlines and flat two-tone cel paint, as on
 * a 1970s space-opera animation stand.
 */
export type Ctx = CanvasRenderingContext2D;
export type Pt = readonly [number, number];

export const INK = '#15111d';
export const PAPER = '#f4e7c5';
export const PINK = '#ff5fa8';

/** Small deterministic noise source; one per drawn frame gives the lines their "boil". */
export function pen(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Closed smooth curve through points. */
export function blobPath(c: Ctx, pts: Pt[]): void {
  const n = pts.length;
  const at = (i: number) => pts[(i + n) % n]!;
  c.beginPath();
  c.moveTo((at(-1)[0] + at(0)[0]) / 2, (at(-1)[1] + at(0)[1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = at(i);
    const q = at(i + 1);
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  c.closePath();
}

/** Ellipse as wobbly points. */
export function round(x: number, y: number, rx: number, ry: number, r: () => number, wobble = 0.02, n = 14): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1.012 + (r() - 0.5) * 2 * wobble;
    return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k] as const;
  });
}

/** Fill, inner shade on the lower right, then outline. Works on whatever path `path` traces. */
export function gouache(c: Ctx, path: () => void, fill: string, o: { line?: number; shade?: number; dx?: number; dy?: number } = {}): void {
  const { line = 5, shade = 0.16, dx = -7, dy = -8 } = o;
  path();
  c.fillStyle = fill;
  c.fill();
  if (shade > 0) {
    c.save();
    c.clip();
    // Shade everything except a copy of the shape nudged toward the light.
    path();
    c.fillStyle = `rgba(24,14,52,${shade})`;
    c.fill();
    c.translate(dx, dy);
    path();
    c.fillStyle = fill;
    c.fill();
    c.restore();
  }
  if (line > 0) {
    path();
    c.lineWidth = line;
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.stroke();
  }
}

export function blob(c: Ctx, pts: Pt[], fill: string, o?: Parameters<typeof gouache>[3]): void {
  gouache(c, () => blobPath(c, pts), fill, o);
}

/** A rubber-hose limb: no elbows, just a bend. */
export function hose(c: Ctx, a: Pt, b: Pt, bend: number, width: number, fill: string = INK): void {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const cx = mx - (dy / l) * bend;
  const cy = my + (dx / l) * bend;
  c.lineCap = 'round';
  for (const [w, s] of fill === INK ? ([[width, INK]] as const) : ([[width + 7, INK], [width, fill]] as const)) {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.quadraticCurveTo(cx, cy, b[0], b[1]);
    c.lineWidth = w;
    c.strokeStyle = s;
    c.stroke();
  }
}

export function line(c: Ctx, pts: Pt[], width: number, color: string = INK, straight = false): void {
  c.beginPath();
  c.moveTo(pts[0]![0], pts[0]![1]);
  if (pts.length === 3 && !straight) c.quadraticCurveTo(pts[1]![0], pts[1]![1], pts[2]![0], pts[2]![1]);
  else for (const p of pts.slice(1)) c.lineTo(p[0], p[1]);
  c.lineCap = c.lineJoin = 'round';
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

/** White glove: a mitt with three knuckle lines and a rolled cuff. `grip` closes it. */
export function glove(c: Ctx, x: number, y: number, r: number, angle: number, grip: boolean, rnd: () => number): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  if (grip) {
    blob(c, round(0, 0, r, r * 0.92, rnd), '#fffaf0', { line: r * 0.24, shade: 0.1, dx: -3, dy: -3 });
  } else {
    for (const a of [-0.65, 0, 0.65]) {
      c.save();
      c.rotate(a);
      blob(c, round(r * 0.95, 0, r * 0.62, r * 0.34, rnd), '#fffaf0', { line: r * 0.22, shade: 0 });
      c.restore();
    }
    blob(c, round(0, 0, r * 0.9, r * 0.82, rnd), '#fffaf0', { line: r * 0.22, shade: 0 });
    c.beginPath();
    c.arc(r * 0.3, 0, r * 0.62, 0, Math.PI * 2);
    c.fillStyle = '#fffaf0';
    c.fill();
  }
  for (const k of [-0.3, 0, 0.3]) line(c, [[r * 0.02, k * r], [r * 0.4, k * r * 1.1]], r * 0.12);
  blob(c, round(-r * 0.85, 0, r * 0.32, r * 0.68, rnd), '#fffaf0', { line: r * 0.22, shade: 0 });
  c.restore();
}

export function shoe(c: Ctx, x: number, y: number, r: number, angle: number, fill: string, rnd: () => number): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  blob(c, round(r * 0.35, -r * 0.35, r * 1.2, r * 0.72, rnd), fill, { line: r * 0.28, shade: 0.22, dx: -2, dy: -4 });
  line(c, [[-r * 0.7, r * 0.12], [r * 0.4, r * 0.32], [r * 1.4, r * 0.08]], r * 0.2);
  c.beginPath();
  c.ellipse(r * 0.75, -r * 0.65, r * 0.32, r * 0.14, -0.2, 0, Math.PI * 2);
  c.fillStyle = 'rgba(255,255,255,.55)';
  c.fill();
  c.restore();
}

export type EyeMood = 'open' | 'angry' | 'shut' | 'cross' | 'wide';

/** Pie-cut eye. `look` moves the pupil. */
export function pieEye(c: Ctx, x: number, y: number, rx: number, ry: number, mood: EyeMood, look: Pt = [0, 0], lean = 0): void {
  if (mood === 'shut') {
    line(c, [[x - rx, y], [x, y + ry * 0.5], [x + rx, y]], rx * 0.36);
    return;
  }
  if (mood === 'cross') {
    line(c, [[x - rx * 0.8, y - rx * 0.8], [x + rx * 0.8, y + rx * 0.8]], rx * 0.4);
    line(c, [[x + rx * 0.8, y - rx * 0.8], [x - rx * 0.8, y + rx * 0.8]], rx * 0.4);
    return;
  }
  const k = mood === 'wide' ? 1.2 : 1;
  c.beginPath();
  c.ellipse(x, y, rx * k, ry * k, 0, 0, Math.PI * 2);
  c.fillStyle = '#fffdf4';
  c.fill();
  c.lineWidth = rx * 0.3;
  c.strokeStyle = INK;
  c.stroke();
  c.save();
  c.clip();
  const px = x + look[0] * rx * 0.4;
  const py = y + look[1] * ry * 0.35;
  const pr = rx * (mood === 'wide' ? 0.45 : 0.66);
  c.beginPath();
  c.moveTo(px, py);
  // The missing slice faces up and away, as tradition demands.
  c.ellipse(px, py, pr, pr * 1.35, 0, -0.35, Math.PI * 2 - 1.15);
  c.closePath();
  c.fillStyle = INK;
  c.fill();
  c.restore();
  if (mood === 'angry') {
    line(c, [[x - rx * 1.3, y - ry * (1.05 + lean)], [x + rx * 1.3, y - ry * (1.05 - lean)]], rx * 0.5);
  }
}

/** Rubber-hose grin: a dark crescent, optional teeth and tongue. */
export function grin(c: Ctx, x: number, y: number, w: number, h: number, teeth: number, tongue = true): void {
  const path = () => {
    c.beginPath();
    c.moveTo(x - w, y - h * 0.25);
    c.quadraticCurveTo(x, y + h * 0.3, x + w, y - h * 0.25);
    c.quadraticCurveTo(x + w * 0.7, y + h * 1.25, x, y + h * 1.25);
    c.quadraticCurveTo(x - w * 0.7, y + h * 1.25, x - w, y - h * 0.25);
    c.closePath();
  };
  path();
  c.fillStyle = '#4a0f1a';
  c.fill();
  c.save();
  c.clip();
  if (tongue) {
    c.beginPath();
    c.ellipse(x + w * 0.1, y + h * 1.15, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    c.fillStyle = '#e0566b';
    c.fill();
  }
  if (teeth) {
    c.fillStyle = '#fff6dd';
    c.strokeStyle = INK;
    c.lineWidth = w * 0.045;
    const tw = (w * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      c.beginPath();
      const tx = x - w + i * tw;
      c.moveTo(tx, y - h * 0.4);
      c.lineTo(tx + tw / 2, y + h * 0.62);
      c.lineTo(tx + tw, y - h * 0.4);
      c.closePath();
      c.fill();
      c.stroke();
    }
  }
  c.restore();
  path();
  c.lineWidth = Math.max(3, w * 0.09);
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.stroke();
}

// ---------------------------------------------------------------- cel paint helpers

const parse = (h: string): [number, number, number] => {
  const f = h.length === 4 ? [...h.slice(1)].map((d) => d + d).join('') : h.slice(1);
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)) as [number, number, number];
};
/** k > 0 toward white, k < 0 toward the shadow colour (a cool violet, never plain black). */
export function tone(hex: string, k: number): string {
  const [r, g, b] = parse(hex);
  const [tr, tg, tb] = k > 0 ? [255, 250, 235] : [26, 16, 54];
  const m = Math.abs(k);
  return `rgb(${Math.round(r + (tr - r) * m)},${Math.round(g + (tg - g) * m)},${Math.round(b + (tb - b) * m)})`;
}
export function alpha(hex: string, a: number): string {
  const [r, g, b] = parse(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Straight-edged panel: armour, hulls, machinery. Lit from the upper left like everything else. */
export function plate(c: Ctx, pts: Pt[], fill: string, o: { line?: number; shade?: number; dx?: number; dy?: number } = {}): void {
  gouache(c, () => {
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.closePath();
  }, fill, { line: 4, shade: 0.34, dx: -3, dy: -5, ...o });
}
export function disc(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string, o: { line?: number; shade?: number; dx?: number; dy?: number } = {}): void {
  gouache(c, () => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }, fill, { line: 4, shade: 0.34, dx: -rx * 0.22, dy: -ry * 0.25, ...o });
}
/** Airbrushed light. */
export function glow(c: Ctx, x: number, y: number, r: number, color: string, a = 0.8): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(0.35, alpha(color, a * 0.4));
  g.addColorStop(1, alpha(color, 0));
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}

/** Knee or elbow for a two-part limb from a to b. */
export function joint(a: Pt, b: Pt, l1: number, l2: number, side: number): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(dx, dy)));
  const base = Math.atan2(dy, dx);
  const q = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  return [a[0] + Math.cos(base + q * side) * l1, a[1] + Math.sin(base + q * side) * l1];
}
/** Jointed limb drawn as one inked tube with a shadow side. */
export function limb(c: Ctx, pts: Pt[], w: number, fill: string, ink = 5): void {
  line(c, pts, w + ink, INK, true);
  line(c, pts, w, tone(fill, -0.3), true);
  line(c, pts.map((p) => [p[0] - w * 0.14, p[1] - w * 0.1] as const), w * 0.68, fill, true);
}
