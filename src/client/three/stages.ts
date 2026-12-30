import * as THREE from 'three';
import { listSignal, homeSignal, batteryLine, colony } from './armistice.ts';
import { eastLine, schoolTrain, platform } from './eastLine.ts';
import { parleyCourt } from './parley.ts';
import { departure, ferryGate, lastLaunch } from './upperGate.ts';
import { breakFree } from './throughLocks.ts';
import { seaLetter } from './southQuay.ts';
import { eclipse } from './eclipse.ts';
import { iceFerry } from './iceFerry.ts';
import { harborWatch, frostBell } from './lastFerry.ts';
import { schoolHeat } from './lowerSchool.ts';
import { aboard, hearsHer } from './voiceRail.ts';
import { threadCall, cutPower } from './command.ts';
import { bladeSalute } from './salute.ts';
import type { TwinStroke } from './swordplay.ts';
import { theOffer } from './offer.ts';
import type { CastId } from '../../story/cast.ts';
import type { Player } from '../../sim/types.ts';
import type { RecordBook } from '../../sim/rescue.ts';
import { sounding } from './soundings.ts';
import { departures } from './entrances.ts';
import { ending } from './afterglow.ts';
import type { ShotArt } from '../../story/scenes.ts';
import type { Mouth } from '../visemes.ts';
import { cosmos } from './orbit.ts';
import { twoSeats } from './boarding.ts';
import { shadow as approach, slipstream } from './convoy.ts';
import { forgeFall, whiteSun } from './cutThread.ts';
import { coreOpens } from './nightworks.ts';
import { expanse, milkyWay } from './universe.ts';
import type { Body3 } from './beasts.ts';
import { Figure3, person, seated, type Anim, type Feel, type FigureLook } from './people.ts';
import { prop } from './props.ts';
import { Lights, type Screen } from './screen.ts';
import { batchImpacts, Sparks } from './batches.ts';
import { video } from '../video.ts';
import { shaft } from './scenery.ts';
import { VESSELS, earthship, orihime, rock, wreck, type Craft3, type CraftState } from './ships.ts';
import * as war from './war.ts';
import * as rendezvous from './rendezvous.ts';
import { duel } from './duel.ts';
import * as jump from './folds.ts';
import { bridgeWatch } from './quarterdeck.ts';
import * as decks from './decks.ts';
import { Sun } from './heavens.ts';
import { redLine, overdrive, fireOrder, blindFlight } from './dawn.ts';
import { breakaway, ashFall, mountain } from './ember.ts';
import { fourthStar, kharisOrbit } from './splitLens.ts';
import { surge, reliefBand, lastOrders } from './watch.ts';
import * as shoals from './shoals.ts';
import * as vistas from './vistas.ts';
import * as loom from './loom.ts';
import * as firstLight from './firstLight.ts';
import * as solar from './solar.ts';
import { drawn, portraitLens, ray, type Card } from './cel.ts';
import { Skin, dice, glowSprite, glowTexture, part, rimLight, type Kit, type V3 } from './toon.ts';

const { PI, sin, cos, min, max, abs } = Math;

/** One moment of a shot, sampled on the same clock as the camera. */
export interface Beat {
  /** The viewer supplies this. Set builders also run in a worker without a window. */
  calm?: boolean;
  /** Position on the whole film for sets revisited across several cutaways. */
  score?: number;
  channel?: import('../../story/edit.ts').Transmission;
  /** Seconds into the shot. */
  t: number;
  /** Progress through the shot, 0..1. */
  k: number;
  speaker: CastId | null;
  /** Progress through the line, independent of the camera cut. */
  delivery?: number;
  /** What they are feeling as they say it. */
  feel?: Feel;
  mouth: number;
  lip?: Mouth;
  blink: boolean;
}

/** A film set: a place to put models, a camera on rails and a lighting mood. */
export class FilmSet {
  records?: RecordBook;
  districts=0;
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
  /** A close-up keeps its parent room alive until the last reverse angle. */
  location?: FilmSet;
  /** Room seen through the portrait lens. For a ship exterior this is its bridge. */
  portraitRoom?: FilmSet;
  /** Width of the photographed area at a unit height before letterboxing. */
  gate = 1.7;
  /** A second camera can feed a display on the set before the main
   * exposure. Its area must be outside the display camera's own frustum. */
  projection?: {camera: THREE.Camera; surface: THREE.WebGLRenderTarget};
  /** A shallow-focus insert at the start of the shot, on this same set. */
  insert?: { cut: number; side: 'before' | 'after'; subjects: THREE.Object3D[]; aperture?: number; lens?: ReturnType<typeof portraitLens> };
  /** The occupied chair is in the sharp foreground of a captain's close-up. */
  command?: THREE.Group;
  /** Who stands where, so a close-up can be filmed on this same set. */
  readonly cast = new Map<CastId, { f?: Figure3; o: Partial<FigureLook>; anim: Anim; comm?: boolean; room?: () => FilmSet }>();
  /** Everybody in the set, named, so it can be checked that none of them stands in anything. */
  readonly people: { name: string; f: Figure3; anim: Anim; free: boolean }[] = [];
  /** Changes of expression without a voice cue, e.g. a silent reply. */
  readonly reactions: [Figure3, Feel][] = [];
  prepareFaces(gl: THREE.WebGLRenderer): void {
    for (const { f } of this.people) f.prepareFace(gl);
    for (const [f, feel] of this.reactions) f.prepareFace(gl, feel);
  }
  mood: Parameters<FilmSet['light']> = ['#fff4e0', 2, '#a8b8ff', '#5a3a6a', 1.2, [-0.45, 1, 0.5]];
  /** Focus lines: from, for how long, how strong, dark or light. */
  private readonly lines: [number, number, number, number][] = [];
  private focus: V3 | null = null;
  rim = '#9fc4ff';
  private sky: THREE.Texture | null = null;
  private readonly jolts: [number, number][] = [];
  private readonly ticks: ((b: Beat, dt: number) => void)[] = [];
  private distanceView?: (camera: THREE.PerspectiveCamera, t: number) => void;
  private rail: [V3, V3, V3, V3] = [[0, 100, 500], [0, 100, 500], [0, 60, 0], [0, 60, 0]];
  private readonly skin = new Skin();
  sparks?: Sparks;
  private readonly fireballs: Card[] = [];
  private readonly muzzles: THREE.Group[] = [];
  private orderImpacts?: () => void;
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
  /** Frame the distant sky once from the middle of the camera rail. A cut
   * to another camera in this set still sees the planet in the same place. */
  distance(root: THREE.Group, update: (t: number, fov: number) => void): void {
    const eye = new THREE.Vector3(), target = new THREE.Vector3(), look = new THREE.Matrix4();
    const v = new THREE.Vector3();
    this.distanceView = (camera, t) => {
      const [a, b, c, d] = this.rail;
      eye.set(...a).lerp(v.set(...b), .56);
      target.set(...c).lerp(v.set(...d), .56);
      root.quaternion.setFromRotationMatrix(look.lookAt(eye, target, camera.up));
      root.position.copy(camera.position).lerp(eye, .4);
      update(t, camera.fov);
    };
  }
  light(sun: string, k: number, sky: string, ground: string, fill: number, dir: [number, number, number], o: { rim?: string; shade?: string; warm?: string; reach?: number } = {}): this {
    this.mood = [sun, k, sky, ground, fill, dir, o];
    this.lights.set(sun, k, sky, ground, fill, dir);
    this.lights.reach(o.reach ?? 700);
    this.lights.aim(0, 0);
    [this.rim, this.shade, this.warm] = [o.rim ?? sky, o.shade ?? this.shade, o.warm ?? this.warm];
    return this;
  }
  /** A live camera feed for a close-up made on another set. */
  feed(texture: THREE.Texture): void {
    this.sky = texture;
    this.scene.background = texture;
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
    this.own(m.geometry);
    m.receiveShadow = true;
    this.add(m, 0, y, 0);
    return this;
  }
  /** Cast member who talks when it is their line and breathes when it is not. */
  actor(id: CastId, x: number, z: number, turn = -PI / 2, anim: Anim = 'idle', o: Partial<FigureLook> = {}, y = 0, blades?: (t:number)=>TwinStroke): Figure3 {
    const f = person(id, o);
    this.add(f.root, x, y, z, turn);
    this.cast.set(id, { f, o, anim });
    this.people.push({ name: id, f, anim, free: anim === 'held' });
    const seed = x * 0.13 + z;
    this.tick((b, dt) => {
      const speaking = b.speaker === id;
      // Keep the caller at her post inside the projected screen, and
      // operators at their keyboards while they answer.
      const gesture = speaking && !seated(anim) && anim !== 'atEase' && anim !== 'brace' && !this.cast.get(id)?.comm;
      f.play(gesture ? 'talk' : anim, b.delivery ?? b.k, b.t + seed, dt, 0, speaking ? b.feel : 'calm', blades?.(b.t));
      const blink = speaking ? b.blink : (b.t + abs(seed) * .37 + 1.25) % 3.4 < .14;
      f.speak(speaking ? b.feel ?? 'calm' : f.restMood, speaking ? b.mouth : 0, blink, speaking ? b.lip : undefined);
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
    this.tick((b, dt) => { f.play(anim, 0, b.t + seed, dt, 0); f.setMood(`${f.restMood}:${(b.t + abs(seed) * 0.31) % 3.7 < 0.14 ? 'shut' : 'open'}`); });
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
    this.own(g);
    // Positions are immutable seeds. Wrap them on the GPU from the take's
    // absolute time, so seeking or rehearsing a shot gives the same flurry.
    const time = { value: 0 };
    const material = new THREE.PointsMaterial({ size, map: glowTexture('dot'), color, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    material.onBeforeCompile = shader => {
      shader.uniforms.driftTime = time;
      shader.uniforms.driftSpan = { value: new THREE.Vector3(...box) };
      shader.uniforms.driftOrigin = { value: new THREE.Vector3(-box[0]/2,y-box[1]/2,-box[2]/2) };
      shader.uniforms.driftSpeed = { value: new THREE.Vector3(...v) };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float driftTime;
          uniform vec3 driftSpan, driftOrigin, driftSpeed;`)
        .replace('#include <begin_vertex>', `
          vec3 transformed = driftOrigin + mod(position - driftOrigin + driftSpeed * driftTime, driftSpan);`);
    };
    const m = new THREE.Points(g, material);
    m.frustumCulled = false;
    this.scene.add(m);
    return this.tick(({t}) => { time.value = t; });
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
  flare(color: string, size: number, x: number, y: number, z: number, mount?: THREE.Object3D): (k: number) => void {
    const core = this.glow('#ffffff', 1, 2.4, x, y, z);
    const halo = this.glow(color, 1, 1.3, x, y, z);
    const smear = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('streak'), color: new THREE.Color(color).multiplyScalar(1.7), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.add(smear, x, y, z);
    mount?.add(core, halo, smear);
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
    const origin = this.add(new THREE.Group(), ...from);
    const direction = new THREE.Vector3(...to).sub(origin.position);
    const len = direction.length();
    origin.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction.normalize());
    return this.fire(origin, len, color, width, at, hold);
  }
  /** Train the ship's guns on the actual impact point, including any motion of the parent hull. */
  volley(ship: Craft3, to: V3, color: string, width: number, at: number, gun = 0): this {
    const target = new THREE.Vector3(...to);
    const turret = ship.battery?.[gun] ?? ship.battery?.[0];
    if (turret) {
      this.tick(({ t }) => { if (t >= at - .26 && t <= at + .65) turret.train(target); });
      for (const [i, bore] of turret.bores.entries()) this.fire(bore, target, color, width, at + i * .035, .18, .12);
    } else if (ship.spinal) this.fire(ship.spinal, target, color, width * 1.5, at, .22, .13);
    return this;
  }
  /** The live transform supplies the origin and axis. The gun may still train and elevate during charge. */
  fire(port: THREE.Object3D, range: number | THREE.Vector3, color: string, width: number, at: number, hold = .3, charge = 0): this {
    const origin = new THREE.Vector3();
    const distance = () => typeof range === 'number' ? range : port.getWorldPosition(origin).distanceTo(range);
    const length = distance();
    const mount = new THREE.Group();
    mount.name = 'salvo';
    this.muzzles.push(mount);
    mount.scale.setScalar(1 / port.getWorldScale(new THREE.Vector3()).x);
    port.add(mount);
    const g = new THREE.Group();
    mount.add(g);
    const skins = [0, PI / 2].map((r) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), ray(color, at + r));
      m.material.uniforms.uLong!.value = max(4, length / width / 2);
      m.rotation.x = r;
      g.add(m);
      const air = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.6).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ map: glowTexture('beam'), color: new THREE.Color(color).multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      air.material.forceSinglePass = true;
      air.rotation.x = r;
      g.add(air);
      this.own(m.geometry, air.geometry);
      return m.material;
    });
    const lit = this.flare(color, width * 1.5, 0, 0, 0, mount);
    return this.tick((b) => {
      const u = b.t - at;
      const fade = u > hold ? max(0, 1 - (u - hold) * 3) : 1;
      mount.visible = u >= -charge && fade > 0;
      if (!mount.visible) return;
      g.visible = u >= 0;
      lit(u >= 0 ? fade * (1 + max(0, 0.25 - u) * 3) : .34 * (1 + u / charge) ** 2);
      if (u < 0) return;
      for (const m of skins) m.uniforms.uT!.value = b.t;
      g.scale.set(min(1, u * 5 + 0.1) * distance(), width * fade * (.96 + sin(b.t * 51) * .04) + .01, width * fade + .01);
    });
  }
  /** For scenes with many lights or impacts. Call after placing the last one. */
  groupImpacts(): void {
    this.orderImpacts = batchImpacts(this, this.fireballs, this.muzzles);
  }
  /** One explosion: flash, shock ring, rolling fire, sparks. */
  blast(x: number, y: number, z: number, size: number, at: number): this {
    const d = dice(x * 3 + size + at);
    const flash = this.flare('#ffc070', size, x, y, z);
    const ring = this.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('ring'), color: '#ffd8a0', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })), x, y, z);
    const fire: { m: Card; v: V3; k: number; off: number }[] = Array.from({ length: 6 }, (_, i) => {
      const m = this.add(drawn('fire', d() * 40), x, y, z);
      this.fireballs.push(m);
      return { m, v: i ? [d() - 0.5, d() - 0.4, d() - 0.5] : [0, 0, 0], k: i ? 0.42 + d() * 0.4 : 0.95, off: i * 0.045 };
    });
    (this.sparks ??= new Sparks()).burst(x, y, z, size, at, d);
    let lit = true;
    return this.tick((b) => {
      const u = b.t - at;
      const active = u >= 0 && u < 1.5 + .225;
      if (!active && !lit) return;
      lit = active;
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
    const hit = calm || video.flash==='low' ? -1 : this.jolts.reduce((n, [at, f]) => (f >= 1.5 && st >= at && st < at + 0.125 ? Math.floor((st - at) * 24) : n), -1);
    u.uHit!.value = hit < 0 ? 0 : hit === 0 ? 1 : hit === 1 ? 2 : 0;
    u.uPunch!.value = calm ? 0 : this.jolts.reduce((n, [at, f]) => max(n, st >= at ? min(1.4, f * 0.6) * max(0, 1 - (st - at) * 3) : 0), 0);
    const ray = this.lines.find(([from, len]) => st >= from && st < from + len);
    u.uLines!.value = ray && !calm ? ray[2] * min(1, (ray[0] + ray[1] - st) * 6) : 0;
    u.uInk!.value = ray?.[3] ?? 0;
    const at = this.focus ? new THREE.Vector3(...this.focus).project(this.camera) : null;
    (u.uFocus!.value as THREE.Vector2).set(at ? at.x / 2 + 0.5 : 0.5, at ? at.y / 2 + 0.5 : 0.5);
  }
  /** Kick the camera at a moment; it settles by itself. 1.5 and up also flashes to ink. */
  jolt(at: number, force = 1): this {
    this.jolts.push([at, force]);
    return this;
  }
  /** Set-specific buffers, texture copies and instance batches. Baked parts
   * and the original painted textures belong to the shared model caches. */
  own(...items: { dispose(): void }[]): void {
    this.annex.push(() => { for (const item of items) item.dispose(); });
  }
  /** Releasing an entire fleet synchronously can consume the first frame
   * of the next shot. Each step owns a resource, never a partial material. */
  *release(): Generator<void> {
    for (const f of this.annex.splice(0)) {
      f();
      yield;
    }
    for (const { f } of this.people) {
      f.root.removeFromParent();
      f.dispose();
      yield;
    }
    // Materials on actors and instanced fleets are released by their owners.
    // Scenery, lights, ships and particle effects share materials within a shot.
    const materials = new Set<THREE.Material>();
    this.scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh || o instanceof THREE.BatchedMesh) return;
      if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line || o instanceof THREE.Sprite) {
        if (Array.isArray(o.material)) o.material.forEach((m) => materials.add(m));
        else materials.add(o.material);
      }
    });
    for (const mat of materials) {
      mat.dispose();
      yield;
    }
    this.lights.sun.shadow.dispose();
  }

  dispose(): void {
    const resources = this.release();
    while (!resources.next().done) { /* synchronous tools and one-off previews */ }
  }

  /** Move everything to this beat. `dt` is the time since the last drawing. */
  private readonly eyeLine = new THREE.Vector3();
  pose(b: Beat, dt: number): void {
    for (const f of this.ticks) f(b, dt);
    const voice = b.speaker && this.cast.get(b.speaker);
    if (!voice || !voice.f || voice.comm) return;
    voice.f.eyes(this.eyeLine);
    for (const actor of this.cast.values()) {
      if (actor === voice || actor.comm || actor.anim !== 'idle' && actor.anim !== 'atEase' && actor.anim !== 'brace') continue;
      actor.f?.follow(this.eyeLine);
    }
  }
  render(screen: Screen, t: number, st: number): void {
    const insert = this.insert;
    const { scene, camera } = this;
    if (this.projection) {
      const gl=screen.gl, previous=gl.getRenderTarget();
      try {
        gl.setRenderTarget(this.projection.surface);
        gl.render(scene,this.projection.camera);
      } finally { gl.setRenderTarget(previous); }
    }
    if (!insert || (st < insert.cut ? 'before' : 'after') !== insert.side) return screen.render(scene,camera,t);
    if (!insert.lens) {
      insert.lens = portraitLens(screen.gl,insert.aperture);
      this.own(insert.lens);
    }
    const backdrop=scene.background;
    const sharp = insert.subjects.filter(root=>root.visible);
    const hidden: THREE.Object3D[] = [];
    try {
      for (const root of sharp) root.visible=false;
      insert.lens.render(scene,camera);
      for (const root of sharp) root.visible=true;
      for (const o of scene.children) if (o.visible && o !== this.lights.root && !(o instanceof THREE.Light) && !insert.subjects.includes(o)) {
        hidden.push(o);
        o.visible=false;
      }
      scene.background=insert.lens.texture;
      screen.render(scene,camera,t);
    } finally {
      for (const root of sharp) root.visible=true;
      for (const root of hidden) root.visible=true;
      scene.background=backdrop;
    }
  }
  /** Put the camera where it belongs. `move` is the script's own nudge: x, y, zoom. */
  frame(k: number, move: readonly [number, number, number], aspect: number, t: number, calm = false): void {
    // Off quickly, then drifting: a camera with an operator behind it
    const e = 1 - (1 - k) ** 1.7;
    const mix = (a: V3, b: V3) => new THREE.Vector3(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e);
    const [eye, at] = [mix(this.rail[0], this.rail[1]), mix(this.rail[2], this.rail[3])];
    const d = eye.distanceTo(at);
    this.camera.position.copy(eye);
    this.camera.lookAt(at);
    this.camera.translateX(move[0] * d * 0.5 + sin(t * 0.7) * d * 0.002);
    this.camera.translateY(-move[1] * d * 0.5 + sin(t * 0.9 + 1) * d * 0.002);
    const kick = this.jolts.reduce((n, [at, f]) => n + (t >= at ? f * Math.exp((at - t) * 3.4) : 0), 0) * video.shake/100;
    if (!calm && kick > 0.002) {
      this.camera.translateX(sin(t * 71) * d * 0.012 * kick);
      this.camera.translateY(sin(t * 83 + 2) * d * 0.014 * kick);
      this.camera.rotateZ(sin(t * 59) * 0.012 * kick);
    }
    if (this.roll) this.camera.rotateZ(this.roll);
    // Narrow windows see the same width of set.
    this.camera.zoom = move[2] * min(1, aspect / this.gate) * (1 - (calm ? 0 : this.snap) * max(0, 1 - t / 0.22) ** 2);
    this.camera.updateProjectionMatrix();
    this.distanceView?.(this.camera, t);
    this.orderImpacts?.();
    if (this.sky) {
      const w = .93*min(1,aspect*9/16), h = .93*min(1,16/9/aspect);
      this.sky.repeat.set(w,h);
      this.sky.offset.set((1-w)/2,(1-h)/2);
    }
    rimLight.value.set(this.rim).multiplyScalar(0.6);
  }
}

// ---------------------------------------------------------------- shared pieces

const starry = (s: FilmSet) => s.light('#fff2dc', 2.1, '#8fa8ff', '#4a3a7a', 1.1, [-0.5, 0.8, 0.7], { rim: '#9fc4ff', shade: '#1a1a6a' });

type Build = (s: FilmSet, on: CastId | undefined, pilot?: Pick<Player, 'hero' | 'slot'>) => void;
export const SETS: Record<ShotArt, Build> = {
  eastLine, schoolTrain, platform, listSignal, homeSignal, batteryLine, colony,
  ...ending,
  ...departures,
  ...firstLight,
  ...solar,
  pursuit: rendezvous.pursuit,
  breach: rendezvous.breach,
  chargeLine: rendezvous.chargeLine,
  eject: rendezvous.eject,
  intercept: rendezvous.intercept,
  passage: (s) => rendezvous.crossing(s, false),
  transit: (s) => rendezvous.crossing(s, true),
  entry: rendezvous.entry,
  impact: rendezvous.impact,
  crater: (s) => rendezvous.contact(s, false),
  blades: (s) => rendezvous.contact(s, true),
  cockpit: (s, _, pilot) => duel(s, 'cockpit', pilot),
  evade: (s, _, pilot) => duel(s, 'evade', pilot),
  counterfire: (s, _, pilot) => duel(s, 'counterfire', pilot),
  deflect: (s, _, pilot) => duel(s, 'deflect', pilot),
  spindle: (s) => vistas.capsule(s, true),
  sunDim: vistas.sunDim,
  /** The Pall from close to, needles and all. */
  pall: (s) => {
    cosmos(s,'red');
    s.light('#ffb45a', 1.2, '#ff8a4a', '#2a0a2a', 0.9, [0, 0.4, 1], { rim: '#ff9a4a', shade: '#1c1250' });
    const sun = new Sun(210, { needles: 22, pole: [-0.72, 0.52, 0.46] });
    s.add(sun.root);
    sun.root.traverse((o) => { if (o instanceof THREE.Mesh) s.own(o.geometry); });
    s.tick((b) => sun.set(b.t + 6, 1.2 + b.k * 1.1, 1 - b.k * 0.2));
    s.cam([90, 130, 520], [-40, 30, 1240], [70, 60, 140], [0, 0, 0]);
  },
  earthIce: vistas.earthIce,
  harbor: rendezvous.approach,
  council: vistas.council,
  capsule: (s) => vistas.capsule(s),
  shipIce: vistas.shipIce,
  launch: vistas.launch,
  bridge: bridgeWatch,
  warBridge: (s) => decks.penelope(s),
  penelopeHit: (s) => decks.penelope(s, true),
  saturnLine: war.saturnLine,
  gunnery: war.gunnery,
  broadside: war.broadside,
  struck: war.struck,
  carrionFire: war.carrionFire,
  fleetDies: war.fleetDies,
  magpie: (s) => decks.magpie(s),
  magpieAfter: (s) => decks.magpie(s, true),
  gunOrder: (s) => decks.magpie(s, false, 'guns'),
  helm: (s) => decks.magpie(s, false, 'helm'),
  scramble: war.scramble,
  tether: war.tether,
  turnAway: war.turnAway,
  alone: war.alone,
  marsOrbit: vistas.marsOrbit,
  marsDrop: vistas.marsDrop,
  homeward: vistas.homeward,
  raid: vistas.raid,
  loom: loom.running,
  loomTest: loom.briefing,
  /** Faces are filmed by `cover.ts`, on the set they belong to. */
  closeup: () => {},
  flyby: vistas.flyby,
  cannon: (s) => {
    expanse(starry(s),'luna');
    const ship = orihime();
    s.craft(ship, -120, 0, 0, -0.62, 2.1, { power: 1, thrust: 0.4 });
    const eye = ship.spinal!.getWorldPosition(new THREE.Vector3());
    const { x, y, z } = eye;
    const orb = s.add(drawn('fire', 6, '#ffe0a0'), x, y, z);
    const star = s.flare('#ffb050', 150, x, y, z);
    const d = dice(4);
    const rays = Array.from({ length: 36 }, () => { const g = s.make('ray', (k) => k.limb([0, 0, 0], [46, 0, 0], 0.4, 1.8, '#ffe0a0', { glow: 2 })); return { g, a: d() * PI * 2, e: (d() - 0.5) * 2, off: d() }; });
    s.tick((b) => {
      ship.spinal!.getWorldPosition(eye);
      orb.position.copy(eye);
      // It boils but never cools: the drawing is held near its first tone
      orb.material.uniforms.uK!.value = 0.05 + 0.04 * sin(b.t * 9);
      orb.material.uniforms.uSeed!.value = 6 + (Math.floor(b.t * 12) % 5) * 0.35;
      orb.material.uniforms.uSize!.value = 16 + b.k * 74 + sin(b.t * 60) * 3;
      star(0.3 + b.k * 0.9 + sin(b.t * 47) * 0.05);
      rays.forEach((r) => { const u = (b.t * 1.5 + r.off) % 1; const q = (1 - u) * 380; const v = new THREE.Vector3(cos(r.a), sin(r.a), r.e).normalize(); r.g.position.copy(eye).addScaledVector(v, q); r.g.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), v.negate()); r.g.visible = u > 0.05 && r.off < 0.3 + b.k; });
    });
    s.jolt(3.2, 0.5).jolt(4.4, 0.8).rays(4.2, 3, 0.75, 0, [x, y, z]).cam([330, 10, 640], [240, 6, 470], [0, 30, 40], [40, 26, 80]);
  },
  fire: (s) => {
    expanse(starry(s),'luna');
    const ship = orihime();
    // The picket is gone. Strike the engine cradle and then the rock.
    const hull = s.craft(ship, -560, -10, 90, Math.atan2(240, 1160), 2.3, { power: 1, thrust: 0.3 });
    hull.rotation.z = Math.atan2(40, Math.hypot(240, 1160));
    const big = mountain(s,800,40,-192);
    const [GO, HIT, END] = [0.55, 0.8, 2.5];
    s.fire(ship.spinal!, 1930, '#ffa040', 185, GO, 3);
    s.tick((b) => {
      const u = b.t - HIT;
      big.visible = b.t < END + 0.1;
      big.position.x = 800 + (u > 0 ? sin(b.t * 80) * 7 : 0);
      big.rotation.x=.69+b.t*.083;
      hull.position.x=-560-34*(1-Math.exp(-max(0,b.t-GO)*2.68));
      hull.rotation.x=.017*sin(8*u)*max(0,1-abs(u-1.5)*.53);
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
  firstStitch: jump.firstStitch,
  stitch: jump.weave,
  throne: decks.throne,
  enemyBridge: (s) => decks.enemyBridge(s),
  enemyFleet: (s) => {
    s.light('#ffb08a', 1.9, '#8a5ac8', '#3a0a3a', 1.05, [0.6, 0.7, 0.6], { rim: '#ff8a6a', shade: '#4a0a4a', reach: 1500 });
    cosmos(s,'fire');
    const lead = s.craft(VESSELS.carrion!(), 0, 0, 0, PI + 0.55, 1.6, { power: 0.5 });
    s.tick((b) => void lead.position.set(60 - b.t * 13, sin(b.t * 0.6) * 5, b.t * 8));
    war.host(s, [{ rate: 'raider', n: 58, box: [6200, 1700, 4200], at: [900, 200, -3600], s: 1.7, turn: PI + 0.55 }, { rate: 'heavy', n: 22, box: [5600, 1500, 3400], at: [1200, 320, -4200], s: 1.8, turn: PI + 0.55 }, { rate: 'dart', n: 40, box: [3000, 900, 1800], at: [100, 60, -900], s: 1.5 }], { fire: 0, haze: '#2a0c22' });
    for (let i = 0; i < 10; i++) { const side = i % 2 ? 1 : -1; const r = Math.floor(i / 2) + 1; const g = s.craft((i % 3 ? VESSELS.destroyer : VESSELS.carrier)!(), 0, 0, 0, PI + 0.55, 0.85); s.tick((b) => void g.position.set(260 + r * 150 - b.t * 13, side * 46 + 40 * (i % 3) - 30, -r * 210 * (side > 0 ? 1 : 0.35) - 120 + b.t * 8)); }
    s.drift(120, [2000, 800, 1200], 7, '#ffb0a0', [40, 0, 0]);
    s.cam([-620, -90, 760], [-540, -40, 700], [40, 30, -40], [20, 30, -40], 36);
  },
  /** A foundry in Pluto's shadow: a scrap of the sun held in a cage, and the Pall drawn off it as thread. */
  theOffer,
  bladeSalute,parleyCourt,departure,ferryGate,breakFree,lastLaunch,
  forge: approach,
  twoSeats,
  slipstream,
  forgeFall, coreOpens, whiteSun,
  harborWatch,iceFerry,eclipse,
  frostBell,
  seaLetter,
  aboard,hearsHer,schoolHeat,
  threadCall,
  sunrise: (s,on) => vistas.sunrise(s,on==='adeyemi'),
  desert: vistas.desert,
  answer: s => sounding(s, true),
  silence: s => sounding(s, false),
  choir: (s) => {
    s.light('#ffd0f8', 1.8, '#a07aff', '#2a1a8a', 1.25, [-0.4, 0.8, 0.7], { rim: '#ff9ae8', shade: '#3a0a8a', reach: 1400 });
    expanse(s,'nebula');
    s.camera.near = 58;
    const whale = s.craft(VESSELS.leviathan!(), 221, 78, -420, PI + 0.53, 2.69);
    const ship = s.craft(orihime(), -165, -101, 90, 0.22, .9);
    s.tick((b) => { whale.position.y = 78 + sin(b.t * 0.5) * 18; ship.position.x = -183 + b.t * 7; });
    s.drift(160, [1800, 900, 900], 10, '#ffb8f0', [-10, 14, 0]);
    s.cam([-160, -46, 1110], [-80, 4, 940], [60, 10, -100]);
  },
  galaxy: (s) => {
    milkyWay(cosmos(starry(s)),.56,.48,.69,.35,.285);
    const ship = s.craft(orihime(), 0, 0, 0, 0.35, 0.55);
    s.tick((b) => void ship.position.set(-330 + b.t * 8, -110 + b.t * 2.5, 100));
    s.drift(80, [1800, 900, 700], 6, '#ffffff', [-12, 0, 0]);
    s.cam([0, 0, 900], [40, 10, 820], [0, 0, 0]);
  },
  crossing: (s) => {
    milkyWay(cosmos(starry(s)),.1,.66,.84,.4,.26);
    const ship = s.craft(orihime(), 0, 0, 0, 0.15, 0.8);
    s.tick((b) => void ship.position.set(30 + b.t * 12, sin(b.t * 0.6) * 3, 0));
    s.glow('#ffd890', 240, 0.5, 70, 20, 6, 0.1);
    s.cam([-60, 40, 640], [160, 80, 1300], [60, 0, 0], [180, 0, 0]);
  },
  grave: (s) => {
    s.light('#ffb880', 1.9, '#c86a7a', '#4a1040', 1.1, [-0.6, 0.7, 0.6], { rim: '#ffb88a', shade: '#5a0a4a', reach: 1300 });
    expanse(s,'storm');
    const hulk = s.craft(VESSELS.carrion!(), 0, 0, 0, PI + 0.4, 2, { limp: true, thrust: 0 });
    s.tick((b) => { hulk.position.set(60, 60 - b.t * 9, -120); hulk.rotation.z = 0.24 + b.t * 0.012; });
    s.puffs(22, (q) => [(q() - 0.5) * 760 + 60, (q() - 0.3) * 160, -60 + q() * 140], 170, '#fire', 130, 2);
    s.puffs(16, (q) => [(q() - 0.5) * 1000, -170 + q() * 60, q() * 200], 520, '#d88a6a', 30, 5);
    for (let i = 0; i < 9; i++) { const g = s.add(wreck(i + 3), 0, 0, 0, i, 0.5); s.tick((b) => { g.position.set((i - 4) * 150, 190 - ((b.t * (14 + i * 3) + i * 60) % 420), 60 + (i % 3) * 70); g.rotation.x = b.t * 0.4 + i; }); }
    s.cam([-220, 80, 940], [-120, 160, 1120], [40, 10, 0], [40, 0, 0]);
  },
  box: decks.box,
  derelict: (s) => {
    s.light('#8fc0f0', 1, '#3a6a98', '#0a1428', 0.8, [-0.6, 0.8, 0.4], { rim: '#6fe8ff', shade: '#0a1a4a', reach: 1200 });
    expanse(s,'derelict');
    const ship = earthship('derelict');
    const hulk = s.craft(ship, -39, 30, 0, -.34, 3.1, { limp: true, thrust: 0, aim: .38, lift: .06 });
    s.tick(({t}) => {
      hulk.rotation.set(.31, -.34 + .04 * sin(t * .22), -.113 + .03 * sin(t * .35));
      hulk.position.x = -39 + t * 1.8;
    });
    for (let i = 0; i < 9; i++) {
      const g = s.add(wreck(i), -660 + i * 88, -224 + i % 3 * 43, 140 - i % 3 * 140, i, .18 + i % 3 * .07);
      s.tick(({t}) => void (g.rotation.y = i + t * .1));
    }
    // The search drone works from the torn stern toward the bridge. The lamp
    // and pool of light track a point on the listing hull, even in close-up.
    const drone = s.make('survey lamp', (k) => {
      const rot: V3 = [PI / 2, 0, 0];
      k.box(18, 15, 23, '#e39742', { r: 2.6 });
      k.box(19, 16, 5, '#344360', { at: [0, 0, -6], r: 1 });
      k.tube(8, 6, 7, '#314460', { rot, at: [0, 0, 14] });
      k.tube(6, 6, 1, '#bceaff', { rot, at: [0, 0, 18], glow: 2 });
      k.limb([1, 6, -6], [1, 19, -9], .6, .35, '#b5c6d2');
      for (const side of [-1, 1]) {
        k.box(12, 4, 9, '#445471', { at: [side * 12, 0, 0], r: 1 });
        k.tube(5.4, 4.5, 18, '#e4ded8', { at: [side * 17, 0, -4], rot });
        k.tube(3.5, 4.4, 4, '#26314a', { at: [side * 17, 0, -14], rot });
        k.tube(3, 3, 1, '#6edfff', { at: [side * 17, 0, -16], rot, glow: 2 });
        k.box(2, 2, 8, side < 0 ? '#ff6454' : '#68ffd8', { at: [side * 21, 0, -1], glow: 1.3 });
      }
    });
    const beam = shaft(s, [0, 0, 0], [0, -300, 0], 6, 55, '#80ccff', .29);
    const lamp = s.glow('#9bdeff', 90, 1.45, 0, 0, 0);
    const target = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), dir = new THREE.Vector3();
    ship.skin.flash.value.setRGB(.32, .58, .76);
    s.tick(({ t }) => {
      const x = -51 + 38 * (1 - cos(t * .46));
      ship.root.localToWorld(target.set(x, 1 + 4 * sin(t * 1.3), 11.5));
      drone.position.set(-335 + 14 * t, -48 + 13 * sin(t * .64), 220 + 20 * cos(t * .53));
      drone.lookAt(target);
      dir.subVectors(target, drone.position).normalize();
      lamp.position.copy(drone.position).addScaledVector(dir, 20);
      beam.position.copy(lamp.position);
      beam.scale.y = lamp.position.distanceTo(target) / 300;
      beam.quaternion.setFromUnitVectors(down, dir);
      ship.skin.contact.value.set(target.x, target.y, target.z, 1 / (28 * 28));
    });
    s.drift(90, [1500, 800, 700], 6, '#a8d8ff', [6, 0, 0]);
    s.cam([-440, 54, 978], [-248, 80, 951], [-38, 48, 0], [12, 48, 0]);
  },
  vault: (s) => {
    s.light('#fff0c0', 1.7, '#8fd8ff', '#2a5a9a', 1.25, [-0.3, 0.9, 0.6], { rim: '#fff0b0', shade: '#0a3a8a', reach: 1200 });
    expanse(s,'comet');
    for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2; const g = s.add(prop('crystal', 60, i).root, cos(a) * 640, sin(a) * 380, -300 - (i % 5) * 90, 0, 1.4 + (i % 3) * 0.5); g.rotation.z = a + PI / 2; }
    for (let i = 0; i < 26; i++) { const [x, y, z] = [((i * 211) % 1000) - 500, ((i * 97) % 520) - 260, -((i * 61) % 420)]; const l = s.make('lantern', (k) => k.lathe([[7, 0], [12, 10], [12, 24], [6, 34], [0, 36]], '#ffe0a0', { glow: 1.5 }), x, y, z); s.glow('#ffd080', 130, 0.6, x, y + 18, z, 0.1); s.tick((b) => void (l.position.y = y + sin(b.t + i) * 5)); }
    const ship = s.craft(orihime(), -100, -40, 80, 0.4, 0.8);
    s.tick((b) => void (ship.position.x = -140 + b.t * 8));
    s.cam([-140, 0, 900], [-40, 30, 780], [0, 0, -80]);
  },
  title: (s) => {
    expanse(starry(s),'rim');
    const ship = s.craft(orihime(), 0, -40, 0, 0.5, 1.5, { thrust: 1 });
    s.tick((b) => { ship.position.y = -46 + sin(b.t * 0.7) * 5; ship.children[0]!.rotation.x = sin(b.t * 0.5) * 0.02; });
    s.drift(160, [2200, 1000, 900], 7, '#dfe8ff', [-90, 0, 40]);
    s.cam([130, 30, 780], [70, 60, 700], [0, 24, 0], [0, 20, 0]);
    s.title = true;
  },
  reef: shoals.reveal,
  missedFold: shoals.missedFold, surge, cutPower,
  blindStern: shoals.stern,
  tornDecks: shoals.crossSection,
  breakPort: shoals.breakPort,
  deadWatch: s=>shoals.wreckage(s,false),
  offWatch: s=>shoals.wreckage(s,true),
  reliefBand, lastOrders,
  fourthStar, kharisOrbit,
  breakaway, redLine, overdrive, fireOrder, blindFlight, ashFall,
  mess: decks.mess,
};

export const buildSet = (art: ShotArt, on: CastId | undefined, pilot?: Pick<Player, 'hero' | 'slot'>, records?: RecordBook, districts=0): FilmSet =>
  stageSet((s) => {
    s.records = records;
    s.districts = districts;
    SETS[art](s, on, pilot);
  });

export function stageSet(build: (s: FilmSet) => void): FilmSet {
  const s = new FilmSet();
  build(s);
  s.sparks?.install(s);
  // Let cloth and limbs settle before the first frame is seen.
  for (let i = 0; i < 24; i++) s.pose({ t: i * 0.01, k: 0, speaker: null, mouth: 0, blink: false }, 0.05);
  return s;
}
