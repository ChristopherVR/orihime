import * as THREE from 'three';
import { dice, glowSprite } from './toon.ts';

/** Suns and worlds for the film sets: painted by shaders in flat anime tones, but alive. */

export const NOISE = /* glsl */ `
  float hash1(float p) { p = fract(p * 0.1031); p *= p + 33.33; return fract(p * (p + p)); }
  float hash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return noise(p) * 0.53 + noise(p * 2.03 + 7.1) * 0.27 + noise(p * 4.1 + 3.7) * 0.13 + noise(p * 8.3 + 1.9) * 0.07; }
  /** A painted edge: hard, but one pixel soft. */
  float edge(float at, float x) { float w = fwidth(x) + 0.0001; return smoothstep(at - w, at + w, x); }`;

const BALL = /* glsl */ `
  varying vec3 vP, vN, vEye;
  void main() {
    vP = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vEye = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

const FACE = /* glsl */ `
  uniform float uTime, uHeat; uniform vec3 uDeep, uMid, uHot, uCore; varying vec3 vP, vN, vEye;
  ${NOISE}
  void main() {
    float mu = max(0.0, dot(normalize(vN), normalize(vEye)));
    // Slow boiling: one noise pushes another around.
    float push = fbm(vP * 2.6 + uTime * 0.03);
    float boil = fbm(vP * 6.5 + push * 2.6 - uTime * 0.05);
    float veins = 1.0 - abs(fbm(vP * 4.2 - push * 1.9 + uTime * 0.02) * 2.0 - 1.0);
    float v = boil * 0.95 + mu * 0.24 + (uHeat - 1.0) * 0.45;
    vec3 c = mix(uDeep, uMid, edge(0.48, v));
    c = mix(c, uHot, edge(0.66, v));
    c = mix(c, uCore, edge(0.83, v));
    c = mix(c, uCore * 1.12, edge(0.955, veins) * edge(0.6, v) * 0.8);
    // Sunspots in small families, each with a paler collar.
    float spot = noise(vP * 5.3 + 11.0) * 0.8 + boil * 0.2;
    c = mix(c, uDeep, edge(0.775, spot) * 0.75);
    c = mix(c, uDeep * 0.22, edge(0.81, spot));
    // A thin burning rim, so the edge never looks cut out of paper.
    c = mix(c, uHot * 1.35, smoothstep(0.3, 0.0, mu) * 0.75);
    gl_FragColor = vec4(c * (0.55 + 0.45 * uHeat), 1.0);
  }`;

/** Drawn on a card that always faces the eye and is sized so that 1 is exactly the sun's visible edge. */
const CORONA_VERT = /* glsl */ `
  uniform float uR, uReach; varying vec2 vQ; varying vec3 vRight, vUp;
  void main() {
    vec4 mid = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float r = uR * length(modelViewMatrix[0].xyz);
    float d = max(length(mid.xyz), r * 1.02);
    vec3 n = -mid.xyz / d;
    vRight = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    vUp = cross(n, vRight);
    vQ = position.xy * 2.0 * uReach;
    mid.xyz += (vRight * vQ.x + vUp * vQ.y) * r * d / sqrt(d * d - r * r);
    gl_Position = projectionMatrix * mid;
  }`;
const CORONA = /* glsl */ `
  uniform float uTime, uHeat, uCover, uReach; uniform vec3 uMid, uHot, uCore, uPole; varying vec2 vQ; varying vec3 vRight, vUp;
  ${NOISE}
  void main() {
    float r = length(vQ);
    vec2 a = vQ / max(r, 0.001);
    float out1 = max(0.0, r - 1.0);
    float ray = fbm(vec3(a * 2.6, uTime * 0.03));
    float fine = fbm(vec3(a * 13.0, r * 0.7 - uTime * 0.05));
    float glow = exp(-out1 * mix(7.5, 1.5, smoothstep(0.3, 0.75, ray))) * (0.65 + 0.7 * fine);
    glow = mix(glow, floor(glow * 5.0 + 0.5) / 5.0, 0.3);
    vec3 c = mix(uMid * 0.7, uHot, smoothstep(0.15, 0.95, glow)) * glow * 0.75;
    // Tongues of flame along the edge, cut hard like cel paint.
    float lick = fbm(vec3(a * 6.0 + out1 * 1.4, uTime * 0.12 - out1 * 0.9));
    float tall = 0.02 + 0.32 * pow(smoothstep(0.38, 0.85, lick), 1.5);
    c = mix(c, uMid * 1.25, 1.0 - edge(tall, out1));
    c = mix(c, uCore * 1.2, 1.0 - edge(tall * 0.42, out1));
    // Whatever is behind the shroud stops shining.
    float off = acos(clamp(dot(normalize(vRight * a.x + vUp * a.y), uPole), -1.0, 1.0));
    c *= mix(vec3(1.0), vec3(0.11, 0.035, 0.05), smoothstep(uCover + 0.12, uCover - 0.45, off));
    gl_FragColor = vec4(c * uHeat * smoothstep(uReach, uReach * 0.45, r), 1.0);
  }`;

/** The Pall: warp threads reach out from one pole, and weft closes up the cloth behind them. */
const PALL = /* glsl */ `
  uniform float uTime, uCover; uniform vec3 uMid, uHot, uCloth, uSheen; varying vec3 vP, vN, vEye;
  ${NOISE}
  void main() {
    const float WARP = 132.0, WEFT = 27.0;
    float th = acos(clamp(vP.y, -1.0, 1.0));
    float ring = max(0.03, sin(th));
    float slack = noise(vP * 5.0) - 0.5;
    float x = (atan(vP.z, vP.x) / 6.2831853 + 0.5) * WARP + slack * 1.3;
    float y = th * WEFT + slack * 0.9;
    float id = mod(floor(x), WARP), row = floor(y);
    float px = length(fwidth(vP));
    float wx = px * WARP / (6.2831853 * ring), wy = px * WEFT;
    // How far in from the ragged front we are, 0 at the front to 1 in finished cloth.
    float front = uCover + (noise(vP * 2.4 + 4.0) - 0.5) * 0.5;
    float done = smoothstep(front, front - 0.95, th);
    float reach = uCover + pow(hash1(id + 3.0), 2.0) * 0.75 - 0.12;
    float half1 = clamp(0.0085 * WARP / (6.2831853 * ring) * (0.7 + 0.8 * hash1(id * 7.7)), 0.0, 0.5);
    half1 = mix(half1, 0.53, done * done);
    float half2 = mix(0.1, 0.53, done * done);
    float fx = abs(fract(x) - 0.5), fy = abs(fract(y) - 0.5);
    float warp = (1.0 - smoothstep(half1 - wx, half1 + wx, fx)) * (1.0 - edge(reach, th));
    float weft = (1.0 - smoothstep(half2 - wy, half2 + wy, fy)) * step(hash3(vec3(row, floor(id / 9.0), 1.0)) * 0.75, done * 1.15);
    // Too far away to see threads: the same amount of cloth as an even tone.
    float far = smoothstep(0.25, 0.9, wx);
    float a = mix(max(warp, weft), min(1.0, half1 * 2.0) * (1.0 - edge(reach, th)), far);
    // Over and under, one tone each, with a hard light on the crown of every thread.
    float over = mod(id + row, 2.0);
    float round1 = mix(1.0 - fy / max(half2, 0.01), 1.0 - fx / max(half1, 0.01), step(weft, warp * (0.4 + over)));
    float lit = mix(step(0.45, round1) * (0.55 + 0.45 * over), 0.45, far);
    vec3 c = uCloth * (0.55 + 0.9 * lit);
    float rim = 1.0 - max(0.0, dot(normalize(vN), normalize(vEye)));
    c += uSheen * (smoothstep(0.55, 1.0, rim) * 0.55 + 0.1 * lit * fbm(vP * 3.0));
    // Heat bleeding round thin threads, and through holes in the finished cloth.
    c += uMid * (1.0 - done) * (0.1 + 0.5 * (1.0 - smoothstep(0.0, 0.5, round1)) * (1.0 - far));
    float hole = fbm(vP * 9.0 + 2.0) * 0.75 + noise(vP * 46.0) * 0.25;
    float leak = smoothstep(0.6, 0.74, hole) * (0.75 + 0.25 * sin(uTime * 1.7 + hole * 40.0));
    c += mix(uMid, uHot, leak) * leak * done * 1.1;
    gl_FragColor = vec4(c, a);
  }`;

const tint = (hex: string, k = 1) => ({ value: new THREE.Color(hex).multiplyScalar(k) });
export interface SunLook {
  deep: string;
  mid: string;
  hot: string;
  core: string;
  cloth: string;
  sheen: string;
}
const GOLD: SunLook = { deep: '#c2300f', mid: '#f5701a', hot: '#ffab33', core: '#ffe795', cloth: '#2a1238', sheen: '#8a4ad0' };

export class Sun {
  readonly root = new THREE.Group();
  private readonly time = { value: 0 };
  private readonly heat = { value: 1 };
  private readonly cover = { value: 0 };
  private readonly pole: THREE.Vector3;
  private readonly poleSeen = { value: new THREE.Vector3() };
  private readonly leaders: { tube: THREE.Mesh; needle: THREE.Group; path: THREE.CatmullRomCurve3; more: number; pace: number }[] = [];

  /** `pole` is where the shroud starts; `needles` is how many weavers are seen leading it. */
  constructor(r: number, o: { pole?: [number, number, number]; needles?: number; look?: Partial<SunLook>; reach?: number } = {}) {
    const l = { ...GOLD, ...o.look };
    this.pole = new THREE.Vector3(...(o.pole ?? [-0.7, 0.6, 0.3])).normalize();
    const shared = { uTime: this.time, uHeat: this.heat, uCover: this.cover, uMid: tint(l.mid), uHot: tint(l.hot), uCore: tint(l.core, 1.06), uDeep: tint(l.deep) };
    const face = new THREE.Mesh(new THREE.SphereGeometry(r, 72, 48), new THREE.ShaderMaterial({ vertexShader: BALL, fragmentShader: FACE, uniforms: shared }));
    const reach = o.reach ?? 3.2;
    const corona = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      vertexShader: CORONA_VERT, fragmentShader: CORONA, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...shared, uR: { value: r }, uReach: { value: reach }, uPole: this.poleSeen },
    }));
    corona.frustumCulled = false;
    corona.onBeforeRender = (_r, _s, cam) => void this.poleSeen.value.copy(this.pole).transformDirection(this.root.matrixWorld).transformDirection(cam.matrixWorldInverse);
    const cloth = new THREE.Group();
    cloth.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.pole);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(r * 1.035, 72, 48), new THREE.ShaderMaterial({
      vertexShader: BALL, fragmentShader: PALL, transparent: true, depthWrite: false, uniforms: { ...shared, uCloth: tint(l.cloth), uSheen: tint(l.sheen) },
    }));
    shell.renderOrder = 1;
    cloth.add(shell);
    this.root.add(face, corona, cloth);

    const d = dice(17);
    const [dark, light] = [new THREE.MeshBasicMaterial({ color: new THREE.Color(l.cloth).multiplyScalar(0.5) }), new THREE.MeshBasicMaterial({ color: new THREE.Color(l.sheen).lerp(new THREE.Color('#ffffff'), 0.45).multiplyScalar(1.8) })];
    const n = o.needles ?? 0;
    for (let i = 0; i < n; i++) {
      const [turn, bend] = [((i + d() * 0.7) / n) * Math.PI * 2, (d() - 0.5) * 0.5];
      const path = new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, k) => {
        const th = 0.15 + (k / 15) * (Math.PI - 0.4);
        return new THREE.Vector3().setFromSphericalCoords(r * (1.05 + 0.012 * Math.sin(k + i)), th, turn + bend * th);
      }));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(path, 120, r * 0.0055, 5), dark);
      const needle = new THREE.Group();
      needle.add(
        new THREE.Mesh(new THREE.OctahedronGeometry(1).scale(r * 0.009, r * 0.009, r * 0.05), dark),
        new THREE.Mesh(new THREE.OctahedronGeometry(1).scale(r * 0.005, r * 0.005, r * 0.022).translate(0, 0, r * 0.042), light),
        new THREE.Mesh(new THREE.TorusGeometry(r * 0.014, r * 0.0025, 5, 16), light),
      );
      const spark = glowSprite(l.sheen, r * 0.16, 1.1);
      needle.add(spark);
      cloth.add(tube, needle);
      this.leaders.push({ tube, needle, path, more: 0.1 + d() * 0.55, pace: d() * 6 });
    }
    this.set(0, 0);
  }

  /** `cover` is how far the shroud has spread from its pole, in radians: 0 none, pi all of it. */
  set(t: number, cover: number, heat = 1): void {
    [this.time.value, this.cover.value, this.heat.value] = [t, cover, heat];
    for (const q of this.leaders) {
      const u = Math.min(0.99, Math.max(0, (cover + q.more + Math.sin(t * 0.9 + q.pace) * 0.02 - 0.15) / (Math.PI - 0.4)));
      q.tube.visible = q.needle.visible = cover > 0.02;
      (q.tube.geometry as THREE.BufferGeometry).setDrawRange(0, Math.floor(u * 120) * 30);
      const at = q.path.getPointAt(Math.floor(u * 120) / 120);
      q.needle.position.copy(at);
      // Object3D.lookAt works in world space, so turn it by hand inside the tilted cloth.
      q.needle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), q.path.getTangentAt(u));
    }
  }
}

const WORLD = /* glsl */ `
  uniform float uTime, uIce, uLamps; uniform vec3 uSun; varying vec3 vP, vN, vEye;
  ${NOISE}
  void main() {
    float land = fbm(vP * 2.3 + 5.2) + (noise(vP * 14.0) - 0.5) * 0.06;
    float hill = fbm(vP * 7.0 + 1.0);
    float shore = edge(0.53, land);
    vec3 sea = mix(vec3(0.012, 0.07, 0.2), vec3(0.03, 0.17, 0.33), edge(0.46, land));
    vec3 ground = mix(vec3(0.12, 0.17, 0.09), vec3(0.3, 0.24, 0.13), edge(0.5, hill));
    vec3 c = mix(sea, ground, shore);
    // Ice walks in from the poles; pack ice breaks up ahead of it.
    float cold = abs(vP.y) + (fbm(vP * 4.0 + 9.0) - 0.5) * 0.75 + shore * 0.06;
    float line = 1.0 - uIce;
    float crack = 1.0 - abs(fbm(vP * 9.0) * 2.0 - 1.0);
    float floe = edge(0.52, noise(vP * 38.0)) * (1.0 - shore);
    float ice = max(edge(line, cold), edge(line - 0.12, cold) * floe);
    vec3 snow = mix(vec3(0.3, 0.44, 0.64), vec3(0.5, 0.64, 0.8), edge(0.47, hill + shore * 0.05));
    snow = mix(snow, vec3(0.12, 0.27, 0.5), edge(0.95, crack) * (1.0 - shore) * 0.8);
    c = mix(c, snow, ice);
    float cloud = fbm(vec3(vP.x * 3.0, vP.y * 7.0, vP.z * 3.0) + fbm(vP * 3.0) * 2.0 + uTime * 0.012);
    c = mix(c, vec3(0.62, 0.7, 0.82), edge(0.62, cloud) * 0.75);
    // Three tones of light, the way a cel would be painted.
    float l = dot(vP, uSun) + (hill - 0.5) * 0.1;
    float day = edge(-0.02, l) * 0.42 + edge(0.22, l) * 0.58;
    vec3 night = c * vec3(0.045, 0.06, 0.14) + vec3(0.003, 0.005, 0.016);
    // City lamps, in clusters, going out one by one.
    vec3 cell = floor(vP * 85.0);
    float town = smoothstep(0.5, 0.68, noise(vP * 8.0 + 3.0)) * shore;
    float lamp = step(1.0 - town * 0.5, hash3(cell)) * step(hash3(cell + 40.0), uLamps);
    lamp *= 1.0 - smoothstep(0.25, 0.5, length(fract(vP * 85.0) - 0.5));
    night += vec3(2.0, 1.15, 0.4) * lamp;
    c = mix(night, c * vec3(1.05, 0.98, 0.92), day);
    float rim = 1.0 - max(0.0, dot(normalize(vN), normalize(vEye)));
    c += vec3(0.22, 0.5, 1.0) * pow(rim, 3.0) * (0.12 + 0.9 * smoothstep(-0.3, 0.5, l));
    gl_FragColor = vec4(c, 1.0);
  }`;
const AIR = /* glsl */ `
  uniform vec3 uSun; varying vec3 vP, vN, vEye;
  void main() {
    float d = max(0.0, -dot(normalize(vN), normalize(vEye)));
    gl_FragColor = vec4(vec3(0.2, 0.48, 1.0) * pow(smoothstep(0.0, 0.4, d), 2.0) * (0.1 + 0.9 * smoothstep(-0.5, 0.6, dot(vP, uSun))), 1.0);
  }`;

/** Earth, freezing. `set(t, ice, lamps)`: ice 0..1 from the poles, and how many cities still have light. */
export class Earth {
  readonly root = new THREE.Group();
  private readonly u = { uTime: { value: 0 }, uIce: { value: 0 }, uLamps: { value: 1 }, uSun: { value: new THREE.Vector3() } };
  constructor(r: number, sun: [number, number, number]) {
    this.u.uSun.value.set(...sun).normalize();
    this.root.add(
      new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), new THREE.ShaderMaterial({ vertexShader: BALL, fragmentShader: WORLD, uniforms: this.u })),
      new THREE.Mesh(new THREE.SphereGeometry(r * 1.07, 72, 48), new THREE.ShaderMaterial({ vertexShader: BALL, fragmentShader: AIR, uniforms: this.u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })),
    );
  }
  set(t: number, ice: number, lamps: number): void {
    [this.u.uTime.value, this.u.uIce.value, this.u.uLamps.value] = [t, ice, lamps];
  }
}

/**
 * A picture of a sun or a world, retaken a few times a second. Their surfaces are costly to work out, and in a
 * fight they are small, slow and never looked at for long.
 */
export class Portrait extends THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  private readonly shot: THREE.WebGLRenderTarget;
  private readonly studio = new THREE.Scene();
  private readonly eye = new THREE.PerspectiveCamera(12, 1, 1, 1e5);
  private wait = 0;
  private readonly every: number;
  /** `size` is how wide the picture is in the world, `pixels` how fine; it is retaken every `every` frames. */
  constructor(subject: THREE.Object3D, size: number, pixels: number, every = 14) {
    const shot = new THREE.WebGLRenderTarget(pixels, pixels, { type: THREE.HalfFloatType, samples: 4 });
    // Light that adds to what is behind it must leave the picture see-through.
    subject.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m?.blending === THREE.AdditiveBlending) Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    });
    super(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
      map: shot.texture, transparent: true, depthWrite: false, fog: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    this.shot = shot;
    this.every = every;
    this.studio.add(subject);
    this.eye.position.z = size / 2 / Math.tan((6 * Math.PI) / 180);
    this.frustumCulled = false;
    this.renderOrder = -1;
  }

  override onBeforeRender = (gl: THREE.WebGLRenderer, _s: THREE.Scene, cam: THREE.Camera): void => {
    if (this.wait-- > 0) return;
    this.wait = this.every;
    const far = this.eye.position.length();
    this.eye.quaternion.setFromRotationMatrix(cam.matrixWorld);
    this.eye.position.set(0, 0, far).applyQuaternion(this.eye.quaternion);
    const [target, clear, alpha, shadows] = [gl.getRenderTarget(), gl.getClearColor(new THREE.Color()), gl.getClearAlpha(), gl.shadowMap.autoUpdate];
    gl.shadowMap.autoUpdate = false;
    gl.setClearColor(0, 0);
    gl.setRenderTarget(this.shot);
    gl.clear();
    gl.render(this.studio, this.eye);
    gl.setRenderTarget(target);
    gl.setClearColor(clear, alpha);
    gl.shadowMap.autoUpdate = shadows;
  };

  dispose(): void {
    this.shot.dispose();
    for (const o of [this as THREE.Object3D, this.studio]) o.traverse((q) => { if (q instanceof THREE.Mesh) { q.geometry.dispose(); (q.material as THREE.Material).dispose(); } });
  }
}
