import { ENTRANCES, isEntrance } from '../story/entrances.ts';
import { FILMS, filmTime, type FilmId } from '../story/films.ts';
import { programme, type NightforgeStill } from '../story/replay.ts';
import { ShotStrip } from './shotStrip.ts';
import { SceneIndex } from './sceneIndex.ts';
import type { SceneId } from '../story/scenes.ts';
import { el, glyph } from './dom.ts';
import { pads, type padEdges } from './input.ts';
import { cycleSubtitles, subtitles } from './presentation.ts';
import { touchy } from './touch.ts';
import { hushWhileAway } from './audio.ts';

export type Screening = 'replay' | 'voyage' | 'online';
const stopBars = 'M8 5v14 M16 5v14';
const triangle = 'M6 4l14 8-14 8z';
const end = 'M5 5l10 7-10 7z M19 5v14';
const control = (label: string, cls: string, action: () => void) => {
  const b = el('button', cls);
  b.type = 'button';
  b.setAttribute('aria-label',label);
  b.addEventListener('click', e => {
    if (e.detail) b.blur();
    action();
  });
  return b;
};

/** Transport lives entirely in the matte. A voyage may be paused locally.
 * Only a replay owns its sets long enough to wind the film backwards. */
export class FilmDeck {
  readonly progress = el('progress', 'film-load');
  private readonly label = el('b');
  private readonly duration = el('small');
  private readonly loading = el('section', 'film-slate', '', el('i'), this.label, this.progress, this.duration);
  private readonly title = el('b');
  private readonly elapsed = el('time');
  private readonly trail = el('i');
  private readonly timeline = el('input');
  private readonly meter = el('div','film-meter','', this.trail, this.timeline);
  private readonly scenes = control('Choose a scene','film-scenes', () => this.browse());
  private index: SceneIndex | null = null;
  private strip: ShotStrip | null = null;
  private film: FilmId | null = null;
  private readonly pause = control('Pause film', 'hold-film', () => this.toggle());
  private readonly captions = control('Film subtitles', 'film-text', () => this.changeSubtitles());
  private readonly count = el('span','film-wait');
  private readonly skip = control('Skip film', 'skip', () => this.onSkip());
  private readonly bar = el('nav','film-controls','', this.title, this.elapsed, this.meter, this.scenes, this.pause, this.captions, this.count, this.skip);
  private readonly root: HTMLElement;
  private readonly onSkip: () => void;
  private held = false;
  private dragging = false;
  private resume = false;
  private mode: Screening = 'voyage';
  private total = 0;
  private time = 0;
  private until = 0;
  private last = '';
  private padMode = false;
  private active = false;
  private opening = false;
  /** A seek may be sampled for picture while dragging. Once released, seek the mix just once. */
  private requested: number | null = null;

  constructor(root: HTMLElement, skip: () => void) {
    this.root = root;
    this.onSkip = skip;
    this.progress.setAttribute('aria-label', 'Preparing film');
    this.bar.setAttribute('aria-label', 'Film controls');
    this.timeline.type = 'range';
    this.timeline.step = '.01';
    this.timeline.min = '0';
    this.timeline.setAttribute('aria-label','Replay position');
    this.timeline.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !this.active || this.mode !== 'replay') return;
      this.timeline.setPointerCapture(e.pointerId);
      this.dragging = true;
      this.resume = !this.held;
      this.hold(true);
    });
    this.timeline.addEventListener('input', () => this.seek(this.timeline.valueAsNumber));
    this.timeline.addEventListener('lostpointercapture', () => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.resume && this.requested === null) this.hold(false);
    });
    root.append(this.loading, this.bar);
    root.addEventListener('pointermove', () => this.wake());
    root.addEventListener('pointerdown', () => this.wake());
    this.bar.addEventListener('focusin', () => this.wake());
  }

  get paused(): boolean { return this.held; }
  get replay(): boolean { return this.mode === 'replay'; }
  get preview(): number | null { return this.requested; }
  takeSeek(): number | null {
    if (this.dragging) return null;
    const requested = this.requested;
    this.requested = null;
    return requested;
  }

  load(id: SceneId, mode: Screening, total: number): void {
    this.close();
    this.mode = mode;
    this.total = total;
    this.time = 0;
    this.timeline.max = String(Math.max(0,total - .05));
    this.timeline.hidden = !this.replay;
    this.film = this.replay && programme[id as FilmId] ? id as FilmId : null;
    this.scenes.hidden = !this.film;
    this.trail.replaceChildren();
    if (this.film) {
      for (const [from] of programme[this.film]!.slice(1)) {
        const mark = el('span');
        mark.style.left = from / total * 100 + '%';
        this.trail.append(mark);
      }
    }
    const opening = isEntrance(id);
    this.opening = opening;
    // Let the score introduce the name, even if loading takes a while.
    this.title.textContent = this.label.textContent = opening
      ? ENTRANCES[id].departure
      : FILMS[id as FilmId]?.[1] ?? '';
    this.duration.textContent = filmTime(Math.ceil(total));
    this.progress.value = 0;
    this.count.textContent = '';
    this.pause.hidden = mode === 'online';
    this.bar.hidden = false;
    this.loading.classList.toggle('handoff',this.opening || (!this.replay && (id==='firstCut'||id==='forgeOut')));
    this.loading.hidden = false;
    this.padMode = !!pads().length;
    this.buttons();
    this.root.classList.add('dark');
  }
  begin(): void {
    this.active = true;
    this.loading.hidden = true;
    this.root.classList.remove('dark','skippable');
    if (this.opening) this.until = 0;
    else this.wake(4200);
  }
  close(): void {
    this.active = this.dragging = this.resume = false;
    this.requested = null;
    this.strip?.close();
    this.strip = null;
    this.index?.root.remove();
    this.index = null;
    this.bar.inert = false;
    this.bar.hidden = this.loading.hidden = true;
    this.root.classList.remove('dark', 'skippable', 'quiet-film');
    if (this.held) this.hold(false);
    this.last = '';
  }
  private browse(): void {
    if (!this.active || !this.film || this.dragging || this.index) return;
    const paused = this.held;
    const returnTo = this.bar.querySelector<HTMLElement>(':focus-visible');
    if (!paused) this.hold(true);
    this.bar.inert = true;
    this.index = new SceneIndex(this.film, this.requested ?? this.time, paused, at => {
      this.index?.root.remove();
      this.index = null;
      this.bar.inert = false;
      if (at !== undefined) {
        this.seek(at);
        this.resume = !paused;
      } else if (!paused) this.hold(false);
      returnTo?.focus({preventScroll:true});
    });
    this.index.show(this.root);
  }
  private hold(on: boolean): void {
    if (!on) this.resume = false;
    this.held = on;
    this.root.classList.toggle('held', on);
    hushWhileAway(document.hidden || on);
    this.buttons();
    this.wake();
  }
  private toggle(): void {
    if (this.active && this.mode !== 'online' && !this.dragging) this.hold(!this.held);
  }
  compare(shot: NightforgeStill): void {
    if (this.film !== 'forgeOut' || this.strip) return;
    this.strip = new ShotStrip(shot, t => this.pauseAt(t), d => this.step(d));
    this.root.append(this.strip.root);
  }
  private step(direction: number): void {
    const frame = Math.round((this.requested ?? this.time) * 60);
    this.pauseAt((frame + direction) / 60);
  }
  /** A linked pose can be cued before the first frame is ready. Hold the
   * mixer too, so resuming starts the score and picture on the same beat. */
  private pauseAt(second: number): void {
    if (!this.replay || this.dragging || !Number.isFinite(second)) return;
    if (!this.held) this.hold(true);
    this.position(second);
  }
  private seek(second: number): void {
    if (this.active && this.replay && Number.isFinite(second)) this.position(second);
  }
  private position(second: number): void {
    this.requested = Math.min(this.total - .05, Math.max(0, second));
    this.wake();
  }
  private changeSubtitles(): void {
    cycleSubtitles();
    this.buttons();
    this.wake();
  }
  private buttons(): void {
    const name = this.held ? 'Resume' : 'Pause';
    this.pause.setAttribute('aria-label',name+' film');
    const hint = (key: string, pad: string) => this.padMode ? [el('kbd','',pad)] : touchy ? [] : [el('kbd','', key)];
    this.scenes.replaceChildren(...hint('S','↓'), glyph('M3 4h18v16H3z M3 9h18 M9 4l-3 5 M16 4l-3 5 M10 12l5 2.5-5 2.5z'),el('span','','Scenes'));
    this.pause.replaceChildren(...hint('P','Menu'), glyph(this.held ? triangle : stopBars), el('span','',name));
    this.captions.setAttribute('aria-label','Film subtitles, '+subtitles);
    this.captions.title = 'Cycle subtitles';
    this.captions.replaceChildren(...hint('C','X'), el('b','','CC'),el('span','',subtitles));
    this.captions.dataset.size = subtitles;
    this.skip.replaceChildren(...hint('Space','A'), el('span','','Skip'),glyph(end));
  }
  key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.index) return this.index.key(e);
    if (this.strip && this.held && this.active && this.strip.key(e.code)) {
      e.preventDefault();
      return;
    }
    const focused = e.target instanceof HTMLElement && (this.bar.contains(e.target) || this.strip?.root.contains(e.target));
    if (e.code === 'Tab') {
      this.wake();
      const options = Array.from(this.root.querySelectorAll<HTMLElement>('.film-controls :is(input,button), .shot-strip button'))
        .filter(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden');
      if (options.length) {
        const i = options.findIndex(b => document.activeElement === b);
        options[i < 0 ? 0 : (i + (e.shiftKey ? -1 : 1) + options.length) % options.length]!.focus();
      }
    } else if (e.code === 'KeyS' && this.film) this.browse();
    else if (e.code === 'KeyP') this.toggle();
    else if (e.code === 'KeyC') this.changeSubtitles();
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') this.seek(this.time + (e.code === 'ArrowLeft' ? -5 : 5));
    else if (e.code === 'Home') this.seek(0);
    else if (this.replay && this.active && (e.code === 'Comma' || e.code === 'Period')) {
      this.step(e.code === 'Comma' ? -1 : 1);
    }
    else if (e.code === 'Escape') this.onSkip();
    else if (e.code === 'Enter' || e.code === 'Space') {
      if (focused && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) e.target.click();
      else this.onSkip();
    } else return;
    e.preventDefault();
  }
  pad(e: ReturnType<typeof padEdges>): void {
    if (this.index) return this.index.pad(e);
    if (e.down && this.film) this.browse();
    else if (e.menu) this.toggle();
    else if (e.alt) this.changeSubtitles();
    else if (e.left || e.right) this.seek(this.time + (e.left ? -5 : 5));
    else if (e.ok || e.back) this.onSkip();
  }
  private wake(ms = 2850): void {
    this.until = performance.now() + ms;
    this.root.classList.remove('quiet-film');
  }
  tick(t: number, ready: number, party: number): void {
    // Resume after the old voices have been cancelled and the score
    // has sought to the chosen frame, even on a slow display.
    if (this.resume && !this.dragging && this.requested === null && !this.index) this.hold(false);
    if (this.held) this.strip?.show(t);
    this.time = t;
    const pad = !!pads().length;
    if (this.padMode !== pad) { this.padMode = pad; this.buttons(); }
    const wait = ready && party > 1 ? `${ready}/${party} ready` : '';
    if (this.count.textContent !== wait) this.count.textContent = wait;
    const quiet = !wait && !this.held && performance.now() > this.until;
    this.root.classList.toggle('quiet-film', quiet);
    if (quiet && !this.bar.matches(':focus-within')) return;
    const stamp = filmTime(t);
    if (stamp !== this.last) {
      this.elapsed.textContent = `${stamp} / ${filmTime(Math.ceil(this.total))}`;
      this.timeline.setAttribute('aria-valuetext',this.elapsed.textContent);
      this.last = stamp;
    }
    if (!this.dragging) this.timeline.value = String(t);
    this.trail.style.setProperty('--play', (t / Math.max(.01,this.total) * 100).toFixed(2)+'%');
  }
}
