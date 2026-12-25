import * as THREE from 'three';
import { castOf, type CastId } from '../../story/cast.ts';
import { person, type Figure3, type Mood } from './people.ts';
import { Lights } from './screen.ts';
import { rimLight } from './toon.ts';

/** Photographs models for the interface, so portraits, menus and the game always agree. */
export class Studio {
  private readonly gl: THREE.WebGLRenderer;
  private readonly shots = new Map<string, HTMLCanvasElement>();
  constructor(gl: THREE.WebGLRenderer) {
    this.gl = gl;
  }

  /** Anything, framed by the camera, on a transparent ground. */
  shoot(what: THREE.Object3D, w: number, h: number, eye: [number, number, number], at: [number, number, number], fov = 24): HTMLCanvasElement {
    const { gl } = this;
    const scene = new THREE.Scene();
    const lights = new Lights(260);
    lights.set('#fff2dc', 1.9, '#c8bfe8', '#96606e', 1.25, [-0.75, 0.7, 0.8]);
    // A photographer's flash: hair must not throw bars across the face.
    lights.sun.castShadow = false;
    scene.add(lights.root, what);
    const cam = new THREE.PerspectiveCamera(fov, w / h, 5, 4000);
    cam.position.set(...eye);
    cam.lookAt(...at);
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const [old, clear, alpha, rim] = [gl.getRenderTarget(), gl.getClearColor(new THREE.Color()).clone(), gl.getClearAlpha(), rimLight.value.clone()];
    rimLight.value.set('#9fc4ff').multiplyScalar(0.6);
    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, cam);
    const raw = new Uint16Array(w * h * 4);
    gl.readRenderTargetPixels(target, 0, 0, w, h, raw);
    gl.setRenderTarget(old);
    gl.setClearColor(clear, alpha);
    rimLight.value.copy(rim);
    target.dispose();
    lights.sun.shadow.map?.dispose();
    what.removeFromParent();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [w, h];
    const c = canvas.getContext('2d')!;
    const img = c.createImageData(w, h);
    const f = THREE.DataUtils.fromHalfFloat;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [i, o] = [((h - 1 - y) * w + x) * 4, (y * w + x) * 4];
      const a = Math.min(1, f(raw[i + 3]!));
      for (let k = 0; k < 3; k++) {
        const v = Math.min(1, Math.max(0, f(raw[i + k]!) / (a || 1)));
        img.data[o + k] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
      }
      img.data[o + 3] = 255 * a;
    }
    c.putImageData(img, 0, 0);
    return canvas;
  }

  private settle(f: Figure3): void {
    for (let i = 0; i < 30; i++) f.play('idle', 0, 1.2, 0.05, 0);
  }
  private readonly wanted: [CastId, Mood][] = [];
  /** Portraits that will be needed soon. `develop` takes them one at a time. */
  want(ids: CastId[]): void {
    this.wanted.length = 0;
    for (const id of new Set(ids)) for (const m of ['open', 'talk', 'oh', 'shut'] as const) if (!this.shots.has(`${id}:${m}`)) this.wanted.push([id, m]);
  }
  develop(): void {
    const next = this.wanted.shift();
    if (next) this.bust(...next);
  }
  /** Head and shoulders, three-quarter view. */
  bust(id: CastId, mood: Mood): HTMLCanvasElement {
    const key = `${id}:${mood}`;
    let c = this.shots.get(key);
    if (c) return c;
    const f = person(id);
    this.settle(f);
    f.setMood(mood);
    f.root.rotation.y = -1.24;
    const pip = id === 'pip';
    c = this.shoot(f.root, 420, 420, [0, pip ? 88 : 115, 300], [0, pip ? 80 : 110.8, 0], pip ? 12 : 8.3);
    f.dispose();
    this.shots.set(key, c);
    return c;
  }
  /** A pilot's eyes under a raised visor, lit from below by the panel: a wide strip for the battle cut-ins. */
  pilot(id: CastId, w: number, h: number): HTMLCanvasElement {
    const f = person(id, { outfit: 'void', helmet: true, cape: undefined });
    this.settle(f);
    f.setMood('angry');
    f.root.rotation.y = -1.22;
    const c = this.shoot(f.root, w, h, [0, 114.6, 300], [4, 114.4, 0], 3.7);
    f.dispose();
    const g = c.getContext('2d')!;
    g.globalCompositeOperation = 'source-atop';
    const light = g.createLinearGradient(0, 0, w * 0.2, h);
    light.addColorStop(0, 'rgba(8,16,70,.5)');
    light.addColorStop(0.55, 'rgba(10,50,110,.12)');
    light.addColorStop(1, 'rgba(60,230,190,.2)');
    g.fillStyle = light;
    g.fillRect(0, 0, w, h);
    return c;
  }
  full(f: Figure3, w: number, h: number, turn = -1): HTMLCanvasElement {
    this.settle(f);
    f.root.rotation.y = turn;
    const c = this.shoot(f.root, w, h, [0, 98, 520], [0, 77, 0], 19.5);
    f.dispose();
    return c;
  }

  /** Radio portrait: background, bust, and scanlines if the caller is far away. */
  caller(c: CanvasRenderingContext2D, size: number, id: CastId, mood: Mood, t: number): void {
    const l = castOf(id).look;
    const enemy = id === 'vael' || id === 'corvane' || id === 'tessaly';
    const [a, b] = l.holo ? ['#12305a', '#4ab0d8'] : enemy ? ['#2a0f2a', '#a03a44'] : ['#1c2c5a', '#5a84b8'];
    const g = c.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.globalAlpha = 1;
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
    c.fillStyle = 'rgba(255,255,255,.07)';
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(size * (i * 0.24 - 0.3), size);
      c.lineTo(size * (i * 0.24 - 0.2), size);
      c.lineTo(size * (i * 0.24 + 0.3), 0);
      c.lineTo(size * (i * 0.24 + 0.2), 0);
      c.fill();
    }
    if (l.holo) c.globalAlpha = 0.86 + Math.sin(t * 20) * 0.05;
    c.drawImage(this.bust(id, mood), 0, 0, size, size);
    c.globalAlpha = 1;
    if (!l.holo && !enemy && id !== 'adeyemi') return;
    c.fillStyle = 'rgba(8,16,44,.2)';
    for (let y = (t * 26) % 4; y < size; y += 4) c.fillRect(0, y, size, 1.4);
  }
}
