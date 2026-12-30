import * as THREE from 'three';
import { siblingFace, ties } from './kinInk.ts';
import { vaneFace, vaneLips } from './vaneInk.ts';
import { lips } from './lips.ts';
import type { Mouth } from '../visemes.ts';
import { FACE_ROWS } from './illustration.ts';
import { regencyKit, type Crown } from './guard.ts';
import { goggles } from './optics.ts';
import { chassis } from './pip.ts';
import { diadem, hairTrain } from './weaver.ts';
import { coils, lock, plaits } from './hair.ts';
import type { Look } from '../../story/cast.ts';
import { HAIR, Kit, dice, shade, tinge, warm, type V3 } from './toon.ts';

const { PI, sin, cos, abs, max, min } = Math;
const RAD = PI / 180;

/** What a head is drawn from. Heads face +x, eyes at y = 0, chin near -17, crown near 17. */
export type HeadLook = Pick<Look, 'skin' | 'hair' | 'style' | 'coat' | 'trim' | 'extra' | 'eyes' | 'face' | 'gear' | 'sculpt'> & { age?: number };
type Act = 'open' | 'shut' | 'talk' | 'oh';
/** What a face is feeling. It sets the brows, the lids and the mouth, whatever the lips are doing. */
export type Feel = 'calm' | 'stern' | 'shout' | 'sad' | 'shock' | 'warm';
export type Mood = Act | 'angry' | `${Feel}:${Act}`;
/** Brow height at the nose and at the temple, how far the lids open, size of the iris, curl of the closed mouth, size of the open one. */
const FEEL: Record<Feel, readonly [number, number, number, number, number, number]> = {
  calm: [-3.05, -3.6, 1, 1, 0.08, 1],
  stern: [-2.15, -3.75, 0.76, 1, -0.3, 0.95],
  shout: [-1.8, -4.3, 1.02, 0.86, -0.5, 1.5],
  sad: [-4.05, -2.95, 0.84, 1.04, -0.42, 0.9],
  shock: [-4.3, -4.5, 1.3, 0.7, -0.16, 1.15],
  warm: [-3.45, -3.6, 0.9, 1.04, 0.42, 1],
};

// ---------------------------------------------------------------- the skull

/** [height, front, half-width, back]: the outline from the side and from the front, crown to throat. */
type Row = readonly [number, number, number, number];
const FIRM: Row[] = [
  [17.2, -2, 0.1, -3], [16.3, 4.4, 6.4, -9.4], [14.2, 9.6, 9.8, -13.6], [11, 12.7, 11.7, -16.4], [7, 14, 12.5, -17.4], [3, 14.2, 12.4, -17], [0, 13.5, 12.1, -15.8],
  [-3, 13.5, 11.9, -13.4], [-6, 13.44, 11.46, -9.6], [-9, 13.3, 10.73, -5.6], [-11.6, 13.21, 9.36, -2.66], [-12.54, 13.17, 8.48, -1.04], [-14, 13.18, 6.48, 3.46], [-16, 13.07, 2.98, 9.04], [-16.76, 12.22, 0.1, 11.32],
];
const SOFT: Row[] = [
  [17.2, -2, 0.1, -3], [16.3, 4.4, 6.4, -9.4], [14.2, 9.8, 9.7, -13.6], [11, 12.9, 11.5, -16.2], [7, 14.1, 12.2, -17], [3, 14, 12.1, -16.6], [0, 13.2, 11.8, -15.4],
  [-3, 13.3, 11.5, -13], [-6, 13.1, 10.62, -9.2], [-9, 12.94, 9.36, -5], [-11.6, 12.62, 7.61, -0.8], [-14, 12.53, 4.49, 4.17], [-15.7, 12.31, 2.39, 8.09], [-16.6, 11.53, 0.1, 10.64],
];
const smooth = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hill = (x: number, s: number) => Math.exp(-(x * x) / (2 * s * s));

/** Catmull-Rom through the rows, so the outline has no corners it was not given. */
function rowAt(rows: Row[], y: number): [number, number, number] {
  let i = 0;
  while (i < rows.length - 2 && y < rows[i + 1]![0]) i++;
  const [a, b] = [rows[i]!, rows[i + 1]!];
  const [p, q] = [rows[max(0, i - 1)]!, rows[min(rows.length - 1, i + 2)]!];
  const t = min(1, max(0, (y - a[0]) / (b[0] - a[0])));
  const at = (k: 1 | 2 | 3) => {
    const h = b[0] - a[0];
    const m0 = (((b[k] - p[k]) / (b[0] - p[0] || 1)) * h) || 0;
    const m1 = (((q[k] - a[k]) / (q[0] - a[0] || 1)) * h) || 0;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * m1;
  };
  return [at(1), max(0.05, at(2)), at(3)];
}
/** A point on the bare skull. `a` runs round from the face (0) to the nape (PI). */
function skullAt(soft: boolean, a: number, y: number, jaw = 0.5): THREE.Vector3 {
  const [front, wide, back] = rowAt(soft ? SOFT : FIRM, y);
  const [c, s] = [cos(a), sin(a)];
  // The widest point sits by the ears; ahead of it the plan is squarer, so the face has a front.
  const mid = min(front - 0.2, max(back + .25, -.6 + smooth(-6, -18.5, y) * 11.74));
  const e = c > 0 ? 0.72 : 1;
  let x = mid + (c > 0 ? front - mid : mid - back) * Math.sign(c) * abs(c) ** e;
  const chin = smooth(-3, -14, y);
  const z = (wide + (jaw - 0.5) * min(3.9, .86 * wide) * chin) * Math.sign(s) * abs(s) ** (c > 0 ? 0.92 : 1);
  if (c > 0) {
    const bridge = max(0, min(1, (2.35 - y) / 7.5)) * smooth(-7.15, -5.38, y);
    x += (soft ? 2.72 : 3.37) * bridge * hill(z, .92 + smooth(-1, -5, y) * .4);
    x += .48 * smooth(-7, -6.2, y) * smooth(-4.8, -5.9, y) * hill(abs(z) - 1.5, 0.65);
    x -= (soft ? .55 : .76) * hill(y - 0.2, 1.9) * hill(abs(z) - 5.4, 2.7);
    x += (soft ? 0.25 : 0.55) * hill(y - 3.7, 1.1) * hill(abs(z) - 4.6, 3.4);
    x += (soft ? .56 : .32) * hill(y + 9.1, .75) * hill(z, 2.2) + (soft ? .52 : .31) * hill(y + 10.5, .77) * hill(z, 1.8);
    x -= .33 * hill(y + 12, .85) * hill(z, 2.4);
    x += 0.45 * hill(y + 4.6, 2) * hill(abs(z) - 7.6, 2);
  }
  return new THREE.Vector3(x, y, z);
}
/**
 * The skull, or a patch of it. `keep` picks triangles by direction and height; `puff` lifts it off the bone,
 * which is how caps of hair, beards and the drawing on the face are all made from the one shape.
 */
function skull(soft: boolean, o: { jaw?: number; keep?: (a: number, y: number) => boolean; puff?: (a: number, y: number) => number } = {}): THREE.BufferGeometry {
  const [rows, cols] = [60, 72];
  const [top, low] = [17.2, (soft ? SOFT : FIRM).at(-1)![0]];
  // Neighbouring normals reuse the same samples. Evaluate each point on
  // the face once, including the eye sockets and the tiny lip ridges.
  const axes = Array.from({length:cols+1}, (_,j) => {
    const w=j/cols*2-1;
    return PI*(.39*w+.61*w**3);
  });
  const levels = Array.from({length:rows+1}, (_,i) => {
    const u = i / rows;
    return top + (low - top) * (0.5 - 0.5 * cos(u * PI) * 0.35 - 0.5 * (1 - 2 * u) * 0.65);
  });
  const base = levels.flatMap(y => axes.map(a => skullAt(soft,a,y,o.jaw)));
  const at = (i:number,j:number) => base[i*(cols+1)+j]!;
  const u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3(), plain = new THREE.Vector3();
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    p.copy(at(i,j));
    const a = axes[j]!, y = levels[i]!;
    u.subVectors(at(max(0, i-1), j), at(min(rows, i+1), j));
    v.subVectors(at(i,min(cols,j+1)),at(i,max(0,j-1)));
    const n = u.cross(v).normalize();
    if (n.lengthSq() < 0.5 || y > 16.9 || y < low+.17) n.set(0, Math.sign(y), 0);
    // An animator shades a face as one simple form: keep the nose, lose the lumps.
    plain.set((p.x + 1) / 210, (p.y + 1) / 330, p.z / 158).normalize();
    const nose = hill(p.z, 2) * smooth(3, 0, y) * smooth(-8, -6, y) * (cos(a) > 0 ? 1 : 0);
    const underside = smooth(-9.15,-14.81,y) * smooth(13.6,9.73,p.x);
    n.lerp(plain, 0.79 - nose * 0.19 - underside * .45).normalize();
    p.addScaledVector(n, o.puff?.(a, y) ?? 0);
    pos.push(p.x, p.y, p.z);
    nor.push(n.x, n.y, n.z);

    if (i < rows && j < cols) {
      const q = i * (cols + 1) + j;
      if (!o.keep || o.keep((a+axes[j+1]!)/2,(y+levels[i+1]!)/2)) idx.push(q, q + 1, q + cols + 1, q + 1, q + cols + 2, q + cols + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- the face, drawn flat and laid over the skull

/** Units of head covered by the drawing, and where the eyes come in it. */
const SPAN = 28;
const EYES = 0.4;
const masks = new Map<string, THREE.BufferGeometry>();
export function faceMask(soft: boolean, jaw = 0.5): THREE.BufferGeometry {
  const key = `${soft}/${jaw}`;
  let g = masks.get(key);
  if (!g) {
    g = skull(soft, { jaw, keep: (a, y) => abs(a) < 1.5 && y < 10.5 && y > -15.5, puff: () => 0.07 });
    const p = g.getAttribute('position');
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) uv.set([0.5 - p.getZ(i) / SPAN, 1 - EYES + p.getY(i) / SPAN], i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    masks.set(key, g);
  }
  return g;
}

const faces = new Map<string, THREE.Texture>();
// Each officer has a different line of sight and resting expression in
// the illustration. Only the portrait camera uses the sideways glance.
const expressions = {
  sash:    { glance:  .615, brow: 1.33, smile: -.148, raise: .97  },
  tools:   { glance: -.838, brow:  .96, smile:  .327, raise: .67  },
  harness: { glance:  .843, brow:  .63, smile:  .206, raise: .49  },
  maro:    { glance:  .337, brow:  .36, smile:  .091, raise: .46 },
  ilma:    { glance: -.31, brow:  .49, smile: -.064, raise: .37 },
  adeyemi: { glance:  .28, brow:  .97, smile: -.21, raise: .51 },
  elias:   { glance:  .33, brow:  .61, smile: -.09, raise: .35 },
  vael:    { glance: -.49, brow: 1.32, smile: -.06, raise: .58 },
  corvane: { glance: -.46, brow: 1.13, smile: -.3,  raise: .58 },
  sister:  { glance: -.17, brow: -.21, smile: .13, raise: .12 },
  brother: { glance:  .23, brow:  .16, smile: .28, raise: .25 },
  tessaly: { glance: -.325, brow:  1.18, smile: -.304, raise: .44 },
  satchel: { glance:  .941, brow: 1.43, smile:  .04, raise: .931 },
};

const partsOf = (how: Mood) => (how === 'angry' ? ['stern', 'open'] : how.includes(':') ? how.split(':') : ['calm', how]) as [Feel, Act];

/** Paint a full, square native UV mask for Blender and for secondary crowd figures. */
export function facePainting(l: HeadLook, soft: boolean, how: Mood, portrait = false): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  c.scale(1024 / SPAN, 1024 / SPAN);
  c.translate(SPAN / 2, SPAN * EYES);
  const [feel, mood] = partsOf(how);
  paintFace(c,l,soft,feel,mood,portrait);
  speech(c,l,soft,feel,mood==='talk'?2:mood==='oh'?3:0);
  return canvas;
}

function speech(c:CanvasRenderingContext2D,l:HeadLook,soft:boolean,feel:Feel,shape:Mouth) {
  if(l.sculpt==='tessaly')return vaneLips(c,feel,shape);
  if(l.sculpt==='sister'||l.sculpt==='brother'){
    c.save();
    if(l.sculpt==='sister'){c.translate(0,.85);c.scale(.68,.824);}
    else{c.translate(0,1.02);c.scale(.765,.89);}
    lips(c,l,false,feel,shape,FEEL[feel][4],FEEL[feel][5]);
    c.restore();
    return;
  }
  const sculpt=l.gear ?? l.sculpt;
  const lift=sculpt ? expressions[sculpt].smile : soft?.36:-.19;
  lips(c,l,soft,feel,shape,lift+FEEL[feel][4],FEEL[feel][5]);
}

/** The mouth drawings have transparent margins. Keep every cheek, scar
 * and nose on the continuous face beneath them, including on a blink. */
function expressionSheet(l: HeadLook, soft: boolean, feel: Feel, portrait: boolean): HTMLCanvasElement {
  const unit = portrait ? 34 : matchMedia('(pointer: coarse)').matches ? 20 : 28;
  const canvas = document.createElement('canvas');
  canvas.width = unit*28;
  canvas.height = unit*FACE_ROWS;
  const c = canvas.getContext('2d')!;
  // One cutout per visible eye, plus the unoccluded iris and catchlights.
  // Keep both on the expression sheet to share one sampler across the cast.
  const strip = document.createElement('canvas');
  strip.width = canvas.width;
  strip.height = 12*unit;
  const eyes = { ctx:strip.getContext('2d')!, unit };
  c.scale(unit,unit);
  const tile = (mood:Act, x:number, y:number, width:number, height:number, zero:number) => {
    c.save();
    c.beginPath();
    c.rect(x,y,width,height);
    c.clip();
    c.translate(x+width/2,zero);
    paintFace(c,l,soft,feel,mood,portrait,mood === 'open' ? eyes : undefined);
    c.restore();
  };
  tile('open', 0,0,28,28,11.2);
  tile('shut', 0,28,28,10,34);
  const w=28/3;
  for(let i=0;i<6;i++) {
    const x=(i%3)*w,y=38+8*Math.floor(i/3);
    c.save();
    c.beginPath();
    c.rect(x,y,w,8);
    c.clip();
    c.translate(x+w*.5,y-7.5);
    speech(c,l,soft,feel,i as Mouth);
    c.restore();
  }
  c.setTransform(1,0,0,1,0,0);
  c.drawImage(strip,0,54*unit);
  return canvas;
}

export function faceTexture(l: HeadLook, soft: boolean, how: Mood, portrait = false): THREE.Texture {
  const [feel, mood] = partsOf(how);
  const sculpt = l.gear ?? l.sculpt;
  const key = [l.skin,l.eyes,l.hair,l.extra,l.style,sculpt,soft,feel,sculpt ? '' : mood,l.age,l.face?.eyes,l.face?.tilt,portrait].join('/');
  const had = faces.get(key);
  if (had) return had;
  if(typeof document==='undefined')return new THREE.Texture();
  const t = new THREE.CanvasTexture(sculpt ? expressionSheet(l,soft,feel,portrait) : facePainting(l,soft,how,portrait));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  faces.set(key,t);
  return t;
}

function paintFace(c: CanvasRenderingContext2D, l: HeadLook, soft: boolean, feel: Feel, mood: Act, portrait: boolean, eyes?: {ctx:CanvasRenderingContext2D;unit:number}): void {
  if(l.sculpt==='sister'||l.sculpt==='brother')return siblingFace(c,feel,mood==='shut',l.sculpt==='sister',eyes);
  if(l.sculpt==='tessaly')return vaneFace(c,feel,mood==='shut',portrait?expressions.tessaly.glance:0,eyes);
  const [browIn, browOut, lids, iris] = FEEL[feel];
  const age = l.age ?? .2;
  const sculpt = l.gear ?? l.sculpt;
  const expression = sculpt && expressions[sculpt];
  const glance = portrait && expression ? expression.glance : 0;
  c.lineCap = c.lineJoin = 'round';
  const dark = tinge(l.skin, -.374);
  const line = tinge(l.skin, -.316);
  const tone = warm(l.skin);
  const lash = '#140b14';
  const stroke = (color: string, w: number, d: () => void) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); d(); c.stroke(); };
  const fill = (color: string | CanvasGradient, d: () => void) => { c.fillStyle = color; c.beginPath(); d(); c.fill(); };
  const alpha = (k: number, d: () => void) => { c.globalAlpha = k; d(); c.globalAlpha = 1; };
  const shape = l.face?.eyes ?? 0.5;
  const captain = l.style === 'bun';
  const pilot = l.gear === 'harness';
  const cadet = l.gear === 'sash';
  const engineer = l.gear === 'tools';
  const doctor = l.gear === 'satchel';
  const open = (soft ? .94 : .86) * (0.83 + shape * 0.27);

  // The shadow the fringe throws on the forehead, cut in points like the hair that throws it
  const fringe = l.sculpt!=='vael' && (l.style === 'swept' || l.style === 'braid' || l.style === 'long' || (l.style === 'crop' && soft));
  if (l.style !== 'bald') alpha(fringe ? .63 : .44, () => fill(tone, () => {
    c.moveTo(-14, -14);
    c.lineTo(-14, 5);
    c.lineTo(-11.2, -1.5);
    const d = dice(l.hair.charCodeAt(3) + l.style.length);
    if (!fringe) {
      c.bezierCurveTo(-9, -6.1, -5.1, -9.7, -1.2, -9.05);
      c.bezierCurveTo(3.25, -9.46, 8.25, -8.4, 11.2, -1.5);
    }
    else if (cadet || l.style === 'braid') {
      c.bezierCurveTo(-10,-3.4,-7,-6.3,-7.9,-4.2);
      c.quadraticCurveTo(-5,-6.5,-3,-7.17);
      c.quadraticCurveTo(-4,-5.2,-4.2,-3.55);
      c.lineTo(-.82,-6.92);
      c.quadraticCurveTo(-.77,-4.46,1.8,-2.87);
      c.quadraticCurveTo(.83,-4.5,1.25,-6.2);
      c.quadraticCurveTo(2.67,-3.91,4.61,-3.66);
      c.quadraticCurveTo(3.11,-6.26,4.35,-7.86);
      c.quadraticCurveTo(8.74,-6.75,10.6,-1.47);
    } else for (let i = 0; i <= 9; i++) {
      const x = -10.4 + i * 2.3;
      const base = -5.2 - abs(x) * 0.03;
      c.lineTo(x, base - 1.5 - d() * 1.1);
      c.lineTo(x + 1.3, base + d() * 1.5);
    }
    c.lineTo(11.2, -1.5);
    c.lineTo(14, 5);
    c.lineTo(14, -14);
  }));

  for (const s of [-1, 1]) {
    c.save();
    if (l.extra === 'patch' && s === 1) { c.restore(); continue; }
    c.translate(s * (soft ? 5.43 : 5.22), .23 - (expression?.raise ?? 0));
    const eyeWidth = sculpt ? (soft ? 1.215 : cadet ? 1.247 : 1.225) : (soft ? 1.17 : 1.19);
    c.scale(s * eyeWidth, (pilot ? .90 : engineer ? 1 : soft ? 1.08 : .93) * (age > .6 ? .87 : 1) * (.95 + shape * .1));
    c.rotate(-(l.face?.tilt ?? 0) * .38);
    // Shade in the hollow between brow and bridge
    alpha(0.5, () => fill(tone, () => { c.moveTo(-3.5, -2.7); c.quadraticCurveTo(-1.6, -2.9, 1.4, -2.1); c.quadraticCurveTo(-1.6, -1.9, -3, 0.2); c.closePath(); }));
    const lid = glance ? lids * (pilot ? .857 : engineer ? .799 : soft ? .88 : cadet ? .848 : doctor ? .796 : .914) : lids;
    const h = open * lid;
    const upper = () => { c.moveTo(-2.94, .86); c.bezierCurveTo(-1.94, -1.03 * h, .54, -1.75 * h, 3.13, -.43 * h); };
    if (mood === 'shut' && feel === 'warm' && sculpt) {
      // Cheeks lifted towards the eyes while laughing.
      fill(lash,()=>{
        c.moveTo(-2.77,.61);
        c.bezierCurveTo(-1.79,-.94,1.37,-1.35,3.78,.49);
        c.quadraticCurveTo(2.86,.41,2.14,.56);
        c.quadraticCurveTo(-.02,-.44,-2.77,.61);
      });
      if (soft) for(let j=0;j<3;j++) stroke(lash,.14-.017*j,()=>{
        c.moveTo(1.54+.56*j,-.24+.22*j);
        c.quadraticCurveTo(2.11+.58*j,-.35+.22*j,2.21+j*.67,-.85+.34*j);
      });
      stroke(line,.116,()=>{c.moveTo(-2.31,-.62);c.quadraticCurveTo(.21,-1.77,2.58,-.67);});
      stroke(shade(l.skin,-.29),.1,()=>{c.moveTo(-.24,.89);c.quadraticCurveTo(.71,1.18,1.86,1.02);});
    } else if (mood === 'shut') {
      fill(lash, () => { c.moveTo(-2.7, 0.55); c.quadraticCurveTo(0.2, 1.75, 3.3, 0.2); c.quadraticCurveTo(0.4, 1.3, -2.7, 0.55); });
      if (soft && sculpt) {
        stroke(lash,.16,()=> {c.moveTo(-2.44,.64); c.quadraticCurveTo(.32,1.65,3.28,.26);});
        for (let i = 0; i < 3; i++) fill(lash, () => {
          c.moveTo(1.48+i*.48, .94-.23*i);
          c.quadraticCurveTo(2.14+i*.48,.73-i*.18,2.49+i*.81,.94-i*.09);
          c.quadraticCurveTo(1.95+i*.64,1.03-i*.24,1.48+i*.48,1.13-i*.22);
        });
      }
      stroke(line, 0.12, () => { c.moveTo(-1.8, -0.7); c.quadraticCurveTo(0.6, -1.3, 2.7, -0.5); });
    } else {
      const low = (soft ? 1.27 : 1.14) * (.58 + lid * .42) - (expression ? .127 : 0);
      const eye = () => {
        c.beginPath(); upper();
        c.quadraticCurveTo(2.12, low + .14, .34, low);
        c.quadraticCurveTo(-1.29, low - .26, -2.94, .86);
      };
      const paper = c;
      eye();
      const white = expression ? '#f0dfd3' : '#fff8f2';
      c.save();
      c.fillStyle = white;
      if (eyes) c.globalCompositeOperation = 'destination-out';
      c.fill();
      c.restore();
      c.save();
      c.clip();
      if (eyes) {
        // The original transform includes each eye's tilt, width and mirror.
        // Draw the opening in the upper strip and the whole iris below it.
        const m = c.getTransform();
        c = eyes.ctx;
        c.save();
        c.setTransform(m.a,m.b,m.c,m.d,m.e,m.f-8*eyes.unit);
        eye();
        c.fill();
        c.resetTransform();
        c.beginPath();
        c.rect(0,6*eyes.unit,eyes.ctx.canvas.width,6*eyes.unit);
        c.clip();
        c.setTransform(m.a,m.b,m.c,m.d,m.e,m.f-2*eyes.unit);
        c.fillStyle = white;
        c.fillRect(-3.98,-2.6,7.96,5);
      }
      const ix = (engineer && glance ? -.094 : -.23) + s * glance;
      const iy = pilot && glance ? -.113 : engineer && glance ? -.022 : expression ? -.084 : -.04;
      const rx = (engineer ? 1.251 : pilot ? 1.219 : soft ? 1.292 : doctor ? 1.171 : 1.137) * iris * (glance ? .958 : 1) * (.94 + shape * .08);
      const ry = (engineer ? 1.34 : soft ? 1.51 : doctor ? 1.335 : 1.27) * iris * (glance ? 1.04 : 1);
      const g = c.createLinearGradient(0, iy - ry, 0, iy + ry);
      g.addColorStop(0, shade(l.eyes, -0.72));
      g.addColorStop(.47, tinge(l.eyes, -.15));
      g.addColorStop(.71, tinge(l.eyes, .31));
      g.addColorStop(.85, pilot ? '#e19a57' : cadet ? '#ffc360' : l.extra === 'goggles' ? '#b4ef7b' : tinge(l.eyes,1.89));
      g.addColorStop(1, tinge(l.eyes,1.34));
      fill(g, () => c.ellipse(ix, iy, rx, ry, 0, 0, PI * 2));
      stroke(shade(l.eyes, -0.82), 0.2, () => c.ellipse(ix, iy, rx, ry, 0, 0, PI * 2));
      for (let j = 1; j < 11; j++) {
        const a = PI * j / 11;
        alpha(.29, () => stroke(j % 2 ? '#ffe5a0' : lash, .059, () => {
          c.moveTo(ix + cos(a) * rx * .62, iy + sin(a) * ry * .61);
          c.lineTo(ix + cos(a) * rx * .86, iy + sin(a) * ry * .89);
        }));
      }
      fill('#130c19', () => c.ellipse(ix, iy + .01, rx * (l.extra === 'collar' ? .21 : .48), ry * .57, 0, 0, PI * 2));
      // The iris may move under the lashes. The lid shadow stays put.
      const irisLayer = c;
      c = paper;
      alpha(.525, () => fill('#2b141d', () => { c.moveTo(-3, .86); c.bezierCurveTo(-1.8, -.29 * h, .7, -.82 * h, 3.2, .41); c.lineTo(3.2, -4); c.lineTo(-3, -4); }));
      c = irisLayer;
      fill('#ffffff', () => c.ellipse(ix - .518 * s, iy - .12, soft ? .235 : .177, soft ? .242 : .194, -.22 * s, 0, PI * 2));
      alpha(.78, () => fill('#fff0cc', () => c.ellipse(ix + .63 * s, iy + .23, .115, .12, 0, 0, PI * 2)));
      alpha(.44, () => stroke('#ffebc6', .13, () => c.ellipse(ix, iy, rx * .79, ry * .81, 0, PI * .32, PI * .63)));
      alpha(0.5, () => fill('#ffffff', () => c.ellipse(ix + 0.5 * s, iy + 0.8, 0.2, 0.2, 0, 0, PI * 2)));
      if (eyes) { c.restore(); c = paper; }
      // Water standing on the lower lid
      if (feel === 'sad') alpha(0.75, () => fill('#eaf4ff', () => { c.moveTo(-2.6, 0.7); c.quadraticCurveTo(0, 1.55, 2.6, 0.6); c.quadraticCurveTo(0.2, 1.05, -2.6, 0.7); }));
      c.restore();
      // Upper lid: hair-thin at the nose, heavy at the outer corner, one flick past it
      fill(lash, () => {
        c.moveTo(-3.05, 1.05);
        c.bezierCurveTo(-1.95, -1.22 * h - .21, .6, -1.8 * h - (soft ? 1.19 : .83), 3.05, -.44 * h - .53);
        c.quadraticCurveTo(3.61, -.67, soft ? 4.29 : 3.61, soft ? -1.04 : -.23);
        c.lineTo(2.67, .21);
        c.lineTo(2.88, -.3 * h);
        c.bezierCurveTo(.54, -1.63 * h, -1.94, -.98 * h, -3.05, 1.05);
      });
      if (soft && !captain) for (let j = 0; j < 4; j++) {
        const x = .78 + j * .65, y = -.98 * h - .34 + .065 * j * j;
        fill(lash, () => {
          c.moveTo(x-.28, y+.05);
          if (sculpt) {
            c.quadraticCurveTo(x+.23, y-.11, x+.39 + .39*j, y - (pilot ? 1.39 : 1.23) + j*.104);
            c.quadraticCurveTo(x+.49+.14*j, y+.03, x+.29, y+.37);
          } else {
            c.quadraticCurveTo(x+.17, y, x+.48 + .21*j, y - .87 + j*.043);
            c.quadraticCurveTo(x+.32, y, x+.21, y+.23);
          }
        });
        stroke(dark, .072, () => { c.moveTo(x, low - .1 * j*j); c.lineTo(x+.26, low - .1 * j*j + .24); });
      }
      if (sculpt) {
        // A weighted lower lid draws the outer corner back into the lashes.
        // Break the line for a sliver of light where it meets the iris.
        fill(tinge(l.skin,-.389),()=>{
          c.moveTo(3.06,-.24*h);
          c.quadraticCurveTo(2.37,low+.26,.26,low+.051);
          c.quadraticCurveTo(2.03,low-.089,2.86,-.18*h);
        });
        stroke(dark,.086,()=>{c.moveTo(-2.68,.85); c.quadraticCurveTo(-1.28,low-.179,-.59,low-.095);});
        alpha(.76,()=>stroke(line,.093,()=>{
          c.moveTo(1.62,low+.34);
          c.quadraticCurveTo(2.46,low+.12,2.99,.58);
        }));
        fill(lash, () => {
          c.moveTo(-2.85,.79);
          c.bezierCurveTo(-1.79,-1.16*h,.81,-2.54*h,2.95,-.51*h);
          c.bezierCurveTo(.74,-2.13*h,-1.86,-.95*h,-2.85,.79);
        });
        alpha(.76,()=>stroke(tinge(l.skin,-.368),.127,()=>{
          c.moveTo(-2.27,-.66*h);
          c.bezierCurveTo(-1.26,-2.39*h-.56,1.19,-2.46*h-.68,3.51,-1.51*h);
        }));
      } else {
        stroke(dark, .11, () => { c.moveTo(2.87, .09); c.quadraticCurveTo(1.89, low+.16, .31, low); });
        stroke(dark, .113, () => { c.moveTo(-2.3, -.94*h); c.quadraticCurveTo(.43, -2.92*h - .65, 3.31, -1.48*h); });
      }
      if (soft) stroke(dark, .085, () => { c.moveTo(-1.39, -.98*h); c.quadraticCurveTo(.75, -2.23*h - .45, 3.3, -1.18*h); });
    }
    // Brow: one tapering stroke
    const lift = !sculpt && mood === 'oh' && feel === 'calm' ? 0.4 : 0;
    const inn = browIn - lift + (expression?.brow ?? .12) + (cadet ? .23 : 0);
    const out = browOut - lift - s * (l.gear === 'tools' ? .37 : .08) + (l.gear && !soft ? .57 : .02);
    // The knot between the brows
    if (feel === 'stern' || feel === 'shout' || feel === 'sad') stroke(line, 0.16, () => { c.moveTo(-4.2, -2.9); c.lineTo(-4.45, -1.4); });
    const thick = pilot ? .74 : soft ? .58 : cadet ? .94 : doctor ? .92 : .91;
    fill(captain?'#745361':l.sculpt==='vael'?'#705748':l.sculpt==='adeyemi'?'#65505c':tinge(l.hair, -.22), () => {
      if (pilot) {
        c.moveTo(-3.12, inn+.29);
        c.bezierCurveTo(-1.31, inn-.36, .43,out-1.35,1.86,out-.47);
        c.quadraticCurveTo(3.12,out+.1,3.78,out+.94);
        c.bezierCurveTo(2.61,out+.29,1.79,out-.59,.16,out+.19);
        c.quadraticCurveTo(-.52,out+.44,-2.97,inn+thick+.14);
        c.lineTo(-2.87,inn+thick*.68);
        return;
      }
      c.moveTo(-3, inn-.16);
      c.quadraticCurveTo(-.79, (inn+out)/2-.25, 1.26, out-.29);
      c.quadraticCurveTo(2.26, out-.36, 3.76, out+.86);
      c.quadraticCurveTo(2.12, out+.24, 1.14, out-.21+thick*.81);
      c.lineTo(-2.88, inn+thick);
      c.lineTo(-2.75, inn+thick*.57);
      c.lineTo(-3.22, inn+thick*.74);
      c.lineTo(-2.96, inn+thick*.34);
    });
    if (sculpt && !pilot) for (let i=0;i<3;i++) {
      stroke(tinge(l.hair,-.21), .066,()=>{
        c.moveTo(-3.28+i*.21,inn-.19+i*.09);
        c.lineTo(-2.78+i*.21,inn+.17+i*.08);
      });
    }
    if (l.gear === 'satchel') {
      if (s < 0) alpha(.71, () => stroke(line,.095,()=>{
        c.moveTo(.33,5.83);
        c.quadraticCurveTo(1.33,6.76,1.68,8.03);
      }));
      stroke(dark,.14,()=>{ c.moveTo(-3.41,-4.52); c.lineTo(-3.78,-2.29); });
    } else if (age > 0.35) alpha(min(0.8, age), () => {
      stroke(line, 0.13, () => { c.moveTo(-2, 2.7); c.quadraticCurveTo(-0.4, 3.35, 1.4, 2.9); });
      stroke(line, 0.15, () => { c.moveTo(-2.9, 5.6); c.quadraticCurveTo(-1.9, 7, -1.55, 8.9); });
      if (age > 0.6) {
        stroke(line, 0.12, () => { c.moveTo(3.5, 0.5); c.lineTo(4.7, 1.1); c.moveTo(3.6, -0.2); c.lineTo(4.8, -0.1); });
        stroke(line, .095, () => { c.moveTo(-2.4, -5.47); c.quadraticCurveTo(-2.7, -5, -2.68, -4.48); });
      }
    });
    if (age < .6) {
      const blush = c.createRadialGradient(1.1, 3.35, .25, 1.1, 3.35, 3.3);
      blush.addColorStop(0, soft ? 'rgba(227,74,71,.145)' : 'rgba(206,70,53,.083)');
      blush.addColorStop(1, 'rgba(227,74,71,0)');
      c.fillStyle = blush;
      c.fillRect(-3, .68, 7.6, 6.4);
    }
    if (l.extra === 'goggles') {
      const freckles = dice(67 + s);
      for (let i = 0; i < 26; i++) {
        const r = .048 + freckles() * .078;
        alpha(.33 + freckles() * .27, () => fill('#8d321f', () => c.ellipse(-4.2 + freckles() * 7.6, 2.04 + freckles() * 2.9, r, r*.9, 0, 0, PI * 2)));
      }
    }
    c.restore();
  }
  // A drawn plane bridges the inner eye to the lower cast shadow. Keep it
  // narrow enough to read as a line when the actor looks straight ahead.
  if (sculpt) {
    alpha(.96, () => stroke(tinge(l.skin,-.397),.174,()=>{
      c.moveTo(.69,-1.27);
      c.quadraticCurveTo(-.23,.15,.036,1.72);
      c.lineTo(.66,4.17);
    }));
    alpha(.88, () => fill(tinge(l.skin,-.246),()=>{
      c.moveTo(.036,1.72);
      c.lineTo(.83,4.31);
      c.lineTo(-.07, 5.57);
      c.lineTo(.51,4.3);
    }));
  }
  // A single angular shadow under the bridge. Its apex rides on the nose
  // mesh, so it foreshortens to a small wedge in profile.
  alpha(.98, () => fill(sculpt ? tinge(warm(l.skin,.63),-.319) : tinge(l.skin,-.29), () => {
    c.moveTo(.62, 2.85);
    c.lineTo(1.67, 5.19);
    c.quadraticCurveTo(1.54, 6.42, .14, 6.91);
    c.quadraticCurveTo(-.15, 6.39,-.91,6.26);
    c.lineTo(-1.61, 6.08);
    c.quadraticCurveTo(-1.09,5.28,-.19,5.19);
    c.lineTo(.85, 5.14);
  }));
  const ink = sculpt ? tinge(l.skin,-.39) : dark;
  fill(ink, () => { c.moveTo(-1.53, 6.05); c.quadraticCurveTo(-.53, 5.65, -.4, 6.27); });
  stroke(ink, .178, () => { c.moveTo(.63, 3.95); c.lineTo(1.63, 5.22); c.quadraticCurveTo(1.37, 6.24, .25, 6.74); });
  alpha(.47, () => fill('#ffeacb', () => { c.moveTo(-.21, 4.67); c.lineTo(.22, 5); c.lineTo(-.53, 5.16); }));
  if (l.extra === 'scar') {
    // The scar crosses the brow and breaks where the eye opens.
    const cut=()=>{
      c.moveTo(6.29,-7.44);
      c.quadraticCurveTo(6.79,-4.28,6.62,-1.87);
      c.moveTo(6.67,.64);
      c.lineTo(6.54,4.42);
      c.lineTo(6.07,7.16);
    };
    stroke('#8a3830',.31,cut);
    c.save();
    c.translate(.167,-.047);
    stroke('#ffccb0',.117,cut);
    c.restore();
    for(const s of [-1,1]){
      c.save();
      c.scale(s,1);
      alpha(.74,()=>fill('#87472f',()=>{
        c.moveTo(2.81,4.12); c.quadraticCurveTo(6.41,6.51,6.07,10.66);
        c.quadraticCurveTo(5.57,6.63,2.81,4.12);
      }));
      stroke('#80442f',.11,()=>{
        c.moveTo(3.71,1.45); c.quadraticCurveTo(6.73,2.83,9.31,.77);
        c.moveTo(8.94,.71); c.lineTo(10.64,1.24);
        c.moveTo(9.12,.18); c.lineTo(10.89,.21);
        c.moveTo(1.17,-2.6); c.lineTo(1.61,-4.11);
      });
      c.restore();
    }
  }
  if (l.extra === 'patch') {
    // The band meets the shield above the pupil. Its outer end curves back
    // towards the ear, following the temple on the face mask.
    const band = () => {
      c.moveTo(-14,-8.1);
      c.quadraticCurveTo(-6.6,-7.7,3.6,-1.4);
      c.quadraticCurveTo(7.2,.25,14,-1.45);
    };
    stroke('#1a1422',1.04,band);
    stroke('#554145',.16,band);
    c.save();
    c.translate(5.35,.15);
    c.rotate(-.095);
    const shield=()=>{
      c.moveTo(-3.72,-1.84);
      c.quadraticCurveTo(0,-2.93,3.87,-1.88);
      c.bezierCurveTo(4.34,1,2.85,3.02,.33,3.19);
      c.bezierCurveTo(-2.31,3.34,-3.95,1.32,-3.72,-1.84);
      c.closePath();
    };
    fill('#221c2d',shield);
    stroke('#100d1a',.41,shield);
    c.scale(.86,.83);
    stroke('#775348',.115,shield);
    stroke('#554452',.24,()=>{c.moveTo(-2.7,-1.36); c.quadraticCurveTo(-.36,-2.08,2.64,-1.41);});
    for(const x of [-3.15,3.2])fill('#cc9559',()=>c.arc(x,-1.16,.23,0,PI*2));
    c.restore();
  }
}

// ---------------------------------------------------------------- hair: flat pointed strands laid in layers

/** Somewhere on the scalp: degrees round from the face, degrees up from the brow, and how far it stands off. Below the brow the head is a column. */
type Lay = readonly [number, number, number?];
const scalp = ([a, b, lift = 0]: Lay): V3 => {
  const [c, s] = [cos(a * RAD), sin(a * RAD)];
  if (b < 0) { const k = 1 - (b / 90) ** 2 * 0.12; return [-1.6 + (15.4 * k + lift) * c, 2 + b * 0.2, (12.7 * k + lift) * s]; }
  const [u, v] = [cos(b * RAD), sin(b * RAD)];
  return [-1.6 + (15.4 + lift) * u * c, 2 + (15.8 + lift) * v, (12.7 + lift) * u * s];
};
type Point = Lay | { to: V3 };
interface Lock { path: Point[]; w: number; tint?: number; thick?: number }

function hairOf(k: Kit, color: string, locks: Lock[]): void {
  for (const [i, q] of locks.entries()) {
    const pts = q.path.map((p) => ('to' in p ? p.to : scalp(p)));
    lock(k, pts, q.w, q.thick ?? .38, tinge(color, q.tint ?? 0), i);
  }
}
/** Strands over the top of the head from a to b, as a comb would lay them. */
const over = (a: Lay, b: Lay, n: number, lift: (t: number) => number): Point[] => {
  const unit = (l: Lay) => new THREE.Vector3(cos(l[1] * RAD) * cos(l[0] * RAD), sin(l[1] * RAD), cos(l[1] * RAD) * sin(l[0] * RAD));
  const [u, v] = [unit(a), unit(b)];
  const ang = max(0.01, u.angleTo(v));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const p = u.clone().multiplyScalar(sin((1 - t) * ang) / sin(ang)).addScaledVector(v, sin(t * ang) / sin(ang));
    return [Math.atan2(p.z, p.x) / RAD, Math.asin(min(1, max(-1, p.y))) / RAD, lift(t)] as const;
  });
};

/** The cap the strands lie on. `line` is the height of the hairline at each angle, in head units. */
const cap = (k: Kit, color: string, soft: boolean, line: (deg: number) => number, puff = 1.1) =>
  k.add(skull(soft, { keep: (a, y) => y > line(abs(a) / RAD) - 3.5, puff: (a, y) => { const h = y - line(abs(a) / RAD); return h < 0 ? h * 0.5 : puff * smooth(0, 3, h) + min(0.25, h * 0.5); } }), color, { gloss: HAIR });
/** Off the forehead, down past the temple to a sideburn, round the ear to the nape. */
const HAIRLINE = (d: number) => (d < 74 ? 10 - smooth(12, 74, d) * 9 - smooth(66, 74, d) * 2.4 : d < 84 ? -1.4 : d < 104 ? 3 : -8.5);

function strands(k: Kit, l: HeadLook, soft: boolean): void {
  const r = dice(l.style.length * 7 + (soft ? 3 : 0) + l.hair.charCodeAt(2));
  const jig = (n: number) => (r() - 0.5) * 2 * n;
  const L: Lock[] = [];
  switch (l.style) {
    case 'swept': {
      // Parted off-centre and pushed about by hand: long over the brow, feathered behind.
      cap(k, tinge(l.hair, -.16), soft, (d) => HAIRLINE(d) - 2.15 * smooth(72, 3, d), 1.84);
      // Tips kick back away from the jaw. The two sides are cut at different lengths.
      for (let i = 0; i < 16; i++) {
        const a = 97 + i * 11.4;
        const s = Math.sign(180 - a);
        L.push({ path: [[a - s * 21, 61, 2.7], [a - s * 13, 28, 4.3], [a, -4, 2.7], [a + s * 13, -27, 2.8], [a + s * 22, -46 - r() * 24, 4.8 + r() * 2]], w: 3.5, tint: jig(.11) });
        if (i % 2) L.push({ path: [[a, 65, 3], [a, 29, 5.1], [a + s * 7, 12, 5.9], [a + s * 26, -3 - jig(11), 6.75]], w: 3.45, tint: .06 });
      }
      // A loose parting high over the right brow, with a few wisps crossing it.
      for (const [a, b, w] of [[-81, -27, 3.2], [-68, -32, 3.7], [-57, -12, 4], [-47, 2, 4], [-37, -4, 4], [-28, 13, 3.3], [-13, 7, 3.1], [3, -6, 1.86]] as const) {
        L.push({ path: [[32, 66, 2.2], [a * .54 + 26, 60, 4.7 + jig(.5)], [a * .76 + 10, 41, 6.1 + jig(.78)], [a + 1, 20, 5 + jig(.55)], [a + jig(6), b, 1.6 + r() * 1.7]], w, tint: jig(.114) });
      }
      for (const [a, b, w] of [[25, 5, 3.2], [39, -6, 3.6], [52, 7, 4], [60, -9, 3.8], [75, -21, 3.3]] as const) {
        L.push({ path: [[32, 69, 1.4], [a + 11, 51, 5.1], [a + 10, 29, 4.45], [a + jig(4), b, 2.36]], w, tint: jig(.1) });
      }
      for (const s of [-1, 1]) {
        L.push({ path: [[s * 64, 43, 3.6], [s * 74, 6, 3.4], [s * 68, -15, 2.85], [s * 69, -40, 1.8]], w: 2.3 });
        L.push({ path: [[s * 22, 62, 3.4], [s * 62, 58, 6.44], [s * 95, 27, 6.22], [s * 116, 22, 6.51]], w: 2.64 });
        L.push({ path: [[s * 62, 54, 4], [s * 69, 38, 7], [s * 82, 24, 7.8], [s * 106, 34, 7.5]], w: .61, tint: .21 });
      }
      break;
    }
    case 'crop':
      if (soft) {
        // A straight bob cut to the jaw, one side tucked behind the ear
        cap(k, tinge(l.hair, -0.14), soft, (d) => (d < 74 ? 9.8 - smooth(12, 74, d) * 9.8 : d < 100 ? 0 : -10));
        for (let i = 0; i < 17; i++) { const a = 72 + i * 13.5; L.push({ path: [[a, 72, 2.4], [a, 36, 3.6], [a, 0, 4.2], [a, -44, 4.2], [a - Math.sign(180 - a) * 3, -72 - r() * 6, 2.2]], w: 4.4, tint: i % 3 ? 0 : 0.06, thick: 0.28 }); }
        for (const [a, b] of [[-58, -58], [-46, -20], [-34, -4], [-21, 1], [-8, 5], [5, 8]] as const) L.push({ path: [[30, 70, 2.4], [lerp(30, a, 0.5), 50, 4.4], [lerp(30, a, 0.86), 24, 4.2], [a, b, b < -40 ? 3 : 2]], w: 3.6 });
        for (const [a, b] of [[46, 2], [60, -26], [70, -60]] as const) L.push({ path: [[34, 70, 2.4], [a - 6, 44, 3.8], [a, 14, 3.4], [a + 3, b, 2.6]], w: 3.6 });
        break;
      }
      cap(k, tinge(l.hair, -0.1), soft, HAIRLINE, 0.9);
      // Regulation length: combed across the top, close at the sides
      for (let i = 0; i < 11; i++) { const a = 92 + i * 17.6; L.push({ path: [[a, 62, 1.8], [a, 32, 2.2], [a, 0, 1.6], [a + jig(3), -30 - r() * 10, 0.9]], w: 4, tint: i % 2 ? 0 : -0.08 }); }
      for (let i = 0; i < 8; i++) { const a = 38 - i * 13.5; L.push({ path: over([48, 58], [a, 22 + (i % 2) * 5], 3, (t) => 1.9 + sin(t * PI) * 2.6), w: 3.5, tint: i % 3 ? 0 : 0.07 }); }
      for (let i = 0; i < 6; i++) L.push({ path: over([50, 60], [-86 - i * 17, 26], 3, (t) => 1.9 + sin(t * PI) * 1.9), w: 3.9, tint: i % 2 ? 0 : 0.05 });
      for (const s of [-1, 1]) L.push({ path: [[s * 62, 32, 1.5], [s * 72, 12, 1.4], [s * 76, -20, 0.7]], w: 2.6 }, { path: [[s * 84, 30, 1.6], [s * 90, 10, 1.6], [s * 94, -14, 1]], w: 3 });
      break;
    case 'bun':
      // Drawn straight back and pinned: the lines all run to the knot.
      cap(k, tinge(l.hair, -0.12), soft, HAIRLINE, 1);
      for (let i = 0; i < 15; i++) {
        const a = -98 + i * 14;
        const side = abs(a) > 60;
        L.push({ path: [...over([a, side ? 6 - (abs(a) - 60) * 0.5 : 31 - abs(a) * 0.32], [180, 26], 4, (t) => 0.7 + sin(t * PI) * 1.9)], w: 3.7, tint: i % 2 ? 0.04 : -0.05, thick: 0.3 });
      }
      for (const s of [-1, 1]) L.push({ path: [[s * 118, -28, 0.8], [s * 140, -4, 1.6], [180, 18, 2]], w: 3.6 }, { path: [[s * 150, -36, 0.6], [s * 164, -10, 1.6], [180, 14, 2]], w: 3.6 }, { path: [[s * 60, 16, 1], [s * 68, -2, 2], [s * 72, -30, 1.4]], w: 1.5 });
      for (const s of [-1, 1]) L.push({ path: [[s * 56, 28, 1.7], [s * 60, 12, 2.4], [s * 64, -18, 2.8], [s * 74, -36, 1.53]], w: 1.28, tint: .18 });
      L.push({ path: [[48, 38, 1.44], [10, 44, 3.62], [-40, 31, 4.1], [-67, 19, 3.14], [-96, 18, 3.08]], w: 3.1, tint: .07 });
      k.ball(7.4, 7.3, 7.6, l.hair, { at: [-20, 9.4, 0], gloss: 0.3 });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; k.blade([[-20 - 5.6, 9.4, 0], [-21 + cos(a) * 1, 9.4 + sin(a) * 6.9, cos(a) * 6.9], [-15, 9.4 + sin(a + 0.8) * 4, cos(a + 0.8) * 4]], 2.8, tinge(l.hair, i % 2 ? 0.06 : -0.06), { from: [-20, 9.4, 0], thick: 0.3 }); }
      k.limb([-23, 16.5, 5.6], [-18, 3, -6.4], 0.55, 0.4, '#d9b45a', { gloss: 1 });
      break;
    case 'braid':
      cap(k, tinge(l.hair,-.15),soft,HAIRLINE);
      return plaits(k,l.hair);
    case 'curls': {
      // One soft cloud, its edge made of coils: a shape first and a texture second.
      const g = new THREE.IcosahedronGeometry(1, 22);
      const p = g.getAttribute('position');
      const seeds = Array.from({ length: 74 }, (_, i) => { const y = 1 - (i / 73) * 1.72; const q = Math.sqrt(max(0, 1 - y * y)); return new THREE.Vector3(cos(i * 2.39996) * q, y, sin(i * 2.39996) * q); });
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).normalize();
        let near = 9;
        for (const s of seeds) near = min(near, v.distanceTo(s));
        const coil = 1 + 0.1 * Math.sqrt(max(0, 1 - (near / 0.21) ** 2));
        // Pulled in where the face is, so it frames rather than covers.
        const face = smooth(-.1, .56, v.x) * smooth(.58, .14, v.y);
        const low = smooth(-0.35, -0.8, v.y);
        const m = coil * (1 - face * .431) * (1 - low * .26);
        p.setXYZ(i, -6.85 + v.x * 22.16 * m, 4.61 + v.y * 18.81 * m, v.z * 22.49 * m);
      }
      g.computeVertexNormals();
      k.add(g, l.hair, { gloss: HAIR });
      cap(k,l.hair,soft,HAIRLINE,.66);
      coils(k,l.hair);
      break;
    }
    case 'long': {
      const back = !soft;
      cap(k, tinge(l.hair, -0.1), soft, (d) => (d < 74 ? 10 - smooth(12, 74, d) * 10 : d < 100 ? 0 : -14));
      // Falls in three layers, each shorter than the one below
      if (l.extra === 'circlet') hairTrain(k,l);
      else for (const [n, reach, lift, w] of [[13, -74, 2.6, 5.2], [11, -52, 4.2, 4.8], [9, -30, 5.4, 4.4]] as const) {
        for (let i = 0; i < n; i++) {
          const a = lerp(88, 272, i / (n - 1));
          const [c, s] = [cos(a * RAD), sin(a * RAD)];
          const end = reach + jig(6) + (back ? 0 : -8);
          L.push({ path: [[a, 72, lift * 0.7], [a, 34, lift], [a, -8, lift], { to: [-4 + c * (14.5 + lift), lerp(-10, end, 0.35), s * (14 + lift)] }, { to: [-6 + c * (13 + lift), lerp(-10, end, 0.72), s * (14 + lift) + jig(1)] }, { to: [-8 + c * 13, end, s * 12 + jig(2)] }], w, tint: i % 3 === 0 ? -0.08 : i % 3 === 1 ? 0.05 : 0, thick: 0.24 });
        }
      }
      if (back) for (let i = 0; i < 11; i++) { const a = -80 + i * 16; L.push({ path: over([a, 31 - abs(a) * 0.32], [180 + a * 0.4, 30], 4, (t) => 1.4 + sin(t * PI) * 3.6), w: 4.2, tint: i % 2 ? 0.05 : 0 }); }
      else for (const s of [-1, 1]) {
        for (const [a, b, w] of [[16, 8, 3], [31, -2, 3.6], [46, -14, 3.8]] as const) L.push({ path: [[s * 5, 68, 2.4], [s * a * 0.6, 46, 4.8], [s * a, 20, 4.8], [s * (a + 5), b, 2.6]], w });
        if (l.extra === 'circlet') L.push({ path: [[s*10,66,2.4],[s*48,42,5],[s*62,6,4],{to:[10,-18,s*14.6]},{to:[15,-37,s*14.2]},{to:[19,-55,s*14.7]},{to:[20,-78,s*18]}], w:3.12 });
        else L.push({ path: [[s * 10, 66, 2.4], [s * 48, 42, 5], [s * 64, 6, 4], { to: [6, -18, s * 14] }, { to: [6.5, -38, s * 12.6] }, { to: [5, -54, s * 11.5] }], w: 3.4 });
      }
      if (back) for (const s of [-1, 1]) L.push({ path: [[s * 64, 22, 1.8], [s * 74, -10, 2], { to: [2.4, -20, s * 13] }, { to: [2, -40, s * 13] }], w: 2.8 });
      break;
    }
    default: break;
  }
  hairOf(k, l.hair, L);
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function beard(k: Kit, l: HeadLook): void {
  // Full and trimmed: up the jaw to the sideburns, clear of the lips.
  const mouth = (a: number, y: number) => abs(a) < 0.3 && y > -12.1 && y < -8.4;
  k.add(skull(false, { keep: (a, y) => abs(a) < 1.75 && !mouth(a, y) && y < -5.6 - 2.2 * hill(a, 0.5) + smooth(0.8, 1.5, abs(a)) * 7, puff: (a, y) => 0.55 + smooth(-7, -14, y) * 1.5 * hill(a, 1) }), l.hair, { gloss: 0 });
  for (let i = 0; i < 11; i++) { const a = (i - 5) * 13; const s = skullAt(false, a * RAD, -12); k.blade([[s.x + 1, -11 + abs(i - 5) * 0.7, s.z * 1.02], [s.x + 1.5, -15.5 + abs(i - 5) * 0.5, s.z], [s.x - 0.6, -21 + abs(i - 5) * 1.1, s.z * 0.8]], 2.4, shade(l.hair, i % 2 ? 0.05 : -0.05), { from: [0, -8, 0], thick: 0.4 }); }
}

// ---------------------------------------------------------------- whole heads

function tube(k: Kit, path: V3[], radius: number, color: string, closed = false, gloss = .35) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), closed);
  k.add(new THREE.TubeGeometry(curve, path.length * 3, radius, 6, closed), color, { bare: true, gloss });
}

function ear(k: Kit, l: HeadLook, s: number) {
  // The helix joins the lobe at the jaw, in front of the hairline.
  const breadth = l.gear === 'sash' || l.gear === 'satchel' ? 1.21 : 1;
  const at = (x: number, y: number, d: number): V3 =>
    [-.44 + x * breadth, (l.gear ? -2.83 : -1.29) + y, s * (12.16 + d - x*.21)];
  k.ball(2.84*breadth, 4.04, 1.4, warm(l.skin, .22), { at: at(0, 0, 0), rot: [0, s*.24, -.29], n: 14 });
  k.ball(1.87*breadth, 2.96, .65, tinge(l.skin, -.32), { at: at(.05, .13, .95), rot: [0, s*.22, -.32], n: 12, bare: true });
  tube(k, [at(1.79, 1.35, 1.16), at(.36, 2.85, 1.08), at(-1.19, 2.72, 1.07), at(-2.26, 1.55, .98),
    at(-2.17, -.22, 1.12), at(-1.34, -1.97, 1.09), at(.19, -2.96, 1)], .49, l.skin, false, .01);
  tube(k, [at(-1.01, 1.75, 1.49), at(-.14, 1.22, 1.6), at(.57, 1.14, 1.61),
    at(-.37, .19, 1.62), at(-.62, -.77, 1.59), at(.33,-1.32,1.53)], .24, warm(l.skin, .43), false, .01);
  k.ball(.88, 1.03, .24, tinge(l.skin, -.37), { at: at(.78, -.49, 1.44), bare: true, n: 8 });
}

function spectacles(k: Kit) {
  const steel = '#c5bebb', shadow = '#69565e';
  for (const s of [-1, 1]) {
    const at = (z: number, y: number, lift = 0): V3 => [16.23 - .124*z - .009*z*z + lift, y-.052, z*s];
    const edge = [at(1.35, .94), at(1.67, 1.51), at(3.44, 1.72), at(8.74, 1.88), at(9.77, 1.65),
      at(9.83, .25), at(9.64, -1.61), at(9.18, -2), at(6.2, -2.11), at(2.18, -2.17), at(1.57, -1.74)];
    tube(k, edge, .152, shadow, true, .5);
    tube(k, edge.map(([x,y,z]) => [x+.092,y+.054,z]), .086, steel, true, .77);
    tube(k, [at(9.7,1.31), [13.54,1.24,s*10.22], [8.59,1.03,s*11.83], [1.75,.65,s*13.6], [-2,.15,s*13.97]], .166, steel);
    k.box(1.76,.61,.64, '#9f938f', { at: at(9.76,1.28,-.72), rot:[0,.47*s,0], r:.24, bare:true, gloss:.57 });
    k.ball(.28, .24, .27, '#f7e4c4', { at: at(9.7,1.32,.21), n:6, bare:true });
    k.ball(.59,.68,.16, '#ac8376', { at:[14.57,-1.58,1.33*s], rot:[s*.35,0,0], bare:true });
    tube(k, [at(1.43,-.69), [14.57,-1.58,s*1.4]], .115, steel);
  }
  // A brushed dark band beneath the bridge keeps the silver edge crisp.
  const bridge: V3[] = [[16.06,.31,-1.39],[16.12,.73,-.84],[16.19,.8,0],[16.12,.73,.84],[16.06,.31,1.39]];
  tube(k, bridge, .237, shadow);
  tube(k, bridge.map(([x,y,z])=>[x+.11,y+.076,z]), .149, steel);
}

/** The face port is a continuous cut through the helmet. Its inner lip and
 * the rubber seal follow the same edge on either side of the face. */
function helmet(k: Kit, l: HeadLook): void {
  const mouth = (h: number) => (58 + 6 * smooth(6,-3,h) - 17 * smooth(-8,-15,h)) * RAD * Math.sqrt(1-smooth(8.7,11.79,h));
  const surface = (h: number, a: number, extra = 0): V3 => {
    const v = Math.sqrt(max(.0002, 1 - (max(0, h-1.6, -h-5) / 19.87)**2));
    return [-1.55 + cos(a) * (19.45+extra)*v, h, sin(a)*(16.99+extra)*v];
  };
  const panel = (color: string, point: (u: number,v: number)=>V3, nx: number, ny: number, gloss: number) => {
    const pos:number[]=[], indices:number[]=[];
    for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) {
      pos.push(...point(i/nx,j/ny));
      const a=j*(nx+1)+i, b=a+nx+1;
      if(i<nx&&j<ny) indices.push(a,b,a+1, a+1,b,b+1);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    k.add(g,color,{bare:true,gloss});
  };
  const full = (h: number, u: number) => mouth(h) + u * (2*PI-2*mouth(h));
  panel('#bec8dc',(u,v)=>{
    const h=-16.73 + v*38.2;
    return surface(h,full(h,u));
  },56,58,.24);
  for(const s of [-1,1]){
    // Recessed pressure seal and a silver edge on the cheek pieces.
    const edge = (h: number, lift: number, turn: number) => surface(h, s*(mouth(h) + turn), lift);
    const border = (turn: number, lift: number) => Array.from({length: 46},(_,i)=>edge(-14.7 + i*26.49/45,lift,turn));
    panel('#23283b',(u,v)=>{
      const h=-16.73+v*28.52, across=s>0?u:1-u;
      return edge(h,-3.2+3.25*across,-.093*(1-across));
    },3,45,.06);
    tube(k,border(-.04,-1.34),.84,'#1b2539',false,.04);
    tube(k,border(.004,.04),.23,'#697a8f');
    tube(k,border(.11,.047),.127,'#8490aa');
    k.ball(3.23,3.6,2.24, '#364260', {at:[4.22,6.88,s*15.16],n:14});
    k.tube(2.34,2.39,1.1,l.trim,{at:[4.22,6.88,s*17.05],rot:[s*PI/2,0,0],n:16,bare:true,gloss:.45});
    k.tube(1.53,1.57,.42,'#1d243c',{at:[4.22,6.88,s*17.72],rot:[s*PI/2,0,0],n:16,bare:true});
    const side = edge(-7.2,.37,.27);
    k.ball(1.56,1.56,1.22,'#253751',{at:side,gloss:.41,n:12,bare:true});
    k.ball(.97,.97,.71,l.trim,{at:[side[0]+.24,side[1],side[2]+s*.86],gloss:.73,n:10,bare:true});
  }
  // A raised visor and a band that follows its bottom edge.
  const visor = (u:number,v:number,d=0) => {
    const a=(u-.5)*2.57;
    const h=10.85 - 3.4*(a**2) + (7.48 + .78*(a**2))*v;
    return surface(h,a,d+1.86+sin(PI*v)*.86 - 1.83*smooth(1.12,1.285,abs(a)));
  };
  panel('#192b46',(u,v)=>visor(u,.125+.875*v),42,14,.42);
  panel(l.trim,(u,v)=>visor(u,.125*v),42,2,.28);
  panel('#77a9c0',(u,v)=>visor(.16+u*.46,.81+.014*v-.11*u,.16),16,1,.47);
  panel('#406685',(u,v)=>visor(.22+u*.48,.66+.04*v-.11*u,.14),16,1,.27);
  for(const s of [-1,1]){
    panel(l.trim,(u,v)=>surface((s>0?11.54:8.4)+(s>0?9.93:13.07)*v,(s>0?0:PI)+(u-.5)*.36,.15),6,15,.34);
  }
  for (const s of [-1, 1]) {
    k.tube(6.2, 5.6, 4, '#4a5268', { at: [-1, -1.4, s * 16.4], rot: [s * PI / 2, 0, 0], n: 22, gloss: 0.4 });
    k.tube(3.8, 3.4, 1.6, l.trim, { at: [-1, -1.4, s * 18.8], rot: [s * PI / 2, 0, 0], n: 18, gloss: 0.6 });
    k.tube(2.86, 2.92, .71, '#1d2b47', { at: [-1,-1.4,s*19.64], rot: [s*PI/2,0,0], n: 18, bare:true });
    k.tube(1.83, 1.79, .24, '#93cfdd', { at: [-1,-1.4,s*20], rot:[s*PI/2,0,0], n:14, bare:true, gloss:.76 });
    k.limb([1.4,-5,s*16.45], [4,-9.22,s*14.43], 2.43, 2.16,'#485770');
    k.limb([4, -9, s * 14.4], [12, -14.6, s * 8], 2.1, 1.7, '#4a5268');
    k.limb([3,-9.6,s*14], [-1,-17,s*11.16], 1.57, 2.54, '#262e45');
  }
  k.limb([12, -14.6, -8], [12, -14.6, 8], 1.7, 1.7, '#4a5268');
  // Swing the boom away from the shell before turning in towards the lips.
  // All the joints belong to the helmet, including the windscreen.
  k.tube(1.41,1.58,2.46,'#263148',{at:[2.35,-4.21,18.88],rot:[PI/2,0,0],n:14});
  k.tube(.76,.82,.55,'#efad57',{at:[2.35,-4.21,20.16],rot:[PI/2,0,0],n:12,bare:true,gloss:.5});
  const boom: V3[] = [[2.36,-4.16,19.71], [7.57,-5.54,19.77], [12.92,-8.63,17.69], [16.01,-11.12,13.33], [16.92,-11.79,9.34]];
  tube(k, boom, .51, '#141b2c');
  tube(k, boom.map(([x,y,z]) => [x+.29, y+.29, z+.18]), .109, '#8596a6');
  k.limb([16.76,-11.76,10.21],[17.01,-11.8,8.97],.79,.91,'#958269',{bare:true,gloss:.52});
  k.ball(1.17,1.06,1.86,'#182137',{at:[17.11,-11.74,8.01],rot:[0,-.107,0],n:12});
  k.ball(.12,.19,.38,'#75e4eb',{at:[18.22,-11.78,8.33],glow:1.18,n:6});
  k.torus(11, 2.6, '#4a5268', { at: [0.4, -18.4, 0], rot: [PI / 2, 0, 0], n: 28 });
}

export function head(k: Kit, l: HeadLook, soft: boolean, helm = false, crown: Crown = 'Scout'): void {
  if (l.style === 'robot') return chassis(k, l);
  if (l.style === 'helm') {
    regencyKit(k,'Mask',l);
    regencyKit(k,crown,l);
    return;
  }
  // A warm half tone turns the chin and temples away from the light. A
  // narrow highlight on each cheekbone reads even in a small radio portrait.
  const shadeSkin = new THREE.Color(warm(l.skin));
  if (!l.gear && !l.sculpt) k.add(skull(soft, { jaw: l.face?.jaw }), l.skin, {
    paint: (color, p) => {
      const jaw = smooth(-7.5, -16.8, p.y);
      const temple = smooth(9.8, 1.5, p.x);
      const shadow = smooth(2.7, 10.4, p.y);
      const cheek = hill(p.y + 3.3, 1.7) * hill(abs(p.z) - 7.3, 2.7);
      const eye = hill(p.y - 1.36, 1.86) * hill(abs(p.z) - 5.2, 3.5);
      color.lerp(shadeSkin, min(.94, .49 * temple + .47 * shadow + .45 * jaw + .42 * eye));
      color.multiplyScalar(1.04 + .175 * cheek + .08 * hill(p.z, 2.6) * hill(p.y + 2.8, 4.7));
    },
  });
  if (l.extra === 'glasses') spectacles(k);
  if (helm) {
    helmet(k, l);
    // Playable officers have a second sculpt that fits the pressure seal.
    if (l.gear) return;
    if (l.style === 'curls') {
      for (let i = -3; i <= 3; i++) {
        const z = i*2.51, x = 13.21 - i*i*.44;
        const y = 9.76+sin(i*2.27)*.73;
        k.ball(1.76,2.34,2.27,l.hair,{at:[x,y,z],n:10,bare:true,gloss:HAIR});
        k.lock([[x-.1,y+.57,z-1],[x+1.64,y-.24,z-.97],[x+1.84,y-1.72,z+.44],[x+1.1,y-2.24,z+1.27],[x+.98,y-1.18,z+1.48]],1.21,tinge(l.hair,.17),{n:11,gloss:HAIR,tip:.03});
      }
    } else if (l.style !== 'bald' && l.style !== 'crop') hairOf(k, l.hair, [[-34, -2], [-20, 3], [-6, 6], [10, 5], [24, 1]].map(([a, b]) => ({ path: [[a! * 0.62, 52, 0.2], [a! * 0.85, 27, 2], [a!, b!, 1.8]] as Lay[], w: 2.6 })));
    return;
  }
  if (!l.gear && !l.sculpt) {
    if (l.extra === 'beard') beard(k, l);
    for (const s of [-1,1]) ear(k,l,s);
    if (l.style !== 'bald') strands(k, l, soft);
  }
  if (l.sculpt==='sister') ties(k);
  if (l.sculpt==='tessaly') for(const side of [-1,1]){
    k.ball(.61,.65,.52,'#742e27',{at:[2.35,-6.12,side*13.11],n:10});
    k.ball(.49,.53,.47,'#ed9a29',{at:[2.51,-6.04,side*13.24],n:12,gloss:.55,bare:true});
    k.ball(.18,.2,.14,'#fff1bb',{at:[2.76,-5.84,side*13.61],n:8,glow:.65,bare:true});
  }
  if (l.sculpt === 'maro') {
    const brass = '#e6af66';
    for (const z of [-1,1]) {
      k.ball(.88,.92,.72,'#945129',{ at:[1.34,-6.94,z*13.17], n:14,gloss:.61 });
      k.ball(.763,.837,.71,brass,{ at:[1.61,-6.84,z*13.32], n:16,gloss:.8 });
      k.ball(.222,.233,.18,'#ffecae',{at:[1.94,-6.44,z*13.88],n:8,glow:.29});
      k.limb([-18.74,-6.81,z*4.56],[-21.83,-1.13,z*8.42],.38,.61,brass,{gloss:.63});
      k.ball(.83,.91,.81,'#7ccfe1',{at:[-21.83,-1.13,z*8.42],gloss:.73});
    }
  }
  if (l.gear === 'harness') {
    // Juno wears a silver flight communicator clipped around the helix.
    const band: V3[]=[[2.31,-1.54,12.78],[2.45,-2.03,13.27],[1.57,-3.27,14.37],[.86,-4.26,14.72],[.44,-5.48,14.51],[.76,-6.39,13.71]];
    tube(k,[[1.08,-4.9,14.46],[2.64,-4.89,13.49],[3.19,-5.38,12.31]],.59,'#312739');
    tube(k,band,.85,'#243449');
    tube(k,band.map(([x,y,z])=>[x+.36,y,z+.34]),.63,'#b4b9c8',false,.66);
    tube(k,band.slice(1,5).map(([x,y,z])=>[x+.19,y,z+.88]),.114,'#ffeed6');
    k.box(.75,1.53,.71,'#29354a',{at:[2.27,-3.29,14.84],rot:[-.48,0,-.67],r:.27,bare:true});
    k.box(.38,1.03,.47,'#9bfbfd',{at:[2.49,-3.31,15.07],rot:[-.48,0,-.67],r:.15,glow:1.2});
  }
  if (l.extra === 'goggles') {
    // The strap runs between the brass housings around the actual plaits.
    const belt = (a: number, d = 0, h = 0): V3 => [-1.54+(17.71+d+1.48*cos(a))*cos(a), 6.61+6.4*cos(a)+h, (16.81+d+1.41*cos(a))*sin(a)];
    const band = (h:number,d:number) => Array.from({length:45}, (_,i)=>belt(.46+(PI-.46)*i/22,d,h));
    const pos: number[] = [], idx: number[] = [];
    const corners = [[1.41,.5],[1.41,-1.11],[-1.41,-1.11],[-1.41,.5]] as const;
    for(let i=0;i<=44;i++){
      const a=.46+(PI-.46)*i/22;
      for(const [h,d] of corners) pos.push(...belt(a,d,h));
      if (i<44) for(let j=0;j<4;j++){
        const b=i*4+j, e=i*4+(j+1)%4;
        idx.push(b,e,b+4,b+4,e,e+4);
      }
    }
    const leather = new THREE.BufferGeometry();
    leather.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    leather.setIndex(idx);
    leather.computeVertexNormals();
    k.add(leather,'#41242a',{bare:true});
    for(const h of [-1.24,1.24]) tube(k,band(h,.53),.117,'#995741');
    for (const s of [-1, 1]) {
      for (const a of [.69,1.17]) {
        k.box(1.12,3.43,.62,'#ac835e',{at:belt(s*a,.87),rot:[0,-s*a,-.07],r:.18,gloss:.54,bare:true});
        k.box(.87,2.72,.83,'#37262c',{at:belt(s*a,.9),rot:[0,-s*a,-.07],r:.13,bare:true});
      }
      goggles(k,s);
      k.box(1.48,1.87,1.48,'#b68d5b',{at:[16.69,13.18,1.27*s],rot:[0,-.2*s,-.32],r:.16,gloss:.49});
    }
    k.box(2,1.44,4.86,'#483037',{at:[16.57,13.11,0],rot:[0,0,-.32],r:.32});
    k.box(.24,.36,2.36,'#93644c',{at:[17.49,13.41,0],r:.12,bare:true});
  }
  if (l.extra === 'circlet') diadem(k);
}
