import { isBoss } from '../sim/data.ts';
import { STAGES } from '../sim/stages.ts';
import { Btn, type Craft, type PlayerInput } from '../sim/types.ts';
import { startAudio } from './audio.ts';
import { el } from './dom.ts';
import type { View } from './session.ts';
import { specialOf } from './special.ts';

/** A phone or tablet: no keys, no mouse, thumbs over the lower corners. */
export const touchy = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

type Raw = Omit<PlayerInput, 'seq'>;
type Name = 'attack' | 'shoot' | 'heavy' | 'dodge' | 'parry' | 'special' | 'heal' | 'use';
const BIT: Record<Name, number> = { attack: Btn.Attack, shoot: Btn.Shoot, heavy: Btn.Heavy, dodge: Btn.Dodge, parry: Btn.Parry, special: Btn.Special, heal: Btn.Heal, use: Btn.Interact };
/** What each button is called in each thing you can be. Nothing listed, no button. */
const FOOT: Partial<Record<Name, string>> = { attack: 'Attack', shoot: 'Gun', heavy: 'Heavy', dodge: 'Roll', parry: 'Parry', special: 'Special', heal: 'Repair', use: 'Use' };
const FLY: Partial<Record<Name, string>> = { attack: 'Guns', heavy: 'Missile', dodge: 'Burn', parry: 'Deflect', special: 'Special', heal: 'Repair', use: 'Use' };
const LABELS: Partial<Record<Craft, Partial<Record<Name, string>>>> = {
  ship: { ...FLY, parry: 'Screen', special: 'Cannon' },
  wing: FLY,
  strider: { ...FLY, heavy: 'Rockets', dodge: 'Boost' },
  skiff: { ...FLY, heavy: 'Charge', dodge: 'Boost', special: undefined },
};
const REACH = 52;

/** Left thumb: a stick that starts wherever it lands. Right thumb: buttons, and dragging off Attack aims by hand. */
export class Touch {
  private readonly root = el('div', 'touch');
  private readonly base = el('i', 'stick');
  private readonly knob = el('i');
  private readonly buttons = new Map<Name, HTMLButtonElement>();
  private readonly down = new Set<Name>();
  private readonly tapped = new Set<Name>();
  private move = { id: -1, x: 0, y: 0, mx: 0, my: 0 };
  private aim = { id: -1, x: 0, y: 0, ax: 0, ay: 0 };
  onMenu: () => void = () => {};
  onBag: () => void = () => {};

  constructor(host: HTMLElement) {
    this.base.append(this.knob);
    const pad = el('div', 'pad');
    this.root.append(pad, this.base);
    for (const name of Object.keys(BIT) as Name[]) {
      const b = el('button', name);
      b.type = 'button';
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        this.down.add(name);
        this.tapped.add(name);
        b.classList.add('on');
        if (name === 'attack' || name === 'shoot') this.aim = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: 0, ay: 0 };
      });
      b.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.aim.id) return;
        const [x, y] = [e.clientX - this.aim.x, e.clientY - this.aim.y];
        const l = Math.hypot(x, y);
        if (l > 22) [this.aim.ax, this.aim.ay] = [x / l, y / l];
      });
      const up = (e: PointerEvent) => {
        this.down.delete(name);
        b.classList.remove('on');
        if (e.pointerId === this.aim.id) this.aim = { id: -1, x: 0, y: 0, ax: 0, ay: 0 };
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      this.buttons.set(name, b);
      this.root.append(b);
    }
    const [menu, bag] = [el('button', 'menukey', 'Menu'), el('button', 'bagkey', 'Gear')];
    menu.type = bag.type = 'button';
    menu.onclick = () => this.onMenu();
    bag.onclick = () => this.onBag();
    this.root.append(bag, menu);

    pad.addEventListener('pointerdown', (e) => {
      if (this.move.id >= 0) return;
      e.preventDefault();
      pad.setPointerCapture(e.pointerId);
      this.move = { id: e.pointerId, x: e.clientX, y: e.clientY, mx: 0, my: 0 };
      this.base.style.translate = `${e.clientX}px ${e.clientY}px`;
      this.knob.style.translate = '';
      this.base.classList.add('on');
    });
    pad.addEventListener('pointermove', (e) => {
      const m = this.move;
      if (e.pointerId !== m.id) return;
      const [x, y] = [e.clientX - m.x, e.clientY - m.y];
      const l = Math.hypot(x, y);
      const k = Math.min(1, l / REACH);
      [m.mx, m.my] = k < 0.2 ? [0, 0] : [(x / l) * k, (y / l) * k];
      if (l) this.knob.style.translate = `${(x / l) * k * REACH}px ${(y / l) * k * REACH}px`;
    });
    const lift = (e: PointerEvent) => {
      if (e.pointerId !== this.move.id) return;
      this.move = { id: -1, x: 0, y: 0, mx: 0, my: 0 };
      this.base.classList.remove('on');
    };
    pad.addEventListener('pointerup', lift);
    pad.addEventListener('pointercancel', lift);
    // Phones only count a finished tap as permission to play sound, and suspend it when you look away.
    addEventListener('pointerup', () => startAudio());
    addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.hidden = true;
    host.append(this.root);
  }

  /** Let go of everything: a menu or a scene has taken over. */
  show(on: boolean): void {
    if (this.root.hidden === !on) return;
    this.root.hidden = !on;
    this.down.clear();
    this.tapped.clear();
    this.move = { id: -1, x: 0, y: 0, mx: 0, my: 0 };
    this.aim = { id: -1, x: 0, y: 0, ax: 0, ay: 0 };
    this.base.classList.remove('on');
    for (const b of this.buttons.values()) b.classList.remove('on');
  }

  update(view: View, pid: number): void {
    const p = view.players.find((o) => o.id === pid);
    if (!p) return;
    const labels = LABELS[p.craft] ?? FOOT;
    const fight = view.active >= 0;
    const hurt = view.players.some((o) => o.state === 'down' && o.id !== pid);
    const hub = STAGES[view.stage].mode === 'hub';
    const sp = specialOf(p, view.stage);
    for (const [name, b] of this.buttons) {
      const text = name === 'special' && labels.special ? sp.short : labels[name];
      const show = !!text && (name === 'use' ? !fight || hurt : name === 'special' ? p.meter >= sp.at : !hub);
      if (b.hidden === show) b.hidden = !show;
      if (text && b.textContent !== text) b.textContent = text;
    }
  }

  /** One tick of input. Without a drag to aim, attacks turn to the nearest enemy. */
  read(view: View | null, from: { x: number; y: number }): Raw {
    let buttons = 0;
    for (const n of [...this.down, ...this.tapped]) buttons |= BIT[n];
    this.tapped.clear();
    let { ax, ay } = this.aim;
    if (!ax && !ay && view && buttons & (Btn.Attack | Btn.Shoot | Btn.Heavy | Btn.Special)) {
      const far = STAGES[view.stage].mode === 'space' ? 1300 : buttons & Btn.Shoot ? 760 : 340;
      let best = far;
      for (const e of view.enemies) {
        if (e.state === 'dead' || e.state === 'sleep' || e.hp <= 0) continue;
        const [x, y] = [e.x - from.x, e.y - from.y];
        const l = Math.hypot(x, y) || 1;
        // A boss is a bigger target, so it wins a near tie
        if (l * (isBoss(e.kind) ? 0.8 : 1) < best) [best, ax, ay] = [l * (isBoss(e.kind) ? 0.8 : 1), x / l, y / l];
      }
    }
    return { mx: this.move.mx, my: this.move.my, ax, ay, buttons };
  }
}
