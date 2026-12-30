import { expanse } from './universe.ts';
import { orihime, VESSELS } from './ships.ts';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

const { PI, sin, cos, exp } = Math;
const dark = '#182743', brass = '#e4a455', ivory = '#ddd8c7';

/** Juno lost two buoys on the way in. In one cut they acquire the song,
 * in the other only their clocks are still running. */
function hydrophone(s: FilmSet, index: number, hears: boolean) {
  const body = s.make('cue buoy', k => {
    k.stack([[-17,6,6,6],[-14,10,10,10],[-11,11,11,11],[8,11,11,11],[12,8,8,8],[14,5.5,5.5,5.5]], brass, { n: 12 });
    for (const [y, h, r, col] of [[-13,2.5,11,dark],[-8,4,11.2,ivory],[4,2.2,11.4,dark],[10,2,10.6,ivory]] as const)
      k.tube(r,r,h,col,{ at:[0,y,0], n:12 });
    const forward: V3 = [PI / 2, 0, 0];
    for (const [z, r, col] of [[10.5,6.6,dark],[12,5.6,ivory],[13,4.7,dark],[14,3.6,'#285175']] as const)
      k.tube(r,r,1.9,col,{ rot:forward, at:[0,0,z], n:24 });
    k.limb([0,-16,0],[0,-25,0],2.75,2,dark);
    for (let i=0; i<4; i++) {
      const x = cos(i*PI/2), z = sin(i*PI/2);
      k.limb([8*x,11,8*z],[12*x,17,12*z],.9,.9,ivory);
      k.limb([12*x,17,12*z],[5*x,22,5*z],.75,.75,brass);
    }
    k.limb([0,11,0],[0,28,0],1.6,.5,dark);
    k.ball(1.4,1.4,1.4,ivory,{at:[0,28,0]});
    for (const side of [-1, 1]) {
      k.limb([side*9,-1,0],[side*26,-1,0],1,1,dark);
      k.box(9,23,2,ivory,{at:[side*19,-1,0], r:.4});
      for (let i=0; i<6; i++) k.box(8.25,3.2,2.3,'#39456d',{at:[side*19,-10+i*3.6,0]});
      k.limb([side*13,-6,0],[side*11,-25,0],1.5,.6,dark);
      k.limb([side*11,-25,0],[side*6,-31,0],.6,.6,ivory);
    }
    for (let i=0; i<6; i++) k.box(.86,1.2,.9,dark,{ at:[7.3-i*2.94,-8,Math.sqrt(126-(7.3-i*2.94)**2)] });
  });
  const light = s.make('buoy-light-'+hears, k => {
    k.ball(3.1,3.1,1.2,hears ? '#bbffed' : '#ff633e', {at:[0,0,15],glow:2.6});
    k.ball(1.45,1.45,1.45,hears ? '#a1ffeb' : '#ff6449', {at:[0,28,0],glow:2.2});
  });
  const glow = s.glow(hears ? '#3affef' : '#ff5037', 36, .87,0,0,16);
  light.add(glow);
  body.add(light);
  body.scale.setScalar(index ? .92 : 2.15);
  s.tick(({t}) => {
    const a = t*.4 + index;
    const since = t - (index ? 1.42 : .36);
    if (index) body.position.set(208+t*1.1,62+6*cos(a),198);
    else body.position.set(-153+t*1.68, -36+4*sin(a),438+.83*t);
    body.rotation.set(-.15+cos(a)*.09, .24+sin(a)*.24, index ? -.32+.09*a : .245-.038*a);
    const pulse = since < 0 ? 0 : (hears ? .38+.62*exp(-5*(since%1.41)) : .82*exp(-7*since));
    light.visible = pulse > .018;
    glow.material.opacity = pulse;
    glow.scale.setScalar(20+60*pulse);
  });
}

export function sounding(s: FilmSet, hears: boolean) {
  s.light(hears ? '#ffe0df' : '#c6ccff',1.85,'#aa9cf8','#251749',1.16,[-.57,.75,.42],
    { rim:hears ? '#ff98c2' : '#7da1ff', shade:'#352465', reach:1640 });
  s.camera.near = 48;
  expanse(s,'nebula');
  for (let i=0; i<2; i++) hydrophone(s,i,hears);
  const ship = s.craft(orihime(),-12,-80,-46,.5,1.05,{thrust:.38});
  s.tick(({t}) => {
    ship.position.set(-20+13*t, -111+.45*t, 11-15*t);
    ship.rotation.y = .58+.023*t;
  });
  if (hears) {
    const voice = VESSELS.leviathan!();
    const whale = s.craft(voice,100,60,-445,PI+.48,2.12);
    s.tick(({t}) => {
      whale.position.set(210-11*t, 68+14*sin(t*.31)+Math.max(0,t-8)*5.8, -440+4*t);
      whale.rotation.set(.07*cos(t*.54), PI+.41-t*.046, -.07+.12*sin(t*.47));
      const k = .05+.17*(.5+.5*sin(t*3.2))**3;
      voice.skin.flash.value.setRGB(.25*k,.43*k,.85*k);
    });
  }
  s.drift(155,[1250,820,1100],6,hears ? '#fbbff4' : '#bfd2f0',[-12,6,0]);
  s.cam([-52,4,980], [52,-18,925], [0,6,-120], [38,1,-130],34);
}
