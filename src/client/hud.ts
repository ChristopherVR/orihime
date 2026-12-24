import { STATS, levelCost, maxHp, maxStamina } from '../sim/data.ts';
import type { GameEvent, Player } from '../sim/types.ts';
import { nearLamp } from '../sim/world.ts';
import { SLOT_COLORS } from './art/hero.ts';
import { promptsFor } from './input.ts';
import type { Session, View } from './session.ts';

/** Names come from other players, so text only ever goes in through textContent. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', ...kids: Node[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  e.append(...kids);
  return e;
}

function bar(color: string, cls = ''): { root: HTMLElement; set: (k: number) => void } {
  const ghost = el('i', 'ghost');
  const fill = el('i');
  const root = el('div', `bar ${cls}`, '', ghost, fill);
  root.style.setProperty('--f', color);
  return {
    root,
    set: (k) => {
      const v = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`;
      fill.style.transform = v;
      ghost.style.transform = v;
    },
  };
}

interface Plate {
  root: HTMLElement;
  update: (p: Player) => void;
}

function plate(p: Player, mine: boolean): Plate {
  const hp = bar('#c8412f');
  const st = bar('#5f9e5a', 'thin');
  const meter = bar('#ff7fb0', 'thin');
  const name = el('span');
  const coins = el('span');
  const kit = el('div', 'kit');
  const root = el('section', mine ? 'plate' : 'plate far', '', el('header', '', '', name, coins), hp.root);
  if (mine) root.append(st.root, meter.root, kit);
  root.style.setProperty('--c', SLOT_COLORS[p.slot] ?? SLOT_COLORS[0]);
  return {
    root,
    update: (q) => {
      name.textContent = q.name + (q.state === 'down' ? ' (unravelling!)' : q.state === 'dead' ? ' (gone)' : '');
      coins.textContent = mine ? `${q.buttons} buttons` : '';
      hp.set(q.hp / maxHp(q));
      st.set(q.stamina / maxStamina(q));
      meter.set(q.meter / 100);
      kit.textContent = `Oil ×${q.flasks}   ${q.meter >= 50 ? 'Special ready!' : ''}`;
    },
  };
}

export class Hud {
  private readonly root: HTMLElement;
  private readonly party = el('div', 'party');
  private readonly corner = el('div', 'corner');
  private readonly prompt = el('div', 'prompt');
  private readonly banner = el('div', 'banner');
  private readonly bossName = el('span', '', 'Baron Pincushion');
  private readonly bossHp = bar('#c8412f');
  private readonly bossPoise = bar('#f0d08a', 'thin');
  private readonly boss = el('div', 'boss', '', this.bossName, this.bossHp.root, this.bossPoise.root);
  private plates = new Map<number, Plate>();
  private notice = '';
  private noticeUntil = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    root.append(this.party, this.corner, this.boss, this.prompt, this.banner);
  }

  show(on: boolean): void {
    this.root.hidden = !on;
    if (on) return;
    this.party.replaceChildren();
    this.plates.clear();
    this.banner.className = 'banner';
    this.banner.textContent = '';
  }

  say(msg: string): void {
    this.notice = msg;
    this.noticeUntil = performance.now() + 3500;
  }

  private announce(text: string, bad = false): void {
    this.banner.textContent = text;
    this.banner.className = 'banner';
    void this.banner.offsetWidth;
    this.banner.className = `banner on${bad ? ' bad' : ''}`;
  }

  react(e: GameEvent): void {
    if (e.e === 'fight') this.announce('Needles up!');
    else if (e.e === 'victory') this.announce('Unstitched!');
    else if (e.e === 'wipe') this.announce('Unravelled', true);
    else if (e.e === 'rest') this.say('Mended, oiled, and good as new. The lint is back too.');
  }

  update(view: View, session: Session): void {
    const mine = session.locals.map((l) => l.pid);
    for (const p of view.players) {
      let q = this.plates.get(p.id);
      if (!q) {
        q = plate(p, mine.includes(p.id));
        this.plates.set(p.id, q);
        this.party.append(q.root);
      }
      q.update(p);
    }
    for (const [id, q] of this.plates) {
      if (view.players.some((p) => p.id === id)) continue;
      q.root.remove();
      this.plates.delete(id);
    }

    const boss = view.enemies.find((e) => e.kind === 'baron');
    this.boss.hidden = view.fight !== 'active' || !boss;
    if (boss) {
      this.bossHp.set(boss.hp / boss.maxHp);
      this.bossPoise.set(boss.state === 'stagger' ? 0 : boss.poise / boss.maxPoise);
      this.bossName.textContent = `Baron Pincushion${view.loop ? ` +${view.loop}` : ''}`;
    }

    const lines = session.online ? [`Room ${session.room}`, `${Math.round(session.rtt)} ms`] : [];
    if (view.players.length < 4) lines.push('Gamepad Start or numpad Enter: join in');
    lines.push('M: sound   Esc: leave');
    this.corner.textContent = lines.join('\n');

    const tip = performance.now() < this.noticeUntil ? this.notice : this.hint(view, session);
    this.prompt.hidden = !tip;
    if (this.prompt.textContent !== tip) this.prompt.textContent = tip;
  }

  private hint(view: View, session: Session): string {
    for (const l of session.locals) {
      const p = view.players.find((o) => o.id === l.pid);
      if (!p || p.state === 'dead') continue;
      const key = promptsFor(l.device);
      if (p.state === 'down') return `${p.name}: hang on, a friend can stitch you up`;
      const pal = view.players.find((o) => o.state === 'down' && Math.hypot(o.x - p.x, o.y - p.y) < 85);
      if (pal) return `Hold ${key.interact} to stitch up ${pal.name}`;
      if (view.fight !== 'active' && nearLamp(p)) {
        const cost = levelCost(p.stats);
        const level = p.buttons >= cost
          ? `${key.levels}: ${STATS.map((s) => `${s[0]!.toUpperCase()}${s.slice(1)} ${p.stats[s]}`).join(' / ')} (${cost} buttons)`
          : `Next level: ${cost} buttons`;
        return `${key.interact}: rest at the lamp\n${level}`;
      }
      if (p.state === 'thread' && !view.players.some((o) => o !== p && o.state === 'thread')) {
        return view.players.length > 1 ? 'Thread needs two: have a friend hold it too' : 'Thread needs a second player';
      }
    }
    return '';
  }
}
