import * as THREE from 'three';
import type { CastId } from '../../story/cast.ts';
import type { ShotArt } from '../../story/scenes.ts';
import { paintSky } from '../art/paint.ts';
import { clouds, planet, stars, wash } from '../art/sky.ts';
import { enemyBody, type Body3 } from './beasts.ts';
import { Figure3, person, type Anim, type FigureLook } from './people.ts';
import { fireball } from './ground.ts';
import { Earth, Sun } from './heavens.ts';
import { fitSky, skyTexture } from './place.ts';
import { prop } from './props.ts';
import { Lights } from './screen.ts';
import { VESSELS, orihime, rock, wing, wreck, type Craft3 } from './ships.ts';
import { Skin, dice, glowSprite, glowTexture, part, rimLight, shade, type Kit, type V3 } from './toon.ts';

const { PI, sin, cos, min, max } = Math;

/** One moment of a shot. Models move on twos (12 drawings a second); the camera glides. */
export interface Beat {
  /** Seconds into the shot. */
  t: number;
  /** Progress through the shot, 0..1. */
  k: number;
  speaker: CastId | null;
  mouth: number;
  blink: boolean;
}
type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** A film set: a place to put models, a camera on rails and a lighting mood. */
export class FilmSet {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 5, 20000);
  readonly lights = new Lights(700);
  shade = '#2a1a5a';
  warm = '#ffd8a8';
  title = false;
  private rim = '#9fc4ff';
  private sky: THREE.Texture | null = null;
  private readonly ticks: ((b: Beat, dt: number) => void)[] = [];
  private rail: [V3, V3, V3, V3] = [[0, 100, 500], [0, 100, 500], [0, 60, 0], [0, 60, 0]];
  private readonly skin = new Skin();

  constructor() {
    this.scene.add(this.lights.root);
  }
  /** Camera travels from eye0 to eye1 while looking from at0 to at1. */
  cam(eye0: V3, eye1: V3, at0: V3, at1: V3 = at0, fov = 30): this {
    this.rail = [eye0, eye1, at0, at1];
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    return this;
  }
  light(sun: string, k: number, sky: string, ground: string, fill: number, dir: [number, number, number], o: { rim?: string; shade?: string; warm?: string; reach?: number } = {}): this {
    this.lights.set(sun, k, sky, ground, fill, dir);
    this.lights.reach(o.reach ?? 700);
    this.lights.aim(0, 0);
    [this.rim, this.shade, this.warm] = [o.rim ?? sky, o.shade ?? this.shade, o.warm ?? this.warm];
    return this;
  }
  backdrop(draw: Draw | THREE.Texture): this {
    if (draw instanceof THREE.Texture) this.sky = draw;
    else {
      const c = document.createElement('canvas');
      [c.width, c.height] = [1920, 1080];
      draw(c.getContext('2d')!, 1920, 1080);
      this.sky = new THREE.CanvasTexture(c);
      this.sky.colorSpace = THREE.SRGBColorSpace;
    }
    this.scene.background = this.sky;
    return this;
  }
  add<T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, turn = 0, s = 1): T {
    o.position.set(x, y, z);
    o.rotation.y = turn;
    if (s !== 1) o.scale.multiplyScalar(s);
    this.scene.add(o);
    return o;
  }
  make(key: string, build: (k: Kit) => void, x = 0, y = 0, z = 0, turn = 0, s = 1): THREE.Group {
    return this.add(part(this.skin, `set:${key}`, build), x, y, z, turn, s);
  }
  tick(f: (b: Beat, dt: number) => void): this {
    this.ticks.push(f);
    return this;
  }
  floor(color: string, y = 0, size = 6000): this {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-PI / 2), new THREE.MeshToonMaterial({ color }));
    m.receiveShadow = true;
    this.add(m, 0, y, 0);
    return this;
  }
  /** Cast member who talks when it is their line and breathes when it is not. */
  actor(id: CastId, x: number, z: number, turn = -PI / 2, anim: Anim = 'idle', o: Partial<FigureLook> = {}, y = 0): Figure3 {
    const f = person(id, o);
    this.add(f.root, x, y, z, turn);
    const seed = x * 0.13 + z;
    this.tick((b, dt) => {
      const speaking = b.speaker === id;
      f.play(speaking && anim !== 'sit' ? 'talk' : anim, 0, b.t + seed, dt, 0);
      f.setMood(speaking && b.mouth > 0.25 ? 'talk' : (b.t + Math.abs(seed) * 0.37) % 3.4 < 0.14 ? 'shut' : 'open');
    });
    return f;
  }
  craft(c: Craft3, x: number, y: number, z: number, turn = 0, s = 1, state: Partial<Parameters<Craft3['pose']>[1]> = {}): THREE.Group {
    const g = new THREE.Group();
    g.add(c.root);
    this.tick((b) => c.pose(b.t + x, { thrust: 0.9, power: 0, aim: 0, limp: false, ...state }));
    return this.add(g, x, y, z, turn, s);
  }
  beast(b: Body3, x: number, z: number, turn: number, s = 1): THREE.Group {
    const g = new THREE.Group();
    g.add(b.root);
    this.tick((q, dt) => b.pose(q.t + x, dt, { act: 'move', k: 0, pose: 'swing', speed: 0, aim: 0 }));
    return this.add(g, x, 0, z, turn, s);
  }
  glow(color: string, size: number, k: number, x: number, y: number, z: number, pulse = 0): THREE.Sprite {
    const g = this.add(glowSprite(color, size, k), x, y, z);
    if (pulse) this.tick((b) => g.scale.setScalar(size * (1 + sin(b.t * 3 + x) * pulse)));
    return g;
  }
  /** Drifting points: snow, embers, dust, stars going by. */
  drift(n: number, box: V3, size: number, color: string, v: V3, y = 0): this {
    const d = dice(n + size);
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([(d() - 0.5) * box[0], (d() - 0.5) * box[1] + y, (d() - 0.5) * box[2]], i * 3);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size, map: glowTexture('dot'), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.frustumCulled = false;
    this.scene.add(m);
    return this.tick((_b, dt) => {
      for (let i = 0; i < p.length; i++) {
        const a = i % 3;
        const c = a === 1 ? y : 0;
        p[i] = ((((p[i]! + v[a]! * dt - c + box[a]! / 2) % box[a]!) + box[a]!) % box[a]!) - box[a]! / 2 + c;
      }
      g.getAttribute('position').needsUpdate = true;
    });
  }
  /** Puffs or fireballs appearing at random. */
  puffs(n: number, where: (d: () => number) => V3, size: number, color: string, rise: number, life = 2.2): this {
    const d = dice(n * 7 + size);
    const smoke = color !== '#fire';
    const card = new THREE.PlaneGeometry(1, 1);
    const all = Array.from({ length: n }, () => {
      const m = fireball();
      m.uniforms.uSeed!.value = d() * 50;
      m.uniforms.uThick!.value = 1;
      if (smoke) {
        m.uniforms.uHeat!.value = 0;
        (m.uniforms.uSmoke!.value as THREE.Color).set(color).multiplyScalar(0.9);
      }
      const s = new THREE.Mesh(card, m);
      s.frustumCulled = false;
      this.scene.add(s);
      return { s, m, off: d() * life, at: where(d), k: 0.6 + d() * 0.8 };
    });
    return this.tick((b) => all.forEach((q) => {
      const u = ((b.t + q.off) % life) / life;
      if (u < 0.06) q.at = where(d);
      q.s.position.set(q.at[0], q.at[1] + u * rise, q.at[2]);
      q.s.scale.setScalar(size * q.k * 1.9);
      q.m.uniforms.uK!.value = u;
    }));
  }

  /** Move everything to this beat. `dt` is the time since the last drawing. */
  pose(b: Beat, dt: number): void {
    for (const f of this.ticks) f(b, dt);
  }
  /** Put the camera where it belongs. `move` is the script's own nudge: x, y, zoom. */
  frame(k: number, move: readonly [number, number, number], aspect: number, t: number): void {
    const e = k * k * (3 - 2 * k);
    const mix = (a: V3, b: V3) => new THREE.Vector3(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e);
    const [eye, at] = [mix(this.rail[0], this.rail[1]), mix(this.rail[2], this.rail[3])];
    const d = eye.distanceTo(at);
    this.camera.position.copy(eye);
    this.camera.lookAt(at);
    this.camera.translateX(move[0] * d * 0.5 + sin(t * 0.7) * d * 0.002);
    this.camera.translateY(-move[1] * d * 0.5 + sin(t * 0.9 + 1) * d * 0.002);
    // Narrow windows see the same width of set.
    this.camera.zoom = move[2] * min(1, aspect / 1.7);
    this.camera.updateProjectionMatrix();
    if (this.sky) fitSky(this.sky, aspect, move[0] * 0.3 + (e - 0.5) * 0.025, 0);
    rimLight.value.set(this.rim).multiplyScalar(0.6);
  }
}

// ---------------------------------------------------------------- shared pieces

const space = (theme: 'reef' | 'luna' | 'storm' | 'nebula' | 'rim' | 'comet' | 'ship' = 'ship') => skyTexture(theme);
const starry = (s: FilmSet) => s.light('#fff2dc', 2.1, '#8fa8ff', '#4a3a7a', 1.1, [-0.5, 0.8, 0.7], { rim: '#9fc4ff', shade: '#1a1a6a' });
const FRONT = -PI / 2;
/** Cold, dark and far away, so that whatever burns in front of it burns. */
const deepSpace: Draw = (c, w, h) => {
  wash(c, w, h, ['#05040f', '#0b0a26', '#07051a']);
  clouds(c, w, h, ['#2a2a7a', '#4a1f6a', '#143a6a'], 26, 19, 0.17, 0.45);
  stars(c, w, h, 620, 23, 0.85);
};

/** The Orihime's bridge, seen from the forward windows. */
function bridge(s: FilmSet): void {
  s.light('#ffdcb0', 1.95, '#7a90f0', '#3a2a6a', 1.05, [-0.45, 0.5, 1], { rim: '#8fc8ff', shade: '#141a66' }).floor('#232c5e');
  s.scene.background = new THREE.Color('#0a0d28');
  s.make('bridgeback2', (k) => {
    k.box(1000, 380, 20, '#27316c', { at: [0, 190, -270], r: 0 });
    // Ribs, rails and lamps of a ship somebody loved building.
    for (const x of [-420, -250, -92, 92, 250, 420]) k.lock([[x, 0, -258], [x * 1.02, 170, -252], [x * 0.86, 330, -170]], 15, '#d8cdb8', { tip: 0.8 });
    k.box(1000, 14, 26, '#e0a040', { at: [0, 78, -254], r: 3, gloss: 0.7 }).box(1000, 4, 6, '#ffb860', { at: [0, 226, -252], glow: 1.1, r: 0 });
    k.box(118, 200, 12, '#3a468a', { at: [0, 100, -256], r: 10 }).box(3, 190, 4, '#8fdcff', { at: [0, 100, -249], glow: 0.9, r: 0 });
    k.torus(38, 5, '#e8b04a', { at: [0, 262, -246], gloss: 0.8 }).torus(28, 1.6, '#ffd98a', { at: [0, 262, -243], glow: 1.3 });
    for (const x of [-171, 171]) {
      k.box(116, 104, 8, '#0c1440', { at: [x, 152, -256], r: 6 }).torus(34, 1.2, '#6fd8ff', { at: [x, 154, -250], glow: 0.9 }).torus(20, 1, '#6fd8ff', { at: [x, 154, -250], glow: 0.7, arc: 4 });
      for (let i = 0; i < 5; i++) k.box(12 + (i * 17) % 22, 2.4, 2, i % 2 ? '#ffb860' : '#6fd8ff', { at: [x + 40, 190 - i * 8, -250], glow: 0.9, r: 0 });
    }
  });
  // Seen from the window, a console is its back: casing, a lit edge, and the glow on whoever is at it.
  for (const [x, z, y] of [[-150, 22, 0.12], [150, 22, -0.12], [-262, -84, 0.3], [250, -84, -0.3]] as const) s.make('desk', (k) => {
    k.slab([[-58, 0], [-50, 50], [-42, 58], [42, 58], [50, 50], [58, 0]], 34, '#333f80', { bevel: 3, gloss: 0.4 });
    k.box(88, 3, 3, '#ffb860', { at: [0, 47, 18], glow: 1.1, r: 0 }).box(70, 20, 3, '#27306a', { at: [0, 26, 18] });
    for (let i = 0; i < 6; i++) k.box(6, 3, 3, i % 3 ? '#6fd8ff' : '#ff6a4a', { at: [i * 11 - 27, 26, 20], glow: 1, r: 0 });
    k.limb([-34, 58, 0], [-38, 70, -4], 1.6, 1.6, '#e0a040').box(46, 3, 5, '#e0a040', { at: [-34, 71, -4], gloss: 0.8 });
  }, x, 0, z, y);
  s.make('dais', (k) => k.lathe([[105, 0], [100, 16], [0, 18]], '#4a5890', { gloss: 0.4 }).torus(98, 3, '#8fdcff', { at: [0, 17, 0], rot: [PI / 2, 0, 0], glow: 1.4 }), 0, 0, -110);
  s.add(prop('chairCommand', 34, 0).root, 0, 18, -150, FRONT);
  s.actor('maro', 0, -95, FRONT, 'command', {}, 18);
  s.actor('kaito', -150, -42, FRONT + 0.25, 'idle', { scarf: '#ff5a4a' });
  s.actor('mira', 150, -42, FRONT - 0.25, 'idle', { scarf: '#ffb02e' });
  s.actor('juno', -262, -150, FRONT + 0.4);
  s.actor('pip', 244, -146, FRONT - 0.35);
  s.drift(40, [900, 260, 500], 5, '#8fc8ff', [4, 6, 0], 130);
}

function closeup(s: FilmSet, on: CastId): void {
  const enemy = on === 'tessaly' || on === 'corvane' || on === 'vael';
  const holo = on === 'ilma';
  const cols = holo ? ['#0a1c44', '#1c5a90', '#0a1a3a'] : enemy ? ['#1c0a24', '#7a2434', '#2a0f2a'] : on === 'adeyemi' ? ['#141a2c', '#3a4a5a', '#1a2030'] : ['#0f1840', '#34549a', '#141c44'];
  s.light(enemy ? '#ffb88a' : '#ffeacc', 1.8, holo ? '#8fe0ff' : enemy ? '#c86a9a' : '#8fb0ff', '#3a2050', 1.15, [-0.6, 0.6, 0.9], { rim: enemy ? '#ff7a5a' : '#9fd8ff', shade: enemy ? '#4a0a3a' : '#1a2a7a', reach: 160 });
  s.backdrop((c, w, h) => {
    paintSky(c, w, h, 'deep', [cols[0]!, shade(cols[1]!, -0.45), shade(cols[1]!, -0.2), cols[1]!, shade(cols[1]!, 0.2)], [0, 0, 1], on.length + 2);
    // Out-of-focus lights behind the face
    const d = dice(on.length * 7);
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${enemy ? '255,140,90' : i % 3 ? '150,215,255' : '255,215,140'},${0.05 + d() * 0.14})`; c.beginPath(); c.arc(d() * w, d() * h, 18 + d() * 62, 0, PI * 2); c.fill(); }
  });
  const short = on === 'pip' ? 0.72 : 1;
  s.actor(on, 0, 0, FRONT + 0.36, 'idle');
  if (holo) { s.glow('#6ad0ff', 420, 0.35, 0, 110, -60, 0.06); s.drift(70, [260, 220, 160], 4, '#bff0ff', [0, 14, 0], 110); }
  s.cam([10, 117 * short, 190], [-4, 118 * short, 158], [3, 112 * short, 0], [2, 113 * short, 0], 21);
}

const iceBlock = (k: Kit) => k.add(new THREE.DodecahedronGeometry(60, 0).scale(1, 0.7, 0.9), '#cfe4f6', { gloss: 0.7 });

type Build = (s: FilmSet, on: CastId | undefined) => void;
export const SETS: Record<ShotArt, Build> = {
  sunDim: (s) => {
    s.backdrop(deepSpace);
    s.light('#ffb45a', 1.2, '#ff8a4a', '#2a0a2a', 0.9, [0, 0.4, 1], { rim: '#ff9a4a', shade: '#1c1250' });
    const sun = new Sun(210, { needles: 13, pole: [-0.86, 0.5, 0.12] });
    s.add(sun.root, 90, -10, 0);
    // First a whole sun; then the first threads come round its shoulder.
    s.tick((b) => sun.set(b.t, 0.15 + b.k ** 1.4 * 0.85, 1.08 - b.k * 0.12));
    s.drift(90, [1500, 800, 500], 5, '#ffb870', [-9, 3, 0]);
    s.cam([-150, 40, 1250], [-60, 20, 1060], [0, 0, 0], [30, 0, 0]);
  },
  pall: (s) => {
    s.backdrop(deepSpace);
    s.light('#ffb45a', 1.2, '#ff8a4a', '#2a0a2a', 0.9, [0, 0.4, 1], { rim: '#ff9a4a', shade: '#1c1250' });
    const sun = new Sun(210, { needles: 22, pole: [-0.72, 0.52, 0.46] });
    s.add(sun.root);
    s.tick((b) => sun.set(b.t + 6, 1.2 + b.k * 1.1, 1 - b.k * 0.2));
    s.drift(70, [1100, 700, 700], 4, '#ffb870', [-7, 2, 0]);
    // Down among the needles, then back far enough to see what they have made.
    s.cam([90, 130, 520], [-40, 30, 1240], [70, 60, 140], [0, 0, 0]);
  },
  earthIce: (s) => {
    s.light('#ffd0a0', 1.7, '#6a8ae0', '#1a1a4a', 0.75, [0.8, 0.45, 0.3], { rim: '#9fc4ff', shade: '#141a6a' }).backdrop(deepSpace);
    const earth = new Earth(400, [0.8, 0.42, 0.42]);
    s.add(earth.root, 90, -300, -420).rotation.z = 0.3;
    s.tick((b) => { earth.root.rotation.y = 0.5 + b.t * 0.012; earth.set(b.t, 0.2 + b.k * 0.62, 1 - b.k * 1.15); });
    const sun = new Sun(46, { needles: 0, pole: [-0.7, 0.55, 0.45], reach: 4 });
    s.add(sun.root, 560, 262, -1400);
    s.tick((b) => sun.set(b.t, 1.5 + b.k * 0.3, 0.95));
    // What is left of the fleet drifts in for the second line.
    for (let i = 0; i < 9; i++) {
      const g = s.add(wreck(i), 0, 0, 0, i, 0.2 + (i % 3) * 0.13);
      s.tick((b) => { g.rotation.x = b.t * 0.06 * (i % 2 ? 1 : -1) + i; g.position.set(-620 + i * 74 + b.k * 330, 112 - (i % 4) * 34 + (i % 2) * 22, 160 - (i % 3) * 130); });
    }
    s.drift(60, [1100, 500, 500], 3.5, '#bcd4ff', [8, -2, 0]);
    s.cam([-30, 80, 760], [40, 60, 690], [0, 20, 0], [10, 20, 0]);
  },
  harbor: (s, on) => SETS.shipIce(s, on),
  council: (s) => {
    s.light('#d8e8ff', 1.9, '#8aa0f0', '#2a2a5a', 1.3, [-0.35, 0.6, 1], { rim: '#4a5ea8', shade: '#0a1a4a' }).floor('#1c2340');
    s.scene.background = new THREE.Color('#0a0d20');
    s.make('table', (k) => { k.lathe([[120, 0], [40, 14], [40, 40], [176, 48], [184, 56], [0, 58]], '#2c3560', { gloss: 0.3, n: 40 }).torus(178, 2, '#ffa04a', { at: [0, 58, 0], rot: [PI / 2, 0, 0], glow: 1.3, n: 60 }).torus(64, 1.4, '#6fd8ff', { at: [0, 59, 0], rot: [PI / 2, 0, 0], glow: 1.3, n: 40 }); });
    // The sun as it is today, turning over the table for everyone to look at.
    const sun = new Sun(40, { needles: 9, pole: [-0.55, 0.6, 0.58], reach: 2.2 });
    s.add(sun.root, 0, 128, 0);
    s.tick((b) => { sun.root.rotation.y = b.t * 0.09 - 0.2; sun.set(b.t, 1.45, 0.9); });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(46, 62, 74, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#ff9a4a', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    s.add(beam, 0, 96, 0);
    const rings = [58, 66].map((r, i) => s.make(`orbit${i}`, (k) => { k.torus(r, 0.5, '#6fd8ff', { glow: 1.3, n: 60 }).ball(2.4, 2.4, 2.4, '#dff6ff', { at: [r, 0, 0], glow: 1.8, n: 10 }); }, 0, 128, 0));
    s.tick((b) => rings.forEach((g, i) => g.rotation.set(PI / 2 - 0.22 + i * 0.12, i * 0.2, b.t * (0.3 - i * 0.12) + i * 2)));
    s.actor('adeyemi', -128, -18, FRONT + 0.75, 'command');
    s.actor('maro', 132, -14, FRONT - 0.75);
    const REG = { look: { skin: '#c89a7a', hair: '#2a2430', style: 'crop', coat: '#3a4258', trim: '#5a6480', eyes: '#3a2a2a' }, outfit: 'coat', arm: 'none' } as const;
    [-250, -86, 82, 246].forEach((x, i) => { const f = new Figure3({ ...REG, soft: i % 2 === 0 }); s.add(f.root, x, 0, -190 - (i % 2) * 34, FRONT - x * 0.0018); s.tick((b, dt) => f.play('idle', 0, b.t + i, dt)); });
    s.make('councilwall', (k) => {
      for (let i = 0; i < 11; i++) k.box(84, 460, 30, i % 2 ? '#182042' : '#202a54', { at: [(i - 5) * 104, 230, -430], r: 4 });
      for (let i = 0; i < 10; i++) k.box(3, 300, 4, '#4a86d8', { at: [(i - 4.5) * 104, 230, -412], glow: 0.7, r: 0 });
      k.box(1200, 22, 60, '#2c3868', { at: [0, 26, -400], r: 4 });
    });
    s.glow('#ff8a3a', 300, 0.22, 0, 128, -8, 0.05);
    s.drift(50, [700, 300, 400], 3.5, '#ffc890', [3, 5, 0], 150);
    s.cam([-70, 142, 520], [26, 126, 400], [0, 102, -30], [0, 104, -30], 32);
  },
  capsule: (s) => {
    s.light('#d0ecff', 1.7, '#7aa0f0', '#3a2a5a', 1.15, [0.1, 0.5, 1], { rim: '#a8f0ff', shade: '#0a1a5a' }).floor('#232a4c');
    s.scene.background = new THREE.Color('#0a0d20');
    s.make('lab', (k) => {
      k.box(1100, 460, 20, '#1a2246', { at: [0, 230, -330], r: 0 });
      for (let i = 0; i < 7; i++) k.lock([[(i - 3) * 150, 0, -300], [(i - 3) * 162, 230, -290], [(i - 3) * 100, 440, -190]], 13, '#33407a', { tip: 0.7 });
      k.torus(150, 9, '#3c4a8a', { at: [0, 150, -300], n: 60 }).torus(138, 2, '#6fd8ff', { at: [0, 150, -292], glow: 1.1, n: 60 });
      for (const x of [-250, 250]) for (let i = 0; i < 5; i++) k.box(70 - (i * 29) % 40, 3, 3, i % 2 ? '#6fe8ff' : '#ffc86a', { at: [x, 110 + i * 13, -314], glow: 0.9, r: 0 });
    });
    s.make('plinth', (k) => { k.lathe([[104, 0], [96, 12], [52, 22], [46, 50], [62, 58], [0, 58]], '#46528a', { gloss: 0.3, n: 8 }).torus(54, 1.8, '#8fe6ff', { at: [0, 59, 0], rot: [PI / 2, 0, 0], glow: 1.3 }); });
    // Scorched by the fall, split along one seam, and still lit from inside.
    const egg = s.make('egg', (k) => {
      k.ball(30, 50, 30, '#d8c8aa', { gloss: 0.55, n: 30 }).ball(30.6, 15, 30.6, '#54405a', { at: [0, -34, 0], s: 0.93, n: 24 });
      k.torus(30.6, 2.4, '#e8a83a', { rot: [PI / 2, 0, 0], gloss: 0.8 });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.3; k.lock([[cos(a) * 10, 47.6, sin(a) * 10], [cos(a) * 27.4, 21, sin(a) * 27.4], [cos(a + 0.35) * 29.6, 5, sin(a + 0.35) * 29.6]], 1.5, '#6fd8ff', { glow: 1.35, tip: 1 }); }
      k.torus(9, 1.2, '#dff8ff', { at: [0, 26, 25.6], rot: [-0.55, 0, 0], glow: 1.5, n: 24 });
    }, 0, 124, 0);
    const halo = s.make('eggring', (k) => { for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2; if ((i * 7) % 5) k.box(i % 3 ? 3 : 1.4, 1, 4 + ((i * 13) % 5), '#9feaff', { at: [cos(a) * 62, 0, sin(a) * 62], rot: [0, -a, 0], glow: 1.2, r: 0 }); } }, 0, 118, 0);
    s.glow('#5ac8ff', 330, 0.34, 0, 124, -30, 0.08);
    s.tick((b) => { egg.position.y = 124 + sin(b.t * 1.4) * 4; egg.rotation.set(0.1, b.t * 0.3, 0.16); halo.rotation.y = -b.t * 0.25; halo.rotation.z = 0.12; });
    s.actor('reyes', 118, -4, FRONT - 0.85);
    s.actor('kaito', -120, -8, FRONT + 0.85);
    s.drift(70, [500, 300, 400], 4, '#a8e8ff', [0, 12, 0], 150);
    s.cam([-90, 96, 480], [30, 118, 330], [0, 98, 0], [0, 112, 0]);
  },
  shipIce: (s) => {
    s.light('#ffdca8', 1.5, '#5a90e0', '#0a1a4a', 0.95, [-0.6, 0.9, 0.5], { rim: '#8fd0ff', shade: '#0a2a6a', reach: 900 }).floor('#7ea6cc', -46, 9000);
    s.backdrop((c, w, h) => { wash(c, w, h, ['#071230', '#12336a', '#2a5c94', '#2a5c94']); clouds(c, w, h, ['#4a90d0', '#1a4a8a'], 30, 8, 0.16); });
    s.scene.fog = new THREE.Fog('#1f4c84', 900, 2300);
    s.craft(orihime(), 0, 10, -40, 0.5, 2, { thrust: 0 });
    const d = dice(5);
    // Broken ice around the cradle, kept low where the camera looks in.
    for (let i = 0; i < 40; i++) { const a = d() * PI * 2; const r = 330 + d() * 420; const near = sin(a) > -0.1; s.make('ice', iceBlock, cos(a) * r * 1.25, -52 + d() * 12, sin(a) * r - 60, d() * 6, near ? 0.25 + d() * 0.4 : 0.8 + d() * 1.7); }
    for (let i = 0; i < 26; i++) s.make(`icewall${i % 3}`, (k) => k.tube(120, 70, 760, i % 2 ? '#5a90c4' : '#4a7cb4', { n: 5 + (i % 3) }), (i - 13) * 128, 260 + (i % 3) * 50, -760 - (i % 4) * 90, i * 1.3);
    for (let i = 0; i < 22; i++) s.make('icicle', (k) => k.tube(0, 40, 300, '#a8d0f0', { n: 6, gloss: 0.6 }), (i - 11) * 110, 520 - (i % 3) * 60, -420 + (i % 5) * 70, i, 0.6 + (i % 4) * 0.22);
    // Scaffolds, lamps and the people who built her.
    for (const [x, z, t] of [[-190, -190, 0.5], [60, -260, 0.5], [300, -330, 0.5]] as const) s.make('scaffold', (k) => { for (const q of [-60, 60]) for (const e of [-18, 18]) k.tube(3, 3, 230, '#c87a3a', { at: [q, 115, e], n: 6 }); for (const y of [70, 140, 210]) k.box(136, 5, 44, '#8a5a3a', { at: [0, y, 0], r: 0 }); for (const y of [36, 106, 176]) k.limb([-60, y - 34, 18], [60, y + 34, 18], 2, 2, '#c87a3a'); }, x, -46, z, t);
    for (const [x, z] of [[-360, 60], [330, 130], [420, -180], [-330, -260]] as const) { s.make('worklight', (k) => { k.tube(3, 3, 150, '#3a4468', { at: [0, 30, 0] }); for (const q of [-11, 11]) k.box(18, 14, 10, '#ffe0a0', { at: [q, 108, 0], glow: 1.25 }); }, x, -40, z); s.glow('#ffc870', 210, 0.45, x, 70, z + 10); }
    [[214, 60], [244, 74], [70, 170], [330, 20]].forEach(([x, z], i) => { const f = new Figure3({ look: { skin: '#b98a6a', hair: '#2a2430', style: 'crop', coat: i % 2 ? '#d8782e' : '#c8a03a', trim: '#f0e0b0', eyes: '#3a2a2a' }, outfit: 'uniform', arm: 'none', size: 0.42, soft: i % 2 === 0 }); s.add(f.root, x!, -46, z!, PI / 2 + 0.4 - i * 0.2); s.tick((b, dt) => f.play(i === 2 ? 'cheer' : 'idle', 0, b.t + i, dt)); });
    s.drift(120, [1200, 600, 800], 5, '#e8f6ff', [6, -26, 0], 180);
    s.cam([-430, 6, 640], [-330, 210, 760], [0, 40, 0], [20, 46, 0], 32);
  },
  launch: (s) => {
    s.light('#ffcf90', 2, '#7aa0f0', '#3a3a7a', 1.15, [-0.7, 0.6, 0.6], { rim: '#ffd8a0', shade: '#1a2a7a', reach: 1000 }).floor('#8a9cd0', -60, 9000);
    s.scene.fog = new THREE.Fog('#d88a88', 1300, 4200);
    const sun = new Sun(260, { pole: [-0.5, 0.7, 0.5], needles: 8, reach: 2.6 });
    s.add(sun.root, 1500, 560, -3600);
    s.tick((b) => sun.set(b.t, 1.6, 0.95));
    s.backdrop((c, w, h) => paintSky(c, w, h, 'dusk', ['#141b48', '#4a3f86', '#b8607e', '#ff9f6a', '#ffe0a8'], [0.85, -0.05, -0.42], 3));
    const ship = s.craft(orihime(), 0, 0, 0, 0.42, 1.9, { thrust: 1.3 });
    const d = dice(8);
    const bits = Array.from({ length: 34 }, () => { const g = s.make('ice', iceBlock, 0, 0, 0, d() * 6, 0.25 + d() * 0.8); return { g, a: d() * PI * 2, v: 90 + d() * 330, up: 160 + d() * 420, r: 90 + d() * 160 }; });
    s.tick((b) => {
      const u = b.t + 0.25;
      ship.position.set(u * 26, -130 + 62 * u + u * u * 9, 0);
      ship.children[0]!.rotation.z = 0.32 + sin(b.t * 30) * 0.004;
      bits.forEach((q) => { q.g.position.set(cos(q.a) * (q.r + q.v * u), max(-50, -60 + q.up * u - 190 * u * u), sin(q.a) * (q.r + q.v * u)); q.g.rotation.set(u * q.v * 0.012, u, 0); });
    });
    s.puffs(34, (q) => [(q() - 0.5) * 1150, -75, (q() - 0.5) * 420 - 90], 125, '#c4ccf0', 45, 2.6);
    s.puffs(12, (q) => [(q() - 0.5) * 460 - 200, -60, -170 - q() * 100], 130, '#ffb48a', 90, 2);
    s.drift(140, [1600, 900, 900], 10, '#f0f8ff', [30, -60, 0], 200);
    s.cam([-560, 10, 900], [-440, 120, 980], [20, 60, 0], [70, 210, 0], 34);
  },
  bridge,
  closeup: (s, on) => closeup(s, on ?? 'maro'),
  flyby: (s) => {
    starry(s).backdrop(deepSpace);
    const earth = new Earth(330, [0.7, 0.45, 0.4]);
    s.add(earth.root, -330, -190, -560).rotation.z = 0.3;
    s.tick((b) => { earth.root.rotation.y = 1.4 + b.t * 0.01; earth.set(b.t, 0.6, 0.35); });
    const sun = new Sun(60, { pole: [-0.7, 0.55, 0.45], reach: 4 });
    s.add(sun.root, 640, 300, -1500);
    s.tick((b) => sun.set(b.t, 1.5, 0.95));
    const ship = s.craft(orihime(), 0, 0, 0, 0.32, 1.5, { thrust: 1.1 });
    [1, 2].forEach((i) => { const w = s.craft(wing(i > 1 ? '#ffb02e' : '#ff5a4a'), 0, 0, 0, 0.32, 1.2); s.tick((b) => { w.position.set(-560 + b.t * 118 - i * 120, 90 - i * 70 + sin(b.t * 2 + i) * 6, 190 + i * 40); w.rotation.x = sin(b.t + i) * 0.2; }); });
    s.tick((b) => { ship.position.set(-380 + b.t * 88, sin(b.t) * 5, 0); });
    s.drift(160, [2600, 900, 900], 7, '#dfe8ff', [-140, 0, 0]);
    s.cam([-240, 60, 880], [220, 90, 820], [-160, 10, 0], [160, 10, 0]);
  },
  cannon: (s) => {
    starry(s).backdrop(space('luna'));
    s.craft(orihime(), -120, 0, 0, -0.62, 2.1, { power: 1, thrust: 0.4 });
    const [x, y, z] = [70, 8, 136];
    // A small sun, lit in the bow.
    const core = new Sun(1, { reach: 3.4 });
    s.add(core.root, x, y, z);
    const halo = s.glow('#ff9a3a', 100, 0.3, x, y, z - 4);
    const d = dice(4);
    const rays = Array.from({ length: 36 }, () => { const g = s.make('ray', (k) => k.limb([0, 0, 0], [46, 0, 0], 0.4, 1.8, '#ffe0a0', { glow: 2 })); return { g, a: d() * PI * 2, e: (d() - 0.5) * 2, off: d() }; });
    s.tick((b) => {
      core.root.scale.setScalar(9 + b.k * 58 + sin(b.t * 60) * 1.6);
      core.set(b.t * 5, 0, 1.05);
      halo.scale.setScalar(200 + b.k * 700);
      rays.forEach((r) => { const u = (b.t * 1.5 + r.off) % 1; const q = (1 - u) * 380; const v = new THREE.Vector3(cos(r.a), sin(r.a), r.e).normalize(); r.g.position.set(x + v.x * q, y + v.y * q, z + v.z * q); r.g.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), v.negate()); r.g.visible = u > 0.05 && r.off < 0.3 + b.k; });
    });
    s.cam([330, 30, 640], [250, 40, 520], [0, 30, 40], [30, 20, 80]);
  },
  fire: (s) => {
    starry(s).backdrop(space('luna'));
    s.craft(orihime(), -640, 0, 0, 0, 1.5, { power: 1, thrust: 0.3 });
    const big = s.add(rock(6, 230), 760, 40, -180);
    const foe = s.craft(VESSELS.picket!(), 560, 40, -80, PI, 1.8);
    const beam = new THREE.Group();
    for (const [a, w, col] of [[0, 170, '#ff7a22'], [PI / 2, 170, '#ff7a22'], [0, 62, '#ffe0a0'], [PI / 2, 62, '#ffe0a0']] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ map: glowTexture('beam'), color: new THREE.Color(col).multiplyScalar(0.85), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = a;
      m.scale.set(1, w, 1);
      beam.add(m);
    }
    s.add(beam, -470, 6, 0);
    const flash = s.glow('#ffc070', 10, 0.9, 620, 40, -60);
    // The mountain goes up in one great ball, and then in many.
    const card = new THREE.PlaneGeometry(1, 1);
    const blasts = Array.from({ length: 13 }, (_, i) => { const q = dice(i + 40); const m = fireball(); m.uniforms.uSeed!.value = i * 3.7; m.uniforms.uThick!.value = 1; const g = new THREE.Mesh(card, m); s.add(g, 660 + (i ? (q() - 0.5) * 760 : 0), 40 + (i ? (q() - 0.5) * 460 : 0), -60 + i * 4, 0, i ? 260 + q() * 340 : 1150); return { g, m, at: i ? 1.5 + q() * 1.3 : 1.25, len: i ? 1.5 : 3.2 }; });
    s.tick((b) => blasts.forEach((q) => { const u = (b.t - q.at) / q.len; q.g.visible = u > 0 && u < 1; q.m.uniforms.uK!.value = u; }));
    s.tick((b) => {
      const go = max(0, b.t - 0.5);
      beam.scale.set(min(2600, go * 5200) + 0.01, b.t > 3.1 ? max(0.01, 1 - (b.t - 3.1) * 2.4) : 1 + sin(b.t * 70) * 0.09, 1);
      flash.scale.setScalar(go > 0.2 ? min(1900, 300 + (go - 0.2) * 1100) * max(0.05, 1 - max(0, go - 2) * 0.5) : 0.1);
      const gone = go > 1.5;
      big.visible = foe.visible = !gone;
      big.position.x = 760 + (go > 0.2 ? sin(b.t * 80) * 6 : 0);
    });
    const d = dice(3);
    const bits = Array.from({ length: 24 }, (_, i) => { const g = s.add(rock(i + 20, 26 + d() * 36), 0, 0, 0); return { g, v: new THREE.Vector3(d() - 0.3, d() - 0.5, d() - 0.4).multiplyScalar(420) }; });
    s.tick((b) => bits.forEach((q) => { const u = b.t - 2; q.g.visible = u > 0; q.g.position.set(700 + q.v.x * u, 40 + q.v.y * u, -120 + q.v.z * u); q.g.rotation.set(u, u * 2, 0); }));
    s.cam([-820, 200, 1050], [-560, 240, 1250], [0, 10, 0], [140, 10, 0], 38);
  },
  stitch: (s) => {
    starry(s).backdrop((c, w, h) => paintSky(c, w, h, 'nebula', ['#050620', '#121c5c', '#2a4aa8', '#5ab0e8', '#c8f4ff'], [0, 0, 1], 6));
    const ship = s.craft(orihime(), 0, 0, 0, PI / 2 + 0.12, 1.1, { thrust: 1.3 });
    const rings = Array.from({ length: 11 }, (_, i) => s.make(`ring${i % 2}`, (k) => { k.torus(210, 4, i % 2 ? '#5ac0ff' : '#ffb040', { glow: 1, n: 70 }); for (let q = 0; q < 14; q++) { const a = (q / 14) * PI * 2; k.limb([cos(a) * 196, sin(a) * 196, 0], [cos(a + 0.24) * 224, sin(a + 0.24) * 224, 0], 1.6, 1.6, '#e8f8ff', { glow: 1.1 }); } }, 0, 0, -i * 260));
    const flash = s.glow('#a8e4ff', 200, 0.8, 0, 0, -2700);
    s.tick((b) => { const go = b.t ** 1.8 * 90; ship.position.z = 160 - go * 1.5; rings.forEach((g, i) => { g.rotation.z = b.t * (i % 2 ? 0.8 : -0.8); g.position.z = -((i * 260 - go * 0.6) % 2860 + 2860) % 2860; }); flash.scale.setScalar(300 + b.k ** 3 * 5200); });
    s.drift(240, [1500, 1000, 3000], 9, '#c8e8ff', [0, 0, 620]);
    s.cam([140, 90, 760], [30, 40, 560], [0, 0, -200], [0, 0, -700], 42);
  },
  throne: (s) => {
    s.light('#ffc090', 1.7, '#b05a9a', '#4a1a3a', 1.1, [0.3, 0.5, 1], { rim: '#ff8a5a', shade: '#4a0a3a', reach: 900 }).floor('#3a1830');
    s.scene.background = new THREE.Color('#14060f');
    s.scene.fog = new THREE.Fog('#14060f', 700, 2000);
    s.make('throne', (k) => { for (let i = 0; i < 5; i++) k.box(420 - i * 62, 20, 330 - i * 44, i % 2 ? '#4a1c3a' : '#5a2444', { at: [0, 10 + i * 20, -60], r: 2 }); k.box(90, 34, 70, '#6a1c34', { at: [0, 117, -90], r: 6 }); k.slab([[-54, 0], [-70, 190], [-30, 300], [0, 380], [30, 300], [70, 190], [54, 0]], 18, '#d9b45a', { at: [0, 100, -130], gloss: 0.8, bevel: 4 }); k.slab([[-40, 6], [-52, 180], [0, 330], [52, 180], [40, 6]], 22, '#6a1c34', { at: [0, 106, -128] }); for (const z of [-1, 1]) k.box(16, 40, 66, '#d9b45a', { at: [z * 50, 140, -84], gloss: 0.8 }); });
    for (let i = 0; i < 8; i++) s.make('column', (k) => k.lathe([[40, 0], [40, 20], [28, 34], [26, 520], [44, 540]], '#4a2040', { n: 10 }).torus(30, 5, '#ff7a3a', { at: [0, 110, 0], rot: [PI / 2, 0, 0], glow: 1.5 }), i % 2 ? 330 : -330, 0, 260 - Math.floor(i / 2) * 230);
    s.actor('vael', 0, -78, FRONT, 'sit', {}, 100);
    s.actor('corvane', -170, 150, PI / 2 + 0.35, 'idle', {}, 0);
    // One of the stolen suns, kept where the Regent can admire it.
    const sun = new Sun(210, { pole: [0.2, 0.9, 0.4], needles: 12, reach: 2.4, look: { deep: '#7a1010', mid: '#d8341a', hot: '#ff7a34', core: '#ffc890', cloth: '#1c0a1c', sheen: '#c83a6a' } });
    s.add(sun.root, 0, 372, -720);
    s.tick((b) => { sun.root.rotation.y = b.t * 0.03; sun.set(b.t, 1.75, 0.9); });
    s.make('oculus', (k) => { k.torus(262, 16, '#c8963a', { at: [0, 372, -500], n: 70, gloss: 0.7 }).torus(240, 4, '#7a1c34', { at: [0, 372, -500], n: 70 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.limb([cos(a) * 262, 372 + sin(a) * 262, -500], [cos(a) * 330, 372 + sin(a) * 330, -500], 9, 4, '#c8963a', { gloss: 0.7 }); } });
    s.drift(60, [900, 500, 700], 6, '#ffa86a', [0, 16, 0], 220);
    s.cam([190, 120, 660], [110, 190, 520], [-20, 170, -60], [-10, 200, -70]);
  },
  enemyBridge: (s) => {
    s.light('#ffc08a', 1.4, '#7a5ab8', '#2a1040', 0.95, [0.5, 0.8, 0.6], { rim: '#ff9a7a', shade: '#2a0a4a' }).floor('#33264a').backdrop(space('rim'));
    s.make('ribs', (k) => { for (let i = -3; i <= 3; i++) k.lock([[i * 170, 0, -200], [i * 178, 210, -190], [i * 120, 430, -120]], 17, '#4c3468', { tip: 0.7, gloss: 0.4 }); k.box(1200, 40, 40, '#3a2f52', { at: [0, 20, -200], r: 6 }); k.box(1200, 3, 6, '#ff7a3a', { at: [0, 42, -178], glow: 0.9, r: 0 }); });
    s.actor('corvane', 0, 0, FRONT + 0.42, 'command');
    for (const [x, t] of [[-250, 0.7], [250, -0.7]] as const) { const b = enemyBody('trooper'); s.beast(b, x, -80, FRONT + t); }
    s.cam([-150, 120, 460], [-60, 125, 370], [0, 95, 0], [0, 105, 0]);
  },
  enemyFleet: (s) => {
    s.light('#ffb08a', 1.9, '#8a5ac8', '#3a0a3a', 1.05, [0.6, 0.7, 0.6], { rim: '#ff8a6a', shade: '#4a0a4a', reach: 1500 });
    s.backdrop((c, w, h) => paintSky(c, w, h, 'nebula', ['#10040e', '#3a0c24', '#7a1c34', '#cc4a3a', '#ffb070'], [-0.5, 0.1, 1], 4));
    const lead = s.craft(VESSELS.carrion!(), 0, 0, 0, PI + 0.55, 1.6, { power: 0.5 });
    s.tick((b) => void lead.position.set(60 - b.t * 13, sin(b.t * 0.6) * 5, b.t * 8));
    for (let i = 0; i < 10; i++) { const side = i % 2 ? 1 : -1; const r = Math.floor(i / 2) + 1; const g = s.craft((i % 3 ? VESSELS.destroyer : VESSELS.carrier)!(), 0, 0, 0, PI + 0.55, 0.85); s.tick((b) => void g.position.set(260 + r * 150 - b.t * 13, side * 46 + 40 * (i % 3) - 30, -r * 210 * (side > 0 ? 1 : 0.35) - 120 + b.t * 8)); }
    s.drift(120, [2000, 800, 1200], 7, '#ffb0a0', [40, 0, 0]);
    s.cam([-620, -90, 760], [-540, -40, 700], [40, 30, -40], [20, 30, -40], 36);
  },
  forge: (s) => {
    s.light('#c8a0ff', 1.5, '#7a4ad8', '#4a1020', 1, [-0.4, 0.9, 0.5], { rim: '#ff8a4a', shade: '#2a0a6a', reach: 1200 });
    s.backdrop((c, w, h) => { paintSky(c, w, h, 'moon', ['#07040f', '#150a2c', '#2a1450', '#4a2272', '#6a3a90'], [0.1, -2.05, 1.9], 3); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#b89ad8'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; });
    const wheel = s.make('forgewheel', (k) => { k.torus(260, 26, '#3a2c5c', { n: 60 }).torus(260, 9, '#ff7a2e', { at: [0, 0, 24], glow: 1.7, n: 60 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.box(60, 40, 70, '#5a4a84', { at: [cos(a) * 280, sin(a) * 280, 0], rot: [0, 0, a] }); k.limb([0, 0, 0], [cos(a) * 250, sin(a) * 250, 0], 5, 3, '#c87aff', { glow: 1.4 }); } }, 120, 90, -260);
    // Every thread of the Pall is spun off this.
    const heart = new Sun(84, { pole: [0.1, 0.2, 1], needles: 14, reach: 2.6 });
    s.add(heart.root, 120, 90, -250);
    s.tick((b) => { heart.root.rotation.z = b.t * -0.2; heart.set(b.t, 0.75, 1); });
    s.glow('#ff6a2a', 1100, 0.22, 120, 90, -280, 0.05);
    for (let i = 0; i < 9; i++) s.make('forgetower', (k) => k.box(70, 400, 70, '#2c2148', { r: 6 }).box(74, 8, 74, '#ff7a3a', { at: [0, 90, 0], glow: 1.4 }).box(74, 8, 74, '#ff7a3a', { at: [0, 20, 0], glow: 1.4 }), (i - 4) * 170 + 60, -330 + (i % 3) * 60, -120 - (i % 2) * 160);
    s.tick((b) => void (wheel.rotation.z = b.t * 0.12));
    const ship = s.craft(orihime(), -420, -30, 220, 0.3, 0.8);
    s.tick((b) => void (ship.position.x = -470 + b.t * 9));
    s.drift(90, [1400, 800, 700], 7, '#ff9a5a', [0, 30, 0]);
    s.cam([-240, 40, 980], [-120, 60, 860], [40, 50, 0]);
  },
  forgeFall: (s, on) => {
    SETS.forge(s, on);
    s.puffs(16, (q) => [(q() - 0.5) * 820 + 100, 60 + (q() - 0.5) * 400, -140 + q() * 180], 120, '#fire', 50, 1.3);
    const flash = s.glow('#ffd0a0', 100, 0.8, 120, 90, -100);
    s.tick((b) => { flash.scale.setScalar(200 + b.k ** 2 * 3000); s.camera.position.x += sin(b.t * 60) * 6; });
  },
  sunrise: (s) => {
    s.light('#ffd890', 2.2, '#8fb0ff', '#6a5a9a', 1.15, [0.5, 0.45, -0.75], { rim: '#ffd89a', shade: '#2a3a8a', warm: '#ffe0a0' }).floor('#b4c4ea', 0, 9000);
    s.scene.fog = new THREE.Fog('#ffcf9a', 900, 3600);
    s.backdrop((c, w, h) => paintSky(c, w, h, 'dusk', ['#2a3a80', '#8a6ab0', '#f09a8a', '#ffcf8a', '#fff4d0'], [0.3, 0.1, -0.3], 5));
    const sun = new Sun(96, { needles: 0, pole: [0.8, -0.3, 0.4], look: { deep: '#ff9a3a', mid: '#ffb84a', hot: '#ffd878', core: '#fff4cc', cloth: '#6a3a5a' } });
    s.add(sun.root, 240, 250, -1500);
    // The cloth is coming away.
    s.tick((b) => sun.set(b.t, 1.5 - b.k * 0.7, 1.1));
    s.glow('#ffd070', 1700, 0.45, 240, 250, -1510, 0.03);
    s.add(prop('crane', 58, 0).root, -430, 0, -260, 0, 1.4);
    const KID = [['#d9a987', '#5a3020', '#c8483a'], ['#7c4a34', '#231a22', '#e0a83a'], ['#eec3a4', '#c9612e', '#3a8aa0'], ['#c08a66', '#2b2a33', '#7a5ab0']] as const;
    KID.forEach(([skin, hair, coat], i) => { const f = new Figure3({ look: { skin, hair, style: i % 2 ? 'crop' : 'swept', coat, trim: shade(coat, 0.3), eyes: '#4a3a2a' }, outfit: 'uniform', arm: 'none', size: 0.62 + (i % 2) * 0.08, scarf: shade(coat, 0.2), soft: true }); s.add(f.root, i * 74 - 130, 0, -40 + (i % 2) * 46, FRONT + (i - 1.5) * 0.35 + (i === 1 ? PI : 0)); s.tick((b, dt) => f.play(i % 2 ? 'cheer' : 'idle', 0, b.t + i, dt)); });
    s.drift(60, [1200, 500, 700], 8, '#fff0d0', [10, -10, 0], 200);
    s.cam([-150, 40, 560], [-60, 100, 600], [40, 90, -100], [60, 130, -100], 36);
  },
  desert: (s) => {
    s.light('#fff0c0', 2, '#c0a8f8', '#8a5a9a', 1.25, [-0.7, 0.8, 0.5], { rim: '#fff0c8', shade: '#5a2a8a', reach: 900 }).floor('#ecd8bc');
    s.backdrop((c, w, h) => { paintSky(c, w, h, 'dusk', ['#3a48b0', '#8a70cc', '#e49ac0', '#ffd0b0', '#fff2dc'], [0.8, 0.3, -0.25], 9); planet(c, w * 0.74, h * 0.3, h * 0.15, '#ffe0a0', { halo: '#fff0c0', light: -2 }); planet(c, w * 0.6, h * 0.2, h * 0.05, '#ff9a8a', { halo: '#ffb0a0' }); });
    for (let i = 0; i < 12; i++) s.add(prop('crystal', 60, i).root, (i - 6) * 130 + (i % 3) * 40, -6, -240 - (i % 4) * 130, i, 0.9 + (i % 3) * 0.5);
    for (let i = 0; i < 6; i++) s.make('dune', (k) => k.ball(300, 60, 160, '#f4e4c8'), (i - 3) * 330, -14, -420 - (i % 2) * 200);
    s.actor('juno', -110, 20, FRONT + 0.5, 'idle', { outfit: 'void', scarf: '#2ac0d8' });
    s.actor('reyes', 20, -30, FRONT - 0.1, 'idle', { outfit: 'coat', scarf: '#9a7aff' });
    s.actor('kaito', 150, 10, FRONT - 0.5, 'idle', { scarf: '#ff5a4a', arm: 'sabre' });
    s.drift(90, [1200, 500, 700], 7, '#fff8e0', [50, 4, 0], 180);
    s.cam([-130, 90, 540], [90, 110, 520], [0, 95, 0]);
  },
  choir: (s) => {
    s.light('#ffd0f8', 1.8, '#a07aff', '#2a1a8a', 1.25, [-0.4, 0.8, 0.7], { rim: '#ff9ae8', shade: '#3a0a8a', reach: 1400 }).backdrop(space('nebula'));
    const whale = s.craft(VESSELS.leviathan!(), 230, 60, -420, PI + 0.5, 3.2);
    const ship = s.craft(orihime(), -300, -70, 180, 0.2, 0.75);
    s.tick((b) => { whale.position.y = 60 + sin(b.t * 0.5) * 18; ship.position.x = -340 + b.t * 7; });
    s.drift(160, [1800, 900, 900], 10, '#ffb8f0', [-10, 14, 0]);
    s.cam([-160, -30, 980], [-60, 10, 900], [60, 30, -100]);
  },
  galaxy: (s) => {
    starry(s).backdrop((c, w, h) => paintSky(c, w, h, 'galaxy', ['#02020a', '#0a0c2c', '#6a94ff', '#ffb877', '#fff0d0'], [0.2, 0.04, 1.35, 0.35], 2));
    const ship = s.craft(orihime(), 0, 0, 0, 0.35, 0.55);
    s.tick((b) => void ship.position.set(-330 + b.t * 8, -110 + b.t * 2.5, 100));
    s.drift(80, [1800, 900, 700], 6, '#ffffff', [-12, 0, 0]);
    s.cam([0, 0, 900], [40, 10, 820], [0, 0, 0]);
  },
  crossing: (s) => {
    starry(s).backdrop((c, w, h) => paintSky(c, w, h, 'galaxy', ['#010108', '#06071e', '#6a94ff', '#ffb877', '#fff0d0'], [-1.5, -0.35, 1.7, 0.4], 1));
    const ship = s.craft(orihime(), 0, 0, 0, 0.15, 0.8);
    s.tick((b) => void ship.position.set(30 + b.t * 12, sin(b.t * 0.6) * 3, 0));
    s.glow('#ffd890', 240, 0.5, 70, 20, 6, 0.1);
    s.cam([-60, 40, 640], [160, 80, 1300], [60, 0, 0], [180, 0, 0]);
  },
  grave: (s) => {
    s.light('#ffb880', 1.9, '#c86a7a', '#4a1040', 1.1, [-0.6, 0.7, 0.6], { rim: '#ffb88a', shade: '#5a0a4a', reach: 1300 }).backdrop(space('storm'));
    const hulk = s.craft(VESSELS.carrion!(), 0, 0, 0, PI + 0.4, 2, { limp: true, thrust: 0 });
    s.tick((b) => { hulk.position.set(60, 60 - b.t * 9, -120); hulk.rotation.z = 0.24 + b.t * 0.012; });
    s.puffs(13, (q) => [(q() - 0.5) * 700 + 60, 60 + (q() - 0.3) * 150, 20 + q() * 110], 120, '#fire', 130, 2);
    s.puffs(12, (q) => [(q() - 0.5) * 1500, -300 + q() * 50, q() * 160], 190, '#a8505a', 24, 6);
    for (let i = 0; i < 9; i++) { const g = s.add(wreck(i + 3), 0, 0, 0, i, 0.5); s.tick((b) => { g.position.set((i - 4) * 150, 190 - ((b.t * (14 + i * 3) + i * 60) % 420), 60 + (i % 3) * 70); g.rotation.x = b.t * 0.4 + i; }); }
    s.cam([-220, 80, 940], [-120, 160, 1120], [40, 10, 0], [40, 0, 0]);
  },
  box: (s) => {
    s.light('#ffd890', 1.9, '#c88aa8', '#5a1a4a', 1.1, [-0.4, 0.9, 0.6], { rim: '#ffe0a0', shade: '#5a0a4a', reach: 700 }).floor('#7a3044');
    s.scene.background = new THREE.Color('#2a0f22');
    s.make('musicbox', (k) => { k.box(420, 150, 300, '#8a4a34', { at: [0, 75, 0], r: 10, gloss: 0.5 }); k.box(436, 14, 316, '#e0b04a', { at: [0, 150, 0], r: 4, gloss: 0.9 }); k.box(380, 6, 260, '#c8485e', { at: [0, 157, 0], r: 2 }); k.box(430, 260, 16, '#8a4a34', { at: [0, 280, -160], rot: [-0.24, 0, 0], r: 8, gloss: 0.5 }); k.box(380, 214, 18, '#e8d4b0', { at: [0, 280, -154], rot: [-0.24, 0, 0], r: 4 }); });
    const drum = s.make('drum', (k) => { k.tube(40, 40, 200, '#e0b04a', { rot: [0, 0, PI / 2], gloss: 1 }); const d = dice(2); for (let i = 0; i < 40; i++) { const a = d() * PI * 2; k.ball(3, 3, 3, '#fff0c0', { at: [(d() - 0.5) * 180, cos(a) * 41, sin(a) * 41], n: 6 }); } }, -40, 200, 30);
    const doll = s.beast(enemyBody('baron'), 110, 10, FRONT, 0.34);
    doll.position.y = 160;
    s.tick((b) => { drum.rotation.x = b.t; doll.rotation.y = FRONT + b.t * 0.8; });
    s.add(prop('spool', 58, 2).root, -330, 0, 120);
    s.add(prop('button', 62, 1).root, 330, 0, 150);
    s.glow('#ffc86a', 760, 0.5, 0, 230, 0, 0.06);
    s.actor('juno', -90, 260, PI / 2 + 0.3, 'idle', {}).root.scale.setScalar(0.62);
    s.actor('kaito', 0, 285, PI / 2, 'idle', {}).root.scale.setScalar(0.62);
    s.actor('pip', 84, 262, PI / 2 - 0.3, 'idle', {}).root.scale.setScalar(0.46);
    s.drift(50, [800, 500, 600], 6, '#ffe8b0', [0, 10, 0], 220);
    s.cam([-120, 170, 860], [20, 150, 700], [0, 128, 0], [0, 122, 0]);
  },
  derelict: (s) => {
    s.light('#8fc0f0', 1, '#3a6a98', '#0a1428', 0.8, [-0.6, 0.8, 0.4], { rim: '#6fe8ff', shade: '#0a1a4a', reach: 1200 }).backdrop((c, w, h) => paintSky(c, w, h, 'storm', ['#0c0a18', '#241426', '#48222c', '#7a3c34', '#b06a4a'], [1.3, 0.5, 0.4], 5));
    const hulk = s.craft(orihime(), 0, 0, 0, 0.4, 2, { limp: true, thrust: 0 });
    hulk.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial) o.material.color.set('#4a5a78'); });
    s.tick((b) => { hulk.rotation.z = 0.2 + sin(b.t * 0.3) * 0.02; hulk.position.x = b.t * 3; });
    for (let i = 0; i < 9; i++) { const g = s.add(wreck(i), (i - 4) * 180, ((i * 53) % 200) - 100, 140 - (i % 3) * 140, i, 0.6); s.tick((b) => void (g.rotation.y = i + b.t * 0.1)); }
    const cone = new THREE.Mesh(new THREE.ConeGeometry(170, 900, 40, 1, true).translate(0, -450, 0), new THREE.MeshBasicMaterial({ color: '#8fd8ff', transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    s.add(cone, -520, 420, 420);
    s.tick((b) => cone.rotation.set(-0.7, 0, 0.75 + sin(b.t * 0.5) * 0.12));
    s.drift(90, [1500, 800, 700], 6, '#a8d8ff', [6, 0, 0]);
    s.cam([-420, 20, 860], [-240, 60, 800], [-40, 10, 0], [20, 10, 0]);
  },
  vault: (s) => {
    s.light('#ffe0a8', 1.25, '#6ab0f0', '#1a3a8a', 0.95, [-0.3, 0.9, 0.6], { rim: '#fff0b0', shade: '#0a3a8a', reach: 1200 }).backdrop(space('comet'));
    for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2; const g = s.add(prop('crystal', 60, i).root, cos(a) * 640, sin(a) * 380, -300 - (i % 5) * 90, 0, 1.4 + (i % 3) * 0.5); g.rotation.z = a + PI / 2; }
    for (let i = 0; i < 26; i++) { const [x, y, z] = [((i * 211) % 1000) - 500, ((i * 97) % 520) - 260, -((i * 61) % 420)]; const l = s.make('lantern', (k) => k.lathe([[7, 0], [12, 10], [12, 24], [6, 34], [0, 36]], '#ffe0a0', { glow: 1.5 }), x, y, z); s.glow('#ffb850', 110, 0.32, x, y + 18, z, 0.1); s.tick((b) => void (l.position.y = y + sin(b.t + i) * 5)); }
    const ship = s.craft(orihime(), -100, -40, 80, 0.4, 0.8);
    s.tick((b) => void (ship.position.x = -140 + b.t * 8));
    s.cam([-140, 0, 900], [-40, 30, 780], [0, 0, -80]);
  },
  title: (s) => {
    starry(s).backdrop((c, w, h) => { paintSky(c, w, h, 'galaxy', ['#02020a', '#0a0c2c', '#6a94ff', '#ffb877', '#fff0d0'], [0.75, 0.32, 1.1, 0.35], 2); });
    const ship = s.craft(orihime(), 0, -40, 0, 0.5, 1.5, { thrust: 1 });
    s.tick((b) => { ship.position.y = -46 + sin(b.t * 0.7) * 5; ship.children[0]!.rotation.x = sin(b.t * 0.5) * 0.02; });
    s.drift(160, [2200, 1000, 900], 7, '#dfe8ff', [-90, 0, 40]);
    s.cam([20, 30, 800], [-50, 60, 730], [-100, 24, 0], [-112, 20, 0]);
    s.title = true;
  },
  reef: (s) => {
    s.light('#d8ffe0', 1.6, '#6ac8b8', '#0a3a4a', 1, [0.6, 0.7, 0.2], { rim: '#a8ffd8', shade: '#04304a', reach: 1500 }).backdrop(space('reef'));
    const dead = ['destroyer', 'carrier', 'picket', 'noctuary'] as const;
    for (let i = 0; i < 9; i++) {
      const g = s.craft(VESSELS[dead[i % 4]!]!(), (i - 4) * 210 + (i % 2) * 60, ((i * 71) % 330) - 190, -120 - (i % 4) * 260, i * 1.3, 0.8 + (i % 3) * 0.35, { limp: true, thrust: 0 });
      g.rotation.x = 0.5 * sin(i * 2.7);
      g.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial) o.material.color.set('#4a7a80'); });
      s.tick((b) => void (g.rotation.z = 0.35 * sin(i * 4) + b.t * 0.014));
    }
    for (let i = 0; i < 8; i++) { const g = s.add(wreck(i), (i - 4) * 170, ((i * 97) % 300) - 180, 160 - (i % 3) * 90, i, 0.6); s.tick((b) => void (g.rotation.y = i + b.t * 0.07)); }
    const ship = s.craft(orihime(), 0, 0, 0, 0.3, 0.85, { thrust: 0.4 });
    s.tick((b) => void ship.position.set(-150 + b.t * 8, -30, 120));
    s.drift(140, [1700, 900, 900], 7, '#a8ffe0', [-8, 5, 0]);
    s.cam([-260, 60, 940], [-80, 40, 820], [20, 0, 0]);
  },
  mess: (s) => {
    s.light('#ffd8a0', 1.7, '#8a9af0', '#4a2a5a', 1.1, [-0.2, 1, 0.5], { rim: '#ffe0b0', shade: '#2a1a6a', warm: '#ffd8a0' }).floor('#8a6a5a');
    s.scene.background = new THREE.Color('#241c3a');
    s.make('messroom', (k) => { k.box(1000, 330, 20, '#d8c8b0', { at: [0, 165, -230], r: 0 }); k.box(1000, 90, 24, '#6a7ab0', { at: [0, 45, -228], r: 0 }); for (const x of [-270, 0, 270]) { k.tube(52, 52, 12, '#e8b04a', { at: [x, 210, -218], rot: [PI / 2, 0, 0], gloss: 0.8 }).tube(43, 43, 14, '#0c1238', { at: [x, 210, -216], rot: [PI / 2, 0, 0], gloss: 1 }); for (let i = 0; i < 6; i++) k.ball(1.8, 1.8, 1, '#ffffff', { at: [x - 28 + i * 11, 196 + ((i * 17) % 30), -207], glow: 2, n: 6 }); } });
    s.make('messtable', (k) => { k.box(460, 9, 120, '#e8dcc8', { at: [0, 64, 0], r: 4 }); for (const x of [-180, 180]) k.box(16, 62, 80, '#7a84b0', { at: [x, 31, 0] }); for (const [x, c] of [[-150, '#ff7a5a'], [-40, '#ffb43a'], [70, '#5fc8d8'], [160, '#b08aff']] as const) k.tube(9, 11, 17, c, { at: [x, 77, 26] }).tube(20, 24, 4, '#ffffff', { at: [x + 34, 70, 10] }); });
    s.actor('mira', -170, -72, FRONT + 0.3);
    s.actor('kaito', -56, -80, FRONT + 0.1);
    s.actor('juno', 62, -80, FRONT - 0.15);
    s.actor('pip', 180, -66, FRONT - 0.4);
    s.make('lamp', (k) => k.tube(2, 2, 160, '#3a3a50', { at: [0, 90, 0] }).lathe([[46, -18], [30, 4], [8, 14], [0, 14]], '#e0503c').ball(14, 12, 14, '#fff0c0', { at: [0, -12, 0], glow: 2 }), 0, 262, 0);
    s.glow('#ffd890', 560, 0.6, 0, 240, 10);
    s.cam([-110, 140, 520], [-30, 130, 440], [0, 100, -30]);
  },
};

export function buildSet(art: ShotArt, on: CastId | undefined): FilmSet {
  const s = new FilmSet();
  SETS[art](s, on);
  // Let cloth and limbs settle before the first frame is seen.
  for (let i = 0; i < 24; i++) s.pose({ t: i * 0.01, k: 0, speaker: null, mouth: 0, blink: false }, 0.05);
  return s;
}
