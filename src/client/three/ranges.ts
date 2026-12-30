import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import { NOISE } from './heavens.ts';

// Angular position and height as seen across the water. Leave an open
// passage between the lights and the sunrise, with a rocky island to port.
type Profile = readonly (readonly [number, number])[];
const summits: Profile = [
  [-1, 0.102],
  [-0.68, 0.091],
  [-0.56, 0.07],
  [-0.51, 0.099],
  [-0.46, 0.109],
  [-0.4, 0.077],
  [-0.334, 0.061],
  [-0.313, 0.053],
  [-0.28, 0.076],
  [-0.258, 0.065],
  [-0.214, 0.092],
  [-0.192, 0.082],
  [-0.162, 0.118],
  [-0.145, 0.102],
  [-0.135, 0.109],
  [-0.086, 0.06],
  [-0.059, 0.048],
  [-0.025, 0.031],
  [0.017, 0.019],
  [0.041, 0.025],
  [0.059, 0.017],
  [0.083, 0.024],
  [0.115, 0.049],
  [0.133, 0.041],
  [0.15, 0.052],
  [0.172, 0.032],
  [0.21, 0.036],
  [0.278, 0.076],
  [0.294, 0.062],
  [0.328, 0.047],
  [0.38, 0.081],
  [0.406, 0.065],
  [0.444, 0.063],
  [0.49, 0.106],
  [0.512, 0.112],
  [0.582, 0.074],
  [0.7, 0.096],
  [1, 0.081],
];
const foothills: Profile = [
  [-1, 0.107],
  [-0.62, 0.084],
  [-0.5, 0.057],
  [-0.49, 0.065],
  [-0.421, 0.041],
  [-0.35, 0.062],
  [-0.324, 0.048],
  [-0.301, 0.056],
  [-0.27, 0.042],
  [-0.239, 0.049],
  [-0.175, 0.031],
  [-0.14, 0.037],
  [-0.093, 0.02],
  [-0.062, 0.029],
  [-0.044, 0.018],
  [-0.015, 0.012],
  [0.027, -0.007],
  [0.108, -0.018],
  [0.162, 0.027],
  [0.19, 0.038],
  [0.22, 0.031],
  [0.265, 0.041],
  [0.293, 0.032],
  [0.366, 0.05],
  [0.401, 0.08],
  [0.423, 0.047],
  [0.478, 0.069],
  [0.53, 0.055],
  [0.635, 0.078],
  [1, 0.113],
];
const islands: Profile = [
  [-1, 0.067],
  [-0.55, 0.046],
  [-0.505, 0.052],
  [-0.452, 0.027],
  [-0.392, 0.055],
  [-0.375, 0.044],
  [-0.35, 0.047],
  [-0.287, 0.023],
  [-0.211, 0.034],
  [-0.174, 0.022],
  [-0.145, 0.024],
  [-0.086, 0.01],
  [-0.067, -0.019],
  [0.049, -0.01],
  [0.074, 0.015],
  [0.086, 0.01],
  [0.103, -0.015],
  [0.134, 0.009],
  [0.151, 0.038],
  [0.163, 0.043],
  [0.174, 0.039],
  [0.19, 0.046],
  [0.202, 0.028],
  [0.214, 0.033],
  [0.247, 0.017],
  [0.264, 0.005],
  [0.29, -0.014],
  [0.342, 0.005],
  [0.44, 0.045],
  [0.51, 0.038],
  [0.563, 0.074],
  [0.72, 0.064],
  [1, 0.06],
];

function hash(x: number, z: number) {
  let a = Math.imul(x, 0x1f123bb5) ^ Math.imul(z, 0x5f356495);
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  return (a ^ (a >>> 15)) / 2147483648;
}
function field(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z);
  let u = x - i,
    v = z - j;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  return (1 - v) * ((1 - u) * hash(i, j) + u * hash(i + 1, j)) + v * ((1 - u) * hash(i, j + 1) + u * hash(i + 1, j + 1));
}

function skyline(profile: Profile, u: number) {
  let i = 1;
  while (i < profile.length - 1 && u > profile[i]![0]) i++;
  const [x0, y0] = profile[i - 1]!,
    [x1, y1] = profile[i]!;
  return y0 + (y1 - y0) * THREE.MathUtils.clamp((u - x0) / (x1 - x0), 0, 1);
}

const shelves = [summits, foothills, islands];
const cache = new Map<Profile, { refs: number; geo: THREE.BufferGeometry }>();
function relief(s: FilmSet, profile: Profile, layer: number) {
  let range = cache.get(profile);
  if (!range) {
    // Erode the seaward slopes into gullies with a displaced crest. This
    // height field is built once and shared by the three visits to the bay.
    const geo = new THREE.PlaneGeometry(1.61, 0.283, 660, 54).rotateX(-Math.PI / 2);
    const positions = geo.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i),
        z = positions.getZ(i);
      const a = x * 18 + layer * 14,
        b = z * 13 + 8;
      const fold = field(a, b);
      const ridge = field(a * 3.7 + fold, b * 2.13);
      const along = z + 0.039 * field(a * 1.2, 6) + 0.011 * ridge;
      const rise = Math.max(0, 1 - Math.abs(along) * 6.9);
      const u = x + 0.19 * along * field(a * 0.8, 4) + 0.009 * fold;
      const h = skyline(profile, u);
      const valley = field(a * 6.3 + 2.2 * fold + ridge, b * 2.61);
      const rock = field(a * 12.5 + fold * 2.5, b * 5.2);
      const drain = 1 + 0.146 * fold + 0.083 * ridge - 0.117 * Math.abs(valley) + 0.044 * rock;
      const high = h * (0.74 + layer * 0.088) * rise * drain - 0.0026 + 0.00145 * rock;
      positions.setY(i, high);
    }
    geo.computeVertexNormals();
    range = { refs: 0, geo };
    cache.set(profile, range);
  }
  range.refs++;
  s.own({
    dispose() {
      if (--range.refs === 0) {
        range.geo.dispose();
        cache.delete(profile);
      }
    },
  });
  return range.geo;
}

const lithograph = /* glsl */ `
  uniform float belt, night, winter, sunset;
  varying vec3 p, normalAt;
  ${NOISE}
  void main(){
    vec3 face=normalize(cross(dFdx(p),dFdy(p)));
    vec3 n=normalize(mix(normalAt,face,.31));
    float side=p.x-.073;
    vec3 dir=normalize(vec3(-side*5.,.41,-.61));
    float channel=fbm(vec3(p.x*60.+p.y*23.,p.y*24.,p.z*53.));
    float ledge=fbm(vec3(p.x*203.+p.y*97.,p.y*80.,p.z*163.)+.53*channel);
    float clump=noise(p*381.);
    float chisel=channel*.21+ledge*.61+clump*.18;
    float angle=dot(dir,n)+.56*(chisel-.5);
    float bounce=smoothstep(-.43,.45,angle);
    float shine=edge(.21,angle)*.74+.26*edge(.55,angle);
    float high=smoothstep(.005,.081,p.y);
    float wood=belt*edge(.465,n.y+.52*(channel-.5))*(1.-smoothstep(.029,.059,p.y));
    vec3 cliff=mix(vec3(.042,.064,.16),vec3(.28,.174,.185),bounce);
    cliff=mix(cliff,vec3(.97,.505,.255),shine*.81);
    vec3 trees=mix(vec3(.013,.067,.12),vec3(.064,.19,.153),bounce);
    trees=mix(trees,vec3(.401,.415,.116),shine*.48);
    trees*=.65+.53*ledge+.39*clump;
    vec3 c=mix(cliff,trees,wood);
    float drifts=n.y*.55+chisel*.65+.36*high-.46*wood;
    float snow=edge(mix(.99,.51,winter),drifts+max(0.,p.y-.048)*3.);
    vec3 ice=mix(vec3(.22,.286,.509),vec3(.615,.539,.642),bounce);
    ice=mix(ice,vec3(1.31,.917,.67),shine);
    c=mix(c,ice,snow);
    c*=.75+chisel*.49;
    c=mix(c,vec3(.64,.6,.48),.72*(1.-smoothstep(.0002,.00135,p.y)));
    // Cooler intervening air separates the headland from the mountains.
    float low=1.-smoothstep(.0,.054,p.y);
    float mist=clamp(.441-.384*belt+low*(.224-.19*belt),0.,1.);
    vec3 haze=mix(vec3(.214,.281,.57),vec3(.91,.488,.39),low*.36+.54*exp(-abs(side)*9.));
    c=mix(c,haze,mist);
    vec3 frozen=(.15+.77*n.y)*mix(vec3(.021,.049,.122),vec3(.126,.233,.47),clamp(.24*bounce+.41*shine+.36*snow,0.,1.));
    frozen*=.46+.91*chisel;
    frozen=mix(frozen,vec3(.043,.098,.24),mist*.63);
    vec3 dusk=c*vec3(.48,.39,.64)+vec3(.019,.008,.041);
    c=mix(c,dusk,sunset);
    c=mix(c,c*vec3(.017,.041,.129)+vec3(.002,.004,.012),night);
    gl_FragColor=vec4(mix(c,frozen,winter*(1.-sunset)),1.);
  }`;

export function coastRanges(s: FilmSet, parent: THREE.Group, sea: number, night: { value: number }, winter: boolean, sunset = false) {
  const distances = [12400, 9160, 6670];
  for (const [i, profile] of shelves.entries()) {
    const depth = distances[i]!;
    const geo = relief(s, profile, i);
    const material = new THREE.ShaderMaterial({
      uniforms: { belt: { value: i * 0.5 }, night, winter: { value: +winter }, sunset: { value: +sunset } },
      vertexShader: `varying vec3 p, normalAt; void main(){
        p=position; normalAt=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: lithograph,
    });
    const m = new THREE.Mesh(geo, material);
    m.name = ['snowcaps', 'coastal hills', 'headlands'][i]!;
    m.scale.setScalar(depth);
    m.position.set(0, sea, -depth);
    parent.add(m);
  }
}
