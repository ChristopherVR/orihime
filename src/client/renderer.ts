import { Application, Container, Graphics, Sprite, Text } from 'pixi.js';
import { LINT, PLAYER, swingOf } from '../sim/data.ts';
import { BARON_MOVES } from '../sim/enemies/baron.ts';
import { TAU, clamp, lerp } from '../sim/math.ts';
import type { GameEvent, Player } from '../sim/types.ts';
import { ZONE, tautThreads } from '../sim/world.ts';
import type { EnemyView } from '../net/protocol.ts';
import { BARON_FRAMES, drawBaron, type BaronAnim } from './art/baron.ts';
import { cel, type Cel } from './art/cels.ts';
import { GROUND, SQUASH, TABLE, drawGround } from './art/ground.ts';
import { HERO_FRAMES, SLOT_COLORS, drawHero, type HeroAnim } from './art/hero.ts';
import { FX_FRAMES, LINT_FRAMES, drawFx, drawLint, drawPin, drawProp, drawThrownNeedle, type FxKind, type LintAnim } from './art/props.ts';
import { createFilm } from './film.ts';
import type { View } from './session.ts';

const INK = 0x1d1410;
const CREAM = 0xfff3d2;
const PINK = 0xff7fb0;

/** Pick the drawing for a looping action: `hold` is ticks per drawing (5 = "on twos"). */
const loop = (t: number, hold: number, n: number) => Math.floor(t / hold) % n;
/** Pick the drawing for a one-shot spread over `ticks`. */
const once = (t: number, ticks: number, n: number) => clamp(Math.floor((t / ticks) * n), 0, n - 1);

function heroCel(p: Player, clock: number, back: boolean): Cel {
  let anim: HeroAnim = 'idle';
  let i = 0;
  const n = (a: HeroAnim) => HERO_FRAMES[a];
  switch (p.state) {
    case 'free':
      anim = p.moving ? 'run' : 'idle';
      i = p.moving ? loop(clock, 4, n('run')) : loop(clock + p.id * 11, 6, n('idle'));
      break;
    case 'attack':
    case 'heavy': {
      const s = swingOf(p);
      anim = p.state === 'heavy' ? 'heavy' : p.hero === 'bobbin' ? (`attack${p.combo}` as HeroAnim) : p.combo === 0 ? 'attack0' : 'attack1';
      const wind = anim === 'heavy' ? 4 : 2;
      const hit = anim === 'heavy' ? 1 : 2;
      if (p.t < s.windup) i = once(p.t, s.windup, wind);
      // Hold the strike drawing a little into recovery: impact reads better than follow-through.
      else if (p.t < s.windup + s.active + 5) i = wind + once(p.t - s.windup, s.active + 5, hit);
      else i = wind + hit + once(p.t - s.windup - s.active - 5, Math.max(1, s.recover - 5), 2);
      break;
    }
    case 'dodge': anim = 'dodge'; i = once(p.t, PLAYER.dodge.ticks, n('dodge')); break;
    case 'parry': anim = 'parry'; i = once(p.t, PLAYER.parry.ticks, n('parry')); break;
    case 'heal': anim = 'heal'; i = once(p.t, PLAYER.heal.ticks, n('heal')); break;
    case 'special': anim = 'special'; i = once(p.t, PLAYER.special.ticks, n('special')); break;
    case 'thread': anim = 'thread'; i = loop(clock, 5, n('thread')); break;
    case 'hurt': anim = 'hurt'; i = once(p.t, PLAYER.hurt.ticks, n('hurt')); break;
    case 'down': anim = 'down'; i = loop(clock, 7, n('down')); break;
    case 'dead': anim = 'dead'; break;
  }
  return cel(`hero:${p.hero}:${p.slot}:${back ? 'b' : 'f'}:${anim}:${i}`, { l: -170, t: -230, r: 190, b: 60 }, 1.6, (c) =>
    drawHero(c, p.hero, p.slot, anim, i, back));
}

function baronCel(e: EnemyView, clock: number): Cel {
  let anim: BaronAnim = 'stalk';
  let i = 0;
  const m = BARON_MOVES[e.move];
  switch (e.state) {
    case 'sleep': anim = 'sleep'; i = loop(clock, 9, 8); break;
    case 'wake': anim = 'wake'; i = once(e.t, 100, 8); break;
    case 'stalk': anim = 'stalk'; i = loop(clock, 6, 8); break;
    case 'windup': anim = `${e.move}_w` as BaronAnim; i = once(e.t, m?.windup ?? 30, BARON_FRAMES[anim]); break;
    case 'active':
      anim = `${e.move}_a` as BaronAnim;
      i = e.move === 'roll' || e.move === 'burst' ? loop(e.t, 4, BARON_FRAMES[anim]) : once(e.t, m?.active ?? 10, BARON_FRAMES[anim]);
      break;
    case 'recover':
      // Hang on the final attack drawing for a beat before sagging.
      if (e.t < 12 && e.move !== 'burst') { anim = `${e.move}_a` as BaronAnim; i = e.move === 'roll' ? 0 : BARON_FRAMES[anim] - 1; }
      else { anim = 'recover'; i = loop(e.t, 8, 6); }
      break;
    case 'stagger': anim = 'stagger'; i = loop(e.t, 6, 8); break;
    case 'roar': anim = 'roar'; i = e.t < 20 ? 0 : 1 + loop(e.t, 4, 5); break;
    case 'dead': anim = 'dead'; break;
  }
  return cel(`baron:${e.phase}:${anim}:${i}`, { l: -330, t: -430, r: 370, b: 60 }, 1.25, (c) => drawBaron(c, anim, i, e.phase));
}

function lintCel(e: EnemyView, clock: number): Cel {
  const anim: LintAnim = ({ sleep: 'sleep', stalk: 'hop', windup: 'windup', active: 'leap', recover: 'recover', stagger: 'stagger' } as Record<string, LintAnim>)[e.state] ?? 'sleep';
  const i = anim === 'windup' ? once(e.t, LINT.windup, 3) : loop(clock + e.id * 7, 5, LINT_FRAMES[anim]);
  return cel(`lint:${anim}:${i}`, { l: -60, t: -130, r: 60, b: 20 }, 1.6, (c) => drawLint(c, anim, i));
}

interface Actor {
  sprite: Sprite;
  flip: number;
  back: boolean;
  flash: number;
  label?: Text;
}
interface Fx {
  kind: FxKind;
  x: number;
  y: number;
  t: number;
  hold: number;
  scale: number;
  sprite: Sprite;
}
interface Smear {
  x: number;
  y: number;
  a: number;
  range: number;
  half: number;
  big: boolean;
  t: number;
  color: number;
}

export class Renderer {
  readonly app = new Application();
  private readonly world = new Container();
  private readonly floor = new Graphics();
  private readonly things = new Container();
  private readonly air = new Graphics();
  private readonly sparks = new Container();
  private readonly film = createFilm();
  private readonly actors = new Map<string, Actor>();
  private readonly seen = new Set<string>();
  private readonly cam = { x: ZONE.lamp.x, y: ZONE.lamp.y - 100, zoom: 1, ready: false };
  private fx: Fx[] = [];
  private smears: Smear[] = [];
  private shake = 0;
  private clock = 0;

  async init(host: HTMLElement): Promise<void> {
    await this.app.init({
      resizeTo: window, background: TABLE, preference: 'webgl', antialias: true,
      autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoStart: false,
    });
    host.append(this.app.canvas);
    await Promise.all([document.fonts.load('44px Ranchers'), document.fonts.load('44px Limelight')]);
    const ground = cel('ground', GROUND, 1.25, (c) => drawGround(c, ZONE));
    const g = new Sprite(ground.texture);
    g.position.set(GROUND.l, GROUND.t);
    g.scale.set(ground.scale);
    this.things.sortableChildren = true;
    // The film filter only sees what is drawn, so the endless tabletop has to be drawn too.
    const table = new Graphics().rect(-6000, -6000, 12000, 12000).fill(TABLE);
    this.world.addChild(table, g, this.floor, this.things, this.air, this.sparks);
    this.app.stage.addChild(this.world);
    this.app.stage.filters = [this.film.filter];
    this.app.stage.filterArea = this.app.screen;
  }

  /** Where a floor point lands on the page, for mouse aiming. */
  toScreen(x: number, y: number): { x: number; y: number } {
    const { width, height } = this.app.screen;
    return { x: width / 2 + (x - this.cam.x) * this.cam.zoom, y: height / 2 + (y * SQUASH - this.cam.y) * this.cam.zoom };
  }

  private spark(kind: FxKind, x: number, y: number, scale = 1, hold = 3): void {
    const sprite = new Sprite();
    this.sparks.addChild(sprite);
    this.fx.push({ kind, x, y, t: 0, hold, scale, sprite });
  }

  react(e: GameEvent, view: View): void {
    const colorOf = (who: number) => Number(`0x${SLOT_COLORS[view.players.find((p) => p.id === who)?.slot ?? 0]!.slice(1)}`);
    const y = 'y' in e ? e.y * SQUASH : 0;
    const flash = (key: string) => {
      const a = this.actors.get(key);
      if (a) a.flash = 6;
    };
    switch (e.e) {
      case 'swing': this.smears.push({ ...e, t: 0, color: colorOf(e.who) }); break;
      case 'hit': {
        const big = view.enemies.find((o) => o.id === e.id)?.kind === 'baron';
        const spread = big ? 60 : 14;
        this.spark('pow', e.x + (Math.random() - 0.5) * spread, y - (big ? 90 : 30) + (Math.random() - 0.5) * spread, e.big ? 1.25 : 0.7);
        flash(`e${e.id}`);
        this.shake = Math.max(this.shake, e.big ? 7 : 2.5);
        break;
      }
      case 'ouch':
        this.spark('pow', e.x, y - 60, 0.9);
        flash(`p${e.who}`);
        this.shake = Math.max(this.shake, 9);
        this.film.uniforms.uPunch = 0.6;
        break;
      case 'parry':
        this.spark('spark', e.x, y - 80, 1.5, 4);
        for (let i = 0; i < 5; i++) this.spark('star', e.x + Math.cos(i * 1.26) * 58, y - 80 + Math.sin(i * 1.26) * 44, 0.8, 4);
        this.shake = Math.max(this.shake, 5);
        break;
      case 'evade': this.spark('star', e.x, y - 90, 0.6); break;
      case 'dodge': this.spark('puff', e.x, y - 6, 0.55); break;
      case 'heal': case 'revived': case 'levelup':
        for (let i = 0; i < 7; i++) this.spark('star', e.x + Math.cos(i * 0.9) * 44, y - 20 - i * 17, 0.8, 5);
        break;
      case 'poof': this.spark('puff', e.x, y - 30, 1.5, 4); break;
      case 'down': this.spark('puff', e.x, y - 20, 1); break;
      case 'slam':
        this.shake = 20;
        this.film.uniforms.uPunch = 1;
        for (let i = 0; i < 10; i++) this.spark('puff', e.x + Math.cos(i * 0.63) * 135, y + Math.sin(i * 0.63) * 95, 1.1, 4);
        break;
      case 'bonk': case 'break':
        this.shake = Math.max(this.shake, 14);
        this.film.uniforms.uPunch = 0.8;
        this.spark('pow', e.x, y - 120, 2.4, 5);
        break;
      case 'roar': this.shake = 24; this.film.uniforms.uPunch = 1; break;
      case 'pins': this.spark('puff', e.x, y - 110, 1.1); break;
      case 'snare': this.spark('spark', e.x, y - 40, 1); break;
      case 'pickup': this.spark('star', e.x, y - 20, 1.2, 5); break;
      default: break;
    }
  }

  private actor(key: string, c: Cel, x: number, y: number, lift = 0): Actor {
    let a = this.actors.get(key);
    if (!a) {
      a = { sprite: new Sprite(), flip: 1, back: false, flash: 0 };
      this.actors.set(key, a);
      this.things.addChild(a.sprite);
    }
    this.seen.add(key);
    a.sprite.texture = c.texture;
    a.sprite.anchor.set(c.anchor.x, c.anchor.y);
    a.sprite.scale.set(c.scale * a.flip, c.scale);
    a.sprite.position.set(x, y * SQUASH - lift);
    a.sprite.zIndex = y;
    a.sprite.alpha = 1;
    a.sprite.rotation = 0;
    a.sprite.tint = 0xffffff;
    return a;
  }

  private shadow(x: number, y: number, r: number, alpha = 0.3): void {
    this.floor.ellipse(x, y * SQUASH, r, r * 0.42).fill({ color: 0x2a1018, alpha });
  }

  private slice(x: number, y: number, a: number, range: number, half: number, color: number, alpha: number, rim: number): void {
    const pts: number[] = half < 3 ? [x, y * SQUASH] : [];
    for (let i = 0; i <= 20; i++) {
      const q = a - half + (i / 20) * half * 2;
      pts.push(x + Math.cos(q) * range, (y + Math.sin(q) * range) * SQUASH);
    }
    this.floor.poly(pts).fill({ color, alpha }).stroke({ color: INK, alpha: rim, width: 5, join: 'round' });
  }

  private frameCamera(view: View, mine: number[], dt: number): void {
    const own = view.players.filter((p) => mine.includes(p.id) && p.state !== 'dead');
    const focus = own.length ? own : view.players.filter((p) => p.state !== 'dead');
    if (focus.length) {
      const boss = view.fight === 'active' ? view.enemies.find((e) => e.kind === 'baron') : undefined;
      const pts = [...focus.map((p) => ({ x: p.x, y: p.y * SQUASH })), ...(boss ? [{ x: boss.x, y: boss.y * SQUASH - 80 }] : [])];
      const [x0, x1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))];
      const [y0, y1] = [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))];
      const { width, height } = this.app.screen;
      const near = Math.max(height / 860, width / 2000);
      const zoom = clamp(Math.min(width / (x1 - x0 + 520), height / (y1 - y0 + 460)), near * 0.55, near);
      const px = focus.reduce((s, p) => s + p.x, 0) / focus.length;
      const py = focus.reduce((s, p) => s + p.y * SQUASH, 0) / focus.length;
      const pull = boss ? 0.42 : 0;
      const tx = focus.length > 1 ? (x0 + x1) / 2 : lerp(px, boss?.x ?? px, pull);
      const ty = (focus.length > 1 ? (y0 + y1) / 2 : lerp(py, (boss?.y ?? 0) * SQUASH, pull)) - 45;
      const k = this.cam.ready ? 1 - Math.exp(-dt * 5) : 1;
      this.cam.x = lerp(this.cam.x, tx, k);
      this.cam.y = lerp(this.cam.y, ty, k);
      this.cam.zoom = lerp(this.cam.zoom, zoom, this.cam.ready ? 1 - Math.exp(-dt * 2.5) : 1);
      this.cam.ready = true;
    }
    this.shake *= Math.exp(-dt * 9);
    const jolt = () => (Math.random() - 0.5) * this.shake * 1.4;
    const { width, height } = this.app.screen;
    this.world.scale.set(this.cam.zoom);
    this.world.position.set(width / 2 - this.cam.x * this.cam.zoom + jolt(), height / 2 - this.cam.y * this.cam.zoom + jolt());
  }

  private drawEnemy(e: EnemyView, view: View): void {
    const big = e.kind === 'baron';
    const c = big ? baronCel(e, this.clock) : lintCel(e, this.clock);
    const a = this.actor(`e${e.id}`, c, e.x, e.y, e.z);
    // Turning mid-swing would mirror the needle, so only flip between attacks.
    if (Math.abs(e.dx) > 0.12 && e.state !== 'active' && e.state !== 'recover') a.flip = Math.sign(e.dx);
    const punch = a.flash > 0 ? 1.05 : 1;
    a.sprite.scale.set(c.scale * a.flip * punch, c.scale / punch);
    if (a.flash > 0) a.sprite.tint = 0xffb59a;
    if (e.bound > 0) a.sprite.tint = 0xd9e6ff;
    this.shadow(e.x, e.y, (big ? 116 : 30) * (1 - e.z / 700), big && e.z > 0 ? 0.5 : 0.3);
    if (!big) return;
    // Never lose track of yourself behind the big fellow.
    const hiding = view.players.some((p) => p.state !== 'dead' && p.y < e.y && e.y - p.y < 260 && Math.abs(p.x - e.x) < 120);
    if (hiding && e.state !== 'dead') a.sprite.alpha = 0.6;
    const m = BARON_MOVES[e.move];
    if (e.state === 'windup' && m?.tell) {
      const k = clamp(e.t / m.windup, 0, 1);
      this.slice(e.x, e.y, Math.atan2(e.dy, e.dx), m.tell.range, m.tell.half, m.tell.pink ? PINK : 0xc23a2a, 0.1 + k * 0.26, 0.25 + k * 0.5);
    }
    if (e.state === 'active' && m?.tell && e.move !== 'roll' && e.t < 10) {
      this.slice(e.x, e.y, Math.atan2(e.dy, e.dx), m.tell.range, m.tell.half, CREAM, 0.7 - e.t * 0.06, 0.8);
    }
    if (e.state === 'active' && e.move === 'slam' && e.z > 0) {
      this.floor.ellipse(e.tx, e.ty * SQUASH, 165, 165 * SQUASH).fill({ color: 0xc23a2a, alpha: 0.2 }).stroke({ color: INK, width: 5, alpha: 0.7 });
    }
  }

  private drawPlayer(p: Player, mine: boolean, online: boolean): void {
    const old = this.actors.get(`p${p.id}`);
    const back = p.dy < (old?.back ? -0.4 : -0.6);
    const a = this.actor(`p${p.id}`, heroCel(p, this.clock, back), p.x, p.y);
    a.back = back;
    if (Math.abs(p.dx) > 0.15) a.flip = Math.sign(p.dx);
    const color = Number(`0x${SLOT_COLORS[p.slot]!.slice(1)}`);
    if (a.flash > 0) a.sprite.tint = 0xff8f7a;
    else if (p.iframes > 0 && p.state !== 'dodge' && Math.floor(this.clock / 4) % 2) a.sprite.alpha = 0.45;
    if (p.state === 'dead') a.sprite.alpha = 0.5;
    this.shadow(p.x, p.y, 28);
    this.floor.ellipse(p.x, p.y * SQUASH, 34, 34 * SQUASH).stroke({ color, width: 4, alpha: mine ? 0.95 : 0.5 });
    if (mine && p.state !== 'dead' && p.state !== 'down') {
      const [nx, ny] = [-p.dy, p.dx];
      const at = (f: number, s: number) => [p.x + p.dx * f + nx * s, (p.y + p.dy * f + ny * s) * SQUASH] as const;
      this.floor.poly([...at(62, 0), ...at(44, 11), ...at(44, -11)]).fill(color).stroke({ color: INK, width: 3 });
    }
    if (p.state === 'down') {
      const k = p.revive / PLAYER.revive.ticks;
      const y = p.y * SQUASH - 110;
      this.air.circle(p.x, y, 25).fill({ color: CREAM, alpha: 0.95 }).stroke({ color: INK, width: 4 });
      this.air.moveTo(p.x, y).arc(p.x, y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * (k || p.bleed / PLAYER.bleed)).lineTo(p.x, y).fill(k > 0 ? 0x4f8a45 : 0xc23a2a);
    }
    if (online || !mine) {
      if (!a.label) {
        a.label = new Text({ text: '', style: { fontFamily: 'Ranchers', fontSize: 22, fill: '#fff3d2', stroke: { color: '#1d1410', width: 6 } } });
        a.label.anchor.set(0.5, 1);
        this.sparks.addChild(a.label);
      }
      a.label.text = p.name;
      a.label.position.set(p.x, p.y * SQUASH - 150);
    }
  }

  private drawThreads(view: View): void {
    const standing = view.players.filter((p) => p.state !== 'dead');
    const taut = new Set([...tautThreads(view.players)].map(([a, b]) => `${a.id}-${b.id}`));
    for (let i = 0; i < standing.length; i++) {
      for (let j = i + 1; j < standing.length; j++) {
        const a = standing[i]!;
        const b = standing[j]!;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > PLAYER.thread.range) continue;
        const [ay, by] = [a.y * SQUASH - 48, b.y * SQUASH - 48];
        const tight = taut.has(`${a.id}-${b.id}`);
        // Slack thread droops; pull it and it sings.
        const sag = tight ? Math.sin(this.clock * 1.9) * 5 : 46 * (1 - d / PLAYER.thread.range) + 8;
        const mid = [(a.x + b.x) / 2, (ay + by) / 2 + sag * (tight ? 1 : 2)] as const;
        const ready = a.state === 'thread' || b.state === 'thread';
        this.air.moveTo(a.x, ay).quadraticCurveTo(mid[0], mid[1], b.x, by).stroke({ color: INK, width: tight ? 10 : 4.5, alpha: tight ? 1 : 0.5 });
        this.air.moveTo(a.x, ay).quadraticCurveTo(mid[0], mid[1], b.x, by).stroke({ color: tight ? 0xffffff : ready ? PINK : CREAM, width: tight ? 5 : 2, alpha: tight ? 1 : 0.8 });
      }
    }
  }

  private drawGate(view: View): void {
    if (view.fight !== 'active') return;
    // Criss-crossed thread closes the way out.
    const y = (ZONE.arena.y + ZONE.arena.r - 6) * SQUASH;
    for (let i = 0; i < 9; i++) {
      const w = Math.sin(this.clock * 0.09 + i) * 7;
      for (const [x0, x1] of [[-130 + i * 32, -110 + ((i * 5) % 9) * 28], [-126 + ((i * 7) % 9) * 32, -130 + i * 32]] as const) {
        this.air.moveTo(x0, y + 26).quadraticCurveTo((x0 + x1) / 2 + w, y - 60, x1, y - 128).stroke({ color: INK, width: 7 });
        this.air.moveTo(x0, y + 26).quadraticCurveTo((x0 + x1) / 2 + w, y - 60, x1, y - 128).stroke({ color: i % 3 ? CREAM : 0xc23a2a, width: 3 });
      }
    }
  }

  private drawSmears(dt: number): void {
    this.smears = this.smears.filter((s) => {
      s.t += dt * 60;
      const life = s.big ? 13 : 9;
      if (s.t > life) return false;
      const k = s.t / life;
      const outer: number[] = [];
      const inner: number[] = [];
      // Drawn wider than the true arc: a thin crescent reads as speed, a stubby one as a wedge.
      const half = s.half + 0.35;
      const from = s.a - half + half * 2 * Math.max(0, k * 1.5 - 0.5);
      const to = s.a - half + half * 2 * Math.min(1, k * 2 + 0.6);
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const q = lerp(from, to, u);
        const thick = Math.sin(u * Math.PI) * s.range * 0.24 * (1 - k * 0.7);
        outer.push(s.x + Math.cos(q) * s.range * 1.06, (s.y + Math.sin(q) * s.range * 1.06) * SQUASH - 34);
        inner.unshift(s.x + Math.cos(q) * (s.range - thick), (s.y + Math.sin(q) * (s.range - thick)) * SQUASH - 34);
      }
      this.air.poly([...outer, ...inner]).fill({ color: 0xfffaf0, alpha: 0.95 }).stroke({ color: s.big ? s.color : INK, width: s.big ? 7 : 4, join: 'round' });
      return true;
    });
  }

  draw(view: View, mine: number[], online: boolean, dt: number): void {
    this.clock += dt * 60;
    this.seen.clear();
    this.floor.clear();
    this.air.clear();
    this.frameCamera(view, mine, dt);

    ZONE.props.forEach((o, i) => {
      this.actor(`prop${i}`, cel(`prop:${o.kind}`, { l: -90, t: -170, r: 90, b: 50 }, 1.5, (c) => drawProp(c, o.kind, 0)), o.x, o.y);
      this.shadow(o.x + 8, o.y + 6, o.r + 18);
    });
    const li = loop(this.clock, 8, 8);
    this.actor('lamp', cel(`lamp:${li}`, { l: -90, t: -190, r: 110, b: 40 }, 1.5, (c) => drawProp(c, 'lamp', li)), ZONE.lamp.x, ZONE.lamp.y - 8);

    for (const r of view.rings) {
      if (r.delay > 0) continue;
      const fade = clamp(1.4 - r.r / r.max, 0.2, 1);
      for (const [w, color] of [[30, INK], [20, CREAM], [8, 0xd9703a]] as const) {
        this.floor.ellipse(r.x, r.y * SQUASH, r.r, r.r * SQUASH).stroke({ color, width: w, alpha: fade });
      }
    }
    for (const g of view.graves) {
      const i = loop(this.clock, 7, 6);
      this.actor(`g${g.id}`, cel(`grave:${i}`, { l: -40, t: -50, r: 40, b: 20 }, 1.5, (c) => drawProp(c, 'grave', i)), g.x, g.y);
      this.shadow(g.x, g.y, 30);
    }
    for (const e of view.enemies) this.drawEnemy(e, view);
    for (const p of view.players) this.drawPlayer(p, mine.includes(p.id), online);
    for (const b of view.projectiles) {
      const i = loop(this.clock, 4, 4);
      const c = b.kind === 'pin'
        ? cel(`pin:${b.pink}:${i}`, { l: -50, t: -30, r: 40, b: 30 }, 1.6, (g) => drawPin(g, b.pink, i))
        : cel(`needle:${i % 2}`, { l: -160, t: -30, r: 120, b: 30 }, 1.6, (g) => drawThrownNeedle(g, i % 2));
      const a = this.actor(`b${b.id}`, c, b.x, b.y, 44);
      a.sprite.rotation = Math.atan2(b.vy * SQUASH, b.vx);
      this.shadow(b.x, b.y, 15, 0.35);
    }
    this.drawThreads(view);
    this.drawGate(view);
    this.drawSmears(dt);

    this.fx = this.fx.filter((f) => {
      f.t += dt * 60;
      const i = Math.floor(f.t / f.hold);
      if (i >= FX_FRAMES[f.kind]) {
        f.sprite.destroy();
        return false;
      }
      const c = cel(`fx:${f.kind}:${i}`, { l: -80, t: -80, r: 80, b: 80 }, 1.5, (g) => drawFx(g, f.kind, i));
      f.sprite.texture = c.texture;
      f.sprite.anchor.set(c.anchor.x, c.anchor.y);
      f.sprite.scale.set(c.scale * f.scale);
      f.sprite.position.set(f.x, f.y);
      return true;
    });

    for (const [key, a] of this.actors) {
      if (a.flash > 0) a.flash -= dt * 60;
      if (this.seen.has(key)) continue;
      a.sprite.destroy();
      a.label?.destroy();
      this.actors.delete(key);
    }
    const u = this.film.uniforms;
    u.uFrame = Math.floor(this.clock / 2.5) % 100000;
    u.uPunch *= Math.exp(-dt * 8);
    u.uFade = lerp(u.uFade, view.wipe > 0 ? 0.85 : 0, 1 - Math.exp(-dt * 3));
    this.app.renderer.render(this.app.stage);
  }

  /** Forget the last game. */
  reset(): void {
    for (const a of this.actors.values()) {
      a.sprite.destroy();
      a.label?.destroy();
    }
    this.actors.clear();
    for (const f of this.fx) f.sprite.destroy();
    this.fx = [];
    this.smears = [];
    this.cam.ready = false;
  }
}

