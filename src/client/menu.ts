import { isRoomCode, ROOM_LENGTH } from '../net/protocol.ts';
import { animateChapter } from './chapterArt.ts';
import { chapterMenu } from './chapterMenu.ts';
import type { ChapterChoice, ChapterStart } from './chapter.ts';
import { ACTS, currentAct } from '../story/acts.ts';
import { voyageSetup, type Departure, type Setup } from './voyage.ts';
import { unlockedReels, type FilmId } from '../story/films.ts';
import { COURSES } from '../sim/drills.ts';
import { Academy, type Entry } from './academy.ts';
import { Archive } from './archive.ts';
import { DIFFICULTIES } from '../sim/difficulty.ts';
import { destination, voyageList } from './voyageList.ts';
import type { Campaign, HeroId } from '../sim/types.ts';
import { newCampaign } from '../sim/world.ts';
import { sfx, startAudio } from './audio.ts';
import { controlsPage } from './controls.ts';
import { button, el, glyph, masthead } from './dom.ts';
import { focusFirst, moveFocus, pressFocused } from './focus.ts';
import type { OfficerFile } from './officerFile.ts';
import { Formation, LastStar } from './formation.ts';
import type { Icons } from './icons.ts';
import { padEdges, pads, stopListening } from './input.ts';
import { GLYPHS, tiers } from './panels.ts';
import { LOCAL_ONLY } from './session.ts';
import { settingsPage, switchTab } from './settings.ts';
import { canFullscreen, fingersFirst, toggleFullscreen } from './touch.ts';
import { loadText, readOfficer, saveCampaign, saveText, selectVoyage, startVoyage, voyages, type Voyage } from './save.ts';

export type Mode = { online: false; training?: Entry; chapter?: ChapterChoice & {point:ChapterStart} } | { online: true; code: string; difficulty: number };

const ARROWS: Partial<Record<string, 'up' | 'down' | 'left' | 'right'>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** The active log sets the title. All departure choices live one screen in. */
export class Menu {
  private readonly root: HTMLElement;
  private readonly icons: Icons;
  private readonly officers: OfficerFile;
  private readonly start: (m: Mode) => void;
  private readonly replay: (id: FilmId) => void;
  private archive?: Archive;
  academy?: Academy;
  controls?: ReturnType<typeof controlsPage>;
  private selectingPad?: `pad${0|1|2|3}`;
  private exercise?: Entry;
  private formation?: Formation;
  private rim?: LastStar;
  private readonly forge = el('div', 'key-art title-forge');
  private act = currentAct(null);
  private kind: Setup = 'new';
  private preview?: Voyage;
  private readonly note = el('p', 'note');
  playerName = '';
  private readonly code = el('input');
  private readonly choice: ChapterChoice;
  private returnFilm?: FilmId;
  private page: 'main' | 'chapter' | 'simulator' | 'archive' | 'logs' | 'settings' | 'controls' | 'difficulty' | 'voyage' = 'main';
  private preferences: ReturnType<typeof settingsPage> | null = null;
  hero: HeroId;
  shown = true;

  constructor(root: HTMLElement, icons: Icons, officers: OfficerFile, start: (m: Mode) => void, replay: (id: FilmId) => void) {
    this.root = root;
    this.icons = icons;
    this.officers = officers;
    this.start = start;
    this.replay = replay;
    this.forge.setAttribute('aria-hidden','true');
    this.hero = readOfficer().hero;
    this.choice={hero:this.hero,difficulty:1};
    const params = new URLSearchParams(location.search);
    const invite = LOCAL_ONLY ? null : new URLSearchParams(location.hash.slice(1)).get('room') ?? params.get('room');
    if (!invite && params.get('chapter')==='nightforge') this.page='chapter';
    if (invite !== null) {
      this.kind = 'online';
      this.page = 'voyage';
    }
    Object.assign(this.code, {
      maxLength: ROOM_LENGTH,
      placeholder: 'Code',
      title: 'Room code',
      spellcheck: false,
      autocapitalize: 'characters',
      value: invite?.length === ROOM_LENGTH ? invite.toUpperCase() : '',
    });
    this.code.addEventListener('input', () => {
      this.code.value = this.code.value.toUpperCase().replace(/[^A-Z]/g, '');
      this.tell('');
    });
    this.code.setAttribute('aria-label', 'Room code');
    // Following an invitation in a tab already at the title does not reload it.
    if (!LOCAL_ONLY) addEventListener('hashchange', () => {
      const room = new URLSearchParams(location.hash.slice(1)).get('room')?.toUpperCase();
      if (root.hidden || !room || !isRoomCode(room)) return;
      this.code.value = room;
      this.setup('online');
    });
    this.note.setAttribute('role', 'status');
    root.addEventListener('focusin', () => sfx('ui_move', 0.25, 0, 60));
    root.addEventListener('pointerdown', () => startAudio());
    root.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'Space') startAudio();
    });
    addEventListener('keydown', (e) => {
      if (!this.shown || this.officers.open) return;
      if (this.page==='voyage' && e.code==='KeyI' && !e.ctrlKey && !e.altKey && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        return this.root.querySelector<HTMLButtonElement>('.inspect')?.click();
      }
      if (this.archive?.book?.key(e)) return;
      if (this.archive && !this.archive.book && e.code==='KeyX' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        this.root.querySelector<HTMLButtonElement>('.open-book')?.click();
        return;
      }
      const dir = ARROWS[e.code];
      const typing = e.target instanceof HTMLInputElement && (dir === 'left' || dir === 'right');
      if (this.academy && (e.code === 'PageUp' || e.code === 'PageDown')) {
        e.preventDefault();
        this.academy.step(e.code === 'PageUp' ? -1 : 1);
      } else if (this.archive && (e.code === 'PageUp' || e.code === 'PageDown')) {
        e.preventDefault();
        this.archive.step(e.code === 'PageUp' ? -1 : 1);
      } else if(this.page==='settings' && (e.code==='PageUp'||e.code==='PageDown')){
        e.preventDefault();
        switchTab(this.root,e.code==='PageUp'?-1:1);
      } else if (dir && !typing) {
        e.preventDefault();
        moveFocus(this.root, dir);
      } else if (e.code === 'Escape' && this.page !== 'main') this.back();
    });
    this.render();
    if (this.inChapter || this.page === 'voyage') focusFirst(root);
    else root.querySelector<HTMLElement>('.sail')?.focus({preventScroll:true, focusVisible:false});
  }

  get inChapter() { return this.page==='chapter'; }
  get theme() { return this.inChapter ? ACTS[1].theme : this.act.theme; }

  show(on: boolean, why = ''): void {
    this.shown = on;
    this.root.hidden = !on;
    this.note.textContent = why;
    if (!on) {
      this.academy?.dispose();
      this.academy = undefined;
      this.controls?.dispose();
      this.controls = undefined;
    }
    if (on && this.inChapter) focusFirst(this.root);
    else if (on && this.archive && !why) this.archive.focus();
    else if (on) { this.go('main'); this.tell(why); }
  }
  tell(why: string): void {
    this.note.textContent = why;
  }
  animate(t: number): void {
    if (this.inChapter || (this.page === 'main' && this.act === ACTS[1])) animateChapter(this.root, t);
    else if (this.page === 'main') {
      if (this.act === ACTS[2]) this.rim?.frame(t);
      else this.formation?.frame(t);
    }
  }
  /** `taken`: this frame's presses already chose a new button on the controls page. */
  pads(taken: boolean, dt: number): void {
    for (const p of pads()) {
      const e = padEdges(p.index);
      if (taken) continue;
      if (this.archive?.book) {
        this.archive.book.pad(e,dt);
        continue;
      }
      if (e.alt && this.archive) {
        this.root.querySelector<HTMLButtonElement>('.open-book')?.click();
        continue;
      }
      if(e.alt && this.page==='voyage') this.root.querySelector<HTMLButtonElement>('.inspect')?.click();
      if (e.up) moveFocus(this.root, 'up');
      if (e.down) moveFocus(this.root, 'down');
      if (e.left) moveFocus(this.root, 'left');
      if (e.right) moveFocus(this.root, 'right');
      if (this.academy) {
        if (e.next || e.prev) this.academy.step(e.prev ? -1 : 1);
        if (Math.hypot(e.lookX,e.lookY) > .19) this.academy.turn(-e.lookX*dt*3,e.lookY*dt*1.6);
      }
      if(this.archive && (e.next || e.prev)) this.archive.step(e.prev ? -1 : 1);
      if(this.page==='settings' && (e.next || e.prev))switchTab(this.root,e.prev?-1:1);
      if (e.ok) {
        this.selectingPad = ('pad'+p.index) as typeof this.selectingPad;
        startAudio();
        pressFocused();
        this.selectingPad = undefined;
      }
      if (e.back && this.page !== 'main') this.back();
    }
  }

  private back(): void {
    const previous = this.page;
    if (previous === 'voyage' && this.preview) {
      const id = this.preview.id;
      this.preview = undefined;
      this.go('logs');
      this.root.querySelector<HTMLElement>(`[data-log="${id}"]`)?.focus({ focusVisible: true });
    } else if (previous==='chapter') {
      if (this.returnFilm) {
        this.go('archive');
        this.archive?.focus();
        this.returnFilm=undefined;
      } else {
        history.replaceState(null,'',location.pathname);
        this.go('main');
      }
    } else if (previous === 'controls' || previous === 'difficulty') {
      this.go('settings');
      this.root.querySelector<HTMLElement>(`[data-k="open-${previous}"]`)?.focus({ focusVisible: true });
    } else {
      if (previous === 'voyage' && this.kind === 'online' && (location.search || location.hash))
        history.replaceState(null, '', location.pathname);
      this.go('main');
      if (previous === 'voyage') this.root.querySelector<HTMLElement>('.deck .' + this.kind)?.focus({ focusVisible: true });
      if (previous === 'logs') this.root.querySelector<HTMLElement>('.deck .logs')?.focus({ focusVisible: true });
      if (previous === 'simulator') this.root.querySelector<HTMLElement>('.deck .drills')?.focus({ focusVisible: true });
      if (previous === 'archive') this.root.querySelector<HTMLElement>('.utilities .films')?.focus({ focusVisible: true });
      if (previous === 'settings') this.root.querySelector<HTMLElement>('.utilities [data-k="settings"]')?.focus({ focusVisible: true });
    }
  }
  get startingDifficulty(): number {
    const n = Number.parseInt(loadText('difficulty'));
    return DIFFICULTIES[n] ? n : 1;
  }
  courses(entry: Entry = { hero:this.hero, course:COURSES[0]! }): void {
    this.exercise = entry;
    this.go('simulator');
  }
  private go(page: Menu['page']): void {
    stopListening();
    this.tell('');
    this.page = page;
    this.render();
    focusFirst(this.root);
  }
  private setup(kind: Setup, preview?: Voyage): void {
    this.kind = kind;
    this.preview = preview;
    this.go('voyage');
  }

  private depart(choice: Departure, log: Voyage | undefined, join: boolean): void {
    const { officer, difficulty } = choice;
    const code = join ? this.code.value.trim().toUpperCase() : '';
    if (join && !isRoomCode(code)) {
      this.code.focus();
      return this.tell('Enter the six-letter code from your host.');
    }
    if (this.kind === 'new') startVoyage({ ...newCampaign(), difficulty }, officer);
    if (this.kind === 'resume' && (!log || !selectVoyage(log.id, choice))) {
      this.go('main');
      return this.tell('This voyage is no longer on this device.');
    }
    this.preview = undefined;
    this.hero = officer.hero;
    this.playerName = officer.name;
    saveText('name', officer.name);
    saveText('hero', officer.hero);
    startAudio();
    sfx('ui_ok', .8);
    if (this.kind === 'online') {
      this.tell(join ? 'Hailing the ship…' : 'Opening a channel…');
      this.start({ online: true, code, difficulty });
    } else this.start({ online: false });
  }

  private render(): void {
    this.preferences?.dispose();
    this.preferences = null;
    this.archive = undefined;
    this.academy?.dispose();
    this.academy = undefined;
    this.controls?.dispose();
    this.controls = undefined;
    const list = voyages();
    const active = list[0];
    const c = active?.campaign ?? null;
    const log = this.kind === 'new' ? undefined : this.preview ?? active;
    const officer = active?.officer ?? readOfficer();
    this.hero = officer.hero;
    this.playerName = officer.name;
    this.act = currentAct(this.page === 'voyage' ? log?.campaign ?? null : c);
    const pages = {
      main: () => this.main(c, list.length > 1),
      simulator: () => [(this.academy = new Academy(this.icons, this.exercise!, () => this.back(), (training) => {
        sfx('ui_ok',.8);
        this.start({ online:false, training });
      })).root],
      archive: () => [(this.archive = new Archive(list.toReversed().flatMap(v => unlockedReels(v.campaign)), this.replay, () => this.back(),film=>{
        this.returnFilm=film;
        this.choice.hero=this.hero;
        this.go('chapter');
      },this.returnFilm)).root],
      chapter: () => [chapterMenu(this.icons,this.choice,
        point=>this.start({online:false,chapter:{...this.choice,point}}),
        ()=>this.replay('forgeOut'),()=>this.back(),!!this.returnFilm)],
      settings: () =>
        this.sub(
          'Settings',
          (this.preferences = settingsPage(c?.difficulty ?? this.startingDifficulty, (page) => this.go(page))),
        ),
      difficulty: () => this.difficulty(c),
      controls: () => this.sub('Controls', (this.controls=controlsPage(this.selectingPad ?? (fingersFirst() ? 'touch' : 'keys'),this.hero)).root),
      voyage: () => [voyageSetup(this.icons, this.officers, {
        kind: this.kind, campaign: log?.campaign ?? null, hasSave: !!active,
        officer: log?.officer ?? officer, difficulty: log?.campaign.difficulty ?? this.startingDifficulty,
        code: this.code, back: () => this.back(), depart: (choice,join) => this.depart(choice,log,join),
      })],
      logs: () => [voyageList(list, () => this.back(), id => this.setup('resume', list.find(v => v.id === id)))],
    };
    this.root.className = `menu ${this.page}`;
    this.root.dataset.act = this.act.label;
    const sky = this.act === ACTS[1] ? this.forge : this.act === ACTS[2]
      ? (this.rim ??= new LastStar()).canvas : (this.formation ??= new Formation()).canvas;
    this.root.replaceChildren(sky, ...pages[this.page](), this.note);
    this.root.scrollTop = 0;
  }
  private sub(title: string, what: HTMLElement): Node[] {
    const back = button('Back', 'return', () => this.back());
    const first = what.querySelector<HTMLElement>('[data-first]')??what.querySelector<HTMLElement>('input, [aria-pressed=true]');
    if (first) first.dataset.first = '';
    return [el('div', 'sheet', '', el('header', '', '', el('h2', '', title), back), what)];
  }
  private difficulty(c: Campaign | null): Node[] {
    const pick = tiers((n) => {
      if (c) saveCampaign({ ...c, difficulty: n });
      else saveText('difficulty', String(n));
      this.back();
    }, c?.difficulty ?? this.startingDifficulty);
    return [
      el(
        'header',
        'ask',
        '',
        el('small', 'kicker', 'Settings'),
        el('h2', '', 'Difficulty'),
        el('p', '', c ? 'Applies to your saved voyage the next time you set sail.' : 'Choose the starting difficulty for your next voyage.'),
      ),
      pick,
      button('Back', 'return', () => this.back()),
    ];
  }

  private main(c: Campaign | null, multiple: boolean): Node[] {
    const option = (text: string, icon: string, run: () => void, cls = '') => {
      const b = button('', cls, run);
      b.append(glyph(icon), el('span', '', text));
      return b;
    };
    const go = option(
      c ? 'Continue voyage' : 'New voyage',
      'M6 4l14 8-14 8z',
      () => this.setup(c ? 'resume' : 'new'),
      c ? 'sail resume' : 'sail new',
    );
    go.dataset.first = '';
    const line = el('p', 'where');
    if (c) {
      const rank = DIFFICULTIES[c.difficulty]!.name + (c.loop ? ' · Voyage ' + (c.loop + 1) : '');
      line.append(el('span', 'save-info', '', el('span', '', destination(c)), el('span', '', rank)));
    } else line.textContent = LOCAL_ONLY ? 'Progress saves on this device' : '1–4 players   /   Local & online co-op';
    const nav = el('nav', 'deck', '', go, line);
    nav.setAttribute('aria-label', 'Voyage');
    if (c && multiple) {
      const logs = el('button','logs','',glyph('M3 5h7l2 2h9v12H3z M6 11h11 M6 15h8'),el('span','','Saves'));
      logs.setAttribute('aria-label','Saved voyages');
      logs.title='Saved voyages';
      logs.onclick=()=>this.go('logs');
      line.classList.add('has-logs');
      line.append(logs);
    }
    if (c) nav.append(option('New voyage', 'M12 3v18 M3 12h18', () => this.setup('new'), 'new'));
    if (!LOCAL_ONLY) nav.append(option('Online co-op', 'M8.5 4.5a8.5 8.5 0 1 0 7 0 M7 15a5.5 5.5 0 1 1 10 0 M12 14l-2 6h4z M12 11h.01', () => this.setup('online'), 'online'));
    nav.append(option('Simulator', 'M2 12h5 M17 12h5 M12 2v5 M12 17v5 M12 4a8 8 0 1 0 .01 0 M12 10l2 2-2 2-2-2z', () => this.courses(), 'drills'));
    const utilities = el(
      'div',
      'utilities',
      '',
      option('Film archive', 'M3 4h18v16H3z M3 8h18 M6 4l3 4 M12 4l3 4 M10 11l5 3-5 3z',
        () => this.go('archive'), 'films'),
      option('Settings', GLYPHS.settings, () => this.go('settings')),
    );
    (utilities.lastElementChild as HTMLElement).dataset.k = 'settings';
    if (canFullscreen()) {
      const full = option('Full screen', 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5', () => void toggleFullscreen(), 'full-screen');
      full.setAttribute('aria-label', (full.title = 'Full screen'));
      utilities.append(full);
    }
    return [masthead(this.act), nav, utilities];
  }
}
