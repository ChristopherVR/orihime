import { nightforgeStills, type NightforgeStill } from '../story/replay.ts';
import { filmTime } from '../story/films.ts';
import { el, glyph } from './dom.ts';

const names = Object.keys(nightforgeStills) as NightforgeStill[];

/** A link into a particular close-up opens a paused screening. Keep the
 * four comparisons on the same set, with one audio and shader warmup. */
export class ShotStrip {
  readonly root = el('nav', 'shot-strip');
  private readonly counter = el('time');
  private last = -1;
  private readonly stops: HTMLButtonElement[];

  constructor(first: NightforgeStill, cue: (at: number) => void, step: (direction: number) => void) {
    this.root.setAttribute('aria-label', 'Nightforge close-ups');
    const move = (direction: -1 | 1) => {
      const button = el('button','step-shot','',glyph(direction < 0 ? 'M6 5v14 M19 5L9 12l10 7Z' : 'M18 5v14 M5 5l10 7-10 7Z'));
      button.type = 'button';
      button.title = direction < 0 ? 'Previous frame (,)' : 'Next frame (.)';
      button.setAttribute('aria-label', direction < 0 ? 'Previous frame' : 'Next frame');
      button.onclick = () => step(direction);
      return button;
    };
    this.stops = names.map((name,i) => {
      const key = String(i+1);
      const b = el('button','shot-stop','',el('kbd','',key),el('span','',name));
      b.type = 'button';
      b.dataset.shot = name;
      b.setAttribute('aria-keyshortcuts',key);
      b.onclick = () => {
        const url = new URL(location.href);
        url.searchParams.set('shot',name);
        history.replaceState(history.state,'',url);
        cue(nightforgeStills[name]);
      };
      return b;
    });
    this.root.append(move(-1),...this.stops,move(1),this.counter);
    cue(nightforgeStills[first]);
  }
  key(code: string): boolean {
    const button = this.stops.find((_,i) => code === 'Digit'+(i+1));
    button?.click();
    return !!button;
  }
  show(t: number): void {
    const frame = Math.round(t * 60);
    if (frame === this.last) return;
    this.last = frame;
    this.counter.textContent = filmTime(frame / 60) + ':' + String(frame % 60).padStart(2,'0');
    this.stops.forEach((button,i) => {
      const at = nightforgeStills[names[i]!];
      button.setAttribute('aria-pressed', String(frame === Math.round(at * 60)));
    });
  }
  close(): void {
    this.root.remove();
    const url = new URL(location.href);
    url.searchParams.delete('shot');
    history.replaceState(history.state,'',url);
  }
}
