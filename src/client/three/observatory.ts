import * as THREE from 'three';
import { spiral } from './chart.ts';
import { glowSprite, dice, type V3 } from './toon.ts';
import { orihime, type Craft3 } from './ships.ts';
import { courier, spindle } from './lys.ts';
import { ease, screens } from './war.ts';
import { deck, decking, dust, gleam, lamp, paint, shaft, seat } from './scenery.ts';
import { civilian } from './travellers.ts';
import type { FilmSet } from './stages.ts';
import { Structure } from './structure.ts';

const { PI, sin, cos } = Math;
const ice = '#84efff',
  brass = '#ffbe6c';
const axis = [PI / 2, 0, 0] as const;

/** Labels belong to the illuminated plot and disappear with their source. */
function marker(root: THREE.Object3D, name: string, p: V3, color: string, width: number) {
  const map = paint('plot ' + name, 512, 112, (g, w, h) => {
    g.fillStyle = 'rgba(4,15,39,.89)';
    g.fillRect(0, 0, w, h);
    g.fillStyle = color;
    g.fillRect(0, 0, 6, h);
    g.fillRect(w - 6, 0, 6, h);
    g.font = '700 70px "Barlow Condensed",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, w / 2, h * 0.46, w - 46);
  });
  const card = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, transparent: true }));
  card.position.set(...p);
  card.scale.set(width, (width * 112) / 512, 1);
  card.renderOrder = 10;
  root.add(card);
  return card;
}

function star(s: FilmSet, group: THREE.Object3D, at: V3, color: string, label: string) {
  const beacon = new THREE.Group();
  group.add(beacon);
  beacon.position.set(...at);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5, 0.28, 6, 48), new THREE.MeshBasicMaterial({ color }));
  s.own(ring.geometry);
  beacon.add(glowSprite(color, 28, 1.43), glowSprite('#ffffff', 7, 2.41), ring);
  marker(beacon, label, [0, 18, 0], color, 56);
  s.tick(({ t }) => {
    ring.scale.setScalar(1 + 0.146 * sin(5 * t));
  });
  return beacon;
}

function galaxy(s: FilmSet) {
  const group = s.add(new THREE.Group(), 0, 139, 0);
  const disk = spiral(110, 17800, 619);
  disk.traverse((o) => {
    if (!(o instanceof THREE.Points)) return;
    s.own(o.geometry);
    // The cinematic camera is independent of the player's last chart zoom.
    (o.material as THREE.ShaderMaterial).uniforms.uPx = { value: 1510 };
  });
  group.add(disk);
  star(s, group, [-67, -4, 12], ice, 'SOL');
  star(s, group, [83, 30, -27], brass, 'LYS');
  const path = new THREE.CubicBezierCurve3(
    new THREE.Vector3(83, 30, -27),
    new THREE.Vector3(49, 78, 0),
    new THREE.Vector3(-32, 56, 50),
    new THREE.Vector3(-67, -4, 12),
  );
  const link = new THREE.Mesh(new THREE.TubeGeometry(path, 90, 0.44, 6, false), new THREE.MeshBasicMaterial({ color: '#ffce89' }));
  s.own(link.geometry);
  const pulse = glowSprite('#ffd494', 18, 2.3);
  group.add(link, pulse);
  s.tick(({ t }) => {
    const progress = ease((t - 0.11) / 2.02);
    pulse.position.copy(path.getPoint(progress));
    link.geometry.setDrawRange(0, 36 * Math.round(progress * 90));
    group.visible = t < 2.91;
    group.scale.setScalar(Math.max(0.002, 1 - ease((t - 2.05) / 0.86)));
    disk.rotation.set(0.31 + 0.14 * sin(t * 0.84), t * 0.34, -0.08, 'ZXY');
  });
}

/** The blueprints scan across the very same hulls that fly in the game.
 * A depth-tested surface gives the mast, cannon and ring their own edges. */
function scan(s: FilmSet, craft: Craft3, radius: number, hue: string) {
  const reveal = { value: 0 };
  const clock = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ink: { value: new THREE.Color(hue) }, sweep: reveal, clock, radius: { value: radius }, basis: { value: new THREE.Matrix4() } },
    vertexShader: `varying vec3 n, v; varying vec3 p; uniform mat4 basis;
      void main(){
        vec4 xyz=modelMatrix*vec4(position,1.);
        p=(basis*xyz).xyz;
        n=normalize(normalMatrix*normal);
        vec4 q=viewMatrix*xyz;
        v=normalize(-q.xyz);
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader: `varying vec3 n,v,p;uniform vec3 ink; uniform float clock, sweep, radius;
      void main(){
        float coord=p.x/radius;
        if(coord>sweep)discard;
        float line=1.-smoothstep(.0,.032,abs(coord-sweep));
        float edge=pow(1.-abs(dot(normalize(n),normalize(v))),2.3);
        float bar=smoothstep(.8,1.,cos((p.y+clock*8.)*1.45));
        float divisions=smoothstep(.975,1.,cos(coord*157.));
        float plane=clamp(.12+.19*n.y+.16*n.x,.04,.43);
        gl_FragColor=vec4(ink*(plane+.8*edge+.28*bar+.32*divisions)+vec3(.86,.98,1.)*(.74*line+.21*edge),1.);
      }`,
  });
  const group = s.add(craft.root);
  const hidden = new Set<THREE.Material>();
  group.traverse((o) => {
    if (o instanceof THREE.Sprite) o.visible = false;
    if (!(o instanceof THREE.Mesh)) return;
    if (o.material !== craft.skin.solid && o.material !== craft.skin.light) {
      o.visible = false;
      hidden.add(o.material);
      return;
    }
    o.castShadow = o.receiveShadow = false;
    o.material = mat;
  });
  s.own(craft.skin, ...hidden, mat);
  const refresh = (time: number) => {
    clock.value = time;
    if (!group.visible) return;
    group.updateWorldMatrix(true, false);
    (mat.uniforms.basis!.value as THREE.Matrix4).copy(group.matrixWorld).invert();
  };
  return { group, reveal, refresh };
}

function transmission(s: FilmSet) {
  galaxy(s);
  const plan = scan(s, orihime(), 187, ice);
  const ship = plan.group;
  const title = marker(ship, 'ORIHIME', [45, 49, -4], ice, 78);
  const mail = scan(s, courier(), 94, '#9af9ee');
  const detail = s.make('lys:spindle', spindle);
  const spindleName = marker(detail, 'SPINDLE', [0, 26, 2], brass, 52);
  const rings = s.make('cutaway', (k) => {
    for (const z of [-1, 1]) {
      k.torus(22, 0.48, ice, { at: [32 * z, 0, 0], rot: [0, PI / 2, 0], glow: 1.6, n: 42 });
      k.torus(24, 0.22, '#63b1eb', { at: [33 * z, 0, 0], rot: [0, PI / 2, 0], glow: 1.5, n: 42 });
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6;
        k.box(5, 1, 1.2, brass, { at: [33 * z, 24 * cos(a), 24 * sin(a)], rot: [a, 0, 0], glow: 1.5 });
      }
    }
  });
  const rendezvous = s.make('saturn:plot', (k) => {
    k.ball(24, 22, 24, '#ec9163', { glow: 0.78, n: 42 });
    for (let i = 0; i < 7; i++)
      k.torus(30 + i * 2.6, i === 4 ? 0.22 : 0.92, i < 4 ? '#ffa957' : '#ffe5af', { rot: [1.34, -0.26, 0], glow: i < 4 ? 1.6 : 1.1, n: 80 });
    for (let i = -3; i <= 3; i++) k.torus(Math.sqrt(24 * 24 - 23 * i * i), 0.5, '#ffbd68', { at: [0, i * 4.6, 0], rot: axis, glow: 1.15, n: 64 });
  });
  marker(rendezvous, 'SATURN', [0, 33, 0], brass, 46);
  s.tick(({ t }) => {
    const hull = ease((t - 2.16) / 0.52) * (1 - ease((t - 5.21) / 0.74));
    ship.visible = hull > 0;
    ship.position.set(-14 + 49 * ease((t - 4.73) / 0.88), 132 + 3 * sin(t), -2);
    ship.scale.setScalar(0.71 * Math.max(hull, 0.001));
    ship.rotation.set(-0.17, 0.42 - 0.36 * (t - 2.2), 0.063);
    plan.reveal.value = -0.84 + 2.09 * ease((t - 2.18) / 1.32);
    title.visible = t > 3.22 && hull > 0.35;
    const show = ease((t - 5.36) / 0.74) * (1 - ease((t - 7.29) / 0.66));
    detail.visible = rings.visible = show > 0.001;
    detail.position.set(0, 141 + 2 * sin(t * 3), 0);
    detail.rotation.set(t * 0.7, 0.6 - (t - 5.4) * 0.44, -0.02);
    detail.scale.setScalar(1.37 * show);
    rings.position.copy(detail.position);
    rings.rotation.copy(detail.rotation);
    rings.scale.copy(detail.scale);
    spindleName.visible = show > 0.5;
    // Keep the label above the lens as the three leaves turn.
    spindleName.position.set(0, 29 * cos(t * 0.7), -29 * sin(t * 0.7));
    const arrival = ease((t - 7.43) / 0.53);
    mail.group.visible = arrival > 0;
    mail.group.scale.setScalar(0.57 * Math.max(0.001, arrival));
    mail.group.rotation.set(-0.18, -0.64 + 0.12 * (t - 8), 0.06);
    mail.group.position.set(-71 + 12.1 * (t - 7.5), 132 + 1.86 * (t - 8), 5);
    mail.reveal.value = -1 + 2.15 * ease((t - 7.43) / 0.58);
    const sat = ease((t - 8.35) / 0.84);
    rendezvous.visible = sat > 0.001;
    rendezvous.position.set(62, 138, -35);
    rendezvous.scale.setScalar(sat);
    rendezvous.rotation.set(0.1, t * 0.056, 0.26);
    plan.refresh(t);
    mail.refresh(t);
  });
}

function lab(s: FilmSet) {
  deck(s, decking('#2c4162', 12, false), -600, -751, 600, 600, 0, 113);
  const b = new Structure();
  const dark = '#202940',
    blue = '#385780',
    rail = '#55718b';
  const d = dice(2214);
  b.box(0, 194, -598, 1380, 436, 94, '#0d1631');
  for (const sign of [-1, 1]) {
    b.box(sign * 577, 176, 0, 60, 430, 1320, blue);
    b.box(sign * 401, 163, -486, 377, 359, 80, dark);
    b.box(sign * 343, 84, -301, 344, 166, 66, '#1b263f');
    b.box(sign * 343, 173, -304, 366, 7, 81, rail);
    b.box(sign * 343, 166, -268, 335, 3, 6, brass, 1.52);
    for (let j = 0; j < 4; j++) {
      const x = sign * (224 + 79 * j);
      b.box(x, 126, -261, 72, 43, 16, rail);
      b.box(x, 126, -252, 66, 37, 4, '#0c1226');
      for (let a = 0; a < 8; a++) {
        b.box(x + 6.6 * (a - 3.5), 126 + d() * 22 - 11, -248, 4, 6 + d() * 7, 2, j % 2 ? ice : brass, 1.45);
        b.box(x + 6.6 * (a - 3.5), 102, -247, 4, 2, 3, j % 2 ? brass : ice, 1.34);
      }
      for (let n = 0; n < 3; n++) b.box(x + sign * 22 * (n - 1), 58, -261, 16, 70, 13, n ? dark : blue);
      b.box(x, 88, -253, 39, 2, 4, ice, 1.43);
    }
    for (let i = 0; i < 4; i++) {
      const z = -332 + 188 * i;
      b.box(sign * 427, 157, z, 72, 335, 37, blue);
      b.beam([sign * 427, 192, z], [sign * 260, 340, z], 28, 23, rail);
      b.beam([sign * 401, 221, z + 12], [sign * 244, 341, z + 12], 6, 6, ice, 1.51);
      for (const q of [-1, 1]) b.box(sign * 427 + 29 * q, 130, z + 19, 4, 179, 6, ice, 1.65);
    }
    b.box(sign * 221, 250, -384, 12, 220, 15, rail);
    b.box(sign * 221, 256, -368, 3, 146, 5, ice, 2);
  }
  for (let j = -4; j <= 4; j++) {
    const x = j * 44;
    b.box(x, 215, -503, 41, 225, 14, j % 2 ? dark : '#192440');
    b.box(x, 258, -499, 3.4, 119, 12, blue);
    for (let n = 0; n < 12; n++) b.box(x, 138 + n * 14, -492, 25, 2.3, 4, '#34466c');
  }
  for (let y = 0; y < 6; y++) b.box(0, 307 - y * 6, -450, 422, 2.7, 16, blue);
  for (let z = -450; z < 340; z += 132) {
    b.box(0, 350, z, 1200, 16, 114, '#233758');
    for (const sign of [-1, 1]) b.box(sign * 238, 339, z, 145, 5, 16, '#c1e7ff', 1.59);
  }
  b.build(s, 'signal room', { light: [-0.53, 0.71, 0.68], start: 177, end: 1640, haze: '#193553' });
  for (const q of [-1, 1]) {
    s.make(
      'instrument arm',
      (k) => {
        k.box(19, 142, 21, '#334562', { at: [0, 71, 0], r: 3 });
        k.box(10, 56, 23, '#193256', { at: [0, 92, 0], r: 0.8 });
        k.box(2, 41, 24, ice, { at: [0, 92, 0], glow: 1.37, r: 0 });
        k.tube(17, 17, 24, '#415981', { rot: [PI / 2, 0, 0], at: [0, 142, 0], n: 24 });
        k.tube(9, 9, 29, '#121932', { rot: [PI / 2, 0, 0], at: [0, 142, 0] });
        k.torus(6, 0.76, brass, { at: [0, 142, 15.4], glow: 1.51 });
      },
      176 * q,
      0,
      -227,
    );
    const arm = s.make(
      'scanner head' + q,
      (k) => {
        k.limb([0, 0, 0], [-46 * q, 35, 0], 7, 5, '#526279');
        k.ball(9, 9, 9, '#37405f', { at: [-46 * q, 35, 0], n: 16 });
        k.limb([-46 * q, 35, 0], [-74 * q, 35, 27], 5, 6, '#192840');
        k.ball(4, 4, 4, '#95dcff', { at: [-76 * q, 35, 31], glow: 1.72 });
      },
      176 * q,
      142,
      -227,
    );
    s.tick(({ t }) => {
      arm.rotation.x = -0.28 + 0.44 * sin(0.7 * t + q);
    });
  }
  screens(
    s,
    [
      { at: [-298, 228, -398], w: 114, h: 71, color: '#ffbb5b' },
      { at: [298, 228, -398], w: 114, h: 71 },
    ],
    0.94,
  );
  s.make('projector ceiling', (k) => {
    for (const [r, h] of [
      [158, 308],
      [142, 301],
      [123, 294],
      [113, 290],
    ] as const) {
      k.torus(r, 4, blue, { at: [0, h, 0], rot: axis, n: 72 });
      k.torus(r - 0.6, 1.35, ice, { at: [0, h - 3.3, 0], rot: axis, glow: 1.63, n: 72 });
    }
  });
  for (const q of [-1, 1]) {
    const x = q * 288;
    s.extra({ ...civilian(q < 0 ? 2 : 3), scarf: undefined }, x, -183, PI / 2, 'work');
    s.make('console chair', (k) => seat(k, '#3c4a78', '#26304e', false, true), x, 0, -183, PI / 2);
    s.make(
      'console desk',
      (k) => {
        k.box(39, 4, 129, '#485978', { at: [44, 47, 0], r: 1.3 });
        k.box(3, 46, 115, '#2e3652', { at: [61, 23, 0] });
        k.box(4, 34, 84, '#151f32', { at: [60, 72, 0], r: 2 });
      },
      x,
      0,
      -183,
      PI / 2,
    );
    screens(s, [{ at: [x, 72, -240], w: 78, h: 28 }], 1);
  }
}

export function capsule(s: FilmSet, recovered = false) {
  s.light('#dbf2ff', 1.75, '#809fdf', '#362950', 0.72, [0.64, 0.74, 0.66], { rim: '#9deaff', shade: '#121a4d', warm: '#ceebff', reach: 516 });
  s.scene.background = new THREE.Color('#070b1e');
  lab(s);
  s.make('stellar table', (k) => {
    k.lathe(
      [
        [88, 0],
        [90, 7],
        [81, 12],
        [63, 17],
        [49, 24],
        [51, 47],
        [84, 56],
        [94, 63],
        [95, 72],
        [87, 75],
        [0, 75],
      ],
      '#203450',
      { n: 24, gloss: 0.68 },
    );
    for (const [y, r] of [
      [11, 83],
      [18, 63],
      [59, 89],
      [74, 89],
    ] as const)
      k.torus(r, 0.84, ice, { at: [0, y, 0], rot: axis, glow: 1.16, n: 72 });
    k.tube(80, 80, 3, '#133357', { at: [0, 75, 0], n: 72 });
    for (const r of [15, 18, 38, 52, 73]) k.torus(r, 0.45, ice, { at: [0, 77, 0], rot: axis, glow: 0.95, n: 72 });
    for (let i = 0; i < 48; i++) {
      const a = (i * PI) / 24;
      k.box(3, 2, 7, i % 6 ? '#597498' : brass, { at: [92 * cos(a), 68, -92 * sin(a)], rot: [0, a, 0], glow: i % 6 ? 0 : 1.3 });
      k.box(6, 1, 1.2, ice, { at: [66 * cos(a), 77, -66 * sin(a)], rot: [0, a, 0], glow: i % 6 ? 0.35 : 1.45 });
    }
  });
  const doctor = s.actor('reyes', -139, 15, 0.05, 'atEase', { outfit: 'coat' });
  s.make(
    'aide station',
    (k) => {
      k.limb([0, 0, 0], [11, 61, -5], 2.6, 2.6, '#283953');
      k.box(33, 3.8, 34, '#28405a', { at: [18, 65, -4], rot: [0, 0, -0.29], r: 1.4 });
      k.box(28, 0.7, 29, '#2b878c', { at: [19, 67, -4], rot: [0, 0, -0.29], glow: 0.9 });
      for (const a of [-1, 0, 1]) k.box(17, 0.8, 1, ice, { at: [19, 68, a * 5 - 6], rot: [0, 0, -0.29], glow: 1.15 });
    },
    95,
    0,
    24,
  );
  const aide = s.extra(
    { ...civilian(2), look: { ...civilian(2).look, coat: '#e0e6ee', trim: '#598dc2' }, scarf: undefined },
    147,
    30,
    2.83,
    'read',
  );
  const targetPoint = new THREE.Object3D();
  targetPoint.name = 'Hologram focus';
  s.scene.add(targetPoint);
  const focus = targetPoint.position;
  s.tick(({ t, k }) => {
    aide.root.rotation.y = 2.83 + 0.14 * ease((t - 1.8) / 2.65);
    // Watch the signal travel to Sol, then follow the ship, the exposed
    // spindle and finally the small courier. The tablet stays in both hands.
    if (recovered) focus.set(0,107+35*k+sin(t*3),0);
    else {
      const track = ease((t-.11)/2.02);
      const hull = ease((t-1.87)/.84), core = ease((t-4.93)/.85);
      const mail = ease((t-7.25)/.85), target = ease((t-8.52)/1.27);
      const x = (83-150*track)*(1-hull) + (-14+24*core)*hull;
      focus.set(x*(1-mail)+(-61+123*target)*mail,139+23*(1-hull)+5*core-6*mail, -26*(1-hull)-35*target);
    }
    doctor.lookAtPoint(focus);
    aide.lookAtPoint(focus);
  });
  shaft(s, [0, 78, 0], [0, 237, 0], 33, 113, '#56c6ff', 0.22);
  shaft(s, [0, 305, 0], [0, 71, 0], 67, 100, '#8cc6fd', 0.11);
  s.glow(ice, 111, 0.31, 0, 81, 0, 0.14);
  const key = lamp(s, '#57c6ff', 29, 316, 0, 83, 44);
  gleam(s, ice, 0.64, 0, 77, 321, 233);
  s.tick(({ t }) => {
    key.intensity = 23 + 3 * cos(t * 4.7) + 8 * sin(1.3 * t);
  });
  dust(s, 94, '#c1f7ff', 163, [200, 174, 211], 1.25);
  if (!recovered) {
    transmission(s);
    s.cam([96, 168, 498], [-68, 139, 352], [0, 116, -25], [0, 137, -15], 34);
  } else {
    const core = s.make('lys:spindle', spindle);
    const halo = s.glow('#72f4ec', 85, 0.43, 0, 121, 14, 0.13);
    const pulse = s.flare('#ffdfa6', 47, 0, 135, 15);
    s.tick(({ t, k }) => {
      core.position.y = halo.position.y = 107 + 35 * k + sin(3 * t);
      core.rotation.set(t * 0.81, 0.53 - k, 0.16 * sin(t));
      pulse(Math.exp(-(((t - 3.08) / 0.25) ** 2)));
    });
    s.cam([72, 127, 260], [-37, 113, 195], [0, 115, 0], [0, 136, 0], 31);
  }
}
