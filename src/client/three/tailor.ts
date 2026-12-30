/** Fit the Blender patterns to the live shoulder, elbow, hip and boot
 * pivots. Paint and merge them into the same draw calls as the equipment. */
import { wardenGuard } from './vaneCoat.ts';
import * as THREE from 'three';
import { pattern } from './models.ts';
import type { Kit, Put, V3 } from './toon.ts';
import { tinge } from './toon.ts';
import type { Dress } from './wardrobe.ts';

const left = new Map<string, THREE.BufferGeometry>();
function reflected(name: string, geometry: THREE.BufferGeometry) {
  let reverse = left.get(name);
  if (reverse) return reverse;
  reverse = geometry.clone().scale(1, 1, -1);
  const index = reverse.index!;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, a);
  }
  left.set(name, reverse);
  return reverse;
}

const fit = (k: Kit, z: number, width: number) =>
  (name: string, color?: string, o: Put = {}) => {
    const p = pattern(name);
    k.add(z < 0 ? reflected(name, p.geometry) : p.geometry, color ?? '#' + p.color.getHexString(),
      { s: [width, 1, width], ...o });
  };

export function dressed(d: Dress) {
  return !!(d.look.gear || (d.look.sculpt && d.look.sculpt !== 'ilma')) && (d.outfit === 'uniform' || d.outfit === 'coat' || d.outfit === 'void' || d.outfit === 'plate');
}

const bronze = '#ba7844';
const steel = '#a8b2c6';

export function sleeve(k: Kit, z: number, d: Dress) {
  const add = fit(k,z,d.soft ? .944 : 1.038);
  const ivory = d.outfit==='uniform' && !!d.look.gear;
  // Give the band of shadow one contour over the upper arm. The ink
  // outline still follows the ridges, creases and rolled cloth.
  const facing: Put['light'] = (n,p) => {
    if (p.y < -16 || p.y > 4.9) return;
    const vertical = THREE.MathUtils.smoothstep(p.y,1.6,5.4)*.84 + .07;
    n.set(n.x*.24+p.x*.159, n.y*.21+vertical, n.z*.24+p.z*.162);
  };
  add('sleeve',d.suit, { light:facing, paint(c,p) {
    const inArm = THREE.MathUtils.smoothstep(z*p.z, -4.5, .71);
    c.multiplyScalar(.67 + .34*inArm + .042*Math.cos((p.y+2)*.13));
  }});
  add('serviceBraid', d.look.trim, { bare: true });
  add('armBand', d.look.sculpt==='tessaly'?'#ffb955':undefined, { bare: true });
  add('sleeveDarts',ivory ? '#af8370' : tinge(d.suit,-.21), { bare:true, light:facing });
  add('sleeveLight', tinge(d.suit,.085), { bare:true, light:facing });
  add('sleeveSeam', ivory ? '#51353d' : tinge(d.suit,-.34), { bare:true, light:facing });
  if (d.outfit === 'plate' || d.outfit === 'void') {
    const space = d.outfit === 'void';
    add('pauldron',space ? '#677bb0' : '#ced4df',{ gloss:.51 });
    add('shoulderTrim',d.look.trim,{ bare:true, gloss:.38 });
    add('shoulderGasket',undefined,{ bare:true });
    add('shoulderEdge',space ? '#bbe3ed' : undefined,{ bare:true, gloss:.55 });
    add('shoulderInsignia',undefined,{ bare:true, glow:1.27 });
    if (!space) {
      add('marineLames',steel,{ gloss:.55 });
      add('marineTrim',d.look.trim,{ bare:true });
      add('marineGasket',undefined,{ bare:true });
      add('marineVents',undefined,{ bare:true, glow:1.6 });
    }
  } else if (d.look.gear === 'tools') add('turnUp', tinge(d.suit,-.024));
}

/** Enamel wing guards at court, plates for the field commander. */
export function courtGuard(k: Kit, z: number, d: Dress) {
  const add = fit(k,z,d.soft ? .93 : 1.013);
  const general=d.look.sculpt==='corvane';
  const metal=general ? '#bbc8c9' : '#f6c16e';
  add('enamel', tinge(d.suit,.09),{gloss:.37});
  add('rimShadow', undefined,{bare:true});
  add('filigree', metal,{bare:true,gloss:.68});
  if(d.look.sculpt==='tessaly') wardenGuard(k,z);
  else add('sunstone', general ? '#60ae99' : d.look.sculpt==='vael' ? '#ff5529' : d.look.trim, {bare:true,glow:1.27});
  if (general) {
    add('lamellar','#515e6c',{gloss:.62});
    add('lamellarTrim', undefined,{bare:true});
  } else {
    add('vanes', d.look.sculpt==='vael' ? '#6d1b3b' : '#b82d55');
    add('featherEdge', metal,{gloss:.68});
  }
}

export function forearm(k: Kit, z: number, d: Dress, display: boolean) {
  const width = d.soft ? .901 : 1;
  const add = fit(k,z,width);
  const engineer = d.look.gear === 'tools' && (d.outfit === 'uniform' || d.outfit === 'coat');
  if (engineer && display) return;
  add('lowerSleeve', engineer ? d.look.skin : d.suit);
  add('gauntlet',d.outfit === 'plate' ? steel : engineer ? '#70412d' : d.look.trim,{ gloss:d.outfit === 'plate' ? .58 : .24 });
  add('gauntletGold',d.outfit === 'void' ? steel : d.outfit === 'plate' ? d.look.trim : undefined, { bare:true, gloss:.64 });
  add('gauntletEdge',tinge(d.look.trim,-.339), { bare:true });
  if (z < 0 || engineer || d.outfit === 'void') {
    add('gauntletInset');
    add('gauntletSignal', undefined, { glow: 1.24 });
  } else {
    for (const h of [-15.78,-13.81]) {
      const at: V3 = [.37,h,z*(4.04+(.13*(-h-15.78)))*width];
      k.ball(.49,.49,.26,bronze,{at,gloss:.6,bare:true,n:8});
    }
  }
}

export function glove(k: Kit, z: number, d: Dress) {
  const prefix = d.grip ? 'grip' : 'hand';
  const add = fit(k,z,d.soft ? .91 : 1);
  add(prefix + 'Glove',d.glove);
  add(prefix + 'Inset',tinge(d.glove,-.21),{ bare: true });
  add(prefix + 'Trim',d.outfit==='void' ? steel : undefined,{ bare:true, gloss:.58 });
}

export function thigh(k: Kit, z: number, d: Dress) {
  const add = fit(k,z,d.soft ? .95 : 1.015);
  add('breeches',d.legs);
  add('breechesCord',d.look.trim,{ bare:true });
  add('breechesDarts',tinge(d.legs,-.253),{ bare:true });
  add('breechesLight',tinge(d.legs,.28),{ bare:true });
  if (d.outfit === 'plate') {
    add('thighPlate',steel,{ gloss:.44 });
    add('thighStripe',d.look.trim,{ bare:true });
    add('thighPocket');
  }
}

export function boot(k: Kit, z: number, d: Dress) {
  const add = fit(k,z,d.soft ? .931 : 1);
  add('knee',d.legs);
  add('boot',d.outfit === 'plate' ? '#364159' : d.boot,{ gloss:.24 });
  add('bootCuff',d.look.trim);
  add('bootStraps',d.look.gear === 'tools' ? '#35232b' : '#473846');
  add('bootWelt',undefined,{ bare:true });
  add('bootBuckle',d.outfit==='void' ? steel : undefined,{ gloss:.65, bare:true });
  if (d.outfit === 'plate') {
    add('cuirass',steel,{ gloss:.52 });
    add('cuirassStripe',d.look.trim,{ bare:true });
    add('cuirassRecess',undefined,{ bare:true });
  }
}

export function shoe(k: Kit, d: Dress) {
  const add = fit(k,1,d.soft ? .93 : 1);
  add('shoe',d.boot,{ gloss:.295 });
  add('sole');
  add('shoeEdge',tinge(d.boot,.47),{ bare:true });
  add('toeSeam',undefined,{ bare:true });
}
