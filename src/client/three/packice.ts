import * as THREE from 'three';
import { NOISE } from './heavens.ts';
import type { FilmSet } from './stages.ts';
import { dice, type V3 } from './toon.ts';
import { sea } from './wharf.ts';

type Point = [number, number];

// Keep the side of each perpendicular bisector closer to this floe. Both
// neighbours cut their faces along exactly the same edge before shrinking.
function bisect(cell: Point[], cx: number, cz: number, dx: number, dz: number): Point[] {
  const out: Point[] = [];
  let [x, z] = cell[cell.length - 1]!;
  let h = (x - cx) * dx + (z - cz) * dz;
  for (const pt of cell) {
    const k = (pt[0] - cx) * dx + (pt[1] - cz) * dz;
    if (k > 0 !== h > 0) {
      const t = h / (h - k);
      out.push([x + t * (pt[0] - x), z + t * (pt[1] - z)]);
    }
    if (k <= 0) out.push(pt);
    [x, z] = pt;
    h = k;
  }
  return out;
}

function plates() {
  const d = dice(4412);
  const columns = 31,
    rows = 24;
  const centers = Array.from(
    { length: columns * rows },
    (_, i): Point => [((i % columns) + 0.88 * d() - columns * 0.5) * 202, (Math.floor(i / columns) + 0.87 * d() - rows) * 172],
  );
  const positions: number[] = [],
    edges: number[] = [],
    blue: number[] = [];
  const tri = (a: V3, b: V3, c: V3, x: number, y: number, z: number, tint: number) => {
    positions.push(...a, ...b, ...c);
    edges.push(x, y, z);
    blue.push(tint, tint, tint);
  };
  for (let i = 0; i < centers.length; i++) {
    const [x, z] = centers[i]!;
    if (z > -134 || Math.abs(x) > 1370 - z * 0.52) continue;
    let cell: Point[] = [
      [x - 323, z - 323],
      [x - 323, z + 323],
      [x + 323, z + 323],
      [x + 323, z - 323],
    ];
    for (let j = -2; j <= 2; j++)
      for (let k = -2; k <= 2; k++) {
        const near = centers[i + j * columns + k];
        if (!near || !(j || k)) continue;
        const dx = near[0] - x,
          dz = near[1] - z;
        if (Math.abs(dx) > 524) continue;
        cell = bisect(cell, x + dx * 0.5, z + dz * 0.5, dx, dz);
      }
    // Pressure piles up at the shoreline and two fault lines. Leave the
    // centre of the harbour clear enough to read the list of the liner.
    const fault = Math.min(Math.abs(x + 380 - 0.32 * z - 180 * Math.sin(0.004 * z)), Math.abs(z + 1620 + 0.46 * x + 107 * Math.sin(0.007 * x)));
    const pressure = Math.exp(-fault * 0.011);
    const lift = 3.2 + 3.6 * d() + pressure * (2 + d() ** 2 * 28);
    const size = 0.991 - d() * 0.054 - pressure * 0.134;
    const tint = 0.74 + 0.42 * d();
    const slope = (d() - 0.5) * (0.027 + pressure * 0.53),
      roll = (d() - 0.5) * (0.031 + pressure * 0.46);
    const center: V3 = [x, lift, z];
    const border: V3[] = [];
    let last = cell[cell.length - 1]!;
    for (const v of cell) {
      const segments = 1 + Math.floor(Math.hypot(v[0] - last[0], v[1] - last[1]) / 34);
      for (let j = 1; j <= segments; j++) {
        const f = j / segments;
        const w = size - d() * (0.056 + 0.12 * pressure);
        const u = (last[0] + (v[0] - last[0]) * f - x) * w;
        const t = (last[1] + (v[1] - last[1]) * f - z) * w;
        border.push([x + u, lift + u * slope + t * roll + (d() - 0.33) * (2.8 + 23 * pressure), z + t]);
      }
      last = v;
    }
    let a = border[border.length - 1]!;
    for (const b of border) {
      const aa: V3 = [a[0], -9, a[2]],
        bb: V3 = [b[0], -9, b[2]];
      tri(center, a, b, 1, 0, 0, tint);
      tri(b, a, aa, 0, 0, -1, tint);
      tri(aa, bb, b, -1, -1, 0, tint);
      a = b;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('rim', new THREE.Float32BufferAttribute(edges, 1));
  geo.setAttribute('tone', new THREE.Float32BufferAttribute(blue, 1));
  geo.computeVertexNormals();
  return geo;
}

const frost = /* glsl */ `
  varying vec3 v,n;
  varying float edgeDistance,snow;
  uniform float time;
  ${NOISE}
  void main(){
    vec2 p=v.xz;
    float ridge=fbm(vec3(p*vec2(.004,.008),1.7));
    float powder=fbm(vec3((p+ridge*36.)*vec2(.018,.032),3.1));
    float glass=fbm(vec3(p*.003,6.));
    float stria=noise(vec3((p+vec2(time*119.,ridge*47.))*vec2(.002,.058),3.2+time*.33));
    float incidence=dot(n,normalize(vec3(-.72,.64,-.32)));
    float edgeLight=1.-smoothstep(.01,.09+.18*ridge,abs(edgeDistance));
    float white=smoothstep(.34,.68,.33*ridge+.46*powder+.21*glass);
    vec3 blue=mix(vec3(.006,.022,.068),vec3(.039,.097,.212),glass);
    vec3 c=mix(blue,vec3(.147,.264,.493),white*.73);
    c+=vec3(.054,.122,.19)*edgeLight*powder;
    c+=vec3(.04,.081,.14)*smoothstep(.51,.86,stria)*ridge;
    c*=snow*(.62+.52*smoothstep(.41,.69,incidence)+.4*edge(.78,incidence));
    c=mix(c,vec3(.009,.035,.088),1.-smoothstep(-.18,.004,edgeDistance));
    c=mix(c,vec3(.056,.124,.227),.63*smoothstep(2100.,4200.,-v.z));
    gl_FragColor=vec4(c,1.);
  }
`;

/** Raised sea ice, with an unbroken layer of deep blue brash underneath. */
export function packIce(s: FilmSet, parent: THREE.Group) {
  const geo = plates();
  const time = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: `attribute float rim,tone;
      varying vec3 v,n;
      varying float edgeDistance,snow;
      void main(){
        v=position;n=normal;edgeDistance=rim;snow=tone;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader: frost,
  });
  const ice = new THREE.Mesh(geo, mat);
  ice.name = 'frozen harbour';
  ice.position.y = sea;
  const deep = new THREE.PlaneGeometry(24200, 16200).rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(
    deep,
    new THREE.ShaderMaterial({
      vertexShader: `varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;
      ${NOISE}
      void main(){
        float light=smoothstep(-3110.,-680.,-p.y);
        float brash=fbm(vec3(p*.023,1.));
        gl_FragColor=vec4(mix(vec3(.004,.013,.048),vec3(.047,.107,.231),light)*(.63+.81*brash),1.);
      }`,
    }),
  );
  water.position.set(0, sea, -6900);
  parent.add(water, ice);
  s.own(geo, deep);
  s.tick(({ t }) => (time.value = t));
}
