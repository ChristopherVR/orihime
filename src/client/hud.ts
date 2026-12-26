import { ENEMIES, SHIP, isBoss } from '../sim/data.ts';
import { FEATURES, LOCKED, errandOf, isUnlocked, talkFor, type ErrandId, type Feature } from '../sim/errands.ts';
import { RARITY } from '../sim/items.ts';
import { STAGES, fleetLeft, type StageId } from '../sim/stages.ts';
import type { Craft, GameEvent, Player } from '../sim/types.ts';
import { nearLamp } from '../sim/world.ts';
import { envOf, inside } from '../sim/zone.ts';
import { castOf } from '../story/cast.ts';
import { bindingsVersion, keyFor, withKeys } from './bindings.ts';
import { RARITY_COLORS, slotColor } from './colors.ts';
import { el } from './dom.ts';
import type { Icons } from './icons.ts';
import { berth } from './jump.ts';
import type { Session, View } from './session.ts';
import { sfx } from './audio.ts';
import { spotNear } from './talk.ts';
import { shipName, specialOf } from './special.ts';

function bar(cls: string): { root: HTMLElement; set: (k: number) => void } {
  const ghost = el('i', 'ghost');
  const fill = el('i');
  const root = el('div', `bar ${cls}`, '', ghost, fill);
  let last = '';
  return {
    root,
    set: (k) => {
      const v = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`;
      if (v === last) return;
      last = v;
      fill.style.transform = v;
      ghost.style.transform = v;
    },
  };
}
const write = (e: HTMLElement, s: string) => void (e.textContent !== s && (e.textContent = s));

interface Plate {
  root: HTMLElement;
  hero: string;
  update: (p: Player, stage: StageId, learnt: boolean) => void;
}
function plate(p: Player, mine: boolean, icons: Icons): Plate {
  const [hp, st, meter, heat] = [bar('hp'), bar('st'), bar('meter'), bar('heat')];
  const name = el('b');
  const state = el('span');
  const num = el('strong');
  const flasks = el('div', 'flasks');
  const charge = el('small');
  let shown = false;
  const root = el('section', mine ? 'plate' : 'plate far', '', el('div', 'face', '', icons.bust(p.hero)), el('div', 'vitals', '', el('header', '', '', name, state, num), hp.root));
  if (mine) root.lastElementChild!.append(st.root, el('footer', '', '', flasks, el('div', 'charge', '', meter.root, charge), heat.root));
  root.style.setProperty('--me', slotColor(p.slot));
  return {
    root, hero: p.hero,
    update: (q, stage, learnt) => {
      const sp = specialOf(q, stage);
      write(name, q.name);
      write(state, q.state === 'down' ? 'Down!' : q.state === 'dead' ? 'Lost' : q.craft === 'ship' ? shipName(stage) : '');
      write(num, q.state === 'down' || q.state === 'dead' ? '' : String(Math.ceil(q.hp)));
      root.classList.toggle('hurt', q.hp < q.d.maxHp * 0.3 && q.state !== 'dead');
      hp.set(q.hp / q.d.maxHp);
      st.set(q.stamina / q.d.maxStamina);
      meter.set(q.meter / 100);
      const ready = q.meter >= sp.at;
      // Nothing to explain until there is something to use
      shown ||= ready || learnt;
      meter.root.hidden = charge.hidden = !shown;
      heat.root.hidden = q.heat < 1 && !q.jam;
      meter.root.classList.toggle('full', ready);
      write(charge, ready ? sp.name : '');
      heat.set(q.heat / 100);
      heat.root.classList.toggle('jam', q.jam);
      if (flasks.childElementCount !== q.d.flasks) flasks.replaceChildren(...Array.from({ length: q.d.flasks }, () => el('i')));
      [...flasks.children].forEach((f, i) => f.classList.toggle('used', i >= q.flasks));
    },
  };
}

/** How each way of fighting is played, shown when you take it up. */
const HINTS: Record<Craft, [string, string][]> = {
  foot: [['{attack}', 'blade'], ['{shoot}', 'gun'], ['{heavy}', 'heavy'], ['{dodge}', 'roll'], ['{parry}', 'turn aside magenta'], ['{special}', 'special'], ['{heal}', 'repair']],
  ship: [['{attack}', 'main guns'], ['{heavy}', 'missiles'], ['{dodge}', 'burn'], ['{parry}', 'screen'], ['{special}', '*, when charged'], ['{heal}', 'repair']],
  wing: [['{attack}', 'guns'], ['{heavy}', 'missiles'], ['{dodge}', 'burn'], ['{parry}', 'deflect'], ['{thread}', 'line, with a friend'], ['{heal}', 'repair']],
  strider: [['{attack}', 'arm cannons'], ['{heavy}', 'rockets'], ['{dodge}', 'leap and stomp'], ['{parry}', 'deflect'], ['{special}', 'special'], ['{heal}', 'repair']],
  skiff: [['{attack}', 'guns'], ['{heavy}', 'drop a charge'], ['{dodge}', 'boost and ram'], ['{parry}', 'deflect'], ['{heal}', 'repair']],
};
const RULES = {
  stealth: [['Hold {interact}', 'creep'], ['Stay out of', 'cones and lights'], ['{attack} from behind', 'silent kill'], ['Gunshots', 'raise the alarm']],
  dark: [['Face them', 'your lamp holds them'], ['Unlit', 'they barely feel it']],
} as Record<'stealth' | 'dark', [string, string][]>;

export class Hud {
  private readonly root: HTMLElement;
  private readonly icons: Icons;
  private readonly party = el('div', 'party');
  private readonly corner = el('div', 'corner');
  private readonly purse = el('b');
  private readonly room = el('span');
  private readonly days = el('strong');
  private readonly prompt = el('div', 'prompt');
  private readonly banner = el('div', 'banner');
  private readonly card = el('div', 'card');
  private readonly boss = el('div', 'bosses');
  private readonly loot = el('div', 'loot');
  private readonly hints = el('div', 'hints');
  private readonly mark = el('div', 'mark', '', el('i'), el('span'));
  private readonly sight = el('div', 'sight');
  private readonly task = el('div', 'task', '', el('b'), el('span'));
  private readonly siege = el('div', 'siege', '', el('span', '', 'Hold the line'), el('strong'));
  private readonly fleet = el('div', 'fleet', '', el('strong'), el('span'), el('div', 'line'));
  private readonly tally = el('div', 'tally');
  private readonly news = el('div', 'news');
  private readonly clock = el('div', 'clock', '', this.days, el('small', '', 'days left'));
  private readonly wallet = el('div', 'purse', '', this.purse, this.room);
  /** What this player already has, so that what is new can be pointed out. */
  private known: Set<Feature> | null = null;
  /** Where this mission started, to add up what it brought. */
  private began = { tick: 0, scrap: 0, cores: 0, finds: 0, done: false };
  private ships = -1;
  private readonly plates = new Map<number, Plate>();
  private readonly bars = new Map<number, { root: HTMLElement; hp: ReturnType<typeof bar>; poise: ReturnType<typeof bar> }>();
  private notice = '';
  private noticeUntil = 0;
  private stage = '';
  private area = '';
  private craft = '';
  private hintUntil = 0;
  /** Pressing Use would do something here. */
  canUse = false;

  constructor(root: HTMLElement, icons: Icons) {
    this.root = root;
    this.icons = icons;
    this.corner.append(this.clock, this.task, this.wallet);
    root.append(el('div', 'wound'), this.party, this.corner, el('div', 'crown', '', this.siege, this.fleet, this.boss, this.sight), this.mark, this.loot, this.news, this.hints, this.prompt, this.card, this.banner, this.tally);
  }

  show(on: boolean): void {
    this.root.hidden = !on;
  }
  clear(): void {
    this.plates.forEach((p) => p.root.remove());
    this.plates.clear();
    this.bars.forEach((b) => b.root.remove());
    this.bars.clear();
    this.loot.replaceChildren();
    this.news.replaceChildren();
    this.known = null;
    this.banner.className = 'banner';
    this.card.className = 'card';
    this.tally.className = 'tally';
    this.ships = -1;
    [this.stage, this.area, this.craft, this.noticeUntil] = ['', '', '', 0];
  }

  say(msg: string): void {
    this.notice = msg;
    this.noticeUntil = performance.now() + 3600;
  }
  private replay(e: HTMLElement, cls: string): void {
    e.className = cls;
    void e.offsetWidth;
    e.classList.add('on');
  }
  private announce(text: string, cls = '', under = ''): void {
    this.banner.replaceChildren(el('b', '', text), ...(under ? [el('span', '', under)] : []));
    this.replay(this.banner, `banner ${cls}`);
  }
  private title(over: string, name: string, under: string, cls = ''): void {
    this.card.replaceChildren(el('small', '', over), el('b', '', name), el('span', '', under));
    this.replay(this.card, `card ${cls}`);
  }

  /** Something has opened up, or an errand has moved on. */
  private tell(over: string, name: string, more: string, cls = ''): void {
    const row = el('div', cls, '', el('small', '', over), el('b', '', name), ...(more ? [el('span', '', more)] : []));
    this.news.append(row);
    while (this.news.childElementCount > 3) this.news.firstElementChild!.remove();
    setTimeout(() => row.remove(), 7000);
  }
  private errand(id: ErrandId, n: number): void {
    const q = errandOf(id);
    const who = castOf(q.who).name;
    if (n >= q.n) this.tell('Errand done', q.name, `Go and tell ${who}`, 'done');
    else if (!n) this.tell('New errand', q.name, q.what);
    else this.tell(q.name, `${n} of ${q.n}`, '', 'small');
    sfx(n >= q.n ? 'loot_rare' : 'pickup', 0.6);
  }
  /** Points out each part of the interface when the story reaches it. */
  private unlocks(view: View, bag: string): boolean {
    const crew = view.players.map((p) => p.hero);
    const has = (f: Feature) => isUnlocked(view.campaign, f, crew);
    const all = (Object.keys(FEATURES) as Feature[]).filter(has);
    const how: Partial<Record<Feature, string>> = { gear: `${bag} opens it`, chart: 'At the helm, forward', workshop: 'At the bench, aft', jukebox: 'In the Airlock Club' };
    const fresh = this.known ? all.filter((f) => !this.known!.has(f)) : [];
    this.known = new Set(all);
    for (const f of fresh) if (how[f]) this.tell('Now open', FEATURES[f], how[f]!, 'open');
    if (fresh.some((f) => how[f])) sfx('levelup', 0.5);
    this.clock.hidden = !has('days');
    this.wallet.hidden = !has('gear') && !this.room.textContent;
    this.purse.hidden = !has('gear');
    return has('days');
  }

  react(e: GameEvent, session: Session): void {
    const mine = (id: number) => session.locals.some((l) => l.pid === id);
    if (e.e === 'boss') this.title(ENEMIES[e.kind].boss === 'mini' ? 'Warning' : 'Great enemy', ENEMIES[e.kind].name, ENEMIES[e.kind].title ?? '', 'foe');
    else if (e.e === 'victory') this.announce('Target destroyed', 'good');
    else if (e.e === 'wipe') this.announce('Lost with all hands', 'bad', 'Back to the last beacon');
    else if (e.e === 'rest') this.say('Rested. Everyone is mended, and so are the patrols.');
    else if (e.e === 'open') this.say('Something was hidden here.');
    else if (e.e === 'errand') this.errand(e.id, e.n);
    else if (e.e === 'note' && (!e.who || mine(e.who))) this.say(e.text);
    else if (e.e === 'loot' && mine(e.who)) {
      this.began.finds++;
      const row = el('div', '', '', el('small', '', RARITY[e.rarity]!), el('b', '', e.name));
      row.style.setProperty('--r', RARITY_COLORS[e.rarity]!);
      this.loot.append(row);
      while (this.loot.childElementCount > 5) this.loot.firstElementChild!.remove();
      setTimeout(() => row.remove(), 5200);
    }
  }

  update(view: View, session: Session, project: (x: number, y: number, h?: number) => { x: number; y: number; seen: boolean }): void {
    const now = performance.now();
    const stage = STAGES[view.stage];
    const mine = session.locals.map((l) => l.pid);
    for (const p of view.players) {
      let q = this.plates.get(p.id);
      if (q && q.hero !== p.hero) q = undefined;
      if (!q) {
        q = plate(p, mine.includes(p.id), this.icons);
        this.plates.set(p.id, q);
        this.party.append(q.root);
      }
      q.update(p, view.stage, view.campaign.done.includes('saturn'));
    }
    for (const [id, q] of this.plates) if (!view.players.some((p) => p.id === id)) (q.root.remove(), this.plates.delete(id));

    // In a fight that cannot be won there is no health to show, only the clock
    const bosses = view.siege > 0 ? [] : view.enemies.filter((e) => isBoss(e.kind) && e.state !== 'dead' && e.state !== 'sleep' && (view.active < 0 || e.room === view.active));
    for (const e of bosses) {
      let b = this.bars.get(e.id);
      if (!b) {
        const [hp, poise] = [bar('hp'), bar('poise')];
        b = { hp, poise, root: el('div', '', '', el('b', '', ENEMIES[e.kind].name + (view.campaign.loop ? ` +${view.campaign.loop}` : '')), hp.root, poise.root) };
        this.bars.set(e.id, b);
        this.boss.append(b.root);
      }
      b.hp.set(e.hp / e.maxHp);
      b.poise.set(e.state === 'stagger' ? 0 : e.poise / e.maxPoise);
      b.root.classList.toggle('open', e.state === 'stagger');
    }
    for (const [id, b] of this.bars) if (!bosses.some((e) => e.id === id)) (b.root.remove(), this.bars.delete(id));

    const dated = this.unlocks(view, keyFor(session.locals[0]?.device ?? 'keys', 'bag'));
    if (this.stage !== view.stage) {
      this.stage = view.stage;
      this.area = '';
      this.title(stage.mode === 'hub' ? 'Home' : dated ? `${stage.days} days left` : '', stage.title, stage.place);
      const p = view.players.find((o) => o.id === mine[0]);
      this.began = { tick: view.tick, scrap: p?.scrap ?? 0, cores: p?.cores ?? 0, finds: 0, done: view.complete };
      this.tally.className = 'tally';
    }
    this.root.classList.toggle('couch', mine.length > 1);
    this.root.classList.toggle('fighting', view.active >= 0);
    const me = view.players.find((p) => p.id === mine[0]);
    this.root.classList.toggle('danger', mine.length === 1 && !!me && me.state !== 'dead' && me.hp < me.d.maxHp * 0.3 && stage.mode !== 'hub');
    this.last(view, me);
    const area = me && stage.areas?.find((a) => inside(a.shape, me.x, me.y, 0))?.name;
    if (area && area !== this.area) {
      if (this.area) this.title('', area, '', 'small');
      this.area = area;
    }
    // Also after a key has moved, so the new one is seen.
    const craft = me && `${me.craft}:${view.stage}:${bindingsVersion()}`;
    if (me && craft && craft !== this.craft) {
      this.craft = craft;
      this.hintUntil = now + (stage.mode === 'hub' ? 0 : 22000);
      const { device } = session.locals[0]!;
      const keys = [...(stage.rule ? RULES[stage.rule] : []), ...(device === 'touch' ? [] : HINTS[me.craft])];
      this.hints.replaceChildren(...keys.map(([k, what]) => el('span', '', '', el('kbd', '', withKeys(k, device)), document.createTextNode(what.replace('*', specialOf(me, view.stage).name)))));
    }
    this.hints.classList.toggle('on', now < this.hintUntil && !bosses.length);

    write(this.days, String(STAGES[stage.mode === 'hub' ? berth(view.campaign) : view.stage].days));
    write(this.purse, me ? `${me.scrap} scrap${me.cores ? `  ${me.cores} ${me.cores === 1 ? 'core' : 'cores'}` : ''}` : '');
    write(this.room, [session.online ? `Room ${session.room}   ${Math.round(session.rtt)} ms` : '', view.campaign.loop ? `Voyage ${view.campaign.loop + 1}` : ''].filter(Boolean).join('   '));

    const quiet = stage.rule === 'stealth' && view.active >= 0 && stage.rooms[view.active]?.quiet && view.wave === 0;
    const gaze = quiet ? Math.max(0, ...view.enemies.filter((e) => e.state === 'sleep').map((e) => e.pause / 42)) : 0;
    this.goal(view, !!quiet);
    this.sight.className = `sight${quiet ? ' on' : ''}${view.alarm ? ' alarm' : gaze > 0.05 ? ' seen' : ''}`;
    write(this.sight, view.alarm ? 'Alarm' : gaze > 0.05 ? 'Careful' : 'Unseen');

    this.compass(view, session, me, project);
    this.canUse = stage.rule === 'stealth';
    const help = this.hint(view, session);
    const tip = session.lost ? 'Connection lost. Getting you back in…' : now < this.noticeUntil ? this.notice : help;
    this.prompt.hidden = !tip;
    write(this.prompt, tip);
  }

  /** The end of the line at Saturn: a clock to outlast, and how many ships are still beside you. */
  private last(view: View, me: Player | undefined): void {
    this.siege.classList.toggle('on', view.siege > 0);
    if (view.siege > 0) {
      const s = Math.ceil(view.siege / 60);
      write(this.siege.lastElementChild as HTMLElement, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
      this.siege.classList.toggle('soon', s <= 10);
    }
    const n = fleetLeft(view);
    this.fleet.classList.toggle('on', n !== null);
    if (n !== null && n !== this.ships) {
      const all = STAGES[view.stage].fleet![0]!;
      const row = this.fleet.lastElementChild!;
      if (row.childElementCount !== all) row.replaceChildren(...Array.from({ length: all }, () => el('i')));
      [...row.children].forEach((i, k) => {
        const lost = k >= n;
        // Those that went just now burn out where they stood
        i.className = lost ? (this.ships > 0 && k < this.ships ? 'lost now' : 'lost') : '';
      });
      write(this.fleet.children[0] as HTMLElement, String(n));
      write(this.fleet.children[1] as HTMLElement, n === 1 ? 'ship left in the line' : 'ships left in the line');
      if (this.ships >= 0) { this.fleet.classList.remove('hit'); void this.fleet.offsetWidth; this.fleet.classList.add('hit'); }
      this.ships = n;
    }
    if (view.complete && !this.began.done && me) {
      this.began.done = true;
      const secs = Math.round((view.tick - this.began.tick) / 60);
      const rows: [string, string][] = [['Time', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`], ['Scrap', `+${Math.max(0, me.scrap - this.began.scrap)}`], ['Cores', `+${Math.max(0, me.cores - this.began.cores)}`], ['Finds', String(this.began.finds)]];
      this.tally.replaceChildren(el('b', '', 'Mission complete'), el('dl', '', '', ...rows.map(([k, v]) => el('div', '', '', el('dt', '', k), el('dd', '', v)))));
      // After the victory banner has had its moment
      setTimeout(() => this.stage === view.stage && this.replay(this.tally, 'tally'), 3400);
    }
  }

  /** What is being asked of you right now, in as few words as will do. */
  private goal(view: View, quiet: boolean): void {
    const room = STAGES[view.stage].rooms[view.active];
    const [b, s] = this.task.children as unknown as [HTMLElement, HTMLElement];
    let [what, more] = ['', ''];
    if (view.wipe) what = '';
    else if (room && view.siege > 0) [what, more] = ['Survive', 'It cannot be hurt'];
    else if (room && quiet && !view.alarm) [what, more] = ['Stay unseen', ''];
    else if (room) {
      const left = view.enemies.filter((e) => e.room === view.active && e.state !== 'dead').length;
      [what, more] = [room.waves.length > 1 ? `Wave ${Math.min(view.wave + 1, room.waves.length)} of ${room.waves.length}` : room.goal ? 'Finish it' : 'Clear the way', left ? `${left} left` : ''];
    } else if (this.ahead) [what, more] = this.ahead;
    write(b, what);
    write(s, more);
    this.task.classList.toggle('on', !!what);
  }
  private ahead: [string, string] | null = null;

  /** Points at whatever comes next when it is off the screen. */
  private compass(view: View, session: Session, me: Player | undefined, project: (x: number, y: number, h?: number) => { x: number; y: number; seen: boolean }): void {
    const stage = STAGES[view.stage];
    let goal: { x: number; y: number; what: string } | null = null;
    if (me && view.active < 0 && !view.wipe) {
      const { floor } = envOf(view);
      if (stage.mode === 'hub') {
        // Whoever still has to show you round comes before the chart they show you
        const met = isUnlocked(view.campaign, 'chart');
        const to = stage.spots?.find((s) => (met ? s.kind === 'helm' : s.who === 'maro'));
        if (to) goal = { ...to, what: met ? 'Star chart' : castOf('maro').name };
      } else if (view.complete) {
        const out = stage.exits.find((x) => x.secret === undefined);
        if (out) goal = { ...out, what: 'Way out' };
      } else {
        const next = stage.rooms.findIndex((r, i) => {
          if (view.done & (1 << i)) return false;
          const [x, y] = r.area.kind === 'circle' ? [r.area.x, r.area.y] : [(r.area.x0 + r.area.x1) / 2, (r.area.y0 + r.area.y1) / 2];
          return stage.mode === 'space' || floor.some((f) => inside(f, x, y, 0));
        });
        const a = stage.rooms[next]?.area;
        if (a) goal = { ...(a.kind === 'circle' ? { x: a.x, y: a.y } : { x: (a.x0 + a.x1) / 2, y: (a.y0 + a.y1) / 2 }), what: stage.rooms[next]!.goal ? 'Objective' : 'Ahead' };
      }
    }
    this.ahead = goal && me ? [goal.what, `${Math.round(Math.hypot(goal.x - me.x, goal.y - me.y) / 20)} m`] : null;
    if (!goal || !me) return void (this.mark.hidden = true);
    const at = project(goal.x, goal.y);
    // Points behind the camera project mirrored, so work from the map direction instead of the screen one.
    const [dx, dy] = [goal.x - me.x, (goal.y - me.y) * 0.8];
    const l = Math.hypot(dx, dy) || 1;
    this.mark.hidden = at.seen;
    if (at.seen) return;
    // Sideways on a phone, stay clear of the buttons.
    const side = session.locals[0]?.device === 'touch' && innerWidth > innerHeight ? 270 : 90;
    const [w, h] = [Math.max(60, innerWidth / 2 - side), innerHeight / 2 - 110];
    const k = Math.min(w / Math.abs(dx || 1e-6), h / Math.abs(dy || 1e-6));
    this.mark.style.transform = `translate(${(innerWidth / 2 + dx * k).toFixed(0)}px, ${(innerHeight / 2 + dy * k).toFixed(0)}px)`;
    (this.mark.firstElementChild as HTMLElement).style.rotate = `${Math.atan2(dy, dx)}rad`;
    write(this.mark.lastElementChild as HTMLElement, `${goal.what}, ${Math.round(l / 20)} m`);
  }

  private hint(view: View, session: Session): string {
    const stage = STAGES[view.stage];
    for (const l of session.locals) {
      const p = view.players.find((o) => o.id === l.pid);
      if (!p || p.state === 'dead') continue;
      const key = { interact: keyFor(l.device, 'interact'), special: keyFor(l.device, 'special'), bag: keyFor(l.device, 'bag') };
      if (p.state === 'down') return view.players.length > 1 ? `${p.name} is down. A friend can hold ${key.interact} beside them.` : '';
      const pal = view.players.find((o) => o.state === 'down' && Math.hypot(o.x - p.x, o.y - p.y) < 85 * (p.craft === 'ship' ? 2.4 : 1));
      if (pal) this.canUse = true;
      if (pal) return `Hold ${key.interact} to revive ${pal.name}`;
      if (view.active >= 0) {
        const sp = specialOf(p, view.stage);
        if (p.craft === 'ship' && p.meter >= sp.at && p.state === 'free') return sp.at < 100 ? `${l.device === 'touch' ? sp.short : key.special}: every gun at once` : `${key.special}: fire the Dawn Cannon (${Math.round(SHIP.charge / 60)} s to charge)`;
        continue;
      }
      const spot = spotNear(view, p);
      if (spot) {
        this.canUse = true;
        if (spot.kind === 'crew') return `${key.interact}: talk to ${castOf(spot.who!).name}`;
        if (spot.kind === 'look') return talkFor(view.campaign, spot) ? `${key.interact}: ${{ wall: 'read the wall', window: 'look out', wings: 'read the names on the wings', board: 'read the notice board' }[spot.look!]}` : '';
        const [tab, name] = ({ helm: ['chart', 'star chart'], bench: ['workshop', 'ship workshop'], dj: ['jukebox', 'jukebox'], trials: ['trials', 'difficulty'] } as const)[spot.kind];
        return isUnlocked(view.campaign, tab, view.players.map((o) => o.hero)) ? `${key.interact}: ${name}` : LOCKED[tab];
      }
      if (nearLamp(view, p)) this.canUse = true;
      if (nearLamp(view, p)) return `${key.interact}: rest${isUnlocked(view.campaign, 'gear') ? `   ${key.bag}: loadout and training` : ''}`;
      if (view.complete && stage.exits.some((x) => x.secret === undefined && Math.hypot(x.x - p.x, x.y - p.y) < 420)) return view.players.length > 1 ? 'Everyone to the exit' : '';
      if (p.state === 'thread' && !view.players.some((o) => o !== p && o.state === 'thread')) return view.players.length > 1 ? 'The line needs a friend holding the other end' : 'The line needs a second player';
    }
    return '';
  }
}
