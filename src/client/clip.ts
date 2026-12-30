/** Developer check, not part of the build: is anybody in a film set standing in the furniture, in the air or in each other? */
import * as THREE from 'three';
import { SCENES, type Scene, type ShotArt } from '../story/scenes.ts';
import type { CastId } from '../story/cast.ts';
import { seated, type Feel } from './three/people.ts';
import { buildSet, type FilmSet } from './three/stages.ts';

type V = THREE.Vector3;
interface Solid { name: string; pos: Float32Array; box: THREE.Box3; closed: boolean; root: THREE.Object3D }

const triangle = new THREE.Triangle();
const [near, far] = [new THREE.Vector3(), new THREE.Vector3()];
/** How far apart two segments are. */
function apart(p: V, q: V, a: V, b: V): number {
  const [d1, d2, r] = [q.clone().sub(p), b.clone().sub(a), p.clone().sub(a)];
  const [aa, ee, f] = [d1.dot(d1), d2.dot(d2), d2.dot(r)];
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  let [s, t] = [0, 0];
  if (aa < 1e-9) t = clamp(f / (ee || 1));
  else {
    const c = d1.dot(r);
    const bb = d1.dot(d2);
    const den = aa * ee - bb * bb;
    s = den > 1e-9 ? clamp((bb * f - c * ee) / den) : 0;
    t = ee > 1e-9 ? (bb * s + f) / ee : 0;
    if (t < 0) { t = 0; s = clamp(-c / aa); } else if (t > 1) { t = 1; s = clamp((bb - c) / aa); }
  }
  return p.clone().addScaledVector(d1, s).distanceTo(a.clone().addScaledVector(d2, t));
}
function toTriangle(p: V, q: V, t: THREE.Triangle): number {
  const n = t.getNormal(new THREE.Vector3());
  const [u, w] = [n.dot(near.copy(p).sub(t.a)), n.dot(far.copy(q).sub(t.a))];
  if (u * w < 0 && t.containsPoint(p.clone().lerp(q, u / (u - w)))) return 0;
  let d = Math.min(t.closestPointToPoint(p, near).distanceTo(p), t.closestPointToPoint(q, far).distanceTo(q));
  for (const [a, b] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]] as const) d = Math.min(d, apart(p, q, a, b));
  return d;
}

const cache = new WeakMap<THREE.Object3D, { m: THREE.Matrix4; list: Solid[] }>();
/** Solid set surfaces, including the shadow-receiving floors over painted backgrounds. */
function solids(s: FilmSet, near: THREE.Box3): Solid[] {
  const out: Solid[] = [];
  s.scene.updateMatrixWorld(true);
  s.scene.traverseVisible((o) => {
    // Multi-draw costumes keep their separate posed parts in the hierarchy.
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.BatchedMesh) return;
    const mat = o.material as THREE.Material;
    if ((mat.transparent && !(mat instanceof THREE.ShadowMaterial)) || mat.side === THREE.BackSide || mat instanceof THREE.ShaderMaterial) return;
    const geo = o.geometry as THREE.BufferGeometry;
    geo.computeBoundingBox();
    const had = cache.get(o);
    if (had?.m.equals(o.matrixWorld)) { out.push(...had.list.filter((q) => q.box.intersectsBox(near))); return; }
    let name = '';
    for (let q: THREE.Object3D | null = o; q && !name; q = q.parent) name = q.name;
    const list: Solid[] = [];
    const at = geo.getAttribute('position');
    const n = o instanceof THREE.InstancedMesh ? o.count : 1;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Matrix4();
      if (o instanceof THREE.InstancedMesh) o.getMatrixAt(i, m);
      m.premultiply(o.matrixWorld);
      const box = geo.boundingBox!.clone().applyMatrix4(m);
      if (!box.intersectsBox(near)) continue;
      const count = geo.index?.count ?? at.count;
      const pos = new Float32Array(count * 3);
      const p = new THREE.Vector3();
      for (let j = 0; j < count; j++) p.fromBufferAttribute(at, geo.index ? geo.index.getX(j) : j).applyMatrix4(m).toArray(pos, j * 3);
      list.push({ name: name || `${geo.type} at ${o.position.toArray().map(Math.round)}`, pos, box, closed: count > 12, root: o });
    }
    // Only things that were wholly gathered can be used again
    if (list.length === n) cache.set(o, { m: o.matrixWorld.clone(), list });
    out.push(...list);
  });
  return out;
}
function each(w: Solid, reach: THREE.Box3, f: (t: THREE.Triangle) => void): void {
  const { pos } = w;
  const { min, max } = reach;
  for (let i = 0; i < pos.length; i += 9) {
    if ((pos[i]! < min.x && pos[i + 3]! < min.x && pos[i + 6]! < min.x) || (pos[i]! > max.x && pos[i + 3]! > max.x && pos[i + 6]! > max.x)) continue;
    if ((pos[i + 1]! < min.y && pos[i + 4]! < min.y && pos[i + 7]! < min.y) || (pos[i + 1]! > max.y && pos[i + 4]! > max.y && pos[i + 7]! > max.y)) continue;
    if ((pos[i + 2]! < min.z && pos[i + 5]! < min.z && pos[i + 8]! < min.z) || (pos[i + 2]! > max.z && pos[i + 5]! > max.z && pos[i + 8]! > max.z)) continue;
    triangle.a.fromArray(pos, i);
    triangle.b.fromArray(pos, i + 3);
    triangle.c.fromArray(pos, i + 6);
    f(triangle);
  }
}
/** Buried inside something closed: more walls to leave through than to enter by. */
function inside(p: V, w: Solid): boolean {
  if (!w.closed || !w.box.containsPoint(p)) return false;
  const ray = new THREE.Ray(p, new THREE.Vector3(0.213, 0.946, 0.244).normalize());
  let net = 0;
  const hit = new THREE.Vector3();
  each(w, new THREE.Box3().setFromPoints([p, p.clone().addScaledVector(ray.direction, 9000)]), (t) => {
    if (ray.intersectTriangle(t.a, t.b, t.c, false, hit)) net += t.getNormal(near).dot(ray.direction) > 0 ? 1 : -1;
  });
  return net > 0;
}
/** Height of the ground under a point, from no higher than the point itself. */
function under(p: V, all: Solid[]): number {
  let y = -Infinity;
  const ray = new THREE.Ray(p, new THREE.Vector3(0, -1, 0));
  const hit = new THREE.Vector3();
  const reach = new THREE.Box3(p.clone().setY(p.y - 400), p.clone());
  for (const w of all) if (w.box.intersectsBox(reach)) each(w, reach, (t) => { if (ray.intersectTriangle(t.a, t.b, t.c, false, hit)) y = Math.max(y, hit.y); });
  return y;
}
const STANDS = ['idle', 'talk', 'command', 'ease', 'brace', 'aim', 'thread', 'atEase', 'read'];

export const clip = (art: ShotArt, on?: CastId): string[] => check(art, () => buildSet(art, on));
/** The same for any set, however it is built. */
export function check(art: string, build: () => FilmSet): string[] {
  const t0 = performance.now();
  const s = build();
  const built = performance.now() - t0;
  const found = new Map<string, number>();
  const note = (what: string, depth: number) => found.set(what, Math.max(found.get(what) ?? 0, depth));
  const poses: { speaker: CastId | null; feel?: Feel; delivery?: number }[] = [{ speaker: null }];
  for (const speaker of s.cast.keys()) {
    poses.push({ speaker });
    const gestures = new Set<Feel>();
    for (const scene of Object.values<Scene>(SCENES)) for (const shot of scene.shots) {
      if (shot.art === art) for (const line of shot.lines ?? []) if (line.who === speaker) gestures.add(line.how?.feel ?? 'calm');
    }
    for (const feel of gestures) for (const delivery of [0, .5, 1]) poses.push({ speaker, feel, delivery });
  }
  const steps = Math.max(5, poses.length);
  for (let n = 0; n < steps; n++) {
    const t = 0.15 + n * 1.37;
    for (let i = 0; i < 6; i++) s.pose({ t: t + i / 12, k: Math.min(1, t / 6), ...poses[n % poses.length]!, mouth: 0.5, blink: false }, 1 / 12);
    for (const { name, f, anim, free } of s.people) {
      if (!f.root.visible) continue;
      const bones = f.bones();
      const zone = new THREE.Box3().setFromPoints(bones.flatMap((b) => [b.a, b.b])).expandByScalar(16);
      zone.min.y -= 60;
      const all = solids(s, zone).filter((w) => { for (let o: THREE.Object3D | null = w.root; o; o = o.parent) if (o === f.root) return false; return true; });
      for (const b of bones) {
        const r = b.r * 0.72;
        const reach = new THREE.Box3().setFromPoints([b.a, b.b]).expandByScalar(r);
        for (const w of all) {
          if (!w.box.intersectsBox(reach)) continue;
          // Only the cuff and its own modelled hand share an intentional joint.
          const side = w.root.userData.wrists?.[f.root.id];
          if (side === 'both' ? / (hand|forearm)$/.test(b.part) : side && (b.part === side + ' hand' || b.part === side + ' forearm')) continue;
          let d = Infinity;
          each(w, reach, (q) => { if (d > 0) d = Math.min(d, toTriangle(b.a, b.b, q)); });
          if (d < r) note(`${name}: ${b.part} in ${w.name}`, b.r - d);
          else if (/chest|head|hips/.test(b.part) && inside(b.a, w)) note(`${name}: ${b.part} buried in ${w.name}`, 99);
        }
      }
      // Arms through the body, or through a leg
      for (const arm of bones.filter((b) => /forearm|hand/.test(b.part))) for (const b of bones.filter((q) => /chest|waist|hips|head|thigh/.test(q.part))) {
        const d = apart(arm.a, arm.b, b.a, b.b);
        if (d < (arm.r + b.r) * 0.6) note(`${name}: own ${arm.part} in ${b.part}`, arm.r + b.r - d);
      }
      for (const p of f.hems()) for (const w of all) if (inside(p, w)) note(`${name}: cloth in ${w.name}`, 1);
      if (free) continue;
      const k = f.root.scale.y;
      if (STANDS.includes(anim) || seated(anim)) {
        const gaps = bones.filter((b) => b.part.includes('foot')).map((b) => { const p = b.a.clone().lerp(b.b, 0.4); const sole = Math.min(b.a.y, b.b.y) - 3.4 * k; return sole - under(p.setY(p.y + 12 * k), all); });
        const gap = gaps.reduce((a, b) => (Math.abs(a) < Math.abs(b) ? a : b));
        if (Math.abs(gap) > 2.6) note(`${name}: feet ${gap > 0 ? 'above' : 'below'} the floor`, Math.abs(gap));
      }
      if (seated(anim)) {
        const h = bones.find((b) => b.part === 'hips')!;
        const gap = h.a.y - 6 * k - under(h.a.clone(), all);
        if (Math.abs(gap) > 4) note(`${name}: not on a seat`, Math.abs(gap));
      }
    }
    // The lens
    s.frame(n / (steps - 1), [0, 0, 1], 1.6, t);
    const eye = s.camera.position.clone();
    const reach = new THREE.Box3().setFromCenterAndSize(eye, new THREE.Vector3(32, 32, 32));
    for (const w of solids(s, reach)) {
      let d = Infinity;
      each(w, reach, (q) => { d = Math.min(d, q.closestPointToPoint(eye, near).distanceTo(eye)); });
      if (d < 14) note(`camera: ${Math.round(d)} from ${w.name}`, 14 - d);
      else if (inside(eye, w)) note(`camera: inside ${w.name}`, 99);
    }
  }
  s.dispose();
  return [`${art}: ${s.people.length} people, built in ${Math.round(built)} ms, ${found.size ? `${found.size} faults` : 'clear'}`, ...[...found].sort((a, b) => b[1] - a[1]).map(([k, d]) => `    ${k} (${d.toFixed(1)})`)];
}
