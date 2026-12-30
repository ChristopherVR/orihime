import { STAGES } from '../sim/stages.ts';
import type { GameEvent, Player } from '../sim/types.ts';
import { castOf } from '../story/cast.ts';
import { video } from './video.ts';
import { specialOf } from './special.ts';
import { slotColor } from './colors.ts';
import { el } from './dom.ts';
import type { View } from './session.ts';
import { calm } from './presentation.ts';
import type { Screen } from './three/screen.ts';
import { Strike } from './three/strike.ts';

const helmet = (p: Player) => p.craft === 'wing';

export class Cutins {
  private readonly screen: Screen;
  private readonly shot: Strike;
  private readonly root = el('div', 'cutin');
  private readonly who = el('b');
  private readonly what = el('span');
  private area?: DOMRect;
  private active?: {
    stage: View['stage'];
    began: number;
    duration: number;
    color: string;
    actor: ReturnType<Strike['prepare']>;
  };

  constructor(host: HTMLElement, screen: Screen) {
    this.screen = screen;
    this.shot = new Strike(screen);
    this.root.setAttribute('aria-hidden', 'true');
    this.root.append(el('div', '', '', this.who, this.what));
    host.append(this.root);
    addEventListener('resize', () => { this.area = undefined; });
  }

  /** Bring one actor at a time on set during the jump. */
  pose(view: Pick<View, 'stage' | 'players'>): void {
    if (!video.cutins || STAGES[view.stage].mode === 'hub') return;
    const p = view.players.find(o => !this.shot.has(o.hero, helmet(o)));
    if (p) this.shot.prepare(p.hero, helmet(p));
  }

  update(view: View): void {
    this.pose(view);
    if (!this.active) return;
    const { actor, began, duration, color, stage } = this.active;
    const t = (performance.now() - began) / duration;
    if (!video.cutins || stage !== view.stage || t >= 1) return this.hide();
    if (!this.screen.painted) return;
    if (!this.area) {
      this.root.style.transform = 'none';
      this.area = this.root.getBoundingClientRect();
    }
    // The WebGL camera and the DOM move name take the same rectangle
    // and the same clock, even at 30 Hz or after rotating a phone.
    const enter = calm ? 0 : Math.max(0, 1 - t / .14) ** 2;
    const leave = calm ? 0 : Math.max(0, (t - .8) / .2) ** 2;
    const slide = enter * .53 * this.area.width;
    const scale = 1 - .87 * enter - .99 * leave;
    const alpha = 1 - .86 * enter - leave;
    this.root.style.transform = 'translateX(' + slide + 'px) scaleY(' + scale + ')';
    this.root.style.opacity = String(alpha);
    this.root.classList.add('on');
    this.shot.draw(actor, color, t, calm, this.area, slide, scale, alpha);
  }
  hide(): void {
    if (!this.active) return;
    this.active = undefined;
    this.root.classList.remove('on');
  }

  react(e: GameEvent, view: View): void {
    if (!video.cutins || STAGES[view.stage].mode === 'hub' || (e.e !== 'charge' && e.e !== 'special')) return;
    const p = view.players.find(o => o.id === e.who);
    if (!p) return;
    const color = slotColor(p.slot);
    const actor = this.shot.prepare(p.hero, helmet(p));
    this.who.textContent = castOf(p.hero).name;
    this.what.textContent = specialOf(p).name;
    this.root.classList.toggle('quick', p.craft !== 'ship');
    this.root.style.setProperty('--me', color);
    this.area = undefined;
    this.active = { stage: view.stage, began: performance.now(), duration: p.craft === 'ship' ? 1360 : 880, color, actor };
  }
}
