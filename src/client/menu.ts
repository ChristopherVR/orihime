import { DIFFICULTIES } from '../sim/difficulty.ts';
import { HEROES, HERO_IDS } from '../sim/items.ts';
import { ACT_END, MISSIONS, STAGES, unlocked } from '../sim/stages.ts';
import type { Campaign, HeroId } from '../sim/types.ts';
import { newCampaign } from '../sim/world.ts';
import { sfx, startAudio } from './audio.ts';
import { slotColor } from './colors.ts';
import { controlsPage } from './controls.ts';
import { button, el } from './dom.ts';
import { focusFirst, moveFocus, pressFocused } from './focus.ts';
import type { Icons } from './icons.ts';
import { padEdges, pads, stopListening } from './input.ts';
import { volumeSliders } from './panels.ts';
import { canFullscreen, fingersFirst, toggleFullscreen } from './touch.ts';
import { forgetVoyage, loadCampaign, loadText, saveCampaign, saveText } from './save.ts';

/** A copy published as a lone page has no game server behind it (see `build:artifact` in package.json). */
const ONLINE = import.meta.env.MODE !== 'artifact';

export type Mode = { online: false } | { online: true; code: string };

const ARROWS: Partial<Record<string, 'up' | 'down' | 'left' | 'right'>> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

/** Title screen: who you are, how hard, and with whom. */
export class Menu {
  private readonly root: HTMLElement;
  private readonly icons: Icons;
  private readonly start: (m: Mode) => void;
  private readonly note = el('p', 'note');
  private readonly name = el('input');
  private readonly code = el('input');
  private page: 'main' | 'settings' | 'controls' | 'fresh' = 'main';
  hero: HeroId;
  shown = true;

  constructor(root: HTMLElement, icons: Icons, start: (m: Mode) => void) {
    this.root = root;
    this.icons = icons;
    this.start = start;
    this.hero = HERO_IDS.find((h) => h === loadText('hero')) ?? 'kaito';
    Object.assign(this.name, { maxLength: 14, placeholder: 'Your name', value: loadText('name') });
    this.name.setAttribute('aria-label', 'Your name');
    Object.assign(this.code, { maxLength: 4, placeholder: 'Code', value: new URLSearchParams(location.search).get('room')?.slice(0, 4).toUpperCase() ?? '' });
    this.code.setAttribute('aria-label', 'Room code');
    this.note.setAttribute('role', 'status');
    root.addEventListener('focusin', () => sfx('ui_move', 0.25, 0, 60));
    root.addEventListener('pointerdown', () => startAudio());
    addEventListener('keydown', (e) => {
      if (!this.shown) return;
      const dir = ARROWS[e.code];
      const typing = e.target instanceof HTMLInputElement && (dir === 'left' || dir === 'right');
      if (dir && !typing) {
        e.preventDefault();
        moveFocus(this.root, dir);
      } else if (e.code === 'Escape' && this.page !== 'main') this.go('main');
      else if (e.code === 'Enter' && e.target === this.code) this.join();
    });
    this.render();
  }

  get playerName(): string {
    return this.name.value;
  }
  show(on: boolean, why = ''): void {
    this.shown = on;
    this.root.hidden = !on;
    this.note.textContent = why;
    if (on) this.go('main');
  }
  tell(why: string): void {
    this.note.textContent = why;
  }
  /** `taken`: this frame's presses already chose a new button on the controls page. */
  pads(taken: boolean): void {
    for (const p of pads()) {
      const e = padEdges(p.index);
      if (taken) continue;
      if (e.up) moveFocus(this.root, 'up');
      if (e.down) moveFocus(this.root, 'down');
      if (e.left) moveFocus(this.root, 'left');
      if (e.right) moveFocus(this.root, 'right');
      if (e.ok) (startAudio(), pressFocused());
      if (e.back && this.page !== 'main') this.go('main');
    }
  }

  private go(page: Menu['page']): void {
    stopListening();
    this.page = page;
    this.render();
    focusFirst(this.root);
  }
  private begin(m: Mode): void {
    saveText('name', this.name.value);
    saveText('hero', this.hero);
    startAudio();
    sfx('ui_ok', 0.8);
    this.start(m);
  }
  private join(): void {
    if (this.code.value.trim().length < 4) return this.tell('Type the four-letter room code first.');
    this.tell('Hailing the ship…');
    this.begin({ online: true, code: this.code.value });
  }

  private render(): void {
    const c = loadCampaign();
    const pages = { main: () => this.main(c), settings: () => this.sub('Settings', volumeSliders()), controls: () => this.sub('Controls', controlsPage(fingersFirst() ? 'touch' : 'keys')), fresh: () => this.fresh() };
    this.root.className = `menu ${this.page}`;
    this.root.replaceChildren(...pages[this.page](), this.note);
  }
  private sub(title: string, what: HTMLElement): Node[] {
    return [el('div', 'sheet', '', el('h2', '', title), what, button('Back', 'main', () => this.go('main')))];
  }
  /** A new voyage asks how hard, and warns if one is already under way. */
  private fresh(): Node[] {
    const old = loadCampaign();
    return [el('div', 'sheet', '', el('h2', '', 'A new voyage'), el('p', '', old ? 'This replaces your current voyage: missions, ship upgrades and scenes start over. Your crew keep their gear and levels.' : 'How hard should it be? You can change this aboard ship.'),
      el('div', 'tiers', '', ...DIFFICULTIES.map((d, n) => {
        const b = el('button', 'tier', '', el('b', '', d.name), el('p', '', d.blurb));
        b.type = 'button';
        if (n === 1) b.dataset.first = '';
        b.onclick = () => {
          forgetVoyage();
          saveCampaign({ ...newCampaign(), difficulty: n });
          this.page = 'main';
          this.render();
          this.begin({ online: false });
        };
        return b;
      })), button('Back', '', () => this.go('main')))];
  }

  private main(c: Campaign | null): Node[] {
    // Small screens have room for one description, so it is the chosen hero's.
    const pick = el('p', 'pick', HEROES[this.hero].blurb);
    const heroes = HERO_IDS.map((id, i) => {
      const b = el('button', 'hero', '', this.icons.hero(id, null, slotColor(i)), el('b', '', HEROES[id].name), el('small', '', HEROES[id].blurb));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(id === this.hero));
      b.onclick = () => {
        this.hero = id;
        sfx('ui_ok', 0.5);
        pick.textContent = HEROES[id].blurb;
        b.parentElement!.querySelectorAll('.hero').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      };
      return b;
    });
    const next = c && MISSIONS.find((id) => !STAGES[id].hidden && unlocked(c, id) && !c.done.includes(id));
    const where = c && (c.done.includes(ACT_END) ? 'Act One complete' : next ? `Next: ${STAGES[next].title}` : '');
    const go = button(c ? 'Continue voyage' : 'Begin voyage', 'main big', () => (c ? this.begin({ online: false }) : this.go('fresh')));
    go.dataset.first = '';
    return [
      el('header', 'logo', '', el('small', '', 'The voyage of the'), el('h1', '', 'Orihime'), el('em', '', 'Act One: The First Stitch')),
      el('div', 'crew', '', ...heroes),
      el('div', 'deck', '', pick,
        el('div', 'line', '', this.name, go, ...(c ? [button('New voyage', '', () => this.go('fresh'))] : [])),
        el('p', 'where', c ? `${where}. ${DIFFICULTIES[c.difficulty]!.name}${c.loop ? `, voyage ${c.loop + 1}` : ''}.` : ONLINE ? 'One to four players, on this screen, online, or both.' : 'Playing with friends online needs the full game. This copy is for one screen.'),
        el('div', 'line', '', ...(ONLINE ? [button('Host online', '', () => (this.tell('Opening a channel…'), this.begin({ online: true, code: '' }))), this.code, button('Join', '', () => this.join())] : []),
          button('Controls', 'quiet', () => this.go('controls')), button('Settings', 'quiet', () => this.go('settings')), ...(canFullscreen() ? [button('Full screen', 'quiet', () => void toggleFullscreen())] : []))),
    ];
  }
}
