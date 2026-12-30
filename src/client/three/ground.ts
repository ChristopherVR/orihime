import * as THREE from 'three';
import type { Theme } from '../../sim/stages.ts';
import type { Shape } from '../../sim/zone.ts';
import { NOISE } from './heavens.ts';

/** Painted light on the floors, and the living world below their edges. */

/** Seconds, shared by everything here that moves. */
export const groundTime = { value: 0 };

/**
 * Noise that repeats, worked out once: the floors fill the screen, and phones cannot afford to
 * compute it for every pixel. Red is cloudy (16 cells across), green is plain (64 cells).
 */
let grainMap: THREE.DataTexture | null = null;
function grain(): THREE.DataTexture {
  if (grainMap) return grainMap;
  const n = 512;
  const data = new Uint16Array(n * n * 4);
  const layer = (cells: number, seed: number) => {
    const dots = Float32Array.from({ length: cells * cells }, (_, i) => { const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v); });
    const ease = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
      const [u, v] = [(x / n) * cells, (y / n) * cells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [ease(u - i), ease(v - j)];
      const at = (p: number, q: number) => dots[(q % cells) * cells + (p % cells)]!;
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const octaves = [layer(16, 1), layer(32, 2), layer(64, 3), layer(128, 4)];
  const plain = layer(64, 5);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    data[i] = THREE.DataUtils.toHalfFloat(octaves.reduce((sum, o, k) => sum + o(x, y) * 0.5 ** (k + 1), 0) / 0.9375);
    data[i + 1] = THREE.DataUtils.toHalfFloat(plain(x, y));
  }
  grainMap = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  grainMap.wrapS = grainMap.wrapT = THREE.RepeatWrapping;
  grainMap.magFilter = grainMap.minFilter = THREE.LinearFilter;
  grainMap.needsUpdate = true;
  return grainMap;
}
/** `drift` is cloudy and `speck` plain; `k` picks a different patch. */
const GRAIN = `${NOISE}
  uniform sampler2D uGrain;
  float drift(vec2 p, float k) { return texture2D(uGrain, p / 16.0 + k * vec2(0.37, 0.71)).r; }
  float speck(vec2 p, float k) { return texture2D(uGrain, p / 64.0 + k * vec2(0.37, 0.71)).g; }`;

interface Paint {
  /** Multiplied into the floor where the brush went twice, and where it went once. */
  low: string;
  high: string;
  /** Far from the middle of an arena, and in it. */
  dusk: string;
  pool: string;
  vein: string;
  /** How bright the veins burn (0: plain dark cracks), and how much of the floor they take. */
  burn: number;
  veins: number;
  /** Wind-blown lines, 0..1. */
  ripple: number;
}
const PAINTS: Partial<Record<Theme, Paint>> = {
  ice: { low: '#8fb4dc', high: '#dbe8f6', dusk: '#7f96cc', pool: '#fff4e4', vein: '#5ab8f0', burn: 0.35, veins: 0.045, ripple: 0.3 },
  mars: { low: '#c88a88', high: '#f4d8c0', dusk: '#a8749c', pool: '#fff0dc', vein: '#5a1c2c', burn: 0, veins: 0.03, ripple: 1 },
  forge: { low: '#a89cd0', high: '#e0d4f0', dusk: '#8478c0', pool: '#ffeee0', vein: '#c8401a', burn: 0.5, veins: 0.02, ripple: 0 },
  glass: { low: '#d8b4cc', high: '#fff2e0', dusk: '#b08cc4', pool: '#fff8e8', vein: '#ff9ae0', burn: 0.3, veins: 0.026, ripple: 1 },
  box: { low: '#d4a4b0', high: '#f0dcd8', dusk: '#8c5c94', pool: '#fff2dc', vein: '#5a1430', burn: 0, veins: 0, ripple: 0 },
  derelict: { low: '#8ca4c4', high: '#dce8f4', dusk: '#7c94c0', pool: '#f0fbff', vein: '#0c1420', burn: 0, veins: 0.03, ripple: 0 },
};

/** The cel floor, with big brush strokes, veins and a pool of light in each arena laid over its tiles. */
export function floorMaterial(theme: Theme, map: THREE.Texture, all: Shape[]): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({ map });
  const p = PAINTS[theme];
  if (!p) return mat;
  const tint = (hex: string, k = 1) => ({ value: new THREE.Color(hex).multiplyScalar(k) });
  // Rooms are lit from their middle: circles as they are, boxes by the ellipse inside them.
  const pools = all.map((s) => (s.kind === 'circle' ? new THREE.Vector4(s.x, s.y, s.r, s.r) : new THREE.Vector4((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.x1 - s.x0) * 0.62, (s.y1 - s.y0) * 0.62)))
    .filter((v) => Math.min(v.z, v.w) > 200).slice(0, 12);
  while (pools.length < 12) pools.push(new THREE.Vector4(1e6, 1e6, 1, 1));
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uT: groundTime, uGrain: { value: grain() }, uLow: tint(p.low), uHigh: tint(p.high), uDusk: tint(p.dusk), uPool: tint(p.pool), uVein: tint(p.vein, p.burn || 1),
      uHow: { value: new THREE.Vector3(p.burn, p.veins, p.ripple) }, uPools: { value: pools },
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uT; uniform vec3 uLow, uHigh, uDusk, uPool, uVein, uHow; uniform vec4 uPools[12]; varying vec2 vW;\n${GRAIN}`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        float big = drift(vW * 0.0034, 1.0);
        float fine = speck(vW * 0.021, 4.0);
        float brush = big + (fine - 0.5) * 0.09;
        vec3 wash = mix(uLow, uHigh, 0.35 * edge(0.44, brush) + 0.65 * edge(0.53, brush));
        float pool = 0.0;
        for (int i = 0; i < 12; i++) pool = max(pool, 1.0 - length((vW - uPools[i].xy) / uPools[i].zw));
        pool += (big - 0.5) * 0.22;
        wash *= mix(uDusk, uPool, 0.5 * edge(0.2, pool) + 0.2 * edge(0.42, pool) + 0.3 * smoothstep(0.0, 0.6, pool));
        if (uHow.z > 0.0) {
          float wind = sin(dot(vW, vec2(0.026, 0.085)) + big * 26.0 + fine * 1.6);
          wash *= 1.0 - 0.17 * uHow.z * edge(0.72, wind) * edge(0.42, speck(vW * 0.006, 9.0));
        }
        if (uHow.y > 0.0) {
          float vein = abs(drift(vW * 0.0052 + fine * 0.05, 7.0) - 0.5);
          float on = (1.0 - edge(uHow.y * 0.24, vein)) * edge(0.5, speck(vW * 0.0031, 12.0));
          if (uHow.x > 0.0) {
            float beat = 0.72 + 0.28 * sin(uT * 1.6 + big * 30.0);
            totalEmissiveRadiance += uVein * beat * (on + 0.22 * smoothstep(uHow.y * 1.5, 0.0, vein) * edge(0.5, speck(vW * 0.0031, 12.0)));
          } else wash = mix(wash, uVein, on * 0.7);
        }
        diffuseColor.rgb *= wash;`);
  };
  mat.customProgramCacheKey = () => `ground:${!!p}`;
  return mat;
}

/** Soft dark where walls meet the floor: a strip along the edge, fading inward. */
export function skirting(edge: { x: number; y: number; nx: number; ny: number }[], step: number, deep: number, color: string, k: number): THREE.Mesh {
  const pos: number[] = [];
  const a: number[] = [];
  for (const e of edge) {
    const [tx, ty] = [-e.ny * step * 0.56, e.nx * step * 0.56];
    const far = deep * (e.ny < -0.45 ? 1.5 : 0.8);
    const quad = [[tx, ty, 0], [-tx, -ty, 0], [-tx, -ty, 1], [tx, ty, 0], [-tx, -ty, 1], [tx, ty, 1]] as const;
    for (const [x, y, q] of quad) {
      pos.push(e.x + x - e.nx * far * q, 0.9, e.y + y - e.ny * far * q);
      a.push(1 - q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('dark', new THREE.Float32BufferAttribute(a, 1));
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: k } },
    vertexShader: 'attribute float dark; varying float vD; void main() { vD = dark; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying float vD; void main() { gl_FragColor = vec4(uC, vD * vD * uK); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
}

export type Sea = 'lava' | 'floe' | 'dunes' | 'weave';
const SEAS: Record<Sea, string> = {
  lava: /* glsl */ `
    float push = drift(p * 1.3, uT * 0.02);
    float crust = drift(p * 2.6 + push * 1.7 + uT * 0.012, uT * 0.03);
    float seam = abs(drift(p * 2.1 - push * 1.4, uT * 0.018) - 0.5);
    float heat = 0.62 - crust * 0.62 + smoothstep(0.075, 0.0, seam) * 0.42;
    c = mix(uC[0], uC[1], edge(0.3, heat));
    c = mix(c, uC[2], edge(0.41, heat));
    c = mix(c, uC[3] * 1.25, edge(0.55, heat));`,
  floe: /* glsl */ `
    // Plates of sea ice, adrift.
    vec2 q = p * 2.4 + vec2(uT * 0.006, 0.0), i = floor(q);
    float d1 = 9.0, d2 = 9.0, id = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      vec2 o = i + vec2(x, y);
      vec2 at = o + 0.5 + 0.38 * vec2(sin(hash3(vec3(o, 1.0)) * 6.28 + uT * 0.05), cos(hash3(vec3(o, 2.0)) * 6.28 + uT * 0.05));
      float d = length(q - at);
      if (d < d1) { d2 = d1; d1 = d; id = hash3(vec3(o, 3.0)); } else d2 = min(d2, d);
    }
    float gap = d2 - d1 + (speck(q * 7.0, 1.0) - 0.5) * 0.1;
    float swell = drift(p * 6.0, uT * 0.12);
    c = mix(uC[0], uC[1], edge(0.55, swell));
    float ice = edge(0.13 + id * 0.18, gap);
    c = mix(c, uC[2], edge(0.07 + id * 0.18, gap));
    c = mix(c, mix(uC[2], uC[3], 0.35 + 0.65 * edge(0.48, drift(q * 1.7, id * 9.0))), ice);`,
  dunes: /* glsl */ `
    float push = drift(p * 0.9, 1.0);
    float dune = drift(p * 1.5 + push, 3.0);
    float lee = drift(p * 1.5 + push + vec2(-0.05, -0.04), 3.0);
    float t = 0.5 + (dune - lee) * 7.0 + (dune - 0.5) * 0.9;
    c = mix(uC[0], uC[1], edge(0.4, t));
    c = mix(c, uC[2], edge(0.56, t));
    c = mix(c, uC[3], edge(0.74, t));
    c *= 1.0 - 0.1 * edge(0.6, sin(p.y * 90.0 + p.x * 24.0 + push * 40.0)) * edge(0.42, t);`,
  weave: /* glsl */ `
    vec2 q = p * 16.0 + (drift(p * 2.0, 1.0) - 0.5) * 1.5, f = abs(fract(q) - 0.5);
    float over = mod(floor(q.x) + floor(q.y), 2.0);
    float t = (over > 0.5 ? 1.0 - f.x * 1.6 : 1.0 - f.y * 1.6) * 0.7 + drift(p * 1.4, 2.0) * 0.5;
    c = mix(uC[0], uC[1], edge(0.55, t));
    c = mix(c, uC[2], edge(0.85, t));
    c = mix(c, uC[3], edge(1.05, t) * 0.6);`,
};

/** What lies below. It fades into the haze with distance, and patches of low cloud slide over it. */
export function sea(kind: Sea, colors: [string, string, string, string], mist: string, box: { x0: number; y0: number; x1: number; y1: number }, y: number): THREE.Group {
  const [w, d] = [box.x1 - box.x0 + 7000, box.y1 - box.y0 + 7000];
  const plane = (at: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate((box.x0 + box.x1) / 2, at, (box.y0 + box.y1) / 2);
  const vert = `varying vec2 vW;\n#include <fog_pars_vertex>\nvoid main() { vW = position.xz; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`;
  const uniforms = () => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: groundTime, uGrain: { value: grain() }, uC: { value: colors.map((c) => new THREE.Color(c)) }, uMist: { value: new THREE.Color(mist) } });
  const below = new THREE.Mesh(plane(y), new THREE.ShaderMaterial({
    fog: true, uniforms: uniforms(), vertexShader: vert,
    fragmentShader: `uniform float uT; uniform vec3 uC[4]; varying vec2 vW;\n#include <fog_pars_fragment>\n${GRAIN}\nvoid main() { vec2 p = vW * 0.0016; vec3 c;\n${SEAS[kind]}\ngl_FragColor = vec4(c, 1.0);\n#include <fog_fragment>\n}`,
  }));
  const haze = new THREE.Mesh(plane(y * 0.42), new THREE.ShaderMaterial({
    fog: true, transparent: true, depthWrite: false, uniforms: uniforms(), vertexShader: vert,
    fragmentShader: /* glsl */ `uniform float uT; uniform vec3 uMist; varying vec2 vW;
      #include <fog_pars_fragment>
      ${GRAIN}
      void main() {
        vec2 p = vW * vec2(0.0011, 0.0024) + vec2(uT * 0.012, 0.0);
        float v = drift(p * 1.4 + drift(p, 2.0) * 1.5, uT * 0.01);
        gl_FragColor = vec4(uMist, 0.1 * edge(0.47, v) + 0.13 * edge(0.55, v) + 0.16 * edge(0.63, v));
        #include <fog_fragment>
      }`,
  }));
  const g = new THREE.Group();
  g.add(below, haze);
  for (const m of [below, haze]) m.userData.own = m.userData.ownMaterial = true;
  return g;
}

/** One cel explosion on a card facing the eye: white heart, flame, then smoke that tears itself apart. `uK` runs 0..1; `uHeat` 0 is smoke alone. */
export function fireball(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uSeed: { value: 0 }, uHeat: { value: 1 }, uThick: { value: 0.62 }, uHot: { value: new THREE.Color('#ffb03a') }, uSmoke: { value: new THREE.Color('#4a3568') } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy * 2.0; vec4 mid = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mid.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * mid; mid.z += length(modelMatrix[0].xyz) * 0.42; vec4 front = projectionMatrix * mid; gl_Position.z = front.z / front.w * gl_Position.w; }',
    fragmentShader: /* glsl */ `uniform float uK, uSeed, uHeat, uThick; uniform vec3 uHot, uSmoke; varying vec2 vP;
      ${NOISE}
      void main() {
        float grow = 1.0 - pow(1.0 - uK, 3.0);
        float r = length(vP) / mix(0.26 + 0.44 * grow, 0.3 + 0.62 * grow, 1.0 - uHeat);
        vec3 q = vec3(vP * 2.1, uSeed + uK * 0.7);
        float lump = 1.0 - abs(fbm(q * 1.25) * 2.0 - 1.0);
        float n = fbm(q + lump * 0.8);
        // Smoke alone is rounder; nothing may reach the edge of its card.
        float shape = r + (0.62 - lump) * mix(0.34, 0.75, uHeat) + (n - 0.5) * 0.5 + smoothstep(0.76, 1.0, length(vP)) * 1.2;
        // Eaten away from inside as it cools.
        float gone = smoothstep(mix(0.45, 0.16, uHeat), mix(1.0, 0.86, uHeat), uK) * 1.05;
        if (shape > 0.98 || n + lump * 0.25 - r * 0.12 < gone * 0.86) discard;
        float heat = (1.18 - shape * 0.75 + (n - 0.5) * 0.9) * (1.0 - smoothstep(0.04, 0.62, uK) * 0.86) * uHeat;
        // Light falls on the smoke from above.
        float sun = fbm(q * 0.9 + vec3(0.12, -0.22, 0.0)) * 0.7 + 0.15 + (vP.y - vP.x * 0.4) * 0.34 / (0.3 + 0.62 * grow);
        vec3 c = uSmoke * (0.52 + 0.3 * edge(0.36, sun) + 0.26 * edge(0.58, sun)) + vec3(0.02, 0.0, 0.05);
        c = mix(c, uHot * vec3(0.72, 0.24, 0.16), edge(0.22, heat));
        c = mix(c, uHot, edge(0.38, heat));
        c = mix(c, mix(uHot, vec3(1.0, 0.92, 0.6), 0.75) * 1.25, edge(0.58, heat));
        c = mix(c, vec3(1.7, 1.6, 1.4), edge(0.86, heat));
        if (shape > 0.94) c *= mix(0.72, 0.3, uHeat);
        gl_FragColor = vec4(c, mix(uThick, 1.0, edge(0.22, heat)));
      }`,
    transparent: true, depthWrite: false,
  });
}
