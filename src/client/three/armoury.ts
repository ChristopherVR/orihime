import { baseOf, type GunKind, type WeaponKind, type BaseId } from '../../sim/items.ts';
import { armoury, type Piece } from './models.ts';
import { shade, type Kit } from './toon.ts';

/** Rarity changes the live edge and light pipes. Keep each design's colours
 * legible in a thumbnail, including the narrow reflected stripe on the edge. */
const polished = new Set(['brass','chrome','steel','alloy','opal','copper','quartz']);
export function forge(k: Kit, type: GunKind | WeaponKind, edge: string, model?: BaseId) {
  const base = model && baseOf(model);
  const design = base && (base.weapon === type || base.gun === type) ? model! : type;
  for (const part of armoury.assembly(design)) surface(k,part,edge);
}

export function surface(k:Kit,{geometry,color,finish}:Piece & {finish:string},edge:string) {
  const rim = finish === 'live', core = finish === 'core', hot = finish === 'flare';
  k.add(geometry, rim ? shade(edge,.31) : core ? edge : '#'+color.getHexString(), {
    gloss: polished.has(finish) ? .77 : finish==='coal' || finish==='leather' ? .12 : .43,
    glow: rim ? 1.44 : core ? 1.11 : hot ? 1.38 : undefined,
    bare: rim || core || hot,
  });
}
