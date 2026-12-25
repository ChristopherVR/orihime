import * as THREE from 'three';
import { NOISE } from '../three/heavens.ts';
import type { Ctx } from './ink.ts';

/**
 * Skies painted once by the graphics chip into an ordinary canvas: flat anime tones with hard edges, far finer
 * than brushes on a 2D canvas could be, and free afterwards because a fight only ever sees the finished picture.
 */
export type SkyKind = 'deep' | 'moon' | 'storm' | 'nebula' | 'galaxy' | 'reef' | 'crystal' | 'dusk';

const HEAD = /* glsl */ `
  precision highp float;
  uniform vec3 uC[5]; uniform vec4 uAt; uniform float uSeed; varying vec2 vQ;
  ${NOISE}
  /** Five paints, darkest first. Edges are hard, with a little airbrush left in. */
  vec3 paint(float v) {
    vec3 c = mix(uC[0], uC[1], edge(0.34, v));
    c = mix(c, uC[2], edge(0.47, v));
    c = mix(c, uC[3], edge(0.6, v));
    c = mix(c, uC[4], edge(0.72, v));
    vec3 s = mix(mix(uC[0], uC[1], smoothstep(0.2, 0.4, v)), mix(uC[2], mix(uC[3], uC[4], smoothstep(0.6, 0.8, v)), smoothstep(0.46, 0.62, v)), smoothstep(0.36, 0.5, v));
    return mix(c, s, 0.45);
  }
  float speck(vec2 p, float size, float keep) {
    vec2 i = floor(p / size), f = fract(p / size) - 0.5;
    vec3 k = vec3(i, uSeed + size * 91.0);
    if (hash3(k) > keep) return 0.0;
    vec2 at = (vec2(hash3(k + 3.0), hash3(k + 5.0)) - 0.5) * 0.6;
    float big = 0.35 + hash3(k + 9.0);
    float d = length(f - at) * size;
    return smoothstep(0.0034 * big, 0.0016 * big, d) * (0.35 + 0.65 * big) + 0.16 * smoothstep(0.02 * big, 0.0, d) * step(1.05, big);
  }
  vec3 stars(vec2 p) {
    float a = speck(p, 0.035, 0.34) * 0.55 + speck(p + 7.0, 0.09, 0.4) + speck(p + 3.0, 0.4, 0.5) * 1.3;
    return a * mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.86, 0.7), step(0.62, hash3(vec3(floor(p * 9.0), 4.0))));
  }
  vec2 spin(vec2 p, float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)) * p; }
  /** Smoke pushed around by smoke. */
  float wisps(vec2 p, float s) {
    vec3 q = vec3(p, uSeed);
    vec3 w = vec3(fbm(q * 1.1 + s), fbm(q * 1.1 + s + 5.2), 0.0) - vec3(0.5, 0.5, 0.0);
    vec3 w2 = vec3(fbm(q * 1.7 + w * 2.4 + 1.7), fbm(q * 1.7 + w * 2.4 + 9.2), 0.0) - vec3(0.5, 0.5, 0.0);
    return fbm(q * 1.5 + w2 * 2.6);
  }`;

const BODY: Record<SkyKind, string> = {
  deep: /* glsl */ `vec3 sky(vec2 p) {
    float v = wisps(p * 0.8, 2.0);
    float band = smoothstep(1.1, 0.0, abs(dot(p, normalize(vec2(-0.45, 1.0))) + 0.1));
    return paint(v * (0.5 + 0.55 * band)) + stars(p) * (1.0 - smoothstep(0.5, 0.75, v) * 0.6);
  }`,
  // uAt: middle of the moon, radius.
  moon: /* glsl */ `
  float pits(vec3 n) {
    float h = 0.0;
    float f = 3.2;
    float a = 1.0;
    for (int o = 0; o < 4; o++) {
      vec3 q = n * f + float(o) * 13.7, i = floor(q);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
        vec3 c = i + vec3(x, y, z);
        float r = hash3(c + 2.0);
        if (r < 0.52) continue;
        float d = length(q - c - 0.5 - (vec3(hash3(c + 21.0), hash3(c + 47.0), hash3(c + 71.0)) - 0.5) * 0.7) / (0.2 + (r - 0.52) * 0.75);
        h += a * (smoothstep(1.3, 1.0, d) * 0.5 - smoothstep(1.02, 0.72, d));
      }
      f *= 2.1;
      a *= 0.5;
    }
    return h;
  }
  vec3 sky(vec2 p) {
    float v = wisps(p * 0.8, 2.0);
    vec3 c = paint(v * 0.82) + stars(p);
    vec2 q = (p - uAt.xy) / uAt.z;
    float r = length(q);
    c += vec3(0.2, 0.26, 0.5) * smoothstep(1.07, 1.0, r) * 0.6;
    if (r < 1.0) {
      vec3 n = vec3(q, sqrt(1.0 - r * r)), l = normalize(vec3(-0.5, 0.72, 0.24));
      float sea = fbm(n * 3.1 + 4.0);
      float h = pits(n);
      float t = dot(n, l) * 0.95 + (h - pits(n + l * 0.012)) * 1.15 + (fbm(n * 16.0) - 0.5) * 0.14;
      vec3 rock = mix(vec3(0.075, 0.075, 0.17), vec3(0.17, 0.18, 0.31), edge(0.2, t));
      rock = mix(rock, vec3(0.32, 0.33, 0.47), edge(0.45, t));
      rock = mix(rock, vec3(0.54, 0.54, 0.63), edge(0.68, t));
      rock = mix(rock, vec3(0.88, 0.85, 0.82), edge(0.93, t));
      rock *= mix(1.0, 0.76, edge(0.54, sea));
      c = mix(c, rock, smoothstep(1.0, 0.9985, r));
    }
    return c;
  }`,
  // Cloud decks seen from above. uAt: the great spot and its size.
  storm: /* glsl */ `vec3 sky(vec2 p) {
    vec2 d = (p - uAt.xy) / vec2(uAt.z * 2.0, uAt.z);
    float r = length(d);
    // The wind goes round the spot, and drags its neighbours along.
    float turn = 3.6 * exp(-r * r * 0.9);
    vec2 w = mix(p, uAt.xy + spin(d, turn) * vec2(uAt.z * 2.0, uAt.z), smoothstep(2.4, 0.6, r));
    vec2 f = vec2(w.x * 0.75, w.y * 2.6);
    float push = fbm(vec3(f * 1.6, uSeed));
    float push2 = fbm(vec3(f * vec2(2.2, 3.2) + push * 2.4, uSeed + 4.0));
    float v = fbm(vec3(f.x * 1.3 + push2 * 1.5, f.y * 2.2 + push * 1.8, uSeed + 9.0));
    v = v * 0.8 + 0.2 * (0.5 + 0.5 * sin(w.y * 9.0 + push * 5.0));
    float curl = 0.5 + 0.5 * sin(r * 15.0 - atan(d.y, d.x) * 2.0 + push * 5.0);
    v = mix(v, 0.36 + 0.34 * curl * smoothstep(1.5, 0.2, r) + (push2 - 0.5) * 0.4, smoothstep(1.35, 0.7, r));
    vec3 c = paint(v);
    c = mix(c, c * vec3(1.12, 0.7, 0.62), smoothstep(1.3, 0.7, r) * 0.7);
    // The nearer deck throws its shadow on the one below.
    float top = fbm(vec3(f * vec2(1.4, 1.8) + push * 1.7 + 31.0, uSeed));
    float shade = fbm(vec3((f + vec2(-0.05, 0.14)) * vec2(1.4, 1.8) + push * 1.7 + 31.0, uSeed));
    c *= mix(1.0, 0.66, edge(0.57, shade) * (1.0 - edge(0.6, top)));
    return mix(c, mix(uC[3], uC[4], 0.35 + 0.5 * edge(0.66, top)), edge(0.6, top) * 0.42);
  }`,
  nebula: /* glsl */ `vec3 sky(vec2 p) {
    float v = wisps(p * 0.95, 1.0);
    float heart = exp(-dot(p - uAt.xy, p - uAt.xy) * 0.9);
    vec3 c = paint(v * 0.92 + heart * 0.2 - 0.06);
    // A second gas, lit a different colour.
    float g = wisps(p * 0.8 + 9.0, 6.0);
    c = mix(c, mix(c, uC[4].bgr * vec3(0.55, 0.75, 1.0), 0.5), edge(0.56, g) * 0.55);
    c += stars(p) * (1.0 - smoothstep(0.42, 0.62, v) * 0.75);
    // Dust in front, with light creeping round its edges.
    float d = wisps(p * 0.62 + 21.0, 3.0) + p.y * -0.07;
    c = mix(c, mix(uC[3], uC[4], 0.4), smoothstep(0.525, 0.562, d) * 0.75);
    c = mix(c, uC[0] * 0.75, edge(0.565, d));
    c = mix(c, uC[1] * 0.85, edge(0.62, d + (fbm(vec3(p * 5.0, 2.0)) - 0.5) * 0.12) * edge(0.565, d) * 0.7);
    return c;
  }`,
  // uAt: middle, size, tilt.
  galaxy: /* glsl */ `vec3 sky(vec2 p) {
    float v = wisps(p * 0.7, 2.0);
    vec3 c = mix(uC[0], uC[1], edge(0.52, v) * 0.5) + stars(p) * 0.8;
    vec2 q = spin(p - uAt.xy, uAt.w) / uAt.z;
    q.y /= 0.4;
    float r = length(q), a = atan(q.y, q.x);
    float rag = fbm(vec3(q * 3.2, uSeed)) - 0.5;
    float wind = a - 3.3 * log(r + 0.07) + rag * 1.5;
    float arm = pow(0.5 + 0.5 * cos(wind * 2.0), 1.7);
    float lane = pow(0.5 + 0.5 * cos(wind * 2.0 + 1.15), 5.0);
    float fade = exp(-r * 2.1) * smoothstep(1.5, 0.75, r);
    float grain = fbm(vec3(q * 9.0, 3.0));
    float lum = fade * (0.28 + 1.5 * arm) * (0.6 + 0.9 * grain);
    lum *= 1.0 - 0.75 * lane * smoothstep(0.1, 0.24, r);
    float cel = mix(lum, floor(lum * 9.0 + 0.5) / 9.0, 0.6);
    c += mix(uC[2], uC[3], smoothstep(0.75, 0.12, r)) * cel * 1.45;
    // Nurseries of new stars along the arms, and dust fine enough to be suns.
    c += vec3(1.0, 0.36, 0.55) * smoothstep(0.66, 0.74, noise(vec3(q * 13.0, 8.0))) * arm * fade * 1.5;
    c += (speck(q + 1.0, 0.018, 0.5) + speck(q + 5.0, 0.03, 0.5)) * (0.25 + arm) * smoothstep(1.35, 0.2, r) * mix(uC[2], uC[4], 0.6);
    c += uC[4] * (exp(-r * r * 70.0) * 0.8 + exp(-r * 7.0) * 0.4);
    return c;
  }`,
  // Drowned light, and the shapes of ships that did not get through. uAt: the sun behind it.
  reef: /* glsl */ `
  float hull(vec2 p, float len, float seed) {
    float k = clamp(p.x / len, -1.0, 1.0);
    float d = abs(p.y) - len * 0.17 * sqrt(max(0.0, 1.0 - k * k)) * (1.0 + 0.3 * k);
    d = max(d, abs(p.x) - len);
    d = min(d, max(abs(p.x + len * 0.28) - len * 0.1, abs(p.y - len * 0.2) - len * 0.13));
    d = min(d, max(abs(p.x + len * 0.3) - len * 0.012, abs(p.y - len * 0.4) - len * 0.16));
    d = min(d, max(abs(p.x + len * 0.8 + p.y * 0.5) - len * 0.13, abs(p.y) - len * 0.34));
    // Torn open
    return max(d, -(length(p - vec2(len * (0.35 + 0.3 * hash1(seed)), 0.0)) - len * (0.1 + 0.08 * noise(vec3(p / len * 14.0, seed)))));
  }
  vec3 sky(vec2 p) {
    vec2 s = p - uAt.xy;
    float r = length(s), a = atan(s.y, s.x);
    float v = wisps(p * vec2(0.7, 1.1), 3.0);
    float light = exp(-r * 1.25);
    vec3 c = paint(v * 0.62 + light * 0.34);
    float ray = fbm(vec3(vec2(cos(a), sin(a)) * 5.0, 2.0)) * 0.6 + fbm(vec3(vec2(cos(a), sin(a)) * 17.0, 7.0)) * 0.4;
    c += uC[3] * edge(0.52, ray) * exp(-r * 1.1) * 0.28 + uC[4] * (exp(-r * r * 34.0) + smoothstep(0.075, 0.07, r));
    c += stars(p) * 0.45 * (1.0 - light);
    for (int i = 0; i < 9; i++) {
      float f = float(i), far = 1.0 - f / 9.0;
      vec2 at = vec2((fract(f * 0.618 + 0.21) - 0.5) * 3.5, (fract(f * 0.387 + 0.13) - 0.5) * 1.9);
      vec2 q = spin(p - at, (hash1(f + 3.0) - 0.5) * 2.2);
      if (hash1(f + 8.0) > 0.5) q.x = -q.x;
      float d = hull(q, 0.2 + 0.34 * (1.0 - far) * (0.6 + 0.7 * hash1(f + 5.0)), f);
      vec3 ink = mix(uC[0] * 0.8, mix(uC[1], uC[2], light), 0.25 + far * 0.6);
      float lit = edge(0.0, hull(q + spin(normalize(s) * 0.012, 0.0), 0.2 + 0.34 * (1.0 - far) * (0.6 + 0.7 * hash1(f + 5.0)), f));
      c = mix(c, mix(ink, uC[3] * 0.8, lit * light), 1.0 - edge(0.0, d));
      c = mix(c, paint(v * 0.62 + light * 0.34), edge(0.5, wisps(p * 1.3 + f * 3.0, f)) * 0.22);
    }
    return c;
  }`,
  // Inside the comet: crystals leaning in from every side toward open dark.
  crystal: /* glsl */ `vec3 sky(vec2 p) {
    float v = wisps(p * 0.8, 2.0);
    vec3 c = paint(0.2 + v * 0.34 + exp(-dot(p, p) * 1.6) * 0.16) + stars(p) * 0.3;
    float a = atan(p.y, p.x);
    float r = length(p * vec2(0.62, 1.0));
    for (int o = 0; o < 4; o++) {
      float f = float(o), n = 46.0 - f * 8.0;
      float x = (a / 6.2831853 + 0.5) * n + f * 0.37;
      float id = mod(floor(x), n) + f * 100.0, k = fract(x) - 0.5;
      float tip = 0.5 + f * 0.13 + hash1(id) * 0.36;
      float lean = (hash1(id + 7.0) - 0.5) * 0.5;
      float w = (r - tip) * (1.9 - f * 0.2);
      float side = k + lean * (r - tip);
      float in1 = 1.0 - edge(min(0.62, w), abs(side));
      float facet = edge(0.0, side + 0.1) * 0.55 + edge(min(0.62, w) * 0.55, side) * 0.45;
      float hue = hash1(id + 13.0);
      vec3 g = mix(uC[1], mix(uC[3], uC[2], hue), 0.3 + 0.55 * facet);
      g = mix(g, uC[4], (1.0 - edge(0.035, abs(side + 0.1))) * 0.5);
      g *= 1.08 - f * 0.2 - smoothstep(tip, tip + 0.9, r) * 0.45;
      c = mix(c, g, in1 * step(tip, r));
    }
    // Lamps somebody left burning
    for (int i = 0; i < 12; i++) {
      float f = float(i), b = f * 2.4;
      vec2 at = vec2(cos(b) * 1.5, sin(b) * 0.82) * (0.6 + 0.42 * hash1(f + 2.0));
      float d = length(p - at);
      c += vec3(1.0, 0.68, 0.28) * (exp(-d * d * 260.0) * 0.55 + smoothstep(0.013, 0.01, d));
    }
    return c;
  }`,
  // A sky with ground under it. uAt: the sun behind the cloud, height of the horizon.
  dusk: /* glsl */ `vec3 sky(vec2 p) {
    float h = (p.y - uAt.z) / (1.05 - uAt.z);
    vec3 c = mix(uC[3], uC[2], smoothstep(0.0, 0.34, h));
    c = mix(c, uC[1], smoothstep(0.22, 0.68, h));
    c = mix(c, uC[0], smoothstep(0.55, 1.1, h));
    c += stars(p) * smoothstep(0.55, 1.0, h) * 0.7;
    float near = exp(-length((p - uAt.xy) * vec2(0.8, 1.2)) * 1.5);
    c = mix(c, uC[4], near * 0.55);
    for (int o = 0; o < 4; o++) {
      float f = float(o);
      // Decks flatten toward the horizon, as real ones do.
      vec2 q = vec2(p.x * (1.0 + 1.1 / (0.35 + max(0.0, h))) * 0.55 + f * 5.0, pow(max(0.0, h), 0.6) * (6.0 - f * 0.5) + f * 3.1);
      float push = fbm(vec3(q * 0.9, uSeed + f));
      float d = fbm(vec3(q * vec2(1.0, 1.5) + push * 1.5, uSeed + f * 2.0));
      float e = 0.6 - f * 0.015;
      float up = fbm(vec3((q + vec2((p.x - uAt.x) * -0.1, 0.2)) * vec2(1.0, 1.5) + push * 1.5, uSeed + f * 2.0));
      vec3 body = mix(mix(uC[1], uC[2], 0.45 + near * 0.6), uC[0], 0.32 * smoothstep(0.2, 0.9, h));
      body = mix(body, mix(uC[3], uC[4], near), (1.0 - edge(e + 0.02, up)) * 0.85);
      c = mix(c, body, edge(e, d) * smoothstep(-0.02, 0.1, h) * 0.82);
    }
    return c;
  }`,
};

let easel: { gl: THREE.WebGLRenderer; quad: THREE.Mesh; scene: THREE.Scene; eye: THREE.OrthographicCamera } | null = null;

/** Fill the canvas. Colours run dark to light; what `at` means depends on the kind of sky. */
export function paintSky(c: Ctx, w: number, h: number, kind: SkyKind, colors: [string, string, string, string, string], at: [number, number, number, number?] = [0, 0, 1, 0], seed = 1): void {
  if (!easel) {
    const gl = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
    gl.setPixelRatio(1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    easel = { gl, quad, scene: new THREE.Scene().add(quad), eye: new THREE.OrthographicCamera() };
  }
  const { gl, quad, scene, eye } = easel;
  gl.setSize(w, h, false);
  // Paint is mixed in screen colours, and goes to the canvas untouched.
  const raw = colors.map((x) => { const q = new THREE.Color(x).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace); return new THREE.Vector3(q.r, q.g, q.b); });
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: raw }, uAt: { value: new THREE.Vector4(at[0], at[1], at[2], at[3] ?? 0) }, uSeed: { value: seed * 7.3 } },
    vertexShader: `varying vec2 vQ; void main() { vQ = position.xy * vec2(${(w / h).toFixed(5)}, 1.0); gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `${HEAD}\n${BODY[kind]}\nvoid main() { gl_FragColor = vec4(sky(vQ), 1.0); }`,
    depthTest: false,
  });
  quad.material = mat;
  gl.render(scene, eye);
  c.drawImage(gl.domElement, 0, 0, w, h);
  mat.dispose();
}
