import { ENEMIES } from '../sim/data.ts';
import { BOSSES } from '../sim/enemies/bosses.ts';
import type { BossKind } from '../sim/types.ts';
import { iconFor, moveName, reading } from './actions.ts';
import { bar } from './bar.ts';
import { el, glyph } from './dom.ts';
import type { View } from './session.ts';
import { contact, threat, type BossView, type Warning } from './threat.ts';
import './enemyBar.css';

export const crests: Record<BossKind, string> = {
  walker: 'M3 19V9l4-5h10l4 5v10m-14 1v-6l-2-2h14l-2 2v6M10 8h4',
  warden: 'M12 2l8 5-2 12-6 3-6-3L4 7zM3 9l9 4 9-4m-9 4v6m0-16v6',
  burrower: 'M3 15Q2 5 12 3q10 2 9 12l-4-6-5 10-5-10zM3 18l9 4 9-4',
  loader: 'M5 3v8l7 4 7-4V3l3 2v9l-6 4v3H8v-3l-6-4V5zM9 4h6v6H9z',
  tessaly: 'M12 2l3 6-3 11L9 8zM7 5L2 4l3 8 7 10 7-10 3-8-5 1M3 8l4 2m14-2-4 2',
  sovereign: 'M12 2l6 8-6 12-6-12zM1 6l3 10 4 4M23 6l-3 10-4 4M12 8v4',
  baron: 'M5 21l3-7-5-4-1-6 6 5 1-6 3 7 3-7 1 6 6-5-1 6-5 4 3 7-7-4z',
  picket: 'M12 2l7 7-7 13-7-13zM2 10l5 10m15-10-5 10M12 8v6',
  mirage: 'M2 12Q12-2 22 12 12 26 2 12zM12 6l3 6-3 6-3-6zM3 21L21 3',
  carrion: 'M12 3l-3 6-7-3 3 9 7 6 7-6 3-9-7 3zM7 12l5 4 5-4',
  leviathan: 'M2 12q3-6 6 0t6 0 8 0M3 6q5-4 9 0t9 0M3 18q5-4 9 0t9 0',
  noctuary: 'M12 2l4 5-4 6-4-6zM3 4l5 9 4 3 4-3 5-9-2 12-7 6-7-6z',
  lantern: 'M12 2v3m0 14v3M2 12h3m14 0h3M12 6l5 6-5 6-5-6zM4 4l2 2m14-2-2 2M4 20l2-2m14 2-2-2',
};
const actions: Record<Warning, [string, string]> = {
  parry: ['Parry', 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM12 7v9M8 11h8'],
  dodge: ['Dodge', 'M3 5l7 7-7 7m10-14 7 7-7 7'],
  fire: ['Attack', 'M4 20l6-6M6 10l8 8M8 12l9-9h4v4l-9 9'],
  hold: ['Hold fire', 'M5 5l14 14M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0'],
  immune: ['Guarded', 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 12h8'],
  search: ['Track', 'M2 12Q12-2 22 12 12 26 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
  critical: ['Crit ×1.5', 'M14 2L4 14h7l-1 8 10-13h-7z'],
  aim: ['Intercept', 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6'],
};
function write(el: HTMLElement, value: string): void {
  if (el.textContent !== value) el.textContent = value;
}

export class EnemyBar {
  readonly root: HTMLElement;
  readonly kind: BossKind;
  readonly loop: number;
  private readonly hp = bar('hp');
  private readonly poise = bar('poise');
  private readonly percent = el('span', 'enemy-percent');
  private readonly phases: HTMLElement[];
  private readonly action = el('strong');
  private readonly move = el('span', 'enemy-move');
  private readonly time = el('span', 'enemy-timer');
  private readonly clock = el('i');
  private prompt = '';
  private readonly call = el('div', 'enemy-call', '', this.move, this.action, this.time, el('div', 'enemy-clock', '', this.clock));

  constructor(e: BossView, loop: number) {
    this.kind = e.kind;
    this.loop = loop;
    const tag = contact(e);
    const name = (tag ? 'Hostile ' + tag : ENEMIES[e.kind].name) + (loop ? ' +' + loop : '');
    const breaks = BOSSES[e.kind].phases;
    for (const k of breaks) {
      const line = el('span', 'enemy-gate');
      line.style.left = k * 100 + '%';
      this.hp.root.append(line);
    }
    this.phases = Array.from({ length: breaks.length + 1 }, () => el('i'));
    const sigil = el('div', 'enemy-crest', tag, ...(tag ? [] : [glyph(crests[e.kind])]));
    const short = name.replace(/^(Commander |Picket Cruiser |Dreadnought |Flagship |The Glass )/, '');
    const title = el('div', 'enemy-name', '', el('b', 'long-name', name), el('b', 'short-name', short),
      el('span', 'enemy-phase', '', ...this.phases), this.percent);
    this.root = el('div', 'enemy-bar', '', sigil, title, this.hp.root, this.poise.root, this.call);
    this.root.dataset.foe = e.kind;
  }

  update(view: View, e: BossView): void {
    const t = threat(view, e);
    this.hp.set(e.hp / e.maxHp);
    this.poise.set(e.state === 'stagger' ? 0 : e.poise / e.maxPoise);
    write(this.percent, Math.max(1, Math.round(100 * e.hp / e.maxHp)) + '%');
    if (this.root.dataset.phase !== String(e.phase)) {
      this.root.dataset.phase = String(e.phase);
      this.phases.forEach((gem, i) => gem.classList.toggle('lit', i < e.phase));
    }
    const key = t.cue ?? '';
    if (this.root.dataset.cue !== key) {
      this.root.dataset.cue = key;
      this.call.hidden = !key;
    }
    if (!t.cue) return;
    let [name, path] = actions[t.cue];
    const p = view.players[0];
    if (p && (t.cue === 'parry' || t.cue === 'dodge')) {
      const action = t.cue;
      const word = moveName(p, action);
      if (view.players.every(q => moveName(q, action) === word)) {
        name = word;
        path = iconFor(p, action);
        if (action === 'dodge' && view.players.every(q => ['recover', 'spent'].includes(reading(q, action).mode))) {
          name = 'Move';
          path = actions.dodge[1];
        }
      }
    }
    if (this.prompt !== name) {
      this.prompt = name;
      this.action.replaceChildren(glyph(path), name);
    }
    write(this.move, t.label);
    write(this.time, t.seconds === undefined ? '' : (Math.ceil(10 * t.seconds) / 10).toFixed(1) + 's');
    this.clock.style.transform = `scaleX(${t.k.toFixed(4)})`;
  }
}
