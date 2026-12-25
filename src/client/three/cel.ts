import * as THREE from 'three';

/** Things drawn, not lit: rolling fire, painted cloud, gun beams and the rush of lines behind a shout. All of them are flat tones with hard edges. */

const NOISE = /* glsl */ `
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float puff(vec2 p) { float a = abs(n(p) * 2.0 - 1.0) * 0.55 + abs(n(p * 2.1 + 7.0) * 2.0 - 1.0) * 0.3 + n(p * 4.3) * 0.15; return 1.0 - a; }`;

/** One rolling ball of fire, drawn the way it would be inked: four flat tones that eat into each other as it cools. */
const FIRE = /* glsl */ `
  uniform float uK, uSeed, uHaze; uniform vec3 uTint; varying vec2 vP;
  ${NOISE}
  void main() {
    float r = length(vP);
    vec2 roll = vP * (2.3 - uK * 0.7) + vec2(uSeed, -uK * 1.6);
    float b = puff(roll);
    float body = 1.02 - r + (b - 0.62) * 0.75;
    // Cooling opens holes from the middle out
    body -= smoothstep(0.45, 1.0, uK) * (0.35 + 0.9 * n(vP * 3.1 + uSeed * 2.0));
    if (body < 0.2) discard;
    float heat = body * 0.95 + b * 0.55 - uK * 1.75 + 0.28 - vP.y * 0.1;
    float lit = step(0.52, b + (vP.y - vP.x) * 0.16);
    vec3 col = mix(vec3(0.055, 0.035, 0.07), vec3(0.17, 0.11, 0.17), lit);
    col = mix(col, vec3(0.62, 0.09, 0.03), step(0.16, heat));
    col = mix(col, uTint * vec3(1.5, 0.52, 0.09), step(0.36, heat));
    col = mix(col, vec3(2.0, 1.25, 0.36), step(0.6, heat));
    col = mix(col, vec3(2.7, 2.4, 1.7), step(0.88, heat));
    gl_FragColor = vec4(mix(col, vec3(0.16, 0.13, 0.3), uHaze), 1.0);
  }`;
/** Cloud and smoke: a lit top, a body and a shaded belly, breaking up at the end of its life. */
const CLOUD = /* glsl */ `
  uniform float uK, uSeed, uHaze; uniform vec3 uTint; varying vec2 vP;
  ${NOISE}
  void main() {
    float b = puff(vP * 1.7 + vec2(uSeed, uSeed * 0.3 - uK * 0.5));
    float body = 0.98 - length(vP * vec2(1.0, 1.12)) + (b - 0.6) * 0.8 - smoothstep(0.5, 1.0, uK) * (0.2 + 1.1 * n(vP * 3.4 + uSeed));
    if (body < 0.2) discard;
    float lit = b * 0.8 + (vP.y * 0.62 - vP.x * 0.34) + 0.02;
    vec3 col = uTint * vec3(0.34, 0.3, 0.52);
    col = mix(col, uTint * vec3(0.66, 0.6, 0.78), step(0.3, lit));
    col = mix(col, uTint, step(0.62, lit));
    col = mix(col, uTint * 1.5 + 0.04, step(0.98, lit));
    gl_FragColor = vec4(mix(col, vec3(0.16, 0.13, 0.3), uHaze), 1.0);
  }`;

export type Card = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
const card = new THREE.PlaneGeometry(2, 2);
/** A drawing that always faces the camera. Set `uK` (its age, 0..1) and `uSize` (its radius) to move it on. */
export function drawn(kind: 'fire' | 'cloud', seed: number, tint = '#ffffff', haze = 0): Card {
  const m = new THREE.Mesh(card, new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uSeed: { value: seed }, uHaze: { value: haze }, uSize: { value: 1 }, uTint: { value: new THREE.Color(tint) } },
    vertexShader: 'uniform float uSize; varying vec2 vP; void main() { vP = position.xy; vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); at.xy += position.xy * uSize; gl_Position = projectionMatrix * at; }',
    fragmentShader: kind === 'fire' ? FIRE : CLOUD, transparent: true, depthWrite: false,
  }));
  m.frustumCulled = false;
  return m;
}

/** The length of a gun beam: white heart, a pale band, a coloured band, torn at the rim. Lies along +x from 0 to 1, one unit wide. */
export function ray(color: string, seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uSeed: { value: seed }, uLong: { value: 10 }, uTint: { value: new THREE.Color(color) } },
    vertexShader: 'varying vec2 vP; void main() { vP = vec2(position.x, position.y * 2.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uT, uSeed, uLong; uniform vec3 uTint; varying vec2 vP;
      ${NOISE}
      void main() {
        float run = vP.x * uLong - uT * 9.0;
        float d = abs(vP.y) + (n(vec2(run, vP.y * 2.0 + 5.0)) - 0.5) * 0.34 + (n(vec2(run * 3.1, vP.y * 5.0)) - 0.5) * 0.16;
        // Blunt at the muzzle, a point at the far end
        d /= smoothstep(0.0, 0.5 / uLong, vP.x) * 0.5 + 0.5;
        if (d > 0.92) discard;
        vec3 col = uTint * uTint * 0.55;
        col = mix(col, uTint * 1.5, step(d, 0.72));
        col = mix(col, uTint * 1.1 + 0.75, step(d, 0.47));
        col = mix(col, vec3(2.6), step(d, 0.3));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
  });
}

/** Streaks tearing past behind someone who is shouting. */
export function rush(dark: string, mid: string, hot: string): Card {
  return new THREE.Mesh(card, new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uSeed: { value: 3 }, a: { value: new THREE.Color(dark) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(hot) } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uK, uSeed; uniform vec3 a, b, c; varying vec2 vP;
      ${NOISE}
      void main() {
        float y = vP.y + vP.x * 0.12;
        float s = n(vec2(vP.x * 0.7 - uK * 7.0, y * 34.0)) * 0.6 + n(vec2(vP.x * 1.6 - uK * 11.0, y * 90.0)) * 0.4;
        vec3 col = mix(a, b, step(0.46, s + (0.5 - abs(y)) * 0.12));
        col = mix(col, c, step(0.66, s));
        col = mix(col, vec3(1.25), step(0.82, s));
        gl_FragColor = vec4(col, 1.0);
      }`,
    depthWrite: false, fog: false,
  }));
}

// ---------------------------------------------------------------- the lens

const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(card, new THREE.ShaderMaterial({
  uniforms: { map: { value: null as THREE.Texture | null }, uR: { value: new THREE.Vector2(0.03, 0.05) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  // A round aperture: bright things open into discs, the rest melts
  fragmentShader: /* glsl */ `
    uniform sampler2D map; uniform vec2 uR; varying vec2 vUv;
    void main() {
      vec3 sum = vec3(0.0); float w = 0.0;
      for (int i = 0; i < 90; i++) {
        float f = float(i);
        vec3 c = texture2D(map, clamp(vUv + uR * sqrt((f + 0.5) / 90.0) * vec2(cos(f * 2.39996), sin(f * 2.39996)), 0.002, 0.998)).rgb;
        c = min(c, vec3(3.0));
        float k = 0.35 + pow(max(c.r, max(c.g, c.b)), 2.0) * 3.0;
        sum += c * k; w += k;
      }
      gl_FragColor = vec4(sum / w, 1.0);
    }`,
  depthTest: false, depthWrite: false,
}));
const stand = new THREE.Scene().add(quad);
/** Photograph a scene far out of focus, to stand behind a face. The caller disposes of the result. */
export function blurred(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): THREE.WebGLRenderTarget {
  const sharp = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType });
  const soft = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType, depthBuffer: false });
  gl.setRenderTarget(sharp);
  gl.render(scene, camera);
  quad.material.uniforms.map!.value = sharp.texture;
  gl.setRenderTarget(soft);
  gl.render(stand, flat);
  // Once more, slightly, to melt the pattern the samples leave
  quad.material.uniforms.map!.value = soft.texture;
  (quad.material.uniforms.uR!.value as THREE.Vector2).set(0.006, 0.0105);
  gl.setRenderTarget(sharp);
  gl.render(stand, flat);
  (quad.material.uniforms.uR!.value as THREE.Vector2).set(0.03, 0.05);
  gl.setRenderTarget(null);
  soft.dispose();
  return sharp;
}
