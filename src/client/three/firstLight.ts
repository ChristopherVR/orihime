import * as THREE from 'three';
import { pacific } from './pacific.ts';
import { cosmos } from './orbit.ts';
import type { FilmSet } from './stages.ts';
import { family } from './family.ts';
import { cable, gleam, haze, lamp, paint, rail, sheet } from './scenery.ts';
import { dice, type Kit } from './toon.ts';
import { ease } from './war.ts';
import { batchParts } from './batches.ts';
import { Earth } from './heavens.ts';

const { sin, cos, PI } = Math;
const brass = '#be864d',
  iron = '#213443';

/** Wings fold first at the shoulder, then at the tips. Birds ride the sea breeze between strokes. */
export function flock(s: FilmSet,delay=0,count=13) {
  const birds: THREE.Group[] = [];
  const d = dice(261);
  for (let i = 0; i < count; i++) {
    const bird = s.make('gull', (k) => {
      k.ball(6.2, 1.45, 1.95, '#ede9e4', { n: 8 }).ball(1.72, 1.58, 1.58, '#fffaed', { at: [5.1, 0.8, 0], n: 8 });
      k.limb([6, 0.9, 0], [9, 0.65, 0], 0.7, 0.01, '#dc7620');
      k.lock(
        [
          [-3, 0, 0],
          [-6, 0, 0],
          [-9, 0.45, 0],
        ],
        2.8,
        '#b3b4c1',
        { flat: 0.14, n: 5 },
      );
    });
    birds.push(bird);
    const wings = [-1, 1].map((side) => {
      const wing = s.make('gullWing' + side, (k) => k.limb([-1, 0, 0], [1, 0, 11 * side], 2.55, 1.36, '#fcf9f1', { n: 5 }));
      const tip = s.make(
        'gullTip' + side,
        (k) => {
          k.limb([0, 0, 0], [-4, -0.25, 9 * side], 1.46, 0.65, '#d4dbe2', { n: 5 });
          k.limb([-4, -0.25, 9 * side], [-7, -0.24, 13 * side], 0.81, 0.08, '#313445', { n: 5 });
        },
        1,
        0,
        11 * side,
      );
      bird.add(wing);
      wing.add(tip);
      return { side, wing, tip };
    });
    const x = -1280 - d() * 1130,
      z = -540 - d() * 1280,
      a = d() * 20;
    const v = 192 + d() * 73,
      y = 175 + d() * 245;
    s.tick(({ t }) => {
      t-=delay;
      bird.position.set(x + v * t, y + 28 * sin(t * 1.4 + a), z - 50 * t);
      bird.rotation.set(0.37 * sin(t * 2 + a), 0.17, 0.09 * cos(t * 1.4 + a));
      const flap = ease(0.1 + sin(t * 2 + a));
      for (const { side, wing, tip } of wings) {
        wing.rotation.x = -side * (0.24 + 0.44 * flap * sin(t * 11 + a));
        tip.rotation.x = side * (0.31 - 0.38 * flap * sin(t * 11 + a - 1.55));
      }
    });
  }
  batchParts(s, birds);
}

function post(k: Kit) {
  k.lathe(
    [
      [10, 0],
      [10, 5],
      [7, 6],
      [5, 38],
      [3.8, 42],
      [2.6, 193],
      [5.3, 196],
      [1, 202],
    ],
    iron,
    { n: 14 },
  );
  for (const y of [10, 42, 163, 181, 193]) k.tube(y < 42 ? 9 : 5, y < 42 ? 9 : 5, 2, brass, { at: [0, y, 0], n: 14 });
  k.lock(
    [
      [0, 164, 0],
      [12, 182, 0],
      [21, 185, 0],
      [28, 183, 0],
    ],
    2,
    iron,
  );
  k.limb([28, 184, 0], [28, 178, 0], 1.3, 2.8, iron);
  k.lathe(
    [
      [10, 0],
      [11, 2],
      [7, 5],
      [3, 8],
    ],
    iron,
    { at: [28, 171, 0], n: 16 },
  );
  k.ball(7, 6, 7, '#ede5ce', { at: [28, 171, 0], n: 16 });
}

function ferryStop(s: FilmSet, when: 'morning' | 'noon' | 'winter') {
  const winter = when === 'winter',
    morning = when === 'morning';
  pacific(s, when);
  s.light(winter ? '#c4e7ff' : '#ffce86', winter ? 1.8 : 2.35, '#739dee', '#4e4569', winter ? 0.81 : 1.2, [0.75, 0.44, -0.65], {
    rim: winter ? '#a6caff' : '#ffdb94',
    shade: '#132861',
    warm: winter ? '#99b5ff' : '#ffe5a4',
    reach: 710,
  });

  const park = s.make('quay' + when, (k) => {
    k.box(3000, 12, 560, winter ? '#c7d9f1' : '#867f75', { at: [0, -6, 175], r: 0 });
    rail(
      k,
      [
        [-1450, -87],
        [1450, -87],
      ],
      48,
      winter ? '#8495b5' : '#354558',
      0,
      85,
    );
    k.box(3000, 9, 39, winter ? '#d2d9f2' : '#ac957e', { at: [0, 4.5, -77], r: 1 });
    if (!winter) {
      for (let i = -22; i <= 22; i++) k.box(1, 0.16, 552, '#514f52', { at: [i * 60, 0, 176], r: 0 });
      k.box(2950, 0.5, 5, '#f7d589', { at: [0, 0.1, 80], r: 0 });
    } else {
      k.limb([-1450, 57, -87], [1450, 57, -87], 3, 3, '#dfebff');
    }
  });
  park.receiveShadow = true;
  for (const [i, x] of [-1150, -914, -678, -442, -206, 32, 268, 504, 740].entries()) {
    s.make('streetlight', post, x, 8, -75);
    const z = -75;
    const bulb = s.make('bulb', (k) => k.ball(7.2, 6.2, 7.2, '#ffd998', { glow: 2.6, n: 16 }), x + 28, 179, z);
    const on = s.flare('#ffa43a', 48, x + 28, 176, z + 6);
    const floor = gleam(s, '#ff9f38', 0.65, x + 28, -8, 170, 190, 0.7);
    s.tick(({ t }) => {
      const at = morning ? 5.41 + i * 0.39 : 2.15 + i * 0.38;
      const a = winter ? 0 : ease((t - at) / 0.21);
      const level = morning ? 1 - a : a;
      bulb.visible = level > 0.35;
      floor.visible = level > 0.35;
      on(level * (0.76 + 0.03 * sin(12 * t + i)));
    });
  }
  if (winter) {
    const snow = new THREE.PlaneGeometry(2400, 530, 108, 52).rotateX(-PI / 2);
    const v = snow.getAttribute('position');
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        z = v.getZ(i);
      const bank = Math.exp(-((z + 186 + 14 * sin(x / 113)) ** 2) / 5600);
      v.setY(i, 9 + bank * (22 + 9 * sin(x / 74)) + 4 * sin(x / 66 + z / 21) + 1.6 * cos(z / 13 - x / 85));
    }
    snow.computeVertexNormals();
    const bank = s.add(new THREE.Mesh(snow, new THREE.MeshStandardMaterial({ color: '#c6dbf7' })), 0, 0, 155);
    bank.receiveShadow = true;
    s.own(snow);
    haze(s, '#c2deff', 0.25, [
      [-270, 36, -61, 760, 140],
      [98, 80, -160, 940, 270],
    ]);
    s.drift(2100, [1800, 750, 1300], 3.6, '#e3eeff', [166, -106, 46], 180);
    s.drift(530, [1490, 770, 1250], 9, '#b4cdf6', [265, -138, -15], 140);
    s.cam([311, 145, 492], [235, 204, 336], [-33, 109, 0], [38, 161, 0], 33);
    return;
  }
  const { mother, daughter, clasp, grip } = family(s);
  s.make(
    'suitcase',
    (k) => {
      k.box(31, 32, 16, '#97543b', { at: [0, 16, 0], r: 3 });
      for (const x of [-9, 9]) {
        k.box(2.6, 33, 16.5, '#623d35', { at: [x, 16, 0] });
        k.box(4, 5, 1.8, brass, { at: [x, 26, 8], r: 0.5 });
      }
      k.torus(5, 1.35, '#422f2c', { at: [0, 33, 0] });
    },
    188,
    0,
    -6,
    0.31,
  );
  const childEyes = new THREE.Vector3(), adultEyes = new THREE.Vector3();
  const dawn = new THREE.Vector3(-376,219,-1032);
  const hand = new THREE.Vector3();
  s.tick(({ t }) => {
    const ask = morning ? 1-ease((t-3.29)/1.32) : ease((t-2.4)/1.1);
    const answer = morning ? 1-ease((t-3.9)/1.44) : ease((t-2.84)/1.4);
    const squeeze = morning ? ease((t-.47)/.87)*(1-ease((t-2.27)/1.4)) : answer;
    daughter.leanTowards(-.61 * ask, -.048 * ask, .035 * ask);
    mother.leanTowards(.51 * answer, .09 * answer, -.038 * answer);
    mother.eyes(adultEyes);
    daughter.eyes(childEyes);
    const sight = hand.copy(dawn).sub(adultEyes).normalize().multiplyScalar(60).add(adultEyes);
    mother.lookAtPoint(sight.lerp(childEyes,answer), .012*sin(t*1.8));
    sight.copy(dawn).sub(childEyes).normalize().multiplyScalar(60).add(childEyes);
    daughter.lookAtPoint(sight.lerp(adultEyes,ask), .02*cos(t*2.4));
    clasp.position.set(131 + .52*sin(t*1.04) - .68*squeeze, 62.8 + .61*sin(t*1.6) + 1.46*squeeze, -27.7 + 1.41*sin(t*1.14));
    clasp.rotation.set(.09,-.14+.19*squeeze,.072*cos(t*1.32)+.079*squeeze);
    grip(squeeze);
  });
  if (morning) {
    flock(s);
    const bounce = lamp(s,'#ffdfaa',0,89,120,77,8);
    const until = 2.82;
    s.insert={ cut:until, side:'before', subjects:[mother.root,daughter.root,clasp] };
    s.tick(({t})=>{
      bounce.intensity = t < until ? 43 : 8;
      if(t<until) {
        s.cam([135.5,65.8,14],[152,68.2,46],[131,63,-26],[131,68.13,-26],25);
      } else {
        s.cam([423,164,552], [302,112,489], [17,117,0], [-18,102,0],31);
      }
    });
  } else {
    s.cam([318, 120, 496], [312, 146, 490], [-27, 131, 0], [-24, 120, 0], 32);
    const near = lamp(s, '#ffba74', 0, 255, 60, 173, -70);
    s.tick(({ t }) => {
      near.intensity = 115 * ease((t - 4.05) / 0.21);
    });
  }
}

export const ferry = (s: FilmSet) => ferryStop(s, 'morning');
export const noon = (s: FilmSet) => ferryStop(s, 'noon');
export const frost = (s: FilmSet) => ferryStop(s, 'winter');

/** A weather satellite catches the last direct light before the shadow reaches the coast. */
export function shadow(s: FilmSet) {
  const sun: [number,number,number] = [-.24, .33, .91];
  s.light('#ffddb1', 2.1, '#79a1e7', '#241836', 1.1, sun, { rim: '#7db8ff' });
  cosmos(s, 'blue');
  const earth = new Earth(704, sun);
  s.add(earth.root, 222, -179, -1270);
  earth.root.traverse((m) => {
    if (m instanceof THREE.Mesh) s.own(m.geometry);
  });
  const relay = s.make('weatherBird', (k) => {
    k.box(44, 38, 48, '#c68736', { r: 5, gloss: 0.46 });
    const along = [PI / 2, 0, 0] as const;
    const alloy = '#b8c0d3';
    // The forward end carries the optics and the star tracker. The
    // attitude-control package and radiators sit aft of the solar array.
    k.lathe([[14, 21], [14, 24], [11, 26], [11, 31], [13, 34], [13, 42], [12, 43], [10, 42], [10, 37], [0, 37]], iron,
      { rot: along, n: 32 });
    for (const z of [26, 29, 32, 38, 42]) k.torus(z < 33 ? 11 : 12.5, .76, z === 32 ? brass : alloy, { at: [0,0,z], bare: true });
    k.ball(9.85, 9.85, 4, '#09264b', { at: [0,0,37.4], gloss: .7, n: 28 });
    k.torus(5, .41, '#3396ac', { at: [0,0,40.9], bare: true });
    k.ball(2.65, .96, .28, '#a1e7f9', { at: [-2.1,3.7,41.16], rot: [0,0,.25], glow: .81 });
    k.box(13, 9, 12, '#a66c34', { at: [-13,18,14], r: 1.3 });
    k.tube(3.6, 3.1, 7, '#172742', { at: [-13,18,22], rot: along });
    k.torus(3.38, .6, alloy, { at: [-13,18,25.5], bare: true });
    k.box(33, 27, 14, '#707582', { at: [0,0,-29], r: 4 });
    for (let i = 0; i < 6; i++) k.box(32, 1.2, 8, alloy, { at: [0, i*4-10,-37], bare: true });
    for (const sign of [-1, 1]) {
      const x = sign * 17;
      k.box(3, 30, 48, '#6b503b', { at: [x,0,.32], r: .41 });
      for (const y of [-13,13]) {
        k.box(35, 2.5, 49, '#eee0be', { at: [0,y,0], bare: true });
        k.tube(2.4,2.4,2,iron,{ at: [x,y,25], rot: along, n: 10, bare: true });
        k.limb([0,y,24.9],[x,0,24.9],.45,.45,'#f7c65d',{n:5,bare:true});
        k.tube(2.15,1.6,12,brass,{at:[x*1.25,y*.8,-18],rot:along,n:12});
      }
      k.box(12,12,13,iron,{at:[23*sign,0,0],r:1.2});
      k.tube(3.6,3.6,17,'#c09149',{at:[30*sign,0,0],rot:[0,0,PI/2]});
      cable(k,[sign*18,3,16],[sign*34,0,1],8,.94,iron);
      k.limb([20 * sign, 0, 0], [147 * sign, 0, 0], 1.7, 1.7, iron);
      for (let i = 0; i < 4; i++) {
        const panel = sign * (52 + i * 29);
        k.box(28, 73, 2, '#8496ac', { at: [panel, 0, 0] });
        for (let row = -3; row <= 3; row++) k.box(26.5, 9.52, 3.6, row % 2 ? '#274995' : '#142f6a', { at: [panel, row * 10, 0], gloss: 0.22, bare: true });
        for (const d of [-6.6,0,6.6]) k.box(.35,69,3.94,'#738fc1',{at:[panel+d,0,0],bare:true});
        for (const d of [-30,30]) k.box(3,5,4.2,'#a68048',{at:[panel-sign*14.5,d,0],bare:true});
      }
    }
    k.lathe(
      [
        [3, 0],
        [3, 17],
        [8, 20],
        [23, 31],
        [24, 33],
        [17, 30],
        [4, 24],
      ],
      '#e3e7ed',
      { at: [0, 17, 0], n: 36 },
    );
    k.torus(23.8,.76,iron,{at:[0,49.6,0],rot:along});
    k.torus(8,.92,alloy,{at:[0,33,0],rot:along});
    k.tube(7,8,11,iron,{at:[0,26,0]});
    for (let i=0;i<8;i++){
      const a = i*PI/4;
      k.limb([7*cos(a),35,7*sin(a)],[23*cos(a),48,23*sin(a)],.43,.65,'#7f879c',{bare:true,n:6});
      if (i%2) k.limb([22*cos(a),49,22*sin(a)],[0,60,0],.44,.44,'#647183',{n:6,bare:true});
    }
    k.limb([0, 34, 0], [0, 60, 0], 0.94, 1.3, iron);
    k.ball(3, 3, 3, brass, { at: [0, 61, 0] });
  });
  const glint = s.flare('#ffdc9a', 40, 0, 61, 0, relay);
  s.tick(({ t, k }) => {
    const shade = ease((k - .29) / .61);
    earth.set(t, .03, .96, shade);
    earth.root.rotation.set(.36, -2.43 + t * .012, -.16);
    relay.position.set(-400 + 128 * t, 154 - 57 * t, 60 - 48 * t);
    relay.rotation.set(0.35, 0.48 - t * 0.15, -0.4 - t * 0.031);
    glint((1 - shade) * (.13 + .74 * Math.exp(-((t-2.27)**2)*8)));
    s.lights.sun.intensity = 2.7 * (1 - ease((shade - .15) / .72));
    s.lights.fill.intensity = 1.3 - 1.03 * shade;
  });
  s.cam([-178, 12, 665], [62, 88, 440], [0, 42, -680], [80, 10, -784], 35);
}

export { shelter } from './district.ts';
export { harvest } from './harvest.ts';

/** Search receiver. The carrier arrives, the trace locks, then the three relays switch over to receive. */
export function receiver(s: FilmSet) {
  const trim = '#465870',
    floor = '#1c293c';
  s.light('#b2e6ff', 1.44, '#758abe', '#514360', 0.8, [0.66, 0.52, 0.63]);
  s.scene.background = new THREE.Color('#12223b');
  s.make('shortwave', (k) => {
    k.box(850, 500, 93, floor, { at: [0, 104, -66], r: 6 });
    k.box(313, 167, 18, trim, { at: [0, 110, -13], r: 7, gloss: 0.65 });
    k.box(296, 151, 14, iron, { at: [0, 110, -7], r: 4 });
    for (const a of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const x = a * (212 + 43 * (i % 2));
        const y = 76 + Math.floor(i / 2) * 78;
        k.tube(15, 14, 21, trim, { at: [x, y, -9], rot: [PI / 2, 0, 0], n: 16 });
        k.box(2, 11, 2, '#bdaa7b', { at: [x, y + 6, 1.5] });
        k.box(28, 3, 3, '#83c4ef', { at: [x, y + 25, -18], glow: 0.75 });
        for (let j = 0; j < 4; j++) k.box(6, 4, 3, j % 3 ? '#bd7541' : '#f3b84b', { at: [x + (j - 1.5) * 9, y - 27, -18], glow: 1 });
      }
    for (let i = 0; i < 15; i++) {
      k.box(41, 38, 12, trim, { at: [(i - 7) * 45, 3, -15], r: 1 });
      k.box(26, 4, 3, brass, { at: [(i - 7) * 45, 10, -9] });
    }
    for (let i = 0; i < 8; i++) k.box(356, 4, 2, iron, { at: [0, 214 + i * 7, -19] });
    for (const x of [-158, 158]) cable(k, [x, 200, -5], [x * 1.19, -2, 44], 31, 2.1);
  });
  const scope = paint('radioGlass', 1430, 670, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.52);
    g.addColorStop(0, '#164967');
    g.addColorStop(1, '#041629');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#6fcdfa49';
    for (let i = -15; i <= 15; i++) {
      c.fillRect(w / 2 + i * 45, 82, !i ? 3 : 1, 510);
      c.fillRect(28, h / 2 + i * 45, w - 56, !i ? 3 : 1);
    }
    c.fillStyle = '#b0e2f7';
    c.font = 'bold 28px monospace';
    c.letterSpacing = '5px';
    c.fillText('DEEP SPACE    /    RECEIVE', 28, 56);
    c.textAlign = 'right';
    c.fillText('CH 06', w - 31, 56);
    for (let i = 0; i < 135; i++) c.fillRect(44 + i * 10, 602, 2, i % 5 ? 8 : 18);
  });
  sheet(s, scope, 286, 134, [0, 110, 1]);
  const positions = new Float32Array(780 * 3);
  const wire = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3));
  s.own(wire);
  const signal = s.add(new THREE.Line(wire, new THREE.LineBasicMaterial({ color: new THREE.Color('#99fcff').multiplyScalar(3) })), 0, 110, 2);
  signal.frustumCulled = false;
  const lights = [-1, 0, 1].map((i) => {
    const x = i * 45;
    const on = s.make('receive', (k) => k.box(26, 4.1, 4, '#6cfff1', { glow: 3 }), x, 10, -8);
    return { on, flash: s.flare('#76ebff', 19, x, 10, -1) };
  });
  const fill = lamp(s, '#64cbff', 0, 260, 4, 97, 87);
  s.tick(({ t }) => {
    const strength = ease((t - 2.45) / 0.55);
    for (let i = 0; i < positions.length / 3; i++) {
      const x = i / 779;
      const pulse = (x + t * 0.43) * 3;
      const mod = Math.pow(0.5 - 0.5 * cos(2 * PI * pulse), 4);
      const staticNoise = 2.1 * sin(741 * x - t * 55) * cos(389 * x + t * 17) + 1.2 * sin(x * 2582 + t * 36);
      positions[i * 3] = 271 * (x - 0.5);
      positions[i * 3 + 1] = staticNoise + strength * (3 + 36 * mod) * sin(x * 135 + 11 * t);
    }
    wire.getAttribute('position').needsUpdate = true;
    lights.forEach(({ on, flash }, i) => {
      const u = ease((t - 2.6 - i * 0.36) / 0.12);
      on.visible = u > 0.5;
      flash(u * 0.8);
    });
    fill.intensity = 30 + 100 * strength;
  });
  s.cam([-186, 135, 428], [-18, 102, 332], [58, 94, 0], [5, 97, 0], 38);
}
