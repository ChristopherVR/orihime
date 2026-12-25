import type { Ctx } from './ink.ts';

/**
 * Planets and moons for the painted backdrops. Each is a real sphere, lit pixel by pixel on the
 * graphics card and then laid into the painting: craters have walls that catch the light, gas flows
 * round its storms, and the shadow line breaks up over the ground it crosses. Colours are kept to a
 * few flat steps so it still belongs next to inked ships.
 */
export type WorldKind = 'moon' | 'rock' | 'ice' | 'gas';
export interface World {
  kind: WorldKind;
  /** From dark ground to bright: exactly four. */
  tones: [string, string, string, string];
  /** Air colour, or none. */
  air?: string;
  /** Where the sun is, as on a clock face in radians, and how far round the front it stands (0 = edge on, 1 = full). */
  light?: number;
  full?: number;
  seed?: number;
  /** How finely the ground is broken up. Raise it for a world that fills the screen. */
  detail?: number;
  /** Brightness. Kept under 1 so a backdrop never outshines gunfire. */
  dim?: number;
}

const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

/** Loop limits come in as uniforms: with constants, Windows drivers unroll every loop and take ten seconds to compile this. */
const HEAD = `#version 300 es
precision highp float;
precision highp int;
out vec4 o;
uniform vec4 uAt;      // centre x, centre y, radius, canvas height
uniform vec3 uSun, uAir, uT[4];
uniform float uSeed, uDetail, uHasAir, uDim;
uniform int uKind, uOne;

float h1(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z);
}
const mat3 R = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
float fbm(vec3 p, int n) { float a = .5, s = 0.; for (int i = 0; i < n * uOne; i++) { s += a * vnoise(p); p = R * p * 2.03 + 7.1; a *= .5; } return s; }
float ridge(vec3 p, int n) { float a = .5, s = 0.; for (int i = 0; i < n * uOne; i++) { s += a * (1. - abs(vnoise(p) * 2. - 1.)); p = R * p * 2.1 + 3.7; a *= .5; } return s; }

vec3 lean(vec3 n) { return vec3(.9492 * n.x - .3146 * n.y, .3146 * n.x + .9492 * n.y, n.z); }
`;

/** First pass: the lie of the land. Height, ground type, dust rays, cloud. */
const LAND = `${HEAD}
/** One size of crater: x is height (bowl, sharp rim, apron), y is bright dust thrown out in rays. */
vec2 craters(vec3 q, float f, float keep) {
  vec3 g = q * f, c = floor(g);
  float hgt = 0., ray = 0.;
  for (int j = 0; j < 27 * uOne; j++) {
    vec3 i = c + vec3(j % 3 - 1, (j / 3) % 3 - 1, j / 9 - 1), r = h3(i + uSeed);
    if (r.x > keep) continue;
    vec3 m = i + .5 + (r - .5) * .7;
    // Only those whose centre lies near the surface, so they come out round
    float off = abs(length(m) - f);
    float R0 = mix(.16, .46, r.y * r.y);
    if (off > .5) continue;
    vec3 d = g - normalize(m) * f;
    float k = length(d) / R0;
    if (k > 3.2) continue;
    k *= 1. + (vnoise(g * 3. + r * 9.) - .5) * .16;
    float bowl = k < 1. ? mix(-1., .55, smoothstep(.35, 1., k)) : .55 * exp(-(k - 1.) * 4.2);
    float peak = r.y > .72 ? .5 * smoothstep(.24, 0., k) : 0.;
    hgt += (bowl + peak) * R0;
    if (r.z > .86) {
      float a = atan(d.y, d.x + d.z * .7);
      ray += smoothstep(3.2, .9, k) * smoothstep(.45, .8, vnoise(vec3(a * 5., r.x * 40., k * .4))) * .8;
    }
  }
  return vec2(hgt / f, ray);
}

/** Height of the ground, and what it is made of. */
float ground(vec3 q, out float mat, out float ray) {
  mat = 0.; ray = 0.;
  vec3 s = q + uSeed * 1.37;
  if (uKind == 0 || uKind == 1) {
    float seas = smoothstep(.47, .58, fbm(s * 1.5 + fbm(s * 2.6, 4) * .8, 5));
    float hgt = 0.;
    vec4 size = vec4(2.6, vec3(6., 15., 36.) * uDetail), keep = vec4(.34, .4, .42 - seas * .22, .4 - seas * .2);
    vec4 deep = vec4(1. - seas * .5, 1. - seas * .6, 1., 1.), rays = vec4(1., .7, .5, 0.);
    for (int l = 0; l < 4 * uOne; l++) { vec2 c = craters(q, size[l], keep[l]); hgt += c.x * deep[l]; ray += c.y * rays[l]; }
    hgt += (fbm(s * 9. * uDetail, 6) - .5) * mix(.05, .012, seas);
    if (uKind == 1) {
      // Dry world: long canyons and drifts of paler dust
      float cut = smoothstep(.86, .97, ridge(s * 1.15, 3) * 1.13);
      hgt -= cut * .05;
      mat = clamp(1. - seas + (fbm(s * vec3(3., 9., 3.), 5) - .5) * 1.5 - cut * .5, 0., 1.);
      mat = max(mat, smoothstep(.86, .9, abs(q.y) + (fbm(s * 5., 4) - .5) * .16) * 2.);
    } else mat = clamp(1. - seas * .75 + (fbm(s * 5., 5) - .5) * .8, 0., 1.);
    return hgt;
  }
  if (uKind == 2) {
    // Frozen seas under snow, split by pressure ridges, with what is left of the coasts showing through
    float land = smoothstep(.48, .56, fbm(s * 1.7 + fbm(s * 3., 3) * .5, 6));
    float crack = smoothstep(.9, .985, ridge(s * 2.3 + fbm(s * 4., 3) * .5, 2) * 1.32) * (1. - land);
    float fine = smoothstep(.9, .99, ridge(s * 7. * uDetail, 2) * 1.32) * (1. - land) * .5;
    mat = clamp(mix(.66, .16, land) + (fbm(s * 7., 5) - .5) * .7 - crack * .6 - fine * .4, 0., 1.);
    mat = max(mat, smoothstep(.72, .9, abs(q.y) + (fbm(s * 4., 4) - .5) * .3));
    return land * (.012 + ridge(s * 7. * uDetail, 6) * .05) - crack * .012 + (fbm(s * 18. * uDetail, 4) - .5) * .008;
  }
  return 0.;
}
void main() {
  vec2 v = (vec2(gl_FragCoord.x, uAt.w - gl_FragCoord.y) - uAt.xy) / uAt.z;
  v.y = -v.y;
  float r2 = dot(v, v);
  // A little past the limb, so the second pass has neighbours to compare with
  if (r2 > 1.02) { o = vec4(0.); return; }
  vec3 q = lean(vec3(v, sqrt(max(0., 1. - r2)))) / max(1., sqrt(r2));
  float mat, ray, cloud = 0.;
  float hgt = ground(q, mat, ray);
  if (uHasAir > .5 && uKind == 2) {
    vec3 s = q * 2.1 + uSeed;
    cloud = fbm(s + vec3(fbm(s * 1.6, 4), fbm(s * 1.6 + 4., 4), 0.) * 1.9, 6);
  }
  o = vec4(hgt, mat, ray, cloud);
}`;

/** Second pass, one for gas and one for ground: colour and light. */
const LIGHT = (isGas: boolean) => `${HEAD}
uniform sampler2D uLand;
${isGas ? `
/** Bands that shear past each other and curl round storms. */
vec3 gas(vec3 q) {
  vec3 s = q;
  // The one great storm, and a string of small ones
  float storm = 0.;
  for (int i = 0; i < 7 * uOne; i++) {
    vec3 r = h3(vec3(float(i) * 7.3, uSeed, 2.));
    float la = i == 0 ? -.36 : (r.x - .5) * 1.5, lo = i == 0 ? .35 : (r.y - .5) * 3., w = i == 0 ? .25 : .05 + r.z * .06;
    vec3 c = vec3(sin(lo) * cos(la), sin(la), cos(lo) * cos(la));
    vec3 d = s - c; d.y *= 1.9;
    float k = length(d) / w;
    float turn = exp(-k * k * .8) * 4.;
    float cs = cos(turn), sn = sin(turn);
    vec2 e = mat2(cs, -sn, sn, cs) * vec2(d.x, d.y);
    s = mix(s, vec3(c.x + e.x, c.y + e.y / 1.9, s.z), smoothstep(2.2, 0., k));
    storm = max(storm, smoothstep(1.05, .75, k) * (i == 0 ? 1. : .6));
  }
  float lon = atan(s.x, s.z);
  float shear = sin(s.y * 17. + uSeed) * .6;
  vec3 f = vec3((lon + shear) * 2.2, s.y * 9., uSeed);
  vec2 w = vec2(fbm(f * vec3(1.3, 1.6, 1.), 5), fbm(f * vec3(1.3, 1.6, 1.) + 9.2, 5)) - .5;
  float fine = fbm(vec3((lon + shear) * 5. + w.x * 5., s.y * 34. * uDetail + w.y * 9., uSeed + 3.), 6);
  float y = s.y + w.y * .085 + w.x * .03;
  float band = vnoise(vec3(y * 9., uSeed * 3., 1.)) * .62 + vnoise(vec3(y * 23., uSeed, 5.)) * .38;
  float t = clamp((band - .5) * 1.9 + .5 + (fine - .5) * .75, 0., 1.);
  vec3 col = t < .33 ? mix(uT[0], uT[1], t * 3.) : t < .66 ? mix(uT[1], uT[2], t * 3. - 1.) : mix(uT[2], uT[3], t * 3. - 2.);
  col = mix(col, mix(uT[0], uT[1], fine) * vec3(1.12, .86, .8), storm * .75);
  return mix(col, uT[0] * .9, smoothstep(.72, 1., abs(q.y)) * .5);
}` : `
vec3 spot(ivec2 at) {
  vec2 v = (vec2(float(at.x) + .5, uAt.w - float(at.y) - .5) - uAt.xy) / uAt.z;
  v.y = -v.y;
  return vec3(v, sqrt(max(0., 1. - dot(v, v)))) * (1. + texelFetch(uLand, at, 0).x);
}`}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uAt.w - gl_FragCoord.y);
  vec2 v = (px - uAt.xy) / uAt.z;
  v.y = -v.y;
  float r2 = dot(v, v), r = sqrt(r2);
  float toSun = dot(normalize(v + 1e-5), normalize(uSun.xy + 1e-5));
  // Air outside the disc: a bright thread on the day side that fades fast
  if (r > 1.) {
    float day = smoothstep(-.55, .85, toSun + uSun.z * .5);
    float a = (exp(-(r - 1.) * 70.) * .85 + exp(-(r - 1.) * 14.) * .3) * day * uHasAir;
    o = vec4(uAir * a, a);
    return;
  }
  vec3 n = vec3(v, sqrt(max(0., 1. - r2)));
  vec3 q = lean(n);
  vec3 col; float lit;
  ${isGas ? 'col = gas(q);\n  lit = dot(n, uSun);' : `
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 land = texelFetch(uLand, at, 0);
  float base = dot(n, uSun);
  // Slope from the neighbours either side; at the very limb there are none, so trust the sphere
  vec3 nn = normalize(cross(spot(at + ivec2(1, 0)) - spot(at - ivec2(1, 0)), spot(at + ivec2(0, 1)) - spot(at - ivec2(0, 1))));
  nn = normalize(mix(n, nn, .8 * smoothstep(.02, .14, n.z)));
  // Relief must not light the far side
  lit = mix(dot(nn, uSun), base, smoothstep(.0, -.22, base));
  float k = clamp(land.y + land.z * .5 + land.x * 2.5, 0., 1.);
  col = k < .33 ? mix(uT[0], uT[1], k * 3.) : k < .66 ? mix(uT[1], uT[2], k * 3. - 1.) : mix(uT[2], uT[3], k * 3. - 2.);
  if (uHasAir > .5 && uKind == 2) {
    float cloud = smoothstep(.54, .72, land.w);
    col = mix(col, vec3(.97, .98, 1.), cloud * .7);
    lit = mix(lit, base + (land.w - .5) * .5, cloud * .8);
  }`}
  // Paint, not a gradient: day, half-tone and night with narrow soft joins
  float day = .1 + .34 * smoothstep(-.06, .1, lit) + .38 * smoothstep(.2, .36, lit) + .2 * smoothstep(.55, .95, lit);
  vec3 night = vec3(.055, .05, .16);
  vec3 half_ = col * vec3(.62, .55, .86);
  vec3 c = mix(night + col * .035, half_, smoothstep(.1, .5, day));
  c = mix(c, col * 1.06, smoothstep(.42, .84, day));
  c += col * smoothstep(.8, 1.02, day) * .12;
  float sunny = smoothstep(-.25, .5, dot(n, uSun));
  // Air seen edge-on, and the limb falling away where there is none
  float edge = 1. - n.z;
  if (uHasAir > .5) c = mix(c, uAir * 1.08, clamp(pow(edge, 3.2) * 1.05, 0., .92) * sunny);
  else c *= 1. - pow(edge, 5.) * .35;
  if (uKind == 3) c *= mix(1., .7, pow(edge, 2.4));
  float aa = clamp((1. - r) * uAt.z, 0., 1.);
  float under = uHasAir * smoothstep(-.55, .85, toSun + uSun.z * .5);
  o = vec4(mix(uAir * under, min(c, 1.) * uDim, aa), max(aa, under));
}`;

type Pass = 'land' | 'ground' | 'gas';
interface Bench { start: (p: Pass) => void; done: (p: Pass) => boolean; canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; use: (p: Pass) => (name: string) => WebGLUniformLocation | null; land: WebGLTexture; frame: WebGLFramebuffer }
let bench: Bench | null = null;

function setUp(): Bench {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true })!;
  gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const source: Record<Pass, () => string> = { land: () => LAND, ground: () => LIGHT(false), gas: () => LIGHT(true) };
  const made = new Map<Pass, WebGLProgram>();
  const checked = new Set<Pass>();
  /** Hand the programs to the driver. It works on them by itself until somebody asks how it went. */
  const start = (pass: Pass) => {
    if (made.has(pass)) return;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, source[pass]()]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    made.set(pass, prog);
  };
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  /** Asking is also what keeps the driver's work moving. */
  const done = (pass: Pass) => !parallel || !!gl.getProgramParameter(made.get(pass)!, parallel.COMPLETION_STATUS_KHR);
  const use = (pass: Pass) => {
    start(pass);
    const prog = made.get(pass)!;
    if (!checked.has(pass)) {
      checked.add(pass);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`worlds, ${pass}: ${gl.getAttachedShaders(prog)?.map((s) => gl.getShaderInfoLog(s)).join(' ')}`);
    }
    gl.useProgram(prog);
    return (name: string) => gl.getUniformLocation(prog, name);
  };
  const land = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, land);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return { start, done, canvas, gl, use, land, frame: gl.createFramebuffer()! };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Start on the planet painters early: compiling one when a planet is first wanted stops the picture for half a second. */
export function warmWorlds(): void {
  const b = (bench ??= setUp());
  const all = ['land', 'ground', 'gas'] as const;
  for (const p of all) b.start(p);
  const wait = () => {
    if (!all.every(b.done)) return void setTimeout(wait, 50);
    // The last of the work is put off until something is drawn, so draw something tiny
    const c = document.createElement('canvas').getContext('2d')!;
    for (const kind of ['rock', 'gas'] as const) world(c, 4, 4, 4, { kind, tones: ['#000000', '#000000', '#000000', '#000000'] });
  };
  wait();
}

/** Paint a world with its centre at x, y. Only the part that is on the canvas is worked out. */
export function world(c: Ctx, x: number, y: number, r: number, w: World): void {
  bench ??= setUp();
  if (bench.gl.isContextLost()) bench = setUp();
  const { canvas, gl, use, land, frame } = bench;
  const reach = r * 1.25;
  const [x0, y0] = [Math.max(0, Math.floor(x - reach)), Math.max(0, Math.floor(y - reach))];
  const [x1, y1] = [Math.min(c.canvas.width, Math.ceil(x + reach)), Math.min(c.canvas.height, Math.ceil(y + reach))];
  if (x1 <= x0 || y1 <= y0) return;
  [canvas.width, canvas.height] = [x1 - x0, y1 - y0];
  gl.viewport(0, 0, canvas.width, canvas.height);
  const { light = -2.4, full = 0.45 } = w;
  const flat = Math.sqrt(1 - full * full);
  const draw = (pass: Pass) => {
    const at = use(pass);
    gl.uniform4f(at('uAt'), x - x0, y - y0, r, canvas.height);
    gl.uniform3f(at('uSun'), Math.cos(light) * flat, -Math.sin(light) * flat, full);
    gl.uniform3fv(at('uT'), w.tones.flatMap(rgb));
    gl.uniform3fv(at('uAir'), w.air ? rgb(w.air) : [0, 0, 0]);
    gl.uniform1f(at('uHasAir'), w.air ? 1 : 0);
    gl.uniform1f(at('uSeed'), w.seed ?? 5);
    gl.uniform1f(at('uDetail'), w.detail ?? 1);
    gl.uniform1f(at('uDim'), w.dim ?? 0.8);
    gl.uniform1i(at('uKind'), { moon: 0, rock: 1, ice: 2, gas: 3 }[w.kind]);
    gl.uniform1i(at('uOne'), 1);
    gl.uniform1i(at('uLand'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  if (w.kind === 'gas') draw('gas');
  else {
    gl.bindTexture(gl.TEXTURE_2D, land);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, canvas.width, canvas.height, 0, gl.RGBA, gl.FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, land, 0);
    // Some phones only draw to half floats
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, canvas.width, canvas.height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    draw('land');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, land);
    draw('ground');
  }
  c.drawImage(canvas, x0, y0);
}
