import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { FilmSet } from './stages.ts';
import { Structure, type Atmosphere } from './structure.ts';
import { skyOver } from './horizon.ts';
import { marina, sea } from './wharf.ts';
import { coastRanges } from './ranges.ts';
import { packIce } from './packice.ts';
import { many } from './scenery.ts';
import { dice, type V3 } from './toon.ts';
import { ease } from './war.ts';
import { NOISE } from './heavens.ts';

const { PI, sin, cos } = Math;
const stone = '#d7d2c2',
  ivory = '#fff4da',
  shadow = '#345076',
  slate = '#48678c';
const SEA = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec4 vUv;
  varying vec3 vP,vEye;
  void main(){
    vec4 w=modelMatrix*vec4(position,1.);
    vP=position;
    vEye=cameraPosition-w.xyz;
    vUv=textureMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*viewMatrix*w;
  }`;

const SURF = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float time,night,azimuth,dusk;
  varying vec4 vUv;
  varying vec3 vP,vEye;
  ${NOISE}
  void main(){
    vec2 p=vP.xy;
    vec2 q=p*vec2(.019,.073);
    float broad=fbm(vec3(p*.005, .087*time));
    float g=noise(vec3(q*vec2(.44,1.32)+2.5*broad,time*.51));
    float t=noise(vec3(q*vec2(.88,1.16)+broad*2.,-time*.54));
    float fine=noise(vec3(q*vec2(1.55,2.21)-g*.31,time*.91));
    float wave=.47*g+.35*t+.18*broad;
    float near=clamp(abs(normalize(vEye).y)*5.,0.,1.);
    float distance=1.-smoothstep(.015,.14,near);
    float ripple=mix(wave,.5,distance*.46);
    vec2 uv=vUv.xy/vUv.w+vec2((ripple-.5)*.025,(ripple-.49)*.083+(fine-.5)*.011);
    vec3 ref=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
    float line=abs(p.x-(p.y+6900.)*azimuth+272.*(broad-.5));
    float path=exp(-line*.0043);
    float spark=smoothstep(.609,.79,.76*ripple+.24*fine);
    vec3 water=mix(vec3(.008,.138,.409),vec3(.001,.042,.177),near);
    water*=.68+.61*wave;
    water+=vec3(.117,.227,.32)*spark*(.22+.58*distance);
    water+=vec3(1.,.674,.364)*(.081*path+spark*path*3.8);
    water=mix(water,water*vec3(.067,.14,.33),night);
    float fresnel=.158+.32*pow(1.-min(1.,near),3.);
    if(dusk>.5){
      // Low evening sun. Paint the sun path along the camera bearing,
      // so the reflection stays beneath the disc during the dolly.
      vec2 sight=normalize(vEye.xz+vec2(.0001));
      float spec=exp(-abs(sight.x-.176+.13*(broad-.5))*9.);
      float shine=.63*g+.18*t+.19*fine;
      float crest=edge(.619,shine);
      float line=edge(.682,shine);
      float deep=smoothstep(221.,5276.,length(vEye));
      vec3 basin=mix(vec3(.011,.115,.147),vec3(.013,.246,.226),wave);
      basin=mix(basin,vec3(.236,.205,.241),deep);
      basin*=.66+.42*ripple+.073*edge(.464,ripple);
      vec3 sky=ref*(.22+.37*deep)*vec3(.92,.756,.651);
      sky+=vec3(.344,.167,.113)*deep;
      vec3 copper=vec3(1.05,.451,.073)*(.147+.38*crest+.48*line);
      vec3 fleck=vec3(.045,.063,.077)*crest+vec3(.93,.656,.36)*line;
      gl_FragColor=vec4(basin+sky+copper*spec+fleck*(.11+1.81*spec*spec),1.);
    }else gl_FragColor=vec4(water+ref*fresnel,1.);
  }`;

function water(s: FilmSet, parent: THREE.Group, darkness: { value: number }, morning: boolean, sunset=false) {
  const geo = new THREE.PlaneGeometry(24200, 16200);
  const shader = {
    name: 'Pacific',
    uniforms: {
      textureMatrix: { value: new THREE.Matrix4() },
      tDiffuse: { value: null },
      color: { value: new THREE.Color() },
      time: { value: 0 },
      night: { value: 0 },
      azimuth: { value: morning ? 0.076 : 0.034 },
      dusk:{value:+sunset},
    },
    vertexShader: SEA,
    fragmentShader: SURF,
  };
  const ocean = new Reflector(geo, { textureWidth: 1152, textureHeight: 648, multisample: 0, shader, clipBias: 0.0014 });
  ocean.name = 'Pacific';
  ocean.rotation.x = -PI / 2;
  ocean.position.set(0, sea, -6900);
  parent.add(ocean);
  s.own(geo, ocean.getRenderTarget());
  const u = (ocean.material as THREE.ShaderMaterial).uniforms;
  s.tick(({ t }) => {
    u.time!.value = t;
    u.night!.value = darkness.value;
  });
}

function viaduct(s: FilmSet, group: THREE.Group, b: Structure, air: Atmosphere, frozen: boolean) {
  const level = sea + 157;
  const p = (u: number, h = 0): V3 => [-1840 + 658 * sin(u * 4.45), level + h, -5510 + u * 3790];
  for (let i = 0; i < 63; i++) {
    const u = i / 63;
    b.pipe(p(u), p((i + 1) / 63), 18, stone);
    b.pipe(p(u, 19), p((i + 1) / 63, 19), 6, slate);
    const v = p(u, 1);
    if (!(i % 4)) {
      b.pipe([v[0], sea - 6, v[2]], v, 13, stone);
      b.pipe([v[0], sea - 6, v[2]], [v[0], sea + 36, v[2]], 21, shadow);
      b.pipe([v[0], level - 94, v[2]], [v[0], level - 77, v[2]], 16, slate);
      for (const a of [-1, 1]) b.pipe([v[0], level - 74, v[2]], p(u + a * 0.019), 8, stone);
    }
    for (const a of [-1, 1]) {
      const rail = (f: number, h: number): V3 => {
        const [x, y, z] = p(f, h);
        const angle = Math.atan2(658 * 4.45 * cos(f * 4.45), 3790);
        return [x + a * 18 * cos(angle), y, z - a * 18 * sin(angle)];
      };
      const next = (i + 1) / 63;
      b.pipe(rail(u, -3), rail(next, -3), 4.6, slate);
      b.pipe(rail(u, 16), rail(next, 16), 3.9, stone);
      b.pipe(rail(u, 9), rail(next, 9), 2.2, '#e87c35');
      b.pipe(rail(u, -8), rail(u, 16), 2.2, shadow);
    }
    if (frozen && i % 2 === 0) {
      const v = p(u, 0);
      b.pipe([v[0] + 17, level, v[2]], [v[0] + 17, level - 65, v[2]], 2.85, '#b7dbf5');
    }
  }
  for (let i = 0; i < 6; i++) {
    const coach = new Structure();
    coach.box(0, 44, 0, 36, 38, 100, stone);
    coach.box(0, 49, 0, 39, 14, 94, '#3c5686');
    coach.box(0, 36, 0, 38, 5, 100, '#df6e39');
    for (let j = -4; j <= 4; j++) coach.box(0, 48, j * 10, 41, 13, 1, ivory);
    const car = coach.build(s, 'tram', air);
    group.add(car);
    s.tick(({ t }) => {
      const u = 0.265 + i * 0.021 + (frozen ? 0.198 : 0.039 * t);
      car.position.set(...p(u));
      car.rotation.y = Math.atan2(658 * 4.45 * cos(u * 4.45), 3790);
    });
  }
}

function quayBoats(s: FilmSet, group: THREE.Group, b: Structure, frozen: boolean) {
  const d = dice(713);
  const rigs: { p: V3; r: V3; s: number }[][] = [[], [], []];
  for (let j = 0; j < 3; j++) {
    const z = -3520 + j * 423;
    const end = -414 - j * 152;
    const mid = (end - 2050) * 0.5;
    b.box(mid, sea + 4, z, end + 2050, 13, 37, shadow);
    b.box(mid, sea + 11, z, end + 2050, 4, 39, frozen ? '#b4cae4' : '#b1a291');
    for (let i = 0; i < 11; i++) {
      const x = end - 40 - i * 115;
      if (x < -1770) break;
      b.pipe([x, sea - 9, z + 21], [x, sea + 35, z + 21], 5, slate);
      b.box(x, sea + 34, z + 21, 11, 3, 10, ivory);
      if (i === 0 || i % 3 === 1) {
        b.box(x, sea + 6, z + 92, 13, 14, 149, shadow);
        b.box(x, sea + 13, z + 92, 14, 3, 149, stone);
      }
      const model = Math.floor(d() * 3);
      const scale = 0.72 + d() * 0.5;
      if (d() < (frozen ? 0.41 : 0.12)) continue;
      const u = x - 50,
        v = z + 43 + 66 * scale;
      const list = frozen ? (d() - 0.32) * 0.83 : 0;
      rigs[model]!.push({ p: [u, sea + 1 - Math.abs(list) * 20, v], s: scale, r: [0, -1.26 + 0.17 * d(), list] });
      if (!frozen) b.pipe([x, sea + 24, z + 21], [u - 15, sea + 13, v - 45], 1.1, shadow);
    }
  }
  rigs.forEach((poses, kind) => {
    if (!poses.length) return;
    const deck = frozen ? '#aec5da' : ivory;
    const hull = ['#2b5b92', '#a63c28', '#49878a'][kind]!;
    const glass = '#132946';
    const boats = many(
      s,
      'marina ' + kind,
      (k) => {
        k.loft(
          [
            [-62, 13, -7, 14],
            [-42, 20, -14, 16],
            [8, 21, -15, 14],
            [44, 13, -8, 18],
            [72, 1, 13, 24],
          ],
          hull,
          { n: 12 },
        );
        k.loft(
          [
            [-64, 14, 10, 16],
            [-38, 21, 9, 17],
            [15, 21, 9, 19],
            [47, 13, 14, 20],
            [73, 1, 19, 26],
          ],
          deck,
          { n: 12 },
        );
        k.loft(
          [
            [-33, 14, 16, 29],
            [9, 15, 15, 29],
            [33, 11, 17, 24],
          ],
          deck,
          { n: 10 },
        );
        k.loft(
          [
            [-28, 14, 25, 29],
            [10, 14, 25, 30],
            [29, 10, 24, 26],
          ],
          glass,
          { n: 8 },
        );
        for (const side of [-1, 1]) {
          const z = side * 14;
          k.limb([-40, 17, z], [53, 23, z * 0.65], 1.3, 1, deck);
          k.limb([28, 29, z * 0.62], [55, 23, z * 0.61], 1.2, 1, glass);
        }
        if (kind === 1) {
          k.box(47, 13, 29, glass, { at: [-6, 35, 0] });
          k.box(54, 5, 32, deck, { at: [-6, 43, 0] });
          k.limb([-11, 39, 0], [-20, 74, 0], 3, 2, deck);
          k.box(19, 5, 5, deck, { at: [-17, 66, 0] });
          k.limb([-50, 20, 14], [-28, 42, 14], 2, 2, deck);
          return;
        }
        const tip: V3 = [-1, kind === 0 ? 158 : 124, 0];
        k.limb([0, 20, 0], tip, 2.1, 1.3, deck);
        k.limb([0, 106, -15], [0, 106, 15], 1.4, 1.2, deck);
        k.limb([-52, 19, 0], tip, 1.03, 0.63, glass);
        k.limb([71, 25, 0], tip, 0.94, 0.51, slate);
        k.limb([0, 48, 0], [-57, 47, 0], 2.5, 1.9, hull);
        k.limb([1, 55, 0], [-52, 50, 0], 3.1, 2, deck);
        k.slab(
          [
            [0, tip[1] - 3],
            [-26, tip[1] - 10],
            [0, tip[1] - 14],
          ],
          1.6,
          frozen ? deck : '#e85527',
        );
      },
      poses,
      false,
    );
    for (const boat of boats) {
      boat.receiveShadow = boat.castShadow = false;
      group.add(boat);
    }
  });
}

function vessels(s: FilmSet, group: THREE.Group, b: Structure, air: Atmosphere, frozen: boolean) {
  quayBoats(s, group, b, frozen);
  cityLiner(s,group,air.dark??{value:0},frozen);
}

function cityLiner(s:FilmSet,group:THREE.Group,night:{value:number},frozen:boolean,returning=false) {
  // Rounded cruiser stern, flared bows, twin exhausts, boarding gate and
  // two open passenger decks. The winter hull freezes at a list.
  const hull = s.make(frozen ? 'icebound liner' : 'city liner', (k) => {
    const blue = '#265180',
      cream = '#eee7d3',
      navy = '#1e2946';
    k.loft(
      [
        [-211, 9, -23, 22],
        [-197, 38, -29, 20],
        [-162, 49, -34, 20],
        [78, 51, -30, 20],
        [167, 32, -17, 23],
        [218, 2, 12, 31],
      ],
      blue,
      { n: 22 },
    );
    k.loft(
      [
        [-210, 10, 12, 27],
        [-196, 39, 13, 28],
        [-157, 50, 13, 28],
        [80, 52, 13, 28],
        [153, 38, 13, 38],
        [225, 1, 22, 48],
      ],
      cream,
      { n: 24 },
    );
    k.loft(
      [
        [-192, 42, 28, 49],
        [-94, 45, 28, 50],
        [110, 44, 27, 50],
        [153, 25, 29, 50],
      ],
      cream,
      { n: 20 },
    );
    k.loft(
      [
        [-160, 35, 49, 66],
        [90, 46, 49, 66],
        [145, 33, 49, 66],
      ],
      navy,
      { n: 16 },
    );
    k.loft(
      [
        [-164, 39, 65, 70],
        [105, 48, 65, 70],
        [146, 33, 65, 70],
      ],
      cream,
      { n: 16 },
    );
    k.loft(
      [
        [0, 19, 68, 83],
        [17, 33, 68, 85],
        [99, 27, 68, 85],
        [120, 19, 68, 83],
      ],
      cream,
      { n: 14 },
    );
    k.slab(
      [
        [52, 81],
        [111, 81],
        [123, 99],
        [48, 99],
      ],
      65,
      navy,
    );
    k.box(87, 4, 76, cream, { at: [85, 100, 0] });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 21; i++) {
        const x = -167 + i * 14.3;
        k.box(10, 9, 2, navy, { at: [x, 38, side * 44] });
        if (x > -155 && x < 115) k.box(2.7, 19, 3, cream, { at: [x, 58, side * 44.6] });
      }
      k.limb([-177, 31, side * 48], [151, 31, side * 41], 1.6, 1.6, '#e07327');
      k.limb([-86, 82, side * 14], [-111, 117, side * 14], 16, 11, '#c34b23');
      k.limb([-109, 114, side * 14], [-117, 123, side * 14], 12, 11, navy);
      k.box(94, 14, 32, '#cfd9d9', { at: [-54, 77, side * 13], r: 3 });
      for (const x of [-62, -7]) k.ball(24, 7, 6, '#f4702b', { at: [x, 71, side * 44], n: 10 });
      for (const x of [-62, -7]) k.ball(22, 4, 5, cream, { at: [x, 75, side * 44], n: 8 });
      k.limb([155, 42, side * 21], [211, 49, side * 3], 1.2, 1.2, cream);
      k.limb([51, 100, side * 29], [29, 144, 0], 1.7, 1.7, slate);
      for (let j = 0; j < 5; j++) k.box(2, 15, 2, cream, { at: [51 + j * 14, 90, side * 33] });
    }
    k.limb([40, 89, 0], [21, 161, 0], 4, 1.6, cream);
    k.box(39, 3, 6, navy, { at: [29, 139, 0] });
    k.limb([-157, 65, 0], [21, 151, 0], 0.92, 0.92, navy);
    k.limb([23, 155, 0], [188, 47, 0], 0.92, 0.92, navy);
    k.ball(3, 4, 3, frozen ? navy : '#f98633', { at: [21, 160, 0], glow: frozen ? 0 : 2.35 });
    if (frozen)
      for (let i = 0; i < 46; i++) {
        const x = -170 + 7.6 * i;
        k.tube(0.13, 2.6, 8 + (i % 5) * 4, '#a6cfef', { at: [x, 24 - (i % 5) * 2, 49], n: 5 });
      }
  });
  group.add(hull);
  s.tick(({ t }) => {
    if(returning){
      hull.position.set(-2716+53.4*t,sea+2.86*sin(1.69*t),-3072+11.4*t);
      hull.rotation.set(.028*cos(t*1.68),-.207,.017*sin(1.22*t));
      return;
    }
    hull.position.set(frozen ? 146 : -416 + 64 * t, sea + (frozen ? -16 : 2.7 * sin(2 * t)), frozen ? -2300 : -3020 + 26 * t);
    hull.rotation.set(frozen ? 0.29 : 0.033 * cos(2 * t), frozen ? 0.25 : -0.397, frozen ? -0.17 : 0.012 * sin(t));
  });
  if (!frozen) {
    const geo = new THREE.PlaneGeometry(820, 166).rotateX(-PI / 2);
    s.own(geo);
    const wake = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { t: { value: 0 }, night },
        vertexShader: `varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 p;uniform float t, night;${NOISE}
        void main(){
          float a=noise(vec3(p*vec2(49.,11.)+vec2(t*3.,0.),t));
          float wave=max(0.,1.-abs(abs(p.y-.5)-(.31-.21*p.x))*(11.+a*4.));
          gl_FragColor=vec4(.63,.86,1.,wave*pow(a,.75)*p.x*(1.-night));
        }`,
      }),
    );
    wake.position.set(-592, 6, 0);
    hull.add(wake);
    s.tick(({ t }) => {
      wake.material.uniforms.t!.value = t;
    });
  }
}

/** Once again the port ferry is making the crossing. Same shoreline,
 * hull and stern wake as the morning before the blackout. */
export function tideAtDusk(s:FilmSet,y:number) {
  const shore=s.add(new THREE.Group(),0,y-sea,0);
  const night={value:.13};
  coastRanges(s,shore,sea,night,false,true);
  water(s,shore,night,false,true);
  cityLiner(s,shore,night,false,true);
}

export function pacific(s: FilmSet, when: 'morning' | 'noon' | 'winter') {
  const frozen = when === 'winter',
    morning = when === 'morning';
  const night = { value: frozen ? 0.82 : morning ? 0.36 : 0 };
  const group = s.add(new THREE.Group(), 0, 0, 0, 0.637);
  group.name = 'Pacific coast';
  const weather = skyOver(s, group, frozen ? 'snow' : 'sunrise', night, morning);
  const air: Atmosphere = { haze: frozen ? '#465282' : '#aeabd2', start: 3260, end: 10760, light: [0.81, 0.53, -0.32], dark: night };
  coastRanges(s, group, sea, weather.dark, frozen);
  const b = new Structure();
  marina(b, frozen);
  viaduct(s, group, b, air, frozen);
  vessels(s, group, b, air, frozen);
  group.add(b.build(s, 'port', air));
  if (frozen) packIce(s, group);
  else water(s, group, night, morning);
  for (const sign of [-1, 1]) {
    const x = sign * 273;
    const tower = s.glow('#ff8342', 146, 0.3, x, sea + 136, sign === 1 ? -4592 : -5130);
    group.add(tower);
    s.tick(({ t }) => {
      tower.material.opacity = 0.15 + 0.79 * ease(3.2 * cos(t * 4.2 + x) - 2);
    });
  }
  if (!frozen)
    s.tick(({ t }) => {
      night.value = morning ? 0.49 * (1 - ease(t / 7.4)) : ease((t + 0.13) / 4.4);
      s.lights.sun.intensity = 2.35 * (1 - night.value) + 0.055;
      s.lights.fill.intensity = 0.44 + (1 - night.value) * 0.88;
      s.para = 0.75 * (1 - night.value);
    });
}
