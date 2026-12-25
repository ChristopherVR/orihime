import * as THREE from 'three';
import type { CastId } from '../../story/cast.ts';
import type { ShotArt } from '../../story/scenes.ts';
import { WORLDS, clouds, drawSky, galaxy, stars, wash } from '../art/sky.ts';
import { world } from '../art/worlds.ts';
import type { Body3 } from './beasts.ts';
import { Figure3, person, seated, type Anim, type Feel, type FigureLook } from './people.ts';
import { fitSky, skyTexture } from './place.ts';
import { prop } from './props.ts';
import { Lights, type Screen } from './screen.ts';
import { VESSELS, orihime, rock, wreck, type Craft3, type CraftState } from './ships.ts';
import * as war from './war.ts';
import * as jump from './folds.ts';
import * as decks from './decks.ts';
import { Sun } from './heavens.ts';
import * as vistas from './vistas.ts';
import { drawn, ray, type Card } from './cel.ts';
import { Skin, dice, glowSprite, glowTexture, part, rimLight, type Kit, type V3 } from './toon.ts';

const { PI, sin, cos, min, max, abs } = Math;

/** One moment of a shot. Models move on twos (12 drawings a second); the camera glides. */
export interface Beat {
  /** Seconds into the shot. */
  t: number;
  /** Progress through the shot, 0..1. */
  k: number;
  speaker: CastId | null;
  /** What they are feeling as they say it. */
  feel?: Feel;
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
  /** A stricken or shouting face is filmed crooked. */
  roll = 0;
  /** Crash in over the first few frames of the cut. */
  snap = 0;
  /** Light laid over the finished picture, 0..1. */
  para = 0.55;
  comm = 0;
  /** Who stands where, so a close-up can be filmed on this same set. */
  readonly cast = new Map<CastId, { f?: Figure3; o: Partial<FigureLook>; anim: Anim; comm?: boolean; room?: () => FilmSet }>();
  /** Everybody in the set, named, so it can be checked that none of them stands in anything. */
  readonly people: { name: string; f: Figure3; anim: Anim; free: boolean }[] = [];
  mood: Parameters<FilmSet['light']> = ['#fff4e0', 2, '#a8b8ff', '#5a3a6a', 1.2, [-0.45, 1, 0.5]];
  /** Focus lines: from, for how long, how strong, dark or light. */
  private readonly lines: [number, number, number, number][] = [];
  private focus: V3 | null = null;
  private rim = '#9fc4ff';
  private sky: THREE.Texture | null = null;
  private ownSky = false;
  private readonly jolts: [number, number][] = [];
  private readonly ticks: ((b: Beat, dt: number) => void)[] = [];
  private rail: [V3, V3, V3, V3] = [[0, 100, 500], [0, 100, 500], [0, 60, 0], [0, 60, 0]];
  private readonly skin = new Skin();
  readonly annex: (() => void)[] = [];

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
    this.mood = [sun, k, sky, ground, fill, dir, o];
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
      this.ownSky = true;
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
    const g = this.add(part(this.skin, `set:${key}`, build), x, y, z, turn, s);
    g.name = key;
    return g;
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
    this.cast.set(id, { f, o, anim });
    this.people.push({ name: id, f, anim, free: anim === 'held' });
    const seed = x * 0.13 + z;
    this.tick((b, dt) => {
      const speaking = b.speaker === id;
      f.play(speaking && !seated(anim) ? 'talk' : anim, 0, b.t + seed, dt, 0);
      f.setMood(`${speaking ? b.feel ?? 'calm' : 'calm'}:${speaking && b.mouth > 0.6 ? 'talk' : speaking && b.mouth > 0.25 ? 'oh' : (b.t + seed * 0.37) % 3.4 < 0.14 ? 'shut' : 'open'}`);
    });
    return f;
  }
  /** These people speak over this picture from inside another set: their close-ups are filmed there. */
  aboard(art: ShotArt, ids: CastId[]): this {
    let room: FilmSet | null = null;
    const get = () => (room ??= buildSet(art, undefined));
    for (const id of ids) this.cast.set(id, { o: {}, anim: 'idle', room: get });
    this.annex.push(() => room?.dispose());
    return this;
  }
  /** Somebody without a line: crew, guards, children. */
  extra(o: ConstructorParameters<typeof Figure3>[0], x: number, z: number, turn = -PI / 2, anim: Anim = 'idle', y = 0): Figure3 {
    const f = new Figure3(o);
    this.add(f.root, x, y, z, turn);
    this.people.push({ name: `extra ${this.people.length} at ${Math.round(x)},${Math.round(z)}`, f, anim, free: anim === 'held' });
    const seed = x * 0.17 + z * 0.3;
    this.tick((b, dt) => { f.play(anim, 0, b.t + seed, dt, 0); f.setMood(`calm:${(b.t + abs(seed) * 0.31) % 3.7 < 0.14 ? 'shut' : 'open'}`); });
    return f;
  }
  craft(c: Craft3, x: number, y: number, z: number, turn = 0, s = 1, state: Partial<CraftState> | ((b: Beat) => Partial<CraftState>) = {}): THREE.Group {
    const g = new THREE.Group();
    g.add(c.root);
    this.tick((b) => c.pose(b.t + x, { thrust: 0.9, power: 0, aim: 0, limp: false, ...(typeof state === 'function' ? state(b) : state) }));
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
    const fire = color === '#fire';
    const all = Array.from({ length: n }, (_, i) => {
      const m = drawn(fire ? 'fire' : 'cloud', d() * 40, fire ? '#ffffff' : color);
      this.scene.add(m);
      return { m, off: (i / n) * life + d() * 0.2, at: where(d), k: 0.6 + d() * 0.8 };
    });
    return this.tick((b) => all.forEach((q) => {
      const u = ((b.t + q.off) % life) / life;
      if (u < 0.06) q.at = where(d);
      q.m.position.set(q.at[0], q.at[1] + u * rise, q.at[2]);
      q.m.material.uniforms.uK!.value = u;
      q.m.material.uniforms.uSize!.value = size * q.k * 0.62 * (0.35 + 0.65 * (1 - (1 - u) ** 3));
    }));
  }

  /** A bright light in a wide lens: core, halo and a smear across the frame. Returns a dimmer, 0..1. */
  flare(color: string, size: number, x: number, y: number, z: number): (k: number) => void {
    const core = this.glow('#ffffff', 1, 2.4, x, y, z);
    const halo = this.glow(color, 1, 1.3, x, y, z);
    const smear = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('streak'), color: new THREE.Color(color).multiplyScalar(1.7), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.add(smear, x, y, z);
    const set = (k: number) => {
      core.visible = halo.visible = smear.visible = k > 0.01;
      core.scale.setScalar(size * 0.42 * k + 0.001);
      halo.scale.setScalar(size * 1.5 * k + 0.001);
      smear.scale.set(size * 6 * k + 0.001, size * 0.42 * k + 0.001, 1);
    };
    set(0);
    return set;
  }
  /** A bolt of main-gun fire: races out, holds, burns down to a thread. */
  beam(from: V3, to: V3, color: string, width: number, at: number, hold = 0.5): this {
    const g = new THREE.Group();
    const [a, z] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const len = a.distanceTo(z);
    const skins = [0, PI / 2].map((r) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), ray(color, at + r));
      m.material.uniforms.uLong!.value = max(4, len / width / 2);
      m.rotation.x = r;
      g.add(m);
      const air = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.6).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ map: glowTexture('beam'), color: new THREE.Color(color).multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      air.rotation.x = r;
      g.add(air);
      return m.material;
    });
    this.add(g, ...(from as [number, number, number]));
    g.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), z.sub(a).normalize());
    const lit = this.flare(color, width * 1.7, ...(from as [number, number, number]));
    return this.tick((b) => {
      const u = b.t - at;
      const fade = u > hold ? max(0, 1 - (u - hold) * 3) : 1;
      g.visible = u >= 0 && fade > 0;
      for (const m of skins) m.uniforms.uT!.value = b.t;
      g.scale.set(min(1, u * 5 + 0.1) * len, width * fade * (0.9 + sin(b.t * 90) * 0.1) + 0.01, width * fade + 0.01);
      lit(u >= 0 ? fade * (1 + max(0, 0.25 - u) * 3) : 0);
    });
  }
  /** One explosion: flash, shock ring, rolling fire, sparks. */
  blast(x: number, y: number, z: number, size: number, at: number): this {
    const d = dice(x * 3 + size + at);
    const flash = this.flare('#ffc070', size, x, y, z);
    const ring = this.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('ring'), color: '#ffd8a0', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })), x, y, z);
    const fire: { m: Card; v: V3; k: number; off: number }[] = Array.from({ length: 6 }, (_, i) => {
      const m = this.add(drawn('fire', d() * 40), x, y, z);
      return { m, v: i ? [d() - 0.5, d() - 0.4, d() - 0.5] : [0, 0, 0], k: i ? 0.42 + d() * 0.4 : 0.95, off: i * 0.045 };
    });
    const sparks = Array.from({ length: 14 }, () => ({ s: this.glow('#ffd890', 1, 2, x, y, z), v: [d() - 0.5, d() - 0.5, d() - 0.5] as V3, k: 0.6 + d() }));
    return this.tick((b) => {
      const u = b.t - at;
      flash(u < 0 ? 0 : max(0, 1.2 - u * 5));
      ring.visible = u >= 0 && u < 0.9;
      ring.scale.setScalar(size * (0.4 + max(0, u) ** 0.6 * 4));
      ring.material.opacity = max(0, 0.8 - u);
      for (const q of fire) {
        const w = (u - q.off) / 1.5;
        q.m.visible = w > 0 && w < 1;
        if (!q.m.visible) continue;
        const out = 1 - (1 - w) ** 3;
        q.m.position.set(x + q.v[0] * size * 1.7 * out, y + q.v[1] * size * 1.3 * out, z + q.v[2] * size * out);
        q.m.material.uniforms.uK!.value = w;
        q.m.material.uniforms.uSize!.value = size * q.k * (0.45 + 0.55 * (1 - (1 - min(1, w * 5)) ** 3) + w * 0.28);
      }
      for (const q of sparks) {
        q.s.visible = u > 0 && u < 1.1;
        q.s.position.set(x + q.v[0] * size * 5 * u * q.k, y + q.v[1] * size * 5 * u * q.k, z + q.v[2] * size * 4 * u);
        q.s.scale.setScalar(size * 0.1 * max(0, 1.1 - u) + 0.001);
      }
    });
  }
  /** Focus lines rushing in on whatever the camera is looking at, or on `at`. */
  rays(from: number, len: number, k = 1, ink = 0, at?: V3): this {
    this.lines.push([from, len, k, ink]);
    if (at) this.focus = at;
    return this;
  }
  /** What the lens does at this moment of the shot. */
  dress(screen: Screen, st: number, black: number, calm: boolean): void {
    const u = screen.finish.uniforms;
    (u.uShade!.value as THREE.Color).set(this.shade);
    (u.uSun!.value as THREE.Color).set(this.warm);
    u.uFade!.value = 0;
    u.uBlack!.value = black;
    u.uPara!.value = this.para;
    u.uComm!.value = this.comm;
    // The biggest hits are drawn: one frame in negative, one on bare paper.
    const hit = calm ? -1 : this.jolts.reduce((n, [at, f]) => (f >= 1.5 && st >= at && st < at + 0.125 ? Math.floor((st - at) * 24) : n), -1);
    u.uHit!.value = hit < 0 ? 0 : hit === 0 ? 1 : hit === 1 ? 2 : 0;
    u.uPunch!.value = this.jolts.reduce((n, [at, f]) => max(n, st >= at ? min(1.4, f * 0.6) * max(0, 1 - (st - at) * 3) : 0), 0);
    const ray = this.lines.find(([from, len]) => st >= from && st < from + len);
    u.uLines!.value = ray ? ray[2] * min(1, (ray[0] + ray[1] - st) * 6) : 0;
    u.uInk!.value = ray?.[3] ?? 0;
    const at = this.focus ? new THREE.Vector3(...this.focus).project(this.camera) : null;
    (u.uFocus!.value as THREE.Vector2).set(at ? at.x / 2 + 0.5 : 0.5, at ? at.y / 2 + 0.5 : 0.5);
  }
  /** Kick the camera at a moment; it settles by itself. 1.5 and up also flashes to ink. */
  jolt(at: number, force = 1): this {
    this.jolts.push([at, force]);
    return this;
  }
  /** Free what only this set used. Models and shared skies are kept for the next one. */
  dispose(): void {
    for (const f of this.annex) f();
    if (this.ownSky) this.sky?.dispose();
    this.lights.sun.shadow.map?.dispose();
  }

  /** Move everything to this beat. `dt` is the time since the last drawing. */
  pose(b: Beat, dt: number): void {
    for (const f of this.ticks) f(b, dt);
  }
  /** Put the camera where it belongs. `move` is the script's own nudge: x, y, zoom. */
  frame(k: number, move: readonly [number, number, number], aspect: number, t: number): void {
    // Off quickly, then drifting: a camera with an operator behind it
    const e = 1 - (1 - k) ** 1.7;
    const mix = (a: V3, b: V3) => new THREE.Vector3(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e);
    const [eye, at] = [mix(this.rail[0], this.rail[1]), mix(this.rail[2], this.rail[3])];
    const d = eye.distanceTo(at);
    this.camera.position.copy(eye);
    this.camera.lookAt(at);
    this.camera.translateX(move[0] * d * 0.5 + sin(t * 0.7) * d * 0.002);
    this.camera.translateY(-move[1] * d * 0.5 + sin(t * 0.9 + 1) * d * 0.002);
    const kick = this.jolts.reduce((n, [at, f]) => n + (t >= at ? f * Math.exp((at - t) * 3.4) : 0), 0);
    if (kick > 0.002) {
      this.camera.translateX(sin(t * 71) * d * 0.012 * kick);
      this.camera.translateY(sin(t * 83 + 2) * d * 0.014 * kick);
      this.camera.rotateZ(sin(t * 59) * 0.012 * kick);
    }
    if (this.roll) this.camera.rotateZ(this.roll);
    // Narrow windows see the same width of set.
    this.camera.zoom = move[2] * min(1, aspect / 1.7) * (1 - this.snap * max(0, 1 - t / 0.22) ** 2);
    this.camera.updateProjectionMatrix();
    if (this.sky) fitSky(this.sky, aspect, move[0] * 0.3 + (e - 0.5) * 0.025, 0);
    rimLight.value.set(this.rim).multiplyScalar(0.6);
  }
}

// ---------------------------------------------------------------- shared pieces

const space = (theme: 'reef' | 'luna' | 'storm' | 'nebula' | 'rim' | 'comet' | 'ship' = 'ship') => skyTexture(theme);
const starry = (s: FilmSet) => s.light('#fff2dc', 2.1, '#8fa8ff', '#4a3a7a', 1.1, [-0.5, 0.8, 0.7], { rim: '#9fc4ff', shade: '#1a1a6a' });

type Build = (s: FilmSet, on: CastId | undefined) => void;
export const SETS: Record<ShotArt, Build> = {
  sunDim: vistas.sunDim,
  /** The Pall from close to, needles and all. */
  pall: (s) => {
    s.backdrop((c, w, h) => { wash(c, w, h, ['#07040f', '#1c0a1a', '#0a0512']); stars(c, w, h, 520, 3); });
    s.light('#ffb45a', 1.2, '#ff8a4a', '#2a0a2a', 0.9, [0, 0.4, 1], { rim: '#ff9a4a', shade: '#1c1250' });
    const sun = new Sun(210, { needles: 22, pole: [-0.72, 0.52, 0.46] });
    s.add(sun.root);
    s.tick((b) => sun.set(b.t + 6, 1.2 + b.k * 1.1, 1 - b.k * 0.2));
    s.cam([90, 130, 520], [-40, 30, 1240], [70, 60, 140], [0, 0, 0]);
  },
  earthIce: vistas.earthIce,
  harbor: vistas.shipIce,
  council: vistas.council,
  capsule: vistas.capsule,
  shipIce: vistas.shipIce,
  launch: vistas.launch,
  bridge: decks.bridge,
  warBridge: decks.penelope,
  saturnLine: war.saturnLine,
  gunnery: war.gunnery,
  broadside: war.broadside,
  struck: war.struck,
  carrionFire: war.carrionFire,
  fleetDies: war.fleetDies,
  magpie: (s) => decks.magpie(s),
  magpieAfter: (s) => decks.magpie(s, true),
  scramble: war.scramble,
  tether: war.tether,
  turnAway: war.turnAway,
  alone: war.alone,
  marsOrbit: vistas.marsOrbit,
  homeward: vistas.homeward,
  raid: vistas.raid,
  loom: vistas.loomRoom,
  /** Faces are filmed by `cover.ts`, on the set they belong to. */
  closeup: () => {},
  flyby: vistas.flyby,
  cannon: (s) => {
    starry(s).backdrop(space('luna'));
    s.craft(orihime(), -120, 0, 0, -0.62, 2.1, { power: 1, thrust: 0.4 });
    const [x, y, z] = [61, 9, 129];
    const orb = s.add(drawn('fire', 6, '#ffe0a0'), x, y, z);
    const star = s.flare('#ffb050', 150, x, y, z);
    const d = dice(4);
    const rays = Array.from({ length: 36 }, () => { const g = s.make('ray', (k) => k.limb([0, 0, 0], [46, 0, 0], 0.4, 1.8, '#ffe0a0', { glow: 2 })); return { g, a: d() * PI * 2, e: (d() - 0.5) * 2, off: d() }; });
    s.tick((b) => {
      // It boils but never cools: the drawing is held near its first tone
      orb.material.uniforms.uK!.value = 0.05 + 0.04 * sin(b.t * 9);
      orb.material.uniforms.uSeed!.value = 6 + (Math.floor(b.t * 12) % 5) * 0.35;
      orb.material.uniforms.uSize!.value = 16 + b.k * 74 + sin(b.t * 60) * 3;
      star(0.3 + b.k * 0.9 + sin(b.t * 47) * 0.05);
      rays.forEach((r) => { const u = (b.t * 1.5 + r.off) % 1; const q = (1 - u) * 380; const v = new THREE.Vector3(cos(r.a), sin(r.a), r.e).normalize(); r.g.position.set(x + v.x * q, y + v.y * q, z + v.z * q); r.g.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), v.negate()); r.g.visible = u > 0.05 && r.off < 0.3 + b.k; });
    });
    s.jolt(3.2, 0.5).jolt(4.4, 0.8).rays(4.2, 3, 0.75, 0, [x, y, z]).cam([330, 10, 640], [240, 6, 470], [0, 30, 40], [40, 26, 80]);
  },
  fire: (s) => {
    starry(s).backdrop(space('luna'));
    s.craft(orihime(), -560, -10, 90, -0.06, 2.3, { power: 1, thrust: 0.3 });
    const big = s.add(rock(6, 230), 800, 40, -300);
    const foe = s.craft(VESSELS.picket!(), 600, 40, -150, PI, 2);
    const [GO, HIT, END] = [0.55, 0.8, 2.5];
    s.beam([-330, 2, 96], [1500, 60, -420], '#ffa040', 185, GO, 1.7);
    s.tick((b) => {
      const u = b.t - HIT;
      big.visible = b.t < END + 0.1;
      foe.visible = b.t < HIT + 0.7;
      big.position.x = 800 + (u > 0 ? sin(b.t * 80) * 7 : 0);
      foe.position.x = 600 + max(0, u) * 60;
      foe.rotation.z = max(0, u) * 0.3;
    });
    for (let i = 0; i < 7; i++) s.blast(590 + (i % 3) * 90, (i % 4) * 50 - 60, -90 + i * 12, 90 + (i % 3) * 40, HIT + i * 0.2);
    // Then the mountain itself
    s.blast(780, 40, -150, 470, END);
    for (let i = 0; i < 6; i++) s.blast(780 + cos(i * 1.05) * 300, 40 + sin(i * 1.05) * 230, -130, 210, END + 0.12 + i * 0.09);
    const d = dice(3);
    const bits = Array.from({ length: 26 }, (_, i) => ({ g: s.add(rock(i + 20, 26 + d() * 46), 0, 0, 0), v: new THREE.Vector3(d() - 0.62, d() - 0.5, d() - 0.25).multiplyScalar(560) }));
    s.tick((b) => bits.forEach((q) => { const u = b.t - END; q.g.visible = u > 0; q.g.position.set(760 + q.v.x * u, 40 + q.v.y * u, -160 + q.v.z * u); q.g.rotation.set(u, u * 2, 0); }));
    s.rays(HIT, 0.5, 0.9, 0, [640, 40, -150]).rays(END, 0.7, 0.9, 1, [780, 40, -200]).jolt(GO, 1.2).jolt(HIT, 1.8).jolt(END, 2.4);
    s.cam([-880, 170, 1000], [-560, 200, 1230], [20, 10, 0], [200, 20, 0], 40);
  },
  stitch: jump.weave,
  throne: decks.throne,
  enemyBridge: decks.enemyBridge,
  enemyFleet: (s) => {
    s.light('#ffb08a', 1.9, '#8a5ac8', '#3a0a3a', 1.05, [0.6, 0.7, 0.6], { rim: '#ff8a6a', shade: '#4a0a4a', reach: 1500 });
    s.backdrop((c, w, h) => { wash(c, w, h, ['#0c0414', '#3a1030', '#1a0820']); stars(c, w, h, 260, 4); clouds(c, w, h, ['#c83a4a', '#7a2a8a', '#ff8a5a'], 40, 9, 0.22, 0.35); });
    const lead = s.craft(VESSELS.carrion!(), 0, 0, 0, PI + 0.55, 1.6, { power: 0.5 });
    s.tick((b) => void lead.position.set(60 - b.t * 13, sin(b.t * 0.6) * 5, b.t * 8));
    war.host(s, [{ rate: 'raider', n: 58, box: [6200, 1700, 4200], at: [900, 200, -3600], s: 1.7, turn: PI + 0.55 }, { rate: 'heavy', n: 22, box: [5600, 1500, 3400], at: [1200, 320, -4200], s: 1.8, turn: PI + 0.55 }, { rate: 'dart', n: 40, box: [3000, 900, 1800], at: [100, 60, -900], s: 1.5 }], { fire: 0, haze: '#2a0c22' });
    for (let i = 0; i < 10; i++) { const side = i % 2 ? 1 : -1; const r = Math.floor(i / 2) + 1; const g = s.craft((i % 3 ? VESSELS.destroyer : VESSELS.carrier)!(), 0, 0, 0, PI + 0.55, 0.85); s.tick((b) => void g.position.set(260 + r * 150 - b.t * 13, side * 46 + 40 * (i % 3) - 30, -r * 210 * (side > 0 ? 1 : 0.35) - 120 + b.t * 8)); }
    s.drift(120, [2000, 800, 1200], 7, '#ffb0a0', [40, 0, 0]);
    s.cam([-620, -90, 760], [-540, -40, 700], [40, 30, -40], [20, 30, -40], 36);
  },
  /** A foundry in Pluto's shadow: a scrap of the sun held in a cage, and the Pall drawn off it as thread. */
  forge: (s) => {
    s.light('#ffb070', 2, '#6a4ad8', '#3a1020', 1, [0.25, 0.3, -0.2], { rim: '#ff9a5a', shade: '#1a0a4a', reach: 1900 });
    s.backdrop((c, w, h) => { wash(c, w, h, ['#04030c', '#160a2a', '#1e0c26']); stars(c, w, h, 420, 6); clouds(c, w, h, ['#7a2a2a', '#3a1a5a'], 22, 6, 0.2, 0.3); world(c, w * 0.5, h * 1.55, h * 1.02, { ...WORLDS.forge, light: -1.2, full: 0.3, detail: 1.8 }); });
    const IRON = '#3b3450';
    const cage = s.make('forgecage', (k) => {
      for (const [r, a] of [[300, 0], [274, 0.62], [250, -0.7]] as const) k.torus(r, 13, IRON, { rot: [0, a, 0], n: 90, gloss: 0.4 }).torus(r - 14, 3, '#ff9a4a', { rot: [0, a, 0], n: 90, glow: 1.7 });
      for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; k.box(26, 16, 38, i % 3 ? '#544a72' : '#7a4a3a', { at: [cos(a) * 304, sin(a) * 304, 0], rot: [0, 0, a], r: 3 }); if (i % 2) k.limb([cos(a) * 296, sin(a) * 296, 0], [cos(a) * 112, sin(a) * 112, 0], 4, 1.4, '#6a5f8a'); }
    }, 170, 110, -340);
    const orb = s.add(drawn('fire', 3, '#ffc070'), 170, 110, -340);
    orb.material.uniforms.uSize!.value = 118;
    s.tick((b) => { cage.rotation.y = 0.5 + b.t * 0.03; orb.material.uniforms.uK!.value = 0.06 + 0.03 * sin(b.t * 7); orb.material.uniforms.uSeed!.value = 3 + (Math.floor(b.t * 12) % 5) * 0.3; });
    s.glow('#ff8a3a', 1500, 0.75, 170, 110, -360, 0.05).position.z -= 40;
    // Thread, hot where it leaves the fire and black by the time it is wound
    const d = dice(12);
    s.make('forgethread', (k) => {
      for (let i = 0; i < 46; i++) { const y = -150 + d() * 40; const [x, z] = [-760 + d() * 420, -520 + d() * 420]; const mid: V3 = [170 + (x - 170) * 0.42, 110 + (y - 110) * 0.3 - 20 * d(), -340 + (z + 340) * 0.42]; k.limb([170 - 60 * d(), 70 + d() * 80, -330], mid, 1.5, 1.2, '#ff9a4a', { glow: 1.5 }); k.limb(mid, [x, y, z], 1.2, 1, '#14101f'); }
    });
    // Spindle towers, decks and gantries, with windows small enough to say how big it all is
    s.make('forgeworks', (k) => {
      for (let i = 0; i < 26; i++) {
        const [x, z] = [-1100 + (i % 13) * 185 + d() * 90, i < 13 ? -760 - d() * 300 : -330 + d() * 330];
        if (i >= 13 && x > -260 && x < 560) continue;
        const [w, top] = [34 + d() * 46, -120 + d() * (i < 13 ? 330 : 90)];
        k.stack([[-620, w * 1.3, w * 1.3, w * 1.3], [top - 130, w, w, w], [top - 124, w * 1.16, w * 1.16, w * 1.16], [top - 96, w * 1.16, w * 1.16, w * 1.16], [top - 90, w * 0.7, w * 0.7, w * 0.7], [top, w * 0.5, w * 0.5, w * 0.5]], i % 3 ? '#2b2542' : '#3a2c44', { at: [x, 0, z], n: 12 });
        k.limb([x, top, z], [x + 4, top + 60 + d() * 90, z], 2.4, 0.6, '#6a5f8a').ball(3, 3, 3, '#ff5a4a', { at: [x + 4, top + 66, z], glow: 2, n: 8 });
        for (let j = 0; j < 9; j++) k.box(3, 5, 3, j % 3 ? '#ffb45a' : '#ffe0a0', { at: [x + (d() - 0.5) * w * 1.1, top - 104 - Math.floor(d() * 12) * 17, z + w * 1.02], glow: 1.3, r: 0 });
        if (i % 2) k.box(210, 9, 16, '#3b3450', { at: [x + 90, top - 150, z + 6], r: 1 }).box(200, 1.6, 2, '#ff9a4a', { at: [x + 90, top - 143, z + 15], glow: 1.3, r: 0 });
      }
    });
    for (let i = 0; i < 5; i++) { const g = s.craft(VESSELS.carrier!(), 0, 0, 0, i % 2 ? PI : 0, 0.2); s.tick((b) => void g.position.set(-500 + i * 230 + (i % 2 ? -1 : 1) * b.t * 16, -30 + (i * 67) % 150, -170 - i * 60)); }
    s.drift(170, [2000, 900, 900], 5, '#ffa860', [14, 34, 0]);
    s.cam([-330, -70, 820], [-250, -40, 730], [90, 60, -260], [100, 74, -260], 46);
  },
  forgeFall: (s, on) => {
    SETS.forge(s, on);
    s.puffs(30, (q) => [(q() - 0.5) * 900 + 80, (q() - 0.4) * 520, -80 + q() * 180], 260, '#fire', 60, 1.1);
    const flash = s.glow('#ffe0b0', 100, 2, 120, 90, -100);
    s.tick((b) => { flash.scale.setScalar(200 + b.k ** 2 * 1300); s.camera.position.x += sin(b.t * 60) * 6; });
  },
  sunrise: vistas.sunrise,
  desert: vistas.desert,
  choir: (s) => {
    s.light('#ffd0f8', 1.8, '#a07aff', '#2a1a8a', 1.25, [-0.4, 0.8, 0.7], { rim: '#ff9ae8', shade: '#3a0a8a', reach: 1400 }).backdrop(space('nebula'));
    const whale = s.craft(VESSELS.leviathan!(), 230, 60, -420, PI + 0.5, 3.2);
    const ship = s.craft(orihime(), -300, -70, 180, 0.2, 0.75);
    s.tick((b) => { whale.position.y = 60 + sin(b.t * 0.5) * 18; ship.position.x = -340 + b.t * 7; });
    s.drift(160, [1800, 900, 900], 10, '#ffb8f0', [-10, 14, 0]);
    s.cam([-160, -30, 980], [-60, 10, 900], [60, 30, -100]);
  },
  galaxy: (s) => {
    starry(s).backdrop((c, w, h) => { wash(c, w, h, ['#02020a', '#070a24', '#02020a']); stars(c, w, h, 300, 21); galaxy(c, w * 0.56, h * 0.48, w * 0.36, -0.35, ['#ffd9b0', '#8fb8ff'], 11); });
    const ship = s.craft(orihime(), 0, 0, 0, 0.35, 0.55);
    s.tick((b) => void ship.position.set(-330 + b.t * 8, -110 + b.t * 2.5, 100));
    s.drift(80, [1800, 900, 700], 6, '#ffffff', [-12, 0, 0]);
    s.cam([0, 0, 900], [40, 10, 820], [0, 0, 0]);
  },
  crossing: (s) => {
    starry(s).backdrop((c, w, h) => { wash(c, w, h, ['#010108', '#04051a', '#010108']); galaxy(c, w * 0.1, h * 0.66, w * 0.44, -0.4, ['#ffd9b0', '#8fb8ff'], 11); stars(c, w * 0.5, h, 80, 2); });
    const ship = s.craft(orihime(), 0, 0, 0, 0.15, 0.8);
    s.tick((b) => void ship.position.set(30 + b.t * 12, sin(b.t * 0.6) * 3, 0));
    s.glow('#ffd890', 240, 0.5, 70, 20, 6, 0.1);
    s.cam([-60, 40, 640], [160, 80, 1300], [60, 0, 0], [180, 0, 0]);
  },
  grave: (s) => {
    s.light('#ffb880', 1.9, '#c86a7a', '#4a1040', 1.1, [-0.6, 0.7, 0.6], { rim: '#ffb88a', shade: '#5a0a4a', reach: 1300 }).backdrop(space('storm'));
    const hulk = s.craft(VESSELS.carrion!(), 0, 0, 0, PI + 0.4, 2, { limp: true, thrust: 0 });
    s.tick((b) => { hulk.position.set(60, 60 - b.t * 9, -120); hulk.rotation.z = 0.24 + b.t * 0.012; });
    s.puffs(22, (q) => [(q() - 0.5) * 760 + 60, (q() - 0.3) * 160, -60 + q() * 140], 170, '#fire', 130, 2);
    s.puffs(16, (q) => [(q() - 0.5) * 1000, -170 + q() * 60, q() * 200], 520, '#d88a6a', 30, 5);
    for (let i = 0; i < 9; i++) { const g = s.add(wreck(i + 3), 0, 0, 0, i, 0.5); s.tick((b) => { g.position.set((i - 4) * 150, 190 - ((b.t * (14 + i * 3) + i * 60) % 420), 60 + (i % 3) * 70); g.rotation.x = b.t * 0.4 + i; }); }
    s.cam([-220, 80, 940], [-120, 160, 1120], [40, 10, 0], [40, 0, 0]);
  },
  box: decks.box,
  derelict: (s) => {
    s.light('#8fc0f0', 1, '#3a6a98', '#0a1428', 0.8, [-0.6, 0.8, 0.4], { rim: '#6fe8ff', shade: '#0a1a4a', reach: 1200 }).backdrop((c, w, h) => { wash(c, w, h, ['#140a1c', '#5a2a34', '#2a1428']); clouds(c, w, h, ['#c86a4a', '#3a1a30', '#ffa070'], 60, 12, 0.2, 0.2); });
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
    s.light('#fff0c0', 1.7, '#8fd8ff', '#2a5a9a', 1.25, [-0.3, 0.9, 0.6], { rim: '#fff0b0', shade: '#0a3a8a', reach: 1200 }).backdrop(space('comet'));
    for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2; const g = s.add(prop('crystal', 60, i).root, cos(a) * 640, sin(a) * 380, -300 - (i % 5) * 90, 0, 1.4 + (i % 3) * 0.5); g.rotation.z = a + PI / 2; }
    for (let i = 0; i < 26; i++) { const [x, y, z] = [((i * 211) % 1000) - 500, ((i * 97) % 520) - 260, -((i * 61) % 420)]; const l = s.make('lantern', (k) => k.lathe([[7, 0], [12, 10], [12, 24], [6, 34], [0, 36]], '#ffe0a0', { glow: 1.5 }), x, y, z); s.glow('#ffd080', 130, 0.6, x, y + 18, z, 0.1); s.tick((b) => void (l.position.y = y + sin(b.t + i) * 5)); }
    const ship = s.craft(orihime(), -100, -40, 80, 0.4, 0.8);
    s.tick((b) => void (ship.position.x = -140 + b.t * 8));
    s.cam([-140, 0, 900], [-40, 30, 780], [0, 0, -80]);
  },
  title: (s) => {
    starry(s).backdrop((c, w, h) => { drawSky(c, w, h, 'rim'); });
    const ship = s.craft(orihime(), 0, -40, 0, 0.5, 1.5, { thrust: 1 });
    s.tick((b) => { ship.position.y = -46 + sin(b.t * 0.7) * 5; ship.children[0]!.rotation.x = sin(b.t * 0.5) * 0.02; });
    s.drift(160, [2200, 1000, 900], 7, '#dfe8ff', [-90, 0, 40]);
    s.cam([130, 30, 780], [70, 60, 700], [0, 24, 0], [0, 20, 0]);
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
  mess: decks.mess,
};

export const buildSet = (art: ShotArt, on: CastId | undefined): FilmSet => stageSet((s) => SETS[art](s, on));

export function stageSet(build: (s: FilmSet) => void): FilmSet {
  const s = new FilmSet();
  build(s);
  // Let cloth and limbs settle before the first frame is seen.
  for (let i = 0; i < 24; i++) s.pose({ t: i * 0.01, k: 0, speaker: null, mouth: 0, blink: false }, 0.05);
  return s;
}
