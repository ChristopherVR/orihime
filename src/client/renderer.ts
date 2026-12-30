import * as THREE from 'three';
import type { EnemyView } from '../net/protocol.ts';
import { ENEMIES, LAMP, PLAYER, SHIP, STEALTH, STORM, STRIDER, SKIFF, isBoss, onGround } from '../sim/data.ts';
import { contact, footprint, threat, type BossView, type Threat } from './threat.ts';
import { angleDiff, clamp, lerp } from '../sim/math.ts';
import { hasNews } from '../sim/errands.ts';
import { GROUND_EXIT_RADIUS, MARS_LANDING, STAGES, lightAt, shuttleETA, type StageId, type Theme } from '../sim/stages.ts';
import type { EnemyKind, GameEvent, Hazard, Player, Projectile } from '../sim/types.ts';
import { isLit } from '../sim/combat.ts';
import { TALK_RANGE, tautThreads } from '../sim/world.ts';
import { besideVane, yieldedVane } from '../sim/parley.ts';
import { MAINS, RELIEF_RANGE, TRANSFER_TICKS, terminal } from '../sim/relief.ts';
import { SIGNALS, WINCH, onAir, rescueRadius } from '../sim/rescue.ts';
import { isStanding } from '../sim/player.ts';
import { COUNTER_TIME, OVERHEAD, flybyRadius } from '../sim/support.ts';
import { interceptor } from './three/kite.ts';
import { petrel } from './three/petrel.ts';
import { DUEL_SPACE, envOf, inside } from '../sim/zone.ts';
import { CAST } from '../story/cast.ts';
import { DANGER, PARRY, RARITY_COLORS, slotColor } from './colors.ts';
import { courtAngle, groundFrame } from './framing.ts';
import { calm } from './presentation.ts';
import { video } from './video.ts';
import type { View } from './session.ts';
import { enemyBody, type Act, type BodyState } from './three/beasts.ts';
import { Blasts } from './three/blasts.ts';
import { Fleet } from './three/fleet.ts';
import { Effects, curtain, curtainWall } from './three/fx.ts';
import { cloaked, silhouette } from './mirage.ts';
import { Flight, muzzleOf, TorpedoWake } from './three/gunfire.ts';
import { Rubble } from './three/rubble.ts';
import { BLADES, Figure3, isSoft, person, RUN_RATE, type Anim } from './three/people.ts';
import { hasLand } from './three/land.ts';
import { Place, moodOf, stoneOf } from './three/place.ts';
import type { Radio } from './radio.ts';
import { commandChair } from './three/commandChair.ts';
import { BRIDGE } from '../sim/bridge.ts';
import { POSTS, deckHeight, dressCrew } from './three/quarters.ts';
import { shipShot, shotModel, thing, type Thing } from './three/props.ts';
import { skiff, strider, type Ride3 } from './three/rides.ts';
import { OUTFIT } from './icons.ts';
import type { Screen } from './three/screen.ts';
import { Lights } from './three/screen.ts';
import { magpie, orihime, wing } from './three/ships.ts';
import { crashSite } from './three/lys.ts';
import { blueOne, LAUNCH_SECONDS } from './three/pickup.ts';
import { glowSprite, rimLight, type Skin } from './three/toon.ts';

const { PI, cos, sin, hypot, min, max, abs } = Math;
const FOV = 28;
// Perimeter lamps. Pattern, colour, spacing along the boundary in world units.
const PERIMETER: Partial<Record<Theme, [number, string, number]>> = {
  mars: [1, '#ff9a41', 120],
  ice: [2, '#48cdff', 124],
  glass: [3, '#e179ff', 110],
  box: [4, '#ffe07c', 55],
  forge: [5, '#ff923f', 110],
  derelict: [6, '#ff4131', 175],
};
const GOLD = '#ffc84a';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Something with a body that persists from frame to frame. */
interface Actor {
  root: THREE.Group;
  /** What it was built from; a new weapon or suit means a new model. */
  key: string;
  yaw: number;
  flash: number;
  /** Position last frame, for real speed. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  seen: boolean;
  skin?: Skin;
  fig?: Figure3;
  command?: ReturnType<typeof commandChair>;
  armedUntil?: number;
  lower?: number;
  bow?: THREE.Sprite;
  update: (dt: number) => void;
  drop?: () => void;
}

/** How long each regular enemy's warning lasts, so its pose arrives exactly on time. */
const WIND: Partial<Record<EnemyKind, number>> = {
  trooper: 34, lancer: 40, drone: 26, hound: 30, shield: 32, mortar: 24, crawler: 34, crab: 34, wraith: 34, lint: 30, fighter: 24, bomber: 40, destroyer: 36, carrier: 60, mine: 40, platform: 34, turret: 34, spore: 34,
};
/** Height of the chest, where blows land and numbers appear. */
const TALL: Partial<Record<EnemyKind, number>> = {
  walker: 130, burrower: 110, loader: 120, sovereign: 130, baron: 110, warden: 85, tessaly: 80, hound: 30, crawler: 22, crab: 36, lint: 26, mortar: 40, drone: 55,
};

function bodyState(e: EnemyView, speed: number, aim: number, boss?: Threat): BodyState {
  if (e.move === 'farewell' || e.state === 'plead') return { act: 'move', k: 0, pose: 'swing', speed, aim };
  if (e.kind === 'warden' && e.state === 'wake') return { act: 'rest', k: 1, pose: 'challenge', speed, aim };
  const [act, len]: [Act, number] = e.state === 'windup' ? ['wind', WIND[e.kind] ?? 32] : e.state === 'active' ? ['act', 12] : e.state === 'recover' ? ['rest', 40]
    : e.state === 'stagger' ? ['stun', 60] : e.state === 'roar' || e.state === 'wake' ? ['roar', 60] : e.state === 'dead' ? ['dead', 60] : ['move', 60];
  const combat = boss?.move ? { move:e.move, span:boss.poseTicks, attack:boss.move } : undefined;
  return { act, k: clamp(e.t / (boss?.poseTicks || len), 0, 1), pose: boss?.move?.pose ?? 'swing', speed, aim, combat };
}

function heroPose(p: Player, shooting: boolean): [Anim, number] {
  switch (p.state) {
    case 'attack': case 'heavy': return ['idle',0]; // Grip and footwork come from the full swing clock below.
    case 'dodge': return ['dodge', p.t / PLAYER.dodge.ticks];
    case 'parry': return ['parry', p.t / PLAYER.parry.ticks];
    case 'heal': return ['heal', p.t / PLAYER.heal.ticks];
    case 'special': return ['special', p.t / PLAYER.special.ticks];
    case 'thread': return ['thread', 0];
    case 'hurt': return ['hurt', p.t / PLAYER.hurt.ticks];
    case 'held': return ['held', 0];
    case 'down': return ['down', 0];
    case 'dead': return ['dead', 1];
    default: return [shooting ? 'aim' : 'idle', 0];
  }
}


export class Renderer {
  readonly screen: Screen;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 20, 12000);
  private readonly lights = new Lights(900);
  private readonly place = new Place();
  readonly fx = new Effects(this.camera);
  private readonly blasts = new Blasts(this.fx);
  private readonly rubble = new Rubble(this.fx);
  private readonly fleet = new Fleet();
  /** Capital ships that have lost but not yet come apart. */
  /** Where the last big ship is going down. The camera stays on it until the fire has bloomed. */
  private wreck = { x: 0, y: 0, until: 0 };
  private parley?: { start:number; angle:number|null; leave?:number };
  private courtLight=0;
  private readonly ash=new THREE.Color('#231629');
  private hulks: { a: Actor; t: number; next: number; half: number; boss: boolean }[] = [];
  private readonly actors = new Map<string, Actor>();
  private readonly cam = { x: 0, z: 0, h: 800, pitch: 0.88, ready: false };
  private readonly fence = curtain();
  private fenceKey = '';
  private stage: StageId | null = null;
  /** How far the next mission has got behind the film that leads to it. */
  private rehearsal: 'built' | 'ready' | 'done' | null = null;
  private linking: Promise<void> | null = null;
  private shake = 0;
  private stop = 0;
  private clock = 0;
  private launchAt = -Infinity;
  private black = 1;
  /** Lamps the party carries where it is dark. */
  private readonly lamps: THREE.SpotLight[] = [];
  /** Light tracer from the deck guns, still on its way. */
  private streaks: { from: THREE.Vector3; to: THREE.Vector3; t: number; len: number }[] = [];
  /** Ticks since each player last fired, for the aiming pose. */
  private readonly fired = new Map<number, number>();
  /** Crew member currently on the radio, so the one standing here moves their mouth. */
  talking: string | null = null;
  commandCall: Radio['commandCall'] = null;
  shipSound?: (name:string,gain:number,pan:number)=>void;
  private hatch?: 'closed'|'opening'|'open'|'closing';
  private lastStep=-1;

  /** Dialogue borrows the lens before the next ship frame. Release a
   * live intercom before that background is photographed. */
  leaveIntercom():void{
    if(!this.commandCall)return;
    this.commandCall=null;
    for(const actor of this.actors.values())actor.command?.pose(this.clock);
  }

  constructor(screen: Screen) {
    this.screen = screen;
    this.scene.add(this.lights.root, this.place.root, this.fleet.root, this.blasts.root, this.rubble.root, this.fx.root, this.fence);
  }

  // ---- mapping between page and world

  /** World point under a page position. */
  groundAt(px: number, py: number): { x: number; y: number } {
    const ray = V((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(this.camera).sub(this.camera.position);
    const h = this.stage && STAGES[this.stage].mode === 'space' ? 0 : 32;
    const k = ray.y < -0.001 ? (h - this.camera.position.y) / ray.y : 3000;
    return { x: this.camera.position.x + ray.x * k, y: this.camera.position.z + ray.z * k };
  }
  /** Page position of a world point, and whether it is in view. */
  toScreen(x: number, y: number, h = 0): { x: number; y: number; seen: boolean } {
    const p = V(x, h, y).project(this.camera);
    return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight, seen: abs(p.x) < 0.94 && abs(p.y) < 0.9 && p.z < 1 };
  }
  /** -1..1 across the picture, for stereo. */
  pan = (x: number) => clamp((x - this.cam.x) / (this.cam.h * this.screen.aspect * 0.5), -1, 1);

  // ---- events

  react(e: GameEvent, view: View): void {
    const { fx } = this;
    const space = STAGES[view.stage].mode === 'space';
    const who = (id: number) => view.players.find((p) => p.id === id);
    const hue = (id: number) => slotColor(who(id)?.slot ?? 0);
    const flash = (key: string, reach = 0, height = 12) => {
      const a = this.actors.get(key);
      if (!a) return;
      a.flash = calm || video.flash==='low' ? .55 : 1;
      if (reach && a.skin && (e.e === 'hit' || e.e === 'ouch')) a.skin.contact.value.set(e.x, height, e.y, 1 / (reach * reach));
    };
    const punch = (shake: number, blur = 0) => {
      this.shake = max(this.shake, shake);
      const u = this.screen.finish.uniforms.uPunch!;
      u.value = max(u.value as number, blur);
    };
    switch (e.e) {
      case 'echo': {
        // Match the falling third the player heard over the ship's radio.
        // No camera kick or flash. Each front stays readable with sound off.
        fx.shock(e.x,14,e.y,258,'#84fff4',.79);
        this.blasts.after(.295,()=>fx.shock(e.x,14,e.y,213,'#acf3ff',.67));
        break;
      }
      case 'mayday':
      case 'rescued':
      case 'lostSignal': {
        const success = e.e === 'rescued';
        const color = success ? '#68ffcd' : e.e === 'mayday' ? '#85efff' : '#ff916d';
        const h = space ? 0 : 58;
        fx.spark('star', e.x, h, e.y, { size: success ? 175 : 82, life: .31, glow: 1.48, color });
        if (success) fx.spark('dot', e.x, h, e.y, { n: 17, size: 15, speed: 190, life: .74, drag: 1.9, pull: -330, color, glow: 1.93 });
        break;
      }
      case 'swing': {
        const p = who(e.who);
        const color = p ? BLADES[p.d.glow] ?? BLADES[0]! : '#ffd0a0';
        const flip = p && p.state === 'attack' && p.combo % 2 ? -1 : 1;
        fx.slash({ x: e.x, z: e.y, y: 40, a: e.a, r: e.range * 1.08, half: min(2.9, e.half + 0.5), color, glow: calm ? 1.3 : 1.13 }, e.big ? 0.26 : 0.17, flip * (e.big ? 0.28 : 0.16));
        if (e.big) punch(3);
        break;
      }
      case 'hit': {
        const foe = view.enemies.find((o) => o.id === e.id);
        const boss = !!foe && isBoss(foe.kind);
        const y = space ? 14 : foe ? min(150, TALL[foe.kind] ?? 60) : 50;
        const a = foe ? Math.atan2(foe.y - e.y, foe.x - e.x) : 0;
        // In space dozens of these land every second, so small ones stay small
        const lite = space && !e.big;
        fx.spark('star', e.x, y, e.y, { size: e.big ? (space ? 150 : 210) : lite ? 52 : 110, to: 0.5, life: e.big ? 0.13 : 0.09, glow: lite ? 1.5 : 2.2, color: '#fff0c8' });
        fx.spark('streak', e.x, y, e.y, { n: e.big ? (space ? 5 : 9) : lite ? 1 : 4, size: e.big ? 110 : 70, life: 0.2, speed: e.big ? 700 : 480, dir: a, cone: 2.4, color: '#ffd88a', glow: lite ? 1.4 : 2 });
        fx.spark('dot', e.x, y, e.y, { n: e.big ? 7 : lite ? 1 : 3, size: 13, life: 0.5, speed: 300, color: '#ffb45a', glow: 2.4, pull: space ? 0 : 700, drag: 1.5 });
        if (video.damage && (!space || e.n >= 15)) fx.number(e.n, e.x, y + (boss ? 60 : 40), e.y, e.big ? '#ffd23a' : '#ffffff', space ? (e.big ? 64 : 40) : (e.big ? 50 : 32), e.id);
        const armored = foe && (ENEMIES[foe.kind].half || ENEMIES[foe.kind].heavy);
        flash(`e${e.id}`, armored ? (e.big ? 55 : 33) : 0, y * .82);
        if (space && e.big) { this.blasts.ball(e.x, y + 8, e.y, 34 + Math.random() * 18, 0.5); this.blasts.scrap(e.x, y, e.y, 3, 260, 4); }
        punch(e.big ? 8 : 2, e.big ? 0.25 : 0);
        this.stop = max(this.stop, e.big ? 0.075 : 0.025);
        break;
      }
      case 'ouch':
        fx.spark('star', e.x, 55, e.y, { size: 190, to: 0.6, life: 0.13, glow: 2, color: '#ff8a6a' });
        fx.spark('streak', e.x, 55, e.y, { n: 7, size: 80, life: 0.22, speed: 520, color: '#ff6a4a', glow: 2 });
        if(video.damage) fx.number(e.n, e.x, 130, e.y, '#ff6a5a', space ? 66 : 44, e.who);
        flash(`p${e.who}`, who(e.who)?.craft === 'ship' ? 39 : 0);
        punch(11, 0.6);
        this.stop = max(this.stop, 0.06);
        break;
      case 'parry':
        fx.spark('star', e.x, 60, e.y, { size: space?335:210, to: 0.36, life: 0.16, glow: 1.64, color: '#ffd0ea' });
        fx.spark('streak', e.x, 60, e.y, { n: 12, size: 95, life: 0.29, speed: 870, color: PARRY, glow: 1.57 });
        fx.shock(e.x, 40, e.y, 190, PARRY);
        fx.light(e.x, 40, e.y, '#ff8ad0', 2);
        punch(7, 0.5);
        this.stop = max(this.stop, 0.11);
        break;
      case 'alarm':
        fx.shock(e.x, 60, e.y, 700, '#ff4a4a', 0.7);
        fx.number('ALARM', e.x, 170, e.y, '#ff5a4a', 70);
        punch(8, 0.4);
        break;
      case 'mount': fx.shock(e.x, 10, e.y, 170, '#ffe0a8', 0.4); fx.spark('smoke', e.x, 14, e.y, { n: 9, size: 40, to: 2, life: 0.5, speed: 220, flat: true, color: '#f0e4d8' }); break;
      case 'evade': fx.shock(e.x, 30, e.y, 95, hue(e.who), 0.25); break;
      case 'dodge': if (!space) fx.spark('smoke', e.x, 10, e.y, { n: 4, size: 26, to: 2, life: 0.4, speed: 90, flat: true, color: '#e8e2f0', alpha: 0.8 }); break;
      case 'heal': case 'revived': case 'levelup': case 'freed':
        fx.spark('dot', e.x, 20, e.y, { n: 18, size: 20, life: 0.9, speed: 70, up: 150, jitter: 60, color: e.e === 'levelup' ? GOLD : '#6affb0', glow: 2.4, drag: 1 });
        fx.shock(e.x, 4, e.y, 130, e.e === 'levelup' ? GOLD : '#6affb0', 0.5);
        break;
      case 'special': fx.spark('star', e.x, 60, e.y, { size: 260, life: 0.18, glow: 2, color: hue(e.who) }); fx.light(e.x, 40, e.y, hue(e.who), 1.5); punch(6); break;
      case 'down': case 'poof':
        fx.spark('smoke', e.x, 40, e.y, { n: 8, size: 46, to: 1.9, life: 0.55, speed: 170, color: e.e === 'down' ? '#ffb0a0' : '#d8ccec', up: 40 });
        fx.spark('dot', e.x, 40, e.y, { n: 9, size: 14, life: 0.7, speed: 260, color: '#ffc06a', glow: 2.2, pull: 400 });
        break;
      case 'jam': fx.spark('smoke', e.x + 20, 74, e.y, { n: 4, size: 20, to: 2, life: 0.5, speed: 40, up: 70, color: '#ffffff', alpha: 0.7 }); break;
      case 'charge': fx.light(e.x, 20, e.y, GOLD, 1); break;
      case 'cannon': punch(26, 1); fx.light(e.x, 20, e.y, '#ffe0a0', 4); break;
      case 'shoot': {
        this.fired.set(e.who, this.clock);
        // The flash itself belongs to the barrel, so it is lit when the shot is drawn: see `launch`
        if (e.kind === 'shell') {
          const mine = !!e.who;
          fx.light(e.x, 30, e.y, mine ? '#9fd8ff' : '#ffc890', mine ? 0.3 : 0.4);
          if (mine) punch(4);
          else fx.spark('smoke', e.x, 60, e.y, { n: 3, size: 34, to: 2, life: 0.4, speed: 60, up: 90, color: '#e8e4f4', alpha: 0.7 });
        }
        break;
      }
      case 'cover':
        fx.shock(e.x, 32, e.y, 108, '#73edff', .32);
        break;
      case 'flyby': {
        const color = e.rank === 6 ? '#ffd77d' : '#71fff1';
        fx.shock(e.x, 8, e.y, e.r, color, .35);
        fx.spark('star', e.x, 26, e.y, { size: calm ? 64 : 118, to: .36, life: .16, color: '#fbfaf7', glow: 1.5 });
        fx.spark('streak', e.x, 24, e.y, { n: calm ? 5 : 22, size: 12, life: .46, speed: 440, up: 70, color });
        if (!calm) punch(5, .18);
        break;
      }
      case 'flak': {
        const ship = [...this.actors].filter(([k, o]) => k[0] === 'p' && hypot(o.x - e.x, o.y - e.y) < 90)[0]?.[1];
        const from = (ship && muzzleOf(ship.root, 'flak', e.tx, e.ty, this.clock, true)) ?? V(e.x, 20, e.y);
        const to = V(e.tx + (Math.random() - 0.5) * 30, 12, e.ty + (Math.random() - 0.5) * 30);
        const d = from.distanceTo(to);
        this.streaks.push({ from, to, t: 0, len: d });
        this.blasts.after(d / 2600, () => fx.spark('star', to.x, 12, to.z, { size: 40, to: 0.4, life: 0.08, color: '#ffd89a', glow: 1.4 }));
        break;
      }
      case 'thunder':
        fx.boom(e.x, 6, e.y, e.r * .56, '#aa93ff');
        if (!calm) punch(9, .32);
        break;
      case 'boom':
        if (space) {
          this.blasts.burst(e.x, 8, e.y, e.r);
          // Anything with a keel takes a while to die.
          for (const [key, a] of this.actors) if (key[0] === 'e' && a.root.userData.half && hypot(a.x - e.x, a.y - e.y) < 60) a.root.userData.doomed = this.clock;
        } else fx.boom(e.x, 34, e.y, e.r);
        punch(clamp(e.r / 9, 5, 22), clamp(e.r / 260, 0.1, 0.9)); break;
      case 'chip': case 'shatter': {
        const stone = stoneOf(view.stage);
        const rock = this.place.rocks.get(e.i);
        if (e.e === 'chip') {
          if (rock) this.rubble.chip(rock.root, e.i, STAGES[view.stage].props[e.i]!.r, e.x, e.y, e.n, stone.stone);
          break;
        }
        this.rubble.shatter(e.x, e.y, e.r, stone.stone, stone.sun);
        punch(clamp(e.r / 10, 5, 14), 0.15);
        break;
      }
      case 'slam':
        fx.shock(e.x, 3, e.y, 230, '#ffe0b0', 0.4);
        fx.spark('smoke', e.x, 12, e.y, { n: 14, size: 60, to: 1.9, life: 0.6, speed: 420, flat: true, color: '#dccfe0', drag: 5 });
        punch(20, 0.7);
        this.stop = max(this.stop, 0.05);
        break;
      case 'bonk': case 'break':
        fx.spark('star', e.x, 110, e.y, { size: space?370:245, to: 0.36, life: 0.155, glow: 1.45, color: '#fff0b0' });
        fx.spark('streak', e.x, 100, e.y, { n: 14, size: space?145:103, life: .34, speed: 1090, color: GOLD, glow: 1.32 });
        punch(13, .5);
        this.stop = max(this.stop, .087);
        break;
      case 'roar': fx.shock(e.x, 60, e.y, 620, '#ffffff', 0.6); punch(20, 1); break;
      case 'snare': fx.spark('streak', e.x, 50, e.y, { n: 6, size: 90, life: 0.25, speed: 500, color: '#c8f4ff', glow: 2 }); break;
      case 'pickup': fx.spark('dot', e.x, 30, e.y, { n: 10, size: 18, life: 0.6, speed: 80, up: 140, color: GOLD, glow: 2.4 }); break;
      case 'chest': fx.spark('dot', e.x, 30, e.y, { n: 24, size: 20, life: 0.9, speed: 150, up: 260, color: GOLD, glow: 2.6, pull: 420, drag: 1 }); fx.light(e.x, 20, e.y, GOLD, 1.4); break;
      case 'open': fx.boom(e.x, 40, e.y, 110, '#ffd08a'); punch(16, 0.4); break;
      case 'warp':
        fx.spark('dot', e.x, 10, e.y, { size: 190, to: 0.1, life: 0.3, color: '#b88aff', glow: 2 });
        fx.shock(e.x, 6, e.y, 110, '#c89aff', 0.35);
        break;
      case 'block': if (space) fx.spark('streak', e.x, 16, e.y, { n: 9, size: 130, life: 0.26, speed: 1100, color: '#a8e0ff', glow: 2.2 }); else fx.spark('streak', e.x, 55, e.y, { n: 5, size: 60, life: 0.18, speed: 420, color: '#a8d8ff', glow: 2 }); break;
      case 'loot':
        // The log identifies the equipment. Leave the action beneath it visible.
        fx.spark('star', e.x, space ? 44 : 70, e.y, { n: 5, size: space ? 44 : 27, life: .4, speed: 80, up: 130, glow: 1.15, color: RARITY_COLORS[e.rarity] ?? '#fff' });
        break;
      default: break;
    }
  }

  // ---- actors

  private actor(key: string, make: string, x: number, y: number, build: (a: Actor) => void): Actor {
    let a = this.actors.get(key);
    if (a && a.key !== make) {
      this.drop(key, a);
      a = undefined;
    }
    if (!a) {
      a = { root: new THREE.Group(), key: make, yaw: 0, flash: 0, x, y, vx: 0, vy: 0, seen: true, update: () => {} };
      build(a);
      this.actors.set(key, a);
      this.scene.add(a.root);
    }
    a.seen = true;
    return a;
  }
  private drop(key: string, a: Actor): void {
    a.root.removeFromParent();
    // A player can skip the approach and leave a mission before the GPU
    // finishes its first pass. Detach now, retire the material after linking.
    if (this.linking && a.drop) void this.linking.then(a.drop,a.drop);
    else a.drop?.();
    this.actors.delete(key);
  }
  /** Move an actor and learn how fast it is really going. */
  private go(a: Actor, x: number, y: number, h: number, dt: number): void {
    if (dt > 0) {
      const k = 1 - Math.exp(-dt * 14);
      a.vx = lerp(a.vx, clamp((x - a.x) / dt, -1200, 1200), k);
      a.vy = lerp(a.vy, clamp((y - a.y) / dt, -1200, 1200), k);
    }
    [a.x, a.y] = [x, y];
    a.root.position.set(x, h, y);
  }
  private static turn(a: Actor, to: number, dt: number, rate: number): void {
    a.yaw += angleDiff(a.yaw, to) * (1 - Math.exp(-dt * rate));
    a.root.rotation.y = -a.yaw;
  }
  private static tint(a: Actor, dt: number, color: [number, number, number]): void {
    a.flash = max(0, a.flash - dt * 8);
    if (!a.flash && a.skin) a.skin.contact.value.w = 0;
    const k = a.flash ** 2;
    a.skin?.flash.value.setRGB(color[0] * k, color[1] * k, color[2] * k);
  }

  private player(p: Player, view: View, mine: boolean, dt: number, pose: number): void {
    const color = slotColor(p.slot);
    const aboard = view.stage==='orihime';
    const floor = aboard ? deckHeight(p.x,p.y) : 0;
    const { fx } = this;
    const aim = Math.atan2(p.dy, p.dx);
    let bearing = aim;
    const vane = yieldedVane(view);
    const listening = vane && besideVane(p,vane) && !p.moving && p.state==='free' && !p.fire;
    const t = this.clock;
    // Deployment also grants immunity. Its fade is the only cue needed here.
    const blink = !this.black && p.iframes > 0 && p.state !== 'dodge' && !calm && video.flash !== 'low' && Math.floor(t * 15) % 2 === 0;
    if (p.craft === 'foot') {
      const make = `${p.hero}:${p.d.weapon}:${p.d.weaponBase}:${p.d.gunKind}:${p.d.gunBase}:${p.d.gunGlow}:${p.d.suit}:${p.d.glow}:${p.slot}`;
      const a = this.actor(`p${p.id}`, make, p.x, p.y, (o) => {
        const f = new Figure3({ landing:true, look: CAST[p.hero].look, outfit: OUTFIT[p.d.suit] ?? 'uniform', arm: p.d.weapon, weaponBase: p.d.weaponBase, gun: p.d.gunKind, gunBase: p.d.gunBase, gunGlow: p.d.gunGlow, glow: p.d.glow, scarf: color, soft: isSoft(p.hero) });
        o.root.add(f.root);
        [o.fig, o.skin, o.yaw, o.drop] = [f, f.skin, aim, () => f.dispose()];
      });
      this.go(a, p.x, p.y, floor, dt);
      const speed = hypot(a.vx, a.vy);
      const elapsed = t - (this.fired.get(p.id) ?? -9);
      const [anim, k] = heroPose(p, elapsed < .45);
      const move = speed > 40 && (p.state === 'free' || p.state === 'thread') ? Math.atan2(a.vy, a.vx) : aim;
      // Run where you are going; square up to the aim when shooting or fighting.
      let face = p.state === 'dodge' ? Math.atan2(p.dy, p.dx) : anim === 'idle' && p.state!=='attack' && p.state!=='heavy' && speed > 40 ? aim + clamp(angleDiff(aim, move), -1.1, 1.1) : aim;
      if (aboard) {
        // Walking up to an officer shouldn't mean pointing a blade at
        // them. Retain the fighting stance between deliberate attacks.
        if (p.state==='attack'||p.state==='heavy'||p.state==='parry'||p.state==='special'||anim==='aim') a.armedUntil=t+1.25;
        const quiet = t >= (a.armedUntil ?? 0);
        a.fig!.stow(quiet);
        if (quiet && p.state==='free') {
          face=speed>40?move:a.yaw;
          if(speed<20) {
            const post=STAGES.orihime.spots?.find(s=>
              (s.kind==='crew'||s.kind==='helm') && !view.players.some(q=>q.hero===s.who)
              && hypot(s.x-p.x,s.y-p.y)<TALK_RANGE);
            if(post)face=Math.atan2(post.y-p.y,post.x-p.x);
          }
        }
      }
      if(listening && anim==='idle')face=Math.atan2(vane.y-p.y,vane.x-p.x)-.169;
      if (anim === 'aim' && elapsed <= dt) a.yaw = face;
      Renderer.turn(a, face, dt, p.state === 'attack' || p.state === 'heavy' ? 40 : listening ? 7 : 18);
      if(aboard || listening)bearing=a.yaw;
      const swing = p.state==='attack' || p.state==='heavy' ? {heavy:p.state==='heavy',index:p.combo,tick:p.t,trace:!calm} : undefined;
      const run = speed > 30 && p.state!=='dead' && !swing ? min(1,speed/210)*(cos(angleDiff(a.yaw,move)) < -.2 ? -1 : 1) : 0;
      const easeOff=vane && anim==='idle' && p.state==='free' && speed<28 && hypot(vane.x-p.x,vane.y-p.y)<328;
      a.lower=anim!=='idle'?0:lerp(a.lower??0,easeOff?THREE.MathUtils.smoothstep(vane.t,12,42):0,1-Math.exp(-dt*8));
      a.fig!.play(anim,anim==='aim' ? elapsed : k,t,pose,run,'calm',swing,a.lower);
      if(view.stage==='orihime' && mine && dt>0 && Math.abs(run)>.32 && p.state==='free'){
        const step=Math.floor(t*RUN_RATE/PI+.52);
        if(step!==this.lastStep){
          this.lastStep=step;
          this.shipSound?.('deck_boot_'+[0,3,1,2,1,3,0,2][step%8],.085*Math.abs(run),this.pan(p.x));
        }
      }
      a.fig!.setMood(p.state === 'down' || p.state === 'dead' ? 'shut' : ['attack', 'heavy', 'special', 'parry'].includes(p.state) ? 'angry' : 'open');
      Renderer.tint(a, dt, [1.5, 0.3, 0.2]);
      if (blink) a.skin!.flash.value.setRGB(0.2, 0.2, 0.26);
      if (p.jam) fx.spark('smoke', p.x + p.dx * 26, 66, p.y + p.dy * 26, Math.random() < 0.2 ? { size: 12, to: 2, life: 0.4, up: 60, color: '#ffffff', alpha: 0.5 } : { n: 0 });
      if (p.state === 'heal' && Math.random() < 0.4) fx.spark('dot', p.x, 30, p.y, { size: 14, life: 0.6, up: 120, jitter: 60, color: '#6affb0', glow: 2 });
      if (p.state === 'parry' && p.t < PLAYER.parry.to) fx.decal('ring', { x: p.x, z: p.y, y: 45, r: 52, color: '#9fe6ff', glow: 1.6, alpha: 0.8 });
    } else if (p.craft === 'strider' || p.craft === 'skiff') {
      this.ride(p, aim, blink, dt, pose);
    } else {
      const ship = p.craft === 'ship';
      const vessel = ship ? STAGES[view.stage].vessel ?? 'orihime' : 'wing';
      const a = this.actor(`p${p.id}`, `${vessel}:${p.slot}`, p.x, p.y, (o) => {
        const c = ship ? (vessel === 'magpie' ? magpie() : orihime()) : wing(color);
        if (ship) c.root.scale.setScalar(1.05);
        o.root.add(c.root);
        [o.skin, o.yaw] = [c.skin, 0];
        o.update = () => {};
        o.root.userData.pose = c.pose;
        if (c.spinal) {
          o.bow = glowSprite('#ffd88a', 1, 2.2);
          c.spinal.add(o.bow);
        }
        o.drop = () => {
          const materials = new Set<THREE.Material>();
          c.root.traverse((child) => {
            if (child instanceof THREE.Sprite || child instanceof THREE.Mesh) materials.add(child.material);
          });
          for (const material of materials) material.dispose();
        };
      });
      this.go(a, p.x, p.y, sin(t * 1.3 + p.id) * 4, dt);
      const speed = hypot(a.vx, a.vy);
      // Local input predicts the helm several ticks ahead of the shared
      // hazards. Keep the hull on the authoritative ray until it dies away.
      const beam = a.bow && view.hazards.find((h) => h.kind === 'beam' && h.owner === p.id);
      const firing = !!beam || p.state === 'charge' || p.state === 'beam';
      const limp = p.state === 'down' || p.state === 'dead';
      if (ship) {
        const heading = firing ? aim : (abs(a.vx) > 50 ? a.vx < 0 : cos(a.yaw) < 0) ? PI - clamp(a.vy / 900, -0.3, 0.3) : clamp(a.vy / 900, -0.3, 0.3);
        if (beam) {
          a.yaw = beam.a;
          a.root.rotation.y = -beam.a;
        } else Renderer.turn(a, heading, dt, firing ? 14 : 3.2);
        a.root.rotation.x = 0;
        a.root.children[0]!.rotation.x = clamp(a.vy / 1500, -0.22, 0.22) + (p.state === 'dodge' ? sin((p.t / SHIP.burn.ticks) * PI) * 0.7 : 0) + (limp ? 0.5 : 0);
        const charge = p.state === 'charge' ? clamp(p.t / SHIP.charge, 0, 1) : firing ? 1 : 0;
        if (a.bow) {
          a.bow.visible = charge > 0;
          a.bow.scale.setScalar(30 + charge * 230 + sin(t * 50) * 14 * charge);
        }
        if (p.state === 'charge' && a.bow) {
          const { x: bx, y: high, z: by } = a.bow.getWorldPosition(new THREE.Vector3());
          // Light streams into the bow.
          const q = Math.random() * PI * 2;
          const r = 120 + Math.random() * 120;
          fx.spark('streak', bx + cos(q) * r, high, by + sin(q) * r, { size: 90, life: 0.24, speed: r * 5, dir: q + PI, cone: 0.02, flat: true, color: GOLD, glow: 2, drag: 0 });
          fx.decal('lane', { x: p.x, z: p.y, y: -2, a: aim, r: SHIP.beamWidth, len: SHIP.beamLen, k: charge, color: GOLD, alpha: 0.4 });
        }
        if (p.state === 'parry' && p.t < SHIP.screen.to) fx.decal('pool', { x: p.x, z: p.y, r: SHIP.screen.radius, color: '#8fe6ff', glow: 1.4, alpha: 0.8 });
      } else {
        const turn = angleDiff(a.yaw, aim);
        Renderer.turn(a, aim, dt, 16);
        a.root.children[0]!.rotation.x = p.state === 'dodge' ? (p.t / 24) * PI * 2 : lerp(a.root.children[0]!.rotation.x % (PI * 2), clamp(turn * 1.4, -0.9, 0.9) + (limp ? sin(t * 9) : 0), min(1, dt * 9));
        if (p.state === 'parry') fx.decal('ring', { x: p.x, z: p.y, r: 60, color: '#9fe6ff', glow: 1.6 });
      }
      (a.root.userData.pose as ReturnType<typeof orihime>['pose'])(t, { thrust: limp ? 0 : clamp(0.35 + speed / 420 + (p.state === 'dodge' ? 0.6 : 0), 0, 1.4), power: firing ? 1 : 0.1, aim: aim - a.yaw, limp });
      Renderer.tint(a, dt, [1.5, 0.3, 0.2]);
      if (blink) a.skin!.flash.value.setRGB(0.14, 0.14, 0.2);
      if (limp && Math.random() < 0.5) fx.spark('smoke', p.x, 20, p.y, { size: 34, to: 2, life: 0.8, up: 60, jitter: 60, color: '#5a4a6a' });
      a.root.visible = p.state !== 'dead';
    }
    // Rings, names, rescue dials
    const big = { ship: 135, wing: 34, foot: 34, strider: 62, skiff: 54 }[p.craft];
    const ground = onGround(p.craft);
    const y = ground ? floor+2 : -14;
    if (p.state !== 'dead' && !(listening && view.players.length===1)) {
      if (!ground) this.sight(p, view, aim, big, color, mine);
      else fx.decal('marker', { x: p.x, z: p.y, y, a: bearing, r: big, color, alpha: mine ? 0.95 : 0.55, glow: 1.2 });
      // The same ring, faint, through anything standing in front of you.
      if (mine && ground) fx.decal('marker', { x: p.x, z: p.y, y, a: bearing, r: big, color, alpha: 0.28, over: true });
    }
    const high = p.craft === 'strider' ? 235 : ground ? floor+165 : 80;
    const size = this.cam.h * 0.028;
    if (p.state !== 'dead' && ((video.names && (!mine || view.players.length > 1)) || p.state === 'down')) {
      const rescue = p.state === 'down' ? (p.revive ? 'HOLD ON' : 'DOWN') : '';
      fx.nameplate(V(p.x, high, p.y), p.name, size, color, mine ? null : p.hp / p.d.maxHp, rescue, .7 + sin(t * 8) * .3);
    }
    if (p.state === 'down') {
      fx.decal('dial', { x: p.x, z: p.y, y: y + 1, r: big + 24, k: p.revive ? p.revive / PLAYER.revive.ticks : p.bleed / PLAYER.bleed, color: p.revive ? '#6affb0' : '#ff5a4a', glow: 1.6, over: true });
    }
  }

  /** The barrel a new shot came out of, if whoever fired it is on stage. */
  private muzzle(b: Projectile, view: View): THREE.Vector3 | null {
    const kind = b.kind === 'missile' || b.kind === 'torpedo' ? 'tube' : 'gun';
    const near = (v: THREE.Vector3 | null, reach: number) => (v && hypot(v.x - b.x, v.z - b.y) < reach ? v : null);
    if (b.owner) {
      const p = view.players.find((o) => o.id === b.owner);
      const a = this.actors.get(`p${b.owner}`);
      if (!p || !a) return null;
      if (a.fig) {
        const port = a.fig.port;
        return b.kind === 'missile' || !port?.parent?.visible ? null : near(port.getWorldPosition(new THREE.Vector3()), 130);
      }
      return near(muzzleOf(a.root, kind, b.x, b.y, this.clock, false), 230);
    }
    let foe: EnemyView | null = null;
    let low = 110;
    for (const e of view.enemies) {
      const d = max(0, abs(b.x - e.x) - (ENEMIES[e.kind].half ?? 0)) + abs(b.y - e.y) - e.radius;
      if (e.state !== 'dead' && d < low) [foe, low] = [e, d];
    }
    const a = foe && this.actors.get(`e${foe.id}`);
    if (!foe || !a) return null;
    const fig = a.root.userData.muzzle as THREE.Vector3 | undefined;
    if (fig) {
      const aim = Math.atan2(foe.dy, foe.dx);
      return V(foe.x + cos(aim) * fig.x - sin(aim) * fig.z, fig.y, foe.y + sin(aim) * fig.x + cos(aim) * fig.z);
    }
    return near(muzzleOf(a.root, kind, b.x, b.y, this.clock, true), 160);
  }

  /** The flash at the end of the barrel. */
  private launch(b: Projectile, m: THREE.Vector3, yaw: number, space: boolean): void {
    const { fx } = this;
    const [x, y, z] = [m.x + cos(yaw) * 6, m.y, m.z + sin(yaw) * 6];
    if (b.kind === 'missile' || b.kind === 'torpedo') return fx.spark('smoke', x, y, z, { n: 2, size: 16, to: 2.4, life: 0.6, speed: 50, up: 20, color: '#dfe2ee', alpha: 0.6 });
    const color = b.owner ? '#bfe8ff' : b.pink ? '#ff9ad8' : '#ffc08a';
    if (b.kind === 'shell') {
      fx.spark('dot', x, y, z, { size: 66, to: 0.4, life: 0.1, color, glow: 1.7 });
      fx.spark('smoke', x, y, z, { n: 2, size: 18, to: 2.4, life: 0.5, speed: 110, dir: yaw, cone: 0.5, color: '#8fa4c8', alpha: 0.4 });
    } else fx.spark('star', x, y, z, { size: space ? 34 : 60, to: 0.4, life: 0.07, glow: 1.8, color });
  }

  private shot(b: Projectile, view: View, space: boolean, dt: number): void {
    const key = `b${b.id}`;
    // Anything thrown back by a screen changes hands in mid air: it did not come out of a gun
    const known = this.actors.has(key);
    const a = this.actor(key, `${b.kind}${b.pink}${!!b.owner}`, b.x, b.y, (o) => {
      const long = space ? shipShot(b.kind, b.pink, !!b.owner) : null;
      const m = long ?? shotModel(b.kind, b.pink, !!b.owner);
      if (space && !long?.grow) m.root.scale.setScalar(1.1);
      o.root.add(m.root);
      const muzzle = known ? null : this.muzzle(b, view);
      const f = new Flight(b, muzzle, space ? 14 : 50);
      if (muzzle) this.launch(b, muzzle, f.yaw, space);
      o.root.userData.flight = f;
      o.update = () => {
        m.tick?.(this.clock);
        // It pays out of the barrel rather than appearing whole
        if (long?.grow) long.grow.scale.x = clamp((f.run + 4) / long.len!, 0.02, 1);
      };
    });
    const f = a.root.userData.flight as Flight;
    f.step(b);
    a.root.position.copy(f.at);
    a.root.rotation.set(0, -f.yaw, f.pitch, 'YZX');
    a.update(dt);
    if(b.kind==='torpedo' && !b.owner && view.stage==='reef'){
      const wake = (a.root.userData.wake ??= new TorpedoWake()) as TorpedoWake;
      wake.draw(this.fx,f.at);
    } else if ((b.kind === 'missile' || b.kind === 'torpedo') && Math.random() < 0.4) this.fx.spark('smoke', f.at.x, f.at.y, f.at.z, { size: 10, to: 2.2, life: 0.4, color: '#e4def0', alpha: 0.45 });
  }

  /** In space: gunsight arcs instead of a ring, and brackets on whatever the guns are lined up with. */
  private sight(p: Player, view: View, aim: number, r: number, color: string, mine: boolean): void {
    const { fx } = this;
    if (!mine) return;
    fx.decal('bracket', { x: p.x, z: p.y, y: -14, a: aim, r, color, alpha: 0.4, glow: 1 });
    if (view.stage === 'choir' && view.enemies.some(q => q.state === 'plead' || q.move === 'farewell')) return;
    const reach = p.craft === 'ship' ? 1250 : 900;
    let best: EnemyView | null = null;
    let low = 1;
    for (const e of view.enemies) {
      if (e.state === 'dead' || e.state === 'sleep' || cloaked(e)) continue;
      const d = hypot(e.x - p.x, e.y - p.y);
      if (d > reach) continue;
      const off = abs(angleDiff(aim, Math.atan2(e.y - p.y, e.x - p.x))) - (ENEMIES[e.kind].half ?? e.radius) / max(d, 1);
      const score = max(0, off) * 3 + d / reach * 0.35;
      if (off < 0.16 && score < low) [best, low] = [e, score];
    }
    if (best) {
      const size = (ENEMIES[best.kind].half ?? best.radius) + 16;
      fx.decal('corners', { x: best.x, z: best.y, y: 4, r: size, color: '#ffe0a0', alpha: 0.7, glow: 1.1, over: true });
    } else {
      const d = p.craft === 'ship' ? 720 : 460;
      fx.decal('corners', { x: p.x + p.dx * d, z: p.y + p.dy * d, y: 0, a: PI / 4, r: 15, color, alpha: 0.45, glow: 1, over: true });
    }
  }

  private ride(p: Player, aim: number, blink: boolean, dt: number, pose: number): void {
    const { fx } = this;
    const t = this.clock;
    const mech = p.craft === 'strider';
    const color = slotColor(p.slot);
    const a = this.actor(`p${p.id}`, `${p.craft}:${p.hero}:${p.slot}`, p.x, p.y, (o) => {
      const r = (mech ? strider : skiff)(p.hero, color);
      o.root.add(r.root);
      [o.skin, o.yaw, o.drop] = [r.skins[0], aim, r.drop];
      o.root.userData.ride = r;
    });
    const r = a.root.userData.ride as Ride3;
    this.go(a, p.x, p.y, 0, dt);
    const speed = hypot(a.vx, a.vy);
    const limp = p.state === 'down' || p.state === 'dead';
    const way = speed > 60 ? Math.atan2(a.vy, a.vx) : aim;
    // A skiff points where it slides; a Strider squares up to what it is shooting.
    const face = mech || p.state === 'dodge' ? aim : aim + clamp(angleDiff(aim, way), -1.2, 1.2) * 0.8;
    const turn = angleDiff(a.yaw, face);
    Renderer.turn(a, face, dt, mech ? 9 : 11);
    const leap = p.state === 'dodge' ? p.t / (mech ? STRIDER.leap.ticks : SKIFF.dash.ticks) : 0;
    r.pose(t, pose, { speed, leap, course:angleDiff(a.yaw, way), fire: t - (this.fired.get(p.id) ?? -9) < 0.12 ? 1 : 0, limp, lean: clamp(turn * 1.3, -0.5, 0.5), aim: clamp(angleDiff(a.yaw, aim), -0.6, 0.6) });
    r.pilot.setMood(limp ? 'shut' : p.state === 'dodge' ? 'angry' : 'open');
    Renderer.tint(a, dt, [1.5, 0.3, 0.2]);
    if (blink) a.skin!.flash.value.setRGB(0.14, 0.14, 0.2);
    r.skins[1]!.flash.value.copy(a.skin!.flash.value);
    if (p.state === 'parry' && p.t < PLAYER.parry.to) fx.decal('ring', { x: p.x, z: p.y, y: 40, r: 74, color: '#9fe6ff', glow: 1.6 });
    if (!mech && speed > 160 && Math.random() < 0.7) fx.spark('smoke', p.x - (a.vx / speed) * 50, 8, p.y - (a.vy / speed) * 50, { size: 24, to: 2.4, life: 0.6, speed: 60, jitter: 26, up: 50, color: '#fff0dc', alpha: 0.7 });
    if (mech && p.state === 'dodge') fx.decal('fan', { x: p.x + p.dx * (1 - leap) * 200, z: p.y + p.dy * (1 - leap) * 200, y: 2, r: STRIDER.stomp.radius, k: leap, color: color, alpha: 0.5 });
  }

  /** Searchlights, sight cones and lamps: whatever this mission's rules need you to see. */
  private rules(view: View): void {
    const stage = STAGES[view.stage];
    const { fx } = this;
    for (const l of stage.lights ?? []) {
      const [x, z] = lightAt(l, view.tick);
      const hot = view.enemies.some((e) => e.state === 'sleep' && hypot(e.x - x, e.y - z) < STEALTH.shout);
      const color = hot ? '#ffe8a0' : '#8a98c8';
      fx.decal('pool', { x, z, y: 3, r: l.r, color, glow: hot ? 1.5 : 0.7, alpha: 0.85 });
      fx.decal('ring', { x, z, y: 4, r: l.r, color, glow: hot ? 1.8 : 0.8, alpha: 0.9 });
      fx.rod(V(l.x, 520, l.y - 260), V(x, 6, z), 26, color, 0.5, 0.1);
    }
    if (stage.rule === 'stealth') {
      for (const e of view.enemies) {
        if (e.state !== 'sleep') continue;
        const k = clamp(e.pause / STEALTH.notice, 0, 1);
        const color = k > 0.05 ? '#ffb03a' : '#8fd8ff';
        fx.decal('fan', { x: e.x, z: e.y, y: 2, a: Math.atan2(e.dy, e.dx), r: ENEMIES[e.kind].sight * 0.72, half: STEALTH.cone, k, color: k > 0.6 ? '#ff5a3a' : color, alpha: 0.32 + k * 0.5 });
        if (k > 0.05) fx.label('?', e.x, (TALL[e.kind] ?? 62) + 96, e.y, this.cam.h * (0.04 + k * 0.03), k > 0.6 ? '#ff6a4a' : '#ffd23a', 1);
      }
    }
    const dark = stage.rule === 'dark';
    if (dark && !this.lamps.length) for (let i = 0; i < 4; i++) { const s = new THREE.SpotLight('#ffe8b8', 0, 900, 0.62, 0.55, 0); this.lamps.push(s); this.scene.add(s, s.target); }
    if (!dark && this.lamps.length) { for (const s of this.lamps) { s.removeFromParent(); s.target.removeFromParent(); s.dispose(); } this.lamps.length = 0; }
    this.lamps.forEach((s, i) => {
      const p = view.players[i];
      s.intensity = p && p.state !== 'dead' ? 3.4 : 0;
      if (!p) return;
      s.position.set(p.x - p.dx * 30, 120, p.y - p.dy * 30);
      s.target.position.set(p.x + p.dx * 300, 20, p.y + p.dy * 300);
      if (p.state !== 'dead') fx.decal('fan', { x: p.x, z: p.y, y: 3, a: Math.atan2(p.dy, p.dx), r: LAMP.reach, half: LAMP.half, k: 0, color: '#ffe8b0', alpha: 0.22 });
    });
  }

  private enemy(e: EnemyView, view: View, dt: number, pose: number): void {
    const def = ENEMIES[e.kind];
    const space = STAGES[view.stage].mode === 'space';
    const boss = isBoss(e.kind);
    const aim = Math.atan2(e.dy, e.dx);
    const a = this.actor(`e${e.id}`, e.kind, e.x, e.y, (o) => {
      const b = enemyBody(e.kind);
      o.root.add(b.root);
      if (e.elite) o.root.scale.setScalar(1.22);
      [o.skin, o.yaw, o.drop] = [b.skin, def.half ? (e.dx < 0 ? PI : 0) : aim, b.dispose ?? (() => b.skin.dispose())];
      o.root.userData.pose = b.pose;
      o.root.userData.muzzle = b.muzzle;
      o.root.userData.half = space ? def.half ?? (boss ? def.radius : 0) : 0;
    });
    // Submerged bosses have a negative z; ships ride level; batteries sit on their parent's deck.
    const lift = e.parent ? 34 : space ? sin(this.clock * 1.1 + e.id) * 5 : 0;
    this.go(a, e.x, e.y, e.z + lift, dt);
    a.root.visible = e.z > -90;
    const speed = hypot(a.vx, a.vy);
    const steady = e.state === 'active' || e.state === 'recover';
    if (def.half) Renderer.turn(a, e.dx < 0 ? PI : 0, dt, 2.4);
    else Renderer.turn(a, aim, dt, steady ? 30 : 13);
    const warning = boss ? threat(view, e as BossView) : undefined;
    const s = bodyState(e, speed, angleDiff(a.yaw, aim), warning);
    (a.root.userData.pose as (t: number, dt: number, s: BodyState) => void)(this.clock + e.id * 1.7, pose, s);
    if (e.move === 'farewell' || e.state === 'plead') {
      this.song(e, a, aim);
      return;
    }
    if (e.kind==='tessaly' && s.act==='dead') {
      Renderer.tint(a,dt,[.72,.62,.54]);
      return;
    }
    if (space && s.act === 'dead') a.root.rotation.z = lerp(a.root.rotation.z, -0.35, min(1, dt));
    if (s.act === 'dead') {
      if (space) a.root.userData.doomed = this.clock;
      else a.skin!.fade(clamp(1.6 - e.t / 90, 0, 1));
      if (boss && Math.random() < 0.16) (space ? this.blasts.burst.bind(this.blasts) : this.fx.boom.bind(this.fx))(e.x + (Math.random() - 0.5) * (def.half ?? def.radius) * 2, 30 + Math.random() * 70, e.y + (Math.random() - 0.5) * def.radius * 2, 40 + Math.random() * 50);
    }
    // The hunter's cloak fails in stages. Hollow crew fade outside lamplight.
    const thin = e.kind === 'mirage' ? silhouette(e,this.clock) : e.kind === 'wraith' && STAGES[view.stage].rule === 'dark' && !isLit(view.players, e) ? 0.3 : 1;
    if (s.act !== 'dead' && (e.kind === 'mirage' || e.kind === 'wraith')) {
      const now = lerp((a.root.userData.thin as number | undefined) ?? 1, thin, min(1, dt * 9));
      a.root.userData.thin = now;
      a.skin!.fade(now);
    }
    Renderer.tint(a, dt, def.half || def.heavy ? [1.12, .53, .22] : [.72, .62, .54]);
    if (e.bound > 0) a.skin!.flash.value.setRGB(0.16, 0.34, 0.45);
    // A last-moment glint says "now".
    if (s.act === 'wind' && s.k > 0.7) a.skin!.flash.value.addScalar((.5 + .5 * sin(this.clock * 38)) * (calm ? .06 : space ? .11 : .3));
    if (e.elite) this.fx.decal('marker', { x: e.x, z: e.y, a: aim, r: e.radius + 14, color: '#ffb03a', glow: 1.4, alpha: 0.7 });

    if (warning) {
      const mark = contact(e as BossView);
      if (mark && e.state !== 'dead') this.fx.label(mark, e.x, 231 + Math.max(0, e.z), e.y, this.cam.h * 0.04, '#ffe3a2');
      const area = footprint(view, e as BossView, warning);
      if (area) {
        const { kind, hot, y, ...shape } = area;
        this.fx.decal(kind, {
          ...shape, z: y, y: space ? 0 : 2, k: hot ? 1 : warning.k,
          color: warning.cue === 'parry' ? PARRY : DANGER,
          alpha: hot ? (kind === 'ram' ? .68 : 1) : .55 + warning.k * .45, glow: hot ? 1.5 : 1,
        });
      }
      if (e.z < -20 && Math.random() < 0.5) this.fx.spark('smoke', e.x, 6, e.y, { n: 2, size: 36, to: 1.8, life: 0.5, speed: 120, jitter: 70, color: '#f0dcc8', up: 60 });
      return;
    }
    if (s.act === 'wind') this.fx.label('!', e.x, (space ? 55 : (TALL[e.kind] ?? 62) + 90) + s.k * 8, e.y, this.cam.h * (space ? 0.026 : 0.045), '#ffd23a', min(1, s.k * 4) * (space ? 0.8 : 1));
    if (e.hp < e.maxHp && e.hp > 0) this.fx.bar(e.x, space ? 62 : (TALL[e.kind] ?? 62) + 84, e.y, def.half ? 130 : 52, e.hp / e.maxHp, e.elite ? '#ffb03a' : '#ff6a5a', this.cam.h * 0.007);
  }

  /** On a ceasefire the singer answers, banks and swims into the distant cloud.
   * All motion follows the combat clock so a late join sees the same animal. */
  private song(e: EnemyView, a: Actor, aim: number): void {
    const departing = e.move === 'farewell';
    const t = e.t / 60;
    const k = departing ? clamp(t / 5.35, 0, 1) : 0;
    const l = k * k * (3 - 2 * k);
    const turn = clamp(k * 2.6, 0, 1);
    const drift = sin(t * 1.82);
    const beat = (.5 + .5 * sin(t * 4.3)) ** 2;
    const color = departing ? '#ffc7fb' : '#6bffed';
    const x = e.x + cos(aim) * (k * 635 - l * 361);
    const z = e.y + sin(aim) * k * (1 - k) * 469 - l * 1330;
    a.root.position.set(x, 14 * drift + l * 160, z);
    a.root.rotation.set(.22 * turn * (1 - l), -aim - angleDiff(aim, -PI * .5) * turn, drift * .072 + (1 - k) * turn * .26, 'YXZ');
    a.root.scale.setScalar(1 - .57 * l);
    a.skin!.flash.value.setRGB(.04 + beat * .08, .11 + beat * .16, .19 + beat * .22);
    if (departing) a.skin!.fade(clamp((1 - k) * 4, 0, 1));
    for (let i = 0; i < 3; i++) {
      const q = (t / 3.6 + i / 3) % 1;
      this.fx.decal('ring', { x, z, y: -8, r: 112 + q * 380, color, glow: 1.16, alpha: (1 - q) ** 2 * (1 - l) * .44 });
    }
    for (let j = 0; j < 14; j++) {
      const u = (j * .618 + t * .18) % 1;
      const angle = t * .32 + 2.39 * j;
      this.fx.decal('pool', { x: x + cos(angle) * (230 + 125 * u), z: z + sin(angle) * (148 + 125 * u),
        y: u * 141, r: 4.6 + sin(angle * 2) * 2, glow: 2.1, color, alpha: sin(u * PI) * (1 - l) });
    }
  }

  private hazard(h: Hazard, view: View): void {
    const { fx } = this;
    const foe = !h.owner;
    const space = STAGES[view.stage].mode === 'space';
    const y = space ? -1 : 2.5;
    const wait = h.delay > 0;
    const k = h.warn ? 1 - h.delay / h.warn : 1;
    if (h.kind === 'lightning') {
      const violet = '#ac6aff';
      if (wait) {
        fx.decal('fan', { x: h.x, z: h.y, y, r: h.r, k, color: violet, alpha: .48 + .38 * k });
        fx.decal('ring', { x: h.x, z: h.y, y: y + 6, r: h.r, color: violet, glow: 1.12, alpha: .68, over: true });
        fx.decal('ring', { x: h.x, z: h.y, y: y + 8, r: h.r * (2 - k), color: '#b299ff', alpha: .34, over: true });
      }
      if (!wait || k > .6) {
        const alpha = wait ? .07 + (k - .6) * .42 : h.life / STORM.life;
        const seed = h.id + (calm ? 0 : Math.floor(h.life / 6)) * 19;
        let from = V(h.x, 3, h.y);
        for (let i = 1; i < 14; i++) {
          const a = i * 13.71 + seed;
          const to = V(h.x - 24 * i + 62 * sin(a), 61 * i, h.y + 28 * cos(a) - 30 * i);
          fx.rod(from, to, 23, violet, 2.8, alpha * .55);
          fx.rod(from, to, 7, '#d9f9ff', 2.4, alpha);
          if (i % 3 === 1) {
            const fork = V(to.x + 95 * cos(a), to.y + 32, to.z + 82);
            fx.rod(to, fork, 5.4, '#c7adff', 2, alpha);
            fx.rod(fork, V(fork.x + 93 * cos(a), fork.y - 62, fork.z + 15), 3.2, '#efe5ff', 2, alpha);
          }
          from = to;
        }
        fx.light(h.x, 70, h.y, violet, 2.2 * alpha);
      }
    } else if (h.kind === 'blast') {
      fx.decal('fan', { x: h.x, z: h.y, y, r: h.r, k, color: DANGER, alpha: 0.6 + k * 0.4 });
      // The shell itself, falling.
      if (wait && h.delay < 26 && h.warn > 30) fx.rod(V(h.x, h.delay * 34, h.y), V(h.x + 14, h.delay * 34 + 90, h.y - 20), 7, '#ffb45a', 2.2);
    } else if (h.kind === 'ring') {
      if (wait) fx.decal('fan', { x: h.x, z: h.y, y, r: max(60, h.r), k, color: DANGER });
      else fx.decal('ring', { x: h.x, z: h.y, y: y + 6, r: h.r, color: foe ? DANGER : '#ffd88a', glow: 1.7, alpha: clamp(1.5 - h.r / h.max, 0.25, 1) });
    } else if (h.kind === 'pool') {
      if (wait) return;
      fx.decal('pool', { x: h.x, z: h.y, y, r: h.r, color: foe ? '#ff5a3a' : '#5affa8', glow: 1.2, alpha: min(1, h.life / 40) * 0.9 });
      if (Math.random() < 0.15) fx.spark('dot', h.x, 8, h.y, { size: 16, life: 0.8, up: 90, jitter: h.r * 1.3, color: foe ? '#ff8a4a' : '#8affc0', glow: 2 });
    } else {
      const src = foe && space && h.from ? view.enemies.find((e) => e.id === h.from) : undefined;
      const half = src ? ENEMIES[src.kind].half ?? 0 : 0;
      // The player's comes out of the eye in the bow; anybody else's starts at the skin of the ship, not in the middle of it
      const from = h.owner ? SHIP.half + 6 : src ? min((half + src.radius * 0.6) / max(0.01, abs(cos(h.a))), (src.radius * 0.8) / max(0.01, abs(sin(h.a)))) : 0;
      const bow = h.owner && this.actors.get(`p${h.owner}`)?.bow;
      const { x, z, y: high } = bow ? bow.getWorldPosition(new THREE.Vector3())
        : { x: h.x + cos(h.a) * from, z: h.y + sin(h.a) * from, y: space ? 4 : 46 };
      if (wait) {
        fx.decal('lane', { x, z, y, a: h.a, r: h.r, len: h.len, k, color: DANGER });
        return;
      }
      const along = bow ? (x - h.x) * cos(h.a) + (z - h.y) * sin(h.a) : from;
      fx.beam(x, high, z, h.a, h.len - along, h.r, foe ? '#ff5a3a' : '#ffb83a', min(1, h.life / 8));
      if (!foe) this.shake = max(this.shake, 9);
      fx.light(x + cos(h.a) * 260, high, z + sin(h.a) * 260, foe ? '#ff7a4a' : '#ffd88a', 1.6);
      if (!space) fx.decal('lane', { x, z, y, a: h.a, r: h.r, len: h.len, k: 1, color: foe ? DANGER : GOLD, alpha: 0.6 });
    }
  }

  private threads(view: View): void {
    const up = view.players.filter((p) => p.state !== 'dead' && p.state !== 'down');
    const taut = new Set([...tautThreads(view.players)].map(([a, b]) => `${a.id}-${b.id}`));
    const end = (p: Player) => {
      const f = this.actors.get(`p${p.id}`)?.fig;
      return f && p.state === 'thread' ? f.hand.getWorldPosition(V(0, 0, 0)) : V(p.x, onGround(p.craft) ? 62 : 4, p.y);
    };
    for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
      const [p, q] = [up[i]!, up[j]!];
      const tight = taut.has(`${p.id}-${q.id}`);
      const ready = p.state === 'thread' || q.state === 'thread';
      const d = hypot(p.x - q.x, p.y - q.y);
      const reach = PLAYER.thread.range * (onGround(p.craft) ? 1 : 1.7);
      if (d > reach || (!tight && !ready && d > reach * 0.6)) continue;
      const [a, b] = [end(p), end(q)];
      const sag = tight ? 0 : 44 * (1 - d / reach) + 8;
      const n = tight ? 14 : 9;
      const at = (u: number) => a.clone().lerp(b, u).add(V(0, -sin(u * PI) * sag + (tight ? sin(u * PI * 5 + this.clock * 70) * 2.4 * sin(u * PI) : 0), 0));
      for (let s = 0; s < n; s++) {
        this.fx.rod(at(s / n), at((s + 1) / n), tight ? 3.4 : 1.3, tight ? '#c8f6ff' : ready ? '#ffd88a' : '#dfe8ff', tight ? 2.4 : 1.1, tight ? 1 : ready ? 0.85 : 0.35);
      }
      if (tight && Math.random() < 0.5) this.fx.spark('dot', lerp(a.x, b.x, Math.random()), a.y, lerp(a.z, b.z, Math.random()), { size: 18, life: 0.35, speed: 60, color: '#a8f0ff', glow: 2.4 });
    }
  }

  // ---- scenery you can use

  private support(view: View, t: number) {
    const { fx } = this;
    const space = STAGES[view.stage].mode === 'space';
    for (const p of view.players) {
      const seat = view.sortie.support[p.id];
      if (!seat) continue;
      if (seat.window > 0) fx.decal('dial', { x:p.x, y:space?-12:3, z:p.y, r:p.craft==='ship'?145:67,
        color:'#6af6ee', k:seat.window/COUNTER_TIME, alpha:.82, glow:1.32, over:true });
      const pass=seat.flight;
      if (!pass || view.wipe) continue;
      const { x, y:z, angle, rank, age } = pass;
      const radius=flybyRadius(view.stage);
      const gold=rank===6;
      const color=gold?'#ffcd69':'#63fff4';
      if (age<OVERHEAD) {
        fx.decal('corners',{x,y:space?-11:5,z,r:radius*(1.03-.63*age/OVERHEAD),a:angle,
          alpha:.96,color,glow:1.11,over:true});
        fx.decal('ring',{x,y:space?-9:5,z,r:radius,alpha:.35,color,glow:1.29});
      }
      const dx=cos(angle), dz=sin(angle);
      for (let i=0; i<(rank>=4 ? 2 : 1); i++) {
        const actor=this.actor('wing'+p.id+'-'+i,gold?'gold':'rescue',x,z,o=>{
          const kite=interceptor(gold);
          o.root.add(kite.root);
          o.root.scale.setScalar((space?1.38:1.07)*(i?.85:1));
          o.drop=kite.dispose;
          o.update=now=>kite.set(now,calm?.41:1);
        });
        // Dive under power, fire across the mark and bank out to opposite sides.
        const u=(age-OVERHEAD-i*4)/35;
        const side=i?-1:1;
        const v=space?836:614;
        const length=v*u-46;
        const lift=(space?106:134)+u*u*72;
        const spread=side*((space?106:79)+u*u*135);
        const root=actor.root;
        root.position.set(x+dx*length-dz*spread,lift,z+dz*length+dx*spread);
        root.rotation.set(calm?0:side*(.14-u*.92),-angle-Math.atan2(270*side*u,v),Math.atan2(144*u,v),'YZX');
        actor.update(t);
        if (age<OVERHEAD-12 || age>OVERHEAD+3) continue;
        const target=V(x,space?15:37,z);
        for(const s of [-1,1]){
          const start=root.localToWorld(V(-6,-3,34*s));
          const shot=clamp((age-OVERHEAD+12-(s>0 ? 4 : 0))/8,0,1);
          if (shot>0 && shot<1) {
            const tip=start.clone().lerp(target,shot);
            fx.rod(start.lerp(target,max(0,shot-.67)),tip,3.67,color,1.67,.89);
          }
        }
      }
    }
  }

  private rescue(view: View, t: number) {
    if (view.stage === 'orihime') return;
    const space = STAGES[view.stage].mode === 'space';
    const r = rescueRadius(view.stage);
    const { fx } = this;
    for (const [i,signal] of SIGNALS[view.stage].entries()) {
      const call = view.sortie.calls[i]!;
      if (!onAir(call,signal)) continue;
      const { x, y:z } = signal;
      const progress = call.progress/WINCH;
      const a = this.actor('pod'+i,'petrel',x,z, o => {
        const pod = petrel();
        o.root.add(pod.root);
        o.root.scale.setScalar(space ? 1.15 : .98);
        o.drop = pod.dispose;
      });
      const phase = calm ? 0 : t + i*2.31;
      const h = (space ? -5 + 6*sin(phase*1.72) : 48) + progress*progress*29;
      a.root.position.set(x,h,z);
      a.root.rotation.set(space ? -.88+.13*cos(phase*1.61) : -.16, -1.24+.21*sin(phase*.47), space ? .38+.29*sin(phase*.81) : .05,'YXZ');
      const color = progress ? '#72ffd1' : call.left! < 480 ? '#ffad66' : '#64e8ff';
      const y = space ? -24 : 5;
      fx.decal('pool',{x,y,z,r,color,alpha:.20,glow:.79});
      fx.decal('ring',{x,y:y+1,z,r,color,alpha:.68,glow:.84});
      const pulse = (phase*.7)%1;
      if (!calm) fx.decal('ring',{x,y:y+2,z,r:r*(.21+.77*pulse),color,alpha:.4*(1-pulse),glow:.89});
      if (!progress) continue;
      fx.decal('dial',{x,y:y+5,z,r:r+12,k:progress,color:'#ffdb8c',over:true,alpha:.83,glow:1.02});
      for (const p of view.players) {
        if (!isStanding(p) || p.state === 'held' || hypot(p.x-x,p.y-z)>r) continue;
        const start = V(p.x,space?5:57,p.y);
        const end = V(x,h+13,z);
        fx.rod(start,end,2.2,color,1.65,.93);
        const charge = (phase*2.41)%1;
        fx.rod(start.lerp(end,charge),end.clone().lerp(start,.76),4.44,'#ffeac4',1.98,.89);
      }
    }
  }

  private shuttle(leg: 'launch' | 'pickup', pad: { x: number; y: number }, progress: number): void {
    const craft = this.actor('shuttle', leg, pad.x, pad.y, o => {
      const lander = blueOne(this.fx, pad.x, pad.y, leg);
      o.root.add(lander.root);
      o.drop = lander.dispose;
      o.update = k => lander.set(this.clock, k);
    });
    craft.update(progress);
  }

  private things(view: View, t: number, dt: number): void {
    const stage = STAGES[view.stage];
    this.rescue(view,t);
    this.support(view,t);
    const { floor } = envOf(view);
    const here = (x: number, y: number) => stage.mode === 'space' || floor.some((f) => inside(f, x, y, 0));
    const put = (id: string, kind: Thing, x: number, y: number, tier = 0, size = 1) => {
      const a = this.actor(id, `${kind}${tier}`, x, y, (o) => {
        const p = thing(kind, tier);
        p.root.scale.setScalar(size);
        o.root.add(p.root);
        o.update = () => p.tick?.(this.clock);
      });
      a.root.position.set(x, stage.mode === 'space' ? -10 : 0, y);
      a.update(0);
    };
    const port=terminal(view);
    const powered=view.stage==='nightforge'&&view.sortie.bank===-1;
    if(port||powered){
      const {kind,x,y}=port??MAINS;
      put('transfer',kind,x,y,Number(powered));
      if (port) {
        const progress=(view.sortie.transfer?.ticks??0)/TRANSFER_TICKS;
        const radius=RELIEF_RANGE;
        this.fx.decal('ring',{x,y:6,z:y,r:radius,color:'#ffc66f',alpha:.72,glow:.85});
        if(progress)this.fx.decal('dial',{x,y:8,z:y,r:radius+8,k:progress,color:'#a3ffdc',over:true,alpha:.94,glow:1.08});
      }else for(const side of [-1,1]){
        // Feed the two generator stacks underneath the walkway.
        this.fx.rod(V(x,39,y),V(side*300,72,-230),3.4,'#ffaf52',1.53,.77);
      }
    }
    const wide = stage.mode === 'space' ? 1.15 : 1;
    const site = stage.recovery;
    // Blue One leaves immediately after unloading. Only the first landing
    // shows this flight. Checkpoint respawns and late joins skip it.
    if (view.stage === 'mars' && t - this.launchAt < LAUNCH_SECONDS) {
      this.shuttle('launch', MARS_LANDING, (t - this.launchAt) / LAUNCH_SECONDS);
    }
    if (site && here(site.x, site.y)) {
      const { x, y, radius: r } = site;
      const a = this.actor('site', 'crater', x, y, (o) => {
        const crater = crashSite();
        o.root.add(crater.root);
        o.root.position.set(x, 1, y);
        o.update = (k) => crater.set(this.clock, k);
        o.drop = crater.dispose;
      });
      const k = view.recovery < 0 ? -1 : min(1, view.recovery / site.ticks);
      a.update(k);
      if (k >= 0 && !view.complete) {
        this.fx.decal('pool', { x, z: y, y: 7, r, color: '#62f4ed', alpha: 0.43, glow: 1.2 });
        this.fx.decal('ring', { x, z: y, y: 10, r, color: '#77edff', alpha: 0.88, glow: 1.3 });
        this.fx.decal('dial', { x, z: y, y: 12, r: r + 14, k, color: '#ffe3a1', glow: 1.6, over: true });
      }
    }
    stage.lamps.forEach((l, i) => here(l.x, l.y) && put(`lamp${i}`, stage.mode === 'space' ? 'buoy' : 'beacon', l.x, l.y - (stage.mode === 'space' ? 250 : 0), 0, stage.mode === 'space' ? 0.85 : 1));
    stage.chests.forEach((c, i) => here(c.x, c.y) && put(`chest${i}`, view.chests & (1 << i) ? 'chestOpen' : 'chest', c.x, c.y, c.tier, wide));
    stage.secrets.forEach((s, i) => here(s.x, s.y) && !(view.open & (1 << i)) && put(`secret${i}`, stage.mode === 'space' ? 'signal' : 'crackWall', s.x, s.y));
    stage.exits.forEach((e, i) => {
      if (e.secret !== undefined) {
        if (view.open & (1 << e.secret)) put(`exit${i}`, 'secretExit', e.x, e.y, 0, stage.mode === 'space' ? 2.4 : 1);
        return;
      }
      if (!view.complete || !here(e.x, e.y) || yieldedVane(view)) return;
      if (!site) {
        put(`exit${i}`, 'exit', e.x, e.y, 0, stage.mode === 'space' ? 2.4 : 1);
        return;
      }
      const k = 1 - shuttleETA(view) / site.approach;
      this.shuttle('pickup', site.pad, k);
      this.fx.decal('ring', { x: e.x, z: e.y, y: 7, r: GROUND_EXIT_RADIUS, color: '#44e9e1', alpha: .69 });
      if (k < 1) this.fx.decal('dial', { x: e.x, z: e.y, y: 9, r: GROUND_EXIT_RADIUS + 14, k, color: '#ffc57a', alpha: .75 });
    });
    stage.spots?.forEach((s, i) => {
      if (s.kind === 'look') return;
      if (s.kind !== 'crew') {
        // The cabinet is part of the club's scenery, complete with its neon tubes.
        if (s.kind !== 'jukebox') put(`spot${i}`, s.kind, s.x, s.y);
        if (view.players.some(p => hypot(p.x - s.x, p.y - s.y) < 310)) {
          const names = {helm:'Navigation', bench:'Workbench', training:'Training deck', jukebox:'Jukebox'};
          this.fx.label(names[s.kind], s.x, s.kind === 'helm' ? 206 : 160, s.y, 22, '#ffe2a8');
        }
        return;
      }
      if (!s.who || view.players.some((p) => p.hero === s.who)) return;
      const who = s.who;
      const post = POSTS[who] ?? { anim: 'idle' as const, yaw: PI / 2 };
      const a = this.actor(`spot${i}`, `crew:${who}`, s.x, s.y, (o) => {
        const f = person(who);
        o.root.add(f.root);
        if(who==='maro'){
          o.command=commandChair(f);
          o.root.add(o.command.chair);
        }
        [o.fig, o.yaw, o.update, o.drop] = [f, post.yaw, dressCrew(who, f), () => {o.command?.dispose(); f.dispose();}];
      });
      a.root.position.set(s.x, a.command ? BRIDGE.upper : 0, s.y);
      const near = view.players.reduce((b, p) => (hypot(p.x - s.x, p.y - s.y) < hypot(b.x - s.x, b.y - s.y) ? p : b), view.players[0]!);
      const close = near && hypot(near.x - s.x, near.y - s.y) < 230;
      Renderer.turn(a, close ? Math.atan2(near.y - s.y, near.x - s.x) : post.yaw, dt, 7);
      const talks = this.talking === who;
      // Work stops when somebody comes up; whoever is sitting down stays there
      a.update(t);
      a.fig!.play(post.anim === 'sit' ? 'sit' : talks ? 'talk' : close && post.anim !== 'ease' ? 'idle' : post.anim, 0, t + i * 3, dt, 0);
      const blink=(t+i)%3.7<.13;
      if(a.command){
        // A visitor turns the whole chair. The hands stay on both rests.
        const call=this.commandCall;
        if(call){
          const {t:local,len,lead,tail,level}=call;
          a.command.transmit(t,{t:local,len,insert:false},level,lead,tail);
          a.fig!.speak('calm',level,blink);
        } else {
          a.command.pose(t);
          a.fig!.setMood(talks&&sin(t*22)>0?'talk':blink?'shut':'open');
        }
      } else a.fig!.setMood(talks&&sin(t*22)>0?'talk':blink?'shut':'open');
      if (close) this.fx.label(CAST[who].name, s.x, 172, s.y, 23, '#ffe2a8');
      // Something new to say
      if (!close && hasNews(view.campaign, s)) this.fx.label('…', s.x, 176 + sin(t * 3 + i) * 4, s.y, 54, '#ffd23a');
    });
    for (const g of view.pickups) put(`g${g.id}`, g.kind, g.x, g.y, 0, wide);
  }

  private gate(id: StageId, room: number, dt: number, crew: Player[]): void {
    const stage = STAGES[id];
    const area = stage.rooms[room]?.area;
    const key = `${id}:${room}`;
    const u = this.fence.material.uniforms;
    if (!area && !this.fence.visible) return;
    if (area && this.fenceKey !== key) {
      const pts: [number, number][] = area.kind === 'rect' ? [[area.x0, area.y0], [area.x1, area.y0], [area.x1, area.y1], [area.x0, area.y1]] : Array.from({ length: 72 }, (_, i) => [area.x + cos((i / 72) * PI * 2) * area.r, area.y + sin((i / 72) * PI * 2) * area.r]);
      this.fence.geometry.dispose();
      const [pattern, color, spacing] = PERIMETER[stage.theme] ?? [0, '#ff6352', 180];
      this.fence.geometry = curtainWall(pts, stage.mode === 'space' ? 160 : 106, spacing);
      u.uPattern!.value = pattern;
      (u.uColor!.value as THREE.Color).set(color);
      this.fenceKey = key;
      u.uA!.value = 0;
    }
    u.uT!.value = calm ? 0 : this.clock;
    (u.uCrew!.value as THREE.Vector2[]).forEach((at, i) => {
      const p = crew[i];
      if (p && p.state !== 'dead') at.set(p.x, p.y);
      else at.set(100000, 100000);
    });
    const target = !area ? 0 : stage.mode === 'space' ? .54 : 1;
    u.uA!.value = lerp(u.uA!.value as number, target, min(1, dt * (area ? 4 : 6)));
    this.fence.visible = !!area || u.uA!.value >= .02;
  }

  // ---- camera

  private frame(view: View, mine: number[], dt: number): void {
    const space = STAGES[view.stage].mode === 'space';
    const alive = view.players.filter((p) => p.state !== 'dead');
    const own = alive.filter((p) => mine.includes(p.id));
    const focus = own.length ? own : alive.length ? alive : view.players;
    if (!focus.length) return;
    const dying = view.enemies.find((e) => isBoss(e.kind) && e.state === 'dead' && e.move !== 'farewell');
    if (space && dying) this.wreck = { x: dying.x, y: dying.y, until: this.clock + 2.4 };
    const opponents = view.active >= 0 ? view.enemies.filter(e => isBoss(e.kind) && e.room === view.active && e.state !== 'dead' && e.state !== 'sleep') : [];
    const boss = opponents.length > 1 ? {
      x: opponents.reduce((x,e) => x + e.x, 0) / opponents.length,
      y: opponents.reduce((y,e) => y + e.y, 0) / opponents.length,
    } : opponents[0] ?? (this.clock < this.wreck.until ? this.wreck : undefined);
    const theme = STAGES[view.stage].theme;
    const open = hasLand(theme) || theme === 'forge' || theme === 'box' || theme === 'derelict';
    const fighting = view.active >= 0 || focus.length > 1;
    let pitch = space ? .77 : !open ? .87 : hasLand(theme) ? (fighting || calm ? .6 : .354) : (fighting || calm ? .79 : .39);
    const fov = open ? 53 : FOV;
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const pts = [...focus, ...(opponents.length ? opponents : boss ? [boss] : [])];
    const [x0, x1, z0, z1] = [min(...pts.map((p) => p.x)), max(...pts.map((p) => p.x)), min(...pts.map((p) => p.y)), max(...pts.map((p) => p.y))];
    const wide = focus.some((p) => p.craft === 'strider' || p.craft === 'skiff') ? 1.24 : 1;
    const near = wide * (space ? (focus.some((p) => p.craft === 'ship') ? 925 : 824) : open ? 796 : 690) * (this.screen.aspect < 1.3 ? 1.25 + max(0, 1 - this.screen.aspect) * 1.1 : 1);
    const pad = space ? 620 : 420;
    const fit = max((x1 - x0 + pad) / this.screen.aspect, (z1 - z0 + pad) * sin(pitch));
    const duel = !space && opponents.length ? groundFrame(pitch,fov) : undefined;
    const tall = duel ? max(139*wide,...opponents.map(e => 2*(TALL[e.kind]??92))) : 0;
    let h = clamp(max(fit,duel?.size(z1-z0,tall)??0), near, near * (space ? 1.75 : 1.65));
    const [px, pz] = [focus.reduce((s, p) => s + p.x, 0) / focus.length, focus.reduce((s, p) => s + p.y, 0) / focus.length];
    // Look a little where one person is aiming; look between everyone when there are more.
    const lead = focus.length === 1 ? (space ? 130 : 46) : 0;
    const one = focus[0]!;
    const pull = boss ? 0.4 : 0;
    let tx = (focus.length > 1 && !boss ? (x0 + x1) / 2 : lerp(px, boss?.x ?? px, pull)) + one.dx * lead;
    let tz = (focus.length > 1 && !boss ? (z0 + z1) / 2 : lerp(pz, boss?.y ?? pz, pull)) + one.dy * lead * .7 - (space ? 0 : open ? (pitch < .5 ? 230 : 86) : 26);
    if (duel) tz=duel.constrain(tz,h,z0,z1,tall);
    // Ease down to the two of them once the court is safe. No input
    // lock or camera cut. Keep the full field for couch play and
    // reduced motion. Project the two ground points in the new view.
    let yaw=0,rise=0;
    this.courtLight=0;
    if(!calm && video.cutins && dying?.kind==='tessaly' && view.complete
      && focus.length===1 && this.screen.aspect>=1.22){
      const dx=px-dying.x,dz=pz-dying.y;
      const {smoothstep}=THREE.MathUtils;
      const span=hypot(dx,dz);
      const still=span<181 && !one.moving && one.state!=='dodge';
      // Latch the line of action when the player stops beside her.
      // Start backing out as soon as they move, without changing input.
      if(still && !this.parley){
        const area=STAGES.nightforge.rooms[dying.room]?.area;
        const target=view.players.length===1 && dying.t<30 && span<DUEL_SPACE
          ? {x:dying.x+dying.dx*DUEL_SPACE,y:dying.y+dying.dy*DUEL_SPACE} : one;
        const angle=area?.kind==='circle'?courtAngle(dying,target,area):null;
        this.parley={start:this.clock,angle};
      }
      const shot=this.parley;
      if(shot && !still)shot.leave??=this.clock;
      const back=shot?.leave===undefined?0:smoothstep(this.clock-shot.leave,0,1.1);
      const age=shot?this.clock-shot.start:0;
      const push=shot?.angle==null?0:(1-back)*(1-smoothstep(span,213,405));
      yaw=(shot?.angle??0)*push*smoothstep(age,0,2.12);
      if(back===1)this.parley=undefined;
      const across=dx*cos(yaw)-dz*sin(yaw),depth=dx*sin(yaw)+dz*cos(yaw);
      pitch=lerp(pitch,.183,push);
      const tight=(1-smoothstep(span,168,290))*push;
      rise=60*tight;
      this.courtLight=tight*smoothstep(age,.22,1.68);
      const size=max(336-101*tight+.82*abs(depth),(abs(across)+193)/this.screen.aspect);
      const target=-depth/2-155*(1-tight);
      tx=lerp(tx,px-across*.5*cos(yaw)+target*sin(yaw),push);
      tz=lerp(tz,pz+across*.5*sin(yaw)+target*cos(yaw),push);
      h=lerp(h,min(h,size),push);
    }else this.parley=undefined;
    // Keep a single pilot clear of the action buttons on small touch screens.
    // Offset the target in world units so pointer projection stays exact.
    if (document.body.classList.contains('thumbs') && focus.length === 1 && STAGES[view.stage].mode !== 'hub') {
      const tall = innerHeight >= innerWidth;
      if (tall) {
        const reserve = innerHeight < 725 ? 178 : 232;
        const room = max(10, innerHeight * .49 - reserve);
        tz = max(tz, pz - h * (.5 - .5 / (1 + 2 * room / innerHeight)) / sin(pitch));
      } else if (innerHeight <= 520 && innerWidth < 850) {
        const bias = clamp((790 - innerWidth) * .24, 0, 55);
        tx += h * bias / innerHeight;
      }
    }
    const c = this.cam;
    const k = c.ready ? 1 - Math.exp(-dt * 4.6) : 1;
    c.x = lerp(c.x, tx, k);
    c.z = lerp(c.z, tz, k);
    c.h = lerp(c.h, h, c.ready ? 1 - Math.exp(-dt * 2) : 1);
    c.pitch = lerp(c.pitch, pitch, k);
    if (duel) {
      // Constrain the actual lens while it catches up with a charge, jump
      // or a room trigger. Local seats have priority over a distant boss.
      const [back,front]=[min(...focus.map(p=>p.y)),max(...focus.map(p=>p.y))];
      const frame=groundFrame(c.pitch,fov);
      c.h=max(c.h,min(near*1.65,frame.size(front-back,139*wide)));
      c.z=frame.constrain(c.z,c.h,back,front,139*wide);
    }
    c.ready = true;
    this.shake = calm ? 0 : this.shake * Math.exp(-dt * 8.5);
    const jolt = (n: number) => sin(this.clock * (71 + n * 23)) * this.shake * (video.shake/100) * (c.h / 760);
    const d = c.h / 2 / Math.tan(this.camera.fov * PI / 360);
    const travel=cos(c.pitch)*d;
    this.camera.position.set(c.x + sin(yaw)*travel + jolt(0), rise + sin(c.pitch) * d + jolt(1), c.z + cos(yaw)*travel + jolt(2));
    this.camera.rotation.set(-c.pitch, yaw, jolt(3) * 0.0006,'YXZ');
    const fog = this.scene.fog as THREE.Fog | null;
    if (fog) {
      const m = moodOf(STAGES[view.stage].theme).fog;
      fog.near=lerp(m[1]-1525,94,this.courtLight)+d;
      fog.far=lerp(m[2]-1525,899,this.courtLight)+d;
      fog.color.set(m[0]);
      if(this.courtLight)fog.color.lerp(this.ash,this.courtLight);
    }
    this.lights.aim(c.x, c.z);
  }

  /**
   * Build a mission behind the film that leads to it, so it opens without a hitch. Nothing shows: the film is drawn
   * over it in the same frame.
   */
  rehearse(view: View, mine: number[]): void {
    this.reset();
    // Exercise the pooled weapon flash and explosion during the unseen draw.
    // They expire on the next update and leave the shaders ready for combat.
    const start = STAGES[view.stage].start;
    this.fx.spark('dot', start.x, 20, start.y, { life: .001, alpha: 0 });
    this.blasts.ball(start.x, 20, start.y, 1, .001);
    this.draw(view, mine, 0, false);
    this.rehearsal = 'built';
    const job = this.linking = this.screen.compile(this.scene,this.camera);
    void job.then(() => {
      if (this.linking !== job) return;
      this.linking = null;
      if (this.rehearsal === 'built') this.rehearsal = 'ready';
    });
  }
  /** Once the programs are in, draw it once unseen: that sends the pictures and shadows to the graphics card. */
  dressRehearsal(): void {
    if (this.rehearsal !== 'ready') return;
    this.rehearsal = 'done';
    this.screen.render(this.scene, this.camera, this.clock);
  }

  /** A mission can be fully simulated while its first frame is still in black. */
  entering(stage: StageId): boolean {
    return stage !== this.stage || !!this.rehearsal || this.black > .68;
  }

  draw(view: View, mine: number[], dt: number, show = true): void {
    this.stop = max(0, this.stop - dt);
    // Hit-stop: the drawings hang for a few frames on a solid blow while the world carries on.
    const pose = this.stop > 0 ? dt * 0.06 : dt;
    this.clock += pose;
    const stage = STAGES[view.stage];
    const known = this.rehearsal && view.stage === this.stage;
    if (known || view.stage !== this.stage) {
      if (known) [this.rehearsal, this.cam.ready] = [null, false];
      else {
        this.reset();
        this.stage = view.stage;
        this.fleet.muster(view.stage);
      }
      this.black = 1;
      this.launchAt = view.stage === 'mars' && (!show || known || view.events.some(e => e.e === 'radio' && e.id === 'marsStart'))
        ? this.clock : -Infinity;
      this.lights.reach(stage.mode === 'space' ? 1500 : 980);
    }
    // A fitting, chart or cutaway can borrow the same lens between frames
    // without changing the stage. Restore this scene's grade on return.
    const mood = moodOf(stage.theme);
    const lens = this.screen.finish.uniforms;
    (lens.uShade!.value as THREE.Color).set(mood.shade);
    (lens.uSun!.value as THREE.Color).set(mood.warm);
    lens.uGrade!.value = .1;
    this.screen.glow(stage.theme === 'glass' ? .4 : stage.theme === 'ice' ? .7 : 1);
    rimLight.value.set(mood.rim).multiplyScalar(0.5);
    for (const a of this.actors.values()) a.seen = false;
    this.frame(view, mine, dt);
    this.camera.updateMatrixWorld();
    this.fx.begin(this.clock);
    this.place.update(view, this.scene, this.lights, this.clock, this.cam.x, this.cam.z, this.camera);
    if(show && dt>0 && view.stage==='orihime'){
      // Only a fully open or shut hatch arms the next motor cue. Two
      // crew on opposite sides of the sill still operate one set of doors.
      const travel=this.place.opening;
      if(this.hatch==='closed' && travel>.045){
        this.shipSound?.('hatch_part',.18,this.pan(0));
        this.hatch='opening';
      } else if(this.hatch==='open' && travel<.94){
        this.shipSound?.('hatch_seal',.18,this.pan(0));
        this.hatch='closing';
      }
      if(travel>=.999)this.hatch='open';
      if(travel<=.001)this.hatch='closed';
    }
    this.things(view, this.clock, dt);
    this.rules(view);
    for (const e of view.enemies) this.enemy(e, view, dt, pose);
    for (const p of view.players) this.player(p, view, mine.includes(p.id), dt, pose);
    const barrage = this.fleet.chase(view, this.clock, pose, this.cam, this.camera, this.fx);
    for (const h of view.hazards) if (h !== barrage) this.hazard(h, view);
    for (const b of view.shots) this.shot(b, view, stage.mode === 'space', dt);
    this.streaks = this.streaks.filter((q) => {
      q.t += dt;
      const at = (d: number) => q.from.clone().lerp(q.to, clamp(d / q.len, 0, 1));
      const head = q.t * 2600;
      if (head - 90 > q.len) return false;
      this.fx.rod(at(head - 90), at(head), 0.9, '#ffe2a0', 1.5, 0.8);
      return true;
    });
    this.threads(view);
    // Include the curtain in rehearsal even when the first room is some way ahead.
    this.gate(view.stage, show ? view.active : Math.max(0, view.active), dt, view.players);
    for (const [key, a] of this.actors) {
      if (a.seen) continue;
      const { doomed, half } = a.root.userData as { doomed?: number; half?: number };
      if (!half || doomed === undefined || this.clock - doomed > 0.8) {
        this.drop(key, a);
        continue;
      }
      this.actors.delete(key);
      const boss = half > 170;
      this.hulks.push({ a, t: 0, next: 0, half, boss });
    }
    this.sinking(dt, pose);
    this.fleet.update(view, this.clock, pose, this.cam.x, this.cam.z, this.fx, this.blasts);
    this.blasts.update(pose);
    this.rubble.update(pose);
    // Keep the stroke, face and shoulders visible during close combat.
    if (video.damage) for (const p of view.players) {
      if (p.state === 'dead' || !onGround(p.craft)) continue;
      const lift = p.craft === 'strider' ? 87 : p.craft === 'skiff' ? 32 : 0;
      this.fx.protect(V(p.x, 74 + lift, p.y), 78, 106);
    }
    this.fx.end(dt);
    if (!show) return;

    this.screen.plain();
    const u = this.screen.finish.uniforms;
    u.uPunch!.value = calm ? 0 : (u.uPunch!.value as number) * Math.exp(-dt * 8);
    u.uFade!.value = lerp(u.uFade!.value as number, view.wipe > 0 ? 0.9 : 0, 1 - Math.exp(-dt * 3));
    this.black = max(0, this.black - dt * 1.5);
    u.uBlack!.value = this.black;
    u.uPara!.value=.48*this.courtLight;
    this.screen.render(this.scene, this.camera, this.clock);
  }

  /** Dead ships burn from end to end, roll, and then the reactor goes. */
  private sinking(dt: number, pose: number): void {
    this.hulks = this.hulks.filter((h) => {
      h.t += dt;
      const { a } = h;
      const last = h.boss ? 0.5 : 1.5;
      a.root.position.x += a.vx * 0.35 * dt;
      a.root.position.z += a.vy * 0.35 * dt;
      a.root.position.y -= h.t * 26 * dt;
      a.root.rotation.z = lerp(a.root.rotation.z, -0.3, min(1, dt * 0.8));
      a.root.rotation.x += dt * 0.22;
      a.skin?.flash.value.setRGB(...((Math.random() < 0.25 ? [0.5, 0.22, 0.06] : [0, 0, 0]) as [number, number, number]));
      (a.root.userData.pose as (t: number, dt: number, s: BodyState) => void)(this.clock, pose, { act: 'dead', k: 1, pose: 'swing', speed: 0, aim: 0 });
      const { x, y, z } = a.root.position;
      if ((h.next -= dt) < 0) {
        h.next = 0.09 + Math.random() * 0.14;
        const u = (Math.random() - 0.5) * 1.8;
        this.blasts.burst(x + u * h.half * cos(a.yaw), y + 14, z + (Math.random() - 0.5) * 34, 24 + Math.random() * 26);
        this.shake = max(this.shake, 3);
      }
      if (h.t < last) return true;
      this.blasts.nova(x, y + 10, z, min(300, h.half * 1.05));
      this.shake = max(this.shake, h.boss ? 34 : 17);
      this.stop = max(this.stop, h.boss ? 0.16 : 0.05);
      const u = this.screen.finish.uniforms.uPunch!;
      u.value = max(u.value as number, h.boss ? 1 : 0.5);
      a.root.removeFromParent();
      a.drop?.();
      return false;
    });
  }

  /** Forget the last place. */
  reset(): void {
    this.hatch=undefined;
    this.lastStep=-1;
    for (const h of this.hulks) { h.a.root.removeFromParent(); h.a.drop?.(); }
    this.hulks = [];
    this.wreck.until = 0;
    this.blasts.clear();
    this.rubble.clear();
    this.streaks = [];
    for (const [key, a] of [...this.actors]) this.drop(key, a);
    this.fired.clear();
    this.fx.clear();
    this.fence.visible = false;
    this.fence.material.uniforms.uA!.value = 0;
    this.parley=undefined;
    this.courtLight=0;
    this.cam.ready = false;
    this.stage = null;
    this.linking = null;
    this.rehearsal = null;
  }
}
