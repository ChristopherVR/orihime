import { FILMS, filmTime, type FilmId } from '../story/films.ts';
import { programme } from '../story/replay.ts';
import { el, glyph } from './dom.ts';
import type { padEdges } from './input.ts';
import './sceneIndex.css';

const stills = import.meta.glob<string>('./art/programme/*.webp', { eager: true, query: '?url', import: 'default' });
const numeral = (n: number) => String(n).padStart(2,'0');

function choice(cls: string, press: () => void): HTMLButtonElement {
  const b = el('button',cls);
  b.type = 'button';
  b.onclick = press;
  return b;
}

/** Only the preview changes as the viewer explores. Until a selection is
 * confirmed, both the live scene and its audio stay at the original frame. */
export class SceneIndex {
  private readonly list = el('div','scene-list');
  private readonly preview = el('div','scene-frame');
  private readonly serial = el('span');
  private readonly name = el('h3');
  private readonly time = el('time');
  private readonly entries: HTMLButtonElement[] = [];
  private readonly close: HTMLButtonElement;
  private readonly accept: HTMLButtonElement;
  readonly root: HTMLElement;
  private focus = -1;
  private readonly choose: (at?: number) => void;
  private readonly id: FilmId;

  constructor(id: FilmId, time: number, held: boolean, choose: (at?: number) => void) {
    this.id = id;
    this.choose = choose;
    const [chapter,title] = FILMS[id];
    const scenes = programme[id]!;
    const at = Math.max(0,scenes.findLastIndex(([from])=>from <= time));
    const head = el('header','','', el('small','',chapter,el('i'),el('b','','Scenes')),el('h2','',title));
    this.close = choice('scene-close', () => choose());
    this.close.setAttribute('aria-label','Close scenes');
    this.close.append(glyph('M5 5l14 14 M19 5L5 19'));
    this.accept = choice('scene-confirm', () => this.play());
    this.accept.append(glyph('M6 4l14 8-14 8z'),el('span','',held ? 'Go to scene' : 'Play from here'));
    const desc = el('div','scene-description','',el('small','','',this.serial,el('i'),this.time),this.name);
    this.root = el('section','scene-index','',head,this.list,el('div','scene-panel','',this.preview,
      el('footer','','',desc,this.accept)),this.close);
    this.root.setAttribute('role','dialog');
    this.root.setAttribute('aria-modal','true');
    this.root.setAttribute('aria-label',title+' scenes');
    scenes.forEach(([from,,title],i) => {
      const row = choice('scene-choice', () => choose(from));
      row.append(el('small','',numeral(i+1)),el('span','',title),el('time','',filmTime(from)));
      if (i === at) row.setAttribute('aria-current','time');
      row.onfocus = () => this.select(i);
      row.onpointermove = e => {
        if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && i !== this.focus)
          row.focus({ preventScroll:true });
      };
      this.entries.push(row);
      this.list.append(row);
    });
    this.select(at);
  }

  show(root: HTMLElement): void {
    root.append(this.root);
    this.row.focus({preventScroll:true});
    this.row.scrollIntoView({block:'center'});
  }
  private get row(): HTMLButtonElement { return this.entries[this.focus]!; }
  private select(i: number): void {
    if (this.focus === i) return;
    if (this.focus >= 0) {
      this.row.tabIndex = -1;
      this.row.classList.remove('selected');
    }
    this.focus = i;
    this.row.tabIndex = 0;
    this.row.classList.add('selected');
    const [from,,title] = programme[this.id]![i]!;
    this.name.textContent = title;
    this.serial.textContent = 'Scene '+numeral(i+1)+' / '+numeral(this.entries.length);
    this.time.textContent = filmTime(from);
    const img = el('img');
    img.alt = '';
    img.src = stills[`./art/programme/${this.id}-${i}.webp`]!;
    // Keep the previous frame until the requested still is decoded.
    void img.decode().then(()=>{
      if (this.focus === i) this.preview.replaceChildren(img);
    }).catch(()=>{ if (this.focus === i) this.preview.replaceChildren(); });
  }
  private play(): void { this.row.click(); }
  private step(n: number): void {
    this.entries[Math.max(0,Math.min(this.entries.length-1,this.focus+n))]!.focus({preventScroll:true});
    this.row.scrollIntoView({block:'nearest'});
  }
  key(e: KeyboardEvent): void {
    e.preventDefault();
    if (e.code === 'Escape' || e.code === 'KeyS') this.choose();
    else if (e.code === 'Tab') {
      const ring = [this.row,this.accept,this.close];
      const i = ring.findIndex(b=>b === document.activeElement);
      ring[(i + (e.shiftKey ? 2 : 1)) % 3]!.focus();
    } else if (e.code === 'Enter' || e.code === 'Space') {
      if (document.activeElement === this.close) this.choose();
      else this.play();
    } else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') this.step(-1);
    else if (e.code === 'ArrowDown' || e.code === 'ArrowRight') this.step(1);
    else if (e.code === 'PageDown') this.step(5);
    else if (e.code === 'PageUp') this.step(-5);
    else if (e.code === 'Home') this.step(-this.focus);
    else if (e.code === 'End') this.step(this.entries.length);
  }
  pad(e: ReturnType<typeof padEdges>): void {
    if (e.back || e.menu) this.choose();
    else if (e.ok) this.play();
    else if (e.down || e.right) this.step(1);
    else if (e.up || e.left) this.step(-1);
    else if (e.prev || e.next) this.step(e.prev ? -5 : 5);
  }
}
