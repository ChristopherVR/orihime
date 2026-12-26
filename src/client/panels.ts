import { STAGES, type TrackId } from '../sim/stages.ts';
import { DIFFICULTIES } from '../sim/difficulty.ts';
import {
  AFFIXES, BAG_SIZE, HEROES, MAX_PART, MAX_PLUS, MAX_STAT, RARITY, SHIP_PARTS, WORN, affixValue, baseOf, derive, fits, levelCost, levelOf, partCost,
  salvageValue, upgradeCost, type Bag, type Derived, type Item, type WornSlot,
} from '../sim/items.ts';
import { ERRANDS, ERRAND_IDS, FEATURES, isOpen, isPaid, isRipe, isUnlocked, type ErrandId, type Feature } from '../sim/errands.ts';
import { castOf } from '../story/cast.ts';
import type { Player, ShipPart, Stat } from '../sim/types.ts';
import { nearLamp, type Action } from '../sim/world.ts';
import { setVolumes, sfx, volumes, type Volumes } from './audio.ts';
import { codesOf } from './bindings.ts';
import { RARITY_COLORS, slotColor } from './colors.ts';
import { controlsPage } from './controls.ts';
import { button, el } from './dom.ts';
import { focusFirst, moveFocus, pressFocused } from './focus.ts';
import type { Icons } from './icons.ts';
import { setUiOpen, stopListening, type padEdges } from './input.ts';
import type { StarChart } from './starchart.ts';
import type { Session, View } from './session.ts';
import { wantsWord } from './talk.ts';
import { canFullscreen, toggleFullscreen } from './touch.ts';

export type Tab = 'gear' | 'training' | 'workshop' | 'chart' | 'journal' | 'trials' | 'jukebox' | 'settings' | 'controls';
const TABS: [Tab, string][] = [
  ['gear', 'Loadout'], ['training', 'Training'], ['workshop', 'Workshop'], ['chart', 'Star chart'], ['journal', 'Journal'], ['trials', 'Difficulty'], ['jukebox', 'Jukebox'], ['settings', 'Settings'], ['controls', 'Controls'],
];
const SLOT_NAMES: Record<WornSlot, string> = { weapon: 'Blade', sidearm: 'Sidearm', suit: 'Suit', module1: 'Module', module2: 'Module' };
const STATS: Record<Stat, [string, string]> = {
  vigor: ['Vigor', '+11 health'], grit: ['Grit', '+6 stamina'], edge: ['Edge', '+7% melee damage'], aim: ['Aim', '+7% gun damage'],
};
export const TRACKS: [TrackId, string, string][] = [
  ['club1', 'Zero Gravity Lounge', 'Club'], ['club2', 'Airlock at Midnight', 'Club'], ['club3', 'Neon Bulkhead', 'Club'],
  ['skirmish', 'Rifles on the Ridge', 'Battle'], ['swarm', 'Too Many Lights', 'Battle'], ['pursuit', 'Open Throttle', 'Battle'],
  ['theme', 'The Voyage of the Orihime', 'Orchestra'], ['duel', 'Vane\'s Lesson', 'Orchestra'], ['finale', 'The First Stitch', 'Orchestra'],
];
/** Drawn with a needle: one line each, for tabs and touch buttons. */
export const GLYPHS: Record<Tab, string> = {
  gear: 'M5 19 L16 8 M14 5l5 5 M16 8l3-3 M5 14l5 5 M4 20l2-2', training: 'M4 20V13 M9.3 20V9 M14.7 20V12 M20 20V4 M16.5 7.5 20 4l3.5 3.5', workshop: 'M3 14h15l4-3-2 6H6z M8 14V9h5v5 M10.5 9V5',
  journal: 'M5 4h11l3 3v13H5z M9 9h6 M9 13h6 M9 17h3 M16 4v3h3',
  chart: 'M4 18c3-9 6 2 9-5s4-6 7-8 M4 18h.01 M13 13h.01 M20 5h.01 M12 3a9 9 0 0 0-9 9 M12 21a9 9 0 0 0 9-9', trials: 'M12 3l8 4v5c0 5-3.5 7.5-8 9-4.500-1.500-8-4-8-9V7z M12 8v5 M12 16h.01', jukebox: 'M9 18V6l10-2v12 M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z M19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
  settings: 'M4 7h9 M17 7h3 M15 5v4 M4 12h3 M11 12h9 M9 10v4 M4 17h10 M18 17h2 M16 15v4', controls: 'M7 8h10a5 5 0 0 1 4.800 6.500c-.8 2.700-3.300 2.700-4.600.5H6.800c-1.300 2.200-3.800 2.200-4.600-.5A5 5 0 0 1 7 8z M8 10v3 M6.500 11.500h3 M16 11h.01 M18 13h.01',
};
export function glyph(d: string): SVGElement {
  const e = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'glyph' });
  e.append(svg('path', { d }));
  return e;
}
const cores = (n: number) => `${n} ${n === 1 ? 'core' : 'cores'}`;
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** The numbers a change of gear moves, and how to print them. */
const SHOWN: [keyof Derived, string, (v: number) => string][] = [
  ['maxHp', 'Health', String], ['maxStamina', 'Stamina', String], ['melee', 'Melee', pct], ['gun', 'Gun', pct], ['armor', 'Damage resisted', pct], ['crit', 'Critical chance', pct],
  ['speed', 'Speed', (v) => String(Math.round(v))], ['poise', 'Balance damage', pct], ['heal', 'Repair strength', pct], ['meter', 'Special charge', pct],
];

export function volumeSliders(): HTMLElement {
  const names: [keyof Volumes, string][] = [['master', 'Everything'], ['music', 'Music'], ['effects', 'Effects'], ['voice', 'Voices']];
  return el('div', 'sliders', '', ...names.map(([k, name]) => {
    const r = el('input');
    Object.assign(r, { type: 'range', min: '0', max: '100', value: String(Math.round(volumes[k] * 100)) });
    r.dataset.k = `vol-${k}`;
    const out = el('output', '', `${r.value}%`);
    r.oninput = () => {
      setVolumes({ [k]: Number(r.value) / 100 });
      out.textContent = `${r.value}%`;
    };
    return el('label', '', '', el('span', '', name), r, out);
  }));
}

/** Builds that run as one page with no server behind them: nothing online to offer, and usually no second player. */
export const SOLO = ['phone', 'artifact'].includes(import.meta.env.MODE);

export interface PanelHost {
  session: Session;
  icons: Icons;
  leave: () => void;
  jukebox: (t: TrackId) => void;
  playing: () => TrackId | null;
}

/** Everything that opens over the game: gear, levels, ship, chart, difficulty, music, settings. */
export class Panels {
  private readonly root = el('div', 'panel');
  private readonly body = el('div', 'body');
  private readonly tabs = el('nav', 'tabs');
  private readonly purse = el('div', 'purse');
  private readonly host: HTMLElement;
  private game: PanelHost | null = null;
  private pid = 0;
  private tab: Tab = 'gear';
  private view: View | null = null;
  private drawn = '';
  private picked = 0;
  private fresh = false;
  private readonly stars: StarChart;
  /** Kept between redraws, so one cannot interrupt choosing a key. */
  private controls: HTMLElement | null = null;
  isOpen = false;

  constructor(host: HTMLElement, stars: StarChart) {
    this.host = host;
    this.stars = stars;
    const close = button('Close', 'close', () => this.close());
    this.root.append(el('header', '', '', this.purse, close), this.body, this.tabs);
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Ship menu');
    host.append(this.root);
    this.root.addEventListener('focusin', () => sfx('ui_move', 0.25, 0, 60));
    addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      const dir = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' } as const)[e.code as 'KeyW'];
      if (dir) {
        e.preventDefault();
        moveFocus(this.root, dir);
      } else if (e.code === 'KeyE') this.turn(1);
      else if (e.code === 'KeyQ') this.turn(-1);
      // Menus keep their own keys, wherever the loadout key has been moved to.
      else if (e.code === 'Escape' || (!e.shiftKey && e.code !== 'Space' && [...codesOf('keys', 'bag'), ...codesOf('keys2', 'bag')].includes(e.code))) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.close();
      }
    }, true);
  }

  get owner(): number {
    return this.pid;
  }

  open(game: PanelHost, view: View, pid: number, tab: Tab): void {
    this.game = game;
    this.view = view;
    this.pid = pid;
    this.tab = tab;
    this.picked = game.session.bags.get(pid)?.worn.weapon ?? 0;
    this.stars.course = null;
    this.fresh = true;
    this.isOpen = true;
    this.controls = null;
    this.root.hidden = false;
    this.host.classList.add('paneled');
    setUiOpen(true);
    sfx('ui_ok', 0.5);
    this.render(true);
  }
  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    stopListening();
    this.root.hidden = true;
    this.host.classList.remove('paneled');
    setUiOpen(false);
    sfx('ui_back', 0.5);
  }
  /** The chart is up: it wants the whole screen drawn by itself. */
  get charting(): boolean {
    return this.isOpen && this.tab === 'chart';
  }
  drawChart(dt: number): void {
    this.stars.draw(dt);
  }
  private turn(by: number): void {
    const open = this.available();
    this.show(open[(open.indexOf(this.tab) + by + open.length) % open.length]!);
  }
  private available(): Tab[] {
    const hub = STAGES[this.view!.stage].mode === 'hub';
    const crew = this.view!.players.map((p) => p.hero);
    return TABS.map(([t]) => t).filter((t) => (hub || (t !== 'jukebox' && t !== 'workshop')) && (!(t in FEATURES) || isUnlocked(this.view!.campaign, t as Feature, crew)));
  }
  private show(t: Tab): void {
    this.fresh = this.tab !== t;
    this.controls = null;
    this.tab = t;
    sfx('ui_ok', 0.35);
    this.render(true);
  }

  pad(e: ReturnType<typeof padEdges>): void {
    if (e.up) moveFocus(this.root, 'up');
    if (e.down) moveFocus(this.root, 'down');
    if (e.left) moveFocus(this.root, 'left');
    if (e.right) moveFocus(this.root, 'right');
    if (e.ok) pressFocused();
    if (e.next) this.turn(1);
    if (e.prev) this.turn(-1);
    const used = e.up || e.down || e.left || e.right || e.ok || e.next || e.prev;
    if (e.back || e.menu || (e.bag && !used)) this.close();
  }

  /** Called every frame; only rebuilds when something it shows has changed. */
  update(view: View): void {
    this.view = view;
    if (!this.isOpen) return;
    if (view.scene || !this.me) return this.close();
    this.render();
  }

  private get me(): Player | undefined {
    return this.view?.players.find((p) => p.id === this.pid);
  }
  private get bag(): Bag | undefined {
    return this.game?.session.bags.get(this.pid);
  }
  private act(a: Action, sound = 'ui_ok'): void {
    sfx(sound, 0.6);
    this.game!.session.act(this.pid, a);
  }

  private render(force = false): void {
    const [p, bag, view] = [this.me, this.bag, this.view!];
    if (!p || !bag) return;
    const near = nearLamp(view, p);
    const sign = JSON.stringify([this.tab, this.picked, bag, p.stats, p.scrap, p.cores, view.campaign, view.active < 0, near, view.helm, view.players.length, view.stage, this.game!.playing()]);
    if (!force && sign === this.drawn) return;
    this.drawn = sign;
    const focused = (document.activeElement as HTMLElement | null)?.dataset.k;
    this.root.style.setProperty('--me', slotColor(p.slot));
    this.tabs.replaceChildren(...TABS.filter(([t]) => this.available().includes(t)).map(([t, name]) => {
      const b = el('button', 'tab', '', glyph(GLYPHS[t]), el('span', '', name));
      b.type = 'button';
      b.onclick = () => this.show(t);
      b.setAttribute('aria-current', String(t === this.tab));
      b.dataset.k = `tab-${t}`;
      return b;
    }));
    this.purse.replaceChildren(el('b', '', p.name), el('span', 'scrap', '', el('strong', '', String(p.scrap)), document.createTextNode(' scrap')), el('span', 'cores', '', el('strong', '', String(p.cores)), document.createTextNode(p.cores === 1 ? ' core' : ' cores')));
    const pages: Record<Tab, () => Node[]> = {
      gear: () => this.gear(p, bag), training: () => this.training(p, near), workshop: () => this.workshop(p), chart: () => this.stars.page(view, p, { act: (a, sound) => this.act(a, sound), close: () => this.close() }, this.fresh), trials: () => this.trials(),
      journal: () => this.journal(), jukebox: () => this.jukebox(), settings: () => this.settings(), controls: () => [(this.controls ??= controlsPage(this.game!.session.locals.find((l) => l.pid === this.pid)?.device ?? 'keys'))],
    };
    this.root.className = `panel on-${this.tab}${this.fresh ? ' fresh' : ''}`;
    // On small screens the parts of a page scroll by themselves, and a redraw must not send them back to the top.
    const [cls, down] = [`body ${this.tab}`, [...this.body.children].map((e) => e.scrollTop)];
    const same = this.body.className === cls;
    this.body.className = cls;
    this.body.replaceChildren(...pages[this.tab]());
    if (same) [...this.body.children].forEach((e, i) => !e.classList.contains('detail') && (e.scrollTop = down[i] ?? 0));
    this.fresh = false;
    // On a phone the row of tabs may be wider than the screen. Reading the width costs a layout, so only when the page itself changes.
    if (force) this.tabs.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const back = focused && this.root.querySelector<HTMLElement>(`[data-k="${focused}"]:not(:disabled)`);
    if (back) back.focus({ focusVisible: true });
    else focusFirst(this.body);
  }

  // ---- loadout

  /** Whoever this menu belongs to, full height, with their name across them. */
  private portrait(p: Player, bag: Bag | null, ...more: Node[]): HTMLElement {
    return el('section', 'doll', '', this.game!.icons.hero(p.hero, bag, slotColor(p.slot), 640, 900),
      el('div', 'who', '', el('h2', '', HEROES[p.hero].name), el('p', '', HEROES[p.hero].title), el('div', 'rank', '', el('b', '', String(levelOf(p.stats))), el('span', '', 'Level')), ...more));
  }
  private cell(i: Item | undefined, k: string, worn: boolean): HTMLButtonElement {
    const b = el('button', `cell${worn ? ' worn' : ''}${i && i.uid === this.picked ? ' picked' : ''}`);
    b.type = 'button';
    b.dataset.k = k;
    if (!i) {
      b.disabled = true;
      return b;
    }
    b.style.setProperty('--r', RARITY_COLORS[i.rarity]!);
    b.append(this.game!.icons.item(i));
    if (i.plus) b.append(el('i', '', `+${i.plus}`));
    b.setAttribute('aria-label', `${baseOf(i.base).name}, ${RARITY[i.rarity]}`);
    b.onclick = () => {
      this.picked = i.uid;
      sfx('ui_move', 0.5);
      this.render();
    };
    return b;
  }

  private gear(p: Player, bag: Bag): Node[] {
    const c = this.view!.campaign;
    const wornBy = (i: Item) => WORN.find((s) => bag.worn[s] === i.uid);
    const slots = WORN.map((s) => {
      const i = bag.items.find((o) => o.uid === bag.worn[s]);
      const box = el('div', 'slot', '', this.cell(i, `worn-${s}`, true), el('b', '', i ? baseOf(i.base).name : 'Empty'), el('span', '', SLOT_NAMES[s]));
      if (i) box.style.setProperty('--r', RARITY_COLORS[i.rarity]!);
      return box;
    });
    const loose = bag.items.filter((i) => !wornBy(i)).sort((a, b) => b.rarity - a.rarity || b.level - a.level);
    const grid = el('div', 'grid', '', ...Array.from({ length: BAG_SIZE - (bag.items.length - loose.length) }, (_, n) => this.cell(loose[n], `bag-${loose[n]?.uid ?? `e${n}`}`, false)));
    const now = derive(p.hero, p.stats, bag, 'foot', c);
    const item = bag.items.find((i) => i.uid === this.picked) ?? bag.items[0];
    return [
      this.portrait(p, bag, el('dl', 'sums', '', ...SHOWN.slice(0, 6).map(([k, name, f]) => el('div', '', '', el('dt', '', name), el('dd', '', f(now[k] as number)))))),
      el('section', 'carried', '', el('div', 'slots', '', ...slots), el('h3', '', '', document.createTextNode('Bag'), el('small', '', `${bag.items.length} of ${BAG_SIZE}`)), grid),
      item ? this.detail(p, bag, item, now) : el('section', 'detail'),
    ];
  }

  private detail(p: Player, bag: Bag, i: Item, now: Derived): HTMLElement {
    const b = baseOf(i.base);
    const c = this.view!.campaign;
    const worn = WORN.find((s) => bag.worn[s] === i.uid);
    const box = el('section', 'detail');
    box.style.setProperty('--r', RARITY_COLORS[i.rarity]!);
    const read = el('div', 'read');
    box.append(el('div', 'show', '', this.game!.icons.item(i, 320), el('div', '', '', el('h2', '', b.name + (i.plus ? ` +${i.plus}` : '')), el('p', 'kind', `${RARITY[i.rarity]}, level ${i.level}`))), read);
    read.append(el('p', 'blurb', b.blurb));
    const lines = [
      ...Object.entries(b.bonus).map(([k, v]) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}% ${AFFIXES[k as keyof typeof AFFIXES].name}`),
      ...i.affixes.map((a) => `+${(affixValue(a, i) * 100).toFixed(1).replace('.0', '')}% ${AFFIXES[a[0]].name}`),
    ];
    if (lines.length) read.append(el('ul', 'lines', '', ...lines.map((l) => el('li', '', l))));
    const home = (['module1', 'module2'] as const).find((s) => !bag.worn[s]) ?? 'module1';
    const slot: WornSlot = b.slot === 'module' ? home : b.slot;
    const keys = el('div', 'acts');
    const add = (k: string, text: string, run: () => void, ok = true, first = false) => {
      const x = button(text, first ? 'main' : '', run);
      x.disabled = !ok;
      x.dataset.k = k;
      if (first) x.dataset.first = '';
      keys.append(x);
    };
    const calm = this.view!.active < 0;
    if (!worn && fits(i, slot)) {
      const then = derive(p.hero, p.stats, { ...bag, worn: { ...bag.worn, [slot]: i.uid } }, 'foot', c);
      const diffs = SHOWN.filter(([k, , f]) => f(now[k] as number) !== f(then[k] as number)).map(([k, name, f]) => {
        const up = (then[k] as number) > (now[k] as number);
        return el('li', up ? 'up' : 'down', '', el('span', '', name), el('b', '', f(now[k] as number)), el('i'), el('b', '', f(then[k] as number)));
      });
      if (diffs.length) read.append(el('h3', '', 'If you equip it'), el('ul', 'diffs', '', ...diffs));
      add('equip', 'Equip', () => this.act({ a: 'equip', uid: i.uid, slot }), calm, true);
      if (b.slot === 'module' && slot === 'module1' && bag.worn.module2) add('equip2', 'Equip in second slot', () => this.act({ a: 'equip', uid: i.uid, slot: 'module2' }), calm);
      add('salvage', `Salvage for ${salvageValue(i)} scrap`, () => this.act({ a: 'salvage', uid: i.uid }, 'pickup'));
    } else if (worn && worn !== 'weapon' && worn !== 'sidearm') add('off', 'Take off', () => this.act({ a: 'unequip', slot: worn }), calm, true);
    if (STAGES[this.view!.stage].mode === 'hub' && i.plus < MAX_PLUS) {
      const cost = upgradeCost(i);
      add('upgrade', `Improve: ${cost.scrap} scrap${cost.cores ? `, ${cores(cost.cores)}` : ''}`, () => this.act({ a: 'upgrade', uid: i.uid }, 'levelup'), p.scrap >= cost.scrap && p.cores >= cost.cores);
    }
    box.append(keys);
    return box;
  }

  // ---- levels and ship

  private training(p: Player, near: boolean): Node[] {
    const here = near || STAGES[this.view!.stage].mode === 'hub';
    const cost = levelCost(p.stats);
    const now = derive(p.hero, p.stats, this.bag!, 'foot', this.view!.campaign);
    const short = cost - p.scrap;
    return [
      this.portrait(p, this.bag ?? null, el('p', 'trait', HEROES[p.hero].passive), el('p', 'trait', `Special: ${HEROES[p.hero].special.toLowerCase()}.`)),
      el('section', 'rows', '',
        el('div', 'price', '', el('b', '', String(cost)), el('p', '', here ? (short > 0 ? `scrap for the next level. You are ${short} short.` : 'scrap for the next level.') : 'scrap for the next level. Rest at a beacon, or go back aboard, to train.')),
        ...(Object.keys(STATS) as Stat[]).map((s) => {
          const b = button('Train', 'main', () => this.act({ a: 'level', stat: s }, 'levelup'));
          const full = p.stats[s] >= MAX_STAT;
          b.disabled = !here || short > 0 || full;
          b.dataset.k = `stat-${s}`;
          const then = derive(p.hero, { ...p.stats, [s]: p.stats[s] + 1 }, this.bag!, 'foot', this.view!.campaign);
          const [k, , f] = SHOWN[{ vigor: 0, grit: 1, edge: 2, aim: 3 }[s]]!;
          return el('div', 'row', '', el('strong', '', String(p.stats[s])), el('div', '', '', el('b', '', STATS[s][0]), el('span', '', STATS[s][1])), pips(p.stats[s], MAX_STAT),
            el('p', 'next', '', el('b', '', f(now[k] as number)), ...(full ? [] : [el('i'), el('b', '', f(then[k] as number))])), b);
        })),
    ];
  }

  private workshop(p: Player): Node[] {
    const ship = this.view!.campaign.ship;
    return [
      el('section', 'yard', '', this.game!.icons.ship(), el('div', '', '', el('h2', '', 'ISV Orihime'), el('p', '', 'She belongs to everyone aboard. Whoever pays, the whole crew flies it.'))),
      el('section', 'rows', '', ...(Object.keys(SHIP_PARTS) as ShipPart[]).map((k) => {
        const cost = partCost(ship[k]);
        const full = ship[k] >= MAX_PART;
        const b = button(full ? 'Complete' : 'Fit', full ? '' : 'main', () => this.act({ a: 'part', part: k }, 'levelup'));
        b.disabled = full || p.scrap < cost.scrap || p.cores < cost.cores;
        b.dataset.k = `part-${k}`;
        b.setAttribute('aria-label', full ? `${SHIP_PARTS[k].name} is complete` : `Fit ${SHIP_PARTS[k].name} for ${cost.scrap} scrap and ${cores(cost.cores)}`);
        return el('div', 'row part', '', el('b', '', SHIP_PARTS[k].name), pips(ship[k], MAX_PART), el('span', '', SHIP_PARTS[k].blurb),
          el('p', 'cost', '', ...(full ? [] : [el('b', p.scrap < cost.scrap ? 'short' : '', String(cost.scrap)), document.createTextNode(' scrap '), el('b', p.cores < cost.cores ? 'short' : '', String(cost.cores)), document.createTextNode(cost.cores === 1 ? ' core' : ' cores')])), b);
      })),
    ];
  }

  // ---- what people have asked of you

  private journal(): Node[] {
    const view = this.view!;
    const c = view.campaign;
    const mine = ERRAND_IDS.filter((id) => c.errands[id] !== undefined);
    const order = (id: ErrandId) => (isRipe(c, id) ? 0 : isOpen(c, id) ? 1 : 2);
    const word = wantsWord(view).map((w) => castOf(w).name);
    return [
      el('p', 'aside', word.length ? `Something to say to you: ${word.join(', ')}.` : view.stage === 'orihime' ? 'Nobody aboard has anything new to say just now.' : 'What people aboard have asked of you.'),
      el('section', 'rows', '', ...mine.sort((a, b) => order(a) - order(b)).map((id) => {
        const q = ERRANDS[id];
        const [n, who] = [Math.min(c.errands[id]!, q.n), castOf(q.who).name];
        const paid = isPaid(c, id);
        const row = el('div', `row errand${paid ? ' paid' : isRipe(c, id) ? ' ripe' : ''}`, '', el('b', '', q.name), el('span', 'from', who), el('p', '', isRipe(c, id) ? `Done. Go and tell ${who}.` : q.what));
        row.append(paid ? el('p', 'next', '', el('b', '', 'Finished')) : el('p', 'next', '', ...(q.n > 1 ? [el('b', '', `${n} of ${q.n}`)] : []), el('span', '', q.gift)));
        return row;
      })),
    ];
  }

  // ---- the rest

  private trials(): Node[] {
    const c = this.view!.campaign;
    const may = STAGES[this.view!.stage].mode === 'hub' || !c.done.length;
    return [el('p', 'aside', may ? 'Applies to the whole crew. Enemies also grow with the number of players and with every repeat voyage.' : 'Change this aboard ship.'),
      tiers(this.game!.icons, (n) => this.act({ a: 'difficulty', n }), c.difficulty, may)];
  }
  private jukebox(): Node[] {
    const now = this.game!.playing();
    const on = TRACKS.find(([id]) => id === now);
    return [
      el('section', 'deck-now', '', el('div', 'disc', '', el('i')), el('h2', '', on?.[1] ?? 'Nothing playing'), el('p', '', 'PIP-9 takes requests in the Airlock Club.')),
      el('div', 'tracks', '', ...(['Club', 'Battle', 'Orchestra'] as const).flatMap((kind) => [el('h3', '', kind), ...TRACKS.filter((t) => t[2] === kind).map(([id, name]) => {
        const b = el('button', 'track', '', el('i'), el('b', '', name));
        b.type = 'button';
        b.dataset.k = `track-${id}`;
        b.setAttribute('aria-pressed', String(id === now));
        b.onclick = () => this.game!.jukebox(id);
        return b;
      })]))];
  }
  private settings(): Node[] {
    const quit = button('Save and leave', '', () => {
      this.close();
      this.game!.leave();
    });
    quit.dataset.k = 'quit';
    const s = this.game!.session;
    return [
      el('section', '', '', el('h2', '', 'Sound'), volumeSliders(), ...(canFullscreen() ? [button('Full screen', '', () => void toggleFullscreen())] : [])),
      el('section', 'aboard', '', el('h2', '', s.online ? 'Your room' : 'Playing together'), ...(s.online ? [el('strong', 'code', s.room)] : []),
        el('p', '', s.online ? 'Friends join with this code or the page\'s link. The game keeps running while this is open.' : SOLO ? 'The game is paused while this is open.' : 'The game is paused while this is open. A friend can join on this screen: Start on a gamepad, or Enter on the number pad.'), quit),
    ];
  }
}

/** The four difficulties, side by side and each a little steeper than the last. */
export function tiers(icons: Icons, pick: (n: number) => void, now: number, may = true): HTMLElement {
  return el('div', 'tiers', '', ...DIFFICULTIES.map((d, n) => {
    const b = el('button', `tier t${n}`, '', icons.foe(n), el('b', '', d.name), el('p', '', d.blurb),
      el('dl', '', '', ...([['Enemy health', d.hp], ['Enemy damage', d.damage], ['Salvage', d.luck]] as const).map(([name, v]) => { const row = el('div', '', '', el('dt', '', name), el('dd', '', pct(v))); row.style.setProperty('--v', String(v / 1.8)); return row; })));
    b.type = 'button';
    b.disabled = !may;
    b.dataset.k = `tier-${n}`;
    if (n === now) (b.dataset.first = ''), b.setAttribute('aria-pressed', 'true');
    b.onclick = () => pick(n);
    return b;
  }));
}

function svg(tag: string, set: Record<string, string>): SVGElement {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(set)) e.setAttribute(k, v);
  return e;
}
function pips(n: number, of: number): HTMLElement {
  const d = el('div', 'pips');
  d.setAttribute('aria-label', `${n} of ${of}`);
  for (let i = 0; i < of; i++) d.append(el('i', i < n ? 'on' : ''));
  return d;
}
