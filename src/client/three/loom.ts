import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import { spindle } from './lys.ts';
import { orihime } from './ships.ts';
import { type V3, part, Skin } from './toon.ts';
import { bulkhead, cable, deck, decking, dust, gleam, haze, lamp, paint, rail, sheet } from './scenery.ts';
import { LOOM } from '../../story/loom.ts';

const { sin, cos, PI } = Math;
const TAU = 2 * PI;
const up: V3 = [PI / 2, 0, 0];
const [night, steel, ivory, copper, amber, blue] = ['#19253d', '#425378', '#b3bbc9', '#c88749', '#ffca7b', '#65e5ed'];

/** Twelve pairs of windings around a central well, as in the working engine
 * on the aft deck. In drydock the same machine is shown in miniature. */
function well(s: FilmSet) {
  const stand = s.make('Loom foundation', (k) => {
    k.lathe(
      [
        [0, 0],
        [56, 0],
        [57, 2],
        [56, 4],
        [45, 8],
        [40, 11],
        [36, 39],
        [42, 44],
        [53, 47],
        [55, 49],
        [55, 54],
        [53, 56],
        [46, 56],
        [45, 51],
        [0, 50],
      ],
      night,
      { n: 72 },
    );
    for (const y of [5, 45, 51, 55]) k.torus(y === 5 ? 53 : y === 45 ? 46 : 54, 0.86, copper, { at: [0, y, 0], rot: up, n: 72, gloss: 0.48 });
    k.torus(55, 0.37, blue, { at: [0, 52, 0], rot: up, n: 80, glow: 1.05 });
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24;
      const pos = (r: number, y: number): V3 => [r * cos(a), y, r * sin(a)];
      const rot: V3 = [0, -a, 0];
      k.box(6, 33, 6, steel, { at: pos(39, 25), rot, r: 0.8 });
      k.box(7, 2.1, 11, i % 3 === 0 ? ivory : steel, { at: pos(51, 56.2), rot, r: 0.55 });
      k.box(2, 0.65, 7, i % 3 === 0 ? amber : blue, { at: pos(51, 57.32), rot, glow: 1.14, r: 0.09 });
      k.box(3, 5, 6, steel, { at: pos(54.3, 49.2), rot, r: 0.41 });
      if (i % 3 === 0) k.limb(pos(38, 14), pos(39, 34), 0.69, 0.69, amber, { glow: 0.94 });
    }
    k.lathe(
      [
        [0, 49],
        [12, 49],
        [9, 57],
        [12, 59],
        [11, 61],
        [0, 61],
      ],
      steel,
      { n: 24 },
    );
    for (const i of [-1, 1])
      for (const d of [-1, 1]) {
        k.limb([i * 6, 57, d * 5], [i * 10, 64, d * 6], 1.56, 1.03, copper, { gloss: 0.43 });
        k.limb([i * 10, 64, d * 6], [i * 11, 68, d * 3], 1.08, 0.61, ivory, { gloss: 0.33 });
      }
    k.torus(8.5, 0.44, blue, { at: [0, 61, 0], rot: up, n: 32, glow: 1.17 });
    k.torus(28, 1.27, copper, { at: [0, 53, 0], rot: up, n: 84, gloss: 0.61 });
  });
  const rotor = s.make(
    'Loom winding assembly',
    (k) => {
      k.torus(38.5, 3.8, steel, { rot: up, n: 84 });
      k.torus(38.5, 1.06, copper, { rot: up, at: [0, 3.64, 0], n: 84, gloss: 0.46 });
      k.torus(31, 0.53, blue, { rot: up, at: [0, 2, 0], n: 80, glow: 1.07 });
      for (let i = 0; i < 24; i++) {
        const a = (i * TAU) / 24;
        const at: V3 = [38.6 * cos(a), 4, 38.6 * sin(a)];
        const rot: V3 = [0, -a, 0];
        k.box(12, 6.2, 5.15, i % 2 ? steel : ivory, { at, rot, r: 0.76 });
        k.box(6, 0.57, 2, night, { at: [at[0], 7.1, at[2]], rot, r: 0.16 });
        if (i % 2) continue;
        for (const v of [-1, 1]) {
          k.tube(1.4, 1.4, 4.44, copper, { at: [(38.6 + v * 4) * cos(a), 8, (38.6 + v * 4) * sin(a)], n: 10 });
          k.ball(1, 1, 1, blue, { at: [(38.6 + v * 4) * cos(a), 10, (38.6 + v * 4) * sin(a)], n: 9, glow: 1.3 });
        }
      }
    },
    0,
    53,
    0,
  );
  const lines = s.make(
    'Loom conductors',
    (k) => {
      for (let i = 0; i < 24; i++) {
        const a = (i * TAU) / 24;
        k.lock(
          [
            [38.6 * cos(a), 7, 38.6 * sin(a)],
            [30 * cos(a + 0.45), 9, 30 * sin(a + 0.45)],
            [8 * cos(a + 1), 16, 8 * sin(a + 1)],
          ],
          0.13,
          i % 2 ? '#95f1ff' : '#ccaaff',
          { glow: 1.25, n: 12, tip: 0.128 },
        );
      }
    },
    0,
    53,
    0,
  );
  const assembly = s.add(new THREE.Group());
  assembly.add(stand, rotor, lines);
  return { assembly, rotor, lines };
}

/** The room has windows onto the dry dock, a half-height gallery and ceiling
 * tracks. Sight lines behind the lit model are deliberately dark. */
function lab(s: FilmSet, aboard: boolean) {
  s.light('#ffe5cb', 2.03, '#779ae8', '#362345', 1.14, [0.35, 0.76, 0.73], { rim: '#8fd9ff', shade: '#0c1545', warm: '#ffe3ae', reach: 320 });
  s.scene.background = new THREE.Color('#08162d');
  s.scene.fog = new THREE.Fog('#182e56', 290, 1120);
  deck(s, decking('#343c59', 8), -640, -620, 640, 650, 0, 110);
  const wall = bulkhead('#1e304e', 65, { rows: 6, lamp: blue, stripe: '#94643d' });
  sheet(s, wall, 1310, 620, [0, 282, -562], [0, 0, 0], { lit: true, repeat: [2, 1] });
  for (const side of [-1, 1]) sheet(s, wall, 1280, 580, [side * 555, 258, 0], [0, (-side * PI) / 2, 0], { lit: true, repeat: [2, 1] });
  s.make('Loom gallery', (k) => {
    k.torus(130, 1.1, copper, { at: [0, 0.93, 0], rot: up, n: 80 });
    k.torus(141, 0.47, blue, { at: [0, 0.85, 0], rot: up, n: 80, glow: 0.76 });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = side * (157 + 118 * i),
          z = -508 + i * 34;
        k.box(23, 570, 30, steel, { at: [x, 240, z], r: 3 });
        k.box(12, 542, 14, night, { at: [x, 241, z + 18] });
        for (let row = 0; row < 3; row++) {
          const y = 36 + 159 * row;
          k.box(4, 93, 2, blue, { at: [x, y + 7, z + 25], glow: 0.9, r: 0.2 });
          k.limb([x, y + 53, z], [x - 63 * side, y + 129, z], 4, 6, copper, { n: 8 });
          k.box(70, 6, 9, steel, { at: [x + 56 * side, y + 3, z] });
          k.box(62, 2, 3, amber, { at: [x + 56 * side, y + 2, z + 5], glow: 1.08 });
        }
        k.box(78, 207, 25, night, { at: [x + 59 * side, 93, z - 14], r: 4 });
        for (let j = 0; j < 6; j++) k.box(55, 3, 3, '#537492', { at: [x + 59 * side, 128 + j * 9, z + 1], r: 0 });
      }
      k.limb([side * 128, 0, -470], [side * 194, 365, -470], 13, 9, night);
      k.limb([side * 126, 0, -459], [side * 192, 365, -459], 3, 3, copper);
      cable(k, [side * 215, 285, -388], [side * 436, 367, -321], 74);
    }
    for (const y of [162, 322]) {
      k.box(1120, 13, 73, night, { at: [0, y, -397] });
      k.box(1110, 2, 2, copper, { at: [0, y, -359] });
      rail(
        k,
        [
          [-546, -363],
          [546, -363],
        ],
        34,
        steel,
        y + 5,
        53,
      );
      for (let i = -4; i <= 4; i++) k.box(77, 2, 4, i % 2 ? blue : amber, { at: [i * 117, y - 6, -361], r: 0.2, glow: 1.13 });
    }
    // Service cabinets break up the wall at deck level. The centre bay is a door.
    for (let side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const x = side * (137 + 69 * i);
        k.box(65, 128, 65, night, { at: [x, 64, -462], r: 4 });
        k.box(55, 110, 5, '#293b5b', { at: [x, 63, -429], r: 1.7 });
        for (let j = 0; j < 9; j++) k.box(44, 3, 5, night, { at: [x, 18 + j * 6, -425], r: 0.7 });
        k.box(42, 25, 4, '#0c1c33', { at: [x, 96, -425], r: 1.2 });
        for (let j = 0; j < 3; j++) k.box(6, 3, 1, (i + j) % 3 ? blue : amber, { at: [x - 14 + 10 * j, 99, -422], glow: 0.61, r: 0.4 });
        for (const dx of [-13, 13]) k.tube(3.8, 3.8, 36, steel, { at: [x + dx, 144, -442], n: 10 });
      }
      k.box(102, 141, 20, '#15263a', { at: [side * 52, 70, -463], r: 1 });
      k.box(6, 141, 18, steel, { at: [side * 104, 70, -447], r: 1 });
      k.box(2, 68, 3, amber, { at: [side * 97, 87, -444], glow: 0.78, r: 0.3 });
      k.box(92, 4, 12, night, { at: [side * 56, 44, -455], r: 1 });
      k.box(19, 3, 2, copper, { at: [side * 16, 44, -447], r: 0.7 });
    }
  });
  const sign = paint('loom sign ' + aboard, 1024, 216, (c, w, h) => {
    c.fillStyle = '#101d32';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#abbedd';
    c.textAlign = 'center';
    c.font = '700 104px "Barlow Condensed", sans-serif';
    c.fillText(aboard ? 'LOOM   /   AFT' : 'DRYDOCK    07', 512, 119);
    c.fillStyle = '#dc9a50';
    c.font = '600 36px Barlow, sans-serif';
    c.fillText(aboard ? 'PROPULSION' : 'ENGINEERING', 512, 180);
  });
  sheet(s, sign, 211, 44, [0, 232, -519]);
  lamp(s, '#83ddff', 25, 254, 0, 156, 35);
  haze(s, '#436ba6', 0.12, [[-130, 165, -395, 830, 307]]);
  gleam(s, '#a688ff', 0.3, 0, 14, 145, 114);
  dust(s, 83, '#c8efff', 138, [700, 380, 650], 1.44);
}

/** A live scale projection of the actual model. Fresnel lines follow the hull
 * as its bow and then its stern cross the plane of the fold. */
function projection(s: FilmSet, original: THREE.Group, skin: Skin, color: string) {
  const time = { value: 0 };
  const look = new THREE.ShaderMaterial({
    uniforms: { time, tint: { value: new THREE.Color(color) } },
    vertexShader: `
      varying vec3 vN, vEye, vModel;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vEye=-p.xyz;
        vN=normalMatrix*normal;
        vModel=position;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform float time;
      uniform vec3 tint;
      varying vec3 vN, vEye, vModel;
      void main(){
        vec3 n=normalize(vN);
        float edge=pow(1.-abs(dot(n,normalize(vEye))),2.);
        float hatch=.7+.3*cos(vModel.y*2.09-.6*time);
        float light=.38+.52*max(0.,dot(n,normalize(vec3(.4,.81,.5))));
        gl_FragColor=vec4(tint*(light*hatch+.63*edge)+.2*edge,.87);
      }`,
    transparent: true,
    depthWrite: true,
  });
  original.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      if (o.material === skin.solid || o.material === skin.light) {
        o.material = look;
        o.receiveShadow = o.castShadow = false;
        o.renderOrder = 3;
      } else o.visible = false;
    }
    if (o instanceof THREE.Sprite) o.visible = false;
  });
  s.own(skin);
  s.tick(({ t }) => void (time.value = t));
  return s.add(original);
}

function foldModel(s: FilmSet) {
  const model = s.add(new THREE.Group(), 0, 112, 8, 1.14);
  model.name = 'Fold projection';
  const phase = { value: 0 };
  const disk = new THREE.Mesh(
    new THREE.CircleGeometry(29, 104),
    new THREE.ShaderMaterial({
      uniforms: { phase },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: `varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      uniform float phase; varying vec2 p;
      void main(){
        float r=length(p),a=atan(p.y,p.x);
        float light=pow(r,4.);
        float lobe=sin(9.*a+phase*3.+18.*r);
        float wave=sin(14.*a-phase*2.-12.*r);
        float hot=pow(max(0.,r*(.29+.71*(lobe*.27+wave*.23+.5))),2.);
        float band=1.-smoothstep(.016,.049,abs(r-.905+.017*wave+.026*lobe));
        vec3 blue=vec3(.12,.6,.93)*light+vec3(.16,.04,.41);
        gl_FragColor=vec4(blue+hot*vec3(.39,.95,1.35)+band*vec3(.38,.63,.88),.39+.59*light);
      }`,
    }),
  );
  disk.renderOrder = 4;
  model.add(disk);
  s.own(disk.geometry);
  const hoop = s.make('Projected fold boundary', (k) => {
    k.torus(29, 0.44, '#a7efff', { glow: 1.35, n: 84 });
    k.torus(31, 0.11, '#8ccdfa', { glow: 1.25, n: 84 });
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      k.box(i % 3 ? 2.1 : 5, 0.32, 0.45, amber, { at: [31 * cos(a), 31 * sin(a), 0], rot: [0, 0, a], r: 0, glow: 1.08 });
    }
  });
  model.add(hoop);
  const wake = s.glow(blue, 96, 0.29, 0, 112, 6);
  s.tick(({ t }) => {
    const open = LOOM.aperture(t);
    model.visible = open > 0.001;
    model.scale.set(Math.max(0.001, open), Math.max(0.001, Math.sqrt(open)), 1);
    hoop.rotation.z = 0.14 * t;
    phase.value = t;
    wake.material.opacity = 0.32 * open;
  });
}

/** Four physical readouts on the same console. A light change selects
 * the result without redrawing a canvas during the demonstration. */
function diagnostics(s: FilmSet) {
  const panels = [
    ['LOOM TEST', 'NO SPINDLE', blue],
    ['FOLD LOST', '0.74  SEC', '#ff8662'],
    ['SPINDLE', 'SIMULATION', amber],
    ['FOLD STABLE', 'SIMULATION', blue],
  ] as const;
  const readouts = panels.map(([main, sub, tint]) => {
    const tex = paint('Loom status ' + main, 1024, 224, (c, w, h) => {
      c.fillStyle = '#060f1c';
      c.fillRect(0, 0, w, h);
      c.fillStyle = tint;
      c.fillRect(24, 24, 10, 176);
      c.fillRect(w - 34, 24, 10, 176);
      c.font = 'bold 102px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText(main, w / 2, 112);
      c.fillStyle = '#bedee7';
      c.font = '600 54px Barlow, sans-serif';
      c.fillText(sub, w / 2, 183);
    });
    return sheet(s, tex, 54, 11.8, [0, 54.6, 59.8], [-0.22, 0, 0], { k: 1.15 });
  });
  s.make('Test station readout', (k) => k.box(58, 15, 5, steel, { at: [0, 54, 57], rot: [-0.22, 0, 0], r: 1.1 }));
  s.tick(({ t }) => {
    const phase = t < LOOM.fail ? 0 : t < LOOM.project ? 1 : t < LOOM.lock + 0.37 ? 2 : 3;
    readouts.forEach((p, i) => {
      p.visible = i === phase;
    });
  });
}

export function briefing(s: FilmSet): void {
  lab(s, false);
  const { rotor, lines } = well(s);
  diagnostics(s);
  foldModel(s);

  const stoneSkin = new Skin();
  const key = projection(s, part(stoneSkin, 'lys:spindle', spindle), stoneSkin, '#ffe4a2');
  key.name = 'Spindle simulation';
  const model = orihime();
  const hull = projection(s, model.root, model.skin, '#9beeff');
  hull.name = 'Orihime simulation';
  const pulse = lamp(s, '#95e4ff', 0, 176, 0, 106, 15);
  const flash = s.glow(blue, 105, 0.4, 0, 78, 0);
  const mir = s.actor('mira', -84, -12, -0.5, 'idle', { scarf: '#ffb02e' });
  const captain = s.actor('maro', 84, -8, PI + 0.42, 'atEase');
  for (const actor of [mir, captain])
    actor.root.traverse((o) => {
      o.receiveShadow = false;
    });
  lamp(s, '#ffe6cb', 55, 188, 8, 148, 66);
  const eyes = new THREE.Vector3(),
    subject = new THREE.Vector3();
  const smooth = THREE.MathUtils.smoothstep;
  const wide = [
    [-47, 137, 265],
    [5, 123, 245],
    [-3, 85, 4],
    [1, 91, 4],
  ] as const;
  const trial = [
    [51, 125, 235],
    [19, 106, 204],
    [0, 84, 8],
    [0, 88, 8],
  ] as const;
  const ask = [
    [-52, 117, 149],
    [-83, 113, 115],
    [57, 105, -6],
    [66, 104, -11],
  ] as const;
  const test = [
    [47, 129, 237],
    [8, 109, 214],
    [0, 85, 2],
    [0, 88, 2],
  ] as const;
  let view = -1;
  s.tick(({ t }) => {
    const active = LOOM.aperture(t);
    const seat = LOOM.spindle(t);
    const pass = LOOM.transit(t);
    const on = t >= LOOM.lock;
    const speed = t * 0.22 + Math.min(0.74, Math.max(0, t - LOOM.test)) * 0.47 + Math.max(0, t - LOOM.lock) * 0.67;
    rotor.rotation.y = lines.rotation.y = speed;
    lines.visible = (t > LOOM.test - 0.61 && t < LOOM.fail) || on;
    pulse.intensity = active * 36;
    flash.material.opacity = 0.04 + 0.35 * active + 0.24 * seat;

    // The Spindle is still in transit. Its gold image only appears in the
    // second, explicitly labelled, simulation.
    key.visible = seat > 0;
    key.scale.setScalar(0.4 * smooth(t, LOOM.project, LOOM.project + 0.45));
    key.position.set(0, 70.4 + 24 * (1 - seat), 0);
    key.rotation.set(0.46 * t, 0.14 + 0.15 * sin(0.72 * t), 0);
    hull.visible = t >= LOOM.fly;
    hull.scale.setScalar(0.143 * smooth(t, LOOM.fly, LOOM.fly + 0.39));
    hull.rotation.set(0.12, -0.45, 0.066);
    const x = -44 + 77 * pass;
    hull.position.set(x, 110 + 4 * pass, 8 + x * 0.47);
    // The captain asks the engineer directly. Both follow the projection
    // from ignition, through the failure, to the ship clearing the fold.
    const focus = smooth(t, 1.18, 2.28) - smooth(t, 5.03, 6.12) + smooth(t, 6.96, 7.96);
    subject.set(hull.visible ? x * 0.53 : 0, t < LOOM.fail ? 110 : 88 + active * 24, 12);
    mir.lookAtPoint(captain.eyes(eyes).lerp(subject, focus), 0.012 * sin(3.42 * t));
    captain.lookAtPoint(mir.eyes(eyes).lerp(subject, focus), -0.013 * sin(2.8 * t));
    const next = t < 2.27 ? 0 : t < 5.78 ? 1 : t < 7.73 ? 2 : 3;
    if (next === view) return;
    view = next;
    if (view === 0) s.cam(...wide, 36);
    else if (view === 1) s.cam(...trial, 42);
    else if (view === 2) s.cam(...ask, 23);
    else s.cam(...test, 41);
  });
}

/** The later jump takes place aboard the ship. Here the real Spindle is
 * locked into a full-size drive. No training display or trial failure. */
export function running(s: FilmSet) {
  lab(s, true);
  const { rotor, lines, assembly } = well(s);
  assembly.scale.setScalar(3.6);
  assembly.position.y = -191;
  const key = s.make('Lys key aboard', (k) => spindle(k, 0.57), 0, 70.7, 0, 0, 0.34);
  assembly.add(key);
  const lamp = s.glow('#a293ff', 331, 0.47, 0, 78, 0);
  s.aboard('bridge', ['mira', 'maro', 'juno']);
  s.tick(({ t }) => {
    key.rotation.x = 0.45 * t;
    rotor.rotation.y = lines.rotation.y = t * 0.49;
    lamp.material.opacity = 0.46 + 0.08 * sin(t * 2.1);
  });
  s.cam([-183, 216, 408], [154, 142, 272], [0, 54, 0], [0, 57, 0], 44);
  return { assembly, rotor, lines, lamp };
}
