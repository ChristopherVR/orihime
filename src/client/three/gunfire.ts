import * as THREE from 'three';
import type { Projectile } from '../../sim/types.ts';
import { clamp, lerp } from '../../sim/math.ts';
import { marks } from './toon.ts';
import type { Effects } from './fx.ts';

/** Seconds a shot takes to settle from the muzzle it left into the plane everything is fought in. */
const SETTLE = 0.3;

/**
 * The way one shot is drawn. The game decides hits on a flat plane; the guns stand on decks above it. So a shot is
 * drawn from the barrel that fired it, dead straight to a point it will really pass through, and follows the true
 * path from there on.
 */
export class Flight {
  private readonly from: THREE.Vector3;
  private readonly to: THREE.Vector3;
  private readonly x: number;
  private readonly y: number;
  private readonly speed: number;
  private readonly plane: number;
  private readonly last = new THREE.Vector3();
  readonly at = new THREE.Vector3();
  yaw = 0;
  pitch = 0;

  constructor(b: Projectile, muzzle: THREE.Vector3 | null, plane: number) {
    this.speed = Math.hypot(b.vx, b.vy) || 1;
    [this.x, this.y, this.plane] = [b.x, b.y, plane];
    this.from = muzzle ?? new THREE.Vector3(b.x, plane, b.y);
    this.to = new THREE.Vector3(b.x + b.vx * SETTLE, plane, b.y + b.vy * SETTLE);
    this.last.copy(this.from);
    this.yaw = Math.atan2(b.vy, b.vx);
  }
  /** How far it has come since it left the barrel. */
  get run(): number {
    return this.at.distanceTo(this.from);
  }
  step(b: Projectile): void {
    const u = clamp(Math.hypot(b.x - this.x, b.y - this.y) / (this.speed * SETTLE), 0, 1);
    const way = new THREE.Vector3(b.vx, 0, b.vy);
    if (u < 1 && !b.homing) {
      this.at.lerpVectors(this.from, this.to, u);
      way.subVectors(this.to, this.from);
    } else if (u < 1) {
      // Missiles climb out of the cell and bend over onto their course
      const k = (1 - u) ** 2;
      this.at.set(b.x + (this.from.x - this.x) * k, lerp(this.plane, this.from.y, k) + Math.sin(u * Math.PI) * 34, b.y + (this.from.z - this.y) * k);
      if (this.at.distanceToSquared(this.last) > 1) way.subVectors(this.at, this.last);
    } else this.at.set(b.x, this.plane, b.y);
    this.last.copy(this.at);
    this.yaw = Math.atan2(way.z, way.x);
    this.pitch = Math.atan2(way.y, Math.hypot(way.x, way.z));
  }
}

/** Follow the trajectory out of the tube and around each real turn.
 * Sample by distance so a slow device and a 144 Hz monitor show the same
 * length of foam. The buffer belongs to this particular projectile. */
export class TorpedoWake {
  private readonly points=Array.from({length:14},()=>new THREE.Vector3());
  private count=0;
  private head=0;
  draw(fx:Pick<Effects,'rod'>,tip:THREE.Vector3):void {
    const {points}=this;
    const advance=tip.distanceTo(points[this.head]!);
    if(advance>120)this.count=0;
    if(!this.count || advance>=17){
      this.head=(this.head+1)%points.length;
      points[this.head]!.copy(tip);
      this.count=Math.min(points.length,this.count+1);
    }
    let front=tip, run=0;
    for(let i=0;i<this.count;i++){
      const back=points[(this.head+points.length-i)%points.length]!;
      const length=front.distanceTo(back);
      if(length<.12)continue;
      const strength=1-(run+.5*length)/218;
      if(strength<=0)break;
      fx.rod(front,back,1.2+1.3*strength,'#88f4ff',1.21,.71*strength);
      front=back;
      run+=length;
    }
  }
}

interface Guns { gun: THREE.Object3D[]; tube: THREE.Object3D[]; flak: THREE.Object3D[]; used: Set<THREE.Object3D>; at: number }
/** The muzzles of a model, and which have already gone off this instant. */
const gunsOf = (root: THREE.Object3D): Guns => (root.userData.guns ??= { gun: marks(root, 'gun'), tube: marks(root, 'tube'), flak: marks(root, 'flak'), used: new Set(), at: -1 } satisfies Guns) as Guns;

/**
 * The barrel nearest to where a shot began. `share`: one gun may send several at once (a fan); otherwise each shot
 * of a salvo gets a barrel of its own.
 */
export function muzzleOf(root: THREE.Object3D, kind: 'gun' | 'tube' | 'flak', x: number, y: number, now: number, share: boolean): THREE.Vector3 | null {
  const g = gunsOf(root);
  const all = g[kind].length ? g[kind] : kind === 'tube' ? g.gun : g.tube;
  if (!all.length) return null;
  if (g.at !== now) {
    g.used.clear();
    g.at = now;
  }
  let free = share ? all : all.filter((o) => !g.used.has(o));
  if (!free.length) {
    g.used.clear();
    free = all;
  }
  const spots = free.map((o) => [o, o.getWorldPosition(new THREE.Vector3())] as const);
  const d = (v: THREE.Vector3) => Math.hypot(v.x - x, v.z - y);
  const best = spots.reduce((a, b) => (d(b[1]) < d(a[1]) ? b : a));
  g.used.add(best[0]);
  return best[1];
}
