import * as THREE from 'three';
import { baseOf, type Bag, type Item } from '../sim/items.ts';
import type { HeroId } from '../sim/types.ts';
import { CAST } from '../story/cast.ts';
import { RARITY_COLORS } from './colors.ts';
import { gun, isSoft, weapon, type Outfit } from './three/people.ts';
import type { Studio } from './three/studio.ts';
import { moduleModel } from './three/modules.ts';
import * as wardrobe from './three/wardrobe.ts';
import { Skin, part } from './three/toon.ts';
import officers from './art/officers.webp';

const roster = new Image();
roster.src = officers;
const portraits = roster.decode().then(
  () => true,
  () => false,
);
const cells: Record<HeroId, [number, number]> = { kaito: [0, 0], mira: [1, 0], juno: [0, 1], reyes: [1, 1] };

export const OUTFIT: Record<string, Outfit> = { jacket: 'uniform', plate: 'plate', fieldcoat: 'coat', voidsuit: 'void' };

/** Build the same rack for the still icon and the live inspection view.
 * Each rack owns its material uniforms. The buffers belong to the part cache. */
export function displayItem(i: Item, id: HeroId) {
  const b = baseOf(i.base);
  const skin = new Skin();
  skin.width.value = 0.0024;
  const tilt = new THREE.Group();
  if (b.slot === 'suit') {
    // Dress the rack in the wearer's actual colours, with the same cut,
    // shoulder boards and equipment as their rig. Rarity stays on the frame.
    const d = wardrobe.dress(CAST[id].look, OUTFIT[i.base] ?? 'uniform', isSoft(id), false);
    const key = `rack:${id}:${d.outfit}`;
    tilt.add(part(skin, key, (k) => wardrobe.torso(k, d, true)));
    const waist = part(skin, key + ':belt', (k) => wardrobe.hips(k, d));
    waist.position.y = -5;
    tilt.add(waist);
    for (const z of [-1, 1]) {
      const arm = part(skin, key + ':arm' + z, (k) => wardrobe.upperArm(k, z, d));
      arm.position.set(-0.6, 28, z * (d.outfit === 'plate' ? 14.2 : d.soft ? 11.4 : 13.2));
      arm.rotation.x = -z * 0.2;
      const cuff = part(skin, key + ':cuff' + z, (k) => wardrobe.foreArm(k, z, d, true));
      cuff.position.y = -20;
      cuff.rotation.z = 0.24;
      arm.add(cuff);
      tilt.add(arm);
    }
    tilt.rotation.set(0.15, -1.19, 0);
  } else {
    tilt.add(
      part(skin, `icon:${i.base}:${i.rarity}`, (k) => {
        if (b.weapon) weapon(k, b.weapon, i.rarity, i.base);
        else if (b.gun) gun(k, b.gun, i.rarity, i.base);
        else moduleModel(k, i.base, RARITY_COLORS[i.rarity] ?? '#fff');
      }),
    );
    tilt.rotation.set(0.26, -0.41, b.slot === 'module' ? -0.08 : b.gun ? 0.51 : 0.73);
  }
  return { tilt, skin };
}

/** Pictures of gear and people for the interface, photographed from the same models the game uses. */
export class Icons {
  private readonly studio: Studio;
  private readonly made = new Map<string, HTMLCanvasElement>();
  private readonly faces = new Map<HeroId, ImageData>();
  constructor(studio: Studio) {
    this.studio = studio;
  }

  private readonly prepared = new WeakSet<Bag>();
  private readonly pending = new Map<number, Array<() => void>>();
  private scheduled = false;
  /** The server replaces the bag when gear changes. Queue one picture at a time
   * and abandon obsolete work if this officer receives another loadout. */
  prepare(id: HeroId, slot: number, bag: Bag) {
    if (!this.prepared.has(bag)) {
      this.prepared.add(bag);
      this.pending.set(slot, bag.items.map((i) => () => this.still(i, id)));
    }
    if (this.scheduled || !this.pending.size) return;
    this.scheduled = true;
    const develop = () => {
      this.scheduled = false;
      for (const [seat, jobs] of this.pending) {
        const job = jobs.shift();
        if (!jobs.length) this.pending.delete(seat);
        if (job) {
          job();
          break;
        }
      }
    };
    if ('requestIdleCallback' in window) requestIdleCallback(develop);
    else setTimeout(develop, 0);
  }
  reset() {
    this.pending.clear();
  }
  item(i: Item, id: HeroId, size = 160): HTMLCanvasElement {
    return this.studio.copy(this.still(i, id), size, size);
  }
  private still(i: Item, id: HeroId) {
    const key = baseOf(i.base).slot === 'suit' ? `${i.base}:${id}` : `${i.base}:${i.rarity}`;
    let c = this.made.get(key);
    if (!c) this.made.set(key, (c = this.photograph(i, id, 384)));
    return c;
  }
  private photograph(i: Item, id: HeroId, px: number): HTMLCanvasElement {
    const { tilt, skin } = displayItem(i,id);
    const box = new THREE.Box3().setFromObject(tilt);
    const [mid, size] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())];
    const far = (Math.max(size.x, size.y) * 0.56) / Math.tan(0.1745) + size.z / 2;
    const c = this.studio.shoot(tilt, px, px, [mid.x, mid.y, mid.z + far], [mid.x, mid.y, mid.z], 20, true);
    skin.dispose();
    return c;
  }

  bust(id: HeroId): HTMLCanvasElement {
    const face = document.createElement('canvas');
    face.width = face.height = 384;
    face.setAttribute('aria-hidden', 'true');
    // Keep the small portrait blits off the 3D queue at the film handoff.
    const g = face.getContext('2d', { willReadFrequently: true })!;
    g.imageSmoothingQuality = 'high';
    const paint = (ready: boolean) => {
      const had = this.faces.get(id);
      if (had) return g.putImageData(had, 0, 0);
      if (!ready) return g.drawImage(this.studio.bust(id, 'open'), 0, 0, 384, 384);
      const w = roster.naturalWidth / 2,
        h = roster.naturalHeight / 2;
      const [x, y] = cells[id];
      g.drawImage(roster, w * x + 2, h * y + 2, w - 4, h - 4, 0, 0, 384, 384);
      this.faces.set(id, g.getImageData(0, 0, 384, 384));
    };
    if (roster.complete && roster.naturalWidth) paint(true);
    else void portraits.then(paint);
    return face;
  }
}
