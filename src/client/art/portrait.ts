import type { CastId, Look } from '../../story/cast.ts';
import { castOf } from '../../story/cast.ts';
import { INK, blob, disc, glow, line, plate, round, pen, tone, type Ctx, type Pt } from './ink.ts';

/** Smooth closed shape with ink and a shadow side; the brush for hair and faces. */
const paint = (c: Ctx, pts: Pt[], fill: string, shade = 0.3, w = 5, dx = -9, dy = -7) => blob(c, pts, fill, { line: w, shade, dx, dy });

function eyeAt(c: Ctx, x: number, y: number, s: number, l: Look, shut: number, female: boolean): void {
  const h = 17 * (1 - shut) + 1.5;
  if (shut > 0.8) {
    line(c, [[x - 14 * s, y + 2], [x, y + 8], [x + 14 * s, y + 1]], 5.5);
    return;
  }
  c.save();
  c.beginPath();
  c.moveTo(x - 15 * s, y + 2);
  c.quadraticCurveTo(x - 3 * s, y - h * 1.35, x + 15 * s, y - 3);
  c.quadraticCurveTo(x + 8 * s, y + h * 1.05, x - 5 * s, y + h * 0.9);
  c.closePath();
  c.fillStyle = '#fffdf6';
  c.fill();
  c.clip();
  // Iris fills most of the eye, dark above and lit below, with two lights in it.
  c.beginPath();
  c.ellipse(x + 1, y - 1, 9.5, 14, 0, 0, Math.PI * 2);
  const g = c.createLinearGradient(0, y - 14, 0, y + 13);
  g.addColorStop(0, INK);
  g.addColorStop(0.45, l.eyes);
  g.addColorStop(1, tone(l.eyes, 0.55));
  c.fillStyle = g;
  c.fill();
  disc(c, x + 1, y - 1, 4, 6.5, INK, { line: 0, shade: 0 });
  disc(c, x - 3, y - 6, 3.6, 4.4, '#fff', { line: 0, shade: 0 });
  disc(c, x + 5, y + 6, 1.9, 2.2, '#fff', { line: 0, shade: 0 });
  c.restore();
  line(c, [[x - 16 * s, y + 1], [x - 3 * s, y - h * 1.02], [x + 16 * s, y - 4]], 6.5);
  if (female) {
    line(c, [[x + 14 * s, y - 4], [x + 21 * s, y - 11]], 4);
    line(c, [[x + 11 * s, y - 7], [x + 17 * s, y - 15]], 3);
  }
  line(c, [[x - 6 * s, y + h * 0.95], [x + 7 * s, y + h * 0.8]], 2.4);
}

const FEMALE: Partial<Record<CastId, true>> = { maro: true, mira: true, juno: true, ilma: true, tessaly: true };

/**
 * Head and shoulders, three-quarter view. Origin between the eyes; roughly 300 units tall.
 * `mouth` 0..1 opens it, `blink` 0..1 shuts the eyes.
 */
export function drawBust(c: Ctx, id: CastId, mouth: number, blink: number): void {
  const l = castOf(id).look;
  const her = !!FEMALE[id];
  if (l.style === 'robot') return robot(c, mouth, blink);
  const slim = her ? 0.93 : 1;
  const hair = (pts: Pt[], shade = 0.32) => paint(c, pts, l.hair, shade);

  // ---- behind
  if (l.style === 'long') hair([[-66, -50], [-92, 30], [-104, 130], [-86, 230], [-20, 200], [40, 220], [92, 190], [84, 60], [60, -40]]);
  if (l.style === 'braid') {
    for (let k = 0; k < 4; k++) hair([[-78 - k * 3, 40 + k * 38], [-56 - k * 3, 54 + k * 38], [-58 - k * 3, 78 + k * 38], [-80 - k * 3, 90 + k * 38], [-98 - k * 3, 68 + k * 38]]);
    disc(c, -88, 196, 13, 10, l.trim);
  }
  if (l.style === 'bun') { disc(c, -64, -72, 36, 34, l.hair); line(c, [[-90, -84], [-66, -92], [-44, -74]], 4, tone(l.hair, -0.35)); }
  if (l.style === 'curls') { const r = pen(12); for (let k = 0; k < 15; k++) { const a = 2.5 + k * 0.29; paint(c, round(Math.cos(a) * 72 - 4, Math.sin(a) * 78 - 26, 31, 29, r, 0.05), l.hair, 0.3, 4.5); } }
  if (l.extra === 'collar') {
    plate(c, [[-150, 250], [-128, 70], [-76, 20], [-60, 120], [70, 120], [84, 18], [138, 66], [158, 250]], tone(l.coat, -0.25), { line: 5 });
    line(c, [[-124, 76], [-78, 28]], 5, l.trim);
    line(c, [[86, 26], [134, 72]], 5, l.trim);
  }

  // ---- neck and shoulders
  paint(c, [[-26, 60], [-30, 130], [0, 150], [32, 130], [26, 60]], l.skin, 0.45);
  plate(c, [[-34, 112], [-120, 138], [-156, 178], [-166, 270], [166, 270], [156, 176], [116, 136], [38, 112], [4, 150]], l.coat, { line: 5.5, shade: 0.3, dx: -12, dy: -8 });
  plate(c, [[-34, 112], [-104, 132], [-70, 176], [6, 206], [82, 172], [106, 132], [38, 112], [4, 150]], l.trim, { line: 5, shade: 0.3 });
  plate(c, [[-36, 104], [-40, 128], [2, 164], [44, 128], [40, 104], [4, 142]], tone(l.coat, 0.2), { line: 4.5, shade: 0.2 });
  if (l.age > 0.5 && !l.holo) for (let k = 0; k < 3; k++) disc(c, -96 + k * 17, 196, 5.5, 5.5, '#ffe08a', { line: 3 });

  // ---- face
  const jaw = her ? 0.86 : l.age > 0.4 ? 1.08 : 0.98;
  paint(c, [[-56 * slim, -52], [-59 * slim, 6], [-47 * jaw, 48], [-14, 85], [12, 88], [42 * jaw, 54], [57 * slim, 6], [55 * slim, -50], [0, -88]], l.skin, 0.24, 5.5, -13, -3);
  // Ear
  paint(c, [[-60, -8], [-70, 0], [-66, 22], [-54, 22]], l.skin, 0.2, 4);
  const [ex, ey] = [26, 2];
  eyeAt(c, -20, ey, 1, l, blink, her);
  eyeAt(c, ex + 6, ey, 0.92, l, blink, her);
  if (l.extra === 'patch') {
    plate(c, [[14, -16], [50, -18], [50, 14], [34, 24], [16, 14]], '#2a2030', { line: 4 });
    line(c, [[14, -12], [-58, -40]], 5);
    line(c, [[50, -14], [58, -22]], 5);
  }
  const stern = l.age > 0.35 ? 5 : 0;
  line(c, [[-38, -21 - stern * 0.4], [-20, -28], [-5, -21 + stern]], her ? 5 : 8, tone(l.hair, -0.35));
  line(c, [[17, -21 + stern], [33, -28], [48, -21 - stern * 0.4]], her ? 5 : 8, tone(l.hair, -0.35));
  // Nose: one confident tick and its shadow
  line(c, [[10, 8], [18, 34], [8, 37]], 3.6, tone(l.skin, -0.55));
  if (mouth > 0.12) {
    c.beginPath();
    c.ellipse(9, 58, 15 - mouth * 3, 3 + mouth * 11, 0, 0, Math.PI * 2);
    c.fillStyle = '#6a1f2e';
    c.fill();
    c.lineWidth = 3.6;
    c.strokeStyle = INK;
    c.stroke();
    if (mouth > 0.45) { c.fillStyle = '#fff'; c.fillRect(0, 50.5, 18, 4); }
  } else line(c, [[-5, 57], [9, 60], [23, 56]], her ? 5 : 4, her ? tone('#c0485a', -0.1) : tone(l.skin, -0.65));
  if (l.age > 0.4) {
    line(c, [[-14, 36], [-20, 52]], 2.6, tone(l.skin, -0.45));
    line(c, [[30, 36], [35, 50]], 2.6, tone(l.skin, -0.45));
    line(c, [[-34, 24], [-20, 27]], 2.4, tone(l.skin, -0.4));
  }
  if (l.extra === 'scar') line(c, [[40, -34], [35, 4], [42, 36]], 4, '#b0584a');
  if (l.extra === 'beard') {
    paint(c, [[-55, 12], [-48, 52], [-16, 98], [14, 100], [46, 56], [55, 10], [38, 44], [22, 45], [8, 42], [-8, 46], [-36, 42]], l.hair, 0.3);
    c.beginPath();
    c.ellipse(9, 60, 13, 3 + mouth * 9, 0, 0, Math.PI * 2);
    c.fillStyle = '#6a1f2e';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
  }
  if (l.extra === 'glasses') {
    for (const [x, w] of [[-20, 24], [32, 21]] as const) {
      c.beginPath();
      c.ellipse(x, 3, w, 20, 0, 0, Math.PI * 2);
      c.fillStyle = 'rgba(200,235,255,.2)';
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = '#2b2a33';
      c.stroke();
      line(c, [[x - w * 0.5, -7], [x - w * 0.1, -13]], 3.4, 'rgba(255,255,255,.85)');
    }
    line(c, [[4, 0], [11, 0]], 4, '#2b2a33');
    line(c, [[-44, 0], [-62, -4]], 4, '#2b2a33');
  }

  // ---- hair in front
  switch (l.style) {
    case 'swept':
      hair([[-64, 30], [-80, -20], [-74, -84], [-28, -126], [40, -128], [96, -96], [74, -84], [88, -58], [62, -56], [60, -12], [42, -46], [16, -24], [4, -54], [-22, -20], [-34, -48], [-46, 4]]);
      line(c, [[-56, -78], [-20, -102], [34, -104]], 8, tone(l.hair, 0.4));
      break;
    case 'crop':
      hair([[-62, 22], [-72, -30], [-60, -86], [-14, -114], [38, -110], [68, -72], [64, -8], [54, -46], [24, -60], [-26, -56], [-52, -36], [-55, 6]]);
      line(c, [[-46, -76], [-10, -92], [30, -90]], 7, tone(l.hair, 0.35));
      break;
    case 'bun':
      hair([[-60, 22], [-74, -30], [-58, -88], [-8, -112], [44, -104], [70, -62], [64, 4], [54, -44], [14, -72], [-30, -52], [-54, -14]]);
      line(c, [[-52, -66], [-16, -92], [32, -92]], 7, tone(l.hair, 0.5));
      break;
    case 'braid':
      hair([[-60, 46], [-80, -14], [-70, -84], [-20, -122], [42, -116], [76, -74], [70, 20], [58, -30], [40, -56], [20, -34], [-4, -60], [-30, -22], [-48, -6]]);
      line(c, [[-58, -66], [-20, -96], [38, -94]], 9, tone(l.hair, 0.4));
      break;
    case 'curls': {
      const r = pen(31);
      for (const [x, y, q] of [[-58, -34, 25], [-48, -70, 28], [-18, -92, 30], [18, -94, 29], [48, -74, 27], [62, -42, 22], [-6, -68, 22], [26, -66, 20]] as const) paint(c, round(x, y, q, q, r, 0.05), l.hair, 0.3, 4.5);
      for (const [x, y] of [[-46, -80], [-12, -104], [24, -104]] as const) line(c, [[x - 9, y], [x, y - 6], [x + 9, y - 1]], 4.5, tone(l.hair, 0.4));
      break;
    }
    case 'long':
      hair([[-58, 130], [-82, 50], [-80, -50], [-46, -114], [10, -126], [62, -102], [82, -40], [78, 60], [66, 120], [64, 10], [46, -48], [16, -78], [-20, -56], [-52, -10], [-54, 60]]);
      line(c, [[-60, -56], [-28, -98], [30, -100]], 9, tone(l.hair, 0.55));
      break;
    default: break;
  }
  if (l.extra === 'goggles') {
    line(c, [[-76, -56], [-4, -92], [74, -62]], 18);
    line(c, [[-74, -56], [-4, -90], [72, -62]], 9, '#7a4a34');
    for (const x of [-26, 26]) { disc(c, x, -84, 25, 21, '#d9dce6'); disc(c, x, -84, 17, 14, '#6fc0b8', { line: 4, shade: 0.25 }); line(c, [[x - 8, -90], [x, -94]], 4, '#fff'); }
  }
  if (l.extra === 'circlet') {
    line(c, [[-66, -46], [6, -66], [72, -44]], 9);
    line(c, [[-66, -46], [6, -66], [72, -44]], 4.5, '#ffe9a0');
    disc(c, 8, -58, 8, 11, '#9fe6ff', { line: 3.4 });
    glow(c, 8, -58, 44, '#9fe6ff', 0.8);
  }
}

function robot(c: Ctx, mouth: number, blink: number): void {
  plate(c, [[-34, 90], [-120, 134], [-140, 270], [140, 270], [120, 134], [34, 90]], '#d8523f', { line: 5.5 });
  disc(c, 0, 190, 40, 40, '#f0c65a', { line: 5 });
  line(c, [[0, 190], [16, 170]], 6);
  for (const y of [84, 98, 112]) line(c, [[-30, y], [30, y]], 10);
  disc(c, 0, 0, 96, 82, '#d8523f', { line: 6 });
  for (const s of [-1, 1]) { disc(c, s * 100, 0, 17, 28, '#f0c65a', { line: 5 }); }
  plate(c, [[-70, -38], [74, -38], [80, 34], [-74, 34]], '#17202e', { line: 5.5, shade: 0 });
  for (const x of [-30, 36]) {
    const h = blink > 0.5 ? 3 : 20;
    disc(c, x, -4, 17, h, '#8df0d8', { line: 0, shade: 0 });
    glow(c, x, -4, 46, '#8df0d8', 0.7);
  }
  c.fillStyle = '#17202e';
  c.fillRect(-28, 48, 60, 16);
  for (let k = 0; k < 6; k++) { c.fillStyle = k / 6 < mouth ? '#ffcf6a' : '#5a4a3a'; c.fillRect(-24 + k * 9, 51, 6, 10); }
  line(c, [[10, -80], [22, -128]], 7);
  disc(c, 23, -134, 12, 12, '#f0c65a', { line: 5 });
}

/** Radio portrait: framed bust with the caller's background, scanlines if they are far away. */
export function drawCaller(c: Ctx, size: number, id: CastId, mouth: number, blink: number, t: number): void {
  const l = castOf(id).look;
  const enemy = id === 'vael' || id === 'corvane' || id === 'tessaly';
  const g = c.createLinearGradient(0, 0, 0, size);
  const [a, b] = l.holo ? ['#12305a', '#4a90c0'] : enemy ? ['#2a0f2a', '#7a2a3a'] : ['#1c2c5a', '#4a6a9a'];
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  c.save();
  c.translate(size * 0.5, size * 0.5);
  c.scale(size / 330, size / 330);
  if (l.holo) c.globalAlpha = 0.85 + Math.sin(t * 20) * 0.05;
  drawBust(c, id, mouth, blink);
  c.restore();
  if (l.holo || enemy || id === 'adeyemi') {
    c.fillStyle = 'rgba(10,20,50,.16)';
    for (let y = (t * 30) % 5; y < size; y += 5) c.fillRect(0, y, size, 2);
  }
}
