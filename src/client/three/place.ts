import * as THREE from 'three';
import { STAGES, type Theme } from '../../sim/stages.ts';
import type { StageState } from '../../sim/types.ts';
import { envOf, inside, type Shape } from '../../sim/zone.ts';
import { floorTexture, styleOf } from '../art/floors.ts';
import { drawSky } from '../art/sky.ts';
import { floorMaterial, groundTime, sea, skirting, type Sea } from './ground.ts';
import { Earth, Portrait, Sun } from './heavens.ts';
import { prop, type Piece } from './props.ts';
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
  base?: { kind: Sea; colors: [string, string, string, string]; mist: string; y: number };
}
const MOODS: Record<Theme, Mood> = {
  ice: { sun: ['#ffdcb0', 2.05], sky: '#7ea4ff', ground: '#28367e', fill: 1.0, dir: [-0.8, 0.8, 0.35], fog: ['#3a5c9c', 1900, 4300], rim: '#bfe0ff', shade: '#1a3a8a', warm: '#ffd8b8', wall: 96, ragged: 0.7, base: { kind: 'floe', colors: ['#0c2450', '#143a70', '#4a86c0', '#a4cbea'], mist: '#9cc4f0', y: -170 } },
  mars: { sun: ['#ffd0a0', 2], sky: '#d08aa8', ground: '#5a2450', fill: 1.1, dir: [-0.9, 0.8, 0.3], fog: ['#8a3c50', 1900, 4300], rim: '#ffb88a', shade: '#5a1a5a', warm: '#ffc890', wall: 110, ragged: 0.8, base: { kind: 'dunes', colors: ['#4a1838', '#7c2c3c', '#a84a3c', '#d87a48'], mist: '#e8906a', y: -210 } },
  forge: { sun: ['#c8a8ff', 1.35], sky: '#7a5ac8', ground: '#6a2438', fill: 1.15, dir: [-0.5, 1, 0.45], fog: ['#2a1048', 1500, 3600], rim: '#ff8a4a', shade: '#3a0a6a', warm: '#ff9a5a', wall: 150, ragged: 0.16, base: { kind: 'lava', colors: ['#1c0a2a', '#7a1420', '#f04a12', '#ffb040'], mist: '#5a2060', y: -300 } },
  glass: { sun: ['#fff0c8', 1.95], sky: '#b8a0f0', ground: '#7a4a8a', fill: 1.25, dir: [-0.7, 0.9, 0.5], fog: ['#c890b8', 1900, 4500], rim: '#fff0c0', shade: '#5a2a8a', warm: '#ffe0b0', wall: 90, ragged: 0.9, base: { kind: 'dunes', colors: ['#8a5aa0', '#c088b4', '#e8b8b4', '#ffe4c4'], mist: '#ffd8e8', y: -170 } },
  box: { sun: ['#ffe0a0', 1.9], sky: '#c87a8a', ground: '#5a1a3a', fill: 1.05, dir: [-0.5, 1, 0.6], fog: ['#4a1a28', 1600, 3800], rim: '#ffd890', shade: '#5a0a3a', warm: '#ffd890', wall: 190, ragged: 0.04, base: { kind: 'weave', colors: ['#240a1e', '#4a1430', '#6e2440', '#9a3c4c'], mist: '#c86a6a', y: -260 } },
  derelict: { sun: ['#7fb0f0', 0.34], sky: '#4a7aa8', ground: '#1a2a4a', fill: 0.42, dir: [-0.6, 1, 0.3], fog: ['#0c1626', 1300, 3200], rim: '#6fe8ff', shade: '#0a2a5a', warm: '#8fe0ff', wall: 140, ragged: 0.3 },
  ship: { sun: ['#fff2dc', 1.75], sky: '#a8b8f0', ground: '#5a4a7a', fill: 1.2, dir: [-0.45, 1, 0.5], fog: ['#0a0e24', 2600, 5200], rim: '#a8c8ff', shade: '#2a2a7a', warm: '#ffe4b8', wall: 120, ragged: 0 },
  luna: { sun: ['#fff4e0', 2.15], sky: '#8fa8ff', ground: '#4a3a7a', fill: 1.15, dir: [-0.5, 0.9, 0.6], fog: ['#0a0e24', 9000, 9900], rim: '#9fc4ff', shade: '#1a1a6a', warm: '#ffe8c8', wall: 0, ragged: 0 },
  storm: { sun: ['#ffd8a0', 2.1], sky: '#e08a7a', ground: '#5a1a4a', fill: 1.2, dir: [-0.7, 0.8, 0.5], fog: ['#6a2f3c', 9000, 9900], rim: '#ffc08a', shade: '#5a1a4a', warm: '#ffc890', wall: 0, ragged: 0 },
  nebula: { sun: ['#ffd0f8', 1.9], sky: '#a07aff', ground: '#2a1a8a', fill: 1.3, dir: [-0.5, 0.9, 0.6], fog: ['#2a1250', 9000, 9900], rim: '#ff9ae8', shade: '#3a0a8a', warm: '#ffc8f0', wall: 0, ragged: 0 },
  rim: { sun: ['#dce4ff', 2], sky: '#6a7ac8', ground: '#2a1a4a', fill: 1, dir: [-0.6, 0.8, 0.6], fog: ['#02020a', 9000, 9900], rim: '#ffd8a0', shade: '#0a0a4a', warm: '#ffe0b0', wall: 0, ragged: 0 },
  reef: { sun: ['#d8ffe0', 1.8], sky: '#6ac8b8', ground: '#0a3a4a', fill: 1.1, dir: [0.5, 0.8, 0.4], fog: ['#0a2a34', 9000, 9900], rim: '#a8ffd8', shade: '#04304a', warm: '#e0ffd0', wall: 0, ragged: 0 },
  comet: { sun: ['#fff4d0', 2], sky: '#8fd8ff', ground: '#2a5a9a', fill: 1.3, dir: [-0.4, 0.9, 0.6], fog: ['#1c3a66', 9000, 9900], rim: '#fff0b0', shade: '#0a3a7a', warm: '#fff0c0', wall: 0, ragged: 0 },
};
export const moodOf = (t: Theme) => MOODS[t];

/** The way the camera of a fight looks: down at a slant. */
const FACING = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.asin(0.83));
const skies = new Map<Theme, THREE.CanvasTexture>();
export function skyTexture(theme: Theme): THREE.CanvasTexture {
  let t = skies.get(theme);
  if (!t) {
    const c = document.createElement('canvas');
    // A second or more of work on a slow chip if it is finer, and it is nearly all soft shapes.
    c.width = 1600;
    c.height = 900;
    drawSky(c.getContext('2d')!, 1600, 900, theme);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    skies.set(theme, t);
  }
  return t;
}
/** Fill the screen with the painting, a little oversize so it can drift. */
export function fitSky(t: THREE.Texture, aspect: number, dx: number, dy: number): void {
  const [w, h] = aspect > 16 / 9 ? [0.9, (0.9 * (16 / 9)) / aspect] : [(0.9 * aspect) / (16 / 9), 0.9];
  t.repeat.set(w, h);
  t.offset.set(Math.min(1 - w, Math.max(0, (1 - w) / 2 + dx)), Math.min(1 - h, Math.max(0, (1 - h) / 2 + dy)));
}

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
  readonly root = new THREE.Group();
  private fixed = new THREE.Group();
  private pieces: Piece[] = [];
  private key = '';
  private readonly stars: THREE.Points[] = [];
  private readonly motes: THREE.Points;
  private sky: THREE.CanvasTexture | null = null;
  /** Suns and worlds that hang in the sky: [across, up, away] as the camera sees them. */
  private bodies: { root: Portrait; at: [number, number, number]; tick: (t: number) => void }[] = [];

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
    this.stars.push(cloud(900, 34, -2600, -900, 9000, 0.9), cloud(500, 16, -700, -60, 6000, 0.7));
    this.motes = cloud(260, 13, 10, 460, 2600, 0.55);
    this.root.add(...this.stars, this.motes);
  }

  update(s: StageState, scene: THREE.Scene, lights: Lights, t: number, cx: number, cz: number, aspect: number): void {
    const key = `${s.stage}:${s.done}:${s.open}`;
    if (key !== this.key) {
      const fresh = !this.key.startsWith(`${s.stage}:`);
      this.key = key;
      this.build({ ...s, active: -1 }, scene, lights, fresh);
    }
    for (const p of this.pieces) p.tick?.(t);
    groundTime.value = t;
    for (const b of this.bodies) {
      // The camera looks down at a slant, so "up" on screen is mostly away over the map.
      const [x, y, z] = b.at;
      b.root.position.set(cx * 0.96 + x * Math.min(1, aspect / 1.6), y * 0.557 - z * 0.83, cz * 0.96 - y * 0.83 - z * 0.557);
      b.root.quaternion.copy(FACING);
      b.tick(t);
    }
    if (this.sky) fitSky(this.sky, aspect, cx * 0.000012, -cz * 0.00002);
    // Star fields travel with the camera and wrap, each layer at its own pace.
    this.stars.forEach((q, i) => q.position.set(cx - ((cx * (i ? 0.55 : 0.2)) % 3000), 0, cz - ((cz * (i ? 0.55 : 0.2)) % 3000)));
    this.motes.position.set(cx + sin(t * 0.13) * 90, sin(t * 0.4) * 20, cz + ((t * 22) % 400) - 200);
  }

  private build(s: StageState, scene: THREE.Scene, lights: Lights, fresh: boolean): void {
    this.fixed.removeFromParent();
    this.fixed.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o.userData.own) (o as THREE.Mesh).geometry.dispose();
    });
    this.fixed = new THREE.Group();
    this.root.add(this.fixed);
    this.pieces = [];
    const stage = STAGES[s.stage];
    const space = stage.mode === 'space';
    const m = MOODS[stage.theme];
    if (fresh) {
      lights.set(m.sun[0], m.sun[1], m.sky, m.ground, m.fill, m.dir);
      scene.fog = new THREE.Fog(m.fog[0], m.fog[1], m.fog[2]);
      rimLight.value.set(m.rim).multiplyScalar(0.5);
      this.sky = space || !m.base ? skyTexture(space ? stage.theme : 'ship') : null;
      scene.background = this.sky ?? new THREE.Color(m.fog[0]);
      this.stars.forEach((q) => (q.visible = !!this.sky && stage.theme !== 'storm'));
      this.motes.visible = !space;
      this.hang(stage.theme);
      (this.motes.material as THREE.PointsMaterial).color.set(stage.theme === 'forge' ? '#ff8a3a' : stage.theme === 'ice' ? '#ffffff' : m.warm);
    }
    const env = envOf(s);
    stage.props.forEach((p, i) => {
      // Furniture waits for its floor.
      if (!space && !env.floor.some((f) => inside(f, p.x, p.y, 0))) return;
      const q = prop(p.kind, p.r || 26, i);
      q.root.position.set(p.x, 0, p.y);
      this.fixed.add(q.root);
      this.pieces.push(q);
    });
    if (space) return this.buoys(env.floor);
    this.floor(stage.theme, env.floor);
    this.walls(stage.theme, env.floor, m);
    this.outskirts(stage.theme, stage.floor.map((f) => f.shape), m);
    if (stage.mode === 'hub') this.dressShip();
  }

  /** What the story put in this sky. */
  private hang(theme: Theme): void {
    for (const b of this.bodies) {
      b.root.removeFromParent();
      b.root.dispose();
    }
    this.bodies = [];
    if (theme !== 'luna') return;
    // Home, freezing, and the sun half sewn up.
    const sun = new Sun(330, { pole: [0.3, 0.9, 0.55], needles: 9, reach: 2.6 });
    const earth = new Earth(210, [-0.75, 0.55, 0.35]);
    earth.root.rotation.set(0.9, 0.4, 0.35);
    this.bodies.push({ root: new Portrait(sun.root, 330 * 5.6, 768), at: [-1450, 760, 1700], tick: (t) => sun.set(t, 1.35, 0.95) }, { root: new Portrait(earth.root, 210 * 2.4, 384), at: [1330, 680, 1500], tick: (t) => earth.set(t, 0.62, 0.35) });
    for (const b of this.bodies) this.root.add(b.root);
  }

  /** In space the edge of the map is a line of marker lights. */
  private buoys(shapes: Shape[]): void {
    const edge = boundary(shapes, 110);
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(4, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#6fb8ff').multiplyScalar(1.4), fog: false }), edge.length);
    edge.forEach((e, i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(e.x, 0, e.y)));
    m.frustumCulled = false;
    this.fixed.add(m);
  }

  private floor(theme: Theme, shapes: Shape[]): void {
    const mat = floorMaterial(theme, floorTexture(theme), shapes);
    for (const s of shapes) {
      const g = s.kind === 'rect' ? new THREE.PlaneGeometry(s.x1 - s.x0, s.y1 - s.y0) : new THREE.CircleGeometry(s.r, 72);
      g.rotateX(-PI / 2);
      if (s.kind === 'rect') g.translate((s.x0 + s.x1) / 2, 0, (s.y0 + s.y1) / 2);
      else g.translate(s.x, 0, s.y);
      const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1024, -p.getZ(i) / 1024);
      const q = new THREE.Mesh(g, mat);
      q.receiveShadow = true;
      q.userData.own = true;
      this.fixed.add(q);
      // Circles get an inlaid border: it tells you this is an arena.
      if (s.kind === 'circle') {
        const ring = new THREE.Mesh(new THREE.RingGeometry(s.r - 46, s.r - 38, 96).rotateX(-PI / 2).translate(s.x, 0.6, s.y), new THREE.MeshBasicMaterial({ color: styleOf(theme).light, transparent: true, opacity: 0.35, depthWrite: false }));
        ring.userData.own = true;
        this.fixed.add(ring);
      }
    }
  }

  /** Cliff, kerb and back wall in one: a ring of blocks sunk into the edge. */
  private walls(theme: Theme, shapes: Shape[], m: Mood): void {
    const st = styleOf(theme);
    const step = 46;
    const edge = boundary(shapes, step);
    const skin = new Skin();
    const kit = new Kit();
    const rough = m.ragged > 0.5;
    const d = dice(3);
    const lamps: THREE.Matrix4[] = [];
    const dark = skirting(edge, step, 74, m.shade, theme === 'ship' ? 0.35 : 0.62);
    dark.userData.own = true;
    this.fixed.add(dark);
    edge.forEach((e, i) => {
      const back = e.ny < -0.45;
      const front = e.ny > 0.3;
      const wall = back ? m.wall : front ? 9 : m.wall * 0.34;
      const h = Math.max(7, wall * (1 - m.ragged * d() * 0.75));
      const deep = 170;
      const thick = rough ? 50 + d() * 44 : 26;
      const turn = -Math.atan2(e.ny, e.nx) + PI / 2 + (rough ? (d() - 0.5) * 0.5 : 0);
      const at: [number, number, number] = [e.x + e.nx * thick * 0.42, (h - deep) / 2, e.y + e.ny * thick * 0.42];
      if (rough) kit.add(chipped(Math.floor(d() * 6)), shade(st.wall, (d() - 0.5) * 0.16), { at, rot: [0, turn, 0], s: [step * 1.34, h + deep, thick] });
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
  private outskirts(theme: Theme, all: Shape[], m: Mood): void {
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const s of all) {
      const [x0, y0, x1, y1] = s.kind === 'rect' ? [s.x0, s.y0, s.x1, s.y1] : [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
      Object.assign(box, { x0: Math.min(box.x0, x0), y0: Math.min(box.y0, y0), x1: Math.max(box.x1, x1), y1: Math.max(box.y1, y1) });
    }
    if (m.base) this.fixed.add(sea(m.base.kind, m.base.colors, m.base.mist, box, m.base.y));
    if (theme === 'ship') return;
    const d = dice(21);
    const skin = new Skin();
    const kinds = BEYOND[theme] ?? [];
    let made = 0;
    for (let tries = 0; tries < 900 && made < 110; tries++) {
      const [x, y] = [box.x0 - 900 + d() * (box.x1 - box.x0 + 1800), box.y0 - 900 + d() * (box.y1 - box.y0 + 1500)];
      let near = Infinity;
      let south = false;
      for (const s of all) {
        const [px, py] = s.kind === 'rect' ? [Math.min(s.x1, Math.max(s.x0, x)), Math.min(s.y1, Math.max(s.y0, y))] : (() => { const l = hypot(x - s.x, y - s.y) || 1; const q = Math.min(1, s.r / l); return [s.x + (x - s.x) * q, s.y + (y - s.y) * q]; })();
        const gap = hypot(x - px, y - py);
        // Anything between the floor and the camera has to stay low.
        if (gap < 760 && y > py && abs(x - px) < 200) south = true;
        near = Math.min(near, gap);
      }
      if (near < 130) continue;
      const i = Math.floor(d() * kinds.length);
      const g = part(skin, `beyond:${theme}:${i}`, kinds[i]!);
      const size = 0.7 + d() * 0.9;
      g.position.set(x, south ? -190 - 130 * size : (m.base?.y ?? -200) + 10, y);
      g.scale.setScalar(size);
      g.rotation.y = d() * PI * 2;
      this.fixed.add(g);
      made++;
    }
  }

  private dressShip(): void {
    // Club lights sweep over the dance floor.
    ['#ff5ad8', '#5ab8ff', '#ffc84a', '#8aff9a'].forEach((c, i) => {
      const g = new THREE.Mesh(new THREE.CircleGeometry(120, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture('dot'), color: new THREE.Color(c).multiplyScalar(1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.fixed.add(g);
      this.pieces.push({ root: g, tick: (t) => { g.position.set(sin(t * (0.9 + i * 0.2) + i * 2) * 220, 1.5, 830 + cos(t * (1.1 + i * 0.13) + i) * 210); g.scale.setScalar(0.9 + abs(sin(t * 6.7)) * 0.4); } });
    });
  }
}

const chips = new Map<number, THREE.BufferGeometry>();
/** A unit block with its corners knocked about. */
function chipped(seed: number): THREE.BufferGeometry {
  const had = chips.get(seed);
  if (had) return had;
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 3, 2);
  const p = g.getAttribute('position');
  const seen = new Map<string, [number, number, number]>();
  const d = dice(seed + 11);
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i)},${p.getY(i)},${p.getZ(i)}`;
    const o = seen.get(key) ?? [(d() - 0.5) * 0.3, (d() - 0.5) * 0.12, (d() - 0.5) * 0.34];
    seen.set(key, o);
    p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  chips.set(seed, flat);
  return flat;
}

const pebbles = (a: string, b: string) => (k: Kit) => { for (const [x, z, r] of [[0, 0, 13], [17, 7, 8], [-13, 10, 6], [6, -15, 5]] as const) k.add(new THREE.DodecahedronGeometry(r, 0).scale(1, 0.7, 1), r > 9 ? a : b, { at: [x, r * 0.35, z], rot: [r, r * 2, 0] }); };
const LITTER: Partial<Record<Theme, ((k: Kit) => void)[]>> = {
  ice: [
    (k) => k.ball(30, 9, 22, '#eef7ff').ball(17, 7, 14, '#dcebf8', { at: [22, 0, 8] }),
    (k) => { for (const [x, z, h, a] of [[0, 0, 26, 0.2], [9, 5, 17, -0.5], [-8, 4, 14, 0.6]] as const) k.tube(5, 0, h, '#bfe0fa', { at: [x, h * 0.42, z], rot: [0, 0, a], n: 5, gloss: 1 }); },
    pebbles('#7f94b8', '#93a8c8'),
    (k) => k.box(54, 6, 9, '#6a5a58', { at: [0, 4, 0], rot: [0, 0, 0.1] }).box(9, 6, 34, '#7a6866', { at: [12, 7, 6], rot: [0.1, 0.5, 0] }),
  ],
  mars: [pebbles('#9a4a36', '#b45c40'), pebbles('#b8603e', '#8a3f34'), (k) => k.ball(34, 7, 20, '#dc8450'), (k) => k.box(26, 4, 16, '#8a90a8', { at: [0, 3, 0], rot: [0.12, 0, 0.16], gloss: 0.4 }).tube(2, 2, 34, '#5a6078', { at: [8, 4, 10], rot: [0, 0.5, PI / 2] })],
  forge: [
    (k) => k.lock([[-40, 3, 0], [-10, 4, 16], [16, 3, -12], [44, 3, 6]], 4, '#241a3a', { tip: 1 }),
    (k) => { for (let i = 0; i < 4; i++) k.tube(5, 5, 5, '#e0a53c', { at: [i * 11 - 16, 3, (i % 2) * 9], n: 6, gloss: 0.8 }); },
    (k) => { k.box(34, 5, 34, '#332848', { at: [0, 2, 0] }); for (let i = 0; i < 4; i++) k.box(28, 2, 3, '#ff7a3a', { at: [0, 5, i * 7 - 10], glow: 1.3, r: 0 }); },
  ],
  glass: [
    (k) => { for (const [x, z, h, a, c] of [[0, 0, 32, 0.15, '#ffb8ec'], [10, 5, 20, -0.5, '#a0f0e4'], [-9, 6, 16, 0.6, '#ccb0ff']] as const) k.tube(6, 0, h, c, { at: [x, h * 0.42, z], rot: [0, 0, a], n: 6, gloss: 1 }); },
    (k) => k.ball(36, 7, 20, '#f4e2c6'),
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
    (k) => k.ball(170, 70, 130, '#a8503c', { n: 12 }),
  ],
  forge: [
    (k) => { k.tube(74, 60, 520, '#3a2c5c', { at: [0, 200, 0], n: 10 }); for (const y of [120, 260, 400]) k.torus(70, 9, '#ff8a3a', { at: [0, y, 0], rot: [PI / 2, 0, 0], glow: 1.3, n: 30 }); },
    (k) => { k.box(190, 380, 160, '#2c2148', { at: [0, 120, 0], r: 10 }); for (let i = 0; i < 4; i++) k.box(194, 10, 40, '#ff6a2a', { at: [0, 20 + i * 80, 0], glow: 1.2, r: 0 }); k.tube(24, 20, 160, '#4a3a70', { at: [50, 380, 0] }); },
    (k) => { k.torus(150, 28, '#4a3a70', { at: [0, 150, 0], n: 24 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; k.box(56, 40, 60, '#5a4a84', { at: [cos(a) * 178, 150 + sin(a) * 178, 0], rot: [0, 0, a] }); } },
  ],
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
