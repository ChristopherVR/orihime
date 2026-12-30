import { PlaneGeometry, RingGeometry } from 'three';
import { BRIDGE } from '../../sim/bridge.ts';
import { rail } from './scenery.ts';
import type { Kit } from './toon.ts';

const { PI, cos, sin } = Math;
const brass = '#d9a94e', lamp = '#ffcf8a';

/** One model for the moving camera and the walkable deck. Built in ship
 * coordinates, with the forward edge at the lip and the hatch aft. */
export function bridgeFloor(k: Kit) {
  const { upper: h, hatch, lip, chair, navigator, platform } = BRIDGE;
  const { port, starboard, tread } = platform;
  const width = starboard - port, length = lip - hatch.x;
  const x = hatch.x + length / 2, z = port + width / 2;
  k.box(length, h, width, '#26325c', { at:[x,h/2,z], r:2 });
  k.box(length, 4, width, '#354278', { at:[x,h-2,z], r:1.4 });
  k.box(4, 3, width, brass, { at:[lip,h-1.4,z], gloss:1, r:.8 });
  k.box(2, 1.6, width, lamp, { at:[lip+1.4,8,z], glow:1.1, r:0 });
  k.box(length+tread, h/2, width+2*tread, '#2a3866', { at:[x+tread/2,h/4,z], r:1.4 });
  for (const edge of [port-tread,starboard+tread]) k.box(length,2,2,brass,{at:[x,h/2-1,edge],r:0});
  k.box(2,2,162,lamp,{ at:[lip+tread,h/2-1,hatch.z], glow:1.14,r:0 });
  rail(k, [[BRIDGE.rail.x,BRIDGE.rail.start],[BRIDGE.rail.x,BRIDGE.rail.end]], 43, brass, h, 52);

  function runner(a: number, b: number, y: number) {
    for (const d of [-1,0,1]) {
      const carpet = new PlaneGeometry(b-a,d ? 2 : 64).rotateX(-PI/2);
      k.add(carpet, d ? brass : '#792d41', { at:[(a+b)/2,y+(d?.04:0),hatch.z+30*d], bare:true });
    }
  }
  runner(hatch.x+1, lip-1, h+.42);
  runner(lip+tread, navigator.x, .42);

  // Clock divisions around the swivel and concentric rings at the helm.
  function ring(p: typeof chair | typeof navigator, y: number, r: number, w: number, light?: number) {
    k.add(new RingGeometry(r,r+w,56).rotateX(-PI/2), light ? '#ffdf9f' : brass,
      { at:[p.x,y,p.z], bare:true, glow:light });
  }
  ring(chair, h+.75, 45, 1.5, .81);
  ring(chair, h+.74, 62, 3);
  ring(navigator, .8, 78, 4);
  ring(navigator, .8, 88, 2);
  for (let i=0; i<24; i++) {
    const a=i*PI/12;
    k.add(new PlaneGeometry(i%6?4:9,1.5).rotateX(-PI/2), brass, {
      at:[chair.x+cos(a)*55,h+.7,chair.z+sin(a)*55], rot:[0,-a,0], bare:true,
    });
  }
}
