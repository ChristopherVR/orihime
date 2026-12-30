import * as THREE from 'three';
import { type Kit, type Skin, part, shade } from './toon.ts';
import type { Piece } from './props.ts';

const { PI, cos, sin } = Math;
export const LAUNCH_YAW = .42;
const iron = '#35405a', coal = '#192136', steel = '#71819b', plate = '#e7d5b6', oxide = '#a64232', gold = '#ffae3f';

/** A raised steel plinth and its flush apron. The guard around the skids
 * follows the solid radius, with a gap facing the boarding ramp. */
export function landingPad(k: Kit, r: number) {
  const paint = '#d8c5a4', lamp = '#83eaf6';
  k.tube(279, 284, 10, coal, { at: [0,-3,0], n: 24 });
  k.tube(263, 271, 4, '#585465', { at: [0,1,0], n: 24 });
  k.tube(r, r, 12, iron, { at: [0,1,0], n: 24 });
  k.torus(r - 31, 2.7, paint, { at: [0,7,0], rot: [PI/2,0,0], n: 48, bare: true });
  // Landing marks spanning the skids of a vertical lander.
  k.box(21, 1, 131, paint, { at: [53,7.3,0], r: 0, bare: true });
  k.box(21, 1, 131, paint, { at: [-53,7.3,0], r: 0, bare: true });
  k.box(91, 1, 16, paint, { at: [0,7.3,0], r: 0, bare: true });
  for (let i = 0; i < 24; i++) {
    const a = (i + .5) * PI / 12;
    const x = sin(a), z = cos(a);
    const rot: [number,number,number] = [0,a,0];
    k.box(1.8, 1, 40, coal, { at: [245*x,3,245*z], rot, r: 0, bare: true });
    k.box(46, 2, 9, i%3 ? paint : gold, { at: [247*x,3,247*z], rot, r: 0, bare: true });
    if (i === 0 || i === 23) continue;
    k.box(42, 18, 12, coal, { at: [r*x,11,r*z], rot, r: 2 });
    k.box(31, 4, 14, i%2 ? gold : steel, { at: [r*x,18,r*z], rot, r: 0, bare: true });
    if (i%3 !== 1) continue;
    k.box(29, 12, 14, iron, { at: [270*x,7,270*z], rot, r: 2 });
    k.box(19, 5, 14, lamp, { at: [270*x,15,270*z], rot, r: 1, glow: 1.2 });
  }
  for (const side of [-1,1]) {
    // Low landing lights stop short of the lead-in.
    const x = -19 + side * 61;
    k.box(7, 2, 88, gold, { at: [x,4,224], r: 0, bare: true });
    for (const z of [193,222,251]) k.box(9, 4, 14, lamp, { at: [x,5,z], r: 1, glow: 1.3 });
    for (const z of [-155,123]) {
      const edge = side * 248;
      k.tube(7, 13, 45, oxide, { at: [edge,17,z], n: 8 });
      k.tube(6, 6, 8, gold, { at: [edge,42,z], n: 8, glow: 2 });
    }
  }
}

/** The orbital gun and the shielded pedestal occupy the old pressure tank's
 * footprint. The armoured breech stays above the Strider's line of fire. */
export function orbitalGun(skin: Skin, r: number, captured: boolean): Piece {
  const root = new THREE.Group();
  root.name = 'East battery';
  root.scale.setScalar(r / 66);
  const base = part(skin, 'Melas emplacement', (k) => {
    k.lathe([[66,-6],[66,10],[59,16],[56,43],[48,52],[0,52]], iron, { n: 12 });
    k.tube(60,60,6,coal,{ at: [0,15,0], n: 12 });
    k.tube(54,54,5,gold,{ at: [0,46,0], n: 12 });
    for (let i=0; i<12; i++) {
      const a = (i + .5) * PI / 6;
      const rot: [number,number,number] = [-.13,a,0];
      const x = sin(a), z = cos(a);
      k.box(26,21,4,i%3===0 ? oxide : steel,{ at:[56*x,31,56*z], rot, bare:true,r:0 });
      k.box(13,5,3,coal,{ at:[58*x,36,58*z], rot, bare:true,r:0 });
      if (i%3===0) k.box(20,5,3,plate,{ at:[59*x,27,59*z], rot, bare:true,r:0 });
      k.box(7,29,7,coal,{ at:[60*sin(a+.25),19,60*cos(a+.25)], rot, bare:true,r:0 });
    }
    k.tube(43,43,11,coal,{ at:[0,55,0], n:24 });
    k.tube(44,44,4,steel,{ at:[0,56,0], n:24, gloss:.65 });
  });
  // Model space +X is the direction of the bore. Azimuth and elevation
  // share the same trunnion axis, including on the last wave's shutdown.
  const cradle = part(skin,'Melas carriage',k=>{
    k.tube(48,44,13,iron,{ n:16 });
    k.box(50,34,67,coal,{at:[-12,19,0],r:3});
    for (const side of [-1,1]) {
      const z=side*31;
      k.slab([[-35,5],[-31,34],[-12,55],[10,55],[25,34],[33,5]],16,plate,{at:[0,0,z],bevel:1.8,gloss:.32});
      k.slab([[-35,5],[-31,33],[-26,38],[-15,38],[-18,8]],16.9,oxide,{at:[0,0,z]});
      for (const [rr,d,c] of [[19,40,coal],[15,43,steel],[10,46,iron],[6,49,gold]] as const)
        k.tube(rr,rr,4,c,{at:[0,32,side*d],rot:[PI/2,0,0],n:12,gloss:.65});
      for (let i=0;i<4;i++) k.box(4,11,2,coal,{at:[-25+i*8,12,z+side*8.3],rot:[0,0,-.23],bare:true,r:0});
      k.box(15,18,17,iron,{at:[-33,25,side*20],r:2});
      k.limb([-35,28,side*20],[-39,64+side*11,side*20],1.6,.85,coal,{n:6});
    }
  });
  cradle.position.y=66;
  const guns = part(skin,'Melas breech',k=>{
    k.box(40,26,42,iron,{at:[-7,0,0],r:3});
    k.box(11,19,40,oxide,{at:[-26,0,0],r:2});
    for (const z of [-12,12]) {
      k.box(38,19,18,steel,{at:[23,0,z],r:1.8,gloss:.42});
      for (const [start,end,a,b,c] of [
        [14,52,9,8,iron],[52,88,6,5.3,steel],[43,52,10,10,coal],[51,56,9,9,gold],
        [82,90,7,7,coal],[90,101,8,9,plate],[101,107,9,9,iron],[107,107.6,6,6,'#0d1224'],
      ] as const) k.tube(a,b,end-start,c,{at:[(start+end)/2,0,z],rot:[0,0,-PI/2],n:10,gloss:.53});
      k.box(31,3.5,9,plate,{at:[26,10,z],bare:true,r:0});
      k.box(34,3.5,6,coal,{at:[67,-6,z],bare:true,r:0});
      for(let i=0;i<4;i++) k.box(3,2,8,iron,{at:[16+6*i,11.4,z],bare:true,r:0});
    }
    k.box(21,9,15,coal,{at:[-7,16,0],r:2});
    k.box(16,3,13,plate,{at:[-7,21,0],bare:true,r:0});
  });
  guns.name='Battery trunnions';
  guns.position.y=32;
  const power = part(skin,'Melas running lights',k=>{
    k.box(2,4,28,'#ff7935',{at:[-32,1,0],glow:2.35});
    for(const z of [-12,12]){
      k.box(29,1.8,19,'#ffb441',{at:[25,1,z],glow:1.65});
      k.box(1.5,5,5,'#71daff',{at:[107.8,0,z],glow:2.3});
    }
  });
  power.visible=!captured;
  guns.add(power);
  cradle.add(guns);
  root.add(base,cradle);
  let shutAt: number | undefined;
  return { root, tick: t => {
    if (captured) shutAt ??= t;
    const live = shutAt === undefined ? 1 : 1 - THREE.MathUtils.smoothstep(t - shutAt,0,1.15);
    const at = shutAt ?? t;
    cradle.rotation.y = 2.15 + .24*sin(at*.52);
    guns.rotation.z = .24 + (.86 + .12*cos(at*.97))*live;
  }};
}

/** A marine freight case with two tie-down rails, protected corners, side
 * runners and locking bars on the double doors. No separate label sprites. */
export function freight(k: Kit, r: number, paint: string) {
  const x = r*.93, z = r*.55;
  k.box(x*2,r*1.13,z*2,paint,{at:[0,.61*r,0]});
  for(const sign of [-1,1]){
    const wall = z*sign;
    for(let i=0;i<9;i++){
      const at = (i-4)*r*.195;
      k.box(r*.077,.93*r,.079*r,shade(paint,-.24),{at:[at,.62*r,wall],bare:true,r:0});
      k.box(r*.017,.93*r,.084*r,shade(paint,.24),{at:[at-.037*r,.62*r,wall],bare:true,r:0});
    }
    for (const y of [.09,1.15]) {
      k.box(1.91*r, .109*r,.13*r,iron,{at:[0,y*r,wall]});
      k.box(1.74*r, .019*r,.135*r,steel,{at:[0,(y+.025)*r,wall],bare:true,r:0});
      for(const i of [-1,1]) k.box(.17*r,.14*r,.16*r,steel,{at:[i*x,y*r,wall]});
    }
    k.box(.55*r,.30*r,.052*r,iron,{at:[-.495*r,.84*r,1.08*wall],bare:true,r:0});
    for(let i=0;i<3;i++) k.box(.079*r,.193*r,.054*r,i===2?plate:gold,{at:[(i*.15-.64)*r,.84*r,1.09*wall],rot:[0,0,-.39],bare:true,r:0});
    for (const side of [-1,1]){
      k.box(.105*r,1.24*r,.138*r,iron,{at:[side*x,.617*r,wall]});
      k.box(.11*r,.17*r,.14*r,gold,{at:[side*x,.938*r,wall],bare:true,r:0});
      k.box(.015*r,r,.51*r,shade(paint,-.12),{at:[side*x,.61*r,.25*r*sign],bare:true,r:0});
      k.box(.069*r,.9*r,.042*r,plate,{at:[side*x,.61*r,.16*r*sign],bare:true,r:0});
      for(const y of [.26,.96]) k.box(.082*r,.091*r,.093*r,coal,{at:[side*x,y*r,.16*r*sign],bare:true,r:0});
    }
  }
  for (let i=-3;i<=3;i++) k.box(.044*r,.024*r,1.03*r,shade(paint,-.19),{at:[i*.24*r,1.18*r,0],bare:true,r:0});
}
