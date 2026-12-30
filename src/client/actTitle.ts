import { ENTRANCES, isEntrance, type EntranceId } from '../story/entrances.ts';
import type { SceneId } from '../story/scenes.ts';
import { el } from './dom.ts';
import { calm } from './presentation.ts';
import './actTitle.css';

const ease = (t:number, from:number, to:number) => {
  const p = Math.max(0,Math.min(1,(t-from)/(to-from)));
  return p*p*(3-2*p);
};

/** The film clock drives every layer. A paused, skipped, or rewound
 * opening must never leave a CSS animation running over the next scene. */
export class ActTitle {
  private readonly number = el('span');
  private readonly overline = el('div','act-number','',el('i'),this.number,el('i'));
  private readonly title = el('h2');
  readonly root = el('header','act-title','',this.overline,this.title);
  private cue: typeof ENTRANCES[EntranceId] | undefined;

  load(id:SceneId) {
    this.root.hidden = true;
    this.cue = isEntrance(id) ? ENTRANCES[id] : undefined;
    if (!this.cue) return;
    this.root.dataset.entrance = id;
    this.number.textContent = this.cue.act.label;
    this.title.textContent = this.cue.act.title;
  }

  frame(t:number) {
    const cue = this.cue;
    if (!cue) return;
    const beat = t-cue.accent;
    const light = ease(beat,-2.34,-1.14);
    const leave = ease(t,cue.release+.18,cue.end-.74);
    const ink = ease(beat,-.61,.27);
    this.root.hidden = light===0 || leave===1;
    if (this.root.hidden) return;
    this.root.style.opacity = String(1-leave);
    this.overline.style.opacity = String(light);
    this.overline.style.setProperty('--reach',String(calm ? 1 : ease(beat,-2.34,.09)));
    this.title.style.opacity = String(ink);
    this.title.style.scale = String(calm ? 1 : 1+.066*(1-ink)+.038*ease(beat,0,8));
    this.title.style.setProperty('--glint', (calm ? -28 : -25+155*ease(beat,-.74,2.44))+'%');
  }

  /** Give the last chord room to die away into the gameplay fade-in. */
  fade(t:number) {
    return this.cue ? Math.max(1-ease(t,0,.85),ease(t,this.cue.end-1.83,this.cue.end-.08)) : 0;
  }
}
