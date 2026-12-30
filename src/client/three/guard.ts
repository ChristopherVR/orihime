import { MathUtils } from 'three';
import type { HeadLook } from './heads.ts';
import { guard } from './models.ts';
import { type Kit, shade } from './toon.ts';

export type Crown = 'Crest' | 'Fin' | 'Scout' | 'Rampart';
type Plate = Crown | 'Mask' | 'Girdle' | 'Plastron' | 'Mantle' | 'Bracer' | 'Cuisses' | 'Greave' | 'Spur'
  | 'Drawn' | 'Parrying' | 'Falchion' | 'Longarm' | 'Pike' | 'Bastion' | 'Dagger';

/** The different orders wear the same steel. Only the lacquer, trim and
 * helmet silhouette vary. The opposite limbs have independent joint poses. */
export function regencyKit(kit:Kit, piece:Plate, look?:HeadLook, side=1):void {
  for (const { geometry, color, finish } of guard.assembly(piece)) {
    const enamel = finish==='paint' || finish==='scale';
    const hot = finish==='blush' || finish==='sight' || finish==='ember';
    const metal = finish==='brass' || finish==='blue' || finish==='alloy' || finish==='edge';
    const tint = look && enamel ? shade(look.coat,finish==='scale' ? -.28 : .043)
      : look && finish==='brass' ? look.trim
      : look && finish==='sight' ? look.eyes : '#'+color.getHexString();
    kit.add(geometry,tint,{
      reflect:side<0,
      gloss:metal ? .74 : enamel ? .48 : .18,
      glow:hot ? (finish==='sight' ? 1.83 : 1.23) : undefined,
      paint(c,p) {
        if (!hot) c.multiplyScalar(.79+.21*MathUtils.smoothstep(p.y, -24, 11));
      },
    });
  }
}
