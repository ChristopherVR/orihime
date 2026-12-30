import * as THREE from 'three';

/** Things drawn, not lit: rolling fire, painted cloud, gun beams and the rush of lines behind a shout. All of them are flat tones with hard edges. */

const NOISE = /* glsl */ `
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float puff(vec2 p) { float a = abs(n(p) * 2.0 - 1.0) * 0.55 + abs(n(p * 2.1 + 7.0) * 2.0 - 1.0) * 0.3 + n(p * 4.3) * 0.15; return 1.0 - a; }`;

/** Fire curls out of the initial flash, with a broken incandescent rim as it
 * cools. Fade the smoke first near the camera, where a single cloud can fill
 * the frame. All distances are relative to the radius of this burst. */
export const FIRE = /* glsl */ `
  #ifdef IMPACTS
    #include <fog_pars_fragment>
    uniform sampler2D dotMap, streakMap, ringMap;
    flat varying vec4 light;
    flat varying float kind, uK, uSeed;
    const float uHaze = 0.;
    const vec3 uTint = vec3(1.);
  #else
    uniform float uK, uSeed, uHaze; uniform vec3 uTint;
  #endif
  varying vec2 vP;
  varying float vDepth;
  ${NOISE}
  void main() {
    #ifdef IMPACTS
      if (kind > 0.) {
        vec2 uv = vP*.5+.5;
        vec4 texel = kind < 1.5 ? texture2D(dotMap, uv) : kind < 2.5 ? texture2D(streakMap, uv) : texture2D(ringMap, uv);
        gl_FragColor = light * texel;
        #include <fog_fragment>
        // A zero alpha additive light and premultiplied smoke can share a
        // blend state. Their order still matters when a cloud covers a flash.
        gl_FragColor = vec4(gl_FragColor.rgb * gl_FragColor.a, 0.);
        return;
      }
    #endif
    float r = length(vP);
    if (r > 1.0) discard;
    vec2 roll = vP * (2.8 - uK * 0.86) + vec2(uSeed, -uK * 1.35);
    float b = puff(roll);
    float body = 0.98 - r + (b - 0.62) * 0.68;
    body -= smoothstep(0.36, 0.96, uK) * (0.43 + 0.96 * n(vP * 3.1 + uSeed * 2.0));
    if (body < 0.18) discard;
    // Two frequencies of embers break up broad flat patches after ignition.
    float cloud = puff(roll * 3.13 + vec2(-uK * 0.5, b));
    float grain = n(roll * 21.7 + cloud * 2.4);
    float detail = (cloud - 0.6) * 0.8 + (grain - 0.5) * 0.33;
    float heat = body * 0.88 + b * 0.42 - uK * 1.51 + 0.19 - vP.y * 0.08 + detail;
    float lit = b + (vP.y - vP.x) * 0.115 + detail;
    vec3 ash = mix(vec3(0.016, 0.012, 0.04), vec3(0.145, 0.068, 0.09), smoothstep(0.32, 0.82, lit));
    // Light from the burning core catches the inner edges of the smoke.
    vec3 col = ash + vec3(0.35, 0.088, 0.035) * smoothstep(0.62, 0.85, lit) * (1.0 - uK);
    col = mix(col, vec3(0.55, 0.045, 0.013), smoothstep(0.11, 0.17, heat));
    col = mix(col, uTint * vec3(1.43, 0.3, 0.043), smoothstep(0.28, 0.32, heat));
    col = mix(col, vec3(2.0, 0.93, 0.16), smoothstep(0.47, 0.56, heat));
    col = mix(col, vec3(2.25, 1.87, 1.19), smoothstep(0.76, 1.11, heat));
    float opacity = mix(0.22, 0.96, smoothstep(-0.16, 0.28, heat));
    opacity *= smoothstep(0.18, 0.23, body) * (1.0 - smoothstep(0.51, 0.96, uK));
    opacity *= smoothstep(0.6, 2.3, vDepth);
    gl_FragColor = vec4(mix(col, vec3(0.16, 0.13, 0.3), uHaze), opacity);
    #ifdef IMPACTS
      gl_FragColor.rgb *= opacity;
    #endif
  }`;
/** Cloud and smoke: a lit top, a body and a shaded belly, breaking up at the end of its life. */
const CLOUD = /* glsl */ `
  uniform float uK, uSeed, uHaze; uniform vec3 uTint; varying vec2 vP; varying float vDepth;
  ${NOISE}
  void main() {
    float b = puff(vP * 1.7 + vec2(uSeed, uSeed * 0.3 - uK * 0.5));
    float body = 0.98 - length(vP * vec2(1.0, 1.12)) + (b - 0.6) * 0.8 - smoothstep(0.5, 1.0, uK) * (0.2 + 1.1 * n(vP * 3.4 + uSeed));
    if (body < 0.2) discard;
    float detail = puff(vP * 5.4 + b * 2.2 + uSeed) - .54;
    float lit = b * 0.8 + (vP.y * 0.62 - vP.x * 0.34) + .02 + .39 * detail;
    vec3 col = uTint * vec3(0.34, 0.3, 0.52);
    col = mix(col, uTint * vec3(0.66, 0.6, 0.78), step(0.3, lit));
    col = mix(col, uTint, step(0.62, lit));
    col = mix(col, uTint * 1.5 + 0.04, step(0.98, lit));
    float alpha = (.74 + .2 * detail) * smoothstep(.2, .27, body) * (1. - smoothstep(.39, .96, uK));
    alpha *= 1. - smoothstep(.9, 1., length(vP));
    gl_FragColor = vec4(mix(col * (1. + detail * .48), vec3(0.16, 0.13, 0.3), uHaze), alpha * smoothstep(.3, 1.5, vDepth));
  }`;

export type Card = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
const card = new THREE.PlaneGeometry(2, 2);
/** A drawing that always faces the camera. Set `uK` (its age, 0..1) and `uSize` (its radius) to move it on. */
export function drawn(kind: 'fire' | 'cloud', seed: number, tint = '#ffffff', haze = 0): Card {
  const m = new THREE.Mesh(card, new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uSeed: { value: seed }, uHaze: { value: haze }, uSize: { value: 1 }, uTint: { value: new THREE.Color(tint) } },
    vertexShader: 'uniform float uSize; varying vec2 vP; varying float vDepth; void main() { vP = position.xy; vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vDepth = -at.z / max(0.001, uSize); at.xy += position.xy * uSize; gl_Position = projectionMatrix * at; }',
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
        d /= (smoothstep(0.0, 0.5 / uLong, vP.x) * 0.5 + 0.5) * max(.01, smoothstep(0., .75 / uLong, 1. - vP.x));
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
        float streak = smoothstep(0.54, 0.79, s);
        gl_FragColor = vec4(col, 0.25 * streak * smoothstep(0.08, 0.46, abs(vP.y) + 0.5 * abs(vP.x)));
      }`,
    depthWrite: false, fog: false, transparent: true, blending: THREE.AdditiveBlending,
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
      for (int i = 0; i < 36; i++) {
        float f = float(i);
        vec3 c = texture2D(map, clamp(vUv + uR * sqrt((f + 0.5) / 36.0) * vec2(cos(f * 2.39996), sin(f * 2.39996)), 0.002, 0.998)).rgb;
        c = min(c, vec3(3.0));
        float k = 0.35 + pow(max(c.r, max(c.g, c.b)), 2.0) * 3.0;
        sum += c * k; w += k;
      }
      gl_FragColor = vec4(sum / w, 1.0);
    }`,
  depthTest: false, depthWrite: false,
}));
const stand = new THREE.Scene().add(quad);
/** A live second lens. The paired targets belong to a close-up, and are
 * reused while the room, crew and view through the windows keep moving. */
export function portraitLens(gl: THREE.WebGLRenderer, aperture=1) {
  const height=aperture<.5?396:252;
  const sharp = new THREE.WebGLRenderTarget(height*16/9, height, { type: THREE.HalfFloatType });
  const soft = new THREE.WebGLRenderTarget(height*16/9, height, { type: THREE.HalfFloatType, depthBuffer: false });
  return {
    texture: sharp.texture,
    render(scene: THREE.Scene, camera: THREE.Camera) {
      const previous = gl.getRenderTarget();
      const radius = quad.material.uniforms.uR!.value as THREE.Vector2;
      const map = quad.material.uniforms.map!;
      const shadows = gl.shadowMap.enabled;
      // At this depth of field a second shadow map is imperceptible.
      gl.shadowMap.enabled = false;
      try {
        gl.setRenderTarget(sharp);
        gl.render(scene, camera);
        map.value = sharp.texture;
        radius.set(.012, .0213).multiplyScalar(aperture);
        gl.setRenderTarget(soft);
        gl.render(stand, flat);
        map.value = soft.texture;
        radius.set(.004, .0071).multiplyScalar(aperture);
        gl.setRenderTarget(sharp);
        gl.render(stand, flat);
      } finally {
        map.value = null;
        gl.shadowMap.enabled = shadows;
        gl.setRenderTarget(previous);
      }
    },
    dispose() {
      sharp.dispose();
      soft.dispose();
    },
  };
}
