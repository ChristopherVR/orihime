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
import { glyph, GLYPHS, SOLO, tiers, volumeSliders } from './panels.ts';
import { canFullscreen, fingersFirst, toggleFullscreen } from './touch.ts';
import { forgetVoyage, loadCampaign, loadText, saveCampaign, saveText } from './save.ts';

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
    const back = button('Back', 'main', () => this.go('main'));
    return [el('div', 'sheet', '', el('h2', '', title), what, back)];
  }
  /** A new voyage asks how hard, and warns if one is already under way. */
  private fresh(): Node[] {
    const old = loadCampaign();
    const pick = tiers(this.icons, (n) => {
      forgetVoyage();
      saveCampaign({ ...newCampaign(), difficulty: n });
      this.page = 'main';
      this.render();
      this.begin({ online: false });
    }, 1);
    // Nothing is chosen yet; the usual one is only where you start from
    pick.querySelectorAll('[aria-pressed]').forEach((b) => b.removeAttribute('aria-pressed'));
    return [el('header', 'ask', '', el('h2', '', 'A new voyage'), el('p', old ? 'warn' : '', old ? 'This replaces your current voyage: missions, ship upgrades and scenes start over. Your crew keep their gear and levels.' : 'How hard should it be? You can change this aboard ship.')),
      pick, button('Back', '', () => this.go('main'))];
  }

  private main(c: Campaign | null): Node[] {
    const card = el('div', 'dossier');
    const about = (id: HeroId) => {
      const h = HEROES[id];
      card.style.setProperty('--me', slotColor(HERO_IDS.indexOf(id)));
      card.replaceChildren(el('b', '', h.name), el('span', '', h.title), el('p', '', h.blurb), el('p', '', h.passive), el('p', '', `Special: ${h.special.toLowerCase()}.`));
    };
    const heroes = HERO_IDS.map((id, i) => {
      const b = el('button', 'hero', '', this.icons.hero(id, null, slotColor(i), 480, 675), el('b', '', HEROES[id].name));
      b.type = 'button';
      b.style.setProperty('--me', slotColor(i));
      b.setAttribute('aria-pressed', String(id === this.hero));
      b.onclick = () => {
        this.hero = id;
        about(id);
        sfx('ui_ok', 0.5);
        b.parentElement!.querySelectorAll('.hero').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      };
      return b;
    });
    about(this.hero);
    const next = c && MISSIONS.find((id) => !STAGES[id].hidden && unlocked(c, id) && !c.done.includes(id));
    const where = c && (c.done.includes(ACT_END) ? 'Act One complete' : next ? `Next: ${STAGES[next].title}` : '');
    const go = button(c ? 'Continue voyage' : 'Begin voyage', 'main big', () => (c ? this.begin({ online: false }) : this.go('fresh')));
    go.dataset.first = '';
    const small = (text: string, icon: string, run: () => void) => { const b = button('', 'quiet', run); b.append(glyph(icon), el('span', '', text)); return b; };
    return [
      el('header', 'logo', '', el('small', '', 'The voyage of the'), el('h1', '', 'Orihime'), el('em', '', 'Act One: The First Stitch')),
      el('div', 'deck', '',
        go, el('p', 'where', c ? `${where}. ${DIFFICULTIES[c.difficulty]!.name}${c.loop ? `, voyage ${c.loop + 1}` : ''}.` : SOLO ? 'The whole of Act One, saved in this browser.' : 'One to four players, on this screen, online, or both.'),
        ...(c ? [button('New voyage', '', () => this.go('fresh'))] : []),
        ...(SOLO ? [] : [el('div', 'line', '', button('Host online', '', () => (this.tell('Opening a channel…'), this.begin({ online: true, code: '' }))), this.code, button('Join', '', () => this.join()))]),
        el('div', 'line small', '', small('Controls', GLYPHS.controls, () => this.go('controls')), small('Settings', GLYPHS.settings, () => this.go('settings')), ...(canFullscreen() ? [button('Full screen', 'quiet', () => void toggleFullscreen())] : []))),
      el('section', 'muster', '', el('label', 'callsign', '', el('span', '', 'You sail as'), this.name), el('div', 'crew', '', ...heroes), card),
    ];
  }
}
