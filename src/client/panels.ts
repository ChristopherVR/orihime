import { VOYAGE_END, actOf } from '../story/acts.ts';
import { elapsed, rescuedCount } from '../sim/rescue.ts';
import { FlightLog } from './flightLog.ts';
import { WorkshopPlans } from './workshopPlans.ts';
import { planCount } from '../sim/plans.ts';
import { Armoury } from './armoury.ts';
import { attributes, projectGear, performanceOf } from './gearData.ts';
import { Fitting, projection } from './fitting.ts';
import { Drydock } from './three/drydock.ts';
import type { Screen } from './three/screen.ts';
import { Survey, rating } from './survey.ts';
import { contact, PLACES, satellites } from './atlas.ts';
import { Jukebox } from './jukebox.ts';
import { MISSIONS, nextMission, STAGES, type StageId } from '../sim/stages.ts';
import { locationArt } from './art/panorama.ts';
import { DIFFICULTIES } from '../sim/difficulty.ts';
import {
  BAG_SIZE,
  HEROES,
  MAX_PART,
  MAX_PLUS,
  MAX_STAT,
  RARITY,
  SHIP_PARTS,
  WORN,
  baseOf,
  derive,
  fits,
  levelCost,
  levelOf,
  partCost,
  salvageValue,
  upgradeCost,
  type Bag,
  type Derived,
  type Item,
  type WornSlot,
} from '../sim/items.ts';
import { errandOf, ERRAND_IDS, isOpen, isPaid, isRipe, isUnlocked, type ErrandId, type Feature } from '../sim/errands.ts';
import { castOf } from '../story/cast.ts';
import type { Player, ShipPart, Stat } from '../sim/types.ts';
import { atStation, type Action } from '../sim/world.ts';
import { sfx } from './audio.ts';
import { codesOf } from './bindings.ts';
import { RARITY_COLORS, slotColor } from './colors.ts';
import { controlsPage } from './controls.ts';
import { button, el, glyph } from './dom.ts';
import { inspect, type OfficerFile } from './officerFile.ts';
import { settingsPage, switchTab } from './settings.ts';
import { cycleWithArrows, focusFirst, moveFocus, pressFocused } from './focus.ts';
import type { Icons } from './icons.ts';
import { setUiOpen, stopListening, type padEdges } from './input.ts';
import { DOSSIER, type StarChart } from './starchart.ts';
import type { Session, View } from './session.ts';
import { wantsWord } from './talk.ts';

const PAGE_NAMES = {
  pause: 'Voyage menu',
  gear: 'Loadout',
  journal: 'Journal',
  chart: 'Star chart',
  training: 'Training',
  workshop: 'Engine Workshop',
  plans: 'Rescue plans',
  jukebox: 'Airlock Club',
  settings: 'Settings',
  controls: 'Controls',
  difficulty: 'Difficulty',
} as const;
export type PanelPage = keyof typeof PAGE_NAMES;
const SLOT_NAMES: Record<WornSlot, string> = { weapon: 'Blade', sidearm: 'Sidearm', suit: 'Suit', module1: 'Module', module2: 'Module' };
const FILTERS = [
  ['', 'All gear'], ['weapon','Blades'], ['sidearm','Guns'], ['suit','Suits'], ['module','Modules'],
] as const;
const SORTS = ['Rarity','Level','Newest'] as const;
const PART_ICONS: Record<ShipPart, string> = {
  hull:'M12 2 3 6v6q0 5 9 10 9-5 9-10V6zM12 5v13',
  guns:'M3 21h13v-5l-2-4H7l-3 4Zm10-9L21 3l-3-1-9 10M3 17h13',
  missiles:'M7 20l-3-3 4-8 9-6 4-1-1 5-5 8zM8 9H4l-2 6 4-1m9 1v4l-6 3 1-4M14 10l-4 4',
  engine:'M4 20 10 4h4l6 16-8-5zM12 20v2',
  cannon:'M2 12h5m10 0h5M12 2v5m0 10v5M12 5a7 7 0 1 1-.01 0M12 10l2 2-2 2-2-2z',
};
const STATS: Record<Stat, [string, string]> = {
  vigor: ['Vigor', '+11 health'],
  grit: ['Grit', '+6 stamina'],
  edge: ['Edge', '+7% melee damage'],
  aim: ['Aim', '+7% gun damage'],
};
/** Drawn with a needle: one line each, for ship instruments and settings. */
export const GLYPHS: Record<PanelPage, string> = {
  pause: 'M8 5v14 M16 5v14',
  gear: 'M5 19 L16 8 M14 5l5 5 M16 8l3-3 M5 14l5 5 M4 20l2-2',
  training: 'M4 20V13 M9.3 20V9 M14.7 20V12 M20 20V4 M16.5 7.5 20 4l3.5 3.5',
  plans: 'M3 8l9-5 9 5-9 5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  workshop: 'M3 14h15l4-3-2 6H6z M8 14V9h5v5 M10.5 9V5',
  journal: 'M5 4h11l3 3v13H5z M9 9h6 M9 13h6 M9 17h3 M16 4v3h3',
  chart: 'M4 18c3-9 6 2 9-5s4-6 7-8 M4 18h.01 M13 13h.01 M20 5h.01 M12 3a9 9 0 0 0-9 9 M12 21a9 9 0 0 0 9-9',
  difficulty: 'M12 3l8 4v5c0 5-3.5 7.5-8 9-4.500-1.500-8-4-8-9V7z M12 8v5 M12 16h.01',
  jukebox: 'M9 18V6l10-2v12 M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z M19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
  settings: 'M4 7h9 M17 7h3 M15 5v4 M4 12h3 M11 12h9 M9 10v4 M4 17h10 M18 17h2 M16 15v4',
  controls:
    'M7 8h10a5 5 0 0 1 4.800 6.500c-.8 2.700-3.300 2.700-4.600.5H6.800c-1.300 2.200-3.800 2.200-4.600-.5A5 5 0 0 1 7 8z M8 10v3 M6.500 11.500h3 M16 11h.01 M18 13h.01',
};
const cores = (n: number) => `${n} ${n === 1 ? 'core' : 'cores'}`;
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** The numbers a change of gear moves, and how to print them. */
const SHOWN: [keyof Derived, string, (v: number) => string][] = [
  ['maxHp', 'Health', String],
  ['maxStamina', 'Stamina', String],
  ['melee', 'Melee', pct],
  ['gun', 'Gun', pct],
  ['armor', 'Damage resisted', pct],
  ['crit', 'Critical chance', pct],
  ['speed', 'Speed', (v) => String(Math.round(v))],
  ['poise', 'Balance damage', pct],
  ['heal', 'Repair strength', pct],
  ['meter', 'Special charge', pct],
  ['leech', 'Health stolen', pct],
  ['regen', 'Stamina recovery', pct],
  ['luck', 'Salvage luck', pct],
  ['roll', 'Roll cost saved', v=>pct(1-v)],
];

/** Builds that run as one page with no server behind them: nothing online to offer, and usually no second player. */
export const SOLO = ['phone', 'artifact'].includes(import.meta.env.MODE);

export interface PanelHost {
  officers: OfficerFile;
  session: Session;
  icons: Icons;
  leave: () => void;
}

/** Everything that opens over the game: gear, levels, ship, chart, difficulty, music, settings. */
export class Panels {
  private readonly root = el('div', 'panel');
  private readonly body = el('div', 'body');
  private readonly heading = el('div', 'page-heading');
  private readonly trail: { page: PanelPage; key?: string }[] = [];
  private readonly backButton = button('Back', 'close', () => this.back());
  private readonly purse = el('div', 'purse');
  private readonly host: HTMLElement;
  private game: PanelHost | null = null;
  private pid = 0;
  private page: PanelPage = 'pause';
  private view: View | null = null;
  private drawn = '';
  private picked = 0;
  private fresh = false;
  private journalSection: 'voyage' | 'crew' | 'rescues' = 'voyage';
  private readonly wing = new FlightLog();
  private club?: Jukebox;
  private readonly stars: StarChart;
  private survey?: Survey;
  private fitting?: Fitting;
  private armoury?: Armoury;
  private plans?: WorkshopPlans;
  private comparing=false;
  private moduleSlot: 'module1' | 'module2' = 'module1';
  private yard?: Drydock;
  private filter = 0;
  private sort = 0;
  /** Kept between redraws, so one cannot interrupt choosing a key. */
  private controls: ReturnType<typeof controlsPage> | null = null;
  private preferences: ReturnType<typeof settingsPage> | null = null;
  isOpen = false;

  constructor(host: HTMLElement, stars: StarChart) {
    this.host = host;
    this.stars = stars;
    this.backButton.dataset.k = 'back';
    this.root.append(el('header', '', '', this.heading, this.purse, this.backButton), this.body);
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Ship menu');
    host.append(this.root);
    this.root.addEventListener('focusin', () => sfx('ui_move', 0.25, 0, 60));
    addEventListener(
      'keydown',
      (e) => {
        if (!this.isOpen) return;
        const dir = (
          {
            ArrowUp: 'up',
            ArrowDown: 'down',
            ArrowLeft: 'left',
            ArrowRight: 'right',
            KeyW: 'up',
            KeyS: 'down',
            KeyA: 'left',
            KeyD: 'right',
          } as const
        )[e.code as 'KeyW'];
        if ((this.page==='gear'||this.plans) && !e.ctrlKey && !e.altKey && !e.metaKey) {
          const rack=this.armoury??this.plans?.model;
          if(!this.plans && e.code==='KeyV') {
            e.preventDefault();
            if(!e.repeat)this.toggleRack();
            return;
          }
          if(rack && ['PageDown','PageUp','KeyQ','KeyE','KeyR','Equal','Minus','NumpadAdd','NumpadSubtract'].includes(e.code)) {
            e.preventDefault();
            if(e.code==='PageDown'||e.code==='PageUp') {
              const delta=e.code==='PageDown'?1:-1;
              if(this.plans)this.plans.step(delta);
              else this.stepRack(delta);
            }
            else if(e.code==='KeyR') rack.reset();
            else if(e.code==='KeyQ'||e.code==='KeyE') rack.turn(e.code==='KeyQ'?-.26:.26,0);
            else rack.magnify(e.code==='Minus'||e.code==='NumpadSubtract'?-1:1);
            return;
          }
        }
        if (this.playingRecord && (e.code==='PageUp' || e.code==='PageDown' || e.code==='Space')) {
          e.preventDefault();
          if (!e.repeat && e.code==='Space') this.club?.toggle();
          else if (e.code!=='Space') this.club?.step(e.code==='PageUp'?-1:1);
        } else if (this.page==='settings' && (e.code==='PageUp' || e.code==='PageDown')) {
          e.preventDefault();
          switchTab(this.root,e.code==='PageUp'?-1:1);
        } else if (this.charting && ['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'].includes(e.code) && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          this.stars.step(e.code === 'Minus' || e.code === 'NumpadSubtract');
        } else if (dir) {
          e.preventDefault();
          moveFocus(this.root, dir);
        }
        // Menus keep their own keys, wherever the loadout key has been moved to.
        else if (
          e.code === 'Escape' ||
          (!e.shiftKey && e.code !== 'Space' && [...codesOf('keys', 'bag'), ...codesOf('keys2', 'bag')].includes(e.code))
        ) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (e.code === 'Escape') this.back();
          else this.close();
        }
      },
      true,
    );
  }

  get owner(): number {
    return this.pid;
  }

  open(game: PanelHost, view: View, pid: number, page: PanelPage): void {
    this.preferences?.dispose();
    this.game = game;
    this.view = view;
    this.pid = pid;
    this.trail.length = 0;
    this.page = page;
    this.filter = this.sort = 0;
    this.picked = game.session.bags.get(pid)?.worn.weapon ?? 0;
    this.comparing=false;
    this.moduleSlot='module1';
    this.fresh = true;
    this.isOpen = true;
    this.preferences = null;
    this.root.hidden = false;
    this.host.classList.add('paneled');
    setUiOpen(true);
    sfx('ui_ok', 0.5);
    this.render(true);
  }
  close(): void {
    if (!this.isOpen) return;
    this.preferences?.dispose();
    this.preferences = null;
    this.isOpen = false;
    stopListening();
    this.root.hidden = true;
    this.survey = undefined;
    this.releaseModels();
    this.host.classList.remove('paneled');
    setUiOpen(false);
    if (!this.view?.scene) sfx('ui_back', 0.5);
  }
  /** The chart is up: it wants the whole screen drawn by itself. */
  get charting(): boolean {
    return this.isOpen && this.page === 'chart';
  }
  drawChart(dt: number): void {
    this.stars.draw(dt);
  }
  drawModels(screen: Screen, dt: number): boolean {
    if (!this.isOpen) return false;
    if (this.controls) return this.controls.draw(screen,dt);
    if (this.plans) return this.plans.model.draw(screen,dt);
    if (this.armoury) return this.armoury.draw(screen,dt);
    if (this.yard) return this.yard.draw(screen,dt);
    if (this.wing.dock) return this.wing.dock.draw(screen,dt);
    const live = !!this.fitting?.draw(screen,dt);
    this.root.classList.toggle('live-kit',live);
    return live;
  }
  private releaseModels() {
    this.controls?.dispose();
    this.controls = null;
    this.wing.dispose();
    this.fitting?.dispose();
    this.fitting = undefined;
    this.armoury?.dispose();
    this.armoury=undefined;
    this.plans?.dispose();
    this.plans=undefined;
    this.yard?.dispose();
    this.yard = undefined;
  }
  get playingRecord(): boolean {
    return this.isOpen && this.page === 'jukebox';
  }
  private unlocked(feature: Feature): boolean {
    const view = this.view!;
    return isUnlocked(
      view.campaign,
      feature,
      view.players.map((p) => p.hero),
    );
  }
  private show(page: PanelPage): void {
    if (page === this.page) return;
    this.trail.push({ page: this.page, key: (document.activeElement as HTMLElement | null)?.dataset.k });
    this.changePage(page);
  }
  private changePage(page: PanelPage, key?: string) {
    stopListening();
    this.preferences?.dispose();
    this.fresh = true;
    this.preferences = null;
    this.releaseModels();
    this.page = page;
    sfx('ui_ok', 0.35);
    this.render(true, key);
  }
  private back(dismissTarget = true): void {
    if (this.armoury) return this.toggleRack();
    if (dismissTarget && this.charting && this.stars.back()) return;
    const prev = this.trail.pop();
    if (prev) this.changePage(prev.page, prev.key);
    else this.close();
  }

  pad(e: ReturnType<typeof padEdges>, dt = 0): void {
    if (this.playingRecord) {
      if(e.next || e.prev) this.club?.step(e.prev?-1:1);
      if(e.alt) this.club?.toggle();
    }
    if (this.charting) this.stars.stick(e.lookX, e.lookY, dt);
    if (this.page==='gear' && e.alt) return this.toggleRack();
    if (this.armoury && (e.prev||e.next)) return this.stepRack(e.prev?-1:1);
    if (this.plans && (e.prev||e.next)) return this.plans.step(e.prev?-1:1);
    const model = this.armoury ?? this.plans?.model ?? this.fitting ?? this.yard ?? this.wing.dock;
    if (model && (e.lookX || e.lookY)) model.turn(e.lookX*dt*2.8,e.lookY*dt*1.2);
    if (e.up) moveFocus(this.root, 'up');
    if (e.down) moveFocus(this.root, 'down');
    if (e.left) moveFocus(this.root, 'left');
    if (e.right) moveFocus(this.root, 'right');
    if (e.ok) pressFocused();
    if (this.charting && (e.next || e.prev)) this.stars.step(e.prev);
    if(this.page==='settings' && (e.next || e.prev)) switchTab(this.root,e.prev?-1:1);
    const used = e.up || e.down || e.left || e.right || e.ok || e.next || e.prev;
    if (e.back) this.back();
    else if (e.menu || (e.bag && !used)) this.close();
  }

  /** Called every frame; only rebuilds when something it shows has changed. */
  update(view: View): void {
    this.view = view;
    if (!this.isOpen) return;
    if (view.scene || !this.me) return this.close();
    if (this.page === 'training' || this.page === 'jukebox' || this.page === 'workshop') {
      if (!atStation(view, this.me, this.page)) return this.close();
    }
    if ((this.page==='plans'||this.trail.some((e) => e.page === 'workshop')) && !atStation(view, this.me, 'workshop')) return this.close();
    if(this.plans && this.bag)this.plans.check(this.bag);
    this.render();
    if (this.page === 'pause') this.survey?.update(view);
    if (this.playingRecord) this.club?.update();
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

  private render(force = false, restore?: string): void {
    const [p, bag, view] = [this.me, this.bag, this.view!];
    if (!p || !bag) return;
    if (this.page==='gear' && !bag.items.some(i=>i.uid===this.picked)) this.picked=bag.worn.weapon;
    const near = atStation(view, p, 'training');
    const sign = JSON.stringify([
      this.page,
      this.picked, this.sort, this.filter, this.moduleSlot, this.comparing, !!this.armoury,
      this.page==='journal' && [this.journalSection, view.sortie.signals, view.sortie.flybys],
      bag,
      p.stats,
      p.scrap,
      p.cores,
      view.campaign,
      view.active < 0,
      near,
      view.helm,
      view.players.length,
      view.stage,
    ]);
    if (!force && sign === this.drawn) return;
    this.drawn = sign;
    this.survey = undefined;
    const focused = this.fresh ? restore : (document.activeElement as HTMLElement | null)?.dataset.k;
    this.root.style.setProperty('--me', slotColor(p.slot));
    const subtitle = this.armoury ? 'Armoury' : this.page === 'gear' && this.trail.some(step=>step.page==='workshop') ? 'Equipment bench' : PAGE_NAMES[this.page];
    this.heading.replaceChildren(glyph(GLYPHS[this.page]), el('h1', '', subtitle));
    this.root.setAttribute('aria-label', subtitle);
    this.backButton.textContent = this.armoury || this.trail.length ? 'Back' : 'Close';
    this.purse.hidden = !['gear', 'workshop', 'training', 'plans'].includes(this.page);
    this.purse.replaceChildren(
      ...(!this.armoury && ['gear','training'].includes(this.page) ? [inspect(() => {
        const kit = projection(bag,this.selection(bag));
        this.game!.officers.show(p.hero,{player:p,bag:kit,preview:kit!==bag});
      })] : []),
      el('b', '', p.name),
      el('span', 'scrap', '', el('strong', '', String(p.scrap)), document.createTextNode(' scrap')),
      el('span', 'cores', '', el('strong', '', String(p.cores)), document.createTextNode(p.cores === 1 ? ' core' : ' cores')),
    );
    const pages: Record<PanelPage, () => Node[]> = {
      pause: () => this.pause(p),
      gear: () => this.gear(p, bag),
      training: () => this.training(p, near),
      workshop: () => this.workshop(p),
      plans: () => (this.plans??=new WorkshopPlans(view.campaign,()=>this.render(true))).page(
        view.campaign,p,bag,this.game!.icons,a=>this.act(a),uid=>{
          this.picked=uid;
          this.filter=0;
          this.comparing=false;
          this.show('gear');
        }),
      chart: () =>
        this.stars.page(view, p, { act: (a, sound) => this.act(a, sound), close: () => this.close(), back: () => this.back(false) }, this.fresh),
      difficulty: () => this.difficulty(),
      journal: () => this.journal(),
      jukebox: () => (this.club ??= new Jukebox()).page(),
      settings: () => this.settings(),
      controls: () => [(this.controls ??= controlsPage(this.game!.session.locals.find((l) => l.pid === this.pid)?.device ?? 'keys',this.me!.hero,this.bag)).root],
    };
    const layout=this.armoury?'armoury':this.page;
    this.root.className = `panel on-${layout}${this.fresh ? ' fresh' : ''}`;
    // On small screens the parts of a page scroll by themselves, and a redraw must not send them back to the top.
    const [cls, down] = [`body ${layout}`, [...this.body.children].map((e) => e.scrollTop)];
    const same = this.body.className === cls;
    this.body.className = cls;
    this.body.replaceChildren(...pages[this.page]());
    if (same) [...this.body.children].forEach((e, i) => !e.classList.contains('detail') && (e.scrollTop = down[i] ?? 0));
    this.fresh = false;
    if (!same) this.body.scrollTop = 0;
    const back = focused && this.root.querySelector<HTMLElement>(`[data-k="${focused}"]:not(:disabled)`);
    if (back) back.focus({ focusVisible: true });
    else focusFirst(this.body);
  }

  // ---- loadout

  /** Whoever this menu belongs to, full height, with their name across them. */
  private portrait(p: Player, bag: Bag, ...more: Node[]): HTMLElement {
    const room = this.fitting ??= new Fitting();
    room.load(p,bag,this.selection(bag));
    return el(
      'section',
      'doll',
      '',
      room.lens,
      el(
        'div',
        'who',
        '',
        el('h2', '', HEROES[p.hero].name),
        el('p', '', HEROES[p.hero].title),
        el('div', 'rank', '', el('b', '', String(levelOf(p.stats))), el('span', '', 'Level')),
        ...more,
      ),
    );
  }
  private toggleRack():void {
    const closing=!!this.armoury;
    this.releaseModels();
    if (!closing) this.armoury=new Armoury();
    this.fresh=true;
    this.render(true,closing?'gear-model':'rack-'+this.picked);
    sfx(closing?'ui_back':'ui_ok',.63);
  }
  private pick(uid:number): void {
    this.picked=uid;
    this.moduleSlot='module1';
    sfx('ui_move',.5);
    this.render();
  }
  private stepRack(delta:number): void {
    if(!this.armoury||!this.bag)return;
    const next=this.armoury.step(this.bag,this.picked,delta);
    this.pick(next);
    this.root.querySelector<HTMLElement>('[data-k="rack-'+next+'"]')?.focus({preventScroll:true});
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
    b.append(this.game!.icons.item(i, this.me!.hero));
    if (i.plus) b.append(el('i', '', `+${i.plus}`));
    b.setAttribute('aria-label', `${baseOf(i.base).name}, ${RARITY[i.rarity]}`);
    b.onclick = () => this.pick(i.uid);
    return b;
  }

  private selection(bag: Bag) {
    return this.page === 'gear' ? bag.items.find(i => i.uid === this.picked) : undefined;
  }
  private gear(p: Player, bag: Bag): Node[] {
    const c = this.view!.campaign;
    const now = derive(p.hero, p.stats, bag, 'foot', c);
    const item = this.selection(bag) ?? bag.items[0];
    if(this.armoury && item) return [
      this.armoury.page(item,p.hero,bag,this.game!.icons,uid=>this.pick(uid)),
      this.detail(p,bag,item,now),
    ];
    const wornBy = (i: Item) => WORN.find((s) => bag.worn[s] === i.uid);
    const slots = WORN.map((s) => {
      const i = bag.items.find((o) => o.uid === bag.worn[s]);
      const box = el(
        'div',
        'slot',
        '',
        this.cell(i, `worn-${s}`, true),
        el('b', '', i ? baseOf(i.base).name : 'Empty'),
        el('span', '', SLOT_NAMES[s]),
      );
      if (i) box.style.setProperty('--r', RARITY_COLORS[i.rarity]!);
      return box;
    });
    const [kind,name] = FILTERS[this.filter]!;
    const available = bag.items.filter(i => !wornBy(i));
    const loose = available.filter(i=>!kind || baseOf(i.base).slot===kind).sort((a,b)=>
      this.sort===2 ? b.uid-a.uid : this.sort===1 ? b.level-a.level || b.rarity-a.rarity : b.rarity-a.rarity || b.level-a.level);
    const cycle = (field:'filter'|'sort',direction:number) => {
      const size = field==='filter' ? FILTERS.length : SORTS.length;
      this[field] = (this[field]+direction+size)%size;
      if (field === 'filter') {
        const want = FILTERS[this.filter]![0];
        const match = (item:Item) => !want || baseOf(item.base).slot === want;
        const active = this.selection(bag);
        if (!active || !match(active)) this.picked = available.find(match)?.uid ?? bag.items.find(match)?.uid ?? bag.worn.weapon;
      }
      sfx('ui_move',.55);
      this.render();
    };
    const control = (field:'filter'|'sort',title:string,path:string) => {
      const b = button(title,'',()=>cycle(field,1));
      b.prepend(glyph(path));
      b.dataset.k = field;
      b.setAttribute('aria-label',(field==='filter'?'Filter items, ':'Sort by ')+title);
      b.title = field==='filter' ? 'Filter by slot' : 'Change order';
      b.setAttribute('aria-pressed',String(!!this[field]));
      cycleWithArrows(b,d => cycle(field,d));
      return b;
    };
    const grid = el(
      'div',
      'grid',
      '',
      ...Array.from({ length: kind ? loose.length : BAG_SIZE - (bag.items.length - available.length) }, (_, n) =>
        this.cell(loose[n], `bag-${loose[n]?.uid ?? `e${n}`}`, false),
      ),
    );
    if (kind && !loose.length) grid.append(el('p','no-kit','No spare '+name.toLowerCase()+' in the bag.'));
    return [
      this.portrait(
        p,
        bag,
        el(
          'dl',
          'sums',
          '',
          ...SHOWN.slice(0, 6).map(([k, name, f]) => el('div', '', '', el('dt', '', name), el('dd', '', f(now[k] as number)))),
        ),
      ),
      el(
        'section',
        'carried',
        '',
        el('div', 'slots', '', ...slots),
        el('div','stow','',
          el('h3','','',document.createTextNode('Bag'),el('small','',bag.items.length+' / '+BAG_SIZE)),
          control('filter',name,'M3 5h18l-7 8v6l-4 2v-8Z'),
          control('sort',SORTS[this.sort]!,'M4 5h11M4 11h8M4 17h5M18 11v9m-3-3 3 3 3-3')),
        grid,
      ),
      item ? this.detail(p, bag, item, now) : el('section', 'detail'),
    ];
  }

  private detail(p: Player, bag: Bag, i: Item, now: Derived): HTMLElement {
    const b = baseOf(i.base);
    const c = this.view!.campaign;
    const {worn,current,slot,after:then}=projectGear(p,bag,c,i,this.moduleSlot);
    const stats=performanceOf(i,then);
    const view=button('','rack-open',()=>this.toggleRack());
    view.append(glyph('M9 3H3v6M15 3h6v6M21 15v6h-6M3 15v6h6M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0'));
    view.append(el('span','','View'));
    view.title='View model · V';
    view.dataset.k='gear-model';
    view.setAttribute('aria-label','View '+b.name+' in the armoury');
    const box = el('section', 'detail');
    box.style.setProperty('--r', RARITY_COLORS[i.rarity]!);
    const read = el('div', 'read');
    box.append(
      el(
        'div',
        'show',
        '',
        ...(!this.armoury?[this.game!.icons.item(i,p.hero,384),view]:[]),
        el('strong','status','',glyph(worn?'M4 12l5 5L20 6':'M4 7h16v13H4zM9 7V3h6v4'),document.createTextNode(worn?'Equipped':'In bag')),
        el('div', '', '', el('h2', '', b.name + (i.plus ? ` +${i.plus}` : '')), el('p', 'kind', `${RARITY[i.rarity]}, level ${i.level}`)),
      ),
    );
    const switching=!worn && !!current;
    const compare=switching&&this.comparing;
    if(switching) {
      const tab=(label:string,second:boolean)=>{
        const b=button(label,'',()=>{this.comparing=second; this.render();});
        b.dataset.k=second?'compare':'item-stats';
        b.setAttribute('aria-pressed',String(second===compare));
        return b;
      };
      box.classList.add('can-compare');
      box.append(el('div','rack-tabs','',tab('Details',false),tab('Compare',true)));
    }
    box.append(read);
    const measures=(values:[string,string][],extra=false)=>el('dl','rack-facts'+(extra?' more':''),'',
      ...values.map(([k,v])=>el('div','','',el('dt','',k),el('dd','',v))));
    if(stats.rows.length)read.append(measures(stats.rows));
    if(this.armoury && stats.extra.length)read.append(measures(stats.extra,true));
    read.append(el('p','blurb',b.blurb));
    if (stats.effect) read.append(el('p','rack-effect','',glyph('M12 2l2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3Z'),el('span','',stats.effect)));
    const lines = [
      ...(stats.power?[stats.power]:[]),
      ...attributes(i).map(({name,value})=>value+' '+name),
    ];
    if (lines.length) read.append(el('ul', 'lines', '', ...lines.map((l) => el('li', '', l))));
    const keys = el('div', 'acts');
    if(compare) read.replaceChildren();
    const add = (k: string, text: string, run: () => void, ok = true, first = false) => {
      const x = button(text, first ? 'main' : '', run);
      x.disabled = !ok;
      x.dataset.k = k;
      if (first) x.dataset.first = '';
      keys.append(x);
    };
    const calm = this.view!.active < 0;
    if (!worn && fits(i, slot)) {
      const paired=b.slot==='module' && !!bag.worn.module1 && !!bag.worn.module2;
      if(paired) {
        const choose=(key:'module1'|'module2')=>{
          const label=key==='module1'?'Slot 1':'Slot 2';
          const option=button(label,'',()=>{this.moduleSlot=key; this.render();});
          option.dataset.k=key;
          option.setAttribute('aria-pressed',String(slot===key));
          return option;
        };
        read.prepend(el('div','rack-modules','',choose('module1'),choose('module2')));
      }
      const diffs = SHOWN.filter(([k, , f]) => f(now[k] as number) !== f(then[k] as number)).map(([k, name, f]) => {
        const up = k==='roll' ? then.roll<now.roll : (then[k] as number) > (now[k] as number);
        return el(
          'li',
          up ? 'up' : 'down',
          '',
          el('span', '', name),
          el('b', '', f(now[k] as number)),
          el('i'),
          el('b', '', f(then[k] as number)),
        );
      });
      if (current && (compare||paired)) read.append(el('p','rack-replace','',el('span','','Replaces'),el('b','',baseOf(current.base).name+(current.plus?' +'+current.plus:''))));
      if(compare && current) {
        const before=performanceOf(current,now);
        const pair=(name:string,values:[string,string][])=>el('div','','',el('h4','',name),
          ...values.map(([key,value])=>el('p','','',el('span','',key),el('b','',value))));
        if(stats.rows.length) {
          const format=(s:ReturnType<typeof performanceOf>)=>[...s.rows,...s.extra.slice(0,2)];
          read.append(el('div','side-by-side','',pair('Equipped',format(before)),pair('Selected',format(stats))));
        }
        if (diffs.length) read.append(el('h3', '', 'If you equip it'), el('ul', 'diffs', '', ...diffs));
        else read.append(el('p','blurb','Your base stats stay the same.'));
        if(stats.effect)read.append(el('p','rack-effect',stats.effect));
        if(before.effect && baseOf(current.base).perk!==b.perk && !then.perks.includes(baseOf(current.base).perk!))
          read.append(el('p','rack-loss','Effect lost · '+before.effect));
      }
      add('equip', paired?'Equip in slot '+(slot==='module2'?'2':'1'):'Equip', () => this.act({ a: 'equip', uid: i.uid, slot }), calm, true);
      const salvage=()=>this.act({a:'salvage',uid:i.uid},'pickup');
      add('salvage',`Salvage for ${salvageValue(i)} scrap`,()=>{
        if(i.rarity<2 && !i.plus)return salvage();
        const cancel=button('Keep item','',()=>this.render(true));
        cancel.dataset.k='keep';
        const confirm=button(`Salvage · ${salvageValue(i)} scrap`,'scrap-confirm',salvage);
        confirm.dataset.k='confirm';
        keys.replaceChildren(cancel,confirm);
        cancel.focus({focusVisible:true});
        sfx('ui_move',.6);
      });
    } else if (worn && slot !== 'weapon' && slot !== 'sidearm') add('off', 'Take off', () => this.act({ a: 'unequip', slot }), calm, true);
    if (this.trail.some(step=>step.page==='workshop') && i.plus < MAX_PLUS) {
      const cost = upgradeCost(i);
      add(
        'upgrade',
        `Improve: ${cost.scrap} scrap${cost.cores ? `, ${cores(cost.cores)}` : ''}`,
        () => this.act({ a: 'upgrade', uid: i.uid }, 'levelup'),
        p.scrap >= cost.scrap && p.cores >= cost.cores,
      );
    }
    if (this.view!.stage !== 'orihime' && atStation(this.view!, p, 'training') && this.unlocked('training')) {
      keys.append(this.link('training', 'Train at beacon'));
    }
    box.append(keys);
    return box;
  }

  // ---- levels and ship

  private training(p: Player, near: boolean): Node[] {
    const here = near;
    const cost = levelCost(p.stats);
    const now = derive(p.hero, p.stats, this.bag!, 'foot', this.view!.campaign);
    const short = cost - p.scrap;
    const level = levelOf(p.stats);
    return [
      this.portrait(
        p,
        this.bag!,
        el('p', 'trait', HEROES[p.hero].passive),
        el('p', 'trait', `Special: ${HEROES[p.hero].special.toLowerCase()}.`),
      ),
      el(
        'section',
        'rows',
        '',
        el(
          'div',
          'price',
          '',
          el('b', '', String(cost)),
          el('div','','',
            el('h3','','Level '+level+' → '+(level+1)),
            el('p','',!here ? 'Train on deck or at a field beacon.' : short>0 ? 'Scrap required. Earn '+short+' more.' : 'Scrap per attribute point.')),
        ),
        ...(Object.keys(STATS) as Stat[]).map((s) => {
          const b = button('Train', 'main', () => this.act({ a: 'level', stat: s }, 'levelup'));
          const full = p.stats[s] >= MAX_STAT;
          b.disabled = !here || short > 0 || full;
          b.dataset.k = `stat-${s}`;
          const then = derive(p.hero, { ...p.stats, [s]: p.stats[s] + 1 }, this.bag!, 'foot', this.view!.campaign);
          const [k, , f] = SHOWN[{ vigor: 0, grit: 1, edge: 2, aim: 3 }[s]]!;
          return el(
            'div',
            'row',
            '',
            el('strong', '', String(p.stats[s])),
            el('div', '', '', el('b', '', STATS[s][0]), el('span', '', STATS[s][1])),
            pips(p.stats[s], MAX_STAT),
            el('p', 'next', '', el('b', '', f(now[k] as number)), ...(full ? [] : [el('i'), el('b', '', f(then[k] as number))])),
            b,
          );
        }),
      ),
    ];
  }

  private workshop(p: Player): Node[] {
    const ship = this.view!.campaign.ship;
    const yard = this.yard ??= new Drydock();
    return [
      el(
        'section',
        'yard',
        '',
        yard.area,
        el(
          'div',
          'yard-intro',
          '',
          el('small', 'kicker', 'Ship systems'),
          el('h2', '', 'ISV Orihime'),
          el('p', '', 'Upgrades apply to the whole crew.'),
          el('nav','bench-pages','',this.link('gear', 'Improve equipment'),this.link('plans','Rescue plans · '+planCount(this.view!.campaign))),
          el('small','turn-hint','',glyph('M8 17 4 14l4-3M4 14c-1.3-.78-2-1.8-2-3 0-3 4.48-5 10-5s10 2 10 5-3 4.68-8 5'),document.createTextNode('Rotate ship')),
        ),
      ),
      el(
        'section',
        'rows',
        '',
        ...(Object.keys(SHIP_PARTS) as ShipPart[]).map((k) => {
          const cost = partCost(ship[k]);
          const full = ship[k] >= MAX_PART;
          const b = button(full ? 'Complete' : 'Fit', full ? '' : 'main', () => this.act({ a: 'part', part: k }, 'levelup'));
          b.disabled = full || p.scrap < cost.scrap || p.cores < cost.cores;
          b.dataset.k = `part-${k}`;
          b.setAttribute(
            'aria-label',
            full ? `${SHIP_PARTS[k].name} is complete` : `Fit ${SHIP_PARTS[k].name} for ${cost.scrap} scrap and ${cores(cost.cores)}`,
          );
          const row = el(
            'div',
            'row part',
            '',
            el('b','part-name','',glyph(PART_ICONS[k]),document.createTextNode(SHIP_PARTS[k].name)),
            pips(ship[k], MAX_PART),
            el('span', '', SHIP_PARTS[k].blurb),
            el(
              'p',
              'cost',
              '',
              ...(full
                ? []
                : [
                    el('b', p.scrap < cost.scrap ? 'short' : '', String(cost.scrap)),
                    document.createTextNode(' scrap '),
                    el('b', p.cores < cost.cores ? 'short' : '', String(cost.cores)),
                    document.createTextNode(cost.cores === 1 ? ' core' : ' cores'),
                  ]),
            ),
            b,
          );
          row.onpointerenter = row.onpointerdown = b.onfocus = () => yard.inspect(k);
          return row;
        }),
      ),
    ];
  }

  // ---- what people have asked of you

  private journal(): Node[] {
    const view = this.view!;
    const c = view.campaign;
    const mine = ERRAND_IDS.filter((id) => c.errands[id] !== undefined);
    const order = (id: ErrandId) => (isRipe(c, id) ? 0 : isOpen(c, id) ? 1 : 2);
    const word = wantsWord(view).map((w) => castOf(w).name);
    const hub = view.stage === 'orihime';
    const id = hub ? (nextMission(c) ?? 'orihime') : view.stage;
    const stage = STAGES[id];
    const chart = this.unlocked('chart');
    const locate = (to: StageId) => {
      if (to !== 'orihime') this.stars.locateNext(to);
      this.show('chart');
    };
    const entry = el(
      'section',
      'passage',
      '',
      el(
        'div',
        '',
        '',
        el('small', 'kicker', id === 'orihime' ? 'Voyage complete' : actOf(id)!.label + (hub ? ' · Next crossing' : ' · Current mission')),
        el('h2', '', stage.title),
        el('p', 'location', stage.place),
        el('p', '', id === 'orihime' ? 'Visit the helm to revisit a mission or investigate an unexplored signal.' : DOSSIER[id][1]),
        ...(chart ? [button(id === 'orihime' ? 'Open star chart' : 'Locate on chart', '', () => locate(id))] : []),
      ),
    );
    entry.style.setProperty('--sky', `url("${locationArt(stage.theme)}")`);

    const select = (key: typeof this.journalSection, title: string) => {
      const b = button(title, '', () => {
        if (key !== 'rescues') this.wing.dispose();
        this.journalSection = key;
        this.render(true);
        this.body.querySelector('.rows')?.scrollTo(0, 0);
      });
      b.setAttribute('aria-pressed', String(this.journalSection === key));
      b.dataset.k = 'log-' + key;
      return b;
    };
    const story = MISSIONS.filter((k) => !STAGES[k].hidden);
    const history = this.journalSection === 'voyage';
    const progress = `${story.filter((k) => c.done.includes(k)).length} of ${story.length} main missions completed`;
    const status = word.length
      ? `Waiting to speak with you aboard Orihime · ${word.join(' / ')}`
      : mine.length
        ? `${mine.filter((k) => isPaid(c, k)).length} of ${mine.length} fulfilled`
        : 'Talk to the crew aboard Orihime to find new requests.';
    const head = el(
      'header',
      '',
      '',
      el('div', 'log-sections', '', select('voyage', 'Voyage log'), select('crew', 'Crew requests'), select('rescues', 'Rescue wing')),
      el('p', 'aside', history ? progress : status),
    );
    if (this.journalSection === 'rescues') return this.wing.page(view,head,chart?locate:undefined);
    const rows = el('section', history ? 'rows voyage-log' : 'rows');
    if (history) {
      if (hub && c.done.includes(VOYAGE_END)) {
        // Finishing the act leaves the chart open for detours. A new
        // voyage changes everyone's progress and needs a second action.
        const end = el('section', 'log-complete');
        const again = button('Sail again', '', () => {
          const stay = button('Keep exploring', '', () => {
            end.replaceChildren(label, again);
            again.focus();
          });
          const launch = button(`Start voyage ${c.loop + 2}`, 'main', () => {
            this.act({ a: 'again' }, 'levelup');
            this.close();
          });
          end.replaceChildren(
            el(
              'p',
              '',
              'The whole crew will start again at lunar orbit. Enemies grow stronger. You keep your levels, equipment, ship upgrades and discoveries.',
            ),
            el('div', 'repeat-actions', '', stay, launch),
          );
          stay.focus();
        });
        const label = el('p', '', `Voyage ${c.loop + 1} complete. Explore at your own pace or begin a harder voyage.`);
        again.dataset.k = 'again';
        end.append(label, again);
        rows.append(end);
      }
      const log = (stop: StageId, n: number) => {
        const state = contact(c, stop);
        if (state === 'hidden' || state === 'locked') return;
        const saved = c.done.includes(stop);
        const current = id === stop;
        const info = PLACES[stop],
          s = STAGES[stop],
          signal = state === 'signal';
        const line = s.hidden ? 'branch' : 'main-leg';
        const title = signal ? info.signal![0] : s.title;
        const row = el(
          'button',
          `log-stop ${line}${current ? ' current' : ''}`,
          '',
          el('i', '', s.hidden ? '◇' : String(n).padStart(2, '0')),
          el('span', '', '', el('b', '', title), el('small', '', signal ? info.signal![1] : s.place)),
          el('strong', '', current ? (hub ? 'Next' : 'Current') : saved ? 'Complete' : signal ? 'Signal' : s.hidden ? 'Side mission' : 'Open'),
          glyph('M9 5l7 7-7 7'),
        );
        const record = stop !== 'orihime' && !signal && c.records[stop];
        if (record) {
          const score = row.querySelector('strong')!;
          score.className = 'best-run';
          score.replaceChildren(rating(record.stars), el('small','',`${elapsed(record.ticks)} · ${rescuedCount(record.signals)}/2 rescued`));
          if (current) row.querySelector('b')!.append(el('em','',hub ? 'Next' : 'Current'));
        }
        row.type = 'button';
        row.disabled = !chart;
        row.title = 'Locate on chart';
        row.dataset.k = `log-stop-${stop}`;
        row.onclick = () => locate(stop);
        rows.append(row);
      };
      story.forEach((stop, i) => {
        log(stop, i + 1);
        for (const detour of satellites(stop)) log(detour, i + 1);
      });
    } else {
      for (const key of mine.sort((a, b) => order(a) - order(b))) {
        const q = errandOf(key);
        const n = Math.min(c.errands[key]!, q.n);
        const paid = isPaid(c, key);
        const row = el(
          'div',
          `row errand${paid ? ' paid' : isRipe(c, key) ? ' ripe' : ''}`,
          '',
          el('b', '', q.name),
          el('span', 'from', castOf(q.who).name),
          el('p', '', isRipe(c, key) ? `Done. Go and tell ${castOf(q.who).name}.` : q.what),
        );
        row.append(
          paid
            ? el('p', 'next', '', el('b', '', 'Finished'))
            : el('p', 'next', '', ...(q.n > 1 ? [el('b', '', `${n} of ${q.n}`)] : []), el('span', '', q.gift)),
        );
        const to = q.at;
        if (to && chart && isOpen(c, key) && contact(c, to) !== 'hidden') {
          const link = button('Locate on chart', '', () => locate(to));
          link.dataset.k = 'request-' + key;
          row.append(link);
        }
        rows.append(row);
      }
    }
    return [entry, head, rows];
  }

  // ---- the rest

  private difficulty(): Node[] {
    const c = this.view!.campaign;
    const may = STAGES[this.view!.stage].mode === 'hub' || !c.done.length;
    return [
      el(
        'p',
        'aside',
        may
          ? 'Applies to the whole crew. Enemies also grow with the number of players and with every repeat voyage.'
          : 'Change this aboard ship.',
      ),
      tiers((n) => this.act({ a: 'difficulty', n }), c.difficulty, may),
    ];
  }
  private link(page: PanelPage, title: string = PAGE_NAMES[page]) {
    const b = button(title, '', () => this.show(page));
    b.dataset.k = 'open-' + page;
    return b;
  }

  /** The field menu holds only portable functions. Workstations open directly. */
  private pause(p: Player): Node[] {
    const s = this.game!.session;
    const view = this.view!;
    const stage = STAGES[view.stage];
    const resume = button('Resume', 'resume', () => this.close());
    resume.dataset.first = '';
    resume.dataset.k = 'resume';
    const quit = button(s.chapter ? 'Leave chapter' : 'Save and leave', 'depart', () => {
      this.close();
      this.game!.leave();
    });
    quit.dataset.k = 'quit';
    const nav = el('nav', 'pause-actions', '', resume);
    for (const page of ['gear', 'journal', 'chart', 'settings'] as const) {
      if (page !== 'settings' && !this.unlocked(page)) continue;
      const b = this.link(page);
      b.prepend(glyph(GLYPHS[page]));
      b.append(glyph('M9 5l7 7-7 7'));
      nav.append(b);
    }
    nav.append(quit);
    const room = s.online
      ? el('div', 'pause-room', '', el('span', '', 'Crew channel'), el('strong', '', s.room), el('span', '', 'Online play continues.'))
      : null;
    const title = el(
      'div',
      'pause-title',
      '',
      el('small', 'kicker', s.online ? 'Online voyage' : s.chapter ? 'Chapter replay · Progress is temporary' : 'Voyage paused'),
      el('h1', '', stage.title),
      el('p', '', stage.place),
      el('div','pause-seat','',this.game!.icons.bust(p.hero),
        el('div','','',el('b','',HEROES[p.hero].name),el('small','',HEROES[p.hero].title)),
        el('span','', DIFFICULTIES[view.campaign.difficulty]!.name, el('small','','Level '+levelOf(p.stats)))),

    );
    this.survey = new Survey(view,p,s,() => this.close());
    return [el('section', 'pause-console', '', title, nav, ...(room ? [room] : [])), this.survey.root];
  }
  private settings(): Node[] {
    const difficulty=this.view!.campaign.difficulty;
    if(!this.preferences || this.preferences.dataset.difficulty!==String(difficulty)){
      this.preferences?.dispose();
      this.preferences=settingsPage(difficulty,target=>this.show(target));
      this.preferences.dataset.difficulty=String(difficulty);
    }
    return [this.preferences];
  }
}

/** The four difficulties, side by side and each a little steeper than the last. */
export function tiers(pick: (n: number) => void, now: number, may = true): HTMLElement {
  return el(
    'div',
    'tiers',
    '',
    ...DIFFICULTIES.map((d, n) => {
      const b = el(
        'button',
        `tier t${n}`,
        '',
        el('div', 'silhouette', '', el('i')),
        el('b', '', d.name),
        el('p', '', d.blurb),
        el(
          'dl',
          '',
          '',
          ...(
            [
              ['Enemy health', d.hp],
              ['Enemy damage', d.damage],
              ['Salvage', d.luck],
            ] as const
          ).map(([name, v]) => {
            const row = el('div', '', '', el('dt', '', name), el('dd', '', pct(v)));
            row.style.setProperty('--v', String(v / 1.8));
            return row;
          }),
        ),
      );
      b.type = 'button';
      b.disabled = !may;
      b.dataset.k = `tier-${n}`;
      if (n === now) ((b.dataset.first = ''), b.setAttribute('aria-pressed', 'true'));
      b.onclick = () => pick(n);
      return b;
    }),
  );
}

function pips(n: number, of: number): HTMLElement {
  const d = el('div', 'pips');
  d.setAttribute('aria-label', `${n} of ${of}`);
  for (let i = 0; i < of; i++) d.append(el('i', i < n ? 'on' : ''));
  return d;
}
