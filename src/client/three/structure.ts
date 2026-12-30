import * as THREE from 'three';
import type { V3 } from './toon.ts';
import type { FilmSet } from './stages.ts';

interface Section {
  transfer: THREE.Matrix4;
  color: THREE.Color;
}
const up = new THREE.Vector3(0, 1, 0);
const rgb = new Map<string, THREE.Color>();
function pigment(hex: string, strength: number) {
  if (!rgb.has(hex)) rgb.set(hex, new THREE.Color(hex));
  return rgb.get(hex)!.clone().multiplyScalar(strength);
}

export interface Atmosphere {
  haze: string;
  start: number;
  end: number;
  light: V3;
  dark?: { value: number };
}

/** Repeat beams, glazing and pipework in two GPU batches. All measurements are
 * in set coordinates. Windows stay lit when the sun goes behind the shroud. */
export class Structure {
  private readonly blocks: Section[] = [];
  private readonly pipes: Section[] = [];
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, strength = 1, yaw = 0): void {
    const transfer = new THREE.Matrix4()
      .makeRotationY(yaw)
      .scale(new THREE.Vector3(w, h, d))
      .setPosition(x, y, z);
    this.blocks.push({ transfer, color: pigment(color, strength) });
  }
  beam(a: V3, b: V3, w: number, d: number, color: string, strength = 1): void {
    this.line(this.blocks, a, b, w, d, color, strength);
  }
  pipe(a: V3, b: V3, r: number, color: string, strength = 1): void {
    this.line(this.pipes, a, b, r, r, color, strength);
  }
  private line(list: Section[], a: V3, b: V3, w: number, d: number, color: string, strength: number) {
    const vector = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const h = vector.length();
    if (h < 0.0001) return;
    const turn = new THREE.Quaternion().setFromUnitVectors(up, vector.normalize());
    const transfer = new THREE.Matrix4().compose(new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), 0.5), turn, new THREE.Vector3(w, h, d));
    list.push({ transfer, color: pigment(color, strength) });
  }
  bend(path: V3[], r: number, color: string, strength = 1): void {
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
    const pts = curve.getPoints(path.length * 4);
    for (let i = 1; i < pts.length; i++) this.pipe(pts[i - 1]!.toArray(), pts[i]!.toArray(), r, color, strength);
  }
  build(s: FilmSet | null, name: string, air: Atmosphere): THREE.Group {
    const root = new THREE.Group();
    s?.add(root);
    root.name = name;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        haze: { value: new THREE.Color(air.haze) },
        limits: { value: new THREE.Vector2(air.start, air.end) },
        sun: { value: new THREE.Vector3(...air.light).normalize() },
        night: air.dark ?? { value: 0 },
      },
      vertexShader: `
        uniform vec3 haze, sun;
        uniform vec2 limits;
        uniform float night;
        varying vec3 vLight;
        void main() {
          mat4 world = modelMatrix * instanceMatrix;
          vec4 p = viewMatrix * world * vec4(position, 1.);
          vec3 n = normalize(mat3(world) * normal);
          float shine = max(max(instanceColor.r,instanceColor.g),instanceColor.b);
          float lit = smoothstep(.98,1.3,shine);
          float side = dot(n,sun);
          float intensity = .46 + .48 * max(side,0.) + n.y * .16;
          vec3 shade = mix(vec3(.61,.77,1.06), vec3(1.08,1.,.91),smoothstep(.05,.24,side));
          vec3 day = instanceColor * mix(shade*intensity,vec3(1.),lit);
          vec3 litAtNight = day * vec3(.033,.084,.23) + vec3(.003,.007,.019);
          vec3 lighting = mix(day,litAtNight,night * (1.-lit));
          float mist = smoothstep(limits.x,limits.y,-p.z);
          vLight = mix(lighting,haze * (1. - night*.94),mist * mix(.97,.63,lit));
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 vLight;
        void main() {
          gl_FragColor = vec4(vLight,1.);
        }`,
    });
    s?.own(mat);
    for (const list of [this.blocks, this.pipes]) {
      if (!list.length) continue;
      const geo = list === this.blocks ? new THREE.BoxGeometry() : new THREE.CylinderGeometry(1, 1, 1, 12);
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((part, i) => {
        mesh.setColorAt(i, part.color);
        mesh.setMatrixAt(i, part.transfer);
      });
      s?.own(mesh, geo);
      mesh.frustumCulled = false;
      root.add(mesh);
      list.length = 0;
    }
    return root;
  }
}
