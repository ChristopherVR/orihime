import * as THREE from 'three';
import { castOf, type CastId } from '../../story/cast.ts';
import type { HeroId } from '../../sim/types.ts';
import { person, type Figure3, type Mood } from './people.ts';
import { developing, PaintedPortrait, warmPortrait, warmCel, type Expression } from '../portraits.ts';
import { insert } from '../inserts.ts';
import { panorama } from '../art/panorama.ts';
import { Lights } from './screen.ts';
import { rimLight } from './toon.ts';

const enemySignal = (id: CastId) => id === 'vael' || id === 'corvane' || id === 'tessaly';
const scanLines = (id: CastId) => castOf(id).look.holo || id === 'adeyemi' || enemySignal(id);

/** Match the line of each officer's shoulders, neck and chin in the painted
 * roster. The photographer and the radio operator use the same poses. */
type PortraitPose = readonly [
  turn: number, bank: number, yaw: number, pitch: number, roll: number,
  offset: number, height: number, fov: number,
];
const portrait: Record<HeroId, PortraitPose> = {
  kaito: [-1.623,  .021, .748,  .108, -.156, -1.97, -5.73, 6.43],
  mira:  [-1.522, -.046, .438,  .139, -.116,   .67, -4.94, 6.38],
  juno:  [-1.522, -.026, .671,  .117, -.141, -1.16, -4.85, 6.39],
  reyes: [-1.603,  .041, .702,  .008, -.055, -2.34, -4.86, 6.37],
};

export function officerPortrait(f: Figure3, id: HeroId, time = 1.2, stance = 1) {
  const [turn, bank, yaw, pitch, roll, offset, y, fov] = portrait[id];
  f.leanTowards(0, 0, bank);
  f.portraitStance(stance);
  // Recenter the crop as the actor leans from the waist.
  const x = offset - bank * 48;
  f.root.rotation.y = turn;
  f.faceDirection(yaw + .024 * Math.sin(time*.81), pitch + .012 * Math.sin(time*1.73), roll-bank);
  const height = f.eyes(new THREE.Vector3()).y + y;
  return { eye: [x, height - 25, 300] as [number, number, number], at: [x, height, 0] as [number, number, number], fov };
}

/** Photographs models for the interface, so portraits, menus and the game always agree. */
export class Studio {
  private readonly radio = new PaintedPortrait();
  private readonly gl: THREE.WebGLRenderer;
  private readonly shots = new Map<string, HTMLCanvasElement>();
  constructor(gl: THREE.WebGLRenderer) {
    this.gl = gl;
  }

  private readonly developing = new WeakMap<HTMLCanvasElement, Promise<void>>();

  /** A menu may need the same shoot in several slots. Keep the slot's size
   * stable and update every copy once the graphics card returns the image. */
  copy(c: HTMLCanvasElement, w=c.width, h=c.height): HTMLCanvasElement {
    const out = document.createElement('canvas');
    [out.width, out.height] = [w, h];
    out.setAttribute('aria-hidden', 'true');
    const draw = () => out.getContext('2d')!.drawImage(c, 0, 0, w, h);
    const pending = this.developing.get(c);
    if (pending) void pending.then(draw);
    else draw();
    return out;
  }

  /** A pose, framed by the camera, on a transparent ground. Frames bound to
   * dialogue are synchronous. Inventory pictures can be transferred in flight. */
  shoot(what: THREE.Object3D, w: number, h: number, eye: [number, number, number], at: [number, number, number], fov = 24, defer = false): HTMLCanvasElement {
    const { gl } = this;
    const scene = new THREE.Scene();
    const lights = new Lights(260);
    lights.set('#ffe2bf', 2.29, '#c3d7ff', '#bd849c', 1.38, [.68, .51, .85]);
    lights.aim(0, 0);
    // A photographer's flash: hair must not throw bars across the face.
    lights.sun.castShadow = false;
    scene.add(lights.root, what);
    const cam = new THREE.PerspectiveCamera(fov, w / h, 5, 4000);
    cam.position.set(...eye);
    cam.lookAt(...at);
    const target = new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace, samples: 4 });
    const [old, clear, alpha, rim] = [gl.getRenderTarget(), gl.getClearColor(new THREE.Color()).clone(), gl.getClearAlpha(), rimLight.value.clone()];
    rimLight.value.set('#78cbff').multiplyScalar(1.28);
    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, cam);
    const raw = new Uint8Array(w * h * 4);
    const read = () => gl.readRenderTargetPixels(target, 0, 0, w, h, raw);
    const pending = defer ? gl.readRenderTargetPixelsAsync(target, 0, 0, w, h, raw) : null;
    if (!pending) read();
    gl.setRenderTarget(old);
    gl.setClearColor(clear, alpha);
    rimLight.value.copy(rim);
    lights.sun.shadow.map?.dispose();
    what.removeFromParent();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [w, h];
    const finish = () => {
      target.dispose();
      this.print(canvas, raw, w, h);
    };
    if (pending) {
      const task = pending.catch(read).then(finish).finally(() => this.developing.delete(canvas));
      this.developing.set(canvas, task);
    } else finish();
    return canvas;
  }

  private print(canvas: HTMLCanvasElement, raw: Uint8Array, w: number, h: number): void {
    // These pixels have already come back from WebGL. The radio copies them
    // quite frequently, so keep the small faces in system memory.
    const c = canvas.getContext('2d', { willReadFrequently: w <= 420 })!;
    const img = c.createImageData(w, h);
    // Resolve in sRGB on the GPU. Only antialiased silhouette pixels need
    // conversion back to linear light to remove their coverage for ImageData.
    for (let y = 0; y < h; y++) {
      const offset = (h - 1 - y) * w * 4;
      img.data.set(raw.subarray(offset, offset + w * 4), y * w * 4);
    }
    for (let i = 0; i < img.data.length; i += 4) {
      const a = img.data[i + 3]! / 255;
      if (!a || a === 1) continue;
      for (let k = i; k < i + 3; k++) {
        const v = img.data[k]! / 255;
        const c = (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) / a;
        img.data[k] = 255 * (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055);
      }
    }
    c.putImageData(img, 0, 0);
  }

  private settle(f: Figure3): void {
    for (let i = 0; i < 30; i++) f.play('idle', 0, 1.2, 0.05, 0);
  }
  private readonly wanted: [CastId, Mood][] = [];
  /** Portraits that will be needed soon. `develop` takes them one at a time. */
  want(ids: CastId[]): void {
    this.wanted.length = 0;
    for(const id of ids) warmPortrait(id);
    for (const id of new Set(ids)) for (const m of ['open', 'talk', 'oh', 'shut'] as const) if (!this.shots.has(`${id}:${m}`)) this.wanted.push([id, m]);
  }
  develop(): void {
    const next = this.wanted.shift();
    if (!next) return;
    if (next[1] === 'open') this.backdrop(next[0], 220);
    if (!warmPortrait(next[0]) && !developing(next[0])) this.bust(...next);
  }
  /** Head and shoulders, three-quarter view. */
  bust(id: CastId, mood: Mood): HTMLCanvasElement {
    const key = `${id}:${mood}`;
    let c = this.shots.get(key);
    if (c) return c;
    const f = person(id);
    this.settle(f);
    f.setMood(mood, Object.hasOwn(portrait, id));
    f.root.rotation.y = -1.16;
    const pip = id === 'pip';
    if (Object.hasOwn(portrait, id)) {
      const shot = officerPortrait(f, id as HeroId);
      c = this.shoot(f.root, 420, 420, shot.eye, shot.at, shot.fov * 1.075);
    } else c = this.shoot(f.root, 420, 420, [0, pip ? 88 : 98, 300], [0, pip ? 80 : 112.1, 0], pip ? 12 : 7.65);
    f.dispose();
    this.shots.set(key, c);
    return c;
  }
  /** The ship cameras have a 3D standby angle if the painting didn't load. */
  pilot(id: HeroId, w: number, h: number, helmet = true): HTMLCanvasElement {
    const strip=insert(id,w,h,helmet);
    if(strip)return strip;
    const f = person(id, helmet ? { outfit: 'void', helmet: true, cape: undefined } : {});
    this.settle(f);
    f.setMood('stern:open',true);
    const angle = { kaito: .55, mira: .41, juno: .575, reyes: .634 }[id];
    const lean = { kaito: .116, mira: .115, juno: .072, reyes: .026 }[id];
    f.root.rotation.y = -Math.PI/2;
    f.faceDirection(angle, -.04, lean);
    const center = f.eyes(new THREE.Vector3());
    const x = center.x + (helmet ? 10.6 : 9.75);
    const y = center.y + .05;
    const c = this.shoot(f.root, w, h, [x-1, y-18, 300], [x, y, 0], helmet ? 1.81 : 1.67);
    f.dispose();
    const g = c.getContext('2d')!;
    g.globalCompositeOperation = 'source-atop';
    const light = g.createLinearGradient(0, 0, w * 0.2, h);
    light.addColorStop(0, 'rgba(8,16,70,.23)');
    light.addColorStop(0.55, 'rgba(10,50,110,.01)');
    light.addColorStop(1, 'rgba(37,166,243,.08)');
    g.fillStyle = light;
    g.fillRect(0, 0, w, h);
    return c;
  }
  full(f: Figure3, w: number, h: number, turn = -1.13, defer=false): HTMLCanvasElement {
    this.settle(f);
    f.root.rotation.y = turn;
    const c = this.shoot(f.root, w, h, [0, 89, 396], [0, 77, 0], 25.6, defer);
    f.dispose();
    return c;
  }

  private readonly displayed = new WeakMap<HTMLCanvasElement, string>();
  private readonly backgrounds = new Map<string, HTMLCanvasElement>();

  /** Sample speech every display frame. Repaint a still cel only when the
   * expression changes. Distant callers also have moving scan lines. */
  broadcast(face: HTMLCanvasElement, id: CastId, mood: Mood, t: number, frame?:Expression): void {
    const take=frame?.key && warmCel(frame.key);
    const stamp=take ? take.spec.file+','+take.spec.frame?.[0] : warmPortrait(id) ? ':art' : developing(id) ? ':loading' : '';
    const key = [id,mood,frame?.lip,frame?.shut,stamp].join(':');
    if (!scanLines(id) && this.displayed.get(face) === key) return;
    this.displayed.set(face, key);
    this.caller(face.getContext('2d', { willReadFrequently: true })!, face.width, id, mood, t,frame);
  }

  /** Composite the sky and the rim light once at the size they will be shown. */
  private backdrop(id: CastId, size: number): HTMLCanvasElement {
    const l = castOf(id).look;
    const enemy = enemySignal(id);
    const sky = enemy ? 'jove' : l.holo ? 'choir' : id === 'juno' ? 'shoal' : id === 'reyes' ? 'rim' : id === 'mira' ? 'saturn' : 'dawn';
    const key = `${sky}:${size}`;
    const had = this.backgrounds.get(key);
    if (had) return had;
    const cell = document.createElement('canvas');
    cell.width = cell.height = size;
    const c = cell.getContext('2d', { willReadFrequently: true })!;
    c.fillStyle = enemy ? '#481637' : '#0d1739';
    c.fillRect(0, 0, size, size);
    const painted = panorama(c, size, size, sky, { x: .56, y: .68, scale: 1.36, exposure: enemy ? .6 : .81 });
    const g = c.createRadialGradient(0, size * .4, 0, size * .1, size * .4, size * .83);
    g.addColorStop(0, enemy ? '#ff5e48aa' : '#53bcff80');
    g.addColorStop(.5, '#4861de22');
    g.addColorStop(1, '#040a2844');
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
    if (painted) this.backgrounds.set(key, cell);
    return cell;
  }

  /** Radio portrait: background, bust, and scanlines if the caller is far away. */
  caller(c: CanvasRenderingContext2D, size: number, id: CastId, mood: Mood, t: number,frame?:Expression): void {
    const l = castOf(id).look;
    c.drawImage(this.backdrop(id, size), 0, 0);
    if (l.holo) c.globalAlpha = 0.86 + Math.sin(t * 20) * 0.05;
    if (!this.radio.broadcast(c,id,size,mood,frame) && !developing(id)) c.drawImage(this.bust(id, mood), 0, 0, size, size);
    c.globalAlpha = 1;
    if (!scanLines(id)) return;
    c.fillStyle = 'rgba(8,16,44,.09)';
    for (let y = (t * 26) % 4; y < size; y += 4) c.fillRect(0, y, size, 1.08);
  }
}
