import * as THREE from 'three';
import { dice } from './toon.ts';
import ridges from '../art/stonewash.webp';

const opacity = { value: 0 };
let map: THREE.Texture | undefined;

/** The same hand-painted striations on the cliff, loose rock and arena floor.
 * Project in world space so neighbouring chunks carry on the same strata. */
export function striate(mat: THREE.MeshToonMaterial, scale = 540, amount = 1): void {
  if (!map) {
    map = new THREE.TextureLoader().load(ridges, () => {
      opacity.value = 1;
    });
    map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
    map.anisotropy = 4;
  }
  const before = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + ':mineral';
  mat.onBeforeCompile = function (s, renderer) {
    before.call(this, s, renderer);
    Object.assign(s.uniforms, { uRock: { value: map }, uWash: opacity, uSizeRock: { value: new THREE.Vector2(scale, amount) } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRock;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRock = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uRock;
        uniform float uWash;
        uniform vec2 uSizeRock;
        varying vec3 vRock;
        float strokes(vec2 uv) {
          float a = texture2D(uRock, uv).r;
          float b = texture2D(uRock, uv * vec2(-2.2, 2.8) + .51).r;
          return (a - .566) + .43 * (b - .566);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec3 p = vRock / uSizeRock.x;
        vec3 n = normalize(cross(dFdx(vRock), dFdy(vRock)));
        vec3 face = n * n;
        float chalk = strokes(p.xz) * face.y
          + strokes(vec2(p.x + p.z * .68, p.y * 1.42)) * (face.z + face.x);
        float strength = uWash * uSizeRock.y;
        vec3 stone = diffuseColor.rgb * max(.24, 1. + 3.75 * chalk);
        stone += vec3(.24,.18,.14) * smoothstep(.11,.32,chalk);
        diffuseColor.rgb = mix(diffuseColor.rgb, stone, strength);`,
      );
  };
}
const { sin, cos, PI } = Math;
const chips = new Map<number, THREE.BufferGeometry>();

/** Fractured, undercut slabs. Each layer follows the same fault lines, with a
 * sloping cap, a narrow break under its lip and a skirt buried in the slope. */
export function chipped(seed: number): THREE.BufferGeometry {
  const had = chips.get(seed);
  if (had) return had;
  const d = dice(seed + 11);
  const n = 6 + (seed % 4);
  const pos: number[] = [];
  const faces: number[] = [];
  const shear = (d() - 0.5) * 0.43;
  const slope = (d() - 0.5) * 0.46;
  const crest = 0.33 + d() * 0.45;
  const edges = Array.from({ length: n }, (_, i) => ({
    angle: ((i + (d() - 0.5) * 0.55) * 2 * PI) / n,
    r: 0.45 + d() * 0.16,
    split: d() - 0.5,
  }));
  const bands = [
    [-0.55, 0.99],
    [-0.025, 1],
    [0.18, 0.8],
    [0.205, 0.9],
    [0.395, crest],
  ] as const;
  bands.forEach(([h, radius], layer) => {
    edges.forEach(({ angle, r, split }, i) => {
      const a = angle + 0.1 * h;
      const width = r * radius * (0.94 + 0.13 * d());
      const x = sin(a) * width + shear * h;
      const z = cos(a) * width;
      pos.push(x, h + slope * x + split * 0.14, z);
      if (!layer) return;
      const j = (layer - 1) * n + i,
        k = (layer - 1) * n + ((i + 1) % n);
      faces.push(j, k, j + n, k, k + n, j + n);
    });
  });
  const cap = pos.length / 3;
  pos.push(shear * 0.52, 0.5, 0.06, -shear * 0.52, -0.6, 0);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push(cap, cap - n + i, cap - n + j, cap + 1, j, i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const flat = g.setIndex(faces).toNonIndexed();
  flat.computeVertexNormals();
  chips.set(seed, flat);
  return flat;
}
