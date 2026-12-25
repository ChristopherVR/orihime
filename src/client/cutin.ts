import { STAGES } from '../sim/stages.ts';
import type { GameEvent, HeroId } from '../sim/types.ts';
import { castOf } from '../story/cast.ts';
import { slotColor } from './colors.ts';
import { el } from './dom.ts';
import type { View } from './session.ts';
import type { Studio } from './three/studio.ts';

const [W, H] = [960, 300];

/** The old trick of space battles: at the big moment, cut to the pilot's eyes. Pictures are taken when a mission loads, so nothing stalls mid-fight. */
export class Cutins {
  private readonly studio: Studio;
  private readonly root = el('div', 'cutin');
  private readonly face = el('canvas');
  private readonly who = el('b');
  private readonly what = el('span');
  private readonly strips = new Map<HeroId, HTMLCanvasElement>();
  private stage = '';
  private until = 0;

  constructor(host: HTMLElement, studio: Studio) {
    this.studio = studio;
    [this.face.width, this.face.height] = [W, H];
    this.root.setAttribute('aria-hidden', 'true');
    this.root.append(this.face, el('div', '', '', this.who, this.what));
    host.append(this.root);
  }

  /** One portrait a frame at most, and only on missions in space. */
  pose(view: Pick<View, 'stage' | 'players'>): void {
    if (STAGES[view.stage].mode !== 'space') return;
    const p = view.players.find((o) => !this.strips.has(o.hero));
    if (p) this.strips.set(p.hero, this.studio.pilot(p.hero, W, H));
  }
  update(view: View): void {
    this.pose(view);
    if (this.stage !== view.stage || (this.until && performance.now() > this.until)) this.hide();
    this.stage = view.stage;
  }
  hide(): void {
    this.until = 0;
    this.root.classList.remove('on');
  }

  react(e: GameEvent, view: View): void {
    if (STAGES[view.stage].mode !== 'space' || (e.e !== 'charge' && e.e !== 'special')) return;
    const p = view.players.find((o) => o.id === e.who);
    const strip = p && this.strips.get(p.hero);
    if (!p || !strip) return;
    const c = this.face.getContext('2d')!;
    const color = slotColor(p.slot);
    const g = c.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#050a18');
    g.addColorStop(0.5, '#16345a');
    g.addColorStop(1, '#050a18');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // Speed lines, ruled by hand
    c.fillStyle = color;
    for (let i = 0; i < 34; i++) {
      const y = Math.random() * H;
      c.globalAlpha = 0.12 + Math.random() * 0.4;
      c.fillRect(Math.random() * W * 0.7 - 80, y, 160 + Math.random() * 520, 1 + Math.random() * 3.5);
    }
    c.globalAlpha = 1;
    c.drawImage(strip, 0, 0);
    this.who.textContent = castOf(p.hero).name;
    this.what.textContent = e.e === 'charge' ? 'Dawn Cannon' : p.craft === 'ship' ? 'Full salvo' : 'All weapons';
    this.root.style.setProperty('--me', color);
    this.root.classList.remove('on');
    void this.root.offsetWidth;
    this.root.classList.add('on');
    this.until = performance.now() + 1500;
  }
}
