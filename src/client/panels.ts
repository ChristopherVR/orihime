import { ACT_END, MISSIONS, STAGES, unlocked, type StageId, type TrackId } from '../sim/stages.ts';
import { DIFFICULTIES } from '../sim/difficulty.ts';
import {
  AFFIXES, BAG_SIZE, HEROES, MAX_PART, MAX_PLUS, MAX_STAT, RARITY, SHIP_PARTS, WORN, affixValue, baseOf, derive, fits, levelCost, levelOf, partCost,
  salvageValue, upgradeCost, type Bag, type Derived, type Item, type WornSlot,
} from '../sim/items.ts';
import type { Player, ShipPart, Stat } from '../sim/types.ts';
import { nearLamp, type Action } from '../sim/world.ts';
import { drawSky, galaxy } from './art/sky.ts';
import { setVolumes, sfx, volumes, type Volumes } from './audio.ts';
import { codesOf } from './bindings.ts';
import { RARITY_COLORS, slotColor } from './colors.ts';
import { controlsPage } from './controls.ts';
import { button, el } from './dom.ts';
import { focusFirst, moveFocus, pressFocused } from './focus.ts';
import type { Icons } from './icons.ts';
import { setUiOpen, stopListening, type padEdges } from './input.ts';
import type { Session, View } from './session.ts';
import { canFullscreen, toggleFullscreen } from './touch.ts';

export type Tab = 'gear' | 'training' | 'workshop' | 'chart' | 'trials' | 'jukebox' | 'settings' | 'controls';
const TABS: [Tab, string][] = [
  ['gear', 'Loadout'], ['training', 'Training'], ['workshop', 'Workshop'], ['chart', 'Star chart'], ['trials', 'Difficulty'], ['jukebox', 'Jukebox'], ['settings', 'Settings'], ['controls', 'Controls'],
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
  private course: StageId | null = null;
  private sky: HTMLCanvasElement | null = null;
  /** Kept between redraws, so one cannot interrupt choosing a key. */
  private controls: HTMLElement | null = null;
  isOpen = false;

  constructor(host: HTMLElement) {
    this.host = host;
    const close = button('Close', 'close', () => this.close());
    this.root.append(el('header', '', '', this.tabs, this.purse, close), this.body);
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
    this.course = MISSIONS.find((id) => unlocked(view.campaign, id) && !view.campaign.done.includes(id)) ?? null;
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
  private turn(by: number): void {
    const open = this.available();
    this.show(open[(open.indexOf(this.tab) + by + open.length) % open.length]!);
  }
  private available(): Tab[] {
    const hub = STAGES[this.view!.stage].mode === 'hub';
    return TABS.map(([t]) => t).filter((t) => hub || (t !== 'jukebox' && t !== 'workshop'));
  }
  private show(t: Tab): void {
    this.controls = null;
    this.tab = t;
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
    const sign = JSON.stringify([this.tab, this.picked, this.course, bag, p.stats, p.scrap, p.cores, view.campaign, view.active < 0, near, view.helm, view.players.length, view.stage, this.game!.playing()]);
    if (!force && sign === this.drawn) return;
    this.drawn = sign;
    const focused = (document.activeElement as HTMLElement | null)?.dataset.k;
    this.root.style.setProperty('--me', slotColor(p.slot));
    this.tabs.replaceChildren(...TABS.filter(([t]) => this.available().includes(t)).map(([t, name]) => {
      const b = button(name, 'tab', () => this.show(t));
      b.setAttribute('aria-current', String(t === this.tab));
      b.dataset.k = `tab-${t}`;
      return b;
    }));
    // Reading the width costs a layout, so only when the page itself changes.
    if (force) this.tabs.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    this.purse.replaceChildren(el('b', '', p.name), el('span', 'scrap', `${p.scrap} scrap`), el('span', 'cores', cores(p.cores)));
    const pages: Record<Tab, () => Node[]> = {
      gear: () => this.gear(p, bag), training: () => this.training(p, near), workshop: () => this.workshop(p), chart: () => this.chart(p), trials: () => this.trials(),
      jukebox: () => this.jukebox(), settings: () => this.settings(), controls: () => [(this.controls ??= controlsPage(this.game!.session.locals.find((l) => l.pid === this.pid)?.device ?? 'keys'))],
    };
    // On small screens the parts of a page scroll by themselves, and a redraw must not send them back to the top.
    const [cls, down] = [`body ${this.tab}`, [...this.body.children].map((e) => e.scrollTop)];
    const same = this.body.className === cls;
    this.body.className = cls;
    this.body.replaceChildren(...pages[this.tab]());
    if (same) [...this.body.children].forEach((e, i) => e.className !== 'detail' && (e.scrollTop = down[i] ?? 0));
    const back = focused && this.root.querySelector<HTMLElement>(`[data-k="${focused}"]:not(:disabled)`);
    if (back) back.focus({ focusVisible: true });
    else focusFirst(this.body);
  }

  // ---- loadout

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
      return el('div', 'slot', '', this.cell(i, `worn-${s}`, true), el('span', '', SLOT_NAMES[s]), el('small', '', i ? baseOf(i.base).name : 'Empty'));
    });
    const loose = bag.items.filter((i) => !wornBy(i)).sort((a, b) => b.rarity - a.rarity || b.level - a.level);
    const grid = el('div', 'grid', '', ...Array.from({ length: BAG_SIZE - (bag.items.length - loose.length) }, (_, n) => this.cell(loose[n], `bag-${loose[n]?.uid ?? `e${n}`}`, false)));
    const now = derive(p.hero, p.stats, bag, 'foot', c);
    const item = bag.items.find((i) => i.uid === this.picked) ?? bag.items[0];
    return [
      el('section', 'doll', '', this.game!.icons.hero(p.hero, bag, slotColor(p.slot)), el('h2', '', HEROES[p.hero].name), el('p', '', `${HEROES[p.hero].title}, level ${levelOf(p.stats)}`),
        el('dl', 'sums', '', ...SHOWN.slice(0, 6).flatMap(([k, name, f]) => [el('dt', '', name), el('dd', '', f(now[k] as number))]))),
      el('section', 'carried', '', el('div', 'slots', '', ...slots), el('h3', '', `Bag, ${bag.items.length} of ${BAG_SIZE}`), grid),
      item ? this.detail(p, bag, item, now) : el('section', 'detail'),
    ];
  }

  private detail(p: Player, bag: Bag, i: Item, now: Derived): HTMLElement {
    const b = baseOf(i.base);
    const c = this.view!.campaign;
    const worn = WORN.find((s) => bag.worn[s] === i.uid);
    const box = el('section', 'detail');
    box.style.setProperty('--r', RARITY_COLORS[i.rarity]!);
    box.append(this.game!.icons.item(i), el('h2', '', b.name + (i.plus ? ` +${i.plus}` : '')), el('p', 'kind', `${RARITY[i.rarity]}, level ${i.level}`), el('p', 'blurb', b.blurb));
    const lines = [
      ...Object.entries(b.bonus).map(([k, v]) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}% ${AFFIXES[k as keyof typeof AFFIXES].name}`),
      ...i.affixes.map((a) => `+${(affixValue(a, i) * 100).toFixed(1).replace('.0', '')}% ${AFFIXES[a[0]].name}`),
    ];
    if (lines.length) box.append(el('ul', 'lines', '', ...lines.map((l) => el('li', '', l))));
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
        return el('li', up ? 'up' : 'down', `${name} ${f(now[k] as number)} → ${f(then[k] as number)}`);
      });
      if (diffs.length) box.append(el('h3', '', 'If you equip it'), el('ul', 'diffs', '', ...diffs));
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
    return [
      el('section', 'doll', '', this.game!.icons.hero(p.hero, this.bag ?? null, slotColor(p.slot)), el('h2', '', HEROES[p.hero].name), el('p', '', HEROES[p.hero].passive), el('p', '', `Special: ${HEROES[p.hero].special.toLowerCase()}.`)),
      el('section', 'rows', '', el('h2', '', `Level ${levelOf(p.stats)}`), el('p', '', here ? `The next level costs ${cost} scrap.` : 'Rest at a beacon, or go back aboard, to train.'),
        ...(Object.keys(STATS) as Stat[]).map((s) => {
          const b = button('Train', 'main', () => this.act({ a: 'level', stat: s }, 'levelup'));
          b.disabled = !here || p.scrap < cost || p.stats[s] >= MAX_STAT;
          b.dataset.k = `stat-${s}`;
          return el('div', 'row', '', el('b', '', STATS[s][0]), pips(p.stats[s], MAX_STAT), el('span', '', `${STATS[s][1]} per level`), b);
        })),
    ];
  }

  private workshop(p: Player): Node[] {
    const ship = this.view!.campaign.ship;
    return [el('section', 'rows', '', el('h2', '', 'ISV Orihime'), el('p', '', 'The ship belongs to everyone aboard. Whoever pays, the whole crew flies it.'),
      ...(Object.keys(SHIP_PARTS) as ShipPart[]).map((k) => {
        const cost = partCost(ship[k]);
        const full = ship[k] >= MAX_PART;
        const b = button(full ? 'Complete' : `${cost.scrap} scrap, ${cores(cost.cores)}`, 'main', () => this.act({ a: 'part', part: k }, 'levelup'));
        b.disabled = full || p.scrap < cost.scrap || p.cores < cost.cores;
        b.dataset.k = `part-${k}`;
        return el('div', 'row', '', el('b', '', SHIP_PARTS[k].name), pips(ship[k], MAX_PART), el('span', '', SHIP_PARTS[k].blurb), b);
      }))];
  }

  // ---- chart

  private chart(p: Player): Node[] {
    const view = this.view!;
    const c = view.campaign;
    const hub = STAGES[view.stage].mode === 'hub';
    if (!this.sky) {
      this.sky = el('canvas');
      [this.sky.width, this.sky.height] = [1200, 750];
      const g = this.sky.getContext('2d')!;
      drawSky(g, 1200, 750, 'rim');
      g.fillStyle = 'rgba(4,6,24,.55)';
      g.fillRect(0, 0, 1200, 750);
      galaxy(g, 520, 400, 480, -0.3, ['#ffd9b0', '#6f9aff'], 11);
      galaxy(g, 1130, 90, 60, 0.6, ['#ffe8c8', '#ff9ac8'], 5);
    }
    const seen = MISSIONS.filter((id) => !STAGES[id].hidden || c.found.includes(id) || c.done.includes(id));
    const trail = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    trail.setAttribute('viewBox', '0 0 100 100');
    trail.setAttribute('preserveAspectRatio', 'none');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    path.setAttribute('points', MISSIONS.filter((id) => !STAGES[id].hidden).map((id) => STAGES[id].chart.map((v) => v * 100).join(',')).join(' '));
    trail.append(path);
    const stars = seen.map((id) => {
      const s = STAGES[id];
      const open = unlocked(c, id);
      const b = el('button', `star ${s.mode}${c.done.includes(id) ? ' done' : open ? ' open' : ' locked'}${s.hidden ? ' secret' : ''}${id === this.course ? ' picked' : ''}`, '', el('i'), el('span', '', open ? s.title : 'Uncharted'));
      b.type = 'button';
      b.dataset.k = `star-${id}`;
      if (id === this.course) b.dataset.first = '';
      b.style.left = `${s.chart[0] * 100}%`;
      b.style.top = `${s.chart[1] * 100}%`;
      b.onclick = () => {
        this.course = id;
        sfx('ui_move', 0.5);
        this.render();
      };
      return b;
    });
    const side = el('section', 'brief');
    const id = this.course;
    if (id) {
      const s = STAGES[id];
      const open = unlocked(c, id);
      side.append(el('small', '', s.mode === 'space' ? 'Space battle' : 'Ground mission'), el('h2', '', open ? s.title : 'Uncharted'), el('p', '', open ? s.place : 'Finish the mission before it to plot a course.'));
      if (open) {
        side.append(el('p', 'style', s.style), el('dl', 'sums', '', el('dt', '', 'Threat level'), el('dd', '', String(s.level)), el('dt', '', 'Days left for Earth'), el('dd', '', String(s.days)), el('dt', '', 'Status'), el('dd', '', c.done.includes(id) ? 'Complete' : 'Waiting')));
        const go = button('Set course', 'main', () => this.act({ a: 'travel', to: id }, 'warp'));
        go.disabled = !hub;
        go.dataset.k = 'go';
        side.append(go);
      }
    }
    if (!hub && c.done.includes('harbor')) {
      const home = button('Return to the ship', '', () => {
        this.act({ a: 'home' });
        this.close();
      });
      home.disabled = view.active >= 0;
      home.dataset.k = 'home';
      side.append(home);
    }
    if (hub && view.players.length > 1) {
      const wheel = view.players.find((o) => o.id === view.helm);
      const take = button('Take the helm', '', () => this.act({ a: 'helm' }));
      take.disabled = view.helm === p.id;
      take.dataset.k = 'helm';
      side.append(el('p', '', `${wheel?.name ?? 'Nobody'} flies the ship in battle. Everyone else launches in a fighter.`), take);
    }
    if (hub && c.done.includes(ACT_END)) {
      const again = button('Sail again, harder', '', () => this.act({ a: 'again' }, 'levelup'));
      again.dataset.k = 'again';
      side.append(el('p', '', 'Act One is complete. A new voyage keeps your crew, gear and ship.'), again);
    }
    return [el('div', 'map', '', this.sky, trail, ...stars), side];
  }

  // ---- the rest

  private trials(): Node[] {
    const c = this.view!.campaign;
    const may = STAGES[this.view!.stage].mode === 'hub' || !c.done.length;
    return [el('p', '', may ? 'Applies to the whole crew. Enemies also grow with the number of players and with every repeat voyage.' : 'Change this aboard ship.'),
      el('div', 'tiers', '', ...DIFFICULTIES.map((d, n) => {
        const b = el('button', 'tier', '', el('b', '', d.name), el('p', '', d.blurb),
          el('small', '', `Enemy health ${pct(d.hp)}, damage ${pct(d.damage)}`), el('small', '', `Salvage ${pct(d.luck)}`));
        b.type = 'button';
        b.disabled = !may;
        b.dataset.k = `tier-${n}`;
        if (n === c.difficulty) b.dataset.first = '';
        b.setAttribute('aria-pressed', String(n === c.difficulty));
        b.onclick = () => this.act({ a: 'difficulty', n });
        return b;
      }))];
  }
  private jukebox(): Node[] {
    const now = this.game!.playing();
    return [el('p', '', 'PIP-9 takes requests in the Airlock Club.'), el('div', 'tracks', '', ...TRACKS.map(([id, name, kind]) => {
      const b = el('button', 'track', '', el('b', '', name), el('small', '', kind));
      b.type = 'button';
      b.dataset.k = `track-${id}`;
      b.setAttribute('aria-pressed', String(id === now));
      b.onclick = () => this.game!.jukebox(id);
      return b;
    }))];
  }
  private settings(): Node[] {
    const quit = button('Save and leave', '', () => {
      this.close();
      this.game!.leave();
    });
    quit.dataset.k = 'quit';
    const s = this.game!.session;
    const full = canFullscreen() ? [button('Full screen', '', () => void toggleFullscreen())] : [];
    return [volumeSliders(), el('p', '', s.online ? `Room ${s.room}. Friends join with the code or this page's link. The game keeps running while this is open.` : `The game is paused while this is open. A friend can join on this screen: Start on a gamepad${s.locals[0]?.device === 'touch' ? '' : ', or Enter on the number pad'}.`), ...full, quit];
  }
}

function pips(n: number, of: number): HTMLElement {
  const d = el('div', 'pips');
  d.setAttribute('aria-label', `${n} of ${of}`);
  for (let i = 0; i < of; i++) d.append(el('i', i < n ? 'on' : ''));
  return d;
}
