import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import { dice, type V3 } from './toon.ts';
import { Structure } from './structure.ts';
import { paint, sheet, haze, lamp, dust, deck, decking } from './scenery.ts';
import { ease } from './war.ts';
import { family } from './family.ts';
import { groundWalkers } from './footprints.ts';

const { sin, cos, PI } = Math;
const reverse = 4.32;
const iron = '#354361',
  yellow = '#c87731',
  rail = '#9cb4c3';

/** Every plant in the hydroponic gallery grows from a socket. The blades
 * bend around the midrib and pick up the light of their own bank. */
function lettuces(s: FilmSet, beds: V3[], power: { value: number }) {
  const positions: number[] = [],
    colours: number[] = [],
    indices: number[] = [];
  const d = dice(4215);
  for (const [x, y, z] of beds) {
    const height = 14 + d() * 14;
    for (let leaf = 0; leaf < 9; leaf++) {
      const az = leaf * 2.4 + d() * 0.7,
        size = height * (0.73 + 0.32 * d()),
        f = leaf / 9;
      const shade = new THREE.Color().setHSL(0.2 + d() * 0.07, 0.52 + d() * 0.33, 0.2 + f * 0.18);
      const start = positions.length / 3;
      for (let j = 0; j < 6; j++) {
        const u = j / 5,
          r = size * (0.83 - 0.61 * f) * u,
          h = size * (0.42 + 0.55 * f) * sin(u * (2.4 - f));
        const width = size * 0.31 * Math.pow(sin(u * PI), 0.67) * (0.9 + d() * 0.22);
        for (let k = -1; k <= 1; k++) {
          const l = k * width;
          positions.push(x + cos(az) * r - sin(az) * l, y + h + Math.abs(l) * 0.29, z + sin(az) * r + cos(az) * l);
          const gain = (0.16 + 0.72 * u + 0.13 * k) * (k ? 0.55 : 1.22);
          colours.push(shade.r * gain, shade.g * gain, shade.b * gain);
          if (j > 0 && k < 1) {
            const a = start + j * 3 + k + 1;
            indices.push(a - 3, a - 2, a, a, a - 2, a + 1);
          }
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry().setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const material = new THREE.ShaderMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, power },
    vertexShader: `
      varying vec3 leaf;
      uniform float uTime,power;
      void main(){
        vec3 p=position;
        float wave=sin(p.x*.082+p.z*.053+uTime*1.9);
        p.x+=wave*color.g*.95;
        float cutting=smoothstep(0.,.065, power+(-p.z-805.)*.00113);
        float nearRow=1.-smoothstep(18.,465.,-p.z);
        vec3 c=color*vec3(1.37,1.16,.68)*(1.+.05*wave);
        c=mix(c,c*vec3(.035,.085,.32)+vec3(.004,.011,.027),cutting);
        leaf=mix(vec3(.03,.087,.14),c,.38+.62*nearRow);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 leaf;
      void main(){gl_FragColor=vec4(leaf,1.);}`,
  });
  s.own(geo);
  s.add(new THREE.Mesh(geo, material));
  s.tick(({ t }) => {
    material.uniforms.uTime!.value = t;
  });
}

/** The estimate belongs to the public gallery, above the last row of plants. */
function reserveIndicator(s: FilmSet, frame: Structure) {
  const face=paint('Harvest estimate',1280,426,(c,w,h)=>{
    c.fillStyle='#0b1624';
    c.fillRect(0,0,w,h);
    c.fillStyle='#183349';
    c.fillRect(0,0,w,90);
    c.fillStyle='#9ecac6';
    c.font='600 48px "Barlow Condensed", sans-serif';
    c.letterSpacing='6px';
    c.fillText('D6    /    HYDROPONICS',49,62);
    c.fillStyle='#63e0d6';
    for(let i=0;i<5;i++) c.fillRect(w-154+i*20,48-i*6,14,7+i*6);
    c.fillStyle='#c9d6d5';
    c.font='600 55px "Barlow Condensed", sans-serif';
    c.fillText('FOOD RESERVES',46,197);
    c.fillStyle='#739fa7';
    c.font='43px monospace';
    c.letterSpacing='3px';
    c.fillText('ALL DISTRICTS',48,279);
    c.fillStyle='#ffbf6d';
    c.font='bold 189px "Barlow Condensed", sans-serif';
    c.fillText('412',657,282,297);
    c.font='bold 82px "Barlow Condensed", sans-serif';
    c.fillText('DAYS',993,282,216);
    for (let i=0;i<65;i++) {
      c.fillStyle=i<17?'#f5a54d':'#273846';
      c.fillRect(50+i*18.2,351,13,24);
    }
    c.fillStyle = 'rgba(6,10,27,.13)';
    for(let y=0;y<h;y+=6) c.fillRect(0,y,w,2);
  });
  const x=91,y=111,z=101;
  s.make('Reserve counter',k=>{
    k.box(125,48,10,'#172237',{r:3});
    k.box(120,44,11,'#84664e',{r:2});
    k.box(118,42,12,'#11182b',{r:2});
    for(const a of [-1,1]) for(const h of [-18,18]) {
      k.tube(.82,.82,1,rail,{at:[a*60,h,5.1],rot:[PI/2,0,0],n:10});
    }
  },x,y,z);
  sheet(s,face,112,37.27,[x,y,z+6.3],[0,0,0],{k:1.16});
  for(const a of [-1,1]) {
    const edge=x+a*54;
    frame.box(edge,148,z-4,4,77,6,iron);
    frame.box(edge,153,z-4,5.6,13,9,rail);
    frame.box(edge,179,z-3,12,19,8,yellow);
  }
}

/** The public walkway is on the dry side of the greenhouse. It has its own
 * light circuit, so we can see the two faces in the glass after the cut. */
function gallery(s: FilmSet) {
  const frame=new Structure();
  deck(s, decking('#172137',82), -625, 56, 625, 485, 0, 85);
  frame.box(0,116,438,1414,274,24,'#172239');
  for (let i=-4;i<=4;i++){
    const x=i*146;
    frame.box(x,89,419,132,174,14,'#25344c');
    frame.box(x,114,409,114,104,8,'#0c192f');
    frame.box(x,115,404,101,91,3,i%3?'#905449':'#2c5472');
    frame.box(x,167,401,96,3,9,'#ffe4a4',1.37);
    frame.box(x,34,405,127,46,10,iron);
    for(const side of [-1,1]){
      frame.box(x+side*38,114,400,4,96,6,'#20273e');
      frame.box(x+side*26,58,400,22,4,11,yellow);
    }
    frame.box(x+73,106,393,12,212,80,iron);
    frame.beam([x+73,140,356],[x+73,204,304],12,14,rail);
    frame.box(x+73,206,222,12,11,172,iron);
    frame.box(x,208,283,117,7,16,'#ffd396',1.42);
    for(let j=0;j<10;j++) frame.box(x-56+j*12,32,397,6,23,7,'#10182f');
  }
  for(const y of [20,27,188,197]) frame.box(0,y,93,1400,7,12,iron);
  for (const x of [-253,-148,182,268]) {
    frame.box(x,91,93,9,185,12,'#445776');
    frame.box(x,90,102,2,88,1,'#94d4e8',1.23);
    frame.box(x,26,103,18,41,15,'#2a3e58');
  }
  frame.box(0,10,96,1400,19,12,iron);
  frame.box(0,33,105,1400,4,8,rail);
  frame.box(0,172,100,1400,2,6,'#99d8f9',1.36);
  frame.box(0,183,105,1400,8,19,'#364464');
  reserveIndicator(s,frame);
  frame.build(s,'Public gallery',{haze:'#24395e',start:136,end:704,light:[.41,.66,-.54]});
  // Droplets follow gravity on the inside of the pane. Leave a clear patch
  // at eye level for the reverse angle.
  const mist=paint('Farm condensation',1536,768,(c,w,h)=>{
    const p=dice(814);
    const film=c.createLinearGradient(0,0,0,h);
    film.addColorStop(0,'rgba(162,201,246,.34)');
    film.addColorStop(.32,'rgba(133,188,223,.08)');
    film.addColorStop(.68,'rgba(133,186,210,.05)');
    film.addColorStop(1,'rgba(154,226,231,.47)');
    c.fillStyle=film;
    c.fillRect(0,0,w,h);
    for (let i=0;i<3000;i++) {
      const x=p()*w, y=p()*h;
      const r=.51+p()**4*3.3;
      if(y>170 && y<562 && x>504 && x<1070 && p()<.92) continue;
      c.fillStyle='rgba(15,35,64,.38)';
      c.beginPath();
      c.ellipse(x,y,r,r*1.32,0,0,2*PI);
      c.fill();
      c.fillStyle='rgba(207,241,254,.65)';
      c.fillRect(x-r*.6,y+.29*r,r,.44*r);
      if(r>3.42) c.fillRect(x,y-3,1.05,-(p()**3)*124);
    }
  });
  sheet(s,mist,332,161,[16,105,93],[0,0,0],{opacity:.46,double:true});
}

/** The child looks up first. Her mother has no answer. The little squeeze
 * of the same fingers at the ferry is the only reply before the signal. */
function vigil(s:FilmSet, power:{value:number}) {
  const { mother,daughter,clasp,grip } = family(s);
  s.insert = { cut:reverse, side:'after', subjects:[mother.root,daughter.root,clasp] };
  mother.restMood = daughter.restMood = 'sad';
  for (const person of [mother,daughter]) person.root.traverse(o=>{o.receiveShadow=false;});
  mother.root.position.set(-12,0,162);
  daughter.root.position.set(-66,0,163);
  mother.root.rotation.y=1.37;
  daughter.root.rotation.y=1.18;
  const from=new THREE.Vector3(), target=new THREE.Vector3(), eye=new THREE.Vector3();
  // Turning from the display to a child at your side traces an arc. A
  // straight interpolation passes too close to the face and drives the chin
  // into the scarf at the very moment the eyes pass the camera.
  const turnTo=(a:THREE.Vector3, b:THREE.Vector3, k:number) => {
    const yaw=(p:THREE.Vector3)=>Math.atan2(p.x-eye.x,eye.z-p.z);
    const pitch=(p:THREE.Vector3)=>Math.atan2(p.y-eye.y,Math.hypot(p.x-eye.x,p.z-eye.z));
    const angle=yaw(a)*(1-k)+yaw(b)*k;
    const lift=pitch(a)*(1-k)+pitch(b)*k;
    a.set(Math.sin(angle),Math.tan(lift),-Math.cos(angle)).multiplyScalar(100).add(eye);
  };
  const warm = lamp(s,'#ffb671',82,363,-120,136,269);
  lamp(s,'#93b7ff',132,277,34,96,68);
  lamp(s,'#b6dafa',81,189,-101,53,74);
  lamp(s,'#ffd1a0',122,159,-71,146,111);
  s.tick(({t})=>{
    const ask=ease((t-5.12)/1.41), answer=ease((t-6.64)/1.33);
    const squeeze=ease((t-7.3)/1.54);
    const listen=ease((t-9.02)/1.5);
    const lamps=power.value;
    warm.intensity=87-37*lamps;
    s.lights.sun.intensity=2.2-1.77*lamps;
    s.lights.fill.intensity=1.48-.46*lamps;
    const tug = Math.sin(Math.PI * ease((t - 5.68) / 1.36)) ** 2;
    daughter.leanTowards(-.39 * ask, -.042 * ask, .057 * ask - .029 * tug);
    mother.leanTowards(.71 * answer - .22 * listen, .137 * answer - .071 * listen, -.04 * squeeze);
    daughter.eyes(eye);
    turnTo(from.set(14,99,-110),mother.eyes(target),ask);
    daughter.lookAtPoint(from,.018*sin(t*1.8));
    mother.eyes(eye);
    turnTo(from.set(66,107,83),daughter.eyes(target),answer);
    turnTo(from,target.set(-37,104,80),.72*listen);
    mother.lookAtPoint(from,-.023*sin(t*1.4));
    mother.setMood(t>7.06 && t<7.42 || t>9.29 && t<9.44 ? 'sad:shut' : 'sad:open');
    daughter.setMood(t>5.29 && t<5.46 || t>8.22 && t<8.34 ? 'sad:shut' : 'sad:open');
    clasp.position.set(-39-1.5*tug,62.4+.44*sin(t*1.76)+2*squeeze+2.3*tug,156.3+1.11*sin(t*1.14));
    clasp.rotation.set(.12,-.14+.19*squeeze,.072*cos(t*1.32)+.079*squeeze);
    grip(squeeze);
  });
  groundWalkers(s);
}

export function harvest(s: FilmSet) {
  s.light('#faea9c', 1.2, '#8fbaca', '#1d3253', 0.8, [0.4, 1, 0.5], { reach: 330, rim: '#ffc575' });
  s.scene.background = new THREE.Color('#0b172b');
  const steel = new Structure(),
    beds: V3[] = [];
  const power = { value: 0 };
  s.tick(({ t }) => {
    power.value = ease((t - 1.37) / 2.67);
  });
  for (const side of [-1, 1]) {
    const x = side * 157;
    steel.box(x, 2, -388, 238, 8, 915, iron);
    for (const dx of [-101, 101]) {
      const xx = x + dx;
      steel.pipe([xx, 27, 73], [xx, 27, -935], 5, rail);
      steel.pipe([xx, 279, 73], [xx, 279, -935], 7, iron);
      for (let i = 0; i < 8; i++) {
        const z = 59 - i * 124;
        steel.box(xx, 152, z, 6, 308, 7, rail);
        for (const y of [15, 88, 180, 261]) steel.box(xx, y, z, 9, 15, 9, yellow);
      }
    }
    for (let tier = 0; tier < 3; tier++) {
      const y = 58 + tier * 86;
      for (let n = 0; n < 7; n++) {
        const z = -4 - n * 124;
        steel.box(x, y - 8, z, 197, 13, 119, '#748fa0');
        steel.box(x, y - 9, z + 60, 196, 9, 3, iron);
        steel.box(x, y - 3, z + 61, 195, 2, 3, rail);
        for (let i = -2; i <= 2; i++) {
          const cell = x + i * 36;
          steel.box(cell, y - 8.7, z + 62, 27, 3, 1, '#1b2840');
          steel.box(cell - 10, y - 8.7, z + 62.7, 3, 1.6, 1, '#e3c373');
        }
        steel.box(x, y + 56.8, z + 53, 193, 9, 4, iron);
        for (let q = -6; q <= 6; q++) steel.box(x + q * 14, y + 56.4, z + 55.2, 9, 3, 1, '#14172a');
        steel.pipe([x - side * 93, y + 41, z - 58], [x - side * 93, y + 41, z + 58], 1.4, '#aa8053');
        for (const dz of [-36, 0, 36]) steel.pipe([x - side * 93, y + 37, z + dz], [x - side * 93, y + 42, z + dz], 2, rail);
        steel.box(x, y - 0.7, z, 187, 3, 112, '#101e2a');
        for (const q of [-1, 1]) {
          steel.box(x + q * 99, y, z, 6, 5, 124, rail);
          steel.box(x + q * 100, y - 6, z, 5, 2, 89, '#fab351');
          steel.box(x + q * 98, y + 56, z, 3, 5, 124, iron);
        }
        for (let j = 0; j < 5; j++) for (let k = 0; k < 3; k++) {
          if ((j*3 + k*17 + n*7 + tier*23 + side*11 + 44) % 7 <= 2 || n === 0 && tier === 1 && side===1) continue;
          beds.push([x + j * 36 - 72, y, z + k * 35 - 35]);
        }
        steel.box(x, y + 62, z, 194, 6, 112, iron);
      }
    }
  }
  for (let n = 0; n < 7; n++) {
    const z = -4 - 124 * n;
    steel.box(0, 0, z, 108, 2, 124, iron);
    for (const side of [-1, 1]) steel.box(side * 45, 2, z, 2, 1, 115, '#ff9548', 1.7);
    steel.box(0, 288, z, 630, 9, 14, rail);
    const lamps = s.make(
      'buried farm lamps',
      (k) => {
        for (const d of [-1, 1])
          for (const y of [115, 201, 287])
            for (const dz of [-44, 0, 44]) k.box(187, 1.55, 4.5, '#ffdb94', { at: [157 * d, y - 3, dz], r: 0, glow: 0.62, bare: true });
      },
      0,
      0,
      z,
    );
    lamps.traverse((o) => (o.castShadow = false));
    s.tick(() => {
      lamps.visible = power.value < 0.91 - 0.141 * n;
    });
  }
  // Service door at the end of the gallery. Emergency lights have their own circuit.
  steel.box(0, 136, -831, 640, 296, 16, iron);
  for (const side of [-1, 1]) {
    steel.box(23 * side, 87, -817, 44, 174, 12, '#647497');
    steel.box(23 * side, 116, -810, 26, 45, 3, '#151c2c');
    steel.box(49 * side, 92, -811, 3, 184, 4, '#ebbf62', 1.5);
    steel.box(27 * side, 184, -811, 46, 4, 4, '#e8fcff', 1.8);
    for (let j = 0; j < 7; j++) steel.box(47 * side, 25, 0 - j * 124, 5, 5, 41, '#5fdce8', 1.7);
  }
  gallery(s);
  vigil(s,power);
  steel.build(s, 'Hydroponics', { haze: '#22445b', start: 348, end: 1155, light: [0.4, 0.96, 0.6], dark: power });
  lettuces(s, beds, power);
  const workLight = lamp(s, '#ffd594', 66, 295, -34, 152, 58);
  s.tick(({ t }) => {
    workLight.intensity = 66 * (1 - power.value);
    if (t < reverse) s.cam([13,114,386],[36,102,340],[16,94,60],[24,95,76],35.5);
    else s.cam([16,77,-100],[-14,87,-19],[-40,95,163],[-35,94,170],34);
  });

  dust(s, 90, '#c3f8ff', 102, [500, 170, 640], 0.7);
  haze(s, '#58dafa', 0.063, [
    [0, 131, -251, 630, 244],
    [0, 98, -459, 600, 250],
  ]);
}
