import * as THREE from 'three';
import type { HeadLook } from './heads.ts';
import { regencyKit } from './guard.ts';
import { flightCollar } from './flightCollar.ts';
import { familyGloves } from './grips.ts';
import { Form, type Ring } from './sculpt.ts';
import { wardenFan } from './vaneCoat.ts';
import * as regalia from './regalia.ts';
import * as tailor from './tailor.ts';
import { mantle, robe, train } from './weaver.ts';
import { shade, tinge, warm, type Kit, type Put, type V3 } from './toon.ts';

const { PI, sin, cos, abs } = Math;
const DEG = PI / 180;
const TURN = PI * 2;

export type Outfit = 'uniform' | 'plate' | 'coat' | 'duffle' | 'jersey' | 'void' | 'regency' | 'hollow';
const [GOLD, STEEL, LEATHER, GLOVE] = ['#eeb566', '#b2bfd3', '#392733', '#f5ebdb'];

/** Everything about a costume that the parts below share. */
export interface Dress {
  look: HeadLook;
  outfit: Outfit;
  soft: boolean;
  robot: boolean;
  suit: string;
  legs: string;
  boot: string;
  glove: string;
  /** Hands closed round something, or hanging loose. */
  grip: boolean;
}
export function dress(look: HeadLook, outfit: Outfit, soft: boolean, grip: boolean): Dress {
  const robot = look.style === 'robot';
  const chitin = outfit === 'regency';
  return {
    look, outfit, soft, robot, grip,
    suit: { uniform: look.coat, coat: look.coat, duffle: look.coat, jersey:look.coat, plate: '#37406a', void: '#26305a', regency: shade(look.coat, -0.3), hollow: '#7f8898' }[outfit],
    legs: robot ? '#5a5a70' : chitin ? shade(look.coat, -0.45) : outfit === 'hollow' ? '#626a7c' : outfit === 'void' ? '#1f284e' : '#19243f',
    boot: chitin ? shade(look.coat, -0.1) : outfit === 'hollow' ? '#4a5060' : outfit === 'plate' ? STEEL : outfit === 'void' ? '#35427a' : robot ? look.trim : look.gear === 'tools' ? '#573332' : '#1e2134',
    glove: outfit === 'duffle' || outfit==='jersey' ? ((look.age ?? .5) < .2 ? familyGloves.daughter : familyGloves.mother)
      : chitin || regalia.court(look) || outfit === 'hollow' || look.gear === 'tools' || look.gear === 'harness' ? '#2c2236' : robot ? '#5a5a70' : outfit === 'plate' || outfit === 'void' ? '#2a2f4e' : GLOVE,
  };
}

/** Cloth and leather darken toward the bottom, like a painted cel. */
const fall = (from: number, to: number, k = 0.22): Put['paint'] => {
  const dark = new THREE.Color('#3a2a6a');
  return (c, p) => void c.lerp(dark, k * Math.min(1, Math.max(0, (from - p.y) / (from - to))));
};
const ring = (f: Form, y: number, h: number, out = 0.8, thick = 1.4) => f.shell((u, v) => [y + v * h, u * TURN], { out, thick, nu: 18, nv: 1 });

/** Two tapered planes meeting along the ridge of a pressed fold. */
function fold(k: Kit, f: Form, color: string, y: number, a: number, rise: number, turn: number, out = 0): void {
  for (const s of [-1, 1]) {
    k.add(f.shell((u, v) => [y + rise * v, (a + turn * v + s * u * (1 - v) * 6.5) * DEG],
      { out: out + .21, thick: 0, nu: 1, nv: 4 }), shade(color, s < 0 ? -.51 : .13), { bare: true });
  }
}

// ---------------------------------------------------------------- trunk

const chest = (soft: boolean): Form => new Form(soft
  ? [[-3, 7, 7, 9], [3, 6.2, 5.8, 7.4], [10, 7.2, 6.4, 8.4], [18, 9.4, 7.2, 10], [23, 9.6, 7.4, 10.8], [29, 7.8, 7.2, 11], [33, 5.8, 6.4, 9.6], [36, 3.8, 4.8, 5.4], [40, 3.2, 3.6, 3.6], [44, 3.4, 3.4, 3.4]]
  : [[-3, 7.4, 7, 9.2], [3, 7, 6.6, 8.6], [11, 8.4, 7.4, 10], [20, 10.2, 8.4, 12.2, 2.2], [27, 9.8, 8.6, 13, 2.3], [32, 7.2, 7.6, 11.6, 2.1], [35.6, 4.6, 5.8, 6.8], [40, 3.8, 4.2, 4.2], [44, 4, 4, 4]]);

export const dressShoulder = (soft:boolean) => soft ? 12.52 : 13.86;
export const shoulderLine = 28;
export function torso(k: Kit, d: Dress, display = false, onAir = false): void {
  if (d.outfit === 'regency') return regencyKit(k,'Plastron',d.look);
  const { look: l, outfit, soft, suit } = d;
  const { trim } = l;
  if (d.robot) return barrel(k, l);
  const basic = chest(soft);
  const f = !l.gear ? basic : new Form(basic.rings.map(([y,x,b,w,s]) => {
    const fullness = THREE.MathUtils.smoothstep(y,12,29);
    return [y,x+fullness*.19,b+fullness*.31,w+fullness*(soft ? .87 : .58),s] as Ring;
  }));
  if (l.extra === 'circlet') return robe(k,l,f);
  const sealed = outfit === 'hollow';
  const neck = sealed ? '#2c2236' : l.sculpt==='tessaly' ? '#c69b84' : l.gear ? { sash:'#eaa374', tools:'#f5b689', harness:'#ae5e3c', satchel:'#d0865b' }[l.gear] : warm(l.skin,.31);
  // The neck starts inside the blouse. Sharing its first two rings with the
  // outside of the tunic lets skin flicker through on close shots.
  const throat = new Form(l.sculpt==='tessaly' && outfit==='coat' ? [[32,3.1,3.3,3.2],[36,3.75,3.95,3.76],[40,3.46,3.6,3.41],[44,3.44,3.5,3.5],[47.22,4,3.84,3.86]] : l.gear
    ? (soft ? [[31.81,4.37,4.94,5.72],[36,4.16,4.31,4.76],[39,4.04,4.19,4.27],[44.32,4.09,4.29,4.35],[48.44,4.35,4.13,4.56]]
      : [[31.8,4.61,5.31,6.12],[36,4.61,4.94,5.24],[39,4.41,4.69,4.94],[44.61,4.56,4.48,4.94],[48.4,4.81,4.51,5.07]])
    : [[32,3.1,3.3,3.2],[36,3.65,3.85,3.6], ...f.rings.slice(-2)]);
  // Let one plane carry the vellum colour from the neck to the throat
  // through the deep cut on the jackets. The collar casts its own ink.
  const skinLight:Put['light']=l.gear ? (n,p)=>{
    const fill=1-THREE.MathUtils.smoothstep(p.y,36.8,40.4);
    n.x+=.74*fill; n.y+=.59; n.z*=1-.65*fill;
  } : undefined;
  if (display) k.tube(5.6, 5.6, 4, '#171d34', {at:[0,38.23,0]});
  else {
    k.add(throat.solid(48), neck, { bare: true, paint: fall(36, 44, l.gear ? .02 : .12), light:skinLight });
    if (!sealed) {
      // Two overlapping planes of reflected colour below the jaw.
      // Continue each wash behind the jaw hinge in a shallow arc.
      k.add(throat.shell((u,v) => {
        const a = (u-.5)*TURN;
        const side = Math.min(1,abs(a+.416)*.421);
        const low = l.gear ? 37.65 + 10.65*side*(1.28-.28*side)
          : 38.9+(throat.high-39.68)*Math.min(1,abs(a-.26)*.73);
        return [low+(throat.high-low)*v,a];
      },{out:.078,thick:0,nu:66,nv:6}),tinge(warm(neck,.6),l.gear ? -.284 : -.254),{bare:true});
      if (l.gear) k.add(throat.shell((u,v)=>{
        const a=(u-.5)*4.91;
        const side=Math.min(1,abs(a+.513)*.47);
        const low = 39.73+8.61*side*(1.11-.11*side);
        return [low+(throat.high-low)*v,a];
      },{out:.148,thick:0,nu:60,nv:6}),tinge(warm(neck,.7),-.386),{bare:true});
      for(const s of [-1,1]) k.add(throat.shell((u,v)=>[35+(throat.high-36)*v,s*(.54+v*1.36+u*(1-v)*.32)],
        {out:.108,thick:0,nu:2,nv:5}),tinge(neck,-.178),{bare:true});
    }
  }
  const trunk = new Form([...f.rings.slice(0, -2), [36.6, 1.4, 2.4, 2] as Ring]);
  const collar = l.sculpt==='tessaly' ? new Form([[33,6.02,7.02,7.84],[36.48,5.86,6.24,6.78],[42.56,6.76,7.17,7.92]]) : l.gear
    ? new Form([[33, 6.2, 7, 8.68], [36.5, 5.93, 6.53, 7.93], [42.5, 7.02, 8.12, l.gear === 'sash' ? 9.34 : 8.58]])
    : new Form([[33, 6.2, 7, 8], [36.5, 5.4, 6, 6.4], [42.5, 6.6, 6.8, 7]]);
  const cord = (path: (t: number) => [number, number], color = GOLD, r = .32, out = 1.4) => k.add(f.seam(path, r, out, 18), color, { gloss: 0.8 });

  if (outfit==='jersey') {
    const weave=new Form([[-6.37,9.41,10.97,11.35],[-4.5,9.74,11.24,11.9],[-2,9.42,10.77,11.47],[3,9.24,9.77,11.17],[6.8,9.82,8.99,11.84],[8,10.15,9.25,12.06],[15,9.37,9.46,11.46],[26,9.1,9.2,12.4],
      [30,8.7,8.4,12.4],[33,6.35,6.2,10.9],[35,4,4,4.7]]);
    k.add(weave.solid(36),suit,{paint:fall(34,-4)});
    const chest=shade(suit,-.34);
    const wool=l.sculpt==='brother'?'#f1c790':'#b96542';
    // Rib at the welt and a row of cream diamonds worked into the yoke.
    for(const y of [-6.16,-4.83,-.47,5.17,6.13,19.11,20.4,27.13,28.27]){
      k.add(ring(weave,y,.62,.251,.28),y>19&&y<28?wool:chest,{bare:true});
    }
    for(let j=0;j<25;j++)k.add(weave.seam(t=>[-.09+5.41*t,(j-12)*.133],.133,.156,6),chest,{bare:true});
    for(const d of [-1,1]){
      k.add(weave.seam(t=>[23.86+2.72*d*(1-2*Math.abs((t*13)%1-.5))*2-2.72*d,(t-.5)*TURN],
        .372,.23,13*6),wool,{bare:true});
      k.add(weave.seam(t=>[31.54-8.11*t,d*(.41+.59*t)],.213,.21,11),chest,{bare:true});
    }
    for(let j=-3;j<=3;j++)k.add(weave.shell((u,v)=>[22.74+2.31*v,j*TURN/13+(u-.5)*.148*sin(v*PI)],
      {nu:3,nv:4,thick:.116,out:.291}),wool,{bare:true});
    for(const sign of [-1,1]){
      fold(k,weave,suit,31,sign*29,-6,19*sign);
      fold(k,weave,suit,5.3,35*sign,3.6,22*sign);
    }
    return;
  }
  if (outfit === 'duffle') {
    const wool = new Form([[-4,9.4,9.6,11.1], [8,8.5,8.2,10.3], [21,10.3,9.7,12.2],
      [30,9.1,8.5,12.7], [34,6.1,6.8,9.7], [36,4.2,4.5,5.1]]);
    k.add(wool.solid(24), suit, { paint: fall(31, -4) });
    // Overlapping front with wood toggles, loops and leather keepers.
    const shadow = shade(suit, -.35);
    k.add(wool.seam(t => [-3 + t*36, .186], .135, .19, 22), shadow, { bare: true });
    for (const y of [6.5,14,21.5,29]) {
      for (const side of [-1,1]) {
        k.add(wool.shell((u,v) => [y-1.14+v*2.28, (.31+.28*u)*side],
          { out: .31, thick: .52, nu: 3, nv: 1 }), LEATHER, { bare: true });
        k.add(wool.seam(t => [y+side*.52*sin(PI*t), -.4+.8*t], .19, .46, 12),'#c59058',{ bare:true });
      }
      k.limb(wool.at(y-1.48,.115,.74).toArray(),wool.at(y+1.48,.15,1).toArray(),
        .6,.49,'#f6ce8d',{n:9});
    }
    for (const side of [-1,1]) {
      const seam = (t:number): [number,number] => [3.2 + 7.9*t, side*(.68+.26*t)];
      k.add(wool.seam(seam, .91,.39, 10), shadow);
      k.add(wool.seam(seam, .61,.93, 10), suit, { bare: true });
      fold(k,wool,suit,18.6,66*side,-6.3,-19*side);
      fold(k,wool,suit,26,49*side,6,7*side);
    }
    // A folded hood rests below the trailing scarf.
    const hood = new Form([[16,6,12,7],[25,8,14,14],[29,8,14,15],[34,6,10,12],[36,6,9,10]]);
    const rim = (u:number) => (62+236*u)*DEG;
    k.add(hood.shell((u,v) => {
      const a = rim(u);
      const edge = 25.5 + 7.7*cos(a);
      return [edge+v*(34-edge),a];
    }, {out:.65, thick:1.66, nu:28,nv:7}),shade(suit,-.12), {paint:fall(32,16,.34)});
    k.add(hood.seam(t => [32.1, rim(t)],1.12,.75,24), shade(suit,.14));
    k.add(hood.seam(t => [18.1+14*t, PI],.16,.81,14),shadow,{bare:true});
    k.add(hood.seam(t=>[25.5+7.7*cos(rim(t)),rim(t)],.32,.71,22),shade(suit,-.34),{bare:true});
    k.add(hood.seam(t=>[27.18+7.7*cos(rim(t)),rim(t)],.14,.85,22),shade(suit,.17),{bare:true});
    for (const side of [-1,1]) {
      // A piped yoke runs to each sleeve. The pleats open out above the belt.
      k.add(wool.seam(t=>[26-6*t,side*(1.49+.72*t)],.32,.31,12),shadow,{bare:true});
      k.add(wool.seam(t=>[25.88-6*t,side*(1.48+.72*t)],.14,.58,12),shade(suit,.27),{bare:true});
      k.add(wool.seam(t=>[19.31-22*t,side*(2.38-.12*sin(PI*t))],.17,.1,11),shadow,{bare:true});
      fold(k,wool,suit,18.76,121*side,-8.23,16*side);
      fold(k,wool,suit,4.28,137*side,9.03,30*side);
      fold(k,hood,suit,33.4,98*side,-6.24,46*side,.67);
    }
    k.add(wool.shell((u,v)=>[4.54+4.61*v,PI+(u-.5)*2.11],{nu:18,nv:2,out:.73,thick:.94}),shade(suit,-.14));
    for(const side of [-1,1]){
      k.ball(.94,.88,.94,'#b08356',{at:wool.at(6.85,PI+.94*side,1.04).toArray(),n:9,gloss:.34});
    }
    return;
  }
  if (outfit === 'uniform') {
    k.add(trunk.solid(20), suit, { paint: fall(30, -2) });
    // The epaulettes are sewn into the yoke. Raising an elbow should
    // only roll the sleeve beneath them, even at full wrist extension.
    if (l.gear || l.sculpt) for (const s of [-1,1]) {
      shoulderBoard(k,s,.321,l.gear==='satchel' || l.gear==='harness' ? 2 : 3,l.gear?dressShoulder(soft):soft?11.4:13.2,suit);
    }
    // Crossed front, buttoned to one side, in the wearer's own colour.
    const turn = (v:number) => Math.max(0,(v-.88)/.12);
    const mid = (v: number) => (-7 + v * 4 + turn(v)*3) * DEG;
    const half = (v: number) => {
      const reach = l.gear === 'sash' ? 43 : 40;
      return (17 + reach * v ** 1.4 - (reach + (soft ? 4 : 6)) * turn(v)) * DEG;
    };
    const y = (v: number) => -1 + v * (soft ? 33.98 : 34.25);
    k.add(f.shell((u, v) => [y(v), mid(v) + (u * 2 - 1) * half(v)], { out: 1, thick: 1.6, nu: 18, nv: 25 }), trim, { paint: fall(32, 0) });
    for (const s of [-1, 1]) {
      // Both patterns share a stitch at the base of the collar.
      const path = Array.from({length:26}, (_,i)=>{
        const t=i/25;
        return i===25 ? collar.at(33.4,s*15*DEG,1) : f.at(y(t),mid(t)+s*half(t),1.24);
      });
      k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),40,.23,7),GOLD,{gloss:.6});
      k.add(f.seam((t)=>[y(t),mid(t)+s*(half(t)-.041)],.081,1.14,32),tinge(trim,-.29),{bare:true});
      k.ball(.258,.267,.258,GOLD,{at:path[25]!.toArray(),bare:true,gloss:.6,n:8});
    }
    // The top of the breast flap closes diagonally below the neckerchief.
    if (l.gear === 'sash') {
      const edge = (t: number): [number, number] => [33.34 - t * 4.75, (-14 + 65 * t) * DEG];
      const scarf = (u:number,v:number):[number,number] => {
        const [h, a] = edge(u);
        return [h + (34.37-h)*v, a*(1-v) + (-.22+.54*u)*v];
      };
      k.add(f.shell(scarf,{out:1.19,thick:.34,nu:12,nv:6}),tinge(trim,-.16),{bare:true});
      for (const i of [0,1]) {
        k.add(f.shell((u,v) => scarf(u,.07+(1-u)*.29+u*(i*.44+v*.31)),
          {out:1.28,thick:0,nu:9,nv:3}),tinge(trim,-.362),{bare:true});
      }
      cord(edge, GOLD, .29, 1.42);
      // The red fabric runs from the top of the breast panel up to the
      // collar on both shoulders, with two creases under each board.
      for(const side of [-1,1]){
        const shoulder = (u:number,v:number): [number,number] =>
          [29.84+v*(5.12-.65*u),side*(.19+u*(.77+.84*v))];
        k.add(f.shell(shoulder,{nu:11,nv:7,out:.67,thick:.93}),trim);
        for(const a of [.59,.73]) k.add(f.shell((u,v)=>shoulder(a+.17*v+u*v*.064,.42+.41*v),
          {nu:2,nv:4,out:.793,thick:0}),tinge(trim,-.24),{bare:true});
      }
    } else if (l.gear) {
      if (l.gear === 'satchel') {
        // The surgeon's purple neckcloth crosses right over left. Carry
        // both sides into the breast flap, with a strip of overlap in ink.
        const fold = (side:number,u:number,v:number):[number,number] => {
          const start=side<0?32.24:32.01;
          const a=(u-.5)*(.384+.32*v);
          return [start+.83*Math.abs(a)+v*(2.85+side*a*4.91),a];
        };
        for(const side of [-1,1]) {
          const out=side>0 ? .954 : .821;
          k.add(f.shell((u,v)=>fold(side,u,v),{out,thick:.67,nu:16,nv:6}),
            tinge(trim,side>0?-.032:-.183),{bare:true});
          k.add(f.seam(t=>fold(side,t,1),.085,out+.038,22),tinge(trim,-.349),{bare:true});
          k.add(f.shell((u,v)=>fold(side,u,.77+v*u*.21),
            {out:out+.03,thick:0,nu:12,nv:4}),tinge(trim,-.212),{bare:true});
        }
      }
      if (l.gear === 'harness') {
        const throat = (u:number,v:number):[number,number]=>{
          const w=u*2-1;
          const y=31.96+1.28*w*w;
          return [y+v*(36.48-y),w*(.26+v*.42)];
        };
        k.add(f.shell(throat,{out:1.18,thick:.76,nu:16,nv:6}),neck,{bare:true,light:skinLight});
        k.add(f.seam(t=>throat(t,0),.086,1.28,16),tinge(trim,-.394),{bare:true});
        k.add(f.shell((u,v)=>[32.03+1.44*v+u*1.17,(-1+u*.32+v*1.27)*.188],
          {out:1.28,thick:0,nu:3,nv:3}), tinge(neck,-.34),{bare:true});
      }
      if (l.gear === 'tools') {
        const bib = new Form([[31,7.31,6.4,9.31],[32.41,6.79,6.41,8.51],[33.6,6.28,6.27,7.83],
          [35.7,5.32,6.21,7.31],[37.08,4.16,5.92,5.31],[39.77,3.13,4.17,4.04]]);
        // Finish the exposed throat just under the two curved tab ends.
        k.add(bib.shell((u,v)=>{
          const w=2*u-1, h = 31.934 + 2.31*Math.abs(w);
          const high=39.12-.82*w+.5*w*w;
          return [h+(high-h)*v,-.112*(1-v)+w*((w>0?.389:.285)+.116*v)];
        }, {out:.785,thick:.22,nu:16,nv:12}),neck,{bare:true,light:skinLight});
        // Two curved tab ends with the piping carried down into the V.
        for (const side of [-1,1]) {
          const tab = (u:number,v:number): [number,number] => {
            const h = 31.64+1.68*u;
            const lift = (side>0 ? 5.31 : 3.56)*(1-(1-u)**2.54);
            return [h+v*(lift+.09-u*.93),-.098 + side*u*(side>0?.516:.341)];
          };
          k.add(bib.shell(tab,{out:.92,thick:.18,nu:12,nv:6}),tinge(trim,side>0 ? -.14 : -.18),{bare:true});
          k.add(bib.shell((u,v)=>tab(u,.34+.59*v),{out:1.03,thick:0,nu:12,nv:4}),trim,{bare:true});
          k.add(bib.seam(t=>tab(t,1),.103,1.04,18),'#ffce69',{bare:true,gloss:.65});
          k.add(bib.seam(t=>tab(t,0),.079,1.09,16),tinge(trim,-.22),{bare:true});
        }
      } else k.add(f.shell((u,v)=>[32.78+v*(1.36+Math.abs(u-.5)*3.6),(u-.5)*(.53+.32*v)],
        {out:1.035,thick:.84,nu:10,nv:4}),trim,{bare:true});
    }
    if (l.gear) {
      // Dark pleats continue the opening of the lapel across the chest.
      for(const [angle,width,tail,h] of [[-17,9,22,29.31],[-14,7,5,30.32]] as const) {
        k.add(f.shell((u,v)=>[33.04+v*(h-33.04),(angle+(tail-angle)*v+u*(1-v)*width)*DEG],
          {out:1.21,thick:0,nu:3,nv:5}),tinge(trim,-.197),{bare:true});
      }
      const a = (l.gear === 'satchel' ? 8 : l.gear === 'sash' ? 26 : 20) * DEG;
      const y = l.gear === 'sash' ? 28.11 : l.gear === 'satchel' ? 26.74 : 29.07;
      const p = f.at(y,a,1.44);
      const q = f.normal(y,a);
      const at = (d:number) => p.clone().addScaledVector(q,d).toArray();
      k.ball(.52,1.02,1.02,'#482135',{at:at(0),rot:[0,-a,0],bare:true,n:16});
      k.torus(.81,.128,GOLD,{at:at(.36),rot:[0,PI/2-a,0],gloss:.76,n:20,bare:true});
      k.ball(.45,.737,.737,'#eaa33d',{at:at(.43),rot:[0,-a,0],gloss:.71,n:16,bare:true});
    }
    if (l.gear) {
      // Tension across the waist. The weighted edge is inked, the other
      // side of each dart is a narrow plane of light on the same cloth.
      for (const [level, rise, skew, width] of [
        [.125,.188,-1.83,.087],[.142,.113,-1.55,.044],
        [.256,.175,1.49,.059],[.34,.101,-1.33,.038],[.63,.074,1.38,.041],
      ] as const) {
        const dart=(u:number,t:number):[number,number]=>{
          const h=level+t*rise+u*width*(1.01-t)**1.41;
          return [y(h),mid(h)+half(h)*(.93*Math.sign(skew)-skew*t)];
        };
        const tone=l.gear==='sash'?'#581022':l.gear==='tools'?'#91401e':l.gear==='harness'?'#103643':'#331e40';
        k.add(f.shell(dart,{out:1.157,thick:0,nu:3,nv:10}),tone,{bare:true});
        k.add(f.shell((u,t)=>dart(-u*.24,t),{out:1.154,thick:0,nu:1,nv:10}),tinge(trim,.048),{bare:true});
      }
    }
    for (const v of [.24, .43, .62]) for (const s of [-1, 1]) {
      const p = f.at(y(v), mid(v) + s * half(v) * 0.68, 1.4);
      if (l.gear) {
        const a=mid(v)+s*half(v)*.68;
        const mount=(q:number)=>f.at(y(v),a,q).toArray() as V3;
        k.ball(.431,.981,.988,'#4a1a18',{at:mount(1.23),rot:[0,-a,0],bare:true,n:12});
        k.torus(.714,.121,'#ffa739',{at:mount(1.74),rot:[0,PI/2-a,0],gloss:.87,n:16,bare:true});
        k.ball(.445,.684,.684,'#e69d33',{at:mount(1.786),rot:[0,-a,0],gloss:.78,bare:true,n:14});
      } else k.ball(.76, .78, .78, GOLD, { at: p.toArray() as V3, gloss: 1, n: 8 });
    }
    // Yoke across the shoulders, to a point down the back.
    // Let the seam end underneath the epaulettes as the arms turn.
    const yoke = (u: number, v: number): [number, number] => {
      const edge = 1 - abs(u * 2 - 1);
      const low = 32 - 15 * edge ** 1.4;
      return [low + (35 - low) * v, (96 + u * 168) * DEG];
    };
    k.add(f.shell(yoke, { out: 1, thick: 1.6, nu: 20, nv: 5 }), trim, { paint: fall(34, 14) });
    cord((t) => yoke(t, 0));
    badge(k, f, l.gear === 'sash' ? 29.93 : l.gear === 'harness' ? 29.86 : l.gear === 'satchel' ? 28.64 : 29.94,
      l.gear === 'tools' ? 14 : l.gear==='satchel' ? 16 : l.gear === 'sash' ? 22 : 20, 1.58, l.gear === 'harness' ? .61 : l.gear ? .67 : .62);
  }
  if (outfit === 'coat') {
    if(l.sculpt && !regalia.court(l)) for (const s of [-1,1]){
      shoulderBoard(k,s,.31,l.extra==='scar'||l.extra==='beard'?4:3,soft?11.4:13.2,suit);
    }
    // Long coat, open over a dark vest.
    k.add(trunk.solid(20), l.extra === 'scar' ? '#111e3a' : shade(trim, -0.84));
    if (!regalia.court(l)) for (const v of [4, 10, 16, 22, 28]) k.ball(.74, .85, .85, GOLD, { at: f.at(v, 0, 0.55).toArray() as V3, gloss: .58, n: 10 });
    const open = (t: number) => (17 + 16 * sin(t * PI * 0.62)) * DEG;
    k.add(f.shell((u, v) => { const a = open(v); return [-2.6 + v * 37, a + u * (TURN - a * 2)]; }, { out: 1.6, thick: 2.2, nu: 24, nv: 9 }), suit, { paint: fall(32, -4) });
    for (const s of [-1, 1]) {
      const lapel = (u: number, v: number): [number, number] => {
        const t = .29 + v * .71;
        const edge = 4 + (l.extra === 'scar' ? 8 : 22) * sin(v * PI * .83);
        return [-2.6 + t * 37 - u * v ** 4 * 1.8, s * (open(t) - .045 + u * edge * DEG)];
      };
      k.add(f.shell(lapel, { out: 2.36, thick: 1.04, nu: 8, nv: 12 }), trim, { paint: fall(33, 6) });
      cord((t) => lapel(1, t), GOLD, .16, 2.58);
      cord((t) => [-2.6 + t * 11.6, s * (open(t * 0.31) + 0.03)], GOLD, 0.45, 2);
    }
    k.add(f.shell((u, v) => { const a = (80 + u * 200) * DEG; const low = 27 - 6 * (1 - abs(u * 2 - 1)); return [low + (35 - low) * v, a]; }, { out: 2.5, thick: 1.5, nu: 22, nv: 5 }), shade(suit, .08), { paint: fall(34, 18) });
    if (regalia.court(l)) regalia.cuirass(k,f,l);
    else badge(k, f, 24, 46, 3.25);
    if (l.extra === 'scar' || l.extra === 'beard') {
      service(k, f);
      regalia.braid(k,f,l);
    }
  }
  if (outfit === 'uniform' || outfit === 'coat') {
    for (const s of [-1, 1]) {
      fold(k, f, suit, 31.3, 63 * s, -5.3, -8 * s, outfit === 'coat' ? 1.6 : 0);
      fold(k, f, suit, 18.7, 61 * s, -6.9, -21 * s, outfit === 'coat' ? 1.6 : 0);
      fold(k, f, suit, 18.8, 60 * s, -3.6, -22 * s, outfit === 'coat' ? 1.6 : 0);
    }
    const tall = l.sculpt==='tessaly' ? 7.82 : outfit === 'coat' || l.extra === 'collar' ? 9 : l.gear ? { harness: 6.28, tools: 7.23, sash: 7.78, satchel: 6.92 }[l.gear] : 7.86;
    const cut = (v: number) => l.sculpt==='tessaly' ? (.144+.125*v) : (15 + v * (l.gear === 'sash' ? 19 : l.gear === 'satchel' ? 9 :
      l.gear === 'tools' ? 9 + 3*Math.sin(v*PI) : l.gear === 'harness' ? 29 : 16)) * DEG;
    const cloth = outfit === 'coat' && !l.gear ? suit : trim;
    const pitch = l.sculpt==='tessaly'?2.45:l.gear === 'harness' ? 2.29 : l.gear==='satchel' ? 1.38 : l.gear==='tools' ? .78 : l.gear ? .95 : 1.6;
    // Velvet inside the standing collar.
    k.add(collar.shell((u,v)=>{
      const a=cut(v)+.018+u*(TURN-(cut(v)+.018)*2);
      return [33.4+v*(tall-pitch*cos(a)),a];
    }, {out:-.65,thick:.26,nu:40,nv:8}),tinge(cloth,-.352),{bare:true});
    k.add(collar.shell((u, v) => { const a = cut(v) + u * (TURN - cut(v) * 2); return [33.4 + v * (tall - pitch * cos(a)), a]; }, { out: 0.8, thick: 1.5, nu: 40, nv: 8 }), cloth);
    const border = (t:number):[number,number] => { const a = cut(1) + t * (TURN - cut(1) * 2); return [33.4 + tall - pitch * cos(a), a]; };
    if (l.gear) {
      k.add(collar.shell((u,v)=>{const [y,a]=border(u);return [y-.25+v*.33,a];},
        {out:.98,thick:1.88,nu:48,nv:2}), '#bc7e34', {bare:true});
      k.add(collar.seam(t=>{const [y,a]=border(t);return [y-.32,a];},.087,.97,44),tinge(cloth,-.34),{bare:true});
      k.add(collar.seam(border,.183,-.75,52),'#865025',{gloss:.14,bare:true});
      // Turn the leading edge back over itself in a broad triangular fold.
      if (l.gear!=='harness') for (const side of [-1,1]) {
        k.add(collar.shell((u,t)=>{
          const v=.019+t*.93;
          const a=cut(v)+.135+.391*Math.pow(t,1.37)*u;
          return [33.4+v*(tall-pitch*cos(a))-.58*u*t,side*a];
        },{nu:4,nv:10,out:.86,thick:0}),tinge(cloth,side>0?-.081:-.18),{bare:true});
      }
    }
    k.add(collar.seam(border,.327,1,56), '#efaa47', { gloss: .67 });
    k.add(collar.seam(t=>{const [y,a]=border(t);return [y+.17,a];},.094,1.23,56),
      '#ffe8af',{gloss:.65,bare:true});
    for (const side of [-1, 1]) {
      k.add(collar.seam((v)=>[33.4+v*(tall-pitch*cos(cut(v))),side*(cut(v)+.071)],.117,.93,12),tinge(cloth,-.29),{bare:true});
      k.add(collar.seam((v) => [33.4 + v * (tall - pitch * cos(cut(v))), side * cut(v)], .25, 1, 9), GOLD, { gloss: .55 });
      if (outfit === 'coat') for (const y of l.sculpt==='tessaly'?[35.4,36.51]:[36,37.1]) {
        k.add(collar.seam((t) => [y + t, side * ((l.sculpt==='tessaly'?.39:.61) + t * .48)], .23, .97, 8), GOLD, { gloss: .52 });
      }
    }
  }
  if (l.sculpt==='tessaly' && l.extra==='collar') wardenFan(k);
  else if (l.extra === 'collar') {
    // Court collar: a stiff fan behind the head.
    const fan = new Form([[31, 8, 9, 10], [40, 10, 12, 13.5], [54, 13, 19, 21]]);
    const top = (a: number) => 41 - cos(a) * 11;
    k.add(fan.shell((u, v) => { const a = (74 + u * 212) * DEG; return [31 + v * (top(a) - 31), a]; }, { out: 0, thick: 1.4, nu: 30, nv: 8 }), suit, { paint: (c, p) => void c.lerp(new THREE.Color(trim), Math.max(0, (p.y - 38) / 16)) });
    if (regalia.court(l)) regalia.courtFan(k,fan,top,l);
    k.add(fan.seam((t) => { const a = (74 + t * 212) * DEG; return [top(a), a]; }, 0.7, -0.6, 30), GOLD, { gloss: 0.8 });
  }
  if (outfit === 'plate') {
    k.add(trunk.solid(20), suit);
    const o: Put = { gloss: 0.62, paint: fall(30, 6, 0.3) };
    // Breastplate, two belly plates and a backplate, each lapping the one below.
    for (const [y, w] of [[1, 58], [6.6, 64]] as const) k.add(f.shell((u, v) => [y + v * 7 - abs(u - 0.5) * 3, (u - 0.5) * 2 * w * DEG], { out: 1.6 + y * 0.09, thick: 2, nv: 3 }), STEEL, o);
    k.add(f.shell((u, v) => { const a = (u - 0.5) * 2; const low = 13 + abs(a) ** 1.6 * 5; return [low + (33.4 - low - abs(a) * 2) * v, a * 76 * DEG]; }, { out: 3, thick: 3, nu: 14, nv: 7 }), STEEL, o);
    for (const s of [-1, 1]) k.add(f.shell((u, v) => { const y = 15.5 + v * 16; return [y + u * 2, s * (7 + u * 9 + v * 20) * DEG]; }, { out: 3.7, thick: 1, nu: 3, nv: 8 }), trim, { gloss: 0.4 });
    k.add(f.shell((u, v) => { const a = (u - 0.5) * 2; const low = 8 + abs(a) * 8; return [low + (33.6 - low) * v, PI + a * 78 * DEG]; }, { out: 2.4, thick: 2.4, nu: 16, nv: 8 }), STEEL, o);
    k.box(6, 13, 12, shade(STEEL, -0.35), { at: [-12.6, 23, 0], r: 2, gloss: 0.5 });
    for (const z of [-3, 3]) k.box(1, 7, 2, trim, { at: [-15.7, 23, z], glow: 1.3, r: 0.3 });
    lifeSupport(k,f.at(23,0,3.4).x);
    for (const z of [-1,1]) {
      k.add(f.seam(t=>[14.3+3.91*t,z*(.27+.86*t)],.18,3.02,11),'#15253b',{bare:true});
      for (let i=0;i<3;i++) {
        k.add(f.shell((u,v)=>[18+i*1.13+v*.48+u*.69,z*(.56+.31*u)],{out:3.18,thick:.49,nu:4,nv:1}),'#24304e',{bare:true});
      }
    }
    k.add(ring(collar, 33.4, 5.4, 1.6, 1.8), trim, { gloss: 0.4 });
    k.add(ring(collar, 38.2, 1.2, 2, 2.2), STEEL, { gloss: 0.8 });
  }
  if (outfit === 'void') {
    k.add(trunk.solid(20), suit, { gloss: 0.3 });
    // Pressure suit: lighter panels, with light running along the seams between them.
    k.add(f.shell((u, v) => { const a = (u - 0.5) * 2; return [9 + abs(a) * 7 + v * (24 - abs(a) * 9), a * 50 * DEG]; }, { out: 1, thick: 1.6, nv: 8 }), '#46569a', { gloss: 0.35 });
    k.add(f.shell((u, v) => { const a = (u - 0.5) * 2; return [6 + abs(a) * 6 + v * (27 - abs(a) * 7), PI + a * 62 * DEG]; }, { out: 1, thick: 1.6, nv: 8 }), '#46569a', { gloss: 0.35 });
    for (const s of [-1, 1]) {
      k.add(f.seam((t) => [-1 + t * 33, s * (34 + 24 * sin(t * PI * 0.9)) * DEG], 0.62, 1, 20), trim, { glow: 1.6 });
      k.add(f.seam((t) => [2 + t * 24, PI + s * (70 - 20 * t) * DEG], 0.5, 1, 14), trim, { glow: 1.4 });
    }
    for (const s of [-1,1]) {
      const a = (v:number) => s*(48+v*16-sin(v*PI*.84)*16)*DEG;
      k.add(f.shell((u,v)=>[12.5+v*18.4+s*(u-.5),a(v)+(u-.5)*.32],{out:1.42,thick:1.3,nu:4,nv:10}), '#152442');
      k.add(f.seam(t=>[12.5+t*18.4,a(t)+s*.087],.14,1.56,14),'#a6b8d0',{bare:true,gloss:.49});
      for (let j=0;j<4;j++) k.add(f.shell((u,v)=>[17.1+1.24*j+v*.46+s*u*.14,a(.33)+(u-.5)*.19],
        {out:1.57,thick:.42,nu:2,nv:1}),j===0?'#97f7ff':'#64758d',{bare:true,glow:j===0?1.35:undefined});
      k.add(f.seam(t=>[30.37-4.95*t,s*(.64-.44*t)],.16,1.33,12),'#273358',{bare:true});
      k.add(f.seam(t=>[28.78-1.87*t,s*(.48-.135*t)],.23,1.42,6),trim,{bare:true});
      k.add(f.seam(t=>[11.32+4.36*t,s*(.02+.59*t)],.12,1.24,10),'#14274b',{bare:true});
    }
    for (const [y,h,w,c] of [[32.93,1.63,1.54,'#132039'],[34.52,.84,1.67,'#cedaea'],[36.9,.91,1.8,'#27385a']] as const) {
      k.add(ring(collar,y,h,w,1.8),c,{gloss:.46});
    }
    lifeSupport(k,f.at(23,0,1.74).x);
    k.add(ring(collar, 33.4, 4.4, 1.6, 2), '#5a6cb8', { gloss: 0.6 });
    k.add(ring(collar, 37.4, 1.4, 2, 2.2), trim, { gloss: 0.6 });
    k.box(6, 17, 14, '#3a4880', { at: [-10.6, 22, 0], r: 2.4, gloss: 0.5 });
    for (const s of [-1, 1]) k.tube(2.3, 1.6, 9, '#8a9ad8', { at: [-13, 18, 4.4 * s], gloss: 0.6, n: 12 });
  }
  if (outfit === 'hollow') {
    k.add(trunk.solid(20), suit, { paint: fall(34, 0, 0.35) });
    for (const y of [5, 11, 17, 23]) for (const s of [-1, 1]) k.add(f.seam((t) => [y + t * 4, s * (0.25 + t * 1.5)], 1, 0.4, 10), '#a4adbc', { gloss: 0.3 });
    k.torus(8.4, 2.8, '#aab2c0', { at: [0, 36, 0], rot: [PI / 2, 0, 0], n: 22, gloss: 0.4 });
    k.box(9, 23, 19, '#5a6274', { at: [-11, 21, 0], r: 3 });
    for (const z of [-5, 5]) k.tube(3, 3, 20, '#747e92', { at: [-15, 21, z], gloss: 0.4 });
    for (const [y, a] of [[22, 0.3], [16, -0.4], [27, -0.2]] as const) k.add(f.seam((t) => [y + t * 5 - 2, a + sin(t * 9) * 0.1], 0.6, 0.6, 8), trim, { glow: 2 });
  }
  if (outfit !== 'void' && outfit !== 'plate') gear(k, f, l, outfit === 'coat' ? 0.8 : 0, onAir);
}

/** Locking ring with a recessed light and an engraved scale. */
function lifeSupport(k: Kit, front: number) {
  for(const [x,r,c] of [[0,4.41,'#141d39'],[.62,4.12,'#bec8db'],[1.12,3.62,'#242945'],[1.46,2.37,'#0b4c6b']] as const) {
    k.tube(r,r,.78,c,{at:[front+x,23,0],rot:[0,0,-PI/2],bare:true,n:12,gloss:.49});
  }
  for (let i=0;i<12;i++) {
    const a=i*PI/6;
    k.box(.31,.57,.26,i%3===0?'#ffd07c':'#7598ae',{at:[front+1.54,23+3.05*cos(a),3.05*sin(a)],rot:[a,0,0],bare:true});
  }
  k.slab([[0,-1.87],[.49,-.39],[1.57,0],[.41,.53],[0,1.87],[-.41,.53],[-1.57,0],[-.49,-.39]],.42,
    '#aaf6ff',{ at:[front+1.99,23,0],rot:[0,PI/2,0], glow:1.38 });
}

/** A folded, four-point compass star. Raised just above the piping. */
function badge(k: Kit, f: Form, y: number, deg: number, out = 1, size = 1): void {
  const at = f.at(y, -deg * DEG, out).toArray() as V3;
  const rot: V3 = [0, PI / 2 + deg * DEG * .83, 0];
  const points = (p:[number,number][]):[number,number][] => p.map(([x,y])=>[x*size,y*size]);
  const base = f.at(y,-deg*DEG,out-.12).toArray() as V3;
  k.slab(points([[0,2.38],[.67,.57],[2.16,0],[.66,-.56],[0,-2.71],[-.65,-.58],[-2.16,0],[-.69,.59]]),.34,'#502524',{at:base,rot,bare:true});
  k.slab(points([[0, 2.04], [.54, .48], [1.84, 0], [.56, -.45], [0, -2.35], [-.53, -.47], [-1.85, 0], [-.56, .48]]), .39, GOLD, { at, rot, gloss: .54, bevel: .043, bare:true });
  k.slab(points([[0,1.86],[.487,.449],[1.69,0],[0,0]]),.57,'#ffc760',{at,rot,bare:true});
  k.slab(points([[0,-2.11],[-.47,-.41],[-1.65,0],[0,0]]),.57,'#b47631',{at,rot,bare:true});
  k.slab(points([[0, 1.96], [0, 0], [-1.78, 0], [-.52, .44]]), .61, '#ffe6a2', { at, rot, bare: true });
  k.slab(points([[0, -2.26], [0, 0], [1.73, 0], [.5, -.43]]), .61, '#8f481e', { at, rot, bare: true });
}

function service(k: Kit, f: Form): void {
  const colors = ['#ac2c35', '#fcd785', '#487eac', '#e2e5df', '#18847f', '#c45527'];
  for (let i = 0; i < colors.length; i++) {
    k.add(f.shell((u, v) => [19 + v * 1.09 + Math.floor(i / 3) * 1.34, -(34 + (i % 3) * 10 + u * 9.5) * DEG], { out: 3.25, thick: 1, nu: 2, nv: 1 }), colors[i]!, { bare: true });
  }
}

/** A single rolled sheepskin lining. Most of the volume is one closed
 * section, with short overhanging locks along the edge of the light. */
/** Things worn over any costume, so a hero is known by shape alone. */
function gear(k: Kit, f: Form, l: HeadLook, over: number, onAir: boolean): void {
  if (l.gear === 'harness') {
    for (const s of [-1, 1]) {
      k.add(f.shell((u, v) => [4 + v * 29, s * (21 + 30 * v + (u - 0.5) * (12 - v * 2)) * DEG], { out: 2 + over, thick: 1.3, nu: 3, nv: 12 }), LEATHER);
      k.add(f.shell((u, v) => [4 + v * 29, PI + s * (14 + 34 * v + (u - 0.5) * 12) * DEG], { out: 1.86, thick: 1.3, nu: 3, nv: 12 }), LEATHER);
    }
    k.add(f.shell((u, v) => [16 + v * 3, (u - 0.5) * 1.6], { out: 2.4, thick: 1.2, nu: 10, nv: 1 }), LEATHER);
    k.box(1.24, 3.74, 4, GOLD, { at: f.at(17.5, 0, 2.5).toArray() as V3, gloss: 1, r: 0.6 });
    if (!onAir) flightCollar(k);
  }
  if (l.gear === 'satchel') {
    strap(k, f, LEATHER, -1, over, 3.71);
    k.box(7, 11, 5, '#6a4432', { at: [-5, -1, 11.6], r: 1.6 });
    k.box(7.6, 5, 5.6, '#7e5440', { at: [-5, 2.6, 11.6], r: 1.4 });
    k.box(1.4, 4.4, 0.8, '#f6f2ea', { at: [-5, 1.8, 14.6], r: 0.1 });
    k.box(4.4, 1.4, 0.8, '#f6f2ea', { at: [-5, 1.8, 14.6], r: 0.1 });
  }
  if (l.gear === 'tools') {
    strap(k, f, LEATHER, 1, over);
    // Wrench sheath behind the shoulder, brass latch on the front harness.
    k.box(3.48, 8.9, 4.1, LEATHER, { at: [-8.5, 18, -6.5], rot: [0, -.2, .1], r: .75 });
    k.limb([-9, 20, -6], [-9.4, 26, -6], .8, .84, STEEL, { gloss: .55 });
    k.torus(1.5, .64, STEEL, { at: [-9.4, 27, -6], rot: [1.48, 1.32, 0], arc: 4.35, n: 12 });
  }
  if (l.gear === 'sash' || l.gear === 'satchel') {
    const wrap = new Form([[30.5,6.82,3.77,4.78],[32.7,7.41,4.19,5.6],[34.2,6.68,4.57,5.58],[36.71,5.83,4.96,5.61],[38.78,5.49,5.02,5.37]]);
    if (l.gear==='sash') {
      k.add(wrap.solid(32),tinge(l.trim,-.324),{bare:true});
      k.add(wrap.seam(t=>[38.78,TURN*t],.117,.12,36),tinge(l.trim,-.04),{bare:true});
    }
    for(const s of [-1,1]) {
      const scarf = (u:number,v:number):[number,number] => {
        const a=(u-.5)*1.84;
        if (l.gear==='satchel') {
          const y=32.45+abs(a+.035)*2.35;
          return [y+v*(1.93+Math.max(0,a*s+.38)*2.72),a];
        }
        const y = s>0 ? 35.62-a*1.15 : 33.33+a*1.41;
        return [y+(s>0 ? 2.39 : 2.12)*v+abs(a)*.37,a];
      };
      k.add(wrap.shell(scarf,{out:s<0?.43:.26,nu:16,nv:4,thick:.49}),tinge(l.trim,s<0?-.07:-.09),{bare:true});
      k.add(wrap.shell((u,v)=>scarf(u,.05+v*(s<0 ? u : 1-u)*.69),{out:s<0?.59:.407,nu:12,nv:4,thick:0}),tinge(l.trim,-.36),{bare:true});
      k.add(wrap.seam((t)=>scarf(t,0),.102,s<0?.53:.37,16),tinge(l.trim,-.379),{bare:true});
      if (l.gear==='satchel') k.add(wrap.seam(t=>scarf(t,1),.108,s<0?.53:.37,22),tinge(l.trim,-.311),{bare:true});
    }
  }
}
/** A band from one shoulder to the other hip, front and back. */
function strap(k: Kit, f: Form, color: string, side: number, over: number, w = 3): void {
  // Two tailored lengths meet under the epaulette rather than looping past it.
  for (const back of [false, true]) {
    const center = (v: number) => (back ? PI : 0) + side * (back ? 1 : -1) * (-.92 + 1.93 * v);
    const height = (v: number) => 3.9 + 29.4 * v;
    const u0 = over + (back ? 1.6 : 2.2);
    k.add(f.shell((u, v) => [height(v), center(v) + (u - .5) * w * .116], { out: u0, thick: 1.25, nu: 4, nv: 16 }), color, { gloss: .17 });
    for (const e of [-1, 1]) k.add(f.seam((v) => [height(v), center(v) + e * w * .042], .084, u0 + .05, 16), tinge(color, .47), { bare: true });
    if (!back) {
      const buckle = side < 0 ? .746 : .776;
      for(const v of [.441,.558,.674,.774,.968]) {
        const pt = (d:number)=> f.at(height(v),center(v),u0+d).toArray();
        k.ball(.178,.213,.19,'#160e18',{at:pt(.04),bare:true,n:6});
        k.ball(.123,.095,.128,'#81604d',{at:pt(.046),bare:true,n:6});
      }
      for(const v of [buckle,buckle+.091]) k.add(f.shell((u,b)=>[height(v)+b*.36,center(v)+(u-.5)*.405],{out:u0+.32,thick:.61,nu:5,nv:1}), '#9f8b7e',{gloss:.59});
      for(const s of [-1,1]) k.add(f.seam((u)=>{
        const t=buckle+u*.096;
        return [height(t),center(t)+s*.19];
      },.151,u0+.32,5),'#b59e8c',{gloss:.63});
      k.add(f.seam(t=>[height(buckle+.061*t),center(buckle+.061*t)],.115,u0+.35,5),'#d6bfa7',{gloss:.69,bare:true});
    }
  }
}

function barrel(k: Kit, l: HeadLook): void {
  const f = new Form([[-3, 8, 8, 9], [2, 12, 12, 13], [14, 13.6, 13, 15, 2.2], [26, 12, 11.6, 13.4], [34, 7, 7, 8], [38, 5, 5, 5]]);
  k.add(f.solid(28), l.coat, { gloss: 0.6, paint: fall(30, 0) });
  k.add(f.shell((u, v) => { const [a, b] = [(u - 0.5) * 2, (v - 0.5) * 2]; return [14 + b * 10 * Math.sqrt(1 - a * a * 0.6), a * 42 * DEG]; }, { out: 0.9, thick: 1.6 }), '#f4ead6', { gloss: 0.3 });
  k.torus(4, 0.9, l.trim, { at: f.at(17, 0, 1).toArray() as V3, rot: [0, PI / 2, 0], gloss: 0.8, n: 20 });
  k.ball(1.1, 3.3, 3.3, '#242e45', { at: f.at(17, 0, 1.08).toArray() as V3, gloss: .1, n: 20 });
  k.ball(.64, 2.18, 2.18, '#79e1d2', { at: f.at(17, 0, 1.81).toArray() as V3, glow: .62, n: 20 });
  for (const z of [-3, 0, 3]) k.box(1, 1.4, 1.8, z ? l.trim : '#d8475a', { at: f.at(8, z * 0.08, 1.2).toArray() as V3, r: 0.3 });
  k.add(ring(f, 27, 2.6), l.trim, { gloss: 0.35 });
  k.add(ring(f, 30, 1.4), '#343545');
  k.add(ring(f, .3, 1.1), '#343545');
  k.tube(5.9, 5.4, 10, '#4a4a60', { at: [0, 37, 0], n: 24 });
  for (const y of [32, 34, 36]) k.tube(7.9, 7.4, 1.1, '#30364b', {at: [0, y, 0], n: 24});
  for (const sign of [-1,1]) {
    for(const y of [14,17,20]) k.add(f.seam(t=>[y,sign*(.95+.55*t)], .42,.17), '#602b35',{bare:true});
    for (const y of [8,21]) k.ball(.64,.64,.64,'#827774',{at:f.at(y,.57*sign,1).toArray() as V3,n:8});
  }
}

// ---------------------------------------------------------------- hips, arms, legs

export function hips(k: Kit, d: Dress): void {
  if (d.outfit === 'regency') return regencyKit(k,'Girdle',d.look);
  const { look: l, outfit, soft } = d;
  if (d.robot) return void k.ball(9, 6, 9.6, '#5a5a70', { at: [0, 2, 0] });
  if (l.extra === 'circlet') return train(k);
  const w = soft ? 1.02 : 1;
  const f = new Form([[-9, 3, 4, 5], [-5, 7, 7.6, 9.6 * w], [0, 7.8, 8.4, 10.4 * w], [5, 7.3, 7.2, 9.2 * w], [8, 7.2, 6.8, 8.8]]);
  k.add(f.solid(14), d.legs);
  if(outfit==='jersey')return;
  if (outfit === 'duffle') {
    const hem = new Form([[-12, 12, 11, 14.5], [-3, 10, 10, 12.4], [5, 8.6, 8.1, 10.6]]);
    k.add(hem.shell((u,v) => {
      const a = .72 * (1-v)**2;
      return [-11 + 16*v, a + u*(TURN-2*a)];
    },{out:0,thick:1.12,nu:24,nv:5}),d.suit,{paint:fall(6,-12)});
    return;
  }
  if (outfit === 'uniform') {
    // Short skirt of the tunic, open at the front.
    const skirt = new Form([[-9, 9.5, 10, 12.4], [-2, 9, 9.4, 11.4], [5, 7.6, 7.6, 9.4]]);
    k.add(skirt.shell((u, v) => { const a = (12 + 14 * (1 - v)) * DEG; const b = a + u * (TURN - a * 2); return [-7.4 - cos(b) * 1.2 + v * (12.4 + cos(b) * 1.2), b]; }, { out: 0.8, thick: 1.4, nu: 24, nv: 3 }), d.suit, { paint: fall(4, -9, 0.3) });
    k.add(skirt.seam((t) => { const b = 26 * DEG + t * (TURN - 52 * DEG); return [-7.4 - cos(b) * 1.2, b]; }, .28, .87, 30), l.trim);
  }
  if (outfit === 'plate') for (const s of [-1, 1]) k.add(f.shell((u, v) => [-8 + abs(u - 0.5) * 4 + v * (12 - abs(u - 0.5) * 4), s * (24 + u * 78) * DEG], { out: 3.4, thick: 2, nu: 8, nv: 4 }), STEEL, { gloss: 0.6 });
  const belt = outfit === 'void' ? '#46569a' : outfit === 'hollow' ? '#4a5060' : LEATHER;
  k.add(ring(f, 3, 3.8, 1.8, 2.4), belt, { gloss: 0.25 });
  if (outfit === 'hollow') return;
  if (regalia.court(l)) return regalia.clasp(k,l);
  k.slab([[-3.6, 0], [-2, -2.6], [2, -2.6], [3.6, 0], [2, 2.6], [-2, 2.6]], 1.8, GOLD, { at: [9.4, 5, 0], rot: [0, PI / 2, 0], gloss: 1, bevel: 0.5 });
  k.slab([[-2.96, 0], [-1.63, -2.06], [1.63, -2.06], [2.96, 0], [1.63, 2.06], [-1.63, 2.06]], .52, '#192641', { at: [10.38, 5, 0], rot: [0, PI / 2, 0], bevel: .08, bare: true });
  k.slab([[0, 1.85], [.46, .42], [2.13, 0], [.47, -.37], [0, -1.86], [-.47, -.37], [-2.13, 0], [-.46, .42]], .38, GOLD, { at: [10.72, 5, 0], rot: [0, PI / 2, 0], bevel: .05, gloss: .8, bare: true });
  // Holster at one side, pouches at the other.
  k.slab([[-2.6, 3], [3, 3], [2.4, -6], [-1, -8], [-2.4, -5]], 3.4, LEATHER, { at: [-1, -2, -12.4], rot: [0.12, 0, 0], gloss: 0.2 });
  k.box(5.4, 2.4, 4, shade(LEATHER, 0.14), { at: [-0.8, 1.2, -12.4], r: 0.8 });
  if (l.gear !== 'satchel') for (const a of [58, 88]) k.box(4.4, 5, 3, a > 60 ? shade(LEATHER, 0.1) : LEATHER, { at: f.at(3, a * DEG, 3).toArray() as V3, rot: [0, PI / 2 - a * DEG, 0], r: 0.9 });
  if (l.gear === 'tools') {
    k.limb([-7, 4, 10], [-8, -10, 11.4], 1, 1, '#c8cee4', { gloss: 0.8 });
    k.torus(2.4, 1, '#c8cee4', { at: [-8.2, -12, 11.6], arc: 4.8, rot: [0, 0, 2.3], gloss: 0.8, n: 14 });
  }
}

const upper = (soft: boolean) => {
  const s = soft ? 0.86 : 1;
  return new Form(([[-21, 3.5, 3.5, 3.3], [-13, 4.4, 4.1, 4], [-5, 5, 4.9, 4.8], [0, 5.3, 5.2, 5], [3.4, 4.41, 4.41, 4.36], [5.56, 2.76, 2.76, 2.76]] as const).map(([y, a, b, c]) => [y, a * s, b * s, c * s] as const));
};
/** The stripes follow the roll of the wool. The rounded inside end slips
 * under the collar, so there is no square corner above the seam. */
function shoulderBoard(k: Kit, z: number, slope: number, bars: number, yoke?:number, cloth?:string): void {
  const rot: V3 = [z*(PI/2+slope), 0, yoke ? -.548 : -.274];
  const at: V3 = yoke ? [.56,shoulderLine+5.49,z*(yoke-.63)] : [.77,5.65,-z*.74];
  const base = new Form([[-5.5,.72,.72,.52,2.4], [-4.82,2.62,2.62,1.04,2.9],
    [-3.38,3.49,3.49,1.23,3.6], [3.97,3.84,3.84,1.22,3.5],
    [4.76,3.63,3.63,.99,3.1], [5.03,3.12,3.12,.67,3.1]]);
  if (cloth) {
    // The board sits on a padded seam. Keep this cloth fixed to the
    // chest while an elbow rises, so no sky can appear behind the bars.
    const gusset=new Form([[-5.32,1.76,2.09,.52,2.3],[-4.25,3.84,4.38,1.5,2.6],
      [-1.64,4.57,4.51,2.15,2.75],[1.36,4.52,4.26,2.01,2.59],
      [3.63,3.52,3.61,1.85,2.34],[4.47,2.68,2.78,1.27,2.19],[4.98,1.43,1.7,.81,2.13]]);
    const baseAt:V3=[.26,at[1]-2.62,at[2]-.19*z];
    k.add(gusset.solid(26),cloth,{at:baseAt,rot,bare:true,paint:fall(31,25,.19)});
    k.add(gusset.seam(t=>[-3.51+t*7.01,-z*.69],.069,.012,17),tinge(cloth,-.246),
      {at:baseAt,rot,bare:true});
  }
  k.add(base.solid(32),'#142344',{at,rot});
  // An inked return at the front and a glint on the back keep the
  // underside of a raised stripe distinct from its upper edge.
  k.add(base.shell((u,v)=>[-4.48+8.89*u,-z*(.03+.13*v)],
    {nu:19,nv:2,thick:0,out:.06}),'#3d4c69',{at,rot,bare:true});
  k.add(base.seam(t=>[-4.42+8.91*t,z*.28],.063,.062,17),'#080f29',{at,rot,bare:true});
  for (const angle of [.17,2.94]) {
    k.add(base.seam(t=>[-4.5+t*8.97,-z*angle],.088,.08,19),'#8b98ae',{at,rot,bare:true,gloss:.34});
    k.add(base.seam(t=>[-4.43+t*8.78,-z*(angle+.11)],.073,.08,18),'#0d122a',{at,rot,bare:true});
  }
  for(let i=0; i<bars; i++){
    const start=3.12-1.58*i;
    for(const side of [-1,1]) k.add(base.seam(t=>[start+(side>0?1.04:-.084),-z*(.116+2.92*t)],.075,.147,17),
      side>0?'#714522':'#ffe8aa',{at,rot,bare:true});
    k.add(base.shell((u,v) => [start+1.012*v, -z*(.094+u*(PI-.188))],
      {out:.149,thick:.19,nu:22,nv:2}),'#ffb658',{at,rot,bare:true,gloss:.62});
    k.add(base.shell((u,v)=>[start+.09+.86*v,-z*(.21+.531*u+.31*v)],
      {out:.194,thick:0,nu:6,nv:2}),'#ffe5a1',{at,rot,bare:true});
  }
  const pin = base.at(-3.1,-z*1.22,.11).applyEuler(new THREE.Euler(...rot));
  pin.add(new THREE.Vector3(...at));
  k.ball(.95,.44,.94,'#532612',{at:[pin.x,pin.y-.212,pin.z],n:13,gloss:.41,bare:true});
  k.ball(.83,.47,.86,GOLD,{at:pin.toArray(),n:14,gloss:.82,bare:true});
}

/** `z` is which side of the body the arm is on. */
export function upperArm(k: Kit, z: number, d: Dress): void {
  if (d.outfit === 'regency') return regencyKit(k,'Mantle',d.look,z);
  const { look: l, outfit, soft } = d;
  if (d.robot) {
    k.limb([0, 0, 0], [0, -20, 0], 2.8, 2.6, d.legs).ball(6.4, 6.4, 6, l.trim, { at: [0, 0, z], gloss: .36 });
    k.tube(4.1, 4.1, 9.8, '#f4ead6', { at: [0,-10,0], gloss:.24 });
    k.tube(4.3, 4.3, 1.5, l.coat, { at: [0,-13,0] });
    k.tube(4, 4, 2, '#30364b', { at: [0,0,z*5.9], rot: [PI/2,0,0] });
    k.tube(3, 3, 1, l.coat, { at: [0,0,z*6.7], rot: [PI/2,0,0] });
    return;
  }
  const f = upper(soft);
  if (l.extra === 'circlet') return mantle(k,z,f);
  if (tailor.dressed(d)) {
    tailor.sleeve(k,z,d);
    if (regalia.court(l)) tailor.courtGuard(k,z,d);
    else if (!l.sculpt && ((!l.gear && outfit === 'uniform') || outfit === 'coat'))
      shoulderBoard(k,z,.386,l.extra === 'scar' || l.extra === 'beard' ? 4 : l.gear === 'harness' ? 2 : 3);
    return;
  } else k.add(f.solid(14), d.suit, { paint: fall(0, -20) });
  if (outfit === 'duffle'||outfit==='jersey') {
    if(outfit==='jersey') {
      k.add(ring(f,-6.73,.91,.24,.38),l.trim,{bare:true});
      k.add(ring(f,-8.72,.89,.24,.37),shade(d.suit,-.38),{bare:true});
    }
    fold(k,f,d.suit,2.76,32*z,-10,18*z);
    fold(k,f,d.suit,-14.8,11*z,3.6,37*z);
    k.add(f.seam(t => [3.6-22*t,z*1.31], .137,.28,12),shade(d.suit,-.28),{bare:true});
    return;
  }
  if (outfit === 'uniform' || outfit === 'coat') {
    const flag = l.extra === 'scar' || l.extra === 'beard';
    shoulderBoard(k, z, l.gear ? .396 : .32, flag ? 4 : 3);
    fold(k, f, d.suit, 2.45, 24 * z, -7.2, 16 * z);
    fold(k, f, d.suit, 1.6, 20 * z, -5.3, -12 * z);
    fold(k, f, d.suit, -11.93, 38 * z, 4.46, -43 * z);
    k.add(ring(f, -13.4, 1.2, .49, 1.13), l.trim, { bare: true });
    k.add(ring(f, -15, .56, .55, 1.12), flag ? GOLD : '#233357', { bare: true });
    if (l.gear === 'tools') for (const y of [-19.4, -17.6]) k.add(ring(f, y, 1.8, 1.5, 2), shade(l.coat, -0.08));
  }
  if (outfit === 'plate') {
    // Three lames that open like a fan as the arm lifts.
    const p = new Form([[-9, 8, 8, 7.4], [-2, 9.2, 9, 8.6], [4, 7.6, 7.4, 7.4], [8, 2, 2, 2]]);
    k.add(p.shell((u, v) => [-1.6 + v * 9.4, u * TURN], { out: 0, thick: 2, nu: 18, nv: 5 }), STEEL, { at: [0, 0, z * 2], gloss: 0.7 });
    k.add(p.shell((u, v) => [-6.4 + v * 5, u * TURN], { out: -0.8, thick: 1.6, nu: 22, nv: 3 }), STEEL, { at: [0, 0, z * 1.4], gloss: 0.5 });
    k.add(p.seam((t) => [-1.4, t * TURN], 0.9, 0.2, 24), l.trim, { at: [0, 0, z * 2], gloss: 0.5 });
  }
  if (outfit === 'void') {
    k.add(f.shell((u, v) => [-4 + v * 9, u * TURN], { out: 1.2, thick: 1.6, nu: 16, nv: 4 }), '#5a6cb8', { gloss: 0.6 });
    k.add(f.seam((t) => [-4 - t * 15, (z * PI) / 2], 0.5, 0.6, 10), l.trim, { glow: 1.5 });
  }
  if (outfit === 'hollow') k.add(ring(f, -6, 3, 1.4, 2), '#aab2c0', { gloss: 0.4 });
}

export function foreArm(k: Kit, z: number, d: Dress, display = false): void {
  if (d.outfit === 'regency') return regencyKit(k,'Bracer',d.look,z);
  const { look: l, outfit, soft } = d;
  if (tailor.dressed(d)) {
    tailor.forearm(k,z,d,display);
    if (!display && d.grip) hand(k,z,d);
    return;
  }
  const s = soft ? 0.88 : 1;
  if (d.robot) {
    k.limb([0, 0, 0], [0, -10, 0], 2.8, 2.8, d.legs).tube(5.4, 4.2, 8, l.coat, { at: [0, -11, 0], gloss: .26 }).tube(5.8, 5.8, 1.8, l.trim, { at: [0, -15, 0], gloss: .16 });
    for (const a of [0, 2.1, 4.2]) k.limb([cos(a) * 3, -16, sin(a) * 3], [cos(a) * 2.6, -22, sin(a) * 2.6], 1.7, 1.3, '#3a3048');
    return;
  }
  const f = new Form(([[-17, 2.7, 2.8, 2.5], [-11, 3.7, 3.4, 3.3], [-5, 4.3, 4, 3.9], [0, 3.8, 3.8, 3.6], [3, 2, 2, 2]] as const).map(([y, a, b, c]) => [y, a * s, b * s, c * s] as const));
  const bare = l.gear === 'tools' && (outfit === 'uniform' || outfit === 'coat');
  if (!bare || !display) k.add(f.solid(14), bare ? l.skin : d.suit);
  if (display && bare) return;
  const cuff = new Form(([[-17.4, 3.4, 3.4, 3.1], [-13, 4, 4, 3.7], [-6, 4.74, 4.67, 4.44]] as const).map(([y, a, b, c]) => [y, a * s, b * s, c * s] as const));
  const metal = outfit === 'plate' || outfit === 'void';
  if (outfit === 'duffle'||outfit==='jersey') {
    const rolled = shade(d.suit,-.24);
    k.add(ring(cuff,-17.38,6.18,.61,1.38),rolled);
    for (const y of [-16.65,-12.2]) k.add(ring(cuff,y,.42,.67,.47),l.trim,{bare:true});
    for (let j = 0; j < 24; j++) {
      const a = TURN*j/24;
      k.add(cuff.seam(t=>[-16.96+5.53*t,a],.114,.65,4),shade(d.suit,.08),{bare:true});
    }
    fold(k,f,d.suit,-6,7*z,4,48*z);
    return;
  }
  const color = outfit === 'plate' ? STEEL : outfit === 'void' ? '#5a6cb8' : outfit === 'hollow' ? '#5a6274' : bare ? '#8a5a34' : l.trim;
  const top = (a: number) => (metal ? -7.6 : -10.6) + cos(a - (z * PI) / 2) * 1.18;
  k.add(cuff.shell((u, v) => { const a = u * TURN; return [-17.2 + v * (17.2 + top(a)), a]; }, { out: 0.5, thick: 1.4, nu: 16, nv: 3 }), color, { gloss: metal ? 0.6 : 0.1, paint: fall(-6, -18) });
  k.add(cuff.seam((t) => [top(t * TURN), t * TURN], .28, .63, 20), outfit === 'void' ? l.trim : GOLD, outfit === 'void' ? { glow: 1.4 } : { gloss: 0.8 });
  if (!display && d.grip) hand(k, z, d);
}

export function hand(k: Kit, z: number, d: Dress): void {
  if (tailor.dressed(d)) return tailor.glove(k,z,d);
  const { glove } = d;
  // Hand: palm in line with the arm, thumb toward the front.
  const palm = new Form([[-23, 2.4, 2.2, 1.3], [-21, 3, 2.8, 1.8], [-18.4, 2.8, 2.6, 1.9], [-16.4, 2.3, 2.3, 2]]);
  k.add(palm.solid(14), glove);
  if (d.grip) {
    for (let i = 0; i < 4; i++) k.limb([-2.4 + i * 1.75, -21.6, z * 1.5], [-2.2 + i * 1.7, -21.8, -z * 2.2], 1.25, 1.1, glove, { n: 7 });
    k.limb([2.6, -18.6, -z * 0.6], [3, -20.6, -z * 2.6], 1.25, 1, glove, { n: 7 });
  } else {
    [[-1.9, 4.2], [-0.5, 5.2], [0.9, 5.4], [2.2, 4.6]].forEach(([x, len]) => {
      k.limb([x!, -22.2, 0], [x! * 0.95 + 0.5, -22.2 - len! * 0.55, -z * 0.3], 0.95, 0.9, glove, { n: 7 });
      k.limb([x! * 0.95 + 0.5, -22.2 - len! * 0.55, -z * 0.3], [x! * 0.8 + 0.9, -22.2 - len!, -z * 1.3], 0.9, 0.66, glove, { n: 7 });
    });
    k.limb([2.4, -18.6, -z * 0.4], [4.4, -21, -z * 1], 1.15, 0.95, glove, { n: 7 }).limb([4.4, -21, -z * 1], [4.6, -23.4, -z * 1.4], 0.95, 0.7, glove, { n: 7 });
  }
}

/** Hip to knee, and knee to the ground. */
export const [THIGH, SHIN] = [28.5, 30.5];
export function thigh(k: Kit, z: number, d: Dress): void {
  if (d.outfit === 'regency') return regencyKit(k,'Cuisses',d.look,z);
  if (tailor.dressed(d)) return tailor.thigh(k,z,d);
  if (d.robot) return void k.limb([0, 0, 0], [0, -THIGH, 0], 3.2, 3.2, d.legs);
  const f = new Form(d.soft
    ? [[-29, 4, 3.8, 3.8], [-20, 5, 4.7, 4.7], [-9, 6.3, 6.1, 6], [-1, 6.4, 6.8, 6], [3, 4, 4, 4]]
    : [[-29, 4.3, 4.1, 4.1], [-20, 5.4, 5, 5], [-9, 6.5, 6.1, 6.1], [-1, 6.4, 6.6, 6], [3, 4, 4, 4]]);
  k.add(f.solid(14), d.legs, { paint: fall(-2, -34, 0.18) });
  if (d.outfit === 'uniform' || d.outfit === 'coat') k.add(f.shell((u, v) => [-28 + v * 27, (z * PI) / 2 + (u - 0.5) * .21], { out: 0.5, thick: 0.8, nu: 2, nv: 8 }), d.look.trim, { bare: true });
  if (d.outfit === 'plate') k.add(f.shell((u, v) => [-23 + abs(u - 0.5) * 6 + v * (17 - abs(u - 0.5) * 6), z * 0.3 + (u - 0.5) * 2.2], { out: 1.3, thick: 2, nu: 10, nv: 5 }), STEEL, { gloss: 0.6 });
  if (d.outfit === 'void') k.add(f.seam((t) => [-3 - t * 24, (z * PI) / 2], 0.5, 0.5, 10), d.look.trim, { glow: 1.4 });
}
export function shin(k: Kit, z: number, d: Dress, ankleJoint = false): void {
  if (d.outfit === 'regency') return regencyKit(k,'Greave',d.look,z);
  if (tailor.dressed(d)) {
    tailor.boot(k,z,d);
    if (!ankleJoint) foot(k,d);
    return;
  }
  const { look: l, outfit, boot } = d;
  const metal = outfit === 'plate' || outfit === 'void' || d.robot;
  const s = d.soft ? 0.92 : 1;
  const f = new Form(([[-28, 3.4, 3.8, 3.2], [-22, 3.5, 3.9, 3.3], [-12, 4.2, 5.4, 4.3], [-5, 4.4, 5, 4.3], [0, 4.3, 4.2, 4.1], [3, 2.4, 2.4, 2.4]] as const).map(([y, a, b, c]) => [y, a * s, b * s, c * s] as const));
  if (d.robot) k.limb([0, 0, 0], [0, -20, 0], 3.2, 3.4, d.legs);
  else k.add(f.solid(14), d.legs);
  // Tall boot with a turned cuff that rises over the shin.
  const top = (a: number) => -7.4 + cos(a) * 2.6;
  const shaft = fall(-6, -30, 0.26);
  if (d.robot) k.tube(6.6, 4.4, 12, l.coat, { at: [0, -22, 0], gloss: 0.6 });
  else {
    k.add(f.shell((u, v) => { const a = u * TURN; return [-27.6 + v * (27.6 + top(a)), a]; }, { out: 1, thick: 1.4, nu: 12, nv: 4 }), boot, { gloss: metal ? 0.6 : 0.2, paint: shaft });
    const band = outfit === 'hollow' ? '#747e92' : l.trim;
    k.add(f.shell((u, v) => { const a = u * TURN; return [top(a) - (metal ? 3.2 : 1.4) * (1 - v), a]; }, { out: 1.34, thick: 1, nu: 16, nv: 1 }), band, { gloss: metal ? 0.6 : 0.2 });
    k.add(f.shell((u, v) => { const a = u * TURN; return [-25.6 + v * 1.8, a]; }, { out: 1.6, thick: 1.2, nu: 14, nv: 1 }), metal ? band : LEATHER);
  }
  if (!ankleJoint) foot(k,d);
  if (outfit === 'plate') {
    const c = outfit === 'plate' ? STEEL : l.trim;
    k.ball(4.6, 5, 4.6, c, { at: [1.4, 0, 0], n: 14, gloss: 0.7 });
    k.add(f.shell((u, v) => [-24 + v * 15 - abs(u - 0.5) * -3, (u - 0.5) * 1.7], { out: 2.2, thick: 1.6, nu: 8, nv: 5 }), c, { gloss: 0.6 });
  }
  if (outfit === 'void') k.add(f.seam((t) => [-9 - t * 15, z * (PI / 2)], 0.5, 1.4, 10), l.trim, { glow: 1.4 });
}
/** Kept in shin coordinates for both the single-piece boot and the hinged ankle. */
export function foot(k: Kit, d: Dress): void {
  if (tailor.dressed(d)) return tailor.shoe(k,d);
  const { outfit, boot } = d;
  const metal = outfit === 'plate' || outfit === 'void' || d.robot;
  const shaft = fall(-6, -30, .26);
  const w = d.robot ? 1.35 : d.soft ? .92 : 1;
  k.loft([[-5.6, 2.4 * w, -30, -25.5], [-4, 3.6 * w, -30, -22.6], [0, 3.9 * w, -30, -21.8], [4, 4 * w, -30, -24], [8, 4.3 * w, -30, -26], [11, 3.3 * w, -30, -27], [12.6, 1.6 * w, -30, -28.4]], boot, { gloss: metal ? 0.6 : 0.2, paint: shaft, n: 18 });
  k.loft([[-6.4, 2.6 * w, -30.5, -28.6], [-4, 4 * w, -30.5, -28.6], [2, 4 * w, -30.5, -28.9], [8, 4.8 * w, -30.5, -28.9], [11.6, 3.7 * w, -30.5, -28.8], [13.4, 1.7 * w, -30.5, -28.7]], metal || outfit === 'hollow' ? '#3a3f5c' : '#0e101d', { n: 18 });
}
