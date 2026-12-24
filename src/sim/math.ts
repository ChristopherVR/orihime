export const TAU = Math.PI * 2;

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);

/** Signed smallest difference from angle a to angle b, in (-PI, PI]. */
export function angleDiff(a: number, b: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

export function normalize(x: number, y: number): [number, number] {
  const l = Math.hypot(x, y);
  return l > 1e-6 ? [x / l, y / l] : [0, 0];
}

/** Distance from point p to segment ab. */
export function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1) : 0;
  return dist(px, py, ax + dx * t, ay + dy * t);
}

/** Is a circle at (tx,ty) touched by a pie slice from (x,y) pointing along `angle`? */
export function inArc(
  x: number, y: number, angle: number, range: number, half: number,
  tx: number, ty: number, tr: number,
): boolean {
  const d = dist(x, y, tx, ty);
  if (d > range + tr) return false;
  if (d < tr) return true;
  const slack = Math.asin(clamp(tr / d, 0, 1));
  return Math.abs(angleDiff(angle, Math.atan2(ty - y, tx - x))) <= half + slack;
}
