import * as THREE from 'three';
import { NOISE } from './heavens.ts';
import type { FilmSet } from './stages.ts';
import { dice } from './toon.ts';

const { PI, tan, sin, cos } = Math;

/** Position in the establishing view, in fractions of width and height.
 * All angles are in radians. The camera then moves independently of the sky. */
export interface Orbit {
  x: number;
  y: number;
  r: number;
  tilt?: number;
  open?: number;
  dim?: number;
  light?: number;
  full?: number;
}
export type Colourway = 'navy' | 'red' | 'blue' | 'fire' | 'aqua' | 'orchid' | 'violet';
const CLOUDS: Record<Colourway, [string, string, string, number]> = {
  navy: ['#020617', '#1a4590', '#91c0ff', 0.48],
  red: ['#090516', '#813049', '#fc976c', 0.64],
  blue: ['#050b24', '#264fb1', '#87d4ff', 0.86],
  fire: ['#0a0713', '#742a3a', '#ef6450', 0.77],
  aqua: ['#021423', '#117978', '#a2ffc7', 1.18],
  orchid: ['#100922', '#bd557e', '#fed39f', 1.27],
  violet: ['#060828', '#424199', '#fc7ce7', 1.09],
};

// In the film and the game the ship and the planet share a perspective
// projection. Reserve the last strip of depth for astronomical distances.
// This also keeps small fighters in front of the near arc of very wide rings.
export const WORLD_VERTEX = /* glsl */ `
  varying vec3 vP, vN, vEye;
  void main() {
    vP = position;
    vN = normalMatrix * normal;
    // A longer lens for the astronomical scale keeps a nearby ring from
    // sweeping across the whole frame when the action camera goes wide.
    vec4 eye = modelViewMatrix[3];
    vec3 local = mat3(modelViewMatrix) * position;
    eye.xyz += vec3(local.xy,local.z*.24);
    vEye = -vec3(eye.xy*.24,eye.z);
    gl_Position = projectionMatrix * eye;
    gl_Position.z = gl_Position.w * (.99977 + .0002 * clamp(vEye.z/20000., 0., 1.));
  }`;

const SKY = /* glsl */ `
  uniform vec3 sky, mist, flare;
  uniform float weight, time;
  varying vec3 ray;
  ${NOISE}
  void main() {
    vec3 n = normalize(ray);
    vec3 p = vec3(n.x, n.y+.266*n.x, n.z)*vec3(4.7,13.,4.);
    float t = time*.0032;
    float w = fbm(p+vec3(t, 0., 11.));
    p.y += 1.08*w;
    float field = fbm(p*2.35+vec3(15., t, 3.));
    float light = exp(-abs(p.y+1.58+field*.7)*4.9) + exp(-abs(p.y-3.38-.84*w)*3.41);
    float veil = w*field + .28*noise(11.*p+4.*field);
    float lace = max(0., .48-abs(field-.57)*3.)*pow(w,2.);
    float dust = smoothstep(.22,.84,veil)*.49 + .24*lace;
    vec3 col = sky*(.67+1.14*w);
    col += .24*mist*weight*dust;
    col += mix(mist,flare*.48,clamp(dust*1.8,0.,1.))*weight * (1.4*dust+.25)*light;
    gl_FragColor = vec4(col,1.);
  }`;

const RINGS = /* glsl */ `
  // Density across the C, B, A and F rings, including the Cassini division.
  float band(float a, float b, float x) {
    float d=min(.076, fwidth(x))*.54+.0007;
    return smoothstep(a-d,a+d,x)-smoothstep(b-d,b+d,x);
  }
  float ice(float r) {
    return .18*band(1.12,1.267,r) + .44*band(1.28,1.52,r)
         + .94*band(1.527,1.949,r) + .15*band(1.96,2.018,r)
         + .74*band(2.03,2.193,r) + .57*band(2.21,2.27,r)
         + .28*band(2.28,2.29,r) + .68*band(2.33,2.343,r);
  }`;

const STRATA = /* glsl */ `
  uniform vec3 light;
  uniform float time, dim, rings;
  varying vec3 vP, vN, vEye;
  ${NOISE}
  ${RINGS}
  void main() {
    vec3 p = normalize(vP);
    float lat = p.y;
    // Differential rotation. High cloud streaks pass over the deeper belts.
    float u = time * (.023 + .008*cos(lat*21.) + .002*sin(lat*63.));
    vec2 wind = mat2(cos(u),-sin(u),sin(u),cos(u))*p.xz;
    vec3 q = vec3(wind,lat);
    float billow = fbm(q*vec3(11.8,11.8,20.)+vec3(5.,10.,4.2));
    float wave = .007*sin(26.*wind.x+billow*6.)+.037*(billow-.5);
    float y = lat + wave*.47;
    float stripe = noise(vec3(y*73.,8.1,3.))-.5;
    float fine = noise(vec3((y+wave*.24)*226.,7.1,4.4))-.5;
    float g = sin(y*19.+.26)+.44*sin(y*41.+2.21)+.26*sin(y*64.-.87);
    float level = clamp(.51+.29*g+.29*stripe+.13*fine+.11*billow,0.,1.);
    vec3 dusk = vec3(.064,.012,.058);
    vec3 cream = vec3(1.,.619,.30);
    vec3 orange = vec3(.745,.091,.023);
    vec3 albedo = mix(dusk,orange,smoothstep(.04,.59,level));
    albedo = mix(albedo,cream,smoothstep(.48,.95,level));
    albedo *= 1. + .14*stripe + .2*fine;
    // Towers of ammonia ice build up against the leading edge of each belt.
    float storm = fbm(q*vec3(48.,48.,62.)+billow*2.+vec3(0.,time*.02,0.));
    float curl = wave*1.82 + (storm-.5)*.082;
    float bank = abs(fract((lat+curl)*2.8+.024)-.5);
    float high = (.14-bank)*6.2 + .64*(billow-.5)+.46*(storm-.5);
    vec3 cloud = mix(vec3(.84,.145,.093),vec3(1.65,1.03,.57),smoothstep(.025,.68,high));
    albedo = mix(albedo, cloud, (.16+.46*edge(.12, high)+.29*edge(.42,high))*smoothstep(-.1,.23,high));
    float n = dot(p,light);
    float lambert = smoothstep(-.04,1.,n*.92+.19);
    float ndv = clamp(dot(normalize(vEye),normalize(vN)),0.,1.);
    vec3 night = vec3(.0007,.002,.014)+vec3(.006,.009,.036)*albedo;
    vec3 shade = albedo*vec3(.99,.85,.98)*(.21+.98*lambert);
    vec3 col = mix(night,shade,smoothstep(-.07,.51,n));
    if(rings>.5) {
      float z = -p.y/light.y;
      float radius = length(p.xz+z*light.xz);
      col *= 1.-.79*step(.0,z)*ice(radius);
    }
    float glow = pow(1.-ndv,4.);
    col += vec3(.034,.069,.132)*glow*.24;
    col += vec3(1.61,.48,.14)*smoothstep(.05,.82,n) * (glow+.07*lambert);
    col += vec3(1.39,1.12,.79)*pow(1.-ndv,13.)*smoothstep(.3,.9,n);
    gl_FragColor = vec4(col*dim,1.);
  }`;

const ANNULUS = /* glsl */ `
  uniform vec3 light;
  uniform float time, dim;
  varying vec3 vP;
  ${NOISE}
  ${RINGS}
  void main() {
    float r = length(vP.xz);
    float d = ice(r);
    if (d<.006) discard;
    float f = min(.9,fwidth(r));
    float s = noise(vec3(36.*r,1.9,4.));
    float w = 1. - smoothstep(.002,.035,f);
    float dust = w*noise(vec3(r*342.,.34,2.)) + .5*(1.-w);
    float stripe = (.26+.33*s+.55*dust+.19*d);
    float grains = hash3(floor(vP*1400.+time*.3));
    float along = max(0.,-dot(vP,light));
    float lit = smoothstep(.97,1.031,length(vP+light*along));
    float day = smoothstep(-1.92,1.82,dot(vP,light));
    vec3 night = vec3(.011,.012,.035);
    vec3 color = mix(vec3(.149,.07,.064),vec3(1.86,1.02,.48),day*.92+.07);
    color = mix(night,color,lit);
    color *= stripe*(.63+.18*grains)*(.39+.44*day);
    color += vec3(1.,.76,.52)*w*band(1.807,1.819,r)*lit*day;
    gl_FragColor = vec4(color*dim,clamp(d*(.38+stripe*.66),0.,.938));
  }`;

const AUREOLE = /* glsl */ `
  uniform vec3 light;
  uniform float dim;
  varying vec3 vP,vN,vEye;
  void main(){
    float d=abs(dot(normalize(vN),normalize(vEye)));
    float sun=dot(normalize(vP),light);
    float glow=exp(-17.*abs(d-.448));
    float soft=exp(-4.*abs(d-.448));
    vec3 col=mix(vec3(.02,.045,.136),vec3(.94,.26,.068),smoothstep(.04,.94,sun));
    float spark=pow(max(.0,dot(normalize(vP.xy),normalize(light.xy))),96.);
    gl_FragColor=vec4(dim*(col*(glow*.35+soft*.066)+vec3(1.,.42,.096)*spark*(glow*1.85+.16*soft)),1.);
  }`;

function starfield(time: THREE.Uniform<number>) {
  const random = dice(631);
  const pos = [],
    attr = [];
  for (let i = 0; i < 5400; i++) {
    const x = random() * 2 - 1;
    const y = random() * 1.65 - 0.82;
    pos.push(x, y, -1);
    attr.push(0.74 + 2.42 * random() ** 5, random() * 6.28, random());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('star', new THREE.Float32BufferAttribute(attr, 3));
  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: { time },
    vertexShader: `attribute vec3 star; varying vec3 vStar;
      void main(){
        vStar=star;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*mat3(modelMatrix)*position,1.);
        gl_Position=p.xyww;
        gl_PointSize=1.15+star.x;
      }`,
    fragmentShader: `uniform float time; varying vec3 vStar;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r2=dot(p,p);
        if(r2>.25)discard;
        float light=(.8+.18*sin(time*(1.1+vStar.z)+vStar.y))*vStar.x*.36;
        vec3 c=mix(vec3(.35,.57,1.),vec3(1.,.83,.68),vStar.z);
        gl_FragColor=vec4(c*light,exp(-18.*r2));
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
  });
  const field = new THREE.Points(geo, mat);
  field.name = 'distant stars';
  field.frustumCulled = false;
  field.renderOrder = -250;
  return field;
}

const origin = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
export const RANGE = 11600;

/** Converts a desired mid-shot silhouette to a point and radius in space.
 * A sphere subtends asin(radius/distance) at the observer. */
export function layout(body: THREE.Group, o: Orbit, fov: number, distance = RANGE) {
  const h = 2 * tan((fov * PI) / 360);
  body.position.set(((o.x - 0.5) * h * 16) / 9, (0.5 - o.y) * h, -1).multiplyScalar(distance);
  body.scale.setScalar((distance * h * o.r) / Math.hypot(1, 0.24 * h * o.r));
  const axis = body.position.clone();
  axis.z *= 1 / 0.24;
  body.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(origin, axis, up));
  body.rotateZ(-(o.tilt ?? -0.22));
  body.rotateX(Math.asin(o.open ?? 0.12));
}

export function gasGiant(time: THREE.Uniform<number>, o: Orbit) {
  const giant = new THREE.Group();
  giant.name = 'Saturn';
  const side = o.x >= 0.5 ? -1 : 1;
  const light = new THREE.Vector3(side * 0.83, 0.58, o.full ?? 0.046).normalize();
  if (o.light !== undefined) light.set(cos(o.light), -sin(o.light), o.full ?? 0.08).normalize();
  light.applyAxisAngle(new THREE.Vector3(0, 0, 1), o.tilt ?? -0.22);
  light.applyAxisAngle(new THREE.Vector3(1, 0, 0), -Math.asin(o.open ?? 0.12));
  const uniforms = { time, light: { value: light }, dim: { value: o.dim ?? 1 }, rings: { value: 1 } };
  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(1, 128, 80),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: WORLD_VERTEX,
      fragmentShader: STRATA,
    }),
  );
  clouds.name = 'ammonia ice and gas bands';
  clouds.scale.y = 0.919;
  const rings = new THREE.Mesh(
    new THREE.RingGeometry(1.09, 2.39, 256).rotateX(-PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: WORLD_VERTEX,
      fragmentShader: ANNULUS,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  rings.name = 'equatorial rings';
  rings.renderOrder = -190;
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 96, 64),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: WORLD_VERTEX,
      fragmentShader: AUREOLE,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.scale.y = 0.919;
  halo.renderOrder = -200;
  giant.add(clouds, rings, halo);
  giant.traverse((o) => {
    o.frustumCulled = false;
  });
  return giant;
}

/** The dome has no translation. Worlds move much more slowly than the fleet
 * as the camera travels. Both see the camera's real pitch, roll and zoom. */
export class DeepSpace {
  readonly root = new THREE.Group();
  readonly time = new THREE.Uniform(0);
  private readonly bodies: [THREE.Group, Orbit][] = [];
  private readonly motion: ((t: number, fov: number) => void)[] = [];
  private fov = 0;
  constructor(color: Colourway | null = 'navy') {
    if (!color) return;
    const [sky, mist, flare, weight] = CLOUDS[color];
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          time: this.time,
          sky: { value: new THREE.Color(sky) },
          mist: { value: new THREE.Color(mist) },
          flare: { value: new THREE.Color(flare) },
          weight: { value: weight },
        },
        vertexShader: `varying vec3 ray;void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*mat3(modelMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
        fragmentShader: SKY,
      }),
    );
    this.root.name = 'celestial sphere';
    dome.frustumCulled = false;
    dome.renderOrder = 23;
    this.root.add(dome, starfield(this.time));
  }
  body(object: THREE.Group, position: Orbit) {
    this.root.add(object);
    this.bodies.push([object, position]);
    this.fov = 0;
    return this;
  }
  saturn(o: Orbit) {
    return this.body(gasGiant(this.time, o), o);
  }
  animate(fn: (t: number, fov: number) => void) {
    this.motion.push(fn);
    return this;
  }
  update(t: number, fov: number) {
    this.time.value = t;
    for (const step of this.motion) step(t, fov);
    if (this.fov === fov) return;
    this.fov = fov;
    for (const [group, position] of this.bodies) layout(group, position, fov);
  }
  dispose() {
    releaseScenery(this.root);
  }
}

/** Owning groups contain local buffers. Sprites alone share Three's
 * canonical quad and must leave it alive for the following location. */
export function releaseScenery(root: THREE.Group) {
  root.removeFromParent();
  const materials = new Set<THREE.Material>();
  const geometry = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) geometry.add(o.geometry);
    if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line || o instanceof THREE.Sprite) {
      if (Array.isArray(o.material)) for (const mat of o.material) materials.add(mat);
      else materials.add(o.material);
    }
  });
  for (const mat of materials) mat.dispose();
  for (const g of geometry) g.dispose();
}

export function cosmos(s: FilmSet, color: Colourway | null = 'navy') {
  const space = new DeepSpace(color);
  s.add(space.root);
  s.own(space);
  s.distance(space.root, (t, fov) => space.update(t, fov));
  return space;
}

export function saturn(s: FilmSet, o: Orbit, color: Colourway = 'navy') {
  cosmos(s, color).saturn(o);
}
