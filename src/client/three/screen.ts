import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { touchy, AdaptiveResolution, displayInfo, drawSize, onVideoChange, PresentClock, video, type Video } from '../video.ts';
import { Fsr } from './fsr.ts';
import { Interpolator } from './interpolate.ts';
import { traceShader } from './trace.ts';

/** Last step to the screen: tone, a breath of film grain, vignette, and the punch of a big hit. */
const FINISH = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uPunch: { value: 0 },
    uFade: { value: 0 },
    uSize: { value: new THREE.Vector2(1, 1) },
    uShade: { value: new THREE.Color('#2a1a5a') },
    uSun: { value: new THREE.Color('#ffd8a8') },
    uGrade: { value: 0.1 },
    uBlack: { value: 0 },
    uGrain: { value: 1 },
    uVignette: { value: 1 },
    uFringe: { value: 1 },
    uBrightness: { value: 1 },
    uPalette: { value: 0 },
    uTrace: { value: 0 },
    uDepth: { value: null as THREE.DepthTexture | null },
    uLens: { value: new THREE.Vector4() },
    uLightDir: { value: new THREE.Vector3() },
    uUp: { value: new THREE.Vector3() },
    /** Film only: focus lines (strength, centre, ink), an ink flash (0 none, 1 negative, 2 paper), a bad video link, light falling across the lens. */
    uLines: { value: 0 },
    uFocus: { value: new THREE.Vector2(0.5, 0.5) },
    uInk: { value: 0 },
    uHit: { value: 0 },
    uComm: { value: 0 },
    uPara: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uPunch, uFade, uGrade, uBlack, uLines, uInk, uHit, uComm, uPara; uniform vec2 uSize, uFocus; uniform vec3 uShade, uSun; varying vec2 vUv;
    uniform float uGrain,uVignette,uFringe,uBrightness;
    uniform int uPalette;
    ${traceShader}
    float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    void main() {
      vec2 d = vUv - 0.5;
      vec2 at = vUv;
      if (uComm > 0.0) at.x += (step(0.985, hash(vec2(floor(vUv.y * 60.0), uTime))) * 0.03 + 0.0016 * sin(vUv.y * 240.0)) * uComm;
      vec2 off = d * (0.0012 + uPunch * 0.012)*uFringe;
      vec3 c = vec3(texture2D(tDiffuse, at + off).r, texture2D(tDiffuse, at).g, texture2D(tDiffuse, at - off).b);
      c=lighting(c,at);
      // Roll highlights off instead of clipping them.
      c = mix(c, 1.0 - exp(-c * 1.35), smoothstep(0.55, 1.6, max(c.r, max(c.g, c.b))));
      c = srgb(c);
      float l = dot(c, vec3(0.3, 0.59, 0.11));
      c = mix(c, c * mix(uShade * 1.9 + 0.35, vec3(1.0), smoothstep(0.0, 0.55, l)), uGrade * 2.0);
      c += (uSun - 0.5) * uGrade * smoothstep(0.55, 1.0, l) * 0.35;
      c *= 1.0 - smoothstep(0.38, 0.95, length(d * vec2(1.05, 1.0))) * 0.55*uVignette;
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
      c += (hash(vUv * uSize * 0.7 + uTime) - 0.5) * 0.012*uGrain;
      c = mix(c, vec3(l * 0.55, l * 0.5, l * 0.68), uFade);
      // Redistribute colour differences into the other channels. Preserve greys.
      if(uPalette==1)c.gb+=vec2(.37,-.41)*(c.r-c.g);
      if(uPalette==2)c.rb+=vec2(-.22,.48)*(c.g-c.r);
      if(uPalette==3)c.rg+=vec2(.44,-.18)*(c.b-c.g);
      gl_FragColor = vec4(c * uBrightness * (1.0 - uBlack), 1.0);
    }`,
};

export class Screen {
  readonly gl: THREE.WebGLRenderer;
  readonly finish: ShaderPass;
  private target: THREE.WebGLRenderTarget;
  private readonly bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.55, 0.92);
  private readonly fsr = new Fsr();
  private readonly frames2x = new Interpolator();
  private readonly clock = new PresentClock();
  private readonly keyLights = new WeakMap<THREE.Scene, THREE.DirectionalLight>();
  private readonly counter = document.createElement('output');
  private readonly maxSize: number;
  private live = false;
  private canDraw = true;
  /** The world or a reconstructed frame reached the canvas on this refresh. */
  painted = false;
  private looking = false;
  private since = 0;
  private created = 0;
  private presented = 0;
  private exposure = 1;
  private readonly adaptive = new AdaptiveResolution();
  private film = false;
  get quality(): number {
    return this.film ? 2 : this.adaptive.quality;
  }

  constructor(host: HTMLElement) {
    this.gl = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.NoToneMapping;
    const ctx = this.gl.getContext() as WebGL2RenderingContext;
    const debug = ctx.getExtension('WEBGL_debug_renderer_info');
    const name = String(ctx.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : ctx.RENDERER));
    displayInfo.adapter = name.replace(/^ANGLE \([^,]+, /, '').split(/ Direct3D|, Vulkan|, OpenGL| \(0x/)[0]!;
    displayInfo.hdr = !!ctx.getExtension('EXT_color_buffer_float');
    const counts = ctx.getInternalformatParameter(ctx.RENDERBUFFER, displayInfo.hdr ? ctx.RGBA16F : ctx.RGBA8, ctx.SAMPLES) as Int32Array;
    displayInfo.samples = [0, ...[2, 4].filter((n) => counts.includes(n))];
    this.maxSize = Math.min(this.gl.capabilities.maxTextureSize, ctx.getParameter(ctx.MAX_RENDERBUFFER_SIZE));
    displayInfo.maxShadow = Math.min(4096, this.maxSize);
    this.target = this.makeTarget();
    this.finish = new ShaderPass(FINISH);
    this.finish.material.depthTest = this.finish.material.depthWrite = false;
    this.counter.className = 'fps-counter';
    this.counter.setAttribute('aria-live', 'off');
    host.append(this.gl.domElement);
    document.body.append(this.counter);
    onVideoChange((old) => this.apply(old));
    this.apply();
    addEventListener('resize', () => this.resize());
    this.gl.domElement.addEventListener('webglcontextrestored', () => this.apply());
  }
  private makeTarget() {
    const samples = Math.max(...displayInfo.samples.filter((n) => n <= video.samples));
    const target = new THREE.WebGLRenderTarget(1, 1, { type: displayInfo.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, samples });
    if (video.trace !== 'off') target.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    return target;
  }
  private apply(old?: Video) {
    const reset = old && (old.samples !== video.samples || (old.trace === 'off') !== (video.trace === 'off'));
    if (reset) {
      this.target.dispose();
      this.target = this.makeTarget();
    }
    if (!video.generation && old?.generation) this.frames2x.release();
    if (video.scaling !== 'fsr' && old?.scaling === 'fsr') this.fsr.release();
    this.gl.shadowMap.enabled = video.shadows !== 0;
    const u = this.finish.uniforms;
    u.uGrain!.value = video.grain / 100;
    u.uFringe!.value = Number(video.fringe);
    u.uVignette!.value = Number(video.vignette);
    u.uBrightness!.value = video.brightness / 100;
    u.uPalette!.value = ['original', 'protan', 'deutan', 'tritan'].indexOf(video.color);
    u.uDepth!.value = this.target.depthTexture;
    this.glow(this.exposure);
    this.counter.hidden = video.performance === 'off' || !this.live;
    if (!old || reset || old.scale !== video.scale || old.scaling !== video.scaling || old.fsr !== video.fsr || old.limit !== video.limit) {
      this.adaptive.reset();
      this.resize();
    }
    this.bloom.enabled = video.bloom > 0 && this.quality > 0 && displayInfo.hdr;
  }
  /** Pale floors bounce enough light already; full bloom there hides the players. */
  glow(k: number): void {
    this.exposure = k;
    this.bloom.strength = (0.55 * k * video.bloom) / 100;
  }
  get aspect(): number {
    return innerWidth / Math.max(1, innerHeight);
  }
  get sourceRatio(): number {
    return this.target.height / Math.max(1, innerHeight);
  }
  resize(): void {
    const native = Math.min(touchy ? 1.5 : 2, devicePixelRatio || 1);
    const { width, height, ratio, sw, sh } = drawSize(video, innerWidth, innerHeight, native, this.quality, this.maxSize);
    Object.assign(displayInfo, { width, height, sw, sh });
    // Only the 3D buffers are resized below display resolution. The final target
    // and the separate DOM subtitles, menus and HUD keep the full display grid.
    if (this.gl.getPixelRatio() !== ratio) this.gl.setPixelRatio(ratio);
    if (this.gl.domElement.width !== width || this.gl.domElement.height !== height) this.gl.setSize(innerWidth, innerHeight);
    this.target.setSize(sw, sh);
    this.bloom.setSize(sw, sh);
    this.bloom.enabled = video.bloom > 0 && this.quality > 0 && displayInfo.hdr;
    (this.finish.uniforms.uSize!.value as THREE.Vector2).set(innerWidth, innerHeight);
    this.adaptive.clearWindow();
    this.frames2x.reset();
    this.clock.reset();
  }
  /** Take every film effect off the lens. */
  plain(): void {
    for (const k of ['uLines', 'uHit', 'uComm', 'uPara']) this.finish.uniforms[k]!.value = 0;
  }

  /** Called once per animation frame. Preview tools drawing individual frames
   * outside the main loop default to an unthrottled, uninterpolated render. */
  beginFrame(now: number, playing: boolean, live: boolean, film = false): void {
    this.painted = false;
    if (this.live !== live || this.looking !== playing || this.film !== film) {
      // Auto keeps full resolution from rehearsal through the last shot.
      // Preserve the last gameplay level so the battle can resume at once.
      const previous = this.quality;
      this.film = film;
      if (video.scaling === 'adaptive' && previous !== this.quality) this.resize();
      this.clock.reset();
      this.frames2x.reset();
      this.counter.textContent = '';
      this.since = now;
      this.presented = this.created = 0;
      this.adaptive.clearWindow();
    }
    this.live = live;
    this.looking = playing;
    this.canDraw = !live || this.clock.due(now, video.limit);
    this.counter.hidden = !live || video.performance === 'off';
    if (this.since && now - this.since < 750) return;
    const k = 1000 / Math.max(1, now - this.since);
    // Count frames when they reach the display. A real frame queued for the next
    // refresh may be discarded on a cut, or fall in the next sampling window.
    const fps = Math.round(this.presented * k);
    const generated = Math.round(this.created * k);
    const rendered = fps - generated;
    Object.assign(displayInfo, { fps, generated, rendered });
    this.presented = this.created = 0;
    this.since = now;
    if (this.counter.hidden) return;
    const extra =
      video.performance === 'detailed'
        ? `  ·  ${rendered} rendered  ·  ${generated} generated  ·  ${this.target.width} × ${this.target.height}`
        : '';
    this.counter.textContent = fps ? fps + ' FPS' + extra : '';
  }
  watch(dt: number): void {
    if (!this.film && video.scaling === 'adaptive' && this.adaptive.sample(dt, video.limit)) this.resize();
  }
  private light(scene: THREE.Scene): THREE.DirectionalLight | undefined {
    let sun = this.keyLights.get(scene);
    if (!sun) {
      scene.traverse((o) => {
        if (!sun && o instanceof THREE.DirectionalLight) sun = o;
      });
      if (sun) this.keyLights.set(scene, sun);
    }
    if (sun) {
      const shadow = sun.shadow;
      const size = Math.min(video.shadows, displayInfo.maxShadow);
      if ((size && shadow.mapSize.x !== size) || (!size && shadow.map)) {
        shadow.dispose();
        shadow.map = null;
        if (size) shadow.mapSize.set(size, size);
      }
      shadow.radius = video.softness === 'sharp' ? 0.12 : video.softness === 'soft' ? 1 : 2.65;
    }
    return sun;
  }
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number): void {
    if (camera.aspect !== this.aspect) {
      camera.aspect = this.aspect;
      camera.updateProjectionMatrix();
    }
    if (!this.canDraw) return;
    const gl = this.gl,
      u = this.finish.uniforms;
    this.painted = true;
    this.presented++;
    const interpolate = this.live && video.generation && u.uHit!.value < 0.5 && u.uBlack!.value < 0.82;
    if (!interpolate) this.frames2x.reset();
    const output = interpolate ? this.frames2x.begin(gl, scene, camera, time) : null;
    if (interpolate && !output) return;
    const sun = this.light(scene);
    gl.setRenderTarget(this.target);
    gl.render(scene, camera);
    if (this.bloom.enabled) this.bloom.render(gl, this.target, this.target, 0, false);
    u.uTime!.value = (time * 24) % 1000;
    u.uTrace!.value = 0;
    if (this.target.depthTexture && sun && sun.castShadow) {
      const m = camera.projectionMatrix.elements;
      u.uTrace!.value = video.trace === 'reflections' ? 2 : 1;
      u.uLens!.value.set(m[0], m[5], m[10], m[14]);
      u.uLightDir!.value.subVectors(sun.position, sun.target.position).transformDirection(camera.matrixWorldInverse);
      u.uUp!.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    }
    const upscale = video.scaling === 'fsr';
    if (upscale) this.fsr.input.setSize(this.target.width, this.target.height);
    this.finish.renderToScreen = !upscale && !output;
    this.finish.render(gl, upscale ? this.fsr.input : (output ?? this.target), this.target, 0, false);
    if (upscale) this.fsr.draw(gl, output, video.sharpness);
    if (interpolate && this.frames2x.present(gl)) this.created++;
  }
  /** Build every program a scene needs, off to the side. Settles when it can be drawn without a wait. */
  async compile(scene: THREE.Scene, camera: THREE.PerspectiveCamera, shadows = this.gl.shadowMap.enabled): Promise<void> {
    const was = this.gl.getRenderTarget();
    const previousShadows = this.gl.shadowMap.enabled;
    // A two-sided transparent material links separate front and back programs.
    // Capture both before the next frame changes the lights or current pass.
    type Program = { program?: WebGLProgram; isReady(): boolean };
    const pending = new Set<Program>();
    try {
      this.gl.shadowMap.enabled = shadows && video.shadows !== 0;
      this.gl.setRenderTarget(this.target);
      for (const material of this.gl.compile(scene, camera)) {
        const { programs } = this.gl.properties.get(material) as { programs?: Map<string,Program> };
        if (programs) for (const program of programs.values()) pending.add(program);
      }
    } finally {
      this.gl.shadowMap.enabled = previousShadows;
      this.gl.setRenderTarget(was);
    }
    while (pending.size && !this.gl.getContext().isContextLost()) {
      for (const p of pending) if (!p.program || p.isReady()) pending.delete(p);
      if (pending.size) await new Promise((go) => setTimeout(go, 12));
    }
  }
  /** Upload a prepared scene without presenting the rehearsal on screen. */
  upload(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.light(scene);
    const previous = this.gl.getRenderTarget();
    try {
      this.gl.setRenderTarget(this.target);
      this.gl.render(scene, camera);
    } finally {
      this.gl.setRenderTarget(previous);
    }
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
    this.sun.shadow.mapSize.setScalar(Math.min(video.shadows || 512, displayInfo.maxShadow));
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
    const step = (this.sun.shadow.camera.right * 2) / this.sun.shadow.mapSize.x;
    const [sx, sz] = [Math.round(x / step) * step, Math.round(z / step) * step];
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.copy(this.dir).multiplyScalar(1900).add(this.sun.target.position);
  }
}
