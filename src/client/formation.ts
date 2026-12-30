import { el } from './dom.ts';
import { calm } from './presentation.ts';
import fleet from './art/orihime.webp';
import dawn from './art/dawn.webp';

// The three cels share one painted sheet. Keep their own contour, lights and
// thrust vector as they change station above the clean Martian horizon.
const W = 1672, H = 941;
const ship = new Path2D(`M693 422 L719 415 L645 401 L645 394 L698 373 L720 374 L648 339 L648 334 L686 320 L772 344
  L772 309 L751 311 L750 305 L772 301 L781 284 L753 284 L752 278 L779 275 L777 268 L810 255 L829 265 L847 281
  L857 300 L875 329 L880 310 L901 294 L931 285 L955 287 L954 276 L967 271 L936 198 L942 196 L978 267
  L992 264 L983 237 L1056 208 L1069 214 L1094 246 L1112 237 L1104 150 L1090 150 L1089 130 L1101 130 L1097 97
  L1067 146 L1054 146 L1054 131 L1092 86 L1075 29 L1085 24 L1128 115 L1165 124 L1188 148 L1206 193
  L1221 185 L1237 174 L1274 166 L1297 171 L1317 160 L1348 153 L1365 162 L1427 150 L1438 143 L1622 88
  L1623 93 L1534 139 L1534 156 L1630 114 L1632 119 L1482 197 L1479 233 L1471 246 L1252 392 L1147 441
  L1055 475 L998 492 L961 509 L925 518 L921 512 L907 509 L908 550 L894 586 L827 598 L817 566 L809 559
  L780 585 L728 600 L727 593 L766 537 L761 524 L705 533 L703 526 L721 506 L709 496 Z`);
const wing = new Path2D('M1126 492 L1147 487 L1138 480 L1150 478 L1185 481 L1177 473 L1210 474 L1257 467 L1258 472 L1168 516 L1163 511 L1128 529 L1127 524 L1145 504 Z');
const lead = new Path2D('M1449 394 L1473 394 L1514 386 L1514 390 L1439 425 L1452 410 Z');
const tau = 2 * Math.PI;
const image = (src: string) => Object.assign(new Image(), { src });
const surge = (phase: number) => Math.pow(Math.max(0, Math.sin(phase)), 12);
const wave = (phase: number) => Math.sin(phase) + .36 * Math.sin(phase * 2.25);

function halo(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rgb: string, k: number) {
  g.save();
  g.translate(x, y);
  g.scale(w, h);
  g.globalCompositeOperation = 'lighter';
  const bloom = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  bloom.addColorStop(0, 'rgba(' + rgb + ',' + k + ')');
  bloom.addColorStop(.28, 'rgba(' + rgb + ',' + k * .38 + ')');
  bloom.addColorStop(1, 'rgba(' + rgb + ',0)');
  g.fillStyle = bloom;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

// Cache a feathered matte for each painted jet. The wake must fade to the
// underlying sky at its edges as the ships move independently of the horizon.
const plumes = new Map<number, HTMLCanvasElement>();
function exhaust(g: CanvasRenderingContext2D, sheet: HTMLImageElement, x: number, y: number, length: number, width: number, t: number) {
  const angle = width > 6 ? -.293 : -.362;
  let plume = plumes.get(x);
  if (!plume) {
    plume = el('canvas');
    plume.width = Math.ceil(length * 1.12);
    plume.height = Math.ceil(width * 6);
    const p = plume.getContext('2d')!;
    p.translate(length, 3 * width);
    p.save();
    p.rotate(-angle);
    p.drawImage(sheet, -x, -y, W, H);
    p.restore();
    p.translate(-length * .33, 0);
    p.scale(length * .67, width * 2.7);
    p.globalCompositeOperation = 'destination-in';
    const mask = p.createRadialGradient(0, 0, 0, 0, 0, 1);
    mask.addColorStop(0, '#000');
    mask.addColorStop(.46, '#000');
    mask.addColorStop(.77, '#0006');
    mask.addColorStop(1, '#0000');
    p.fillStyle = mask;
    p.fillRect(-1.1, -1.2, 2.2, 2.4);
    plumes.set(x, plume);
  }
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.save();
  g.globalCompositeOperation = 'lighten';
  g.drawImage(plume, -length, -3 * width);
  g.restore();
  const u = .86 + .12 * wave(t * 5.6) + .04 * Math.sin(t * 14);
  halo(g, -length * .15, 0, length * .78 * u, width * 2.4, '27,133,245', .42);
  for (let i = -2; i <= 2; i++) {
    const w = width * (.18 + .06 * Math.sin(i * 9 + t * 8));
    const stretch = length * (.64 - .08 * Math.abs(i) + .13 * wave(t * 5 + i * 17));
    halo(g, -stretch * .39, i * width * .26, stretch * .62, w, '74,193,254', .46 * u);
  }
  halo(g, 0, 0, width * 2.1, width * 1.6, '130,201,255', u * .58);
  g.restore();
}

export class Formation {
  readonly canvas = el('canvas', 'key-art');
  private readonly air = image(dawn);
  private readonly cels = image(fleet);
  private last = -Infinity;
  private still = false;
  private x = 0;
  private y = 0;
  private targetX = 0;
  private targetY = 0;

  constructor() {
    this.canvas.width = W;
    this.canvas.height = H;
    this.canvas.setAttribute('aria-hidden', 'true');
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !this.canvas.isConnected) return;
      this.targetX = e.clientX / innerWidth - .5;
      this.targetY = e.clientY / innerHeight - .5;
    }, { passive: true });
  }

  frame(now: number): void {
    if (this.still && calm) return;
    if (!this.air.naturalWidth || !this.cels.naturalWidth) return;
    const g = this.canvas.getContext('2d', { alpha: false });
    if (!g) return;
    const follow = 1 - Math.exp(-Math.min(100, Math.max(0, now - this.last)) / 490);
    this.last = now;
    this.still = calm;
    this.x = calm ? 0 : this.x + (this.targetX - this.x) * follow;
    this.y = calm ? 0 : this.y + (this.targetY - this.y) * follow;
    const t = calm ? 0 : now * .001;
    const dx = 13 * this.x, dy = 9 * this.y;
    g.drawImage(this.air, -15 - dx * .42 + 8 * Math.cos(t * .095), -9 - dy * .42 + 6 * Math.sin(t * .095), W + 30, H + 18);
    const sun = .59 + .25 * wave(t * .9);
    halo(g, 1316, 560, 165, 108, '255,114,47', sun);
    halo(g, 1316, 560, 293, 3.5, '255,198,124', sun);
    this.stars(g, t, false);
    const lay = (part: Path2D) => {
      g.save();
      g.clip(part);
      g.drawImage(this.cels, 0, 0, W, H);
      g.restore();
    };
    g.save();
    g.translate(65 * Math.sin(t * .39) + dx * .34, 20 * Math.cos(t * .47) + dy * .34);
    lay(lead);
    exhaust(g, this.cels, 1452, 407, 236, 2.9, t);
    g.restore();
    g.save();
    g.translate(86 * wave(t * .31 + 2) + dx * .67, -20 * Math.sin(t * .4 + 2) + dy * .65);
    lay(wing);
    exhaust(g, this.cels, 1148, 503, 320, 4.9, t + .6);
    halo(g, 1190, 477, 11, 10, '255,64,19', surge(t * 4));
    g.restore();

    g.save();
    g.translate(14 * wave(t * .41) + dx, 9 * Math.sin(t * .62 + .5) + dy);
    lay(ship);
    exhaust(g, this.cels, 705, 456, 371, 32, t);
    exhaust(g, this.cels, 765, 530, 206, 14, t + 1);
    const core = .33 + .53 * surge(t * 1.14);
    halo(g, 1517, 152, 62, 55, '255,150,48', core);
    halo(g, 1517, 152, 110, 1.5, '255,219,120', core);
    for (const [x, y] of [[1081, 30], [1062, 138], [939, 199]] as const) {
      const pulse = .15 + .82 * surge(t * 3.2);
      halo(g, x, y, 15, 15, '255,43,27', pulse);
      halo(g, x, y, 5, 5, '255,200,100', pulse);
    }
    for (const [x, y] of [[939, 450], [1096, 399], [1172, 370], [1228, 348], [859, 364], [870, 433], [837, 309]] as const) {
      halo(g, x, y, 28, 23, '51,209,255', .19 + .42 * surge(t * 2 - x * .014));
    }
    // Sunlight catches a succession of armour plates and the bridge glazing.
    const pass = (t % 8.5) / 5.4;
    if (pass < 1) {
      const x = 1386 - pass * 590;
      const y = 228 + pass * 204;
      const f = Math.sin(pass * Math.PI);
      halo(g, x, y, 84, 36, '255,192,92', f * .38);
      halo(g, x, y, 51, 1.6, '255,221,138', f * .64);
      halo(g, x, y, 1.5, 24, '255,221,138', f * .64);
    }
    g.restore();
    this.stars(g, t, true);
  }

  private stars(g: CanvasRenderingContext2D, t: number, near: boolean): void {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const n = near ? 24 : 84;
    for (let i = 1; i <= n; i++) {
      const z = .27 + (i * .618) % .73;
      const x = W - ((i * 353.34 + t * z * (near ? 298 : 62)) % W);
      const y = ((i * 165.68 + (W - x) * .344) % H);
      const a = Math.min(1, x / 80, (W - x) / 100) * (.26 + .7 * surge(i + t * z * 3));
      const size = near ? 1.8 : 1;
      g.fillStyle = 'rgba(213,230,255,' + a * z + ')';
      g.beginPath();
      g.ellipse(x, y, (near ? 13 : 2) * z, size * z * .65, -.332, 0, tau);
      g.fill();
      if (i % 7 === 0 && !near) {
        halo(g, x, y, 9, 8, '137,188,255', a);
        halo(g, x, y, 14, 1.5, '255,253,231', a);
        halo(g, x, y, 1.4, 12, '255,253,231', a);
      }
    }
    g.restore();
  }
}

/** Lights above the Rim. Keep the brushwork of Maro's portrait untouched.
 * Coordinates are in the same native 1672 × 941 frame as the fleet. */
export class LastStar {
  readonly canvas = el('canvas', 'key-art title-rim');
  private last = -Infinity;

  constructor() {
    this.canvas.width = W;
    this.canvas.height = H;
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  frame(now: number): void {
    if (now - this.last < 1000 / 36) return;
    if (calm && this.last === -Infinity) return;
    const g = this.canvas.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, W, H);
    if (calm) {
      this.last = -Infinity;
      return;
    }
    this.last = now;
    const t = now * .001;
    const light = .55 + .23 * Math.sin(t * 1.07) + .12 * Math.cos(t * 1.7);
    g.save();
    g.translate(697, 748);
    g.rotate(-.27);
    halo(g, 0, 0, 123, 54, '74,163,252', light * .58);
    halo(g, 0, 0, 154, 2.2, '126,226,255', light);
    halo(g, 0, 0, 1.8, 36, '218,248,255', light);
    g.restore();
    const pulse = surge(t * 2.13);
    halo(g, 1333, 555, 12, 12, '255,56,36', pulse);
    halo(g, 1333, 555, 3, 3, '255,234,157', pulse);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, scale] of [[1514, 807, 1], [1045, 798, .12], [995, 841, .1]] as const) {
      g.save();
      g.translate(x, y);
      g.rotate(.263);
      g.scale(scale, scale);
      const power = .8 + .08 * wave(t * 3.5 + x);
      halo(g, 49, 0, 173 * power, 52, '40,138,251', power * .56);
      for (let i = -1; i <= 1; i++) {
        const stretch = 140 + 21 * wave(t * 4 + i * 3);
        halo(g, 88, i * 17, stretch, 7.5, '75,181,253', power * .58);
      }
      g.restore();
    }
    // Fine ice particles pick up the last sunlight as the escorts fly past.
    for (let i = 0; i < 72; i++) {
      const z = .25 + (i * .618) % .73;
      const x = (i * 353.34 + t * z * 91) % W;
      const y = 442 + (i * 163.71 % 511) + x * .264;
      const f = Math.min(1, (W - x) / 120, x / 140, (y - 530) / 160);
      if (f <= 0 || y > H) continue;
      g.fillStyle = `rgba(157,218,255,${z * f * (.32 + .56 * surge(i + t * z * 2))})`;
      g.beginPath();
      g.ellipse(x, y, z * 3.5, z * .86, .258, 0, tau);
      g.fill();
    }
    g.restore();
  }
}
