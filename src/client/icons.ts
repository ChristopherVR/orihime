import * as THREE from 'three';
import { baseOf, type BaseId, type Bag, type Item } from '../sim/items.ts';
import type { HeroId } from '../sim/types.ts';
import { CAST } from '../story/cast.ts';
import { RARITY_COLORS } from './colors.ts';
import { Figure3, gun, isSoft, weapon, type Outfit } from './three/people.ts';
import { VESSELS, orihime } from './three/ships.ts';
import type { Studio } from './three/studio.ts';
import { Skin, part, type Kit } from './three/toon.ts';

export const OUTFIT: Record<string, Outfit> = { jacket: 'uniform', plate: 'plate', fieldcoat: 'coat', voidsuit: 'void' };

/** Modules only ever appear as pictures, so each is a few shapes. */
const MODULES: Partial<Record<BaseId, (k: Kit, glow: string) => void>> = {
  lens: (k, g) => void k.torus(13, 3, '#e8b84a', { gloss: 1, n: 30 }).ball(10, 10, 4, g, { glow: 1.4 }),
  battery: (k, g) => void k.tube(9, 9, 26, '#4a5272', { gloss: 0.5 }).tube(9.4, 9.4, 6, g, { glow: 1.8 }).tube(4, 4, 5, '#e8b84a', { at: [0, 15, 0], gloss: 1 }),
  plating: (k, g) => void k.slab([[-14, 14], [14, 14], [16, 0], [0, -18], [-16, 0]], 6, '#c8d0e8', { bevel: 3, gloss: 0.7 }).slab([[-6, 7], [6, 7], [7, 0], [0, -8], [-7, 0]], 9, g, { bevel: 1, glow: 1.4 }),
  capacitor: (k, g) => { for (const y of [-12, 12]) k.tube(12, 12, 4, '#e8b84a', { at: [0, y, 0], gloss: 1 }); k.tube(6, 6, 20, g, { glow: 1.9 }); for (const x of [-9, 9]) k.tube(1.4, 1.4, 22, '#4a5272', { at: [x, 0, 0] }); },
  spool: (k, g) => { for (const y of [-13, 13]) k.tube(13, 13, 4, '#c98a4a', { at: [0, y, 0], gloss: 0.4 }); k.tube(8, 8, 22, '#f4e8d0'); for (const y of [-7, -2, 3, 8]) k.torus(8.4, 1.1, g, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], glow: 1.4, n: 24 }); },
  lamp: (k, g) => { k.tube(9, 11, 4, '#e8b84a', { at: [0, -14, 0], gloss: 1 }).tube(11, 4, 6, '#e8b84a', { at: [0, 13, 0], gloss: 1 }).ball(7, 9, 7, '#ffd890', { glow: 2 }).torus(6, 1.2, g, { at: [0, 20, 0] }); for (const x of [-9, 9]) k.tube(1, 1, 24, '#8a6a3a', { at: [x, 0, 0] }); },
  tag: (k, g) => void k.slab([[-9, 12], [9, 12], [9, -14], [-9, -14]], 3, '#c8d0e8', { bevel: 2, gloss: 0.9 }).torus(4, 1, '#8a94b8', { at: [0, 16, 0] }).slab([[-5, 2], [5, 2], [5, 0], [-5, 0]], 5, g, { bevel: 0, glow: 1.4 }).slab([[-5, -4], [3, -4], [3, -6], [-5, -6]], 5, g, { bevel: 0, glow: 1.4 }),
  kit: (k, g) => void k.box(32, 22, 14, '#f4ecd8', { r: 3 }).box(12, 4, 16, g, { glow: 1.3, r: 0 }).box(4, 12, 16, g, { glow: 1.3, r: 0 }).torus(6, 1.6, '#8a94b8', { at: [0, 13, 0] }),
  finder: (k, g) => void k.box(20, 28, 8, '#4a5272', { r: 3, gloss: 0.4 }).box(14, 12, 10, g, { at: [0, 5, 0], glow: 1.4, r: 1 }).tube(1, 1, 14, '#e8b84a', { at: [7, 20, 0] }).ball(2.4, 2.4, 2.4, '#ff6a4a', { at: [7, 28, 0], glow: 2 }),
};

/** Pictures of gear and people for the interface, photographed from the same models the game uses. */
export class Icons {
  private readonly studio: Studio;
  private readonly made = new Map<string, HTMLCanvasElement>();
  constructor(studio: Studio) {
    this.studio = studio;
  }

  private copy(c: HTMLCanvasElement): HTMLCanvasElement {
    const out = document.createElement('canvas');
    [out.width, out.height] = [c.width, c.height];
    out.getContext('2d')!.drawImage(c, 0, 0);
    out.setAttribute('aria-hidden', 'true');
    return out;
  }

  item(i: Item, size = 128): HTMLCanvasElement {
    const key = `${i.base}:${i.rarity}:${size}`;
    let c = this.made.get(key);
    if (!c) this.made.set(key, (c = this.photograph(i, size)));
    return this.copy(c);
  }
  private photograph(i: Item, px: number): HTMLCanvasElement {
    const b = baseOf(i.base);
    if (b.slot === 'suit') {
      const f = new Figure3({ look: { ...CAST.kaito.look, coat: '#e9e2d0', trim: RARITY_COLORS[i.rarity] ?? '#c8d0e4' }, outfit: OUTFIT[i.base] ?? 'uniform', arm: 'none' });
      for (let n = 0; n < 20; n++) f.play('idle', 0, 1.2, 0.05, 0);
      f.root.rotation.y = -1.2;
      const c = this.studio.shoot(f.root, px, px, [0, 78, 300], [0, 62, 0], 14);
      f.dispose();
      return c;
    }
    const skin = new Skin();
    const tilt = new THREE.Group();
    tilt.add(part(skin, `icon:${i.base}:${i.rarity}`, (k) => {
      if (b.weapon) weapon(k, b.weapon, i.rarity);
      else if (b.gun) gun(k, b.gun, i.rarity);
      else MODULES[i.base]?.(k, RARITY_COLORS[i.rarity] ?? '#fff');
    }));
    tilt.rotation.set(0.25, -0.35, b.slot === 'module' ? 0 : 0.7);
    const box = new THREE.Box3().setFromObject(tilt);
    const [mid, size] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())];
    const far = Math.max(size.x, size.y) * 0.56 / Math.tan(0.1745) + size.z / 2;
    const c = this.studio.shoot(tilt, px, px, [mid.x, mid.y, mid.z + far], [mid.x, mid.y, mid.z], 20);
    skin.dispose();
    return c;
  }

  /** Whole figure dressed in what they are wearing. */
  hero(id: HeroId, bag: Bag | null, color: string, w = 300, h = 420): HTMLCanvasElement {
    const worn = (slot: 'weapon' | 'sidearm' | 'suit') => bag?.items.find((i) => i.uid === bag.worn[slot]);
    const [arm, side, suit] = [worn('weapon'), worn('sidearm'), worn('suit')];
    const kit = { kaito: ['sabre', 'pistol'], mira: ['maul', 'scatter'], juno: ['claws', 'repeater'], reyes: ['pike', 'pistol'] } as const;
    const key = `${id}:${arm?.base}:${arm?.rarity}:${side?.base}:${suit?.base}:${color}:${w}`;
    let c = this.made.get(key);
    if (!c) {
      c = this.studio.full(new Figure3({
        look: CAST[id].look, outfit: OUTFIT[suit?.base ?? 'jacket'] ?? 'uniform', arm: arm ? baseOf(arm.base).weapon! : kit[id][0], gun: side ? baseOf(side.base).gun! : kit[id][1],
        glow: arm?.rarity ?? 0, scarf: color, soft: isSoft(id),
      }), w, h);
      this.made.set(key, c);
    }
    return this.copy(c);
  }
  /** The ship, side on and a little above, for the workshop. */
  ship(w = 1500, h = 560): HTMLCanvasElement {
    let c = this.made.get('ship');
    if (!c) {
      const s = orihime();
      s.pose(1, { thrust: 0.6, power: 0, aim: 0, limp: false, loom: 0.3 });
      this.made.set('ship', (c = this.studio.shoot(s.root, w, h, [150, 150, 640], [0, 12, 0], 17)));
    }
    return this.copy(c);
  }
  /** What you are up against, for the difficulty cards. */
  foe(n: number): HTMLCanvasElement {
    const key = `foe:${n}`;
    let c = this.made.get(key);
    if (!c) {
      const s = VESSELS[(['fighter', 'destroyer', 'carrion', 'noctuary'] as const)[n]!]!();
      s.pose(1, { thrust: 0.7, power: 0.5, aim: 0, limp: false });
      s.root.rotation.y = -0.55;
      const size = new THREE.Box3().setFromObject(s.root).getSize(new THREE.Vector3());
      const far = (Math.max(size.x, size.z) * 0.4) / Math.tan(0.157);
      this.made.set(key, (c = this.studio.shoot(s.root, 760, 460, [far * 0.12, far * 0.36, far], [0, 0, 0], 18)));
    }
    return this.copy(c);
  }
  bust(id: HeroId): HTMLCanvasElement {
    return this.copy(this.studio.bust(id, 'open'));
  }
}
