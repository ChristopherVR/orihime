import { baseOf, type Bag, type Item } from '../sim/items.ts';
import type { Player } from '../sim/types.ts';
import { slotColor } from './colors.ts';
import { el, glyph } from './dom.ts';
import { turntable } from './three/drydock.ts';
import type { Screen } from './three/screen.ts';
import { Showcase } from './three/showcase.ts';

export function projection(bag:Bag, item:Item | undefined): Bag {
  if (!item || Object.values(bag.worn).includes(item.uid)) return bag;
  const slot = baseOf(item.base).slot;
  if (slot === 'module') return bag;
  return { ...bag, worn:{...bag.worn,[slot]:item.uid} };
}

const orbit = 'M8 17 4 14l4-3M4 14c-1.3-.78-2-1.8-2-3 0-3 4.48-5 10-5s10 2 10 5-3 4.68-8 5';
export class Fitting {
  private readonly scene = new Showcase();
  private readonly tip = el('small','turn-hint','',glyph(orbit),el('span','','Rotate'));
  private readonly label = el('span','trying');
  readonly lens = el('div','doll-lens','',this.tip,this.label);
  private costume = '';
  private raised = false;
  constructor() {
    turntable(this.lens,(dx,dy)=>this.turn(dx,dy));
    this.lens.ondblclick = () => this.scene.reset();
  }

  load(p:Player, bag:Bag, item?:Item) {
    const selection = projection(bag,item);
    const focus = item && baseOf(item.base);
    const key = [p.hero,p.slot,...(['weapon','sidearm','suit'] as const).map(slot=>{
      const uid = selection.worn[slot];
      const worn = selection.items.find(i=>i.uid === uid);
      return worn ? worn.base+'-'+worn.rarity : '-';
    })].join(':');
    this.label.textContent = selection !== bag && focus ? 'Preview · '+focus.name : '';
    this.raised = focus?.slot==='sidearm';
    if (key === this.costume) return;
    this.costume = key;
    this.scene.load(p.hero,'Field kit',selection,slotColor(p.slot));
  }
  turn(yaw:number, pitch:number) { this.scene.turn(yaw,pitch); }
  draw(screen:Screen, dt:number) {
    const rect = this.lens.getBoundingClientRect();
    if (rect.width<20 || rect.height<20) return false;
    this.scene.draw(screen,dt,rect,this.raised ? 'aim':'idle');
    return true;
  }
  dispose() { this.scene.dispose(); }
}
