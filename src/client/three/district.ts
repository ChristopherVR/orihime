import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { FilmSet } from './stages.ts';
import { type V3, dice, glowTexture } from './toon.ts';
import { cable, gleam, haze, lamp, paint, shaft, sheet } from './scenery.ts';
import { type Atmosphere, Structure } from './structure.ts';
import { civilian, traveller } from './travellers.ts';
import { batchCostumes, batchParts } from './batches.ts';
import { walkTogether } from './family.ts';
import { groundWalkers } from './footprints.ts';

const { PI, sin, cos } = Math;
const air: Atmosphere = { haze: '#12365c', start: 915, end: 8380, light: [-0.47, 0.73, 0.48] };
const steel = '#465474',
  trim = '#b17a54',
  girder = '#2b324d',
  warm = '#ffba6e';

/** Glazed pavers pick up warm light from the homes and cool light from the condenser shafts. */
function plaza(s: FilmSet) {
  const geo = new THREE.PlaneGeometry(5400, 6700);
  const shader = {
    name: 'District square',
    uniforms: {
      textureMatrix: { value: new THREE.Matrix4() },
      tDiffuse: { value: null },
      color: { value: new THREE.Color() },
    },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorld;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        vUv=textureMatrix*vec4(position,1.);
        vWorld=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec4 vUv;
      uniform sampler2D tDiffuse;
      varying vec3 vWorld;
      float hash(vec2 p){
        vec3 p3 = fract(p.xyx*vec3(.1031,.103,.0973));
        p3 += dot(p3,p3.yzx + 33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float streak(float x,float width){return width/(width+x*x);}
      void main(){
        vec2 p=vWorld.xz;
        vec3 eye=normalize(cameraPosition-vWorld);
        vec2 uv=p/vec2(118.,94.);
        vec2 dist=abs(fract(uv+.5)-.5);
        float join=1.-smoothstep(.001,.005+fwidth(uv.x)*.55,min(dist.x,dist.y));
        float g=hash(floor(p*vec2(.06,1.1)))-.5;
        float broad=hash(floor(p*vec2(.083,.46)))-.5;
        float grain=g*.69+.34*broad;
        vec3 col=vec3(.008,.017,.034)*(1.+.7*grain+.22*hash(floor(uv)));
        vec2 st = vUv.xy/vUv.w + vec2(broad*.003,grain*.031);
        vec3 reflection = .4 * texture2D(tDiffuse,st).rgb;
        vec2 blur = vec2(.0008,.007 + .005*broad);
        reflection += .21*(texture2D(tDiffuse,st+blur).rgb + texture2D(tDiffuse,st-blur).rgb);
        reflection += .09*(texture2D(tDiffuse,st+2.*blur).rgb + texture2D(tDiffuse,st-2.*blur).rgb);
        float fresnel = pow(clamp(1.-eye.y,0.,1.),3.);
        col += reflection * (.15 + .19 * fresnel) * (.82+.42*grain);
        vec2 bounce=p-.95*eye.xz/max(.018,eye.y)*(330.+grain*16.);
        float f=clamp(-bounce.y*.00022,0.,1.);
        float x=abs(bounce.x+grain*(65.+f*85.));
        float bands=streak(x-635.,4350.)+streak(x-1080.,5600.)*.55;
        float lights=.3+.67*streak(mod(bounce.y+148.,296.)-148.,1950.);
        col+=vec3(1.,.39,.073)*bands*(.42+.43*grain)*lights;
        col+=vec3(.05,.14,.27)*streak(x,62500.)*(.43+.28*grain)*(.35+.7*f);
        col+=vec3(.012,.019,.036)*f;
        col*=1.-.48*join;
        float haze=smoothstep(800.,6500.,-p.y);
        gl_FragColor=vec4(mix(col,vec3(.072,.136,.25),haze),1.);
      }`,
  };
  const floor = new Reflector(geo, { textureWidth: 640, textureHeight: 360, multisample: 0, shader, clipBias: 0.001 });
  floor.rotation.x = -PI / 2;
  s.add(floor, 0, -0.65, -2250);
  s.own(geo, floor.getRenderTarget());
  const shadow = s.add(new THREE.Mesh(geo, new THREE.ShadowMaterial({ opacity: 0.72 })), 0, -0.3, -2250);
  shadow.rotation.x = -PI / 2;
  shadow.receiveShadow = true;
  return floor;
}

function terraces(s: FilmSet, b: Structure) {
  const d = dice(4221);
  for (const sign of [-1, 1]) {
    const x = sign * 705;
    // Service arcade below the upper apartments.
    b.box(sign * 846, 135, -1702, 322, 290, 5220, '#423649');
    for (let bay = 0; bay < 16; bay++) {
      const z = 312 - bay * 291;
      const x = sign * 682;
      const c = bay % 4 === 1 ? '#89bead' : bay % 3 ? '#ffb85e' : '#fa7a45';
      b.box(x, 139, z, 8, 202, 269, '#291f36');
      for (let door = -2; door <= 2; door++) {
        b.box(x - sign * 6, 103, z + 49 * door, 5, 107, 43, c, 1.24);
        b.box(x - sign * 8, 193, z + 49 * door, 5, 36, 43, c, 1.6);
      }
      b.box(x - sign * 47, 232, z, 128, 11, 246, '#60423a');
      b.box(x - sign * 112, 227, z, 6, 14, 250, c, 1.81);
    }
    b.box(sign * 1314, 365, -1910, 1570, 52, 5800, girder);
    for (const y of [343, 382, 395]) b.box(sign * 530, y, -1910, 12, 9, 5800, y === 382 ? trim : '#777592');
    for (const [i, y] of [284, 310, 365].entries()) {
      const pipe = sign * (i === 2 ? 506 : 572);
      b.pipe([pipe, y, 531], [pipe, y, -4250], i === 2 ? 14 : 9, i ? '#7b554c' : '#b3754c');
      for (let z = 470; z > -4200; z -= 296) {
        b.pipe([pipe, y, z], [pipe, y, z - 13], i === 2 ? 18 : 13, '#26273b');
      }
    }
    for (let i = -1; i < 16; i++) {
      const z = 180 - i * 296;
      for (const offset of [-85, 85]) {
        b.box(x, 324, z + offset, 120, 13, 33, '#2c2234');
        b.box(x, 316, z + offset, 96, 5, 21, warm, 1.95);
        if (i % 2) b.box(sign * 535, 361, z + offset, 6, 4, 18, '#aeebff', 2);
      }
      const post = sign * 584;
      b.box(post, 171, z, 39, 342, 41, steel);
      b.box(post, 36, z, 61, 70, 60, girder);
      b.box(post, 83, z, 45, 14, 48, trim);
      for (const end of [-1, 1]) {
        b.beam([post, 190, z], [post, 343, z + 142 * end], 17, 22, steel);
        b.box(post + end * 19, 182, z + 19, 3, 153, 4, '#d89663');
      }
      b.beam([post, 195, z], [post + sign * 170, 346, z], 28, 20, steel);
      b.box(post - sign * 20, 207, z, 3, 49, 17, '#ffac58', 1.84);
      for (const h of [71, 94, 216, 265]) b.box(post, h, z, 45, 5, 47, h === 71 ? trim : '#29273c');
      b.box(post, 42, z + 31, 39, 21, 2, '#222438');
      b.box(post, 42, z + 33, 21, 3, 2, warm, 1.44);
      for (let j = 0; j < 5; j++) b.box(sign * 526, 415, z - j * 59, 4, 52, 4, steel);
      if (i < 7) {
        s.glow('#ff9743', 158, 0.29, sign * 655, 312, z - 51, 0.18);
        gleam(s, '#ff9f48', 0.38, post, z, 175, 224, 9.1);
      }
    }
    for (const y of [412, 435]) b.box(sign * 526, y, -1935, 4, 3, 5170, trim);
    for (let j = 0; j < 34; j++) {
      const z = -550 - j * 133;
      b.box(sign * 1203, 146, z, 216, 292, 128, j % 2 ? steel : girder);
      b.box(sign * 1088, 141, z, 12, 107, 98, '#241b34');
      for (let w = -1; w <= 1; w++) b.box(sign * 1080, 152, z + 32 * w, 3, 82, 27, d() < 0.3 ? '#57759a' : warm, 1.52);
    }
  }
  // The upper districts are linked by two pedestrian bridges across the cavern.
  for (const [level, z] of [
    [808, -2910],
    [1090, -3960],
  ] as const) {
    const width = level > 390 ? 2020 : 1260;
    const half = width / 2;
    b.box(0, level, z, width, 50, 194, steel);
    b.box(0, level - 18, z + 96, width, 9, 14, '#c18152');
    for (const sign of [-1, 1]) {
      const x = sign * (half - 80);
      b.box(x, level * 0.49, z, 80, level, 88, steel);
      b.box(x, level * 0.38, z + 44, 6, level * 0.73, 6, trim);
      for (let a = 0; a < 13; a++) {
        const step = (n: number): V3 => [
          x - sign * half * 0.86 * (1 - cos(((n / 13) * PI) / 2)),
          level - 271 + 214 * sin(((n / 13) * PI) / 2),
          z + 53,
        ];
        b.beam(step(a), step(a + 1), 22, 29, '#636886');
        const [u, v] = step(a);
        b.box(u, (v + level) / 2, z, 9, level - v, 44, girder);
      }
    }
    for (let x = -half; x < half; x += 48) b.box(x, level + 51, z + 88, 3, 54, 4, '#182236');
    for (const y of [level + 56, level + 76]) b.box(0, y, z + 88, width, 3.5, 4, trim);
    for (let x = -half + 100; x < half; x += 220) b.box(x, level - 40, z + 88, 67, 7, 6, '#ffd091', 2.05);
  }
  // Homes on the far side of the square. Leave sight lines to the condensers between towers.
  for (let block = -4; block <= 4; block++) {
    if (block === 1 || block === -2) continue;
    const x = block * 291 - 84;
    const z = -2480 + Math.abs(block) * 107;
    const floors = 2 + Math.floor(2.91 * d()) + (block < 0 ? 1 : 0);
    for (let floor = 0; floor < floors; floor++) {
      const y = 186 * floor;
      const front = z - 15 * floor;
      b.box(x, y + 90, front - 132, 286, 185, 262, floor % 2 ? '#59404a' : '#754a45');
      b.box(x, y + 177, front, 301, 18, 174, steel);
      b.box(x, y + 175, front + 89, 298, 6, 6, trim);
      for (let w = -2; w <= 2; w++) {
        const q = x + w * 53;
        const lamp = d();
        b.box(q, y + 84, front + 2, 49, 94, 5, '#182137');
        b.box(q, y + 84, front + 6, 41, 85, 3, lamp > 0.27 ? (lamp > 0.58 ? '#fecc7b' : '#dc8449') : '#526488', 1.5);
        b.box(q, y + 101, front + 9, 43, 4, 3, girder);
        b.box(q, y + 82, front + 8, 3, 85, 4, girder);
        b.box(q, y + 20, front + 57, 6, 47, 6, steel);
        if (d() > 0.6) b.box(q - 13, y + 85, front + 10, 12, 84, 5, '#90433c');
      }
      for (const h of [12, 40]) b.box(x, y + h, front + 57, 286, 5, 6, trim);
      b.box(x, y + 147, front + 21, 165, 4, 22, '#ffb453', 1.7);
      if (!floor) b.box(x, y + 35, front + 27, 264, 50, 61, '#364356');
    }
    b.pipe([x, floors * 186 - 8, z - 152], [x, floors * 186 + 86, z - 152], 18, steel);
  }
  const distant: THREE.Group[] = [];
  for (let i = 0; i < 20; i++) {
    const x = -935 + i * 94 + d() * 43;
    const z = i % 2 ? -3960 : -2965;
    const deck = i % 2 ? 1115 : 833;
    const o = s.make(
      'footbridge pedestrians',
      (k) => {
        k.limb([0, 3, 0], [0, 56, 0], 8, 11, '#1d2c41', { n: 6 });
        k.stack(
          [
            [44, 16, 10, 13],
            [91, 14, 11, 12],
            [99, 6, 6, 6],
          ],
          '#462e39',
          { n: 7 },
        );
        k.ball(10, 11, 10, '#1a182e', { at: [0, 107, 0], n: 8 });
      },
      x,
      deck,
      z,
      -1.48,
      0.66 + d() * 0.26,
    );
    distant.push(o);
    s.tick(({ t }) => {
      o.rotation.y = -1.48 + 0.65 * sin(i + t * 0.7);
    });
  }
  batchParts(s, distant);
}

/** People have brought the last of their crops below ground. The lamps run
 * along the balconies, with a few lit market stalls along the shopfronts below. */
function market(s: FilmSet, b: Structure) {
  const random = dice(496);
  const greens = ['#427849', '#88af26', '#aa9838', '#4a7b31', '#68aa22'];
  const blades: number[] = [],
    pigment: number[] = [];
  function leaf(root: V3, tip: V3, shade: THREE.Color) {
    const x = root[0] * 0.39 + tip[0] * 0.61;
    const y = root[1] * 0.4 + tip[1] * 0.6;
    const z = (root[2] + tip[2]) * 0.5;
    const vein: V3 = [x * 0.99, y + 4, z];
    for (const face of [1, -1]) {
      const edge: V3 = [x, y, z + face * 10];
      blades.push(...root, ...edge, ...vein, ...vein, ...edge, ...tip);
      for (const a of [0.23, 0.75, 0.62, 0.62, 0.75, 1.22]) {
        const k = a * (face > 0 ? 1 : 0.57);
        pigment.push(shade.r * k, shade.g * k, shade.b * k);
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 10; row++) {
      if (row === 4 || row === 7) continue;
      const z = 340 - row * 296,
        x = side * 491;
      b.box(x, 401, z, 59, 37, 266, '#433239');
      b.box(x, 417, z, 63, 7, 274, '#b57850');
      b.box(x, 391, z, 66, 4, 228, '#ff983f', 1.15);
      b.box(x, 495, z, 71, 13, 267, '#3a2931');
      for (const lamp of [-1, 1]) {
        b.box(x, 487, z + lamp * 63, 18, 3, 109, '#ffb54c', 1.28);
        b.box(x - side * 30, 494, z + lamp * 93, 12, 19, 6, '#60404a');
      }
      for (const dir of [-1, 1]) b.box(x - 25 * side, 446, z + dir * 126, 5, 101, 6, steel);
      for (let i = -11; i <= 11; i++) {
        const at = z + i * 10.7;
        const height = 437 + random() * 38;
        const start: V3 = [x, 418, at];
        for (const q of [-1, 0, 1]) {
          const col = greens[Math.floor(random() * greens.length)]!;
          leaf(start, [x - side * (11 + random() * 25), height - random() * 9, at + q * 21], new THREE.Color(col).multiplyScalar(1.1 + random()));
        }
        if (random() < 0.32) b.box(x - side * 22, height - 9, at, 9, 10, 10, '#ea5532', 1.5);
      }
      if (row < 5) s.glow('#edb247', 172, 0.1, x - side * 36, 465, z);
      if ((row + side) % 3 === 0) {
        // Washing and blankets drying at the edge of the upper apartments.
        for (let i = 0; i < 4; i++) {
          const drop = 46 + random() * 41;
          const at = z + i * 56 - 83;
          b.box(x - side * 26, 588 - drop * 0.5, at, 3, drop, 53, i === 2 ? '#a1533e' : '#bbad92', 1, (random() - 0.5) * 0.27);
          b.box(x - side * 29, 588, at, 4, 7, 48, '#3e3742');
        }
      }
    }
    for (const z of side < 0 ? [333, 29, -1145] : [333, -554]) {
      const x = side * 607;
      b.box(x, 69, z, 107, 129, 212, '#4b3441');
      b.box(x - side * 55, 92, z, 10, 76, 190, '#eb973b', 1.23);
      for (let j = -2; j <= 2; j++) {
        const q = z + j * 46;
        b.box(x - side * 62, 98, q, 6, 85, 4, '#553431');
        for (let i = 0; i < 3; i++) {
          const h = 9 + random() * 23;
          b.box(x - side * 79, 66 + h * 0.5, q + i * 11 - 12, 11, h, 9, i === 1 ? '#ae5242' : '#623733');
        }
      }
      b.box(x - side * 47, 60, z, 95, 9, 219, '#ac7755');
      b.box(x - side * 26, 156, z, 144, 13, 232, '#722329');
      b.box(x - side * 98, 151, z, 5, 28, 233, '#ab4b31');
      b.box(x - side * 98, 138, z, 6, 5, 239, '#ffb45c', 1.61);
      for (const dir of [-1, 1]) {
        const lampZ = z + 96 * dir;
        b.pipe([x - side * 91, 116, lampZ], [x - side * 91, 144, lampZ], 2, girder);
        b.pipe([x - side * 91, 98, lampZ], [x - side * 91, 123, lampZ], 9, warm, 1.53);
        s.glow('#ffa247', 112, 0.18, x - side * 100, 112, lampZ);
      }
    }
  }
  const garden = new THREE.BufferGeometry();
  garden.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
  garden.setAttribute('color', new THREE.Float32BufferAttribute(pigment, 3));
  s.add(new THREE.Mesh(garden, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  s.own(garden);
}

function geothermal(s: FilmSet, b: Structure) {
  const d = dice(715);
  b.box(0, 1216, -5770, 9400, 3310, 960, '#0c1728');
  b.box(0, 2290, -3210, 8900, 430, 6770, '#121a2a');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 96; i++) {
      const x = side * (1720 + d() * 490);
      const z = 560 - d() * 6200;
      b.beam([x, 0, z], [x - side * d() * 560, 2290, z + d() * 360], 120 + d() * 350, 208 + d() * 115, '#24405f', 0.43 + d() * 0.42);
    }
    // High pipes pick up the tungsten glow of the windows below.
    for (let j = 0; j < 3; j++) {
      const x = side * (1410 + j * 99);
      const y = 1260 + j * 112;
      const pts: V3[] = [
        [x, y, -460],
        [x, y, -3080],
        [x, y, -3430],
        [x - side * 140, y, -3730],
        [x - side * 890, y, -3770],
        [x - side * 1040, y - 60, -3770],
        [x - side * 1090, y - 218, -3770],
        [x - side * 1090, 460, -3770],
      ];
      b.bend(pts, 43, steel);
      for (let z = -900; z > -3360; z -= 221) {
        b.pipe([x, y, z], [x, y, z + 26], 52, trim);
        b.pipe([x, y, z + 2], [x, y, z + 9], 54, '#dda15f');
      }
    }
    for (let j = 0; j < 19; j++) {
      const x = side * (550 + d() * 1490);
      const z = -3840 - d() * 1130;
      const h = 860 + d() * 835;
      b.pipe([x, 128, z], [x, h, z], 36 + d() * 135, '#293a54');
      b.box(x, h + 20, z, 13, 98, 13, steel);
      b.box(x, h + 65, z, 13, 10, 13, '#ff6a32', 3.7);
      b.box(x, h - 42, z + 127, 85, 15, 7, warm, 2);
    }
  }
  for (let i = 0; i < 3; i++) {
    const y = 1230 - i * 224;
    const z = -3950 + i * 232;
    for (let j = 0; j < 10; j++) {
      const x = 336 + j * 63;
      b.pipe([x, 475, z], [x, y - 55 + d() * 60, z], 42 + d() * 30, '#3d4c67');
      b.box(x, y, z + 12, 85, 14, 121, '#69cbf6', 1.45);
    }
    const waterfall = new THREE.PlaneGeometry(636, 290, 86, 26);
    const flow = s.add(
      new THREE.Mesh(
        waterfall,
        new THREE.ShaderMaterial({
          uniforms: { time: { value: 0 } },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader: `varying vec2 p;uniform float time;
        void main(){
          p=uv;
          vec3 pos=position;
          pos.z+=110.*sqrt(max(.0,1.-p.y)) + 5.*sin(p.x*25.+time);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
        }`,
          fragmentShader: `varying vec2 p;uniform float time;
        void main(){
          float d=sin(72.*p.x+sin(p.x*42.)*4.+1.2*cos(31.*p.x-1.2*time));
          float stream=sin(275.*p.x+2.*sin(25.*p.x)+4.*cos(time*3.+p.y*1.8));
          float froth=clamp(d*.32+stream*.18+pow(p.y,12.)+.25*sin(time*9.+p.y*8.+p.x*81.),0.,1.);
          gl_FragColor=vec4(mix(vec3(.022,.17,.38),vec3(.41,1.08,1.52),froth),.82+.18*stream);
        }`,
        }),
      ),
      621,
      y - 143,
      z + 80,
    );
    s.own(waterfall);
    s.tick(({ t }) => {
      flow.material.uniforms.time!.value = t + i;
    });
    s.glow('#56ccff', 687, 0.56, 600, y, z + 148, 0.035);
  }
  for (let i = 0; i < 18; i++) {
    const smoke = s.add(
      new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture('smoke'),
          color: '#bfdeff',
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    const x = i % 4 ? 790 + d() * 280 : -1140 + d() * 160,
      y = 1120 + d() * 155,
      z = -3790 + d() * 440;
    s.tick(({ t }) => {
      const p = (t * 0.14 + i * 0.372) % 1;
      smoke.position.set(x - 227 * p + 47 * cos(t * 0.53 + i), y + 570 * p, z);
      smoke.scale.setScalar(110 + p * 523);
      smoke.material.opacity = 0.26 * sin(PI * p);
      smoke.material.rotation = i + t * 0.13;
    });
  }
  for (const dz of [-159, 133]) {
    const z = -3590 + dz;
    b.pipe([-1980, 1850, z], [1980, 1850, z], 54, '#45384c');
    for (let x = -1755; x < 1810; x += 325) b.pipe([x, 1850, z], [x + 22, 1850, z], 68, '#845545');
  }
  for (const x of [-650, 0, 650]) {
    b.pipe([x, 1625, -3590], [x, 2010, -3590], 242, steel);
    for (let y = 1633; y < 2020; y += 82) {
      b.pipe([x, y, -3590], [x, y + 30, -3590], 254, '#1b2034');
      b.pipe([x, y + 7, -3590], [x, y + 12, -3590], 257, y === 1633 ? '#64d5ff' : '#546187', y === 1633 ? 1.82 : 0.83);
    }
    b.pipe([x, 1594, -3590], [x, 1631, -3590], 174, '#62caff', 2.4);
    shaft(s, [x, 1604, -3590], [x * 0.67, 60, -2910], 153, 348, '#6bbeff', 0.34);
    s.glow('#67bdff', 721, 0.56, x, 1532, -3480);
    const fan = new Structure();
    for (let i = 0; i < 6; i++) {
      const a = (PI * i) / 3;
      fan.beam([0, 0, 0], [177 * sin(a), 0, 177 * cos(a)], 34, 20, '#213344');
    }
    const blades = fan.build(s, 'condenser rotor', air);
    blades.position.set(x, 1581, -3590);
    s.tick(({ t }) => {
      blades.rotation.y = t * 1.2 + x;
    });
  }
}

/** Citrus trees under grow lamps in a sunless city. Mesh leaves move in the ventilation draft. */
function orchard(s: FilmSet) {
  for (const [x, z, size] of [
    [-327, -407, 0.86],
    [322, -625, 1],
    [-380, -1355, 1.17],
    [408, -1570, 0.91],
  ] as const) {
    const d = dice(971 + x);
    const trunk = s.make(
      'citrus ' + x,
      (k) => {
        k.lathe(
          [
            [110, 0],
            [114, 9],
            [101, 19],
            [88, 22],
            [84, 44],
            [75, 48],
            [72, 40],
            [0, 40],
          ],
          '#625057',
          { n: 22 },
        );
        k.tube(76, 76, 4, '#382a34', { at: [0, 41, 0], n: 22 });
        k.torus(88, 6, '#c3864e', { at: [0, 33, 0], rot: [PI / 2, 0, 0], n: 24 });
        k.torus(110, 1.8, '#ffb247', { at: [0, 13, 0], rot: [PI / 2, 0, 0], n: 32, glow: 1.53 });
        k.lock(
          [
            [0, 40, 0],
            [-8, 87, 1],
            [0, 134, 8],
            [12, 185, 0],
          ],
          10,
          '#643525',
          { tip: 2, n: 8 },
        );
        for (let i = 0; i < 14; i++) {
          const a = i * 2.4,
            h = 117 + i * 6.7,
            r = 34 + 52 * d();
          k.lock(
            [
              [-5, h * 0.67, 2],
              [r * 0.48 * cos(a), h - 18, r * 0.48 * sin(a)],
              [r * cos(a), h + 19, r * sin(a)],
            ],
            5,
            '#754234',
            { tip: 1, n: 5 },
          );
        }
        k.torus(91, 7, steel, { at: [0, 321, 0], rot: [PI / 2, 0, 0], n: 28 });
        k.torus(92, 4, '#fff8b5', { at: [0, 316, 0], rot: [PI / 2, 0, 0], glow: 1.68, n: 28 });
        for (let i = 0; i < 3; i++) {
          const a = (2 * PI * i) / 3;
          k.limb([cos(a) * 91, 322, sin(a) * 91], [cos(a) * 14, 395, sin(a) * 14], 1.67, 1.67, steel);
        }
        k.limb([0, 381, 0], [0, 421, 0], 4, 3, trim);
        k.limb([0, 410, 0], [Math.sign(x) * 289, 407, 0], 5, 5, girder);
      },
      x,
      0,
      z,
      0,
      size,
    );
    const vertices: number[] = [],
      colors: number[] = [];
    const fruit = new Structure();
    const col = new THREE.Color();
    for (let i = 0; i < 45; i++) {
      const a = i * 2.4,
        r = 36 + d() * 52;
      const u = cos(a) * r,
        v = sin(a) * r;
      const h = 141 + d() * 83;
      for (let leaf = 0; leaf < 92; leaf++) {
        const angle = d() * PI * 2,
          dist = 36 * Math.sqrt(d());
        const X = u + cos(angle) * dist,
          Z = v + sin(angle) * dist,
          Y = h + 21 - 21 * (dist / 36) ** 2 + d() * 16;
        const l = 7 + d() * 17,
          w = l * 0.37;
        const B = angle + d() - 0.5,
          cx = cos(B),
          cz = sin(B);
        const tip = Y - l * (0.11 + d() * 0.63);
        vertices.push(
          X,
          Y,
          Z,
          X + l * cx * 0.67 - w * cz,
          Y + 2,
          Z + l * cz * 0.67 + w * cx,
          X + l * cx,
          tip,
          Z + l * cz,
          X,
          Y,
          Z,
          X + l * cx,
          tip,
          Z + l * cz,
          X + l * cx * 0.67 + w * cz,
          Y - 3,
          Z + l * cz * 0.67 - w * cx,
        );
        col.setHSL(0.213 + d() * 0.092, 0.51 + d() * 0.3, 0.123 + (h - 141) * 0.0031 + d() * 0.12);
        for (const k of [0.54, 1.53, 0.94, 0.44, 0.87, 0.72]) colors.push(k * col.r, k * col.g, k * col.b);
      }
      if (i % 3 !== 0) fruit.pipe([u, h - 1, v], [u, h + 11, v], 6.3, '#ff8522', 1.34);
    }
    const tree = new THREE.BufferGeometry();
    tree.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    tree.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const canopy = new THREE.Mesh(tree, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    trunk.add(canopy, fruit.build(null, 'fruit', air));
    s.own(tree);
    s.tick(({ t }) => {
      canopy.rotation.z = 0.008 * sin(t * 2.14 + x);
    });
    shaft(s, [x, 316 * size, z], [x, 11, z], 64 * size, 145 * size, '#ffce81', 0.105);
    s.glow('#ffdc87', 158 * size, 0.21, x, 293 * size, z);
  }
  // Strings of lights follow the sag of the wires, with residents' balconies behind.
  for (let row = 0; row < 4; row++) {
    const z = -794 - row * 414;
    s.make(
      'market lights ' + row,
      (k) => {
        for (let a = 0; a <= 22; a++) {
          const x = -561 + 51 * a;
          const y = 350 + 0.00034 * x * x + 0.042 * x + row * 28;
          const next = x + 51;
          if (a < 22) k.limb([x, y, 0], [next, 350 + 0.00034 * next * next + 0.042 * next + row * 28, 0], 1.1, 1.1, '#18192b');
          k.tube(2.2, 3, 6, '#30223a', { at: [x, y - 3, 0] });
          k.ball(5, 7.7, 5, a % 4 ? '#ffd078' : '#ff813d', { at: [x, y - 9, 0], glow: 2, n: 7 });
        }
      },
      0,
      0,
      z,
    );
  }
}

/** At the foot of the stair the two signs belong to open service windows.
 * The counter on the right is selling fruit from the trees on the square. */
function counters(s: FilmSet, b: Structure) {
  const rng = dice(217);
  for (const side of [-1,1]) {
    const clinic = side < 0;
    const x = side * 310;
    const coat = clinic ? '#285864' : '#a93e30';
    const edge = clinic ? '#a8ece2' : '#ffc678';
    const lit = clinic ? '#a3e7e7' : '#ffa24c';
    // The counter is below elbow height. A return shelf and an aisle for
    // the attendant separate the forward lip from the rear wall.
    b.box(x,79,-274,173,158,9,girder);
    b.box(x,101,-268,157,94,5,clinic ? '#316473' : '#703333');
    for (const h of [73,96,120,141]) {
      b.box(x,h,-254,163,4,28,trim);
      b.box(x,h-2.3,-241,161,1.5,2,edge,1.56);
      for(let i=-5;i<=5;i++){
        if (h>135 || rng()>.89) continue;
        const px=x+i*13.44, height=7+rng()*10.2;
        if (clinic || i%3) {
          b.box(px,h+2+height*.5,-252,10,height,12,i%3 ? (clinic?'#c4dace':'#cbab64') : coat);
          b.box(px,h+5+height*.43,-245,8,2.42,1,clinic?'#43828b':'#722735');
        } else {
          b.pipe([px,h+2,-252],[px,h+height+2,-252],5.33,'#dd6d32');
          b.pipe([px,h+height+1,-252],[px,h+height+4,-252],5.6,girder);
        }
      }
    }
    for(const sign of [-1,1]){
      const post = x+sign*81;
      b.box(post,80,-265,8,160,20,steel);
      b.pipe([post,59,-151],[post,154,-151],2.7,trim);
      b.beam([post,125,-259],[post,166,-169],5,6,steel);
      b.box(post,56,-202,8,111,103,coat);
      b.box(post,112,-202,8,6,106,trim);
    }
    b.box(x,29,-162,169,58,51,coat);
    b.box(x,11,-136,167,12,4,girder);
    b.box(x,6,-133,155,1.5,1.5,edge,1.4);
    b.box(x,61,-161,178,8,57,clinic?'#b2c4ce':'#925032');
    b.box(x,57,-132,172,3,3,edge,1.29);
    for(let i=-2;i<=2;i++){
      b.box(x+i*33,35,-135,27,29,4,clinic?'#224253':'#773832');
      b.box(x+i*33,35,-132,23,24,3,coat);
    }
    b.box(x,169,-225,187,9,120,girder);
    for(let i=-6;i<=6;i++){
      const a=x+14*i, paint=(!clinic && i%2) ? '#edb978' : coat;
      b.beam([a,174,-223],[a,146,-124],13.94,5.23,paint);
      b.box(a,141,-124,13.94,13,5,paint);
      b.box(a,135,-121,13.94,2.18,3,edge);
    }
    b.box(x,145,-152,157,4,11,lit,2.1);
    s.glow(lit,173,.24,x,134,-162);
    if (clinic) {
      b.box(x,98,-237,45,53,6,'#163d48');
      for (const [w, h] of [[30, 10], [10, 30]] as const) b.box(x,98,-232,w,h,4,'#95f3db',1.43);
      for(const dx of [-57,54]){
        b.box(x+dx,74,-158,31,19,19,'#daebde');
        b.box(x+dx,81,-158,32,3,20,coat);
        b.box(x+dx,84,-158,14,5,4,girder);
        b.box(x+dx,74,-147,3,10,3,coat);
        b.box(x+dx,74,-147,11,3,3,coat);
      }
    } else {
      // Three almost empty crates and a brass scale hanging from the lintel.
      s.make('District 6 ration counter',k=>{
        for(let i=-1;i<=1;i++) {
          const q = 39*i-14;
          for (const m of [-1,1]) {
            k.box(3,17,34,'#a96839',{at:[q+18*m,8,-1],r:.44});
            for (const h of [3,9]) k.box(34,4,2,'#c98753',{at:[q,h,m*16],r:.34});
          }
          for(let j=0;j<9;j++) {
            if (rng() > (i === 0 ? .92 : .61)) continue;
            const px=q+(j%3-1)*10+rng()*2.56, pz=(Math.floor(j/3)-1)*10;
            k.ball(5.57,5.14,5.57,i===1?'#9fbd46':'#ec7623',{n:7,at:[px,7+rng()*5,pz],bare:true});
            k.limb([px,14,pz],[px+3,16,pz-2],1.5,.04,'#448a3d',{n:4,bare:true});
          }
        }
        k.limb([59,87,-5],[59,55,-5],1.29,1.4,girder);
        k.torus(8.1,1.31,'#e2af67',{at:[59,53,-5],n:14,bare:true});
        k.tube(7.6,7.6,2,'#fff3bc',{at:[59,53,-5],rot:[PI/2,0,0],n:14,bare:true});
        k.limb([59,53,-3.65],[61,58,-3.65],1,.43,'#792832',{n:4,bare:true});
        for (const d of [-1,1]) k.limb([59,45,-5],[59+d*14,24,-5],.76,.63,trim,{n:4,bare:true});
        k.tube(15,8,6,'#d19a56',{at:[59,21,-5],n:12,gloss:.54});
      },x,65,-149);
    }
  }
}

export function shelter(s: FilmSet): void {
  s.light('#ffcc88', 2.09, '#9ecaff', '#846575', 1.1, [0.48, 0.82, -0.6], { rim: '#ffd588', shade: '#152d61', reach: 1040 });
  s.scene.background = new THREE.Color('#0d162a');
  const b = new Structure();
  const floor = plaza(s);
  terraces(s, b);
  market(s, b);
  counters(s, b);
  houses(b);
  geothermal(s, b);
  b.build(s, 'District 6', air);
  orchard(s);
  for (const side of [-1, 1]) {
    const x = side * 324;
    const sign = paint('district shop ' + side, 512, 164, (c, w, h) => {
      c.fillStyle = side < 0 ? '#084050' : '#602837';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#fea957';
      c.lineWidth = 5;
      c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#ffeab5';
      c.textAlign = 'center';
      c.font = 'bold 74px sans-serif';
      c.fillText(side < 0 ? 'CLINIC' : 'MARKET', w / 2, 109);
    });
    sheet(s, sign, 131, 42, [x, 231, -157], [0, -side * 0.26, 0], { k: 1.19 });
    s.make('shop hangers ' + side, (k) => {
      k.box(188, 9, 9, trim, { at: [x, 271, -157], rot: [0, -side * 0.26, 0] });
      for (const a of [-1, 1]) k.limb([x + 55 * a, 271, -157 + side * 14 * a], [x + 55 * a, 249, -157 + side * 14 * a], 2.4, 2.4, steel);
    });
    lamp(s, '#ffa35c', 105, 406, side * 309, 172, -62, 0.034);
    const x0 = side * 417;
    s.make(
      'column',
      (k) => {
        k.box(44, 365, 44, steel, { at: [0, 179, 0], r: 3 });
        k.box(209, 29, 43, steel, { at: [side * 81, 361, 0], r: 5 });
        k.limb([0, 255, 0], [side * 121, 351, 0], 13, 17, trim, { n: 8 });
        for (const y of [12, 88, 345]) k.box(53, 12, 53, girder, { at: [0, y, 0] });
        for (const q of [-1, 1]) k.box(4, 126, 2, '#ffc282', { at: [q * 18, 193, 23.8], glow: 1.18 });
        k.box(39, 9, 15, trim, { at: [0, 117, 29] });
      },
      x0,
      0,
      -159,
    );
    gleam(s, '#ffa161', 0.71, x0, -61, 166, 306, 1);
  }
  s.make('district power lines', (k) => {
    for (const sag of [28, 46]) cable(k, [-417, 350, -159], [417, 350, -159], sag);
  });
  const medic = civilian(3);
  const doctor = s.extra({ ...medic, look:{...medic.look,coat:'#bddedb', trim:'#319696'},scarf:undefined }, -274, -81, .24, 'read');
  const patient = s.extra({ ...civilian(2), outfit:'duffle', scarf:undefined }, -199, -94, 2.98);
  const grocer = s.extra({ ...civilian(5,.96), outfit:'duffle',scarf:undefined },283,-216,-1.25);
  const customer = s.extra({ ...civilian(0,.95), outfit:'duffle' },315,-91,1.85);
  const gaze = new THREE.Vector3();
  s.tick(({t}) => {
    patient.lookAtPoint(doctor.eyes(gaze),-.057);
    grocer.lookAtPoint(customer.eyes(gaze),-.04);
    customer.lookAtPoint(grocer.eyes(gaze),-.11-.095*cos(t*1.78));
    if (t>2.1) doctor.faceDirection(.014,-.49*(1-THREE.MathUtils.smoothstep(t,2.1,3.08)),.03);
  });
  // Neighbours follow the boulevard. Each lane has a stable speed, room for a family
  // to walk abreast and a headway that stays clear of the next person throughout the shot.
  const lanes = [
    { x: 103, start: -192, speed: -55, sizes: [0.89, 0.97, 0.96, 0.89] },
    { x: 43, start: -215, speed: -55, sizes: [0.91, 0.68, 0.87, 0.79] },
    { x: -54, start: -345, speed: 58, sizes: [0.93, 0.84, 0.94, 0.78, 0.91] },
    { x: -129, start: -505, speed: 52, sizes: [0.89, 0.99, 0.84, 0.92] },
  ];
  const crowd: THREE.Group[] = [];
  lanes.forEach(({ x, start, speed, sizes }, lane) => {
    sizes.forEach((size, i) => {
      const z = start - i * 284 + 81 * sin(3.12 * lane + i * 2.42);
      crowd.push(traveller(s, {
        index: (i * 5 + lane + (lane === 0 ? 2 : 0)) % 6,
        x: x + 12 * cos(i + lane),
        z,
        vx: 0,
        vz: speed,
        size,
        resident: true,
        close: i < 3,
      }));
    });
  });
  batchParts(s, crowd);
  walkTogether(s,90,327,1,54);
  batchCostumes(s);
  groundWalkers(s);
  s.groupImpacts();
  s.drift(350, [1320, 430, 2010], 1.8, '#ffe3b1', [7, 5, -3], 185);
  haze(s, '#7fbafa', 0.12, [
    [-36, 90, -1314, 1820, 280],
    [114, 230, -2212, 2370, 586],
  ]);
  s.cam([-308, 817, 882], [56, 146, 571], [135, 490, -1300], [34, 284, -1080], 53);
  // The five-tap blur on the paving cannot resolve an ink line. Keep the
  // separate outline pass on the main camera only, including the crowd.
  floor.getReflectionCamera(s.camera).layers.set(0);
  s.camera.layers.enable(1);
  s.scene.traverse((o) => {
    if (o.layers.isEnabled(0) && o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material.side === THREE.BackSide) o.layers.set(1);
  });
}

function houses(b: Structure) {
  const d = dice(4774);
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 4; tier++) {
      const x = side * (758 + tier * 177),
        y = 404 + tier * 227;
      for (let i = 0; i < 13; i++) {
        const z = 145 - 292 * i;
        const col = ['#764333', '#50364a', '#5d4746', '#725056'][Math.floor(d() * 4)]!;
        const h = 186 + d() * 32;
        b.box(x + side * 126, y + h / 2, z, 258, h, 287, col);
        b.box(x + side * 114, y + h + 4, z, 372, 15, 302, '#232847');
        b.box(x - side * 56, y + h + 0.5, z, 10, 8, 301, '#9c624c');
        b.box(x, y, z, 294, 14, 297, '#54373e');
        b.box(x - side * 138, y + 5, z, 12, 16, 298, trim);
        for (let j = -2; j <= 2; j++) {
          const q = z + j * 52;
          b.box(x, y + 106, q, 10, 85, 48, '#1e1a2b');
          const c = d();
          const color = c > 0.89 ? '#475979' : c > 0.75 ? '#e88d4b' : c > 0.25 ? '#ffbf66' : '#ffd997';
          b.box(x - side * 6, y + 107, q, 4, 74, 41, color, c > 0.89 ? 0.82 : 1.04 + d() * 0.42);
          b.box(x - side * 9, y + 125, q, 3, 3, 43, '#754532');
          b.box(x - side * 9, y + 108, q, 3, 74, 2, '#754532');
          b.box(x - side * 135, y + 31, q, 3, 52, 3, '#53424a');
          if ((i + tier) % 3 === 0 && j < 2) {
            b.box(x - side * 99, y + 27, q, 47, 47, 49, '#613734');
            for (let n = 0; n < 4; n++)
              b.box(x - side * (87 + d() * 26), y + 50 + d() * 14, q - 18 + n * 12, 13, 8 + d() * 31, 11, n % 2 ? '#7eaf35' : '#baba49', 1.22);
          } else if ((i + tier) % 4 === 1 && j < 1) {
            b.box(x - side * 156, y + 5, q, 3, 118 + d() * 24, 45, j % 2 ? '#dca482' : '#c0b9b8', 0.86);
          }
        }
        for (const a of [-1, 1]) {
          b.box(x - side * 52, y + 82, z + 134 * a, 8, 181, 7, trim);
          b.beam([x, y + 178, z + 130 * a], [x - side * 110, y + 144, z + 130 * a], 7, 5, '#25233b');
          b.box(x - side * 126, y + 44, z + 132 * a, 6, 66, 5, girder);
        }
        b.box(x - side * 135, y + 57, z, 5, 4, 294, '#b88663');
        b.box(x - side * 135, y + 27, z, 4, 3, 294, '#87624a');
        if (i % 2 === 0) {
          b.box(x - side * 46, y + 157, z, 48, 6, 204, '#ffb458', 1.62);
          b.box(x - side * 7, y + 72, z - 32, 12, 124, 27, '#422637');
        }
      }
    }
  }
}
