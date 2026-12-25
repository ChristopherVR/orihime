import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { touchy } from '../touch.ts';

/** Last step to the screen: tone, a breath of film grain, vignette, and the punch of a big hit. */
const FINISH = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uPunch: { value: 0 }, uFade: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) },
    uShade: { value: new THREE.Color('#2a1a5a') }, uSun: { value: new THREE.Color('#ffd8a8') }, uGrade: { value: 0.1 }, uBlack: { value: 0 },
    /** Film only: focus lines (strength, centre, ink), an ink flash (0 none, 1 negative, 2 paper), a bad video link, light falling across the lens. */
    uLines: { value: 0 }, uFocus: { value: new THREE.Vector2(0.5, 0.5) }, uInk: { value: 0 }, uHit: { value: 0 }, uComm: { value: 0 }, uPara: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uPunch, uFade, uGrade, uBlack, uLines, uInk, uHit, uComm, uPara; uniform vec2 uSize, uFocus; uniform vec3 uShade, uSun; varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    void main() {
      vec2 d = vUv - 0.5;
      vec2 at = vUv;
      if (uComm > 0.0) at.x += (step(0.985, hash(vec2(floor(vUv.y * 60.0), uTime))) * 0.03 + 0.0016 * sin(vUv.y * 240.0)) * uComm;
      vec2 off = d * (0.0012 + uPunch * 0.012);
      vec3 c = vec3(texture2D(tDiffuse, at + off).r, texture2D(tDiffuse, at).g, texture2D(tDiffuse, at - off).b);
      // Roll highlights off instead of clipping them.
      c = mix(c, 1.0 - exp(-c * 1.35), smoothstep(0.55, 1.6, max(c.r, max(c.g, c.b))));
      c = srgb(c);
      float l = dot(c, vec3(0.3, 0.59, 0.11));
      c = mix(c, c * mix(uShade * 1.9 + 0.35, vec3(1.0), smoothstep(0.0, 0.55, l)), uGrade * 2.0);
      c += (uSun - 0.5) * uGrade * smoothstep(0.55, 1.0, l) * 0.35;
      c *= 1.0 - smoothstep(0.38, 0.95, length(d * vec2(1.05, 1.0))) * 0.55;
      if (uPara > 0.0) {
        // Coloured light laid over the finished cel, warm from one corner and cool from the other
        c = 1.0 - (1.0 - c) * (1.0 - uSun * 0.3 * uPara * smoothstep(0.75, 0.0, length((vUv - vec2(0.0, 1.0)) * vec2(0.8, 1.0))));
        c *= mix(vec3(1.0), uShade * 1.5 + 0.42, 0.8 * uPara * smoothstep(0.75, 0.0, length((vUv - vec2(1.0, 0.0)) * vec2(0.75, 1.0))));
      }
      if (uComm > 0.0) c = mix(c, (c * 0.62 + vec3(0.02, 0.1, 0.14) + l * vec3(0.05, 0.3, 0.36)) * (0.86 + 0.14 * step(0.5, fract(vUv.y * 110.0))) + 0.05 * step(fract(vUv.y - uTime * 0.013), 0.05), uComm);
      if (uLines > 0.0) {
        vec2 q = (vUv - uFocus) * vec2(uSize.x / uSize.y, 1.0);
        float turn = atan(q.y, q.x) * 26.0;
        float beat = floor(uTime / 2.0);
        float id = floor(turn);
        float pick = hash(vec2(id + 40.0, beat));
        float w = (length(q) - mix(0.36, 0.78, hash(vec2(id, beat + 3.0)))) * 0.95 * pick;
        c = mix(c, mix(vec3(1.0, 0.98, 0.94), vec3(0.03, 0.02, 0.06), uInk), uLines * step(0.3, pick) * smoothstep(0.0, 0.04, w - abs(fract(turn) - 0.5)));
      }
      if (uHit > 0.5) {
        float ink = step(uHit > 1.5 ? 0.3 : 0.5, dot(c, vec3(0.3, 0.59, 0.11)));
        c = mix(vec3(0.05, 0.03, 0.1), vec3(1.0, 0.97, 0.9), uHit > 1.5 ? ink : 1.0 - ink);
      }
      c += (hash(vUv * uSize * 0.7 + uTime) - 0.5) * 0.022;
      c = mix(c, vec3(l * 0.55, l * 0.5, l * 0.68), uFade);
      gl_FragColor = vec4(c * (1.0 - uBlack), 1.0);
    }`,
};

export class Screen {
  readonly gl: THREE.WebGLRenderer;
  readonly finish: ShaderPass;
  private readonly composer: EffectComposer;
  private readonly pass: RenderPass;
  private readonly bloom: UnrealBloomPass;
  private slow = 0;
  /** 2 = everything, 1 = lower resolution, 0 = no bloom either. */
  quality = 2;

  constructor(host: HTMLElement) {
    this.gl = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.NoToneMapping;
    host.append(this.gl.domElement);
    const target = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.gl, target);
    this.pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.55, 0.92);
    this.finish = new ShaderPass(FINISH);
    this.composer.addPass(this.pass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.finish);
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  /** Pale floors bounce enough light already; full bloom there hides the players. */
  glow(k: number): void {
    this.bloom.strength = 0.55 * k;
  }
  get aspect(): number {
    return innerWidth / Math.max(1, innerHeight);
  }
  resize(): void {
    const ratio = this.quality === 2 ? Math.min(touchy ? 1.5 : 2, devicePixelRatio || 1) : this.quality === 1 ? 1 : 0.8;
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(innerWidth, innerHeight);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(innerWidth, innerHeight);
    this.bloom.enabled = this.quality > 0;
    (this.finish.uniforms.uSize!.value as THREE.Vector2).set(innerWidth, innerHeight);
  }
  /** Take every film effect off the lens. */
  plain(): void {
    for (const k of ['uLines', 'uHit', 'uComm', 'uPara']) this.finish.uniforms[k]!.value = 0;
  }
  /** Step quality down if this machine cannot keep up, so the fight stays smooth. */
  watch(dt: number): void {
    this.slow = dt > 1 / 42 && dt < 0.3 ? this.slow + dt : Math.max(0, this.slow - dt * 0.5);
    if (this.slow < 4 || !this.quality) return;
    this.slow = 0;
    this.quality--;
    this.resize();
  }
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number): void {
    if (camera.aspect !== this.aspect) {
      camera.aspect = this.aspect;
      camera.updateProjectionMatrix();
    }
    [this.pass.scene, this.pass.camera] = [scene, camera];
    this.finish.uniforms.uTime!.value = Math.floor(time * 24) % 1000;
    this.composer.render();
  }
  /** Build every program a scene needs, off to the side. Settles when it can be drawn without a wait. */
  async compile(scene: THREE.Scene, camera: THREE.PerspectiveCamera): Promise<void> {
    const was = this.gl.getRenderTarget();
    // Programs depend on where they will be drawn
    this.gl.setRenderTarget(this.composer.readBuffer);
    const left = this.gl.compile(scene, camera);
    this.gl.setRenderTarget(was);
    // Three's own wait trips over a material that is thrown away in the meantime, as when a film is skipped
    const pending = () => [...left].some((m) => (this.gl.properties.get(m) as { currentProgram?: { isReady: () => boolean } }).currentProgram?.isReady() === false);
    while (pending()) await new Promise((go) => setTimeout(go, 12));
  }
  /** Have the graphics card get ready for these before anyone needs them, without holding up a frame. */
  ready(things: THREE.Object3D[]): void {
    const scene = new THREE.Scene();
    scene.add(...things);
    void this.compile(scene, new THREE.PerspectiveCamera());
  }
}

/** Key light with crisp shadows, coloured fill for the shadow side. */
export class Lights {
  readonly root = new THREE.Group();
  readonly sun = new THREE.DirectionalLight('#fff4e0', 2.15);
  readonly fill = new THREE.HemisphereLight('#a8b8ff', '#5a3a6a', 1.25);
  constructor(reach = 900) {
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 1.5;
    this.root.add(this.sun, this.sun.target, this.fill);
    this.reach(reach);
    this.aim(0, 0);
  }
  reach(r: number): void {
    Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 4200 });
    this.sun.shadow.camera.updateProjectionMatrix();
  }
  private dir = new THREE.Vector3(-0.45, 1, 0.5).normalize();
  set(sun: string, k: number, sky: string, ground: string, fill: number, dir: [number, number, number] = [-0.45, 1, 0.5]): void {
    this.sun.color.set(sun);
    this.sun.intensity = k;
    this.fill.color.set(sky);
    this.fill.groundColor.set(ground);
    this.fill.intensity = fill;
    this.dir.set(...dir).normalize();
  }
  /** Keep the shadow map over the action, moved in whole texels so edges do not crawl. */
  aim(x: number, z: number): void {
    const step = (this.sun.shadow.camera.right * 2) / 2048;
    const [sx, sz] = [Math.round(x / step) * step, Math.round(z / step) * step];
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.copy(this.dir).multiplyScalar(1900).add(this.sun.target.position);
  }
}
