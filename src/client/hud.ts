import { ENEMIES, SHIP, isBoss } from '../sim/data.ts';
import { RARITY } from '../sim/items.ts';
import { STAGES } from '../sim/stages.ts';
import type { Craft, GameEvent, Player } from '../sim/types.ts';
import { nearLamp } from '../sim/world.ts';
import { envOf, inside } from '../sim/zone.ts';
import { castOf } from '../story/cast.ts';
import { bindingsVersion, keyFor, withKeys } from './bindings.ts';
import { RARITY_COLORS, slotColor } from './colors.ts';
import { el } from './dom.ts';
import type { Icons } from './icons.ts';
import type { Session, View } from './session.ts';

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
  update: (p: Player) => void;
}
function plate(p: Player, mine: boolean, icons: Icons): Plate {
  const [hp, st, meter, heat] = [bar('hp'), bar('st'), bar('meter'), bar('heat')];
  const name = el('b');
  const state = el('span');
  const flasks = el('div', 'flasks');
  const root = el('section', mine ? 'plate' : 'plate far', '', icons.bust(p.hero), el('div', 'vitals', '', el('header', '', '', name, state), hp.root));
  if (mine) root.lastElementChild!.append(st.root, el('footer', '', '', flasks, meter.root, heat.root));
  root.style.setProperty('--me', slotColor(p.slot));
  return {
    root, hero: p.hero,
    update: (q) => {
      write(name, q.name);
      write(state, q.state === 'down' ? 'Down!' : q.state === 'dead' ? 'Lost' : q.craft === 'ship' ? 'ISV Orihime' : mine ? '' : `${Math.ceil(q.hp)}`);
      root.classList.toggle('hurt', q.hp < q.d.maxHp * 0.3 && q.state !== 'dead');
      hp.set(q.hp / q.d.maxHp);
      st.set(q.stamina / q.d.maxStamina);
      meter.set(q.meter / 100);
      meter.root.classList.toggle('full', q.meter >= (q.craft === 'ship' ? 100 : 50));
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
  ship: [['{attack}', 'main guns'], ['{heavy}', 'missiles'], ['{dodge}', 'burn'], ['{parry}', 'screen'], ['{special}', 'Dawn Cannon, when charged'], ['{heal}', 'repair']],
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
  private readonly prompt = el('div', 'prompt');
  private readonly banner = el('div', 'banner');
  private readonly card = el('div', 'card');
  private readonly boss = el('div', 'bosses');
  private readonly loot = el('div', 'loot');
  private readonly hints = el('div', 'hints');
  private readonly mark = el('div', 'mark', '', el('i'), el('span'));
  private readonly sight = el('div', 'sight');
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
    this.corner.append(this.purse, this.room);
    root.append(this.party, this.corner, this.boss, this.mark, this.sight, this.loot, this.hints, this.prompt, this.card, this.banner);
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
    this.banner.className = 'banner';
    this.card.className = 'card';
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
  private announce(text: string, cls = ''): void {
    this.banner.textContent = text;
    this.replay(this.banner, `banner ${cls}`);
  }
  private title(over: string, name: string, under: string, cls = ''): void {
    this.card.replaceChildren(el('small', '', over), el('b', '', name), el('span', '', under));
    this.replay(this.card, `card ${cls}`);
  }

  react(e: GameEvent, session: Session): void {
    const mine = (id: number) => session.locals.some((l) => l.pid === id);
    if (e.e === 'boss') this.title(ENEMIES[e.kind].boss === 'mini' ? 'Warning' : 'Great enemy', ENEMIES[e.kind].name, ENEMIES[e.kind].title ?? '', 'foe');
    else if (e.e === 'victory') this.announce('Target destroyed', 'good');
    else if (e.e === 'wipe') this.announce('Lost with all hands', 'bad');
    else if (e.e === 'rest') this.say('Rested. Everyone is mended, and so are the patrols.');
    else if (e.e === 'open') this.say('Something was hidden here.');
    else if (e.e === 'note' && (!e.who || mine(e.who))) this.say(e.text);
    else if (e.e === 'loot' && mine(e.who)) {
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
      q.update(p);
    }
    for (const [id, q] of this.plates) if (!view.players.some((p) => p.id === id)) (q.root.remove(), this.plates.delete(id));

    const bosses = view.enemies.filter((e) => isBoss(e.kind) && e.state !== 'dead' && e.state !== 'sleep' && (view.active < 0 || e.room === view.active));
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

    if (this.stage !== view.stage) {
      this.stage = view.stage;
      this.area = '';
      this.title(stage.mode === 'hub' ? 'Home' : `${stage.days} days left`, stage.title, stage.place);
    }
    const me = view.players.find((p) => p.id === mine[0]);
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
      this.hints.replaceChildren(...keys.map(([k, what]) => el('span', '', '', el('kbd', '', withKeys(k, device)), document.createTextNode(what))));
    }
    this.hints.classList.toggle('on', now < this.hintUntil && !bosses.length);

    write(this.purse, me ? `${me.scrap} scrap   ${me.cores} ${me.cores === 1 ? 'core' : 'cores'}` : '');
    write(this.room, [session.online ? `Room ${session.room}   ${Math.round(session.rtt)} ms` : '', view.campaign.loop ? `Voyage ${view.campaign.loop + 1}` : ''].filter(Boolean).join('   '));

    const quiet = stage.rule === 'stealth' && view.active >= 0 && stage.rooms[view.active]?.quiet && view.wave === 0;
    const gaze = quiet ? Math.max(0, ...view.enemies.filter((e) => e.state === 'sleep').map((e) => e.pause / 42)) : 0;
    this.sight.className = `sight${quiet ? ' on' : ''}${view.alarm ? ' alarm' : gaze > 0.05 ? ' seen' : ''}`;
    write(this.sight, view.alarm ? 'Alarm' : gaze > 0.05 ? 'Careful' : 'Unseen');

    this.compass(view, session, me, project);
    this.canUse = stage.rule === 'stealth';
    const help = this.hint(view, session);
    const tip = session.lost ? 'Connection lost. Getting you back in…' : now < this.noticeUntil ? this.notice : help;
    this.prompt.hidden = !tip;
    write(this.prompt, tip);
  }

  /** Points at whatever comes next when it is off the screen. */
  private compass(view: View, session: Session, me: Player | undefined, project: (x: number, y: number, h?: number) => { x: number; y: number; seen: boolean }): void {
    const stage = STAGES[view.stage];
    let goal: { x: number; y: number; what: string } | null = null;
    if (me && view.active < 0 && !view.wipe) {
      const { floor } = envOf(view);
      if (stage.mode === 'hub') {
        const helm = stage.spots?.find((s) => s.kind === 'helm');
        if (helm) goal = { ...helm, what: 'Star chart' };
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
        if (p.craft === 'ship' && p.meter >= 100 && p.state === 'free') return `${key.special}: fire the Dawn Cannon (${Math.round(SHIP.charge / 60)} s to charge)`;
        continue;
      }
      const spot = stage.spots?.find((s) => Math.hypot(s.x - p.x, s.y - p.y) < 115);
      if (spot) {
        this.canUse = true;
        if (spot.kind === 'crew') return view.players.some((o) => o.hero === spot.who) ? '' : `${key.interact}: talk to ${castOf(spot.who!).name}`;
        return `${key.interact}: ${{ helm: 'star chart', bench: 'ship workshop', dj: 'jukebox', trials: 'difficulty' }[spot.kind]}`;
      }
      if (nearLamp(view, p)) this.canUse = true;
      if (nearLamp(view, p)) return `${key.interact}: rest   ${key.bag}: loadout and training`;
      if (view.complete && stage.exits.some((x) => x.secret === undefined && Math.hypot(x.x - p.x, x.y - p.y) < 420)) return view.players.length > 1 ? 'Everyone to the exit' : '';
      if (p.state === 'thread' && !view.players.some((o) => o !== p && o.state === 'thread')) return view.players.length > 1 ? 'The line needs a friend holding the other end' : 'The line needs a second player';
    }
    return '';
  }
}
