import * as THREE from 'three';
import { STONE, iceField, type Stone } from './stone.ts';
import { ground, hasLand, landmarks, landscape } from './land.ts';
import { STAGES, type StageId, type Theme } from '../../sim/stages.ts';
import type { Campaign, Player, StageState } from '../../sim/types.ts';
import { envOf, inside, type Shape } from '../../sim/zone.ts';
import { loomCourt, mills } from './foundry.ts';
import { courtSeal } from '../art/inlay.ts';
import { floorTexture, styleOf } from '../art/floors.ts';
import { Surroundings } from './universe.ts';
import { floorMaterial, groundTime, sea, skirting } from './ground.ts';
import { chipped, striate } from './mineral.ts';
import { prop, type Piece } from './props.ts';
import { ObstacleSkin } from './obstacles.ts';
import { placeLamp, quarters } from './quarters.ts';
import type { Lights } from './screen.ts';
import { Kit, Skin, dice, glowSprite, glowTexture, part, rimLight, shade } from './toon.ts';

const { PI, sin, cos, abs, hypot } = Math;

interface Mood {
  sun: [string, number];
  sky: string;
  ground: string;
  fill: number;
  dir: [number, number, number];
  fog: [string, number, number];
  rim: string;
  /** Colour grade for shadows and lights. */
  shade: string;
  warm: string;
  /** Height of the wall on the far side, and how ragged it is. */
  wall: number;
  ragged: number;
  /** What lies below the edge. */
  base?: { color: string; glow?: number; y: number };
}
const MOODS: Record<Theme, Mood> = {
  ice: { sun: ['#ffe6d0', 1.75], sky: '#8fb4ff', ground: '#3a4a8a', fill: 1.25, dir: [-0.8, 0.95, 0.35], fog: ['#6f8fc4', 1900, 4300], rim: '#bfe0ff', shade: '#1a3a8a', warm: '#ffd8b8', wall: 60, ragged: 0.8, base: { color: '#5f86b8', y: -130 } },
  mars: { sun: ['#ffd0a0', 2], sky: '#d08aa8', ground: '#5a2450', fill: 1.1, dir: [-0.9, 0.8, 0.3], fog: ['#b85a4a', 1900, 4300], rim: '#ffb88a', shade: '#5a1a5a', warm: '#ffc890', wall: 74, ragged: 0.85, base: { color: '#8a3a38', y: -150 } },
  forge: { sun: ['#c8a8ff', 1.35], sky: '#7a5ac8', ground: '#6a2438', fill: 1.15, dir: [-0.5, 1, 0.45], fog: ['#2a1048', 1500, 3600], rim: '#ff8a4a', shade: '#3a0a6a', warm: '#ff9a5a', wall: 150, ragged: 0.16, base: { color: '#ff5a1e', glow: 0.85, y: -260 } },
  glass: { sun: ['#fff0c8', 1.95], sky: '#b8a0f0', ground: '#7a4a8a', fill: 1.25, dir: [-0.7, 0.9, 0.5], fog: ['#c890b8', 1900, 4500], rim: '#fff0c0', shade: '#5a2a8a', warm: '#ffe0b0', wall: 90, ragged: 0.9, base: { color: '#d8b0a8', y: -120 } },
  box: { sun: ['#ffe0a0', 1.9], sky: '#c87a8a', ground: '#5a1a3a', fill: 1.05, dir: [-0.5, 1, 0.6], fog: ['#4a1a28', 1600, 3800], rim: '#ffd890', shade: '#5a0a3a', warm: '#ffd890', wall: 190, ragged: 0.04, base: { color: '#5a2432', y: -200 } },
  derelict: { sun: ['#7fb0f0', 0.34], sky: '#4a7aa8', ground: '#1a2a4a', fill: 0.42, dir: [-0.6, 1, 0.3], fog: ['#0c1626', 1300, 3200], rim: '#6fe8ff', shade: '#0a2a5a', warm: '#8fe0ff', wall: 140, ragged: 0.3 },
  ship: { sun: ['#fff2dc', 1.75], sky: '#a8b8f0', ground: '#5a4a7a', fill: 1.2, dir: [-0.45, 1, 0.5], fog: ['#0a0e24', 2600, 5200], rim: '#a8c8ff', shade: '#2a2a7a', warm: '#ffe4b8', wall: 120, ragged: 0 },
  luna: { sun: ['#fff4e0', 2.15], sky: '#8fa8ff', ground: '#4a3a7a', fill: 1.15, dir: [-0.5, 0.9, 0.6], fog: ['#0a0e24', 9000, 9900], rim: '#9fc4ff', shade: '#1a1a6a', warm: '#ffe8c8', wall: 0, ragged: 0 },
  storm: { sun: ['#ffd8a0', 2.1], sky: '#e08a7a', ground: '#5a1a4a', fill: 1.2, dir: [-0.7, 0.8, 0.5], fog: ['#6a2f3c', 9000, 9900], rim: '#ffc08a', shade: '#5a1a4a', warm: '#ffc890', wall: 0, ragged: 0 },
  nebula: { sun: ['#ffd0f8', 1.9], sky: '#a07aff', ground: '#2a1a8a', fill: 1.3, dir: [-0.5, 0.9, 0.6], fog: ['#2a1250', 9000, 9900], rim: '#ff9ae8', shade: '#3a0a8a', warm: '#ffc8f0', wall: 0, ragged: 0 },
  rim: { sun: ['#dce4ff', 2], sky: '#6a7ac8', ground: '#2a1a4a', fill: 1, dir: [-0.6, 0.8, 0.6], fog: ['#02020a', 9000, 9900], rim: '#ffd8a0', shade: '#0a0a4a', warm: '#ffe0b0', wall: 0, ragged: 0 },
  reef: { sun: ['#d8ffe0', 1.8], sky: '#6ac8b8', ground: '#0a3a4a', fill: 1.1, dir: [0.5, 0.8, 0.4], fog: ['#0a2a34', 9000, 9900], rim: '#a8ffd8', shade: '#04304a', warm: '#e0ffd0', wall: 0, ragged: 0 },
  rings: { sun: ['#ffe4b8', 2.1], sky: '#8a96d8', ground: '#3a2446', fill: 1.05, dir: [-0.6, 0.8, 0.55], fog: ['#0b0f22', 9000, 9900], rim: '#ffd8a0', shade: '#14124a', warm: '#ffd8a0', wall: 0, ragged: 0 },
  comet: { sun: ['#fff4d0', 2], sky: '#8fd8ff', ground: '#2a5a9a', fill: 1.3, dir: [-0.4, 0.9, 0.6], fog: ['#1c3a66', 9000, 9900], rim: '#fff0b0', shade: '#0a3a7a', warm: '#fff0c0', wall: 0, ragged: 0 },
};
/** What the asteroids here are made of, and where the light on them comes from. */
export const stoneOf = (stage: StageId): { stone: Stone; sun: [number, number, number] } => ({ stone: ROCKS[STAGES[stage].theme] ?? STONE.luna, sun: [-0.74, 0.34, -0.5] });
const ROCKS: Partial<Record<Theme, Stone>> = { rings: STONE.ice, storm: STONE.storm, rim: STONE.rim, reef: STONE.reef };
export const moodOf = (t: Theme) => MOODS[t];

/** Points along the outside of the union of shapes, with outward normals. */
function boundary(shapes: Shape[], step: number): { x: number; y: number; nx: number; ny: number }[] {
  const out: { x: number; y: number; nx: number; ny: number }[] = [];
  shapes.forEach((s, i) => {
    const put = (x: number, y: number, nx: number, ny: number) => {
      if (!shapes.some((o, j) => j !== i && inside(o, x + nx * 2, y + ny * 2, 0))) out.push({ x, y, nx, ny });
    };
    if (s.kind === 'circle') {
      const n = Math.round((PI * 2 * s.r) / step);
      for (let k = 0; k < n; k++) { const a = (k / n) * PI * 2; put(s.x + cos(a) * s.r, s.y + sin(a) * s.r, cos(a), sin(a)); }
    } else {
      const [nx, ny] = [Math.max(1, Math.round((s.x1 - s.x0) / step)), Math.max(1, Math.round((s.y1 - s.y0) / step))];
      for (let k = 0; k < nx; k++) { const x = s.x0 + ((k + 0.5) / nx) * (s.x1 - s.x0); put(x, s.y0, 0, -1); put(x, s.y1, 0, 1); }
      for (let k = 0; k < ny; k++) { const y = s.y0 + ((k + 0.5) / ny) * (s.y1 - s.y0); put(s.x0, y, -1, 0); put(s.x1, y, 1, 0); }
    }
  });
  return out;
}

/** The scenery of one stage, rebuilt whenever doors open. */
export class Place {
  /** Fraction of the double door travel, including co-op approaches. */
  opening=0;
  readonly root = new THREE.Group();
  private fixed = new THREE.Group();
  private pieces: Piece[] = [];
  private readonly obstacles = new ObstacleSkin();
  /** Asteroids that can be shot to pieces, by their number in the mission. */
  readonly rocks = new Map<number, Piece>();
  private key = '';
  private land: { stage: StageId; mesh: THREE.Mesh; marks: THREE.Group; at: (x: number, y: number) => number } | null = null;
  private readonly stars: THREE.Points[] = [];
  private readonly motes: THREE.Points;
  private sky?: Surroundings;

  constructor() {
    this.root.add(this.fixed);
    const cloud = (n: number, size: number, y0: number, y1: number, spread: number, opacity: number) => {
      const d = dice(n);
      const p = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) p.set([(d() - 0.5) * spread, y0 + d() * (y1 - y0), (d() - 0.5) * spread], i * 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const q = new THREE.Points(g, new THREE.PointsMaterial({ size, map: glowTexture('dot'), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, color: '#dfe8ff', fog: false }));
      q.frustumCulled = false;
      return q;
    };
    this.stars.push(cloud(900, 17, -2600, -900, 9000, 0.8), cloud(260, 12, -1500, -500, 6000, 0.45));
    this.motes = cloud(260, 13, 10, 460, 2600, 0.55);
    this.root.add(...this.stars, this.motes);
  }

  update(s: StageState & { players: Player[]; campaign: Campaign }, scene: THREE.Scene, lights: Lights, t: number, cx: number, cz: number, camera: THREE.PerspectiveCamera): void {
    groundTime.value = t;
    if (STAGES[s.stage].mode === 'ground') this.obstacles.track(s.players, camera);
    const key = `${s.stage}:${s.done}:${s.open}`;
    if (key !== this.key) {
      const fresh = !this.key.startsWith(`${s.stage}:`);
      this.key = key;
      this.build({ ...s, active: -1 }, scene, lights, fresh);
    }
    for (const [i, p] of this.rocks) p.root.visible = !(s.broken & (1 << i));
    if (s.stage === 'orihime') {
      placeLamp(s.campaign.done.includes('penelope'));
      this.opening=quarters(STAGES.orihime).approach(s.players);
    }
    for (const p of this.pieces) p.tick?.(t);
    this.sky?.update(t,camera,cx,cz);
    // Star fields travel with the camera and wrap, each layer at its own pace.
    this.stars.forEach((q, i) => q.position.set(cx - ((cx * (i ? 0.55 : 0.2)) % 3000), 0, cz - ((cz * (i ? 0.55 : 0.2)) % 3000)));
    this.motes.position.set(cx + sin(t * 0.13) * 90, sin(t * 0.4) * 20, cz + ((t * 22) % 400) - 200);
  }

  private build(s: StageState, scene: THREE.Scene, lights: Lights, fresh: boolean): void {
    this.fixed.removeFromParent();
    this.fixed.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o.userData.own) (o as THREE.Mesh).geometry.dispose();
      if (o.userData.ownMaterial) (o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.dispose();
    });
    this.fixed = new THREE.Group();
    this.root.add(this.fixed);
    this.pieces = [];
    this.rocks.clear();
    const stage = STAGES[s.stage];
    const space = stage.mode === 'space';
    const m = MOODS[stage.theme];
    if (fresh) {
      lights.set(m.sun[0], m.sun[1], m.sky, m.ground, m.fill, m.dir);
      scene.fog = new THREE.Fog(m.fog[0], m.fog[1], m.fog[2]);
      rimLight.value.set(m.rim).multiplyScalar(0.5);
      this.sky?.dispose();
      this.sky = new Surroundings(this.root, stage.theme);
      scene.background = new THREE.Color(m.fog[0]);
      this.stars.forEach((q) => (q.visible = (space || stage.theme === 'ship') && stage.theme !== 'storm'));
      this.motes.visible = !space;
      (this.motes.material as THREE.PointsMaterial).color.set(stage.theme === 'forge' ? '#ff8a3a' : stage.theme === 'ice' ? '#ffffff' : m.warm);
    }
    if (stage.mode === 'hub') {
      const q = quarters(stage);
      this.fixed.add(q.root);
      this.pieces.push(q);
      return;
    }
    const env = envOf(s);
    stage.props.forEach((p, i) => {
      // Furniture waits for its floor.
      if (!space && !env.floor.some((f) => inside(f, p.x, p.y, 0))) return;
      const shut = p.kind === 'orbitalGun' && stage.rooms.some(({ area }, j) => (s.done & (1 << j)) && inside(area, p.x, p.y, 0));
      const q = prop(shut ? 'silentGun' : p.kind, p.r || 26, i, ROCKS[stage.theme], space ? undefined : this.obstacles);
      q.root.position.set(p.x, 0, p.y);
      this.fixed.add(q.root);
      this.pieces.push(q);
      if (p.kind === 'rock') this.rocks.set(i, q);
    });
    if (stage.theme === 'rings') this.ice(stage.floor.map((f) => f.shape));
    if (space) return this.buoys(env.floor);
    if (s.stage==='nightforge') {
      const room=env.floor.find(f=>f.kind==='circle');
      if(room?.kind==='circle') {
        const loom=loomCourt(!!(s.done & (1 << stage.rooms.findIndex(r=>r.goal))));
        loom.root.position.set(room.x,0,room.y);
        this.fixed.add(loom.root);
        this.pieces.push(loom);
      }
    }
    this.floor(stage.theme, env.floor);
    this.walls(stage.theme, env.floor, m);
    this.outskirts(stage.theme, stage.floor.map((f) => f.shape), m, s.stage);
  }

  /** The ring itself: a drift of ice under the whole mission, crowding in past the marker lights. */
  private ice(all: Shape[]): void {
    const over = (x: number, z: number, gap: number) => all.some((s) => inside(s, x, z, -gap));
    const deep = iceField(840, [15600, 700, 5200], [-2100, -1050, -300], 8, { seed: 4, big: 0.005, far: [1300, 2500] });
    const banks = iceField(96, [15600, 260, 4200], [-2100, -395, -100], 10, { seed: 9, big: 0.01, far: [1400, 2500], keep: (x, _y, z, r) => !over(x, z, 230 + r) });
    for (const f of [deep, banks]) {
      this.fixed.add(f.root);
      this.pieces.push({ root: f.root, tick: f.tick });
    }
  }

  /** In space the edge of the map is a line of marker lights. */
  private buoys(shapes: Shape[]): void {
    const edge = boundary(shapes, 330);
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(4, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5a94cc').multiplyScalar(0.9), fog: false }), edge.length);
    edge.forEach((e, i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(e.x, 0, e.y)));
    m.frustumCulled = false;
    this.fixed.add(m);
  }

  private floor(theme: Theme, shapes: Shape[]): void {
    const mat = floorMaterial(theme, floorTexture(theme), shapes);
    if (hasLand(theme)) striate(mat, 670, theme === 'mars' ? .93 : .63);
    for (const s of shapes) {
      if (theme==='forge' && s.kind==='circle') {
        const map=courtSeal();
        const seal=new THREE.Mesh(new THREE.CircleGeometry(s.r,144).rotateX(-PI/2),
          new THREE.MeshToonMaterial({map,emissive:'#825860',emissiveMap:map}));
        seal.position.set(s.x,.15,s.y);
        seal.receiveShadow=true;
        seal.userData.own=seal.userData.ownMaterial=true;
        this.fixed.add(seal);
        continue;
      }
      const g = s.kind === 'rect' ? new THREE.PlaneGeometry(s.x1 - s.x0, s.y1 - s.y0) : new THREE.CircleGeometry(s.r, 72);
      g.rotateX(-PI / 2);
      if (s.kind === 'rect') g.translate((s.x0 + s.x1) / 2, 0, (s.y0 + s.y1) / 2);
      else g.translate(s.x, 0, s.y);
      const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1024, -p.getZ(i) / 1024);
      const q = new THREE.Mesh(g, mat);
      q.receiveShadow = true;
      q.userData.own = true;
      q.userData.ownMaterial = s === shapes[0];
      this.fixed.add(q);
      // Circles get an inlaid border: it tells you this is an arena.
      if (s.kind === 'circle') {
        const ring = new THREE.Mesh(new THREE.RingGeometry(s.r - 46, s.r - 38, 96).rotateX(-PI / 2).translate(s.x, 0.6, s.y), new THREE.MeshBasicMaterial({ color: styleOf(theme).light, transparent: true, opacity: 0.35, depthWrite: false }));
        ring.userData.own = ring.userData.ownMaterial = true;
        this.fixed.add(ring);
      }
    }
  }

  /** Cliff, kerb and back wall in one: a ring of blocks sunk into the edge. */
  private walls(theme: Theme, shapes: Shape[], m: Mood): void {
    const st = styleOf(theme);
    const step = 46;
    const edge = boundary(shapes, step);
    const shadow = skirting(edge, step, 68, '#141327', .45);
    shadow.userData.own = shadow.userData.ownMaterial = true;
    this.fixed.add(shadow);
    const skin = new Skin();
    const kit = new Kit();
    const rough = m.ragged > 0.5;
    if (rough && hasLand(theme)) striate(skin.solid, 263, .98);
    const d = dice(3);
    const court=theme==='forge' && shapes.find(s=>s.kind==='circle');
    const lamps: THREE.Matrix4[] = [];
    edge.forEach((e, i) => {
      if (court && court.kind==='circle' && abs(hypot(e.x-court.x,e.y-court.y)-court.r)<2) return;
      const back = e.ny < -0.45;
      const front = e.ny > 0.3;
      const wall = back ? m.wall : front ? 9 : m.wall * 0.34;
      const h = Math.max(7, wall * (1 - m.ragged * d() * 0.75));
      const deep = 170;
      const thick = rough ? 50 + d() * 44 : 26;
      const turn = -Math.atan2(e.ny, e.nx) + PI / 2 + (rough ? (d() - 0.5) * 0.5 : 0);
      const at: [number, number, number] = [e.x + e.nx * thick * 0.42, (h - deep) / 2, e.y + e.ny * thick * 0.42];
      if (rough && hasLand(theme)) {
        // Low rubble on the camera side, larger overhangs against the cliffs.
        if (d() < (front ? .77 : .41)) return;
        const big = d() ** 2;
        const w = 32 + big * 126;
        const up = front ? 11 + big * 22 : 19 + big * m.wall * 1.4;
        const x = e.x + e.nx * (w * .48 + d() * 20);
        const z = e.y + e.ny * (w * .48 + d() * 20);
        if (theme === 'glass' && !front && big > .27) {
          crystals(kit, x, z, 36 + up * 1.42, turn + .3);
          return;
        }
        const ice = theme === 'ice';
        kit.add(chipped(Math.floor(d() * 12)), shade(theme === 'glass' ? '#b78290' : st.wall, (d() - .21) * .25), {
          at: [x, up * .33, z], rot: [(d() - .5) * .29, d() * 6, (d() - .5) * .44], s: [w, up * 1.5, w * (.61 + d() * .36)],
          paint: (c, p) => {
            const t = Math.min(1, Math.max(0, p.y / up));
            c.multiplyScalar(.58 + t * .79);
            if (ice && t > .61) c.lerp(frost, Math.min(.95, (t - .61) * 4));
          },
        });
      } else if (rough) kit.add(chipped(Math.floor(d() * 6)), shade(st.wall, (d() - 0.5) * 0.16), { at, rot: [0, turn, 0], s: [step * 1.34, h + deep, thick] });
      else {
        kit.box(step * 1.02, h + deep, thick, i % 2 ? st.wall : shade(st.wall, -0.1), { at, rot: [0, turn, 0], r: 0 });
        // A lip along the top, so machine-made walls read as built.
        if (!front) kit.box(step * 1.02, 9, thick * 1.35, shade(st.wall, 0.16), { at: [at[0], h - 2, at[2]], rot: [0, turn, 0], r: 0 });
      }
      if (!rough && back && i % 5 === 2) lamps.push(new THREE.Matrix4().makeTranslation(e.x - e.nx * 6, h * 0.66, e.y - e.ny * 6));
    });
    const b = kit.bake();
    for (const [g, mat] of [[b.solid, skin.solid], [b.ink, skin.ink]] as const) {
      if (!g) continue;
      const q = new THREE.Mesh(g, mat);
      q.castShadow = q.receiveShadow = mat === skin.solid;
      q.userData.own = true;
      this.fixed.add(q);
    }
    if (rough || theme === 'box' || theme === 'derelict' || theme === 'forge') this.clutter(theme, edge, shapes, skin);
    if (!lamps.length) return;
    const lit = new THREE.InstancedMesh(new THREE.BoxGeometry(26, 7, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(st.light).multiplyScalar(1.8) }), lamps.length);
    lamps.forEach((x, i) => lit.setMatrixAt(i, x));
    this.fixed.add(lit);
    for (const x of lamps.slice(0, 14)) {
      const g = glowSprite(st.light, 190, 0.45);
      g.position.setFromMatrixPosition(x);
      this.fixed.add(g);
    }
  }

  /** Small things underfoot, thickest along the walls. Too low to matter in a fight. */
  private clutter(theme: Theme, edge: { x: number; y: number; nx: number; ny: number }[], shapes: Shape[], skin: Skin): void {
    const kinds = LITTER[theme];
    if (!kinds) return;
    const d = dice(31);
    const put = (x: number, y: number, size: number) => {
      if (theme==='forge' && shapes.some(s=>s.kind==='circle' && inside(s,x,y,-15))) return;
      if (!shapes.some((s) => inside(s, x, y, 8))) return;
      const i = Math.floor(d() * kinds.length);
      const g = part(skin, `litter:${theme}:${i}`, kinds[i]!);
      g.position.set(x, 0, y);
      g.rotation.y = d() * PI * 2;
      g.scale.setScalar(size);
      this.fixed.add(g);
    };
    for (const e of edge) if (d() < 0.55) { const q = 14 + d() ** 2 * 120; put(e.x - e.nx * q, e.y - e.ny * q, 0.7 + d() * 0.8); }
    for (const s of shapes) {
      const [x0, y0, x1, y1] = s.kind === 'rect' ? [s.x0, s.y0, s.x1, s.y1] : [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
      for (let i = 0; i < ((x1 - x0) * (y1 - y0)) / 90000; i++) put(x0 + d() * (x1 - x0), y0 + d() * (y1 - y0), 0.45 + d() * 0.4);
    }
  }

  /** The world beyond the edge, so the path feels like a place and not a tray. */
  private outskirts(theme: Theme, all: Shape[], m: Mood, stage: StageId): void {
    if (hasLand(theme)) {
      // The country itself never changes while a mission lasts; only the first build of it is slow.
      if (this.land?.stage !== stage) {
        this.land?.mesh.geometry.dispose();
        const at = landscape(theme, all);
        const mesh = ground(theme, all, at);
        mesh.userData.own = false;
        this.land = { stage, mesh, marks: landmarks(stage, at), at };
      }
      this.fixed.add(this.land.mesh, this.land.marks);
    }
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const s of all) {
      const [x0, y0, x1, y1] = s.kind === 'rect' ? [s.x0, s.y0, s.x1, s.y1] : [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
      Object.assign(box, { x0: Math.min(box.x0, x0), y0: Math.min(box.y0, y0), x1: Math.max(box.x1, x1), y1: Math.max(box.y1, y1) });
    }
    const land = hasLand(theme) ? this.land : null;
    if (theme === 'forge' || theme === 'box') {
      this.fixed.add(theme === 'forge'
        ? sea('lava', ['#240e28', '#961f22', '#ff551c', '#ffca59'], '#e46a41', box, -260)
        : sea('weave', ['#44192c', '#773742', '#a25553', '#f0b06c'], '#de693d', box, -200));
    } else if (m.base && !land) {
      const g = new THREE.PlaneGeometry(box.x1 - box.x0 + 7000, box.y1 - box.y0 + 7000, 60, 60).rotateX(-PI / 2);
      const p = g.getAttribute('position');
      const d = dice(6);
      if (!m.base.glow) for (let i = 0; i < p.count; i++) p.setY(i, d() * 70);
      g.computeVertexNormals();
      g.translate((box.x0 + box.x1) / 2, m.base.y, (box.y0 + box.y1) / 2);
      const col = new THREE.Color(m.base.color);
      const mat = m.base.glow ? new THREE.MeshBasicMaterial({ color: col.multiplyScalar(m.base.glow) }) : new THREE.MeshToonMaterial({ color: col });
      const q = new THREE.Mesh(g, mat);
      q.receiveShadow = true;
      q.userData.own = true;
      this.fixed.add(q);
    }
    if (theme === 'ship') return;
    const d = dice(21);
    const skin = new Skin();
    const kinds = BEYOND[theme] ?? [];
    let made = 0;
    for (let tries = 0; tries < 900 && made < (land ? 37 : 110); tries++) {
      const [x, y] = [box.x0 - 900 + d() * (box.x1 - box.x0 + 1800), box.y0 - 900 + d() * (box.y1 - box.y0 + 1500)];
      let near = Infinity;
      let south = false;
      for (const s of all) {
        const [px, py] = s.kind === 'rect' ? [Math.min(s.x1, Math.max(s.x0, x)), Math.min(s.y1, Math.max(s.y0, y))] : (() => { const l = hypot(x - s.x, y - s.y) || 1; const q = Math.min(1, s.r / l); return [s.x + (x - s.x) * q, s.y + (y - s.y) * q]; })();
        const gap = hypot(x - px, y - py);
        // Anything between the floor and the camera has to stay low.
        if (gap < 1320 && y > py && abs(x - px) < 300) south = true;
        near = Math.min(near, gap);
      }
      if (near < (land ? 420 : 130) || (land && south)) continue;
      // Keep a strip of open water around the court for the camera.
      if (theme==='forge' && all.some(s=>s.kind==='circle' && inside(s,x,y,-438))) continue;
      const i = Math.floor(d() * kinds.length);
      const g = part(skin, `beyond:${theme}:${i}`, kinds[i]!);
      const size = land ? .48 + d() * .75 : .7 + d() * .9;
      g.position.set(x, land ? land.at(x, y) - 24 : south ? -190 - 130 * size : (m.base?.y ?? -200) + 10, y);
      g.scale.setScalar(size);
      g.rotation.y = d() * PI * 2;
      this.fixed.add(g);
      made++;
    }
  }
}

const frost = new THREE.Color('#ecfaff');
const quartz = new THREE.Color('#fff6e5');
/** Prismatic outcrops along the edges of Kharis, with a pointed termination. */
function crystals(kit: Kit, x: number, z: number, h: number, angle: number): void {
  for (const [lean, size, color] of [[.13, 1, '#54adb3'], [-.29, .62, '#bf79a8'], [.56, .46, '#9186bb']] as const) {
    const l = h * size;
    kit.lathe([[.155 * l, -.1 * l], [.145 * l, .79 * l], [0, l]], color, {
      at: [x, -4, z], rot: [0, angle, lean], n: 6, gloss: .93,
      paint: (c, p) => c.lerp(quartz, Math.max(0, p.y / l - .35) ** 2 * 1.6),
    });
  }
}

const pebbles = (a: string, b: string) => (k: Kit) => { for (const [x, z, r] of [[0, 0, 13], [17, 7, 8], [-13, 10, 6], [6, -15, 5]] as const) k.add(new THREE.DodecahedronGeometry(r, 0).scale(1, 0.7, 1), r > 9 ? a : b, { at: [x, r * 0.35, z], rot: [r, r * 2, 0] }); };
const LITTER: Partial<Record<Theme, ((k: Kit) => void)[]>> = {
  ice: [
    (k) => k.ball(30, 9, 22, '#eef7ff').ball(17, 7, 14, '#dcebf8', { at: [22, 0, 8] }),
    (k) => { for (const [x, z, h, a] of [[0, 0, 26, 0.2], [9, 5, 17, -0.5], [-8, 4, 14, 0.6]] as const) k.tube(5, 0, h, '#bfe0fa', { at: [x, h * 0.42, z], rot: [0, 0, a], n: 5, gloss: 1 }); },
    pebbles('#7f94b8', '#93a8c8'),
    (k) => k.box(54, 6, 9, '#6a5a58', { at: [0, 4, 0], rot: [0, 0, 0.1] }).box(9, 6, 34, '#7a6866', { at: [12, 7, 6], rot: [0.1, 0.5, 0] }),
  ],
  mars: [pebbles('#9a4a36', '#b45c40'), pebbles('#b8603e', '#8a3f34'), (k) => k.add(chipped(3), '#dc8450', { s: [49, 13, 33] }), (k) => k.box(26, 4, 16, '#8a90a8', { at: [0, 3, 0], rot: [0.12, 0, 0.16], gloss: 0.4 }).tube(2, 2, 34, '#5a6078', { at: [8, 4, 10], rot: [0, 0.5, PI / 2] })],
  forge: [
    (k) => k.lock([[-40, 3, 0], [-10, 4, 16], [16, 3, -12], [44, 3, 6]], 4, '#241a3a', { tip: 1 }),
    (k) => { for (let i = 0; i < 4; i++) k.tube(5, 5, 5, '#e0a53c', { at: [i * 11 - 16, 3, (i % 2) * 9], n: 6, gloss: 0.8 }); },
    (k) => { k.box(34, 5, 34, '#332848', { at: [0, 2, 0] }); for (let i = 0; i < 4; i++) k.box(28, 2, 3, '#ff7a3a', { at: [0, 5, i * 7 - 10], glow: 1.3, r: 0 }); },
  ],
  glass: [
    (k) => { for (const [x, z, h, a, c] of [[0, 0, 32, 0.15, '#ffb8ec'], [10, 5, 20, -0.5, '#a0f0e4'], [-9, 6, 16, 0.6, '#ccb0ff']] as const) k.tube(6, 0, h, c, { at: [x, h * 0.42, z], rot: [0, 0, a], n: 6, gloss: 1 }); },
    (k) => k.add(chipped(5), '#e4bea5', { s: [45, 10, 30] }),
    pebbles('#c8a8b8', '#e0c8d0'),
    (k) => k.lock([[-24, 2, 0], [0, 16, 3], [22, 2, 6]], 4.5, '#f6ead4', { tip: 0.5 }),
  ],
  box: [
    (k) => k.limb([-26, 4, 0], [30, 4, 6], 1.6, 0.6, '#e4e8f4', { gloss: 1 }).ball(6, 6, 6, '#5fd0f0', { at: [-28, 6, 0], gloss: 1 }),
    (k) => k.torus(15, 2.2, '#e8c04a', { at: [0, 3, 0], rot: [PI / 2, 0, 0] }).torus(9, 2.2, '#e8c04a', { at: [7, 4, 5], rot: [PI / 2, 0.2, 0] }),
    (k) => k.lathe([[0, 0], [16, 0], [17, 5], [13, 7], [0, 5]], '#7ac0a0', { gloss: 0.8 }),
  ],
  derelict: [
    (k) => k.box(40, 3, 26, '#4c5a6e', { at: [0, 5, 0], rot: [0.16, 0, 0.12] }).box(16, 3, 20, '#5c6a80', { at: [20, 3, 14], rot: [0, 0.7, 0] }),
    (k) => k.lock([[-34, 3, 4], [-6, 5, -12], [20, 3, 10], [38, 3, 0]], 3, '#1c2634', { tip: 1 }).ball(2.6, 2.6, 2.6, '#8fe8ff', { at: [38, 4, 0], glow: 2.4, n: 8 }),
  ],
};

/** Shapes standing in the distance, per world. */
const BEYOND: Partial<Record<Theme, ((k: Kit) => void)[]>> = {
  ice: [
    (k) => { for (const [x, z, h, a] of [[0, 0, 300, 0.1], [60, 30, 190, -0.3], [-54, 26, 150, 0.35]] as const) k.tube(56, 6, h, '#a8cbea', { at: [x, h / 2, z], rot: [0, 0, a], n: 6, gloss: 0.8 }); },
    (k) => { k.box(150, 330, 130, '#5a6c98', { at: [0, 165, 0], rot: [0.05, 0, 0.06] }); k.box(96, 90, 90, '#5a6c98', { at: [-16, 370, 0], rot: [0, 0, 0.1] }); for (let i = 0; i < 9; i++) k.box(18, 24, 133, i === 4 ? '#ffd98a' : '#2c3860', { at: [-40 + (i % 3) * 40, 90 + Math.floor(i / 3) * 70, 0], rot: [0.05, 0, 0.06], r: 0, ...(i === 4 ? { glow: 1.2 } : {}) }); k.ball(110, 26, 100, '#e8f4fc', { at: [0, 6, 0] }); k.box(154, 14, 134, '#e8f4fc', { at: [0, 332, 0], rot: [0.05, 0, 0.06] }); },
    (k) => k.ball(150, 60, 120, '#d0e4f4'),
  ],
  mars: [
    (k) => k.lathe([[150, 0], [120, 60], [96, 80], [90, 210], [110, 226], [104, 262], [0, 266]], '#b8563e', { n: 9 }),
    (k) => { k.lathe([[70, 0], [40, 110], [54, 180], [30, 300], [0, 306]], '#a04a3a', { n: 7 }); k.lathe([[60, 0], [36, 90], [0, 130]], '#8a3a38', { at: [80, 0, 30], n: 7 }); },
    (k) => {
      k.add(chipped(8), '#993f34', { s: [294, 124, 218], bare: true });
      k.add(chipped(5), '#a94d34', { s: [173, 77, 181], at: [119, 3, -29], bare: true });
      k.add(chipped(9), '#803242', { s: [227, 84, 133], at: [-35, 0, 77], bare: true });
    },
  ],
  forge: mills,
  glass: [
    (k) => { for (const [x, z, h, a, c] of [[0, 0, 380, 0.08, '#ffc0ee'], [70, 10, 240, -0.34, '#a8f4ea'], [-64, 30, 200, 0.4, '#ceb0ff'], [20, 60, 150, -0.1, '#a8f4ea']] as const) k.add(new THREE.CylinderGeometry(0, 50, h, 6), c, { at: [x, h * 0.45, z], rot: [0, 0, a], gloss: 1 }); },
    (k) => k.ball(220, 74, 160, '#e8c8b0'),
    (k) => { for (let i = 0; i < 5; i++) k.lock([[i * 60 - 120, 0, -90], [i * 60 - 120, 190 - abs(i - 2) * 26, -60], [i * 60 - 130, 230 - abs(i - 2) * 26, 20]], 20, '#f4e6d0'); },
  ],
  box: [
    (k) => { k.tube(12, 12, 460, '#dfe4f4', { at: [0, 200, 0], gloss: 1 }); k.ball(52, 52, 52, '#e84a5a', { at: [0, 450, 0], gloss: 1 }); },
    (k) => { for (const y of [14, 330]) k.lathe([[140, -14], [148, 0], [140, 14], [0, 14]], '#d8a066', { at: [0, y, 0] }); for (let i = 0; i < 14; i++) k.torus(92, 13, i % 2 ? '#4a8ac8' : '#5a9ad8', { at: [0, 40 + i * 20, 0], rot: [PI / 2, 0, 0] }); },
    (k) => k.lathe([[0, 0], [150, 0], [160, 16], [150, 34], [110, 40], [104, 28], [0, 28]], '#e8c04a', { gloss: 0.8, rot: [0.5, 0, 0.3], at: [0, 60, 0] }),
  ],
  derelict: [
    (k) => { for (let i = 0; i < 4; i++) k.torus(230, 13, '#3c4a5e', { at: [i * 90 - 135, 60, 0], rot: [0, PI / 2, 0], arc: PI, n: 24 }); k.box(330, 14, 20, '#4a5a70', { at: [0, 288, 0] }); },
    (k) => { k.box(210, 50, 160, '#33404f', { rot: [0.4, 0, 0.2], at: [0, 60, 0] }); k.ball(9, 9, 9, '#ff6a4a', { at: [60, 100, 40], glow: 2 }); },
  ],
};
