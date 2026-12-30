import { besideVane, gathered, settled, yieldedVane } from '../sim/parley.ts';
import { beside, districtSummary, reliefCells } from '../sim/relief.ts';
import { distance, objective, type Point } from './course.ts';
import { ControlsDisplay } from './controlsDisplay.ts';
import { Signals } from './signals.ts';
import { COUNTER_TIME, wingRank, wingSize, wingWait, type Support } from '../sim/support.ts';
import { ORDERS } from '../sim/rescue.ts';
import { ENEMIES, SHIP, STRIDER, isBoss } from '../sim/data.ts';
import { video } from './video.ts';
import { FEATURES, LOCKED, errandOf, isUnlocked, talkFor, type ErrandId, type Feature } from '../sim/errands.ts';
import { RARITY } from '../sim/items.ts';
import { GROUND_EXIT_RADIUS, STAGES, fleetLeft, shuttleETA, type StageDef, type StageId } from '../sim/stages.ts';
import type { GameEvent, Player } from '../sim/types.ts';
import { nearLamp, TALK_RANGE } from '../sim/world.ts';
import { inside, playerDistance } from '../sim/zone.ts';
import { castOf } from '../story/cast.ts';
import { bindingsVersion, keyFor, withKeys } from './bindings.ts';
import { RARITY_COLORS, slotColor } from './colors.ts';
import { el, glyph } from './dom.ts';
import type { Icons } from './icons.ts';
import { daysLeft } from './atlas.ts';
import type { Session, View } from './session.ts';
import { sfx } from './audio.ts';
import { spotNear } from './talk.ts';
import { shipName, specialOf } from './special.ts';

import { bar } from './bar.ts';
import { EnemyBar } from './enemyBar.ts';
import type { BossView } from './threat.ts';

const write = (e: HTMLElement, s: string) => void (e.textContent !== s && (e.textContent = s));

interface Plate {
  root: HTMLElement;
  hero: string;
  controls?: ControlsDisplay;
  update: (p: Player, stage: StageId, learnt: boolean, rank:number, seat?:Support) => void;
}
function plate(p: Player, mine: boolean, icons: Icons): Plate {
  const [hp, st, meter, heat] = [bar('hp'), bar('st'), bar('meter'), bar('heat')];
  const name = el('b');
  const state = el('span');
  const jump = el('small', 'jump-gauge');
  const num = el('strong');
  const flasks = el('div', 'flasks');
  const charge = el('small');
  const wingText = el('b'), duration = el('strong'), wingBar = el('i');
  const wing = el('div', 'wing-meter', '', glyph('M2 5l8 3 2-5 2 5 8-3-3 6-5 2-2 7-2-7-5-2z'), wingText, duration, wingBar);
  wing.hidden = true;
  let shown = false;
  const root = el('section', mine ? 'plate' : 'plate far', '', el('div', 'face', '', icons.bust(p.hero)), el('div', 'vitals', '', el('header', '', '', name, state, jump, num), hp.root));
  if (mine) root.lastElementChild!.append(st.root, el('footer', '', '', flasks, el('div', 'charge', '', meter.root, charge), heat.root), wing);
  root.style.setProperty('--me', slotColor(p.slot));
  return {
    root, hero: p.hero, controls: mine ? new ControlsDisplay() : undefined,
    update: (q, stage, learnt, rank, seat) => {
      const sp = specialOf(q);
      wing.hidden = !mine || !rank || q.state === 'down' || q.state === 'dead';
      if (!wing.hidden) {
        const left = seat?.window ?? 0, cooldown = seat?.cooldown ?? 0;
        const flight = seat?.flight;
        const progress = left ? left/COUNTER_TIME : 1-cooldown/wingWait(rank);
        write(wingText, left ? 'Strike now' : flight ? flight.name : 'Rescue wing');
        write(duration, left ? (Math.ceil(left/6)/10).toFixed(1)+'s' : flight ? 'Inbound' : cooldown ? Math.ceil(cooldown/60)+'s' : 'Ready');
        wing.classList.toggle('armed', !!left);
        wing.classList.toggle('flying', !!flight);
        wing.classList.toggle('cooling', !!cooldown && !flight);
        wingBar.style.transform = 'scaleX('+Math.max(0,progress).toFixed(3)+')';
      }
      write(name, q.name);
      write(state, q.state === 'down' ? 'Down!' : q.state === 'dead' ? 'Lost' : q.craft === 'ship' ? shipName(stage) : '');
      jump.hidden = !mine || q.craft !== 'strider' || !!state.textContent;
      if (!jump.hidden) {
        const left = q.jumpCool;
        write(jump, left ? `Jump ${(Math.ceil(left / 6) / 10).toFixed(1)}s` : q.stamina > 0 ? 'Jump ready' : 'Exhausted');
        jump.classList.toggle('ready', !left && q.stamina > 0);
        jump.style.setProperty('--jet', String(1 - left / STRIDER.leap.cooldown));
      }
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
      write(charge, ready ? (q.craft === 'ship' ? sp.name : sp.short) : '');
      heat.set(q.heat / 100);
      heat.root.classList.toggle('jam', q.jam);
      if (flasks.childElementCount !== q.d.flasks) flasks.replaceChildren(...Array.from({ length: q.d.flasks }, () => el('i')));
      [...flasks.children].forEach((f, i) => f.classList.toggle('used', i >= q.flasks));
    },
  };
}

const RULES: Record<NonNullable<StageDef['rule']>, [string, string][]> = {
  stealth: [['Hold {interact}', 'creep'], ['Stay out of', 'cones and lights'], ['{attack} from behind', 'silent kill'], ['Gunshots', 'raise the alarm']],
  dark: [['Face them', 'your lamp holds them'], ['Unlit', 'they barely feel it']],
  storm: [['Violet ring', 'lightning hits both fleets']],
};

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
  private readonly rules = el('aside','conditions');
  private readonly hints = el('div','hints','',this.rules);
  private readonly trail = document.createElementNS('http://www.w3.org/2000/svg','svg');
  private readonly path = document.createElementNS('http://www.w3.org/2000/svg','polyline');
  private readonly mark = el('div', 'mark', '', el('i'), el('span'));
  private readonly sight = el('div', 'sight');
  private readonly task = el('div', 'task', '', el('b'), el('span'));
  private readonly siege = el('div', 'siege', '', el('span'), el('strong'));
  private readonly fleet = el('div', 'fleet', '', el('strong'), el('span'), el('div', 'line'));
  private readonly signals: Signals;
  private readonly news = el('div', 'news');
  private readonly clock = el('div', 'clock', '', this.days, el('small', '', 'days left'));
  private readonly wallet = el('div', 'purse', '', this.purse, this.room);
  /** What this player already has, so that what is new can be pointed out. */
  private known: Set<Feature> | null = null;
  private ships = -1;
  private readonly plates = new Map<number, Plate>();
  private readonly bars = new Map<number, EnemyBar>();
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
    this.signals = new Signals(root);
    this.corner.append(this.clock, this.task, this.signals.tally, this.wallet);
    for (const transient of [this.card, this.banner]) {
      transient.addEventListener('animationend', (event) => {
        if (event.target === transient) transient.classList.remove('on');
      });
    }
    this.trail.classList.add('deck-trail');
    this.trail.setAttribute('aria-hidden','true');
    this.trail.append(this.path);
    root.append(el('div', 'wound'), this.trail, this.party, this.corner, el('div', 'crown', '', this.siege, this.fleet, this.boss, this.sight), this.mark, this.loot, this.news, this.hints, this.prompt, this.card, this.banner);
  }

  show(on: boolean): void {
    this.root.hidden = !on;
  }
  entering(on: boolean): void {
    this.root.classList.toggle('entering', on);
  }
  clear(): void {
    this.plates.forEach((p) => {
      p.controls?.root.remove();
      p.root.remove();
    });
    this.plates.clear();
    this.bars.forEach((b) => b.root.remove());
    this.bars.clear();
    this.loot.replaceChildren();
    this.news.replaceChildren();
    this.known = null;
    this.banner.className = 'banner';
    this.card.className = 'card';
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
    const how: Partial<Record<Feature, string>> = { gear: `${bag} opens it`, chart: 'At the helm, forward', training: 'Training Deck or field beacons', workshop: 'At the bench, aft', jukebox: 'In the Airlock Club' };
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
    // At the crater, the recovery objective replaces the boss bars immediately.
    // Keep the player's view of the incoming drones clear.
    else if (e.e === 'song' && e.moment === 'reply') this.announce('The Choir answers', 'good', 'Passage granted');
    else if (e.e === 'song' && e.moment === 'broken') this.announce('The song breaks', 'bad');
    else if (e.e === 'victory' && this.stage === 'nightforge') this.title('The Nightforge','Vane yields','','truce');
    else if (e.e === 'victory' && this.stage !== 'mars') this.announce('Target destroyed', 'good');
    else if (e.e === 'wipe') this.announce('Lost with all hands', 'bad', 'Back to the last beacon');
    else if (e.e === 'mayday' && video.hints) this.say('Mayday · Stay in the cyan ring to rescue the crew.');
    else if (e.e === 'rescued') this.say(video.hints ? 'Crew aboard · Evade a hit or parry, then strike back for air support.' : 'Crew aboard · +12% health and +12 charge');
    else if (e.e === 'lostSignal') this.say('Rescue signal lost');
    else if (e.e === 'rest') this.say('Rested. Everyone is mended, and so are the patrols.');
    else if (e.e === 'open') this.say('Something was hidden here.');
    else if (e.e === 'errand') this.errand(e.id, e.n);
    else if (e.e === 'note' && (!e.who || mine(e.who))) this.say(e.text);
    else if (e.e === 'loot' && mine(e.who)) {
      const owner = session.locals.length > 1 && session.locals.find(l => l.pid === e.who)?.now?.name;
      const row = el('div', '', '', el('small', '', (owner ? owner + ' · ' : '') + RARITY[e.rarity]!), el('b', '', e.name));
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
    const rank = view.stage === 'orihime' ? 0 : wingRank(wingSize(view.campaign.records,view.stage,view.sortie.signals));
    for (const p of view.players) {
      let q = this.plates.get(p.id);
      if (q && (q.hero !== p.hero || !!q.controls !== mine.includes(p.id))) {
        q.controls?.root.remove();
        q.root.remove();
        q = undefined;
      }
      if (!q) {
        q = plate(p, mine.includes(p.id), this.icons);
        this.plates.set(p.id, q);
        this.party.append(q.root);
      }
      q.update(p, view.stage, view.campaign.done.includes('saturn'), rank, view.sortie.support[p.id]);
      const local = session.locals.find(l=>l.pid === p.id);
      q.root.classList.toggle('supporting', !local || (mine.length > 1 && local.device !== 'touch' &&
        (session.locals.some(l=>l.device === 'touch') || local.pid !== mine[0])));
      if (local && q.controls) {
        const shared = mine.length > 1;
        const parent = shared ? q.root : this.hints;
        if (q.controls.root.parentElement !== parent) parent.append(q.controls.root);
        q.controls.update(p,local.device,stage.mode === 'hub',view.players.length > 1,shared);
      }
    }
    for (const [id, q] of this.plates) if (!view.players.some((p) => p.id === id)) {
      q.controls?.root.remove();
      q.root.remove();
      this.plates.delete(id);
    }

    // In a fight that cannot be won there is no health to show, only the clock
    const bosses = view.siege > 0 ? [] : view.enemies.filter((e): e is BossView => isBoss(e.kind) && e.state !== 'dead' && e.state !== 'sleep' && (view.active < 0 || e.room === view.active));
    for (const e of bosses) {
      let b = this.bars.get(e.id);
      if (!b || b.kind !== e.kind || b.loop !== view.campaign.loop || this.stage !== view.stage) {
        b?.root.remove();
        b = new EnemyBar(e, view.campaign.loop);
        this.bars.set(e.id, b);
        this.boss.append(b.root);
      }
      b.update(view, e);
    }
    for (const [id, b] of this.bars) if (!bosses.some((e) => e.id === id)) (b.root.remove(), this.bars.delete(id));

    const dated = this.unlocks(view, keyFor(session.locals[0]?.device ?? 'keys', 'bag'));
    if (this.stage !== view.stage) {
      this.stage = view.stage;
      this.area = '';
      const order = view.campaign.order;
      this.title(stage.mode === 'hub' ? 'Home' : dated ? `${daysLeft(view.campaign,view.stage)} days left` : '', stage.title,
        order && stage.mode !== 'hub' ? stage.place + '  ·  ' + ORDERS[order].name : stage.place);
    }
    this.root.classList.toggle('couch', mine.length > 1);
    this.root.classList.toggle('fighting', view.active >= 0);
    const me = view.players.find((p) => p.id === mine[0]);
    const speaker = yieldedVane(view);
    const quietCourt = !!speaker && !!me && view.players.length===1 && besideVane(me,speaker) && !me.moving && me.state==='free' && !me.fire;
    this.root.classList.toggle('parley',quietCourt);
    this.root.classList.toggle('danger', mine.length === 1 && !!me && me.state !== 'dead' && me.hp < me.d.maxHp * 0.3 && stage.mode !== 'hub');
    this.last(view);
    const duel = session.chapter === 'duel';
    this.signals.update(view, duel ? undefined : me, project, session.locals[0]?.device === 'touch');
    const area = me && stage.areas?.find((a) => inside(a.shape, me.x, me.y, 0))?.name;
    if (area && area !== this.area) {
      if (this.area) this.title('', area, '', 'small');
      this.area = area;
    }
    // Also after a key has moved, so the new one is seen.
    const craft = me && `${me.craft}:${view.stage}:${duel}:${session.locals[0]?.device}:${bindingsVersion()}`;
    if (me && craft && craft !== this.craft) {
      this.craft = craft;
      this.hintUntil = now + (stage.mode === 'hub' ? 0 : 22000);
      const { device } = session.locals[0]!;
      const keys: [string,string][] = duel ? [
        ['{dodge}', 'roll through a cut'], ['{parry}', 'parry magenta'], ['{attack}', 'hold to combo'],
      ] : stage.rule ? RULES[stage.rule] : [];
      this.rules.replaceChildren(...keys.map(([k, what]) => el('span', '', '', el('kbd', '', withKeys(k, device)), document.createTextNode(what))));
    }
    this.hints.classList.toggle('on', !!me && stage.mode !== 'hub');
    this.rules.hidden = view.complete || !video.hints || now >= this.hintUntil || !!bosses.length || !stage.rule;

    write(this.days, String(daysLeft(view.campaign,view.stage)));
    write(this.purse, me ? `${me.scrap} scrap${me.cores ? `  ${me.cores} ${me.cores === 1 ? 'core' : 'cores'}` : ''}` : '');
    write(this.room, [session.online ? `Room ${session.room}   ${Math.round(session.rtt)} ms` : '', view.campaign.loop ? `Voyage ${view.campaign.loop + 1}` : ''].filter(Boolean).join('   '));

    const quiet = stage.rule === 'stealth' && view.active >= 0 && stage.rooms[view.active]?.quiet && view.wave === 0;
    const gaze = quiet ? Math.max(0, ...view.enemies.filter((e) => e.state === 'sleep').map((e) => e.pause / 42)) : 0;
    this.compass(view, session, me, project);
    this.goal(view, !!quiet);
    this.sight.className = `sight${quiet ? ' on' : ''}${view.alarm ? ' alarm' : gaze > 0.05 ? ' seen' : ''}`;
    write(this.sight, view.alarm ? 'Alarm' : gaze > 0.05 ? 'Careful' : 'Unseen');

    this.canUse = stage.rule === 'stealth';
    const help = this.hint(view, session);
    const tip = session.lost ? 'Connection lost. Getting you back in…' : now < this.noticeUntil ? this.notice : help;
    this.prompt.hidden = !tip;
    write(this.prompt, tip);
  }

  /** The end of the line at Saturn: a clock to outlast, and how many ships are still beside you. */
  private last(view: View): void {
    const site = STAGES[view.stage].recovery;
    const recovering = site && view.recovery >= 0 && !view.complete;
    this.siege.classList.toggle('on', view.siege > 0 || !!recovering);
    if (view.siege > 0) {
      const s = Math.ceil(view.siege / 60);
      write(this.siege.firstElementChild as HTMLElement, s <= 9 ? 'Courier in sight' : 'Courier ETA');
      write(this.siege.lastElementChild as HTMLElement, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
      this.siege.classList.toggle('soon', s <= 10);
    } else if (recovering) {
      write(this.siege.firstElementChild as HTMLElement, view.recovery ? 'Recovering capsule' : 'Hold the blue ring');
      write(this.siege.lastElementChild as HTMLElement, `${Math.floor((100 * view.recovery) / site.ticks)}%`);
      this.siege.classList.remove('soon');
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
      write(this.fleet.children[1] as HTMLElement, n === 1 ? 'ship holding' : 'ships holding');
      if (this.ships >= 0) { this.fleet.classList.remove('hit'); void this.fleet.offsetWidth; this.fleet.classList.add('hit'); }
      this.ships = n;
    }
  }

  /** What is being asked of you right now, in as few words as will do. */
  private goal(view: View, quiet: boolean): void {
    const room = STAGES[view.stage].rooms[view.active];
    const [b, s] = this.task.children as unknown as [HTMLElement, HTMLElement];
    let [what, more] = ['', ''];
    if (view.wipe) what = '';
    else if (room && view.siege > 0) [what, more] = [room.order, 'Evade the beams'];
    else if (room && quiet && !view.alarm) [what, more] = [room.order, 'Stay unseen'];
    else if (room) {
      const left = view.enemies.filter((e) => e.room === view.active && e.state !== 'dead').length;
      const next = room.waves.length > 1 ? `Wave ${Math.min(view.wave + 1, room.waves.length)}/${room.waves.length}` : '';
      [what, more] = [room.order, [next, left ? `${left} left` : ''].filter(Boolean).join('  ·  ')];
      if (view.stage === 'nightforge' && room.goal && view.sortie.bank) more=view.sortie.bank<0?
        districtSummary(reliefCells(view.campaign)):`${view.sortie.bank} emergency ${view.sortie.bank===1?'cell':'cells'}`;
      if (view.stage === 'jupiter' && room.goal && !view.enemies.some((e) => e.kind === 'turret' && e.hp > 0)) what = 'Strike the core';
    } else if (shuttleETA(view)) {
      what = 'Shuttle inbound';
      more = `North ridge  ·  ${(Math.ceil(shuttleETA(view) / 6) / 10).toFixed(1)} s`;
    } else if (this.ahead) [what, more] = this.ahead;
    write(b, what);
    write(s, more);
    this.task.classList.toggle('on', !!what);
  }
  private ahead: [string, string] | null = null;

  /** Points at whatever comes next when it is off the screen. */
  private compass(view: View, session: Session, me: Player | undefined, project: (x: number, y: number, h?: number) => { x: number; y: number; seen: boolean }): void {
    const local = session.route;
    const captain = local && view.players.find(p => p.id === local.pin.pid);
    if (local && (view.stage !== 'orihime' || !captain || distance(captain,local.pin) < TALK_RANGE)) session.route = undefined;
    let goal = me && view.active < 0 ? objective(view) : undefined;
    let line: Point[] = [];
    let length = goal && me ? distance(goal,me) : 0;
    if (session.route && captain) {
      me = captain;
      const { pin } = session.route;
      line = session.route.path(me);
      const next = line[1] ?? pin;
      goal = { ...next, what: pin.what };
      length = line.length < 2 ? distance(pin,me) : line.slice(1).reduce((d,pt,i) => d+distance(line[i]!,pt),0);
    }
    if (line.length > 1 && video.compass) {
      const coords = line.map(p => project(p.x,p.y,4));
      this.path.setAttribute('points',coords.map(p => Math.round(p.x)+','+Math.round(p.y)).join(' '));
      this.trail.style.display = '';
    } else this.trail.style.display = 'none';
    this.ahead = goal && me ? [goal.what, `${Math.round(length / 20)} m`] : null;
    if (!goal || !me) return void (this.mark.hidden = true);
    const at = project(goal.x, goal.y);
    // Points behind the camera project mirrored, so work from the map direction instead of the screen one.
    const [dx, dy] = [goal.x - me.x, (goal.y - me.y) * 0.8];
    this.mark.hidden = !video.compass || at.seen;
    if (at.seen) return;
    // Sideways on a phone, stay clear of the buttons.
    const side = session.locals[0]?.device === 'touch' && innerWidth > innerHeight ? 270 : 90;
    const [w, h] = [Math.max(46, innerWidth / 2 - side), Math.max(40, innerHeight / 2 - 120)];
    const k = Math.min(w / Math.abs(dx || 1e-6), h / Math.abs(dy || 1e-6));
    this.mark.style.transform = `translate(${(innerWidth / 2 + dx * k).toFixed(0)}px, ${(innerHeight / 2 + dy * k).toFixed(0)}px)`;
    (this.mark.firstElementChild as HTMLElement).style.rotate = `${Math.atan2(dy, dx)}rad`;
    // The order already appears in the corner. Keep the moving marker small.
    write(this.mark.lastElementChild as HTMLElement, this.ahead![1]);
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
      if (stage.recovery && view.recovery >= 0) {
        if (shuttleETA(view)) {
          const pad = stage.exits.find(x => x.secret === undefined)!;
          return Math.hypot(p.x - pad.x, p.y - pad.y) < GROUND_EXIT_RADIUS ? 'Stay in the ring until the ramp is down' : 'Reach the landing zone on the north ridge';
        }
        if (view.complete) return view.players.length > 1 ? 'Bring the crew to the shuttle on the north ridge' : 'Reach the shuttle on the north ridge';
        const { x, y, radius } = stage.recovery;
        const inRange = Math.hypot(x - p.x, y - p.y) <= radius;
        return inRange ? 'Stay in the ring and defend the capsule' : view.recovery ? 'Cover the recovery team' : 'Stand in the blue ring at the crater';
      }
      if (view.active >= 0) {
        if (view.hazards.some((h) => h.kind === 'lightning' && h.delay && playerDistance(p, h.x, h.y) < h.r)) return 'Lightning incoming · Clear the violet ring';
        if (view.stage === 'choir' && view.enemies.some(q => q.state === 'plead')) {
          return video.hints ? 'Release all triggers and listen' : '';
        }
        const sp = specialOf(p);
        if (video.hints && p.craft === 'ship' && p.meter >= sp.at && p.state === 'free') {
          const fire = l.device === 'touch' ? sp.short : key.special;
          return sp.at < 100 ? fire+' · Fire every missile' : fire+' · Dawn Cannon · '+SHIP.charge / 60+'s to aim';
        }
        continue;
      }
      const vane = yieldedVane(view);
      if (vane && besideVane(p,vane)) {
        if (!settled(vane)) return '';
        if (!gathered(view.players,vane)) return 'Gather the crew beside Vane';
        this.canUse = true;
        const buttons=new Set<string>();
        for(const local of session.locals) {
          const who=view.players.find(crew=>crew.id===local.pid);
          if(who?.state==='free'&&besideVane(who,vane))buttons.add(keyFor(local.device,'interact'));
        }
        return `${[...buttons].join(' / ')||key.interact}  ·  Speak to Vane`;
      }
      const port = beside(view,p);
      if(port) {
        this.canUse=true;
        if(port.kind==='tug')return `Stand still and hold ${key.interact}  ·  Send the tug for 13 children`;
        const cells=reliefCells(view.campaign);
        const heat=cells===1?'the infirmary':cells+' districts';
        return `Hold ${key.interact} here to heat ${heat}  ·  Walk on to keep emergency heals`;
      }
      const spot = spotNear(view, p);
      if (spot) {
        this.canUse = true;
        if (spot.kind === 'crew') return `${key.interact}: talk to ${castOf(spot.who!).name}`;
        if (spot.kind === 'look') return talkFor(view.campaign, spot) ? `${key.interact}: ${{ wall: 'read the wall', window: 'look out', wings: 'read the names on the wings', board: 'read the notice board' }[spot.look!]}` : '';
        const [tab, name] = ({ helm: ['chart', 'star chart'], bench: ['workshop', 'ship workshop'], jukebox: ['jukebox', 'choose a record'], training: ['training', 'train'] } as const)[spot.kind];
        return isUnlocked(view.campaign, tab, view.players.map((o) => o.hero)) ? `${key.interact}: ${name}` : LOCKED[tab];
      }
      if (nearLamp(view, p)) this.canUse = true;
      if (nearLamp(view, p)) return `${key.interact}: rest${isUnlocked(view.campaign, 'gear') ? `   ${key.bag}: loadout` : ''}`;
      if (view.complete && !vane && stage.exits.some((x) => x.secret === undefined && Math.hypot(x.x - p.x, x.y - p.y) < 420)) return view.players.length > 1 ? 'Everyone to the exit' : '';
      if (p.state === 'thread' && !view.players.some((o) => o !== p && o.state === 'thread')) return view.players.length > 1 ? 'The line needs a friend holding the other end' : 'The line needs a second player';
    }
    return '';
  }
}
