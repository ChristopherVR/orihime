import { ArtBook } from './artBook.ts';
import { prepareCourt } from './three/rehearsal.ts';
import { edit } from '../story/edit.ts';
import { ARCHIVE_ORDER, FILMS, filmAct, filmTime, type FilmId } from '../story/films.ts';
import type { SceneId } from '../story/scenes.ts';
import { el, glyph } from './dom.ts';
import { sfx } from './audio.ts';

const stills = import.meta.glob<string>('./art/films/*.webp', { eager: true, query: '?url', import: 'default' });
const imageOf = (id: FilmId) => stills['./art/films/'+id+'.webp']!;
const playMark = 'M6 4l14 8-14 8z';
const two = (n: number) => String(n).padStart(2,'0');
const number = (id: FilmId) => two(ARCHIVE_ORDER.indexOf(id)+1);

/** Keep future locations, names, portraits and descriptions out of the menu until seen.
 * All saved voyages contribute their unlocked films to one archive. */
export class Archive {
  readonly root = el('section','film-archive');
  private readonly art = el('img');
  private readonly name = el('h2');
  private readonly chapter = el('div','reel-chapter');
  private readonly duration = el('time');
  private readonly chapterPlay = el('button','reel-visit','',glyph('M5 2l14 10L5 22Z'),el('span','','Play chapter'));
  private readonly play = el('button','play-reel','',glyph(playMark),el('b','','Play film'),this.duration);
  private readonly entries = new Map<FilmId,HTMLButtonElement>();
  book?: ArtBook;
  private selected: FilmId = 'saturn';

  constructor(seen: SceneId[], run: (id: FilmId)=>void, close: ()=>void, visit:(id:FilmId)=>void, resume?:FilmId) {
    const available = new Set<SceneId>(['saturn', ...seen]);
    const ids = ARCHIVE_ORDER.filter(id => available.has(id));
    const back = el('button','reel-back','',glyph('M20 12H4 M10 6l-6 6 6 6'),el('span','','Back'));
    back.onclick = close;
    const title = el('header','', '', back, el('h2','','Film archive'),
      el('span','reel-count','',el('b','',two(ids.length)),el('span','',' / '+ARCHIVE_ORDER.length)));
    const open = el('button','open-book','',glyph('M12 6C8 4 5 4 2 5v14c3-1 6-1 10 1 4-2 7-2 10-1V5c-3-1-6-1-10 1v14'),el('span','','Art book'));
    open.title='Art book';
    open.setAttribute('aria-label',open.title);
    open.onclick=()=>{
      this.book=new ArtBook(ids,this.selected,()=>{
        this.book?.root.remove();
        this.book=undefined;
        this.root.classList.remove('browsing');
        open.focus({focusVisible:true});
      });
      this.root.classList.add('browsing');
      this.root.append(this.book.root);
      this.book.focus();
    };
    title.append(open);
    this.art.alt = '';
    this.art.draggable = false;
    const image = el('div','reel-art','', this.art);
    const poster = el('div','reel-poster','',image, el('div','reel-subject','',this.chapter,this.name,this.play));
    if (seen.includes('forgeOut')) {
      this.chapterPlay.onclick=()=>visit(this.selected);
      poster.append(this.chapterPlay);
    }
    const list = el('div','reel-list');
    list.setAttribute('aria-label','Unlocked films');
    list.setAttribute('role','group');
    this.play.onclick = () => {
      sfx('ui_ok',.55);
      run(this.selected);
    };
    let group: HTMLElement | undefined;
    for (const id of ids) {
      const act = filmAct(id);
      if (!group || group.dataset.act !== act.label) {
        const heading = el('h3','reel-act','',el('b','',act.label),el('i'),el('span','',act.title));
        group = el('section','reel-group','',heading);
        group.dataset.act = act.label;
        group.setAttribute('aria-label', act.label + ' · ' + act.title);
        list.append(group);
      }
      const thumb = el('img');
      thumb.src = imageOf(id);
      thumb.alt = '';
      thumb.loading = 'lazy';
      thumb.draggable = false;
      const [place, name] = FILMS[id];
      const b = el('button','reel-entry','',thumb, el('span','', '',el('small','', number(id)+'   /   '+place),el('b','',name)),glyph(playMark));
      b.dataset.film = id;
      b.title = name;
      b.onclick = () => {
        if (this.selected === id) this.play.click();
        else this.select(id);
      };
      b.addEventListener('focus', () => {
        // A mouse or thumb previews on the first click, even on focus-on-down browsers.
        if (b.matches(':focus-visible')) this.select(id);
      });
      this.entries.set(id,b);
      group.append(b);
    }
    this.root.append(title, poster, list);
    const latest = seen.findLast(id => this.entries.has(id as FilmId)) as FilmId | undefined;
    this.select(resume && this.entries.has(resume) ? resume : latest ?? 'saturn');
    this.entries.get(this.selected)!.dataset.first = '';
  }
  private select(id: FilmId): void {
    if (this.selected === id && this.name.textContent) return;
    this.selected = id;
    if(id==='forgeOut')prepareCourt();
    const [place, name] = FILMS[id];
    this.chapterPlay.hidden = place !== 'Nightforge';
    this.art.src = imageOf(id);
    this.name.textContent = name;
    this.chapter.replaceChildren(el('span','',filmAct(id).label),el('i'), el('b','',number(id)),el('span','',place));
    this.duration.textContent = filmTime(Math.ceil(edit(id).total));
    for (const [k, b] of this.entries) b.setAttribute('aria-pressed', String(k === id));
  }
  step(dir: number): void {
    const list = [...this.entries.keys()];
    const id = list[(list.indexOf(this.selected) + dir + list.length) % list.length]!;
    this.select(id);
    this.focus();
  }
  focus(): void {
    const entry = this.entries.get(this.selected)!;
    entry.focus({focusVisible:true, preventScroll:true});
    entry.scrollIntoView({block:'nearest'});
  }
}
