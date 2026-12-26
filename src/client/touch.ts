import { isUnlocked } from '../sim/errands.ts';
import { STAGES } from '../sim/stages.ts';
import { Btn, type Craft, type Player, type PlayerInput } from '../sim/types.ts';
import { autoAim } from './aim.ts';
import { startAudio } from './audio.ts';
import { el } from './dom.ts';
import type { View } from './session.ts';
import { specialOf } from './special.ts';

/** A phone or tablet: no keys, no mouse, thumbs over the lower corners. */
export const touchy = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
/** True where fingers are the main way in, before anyone has touched anything. */
export const fingersFirst = () => matchMedia('(pointer: coarse)').matches;

export const canFullscreen = () => fingersFirst() && document.fullscreenEnabled;
/** Sideways shows the most, so ask for that too where the browser allows it. */
export async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) return await document.exitFullscreen();
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch { /* Refused: the game plays just as well without. */ }
}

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
/** On foot every swing is its own press, so holding the button presses it again this often, in ticks. */
const REPEAT = 10;

/** Left thumb: a stick that starts wherever it lands. Right thumb: buttons, and dragging off Attack aims by hand. */
export class Touch {
  private readonly bag: HTMLElement;
  private readonly root = el('div', 'touch');
  private readonly base = el('i', 'stick');
  private readonly knob = el('i');
  private readonly buttons = new Map<Name, HTMLButtonElement>();
  /** What is held, and for how many ticks. */
  private readonly down = new Map<Name, number>();
  private target = 0;
  private readonly tapped = new Set<Name>();
  private move = { id: -1, x: 0, y: 0, mx: 0, my: 0 };
  private aim = { id: -1, x: 0, y: 0, ax: 0, ay: 0 };

  constructor(host: HTMLElement, open: (tab: 'gear' | 'settings') => void) {
    this.base.append(this.knob);
    const pad = el('div', 'pad');
    this.root.append(pad, this.base);
    for (const name of Object.keys(BIT) as Name[]) {
      const b = el('button', name);
      b.type = 'button';
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        this.down.set(name, 0);
        this.tapped.add(name);
        b.classList.add('on');
        if (name === 'attack' || name === 'shoot' || name === 'heavy') this.aim = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: 0, ay: 0 };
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
    menu.onclick = () => open('settings');
    bag.onclick = () => open('gear');
    this.bag = bag;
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
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('blur', () => this.release());
    this.root.hidden = true;
    host.append(this.root);
  }

  /** Let go of everything: a menu or a scene has taken over. */
  show(on: boolean): void {
    if (this.root.hidden === !on) return;
    this.root.hidden = !on;
    this.release();
  }
  private release(): void {
    this.down.clear();
    this.tapped.clear();
    this.move = { id: -1, x: 0, y: 0, mx: 0, my: 0 };
    this.aim = { id: -1, x: 0, y: 0, ax: 0, ay: 0 };
    this.base.classList.remove('on');
    for (const b of this.buttons.values()) b.classList.remove('on');
  }

  update(view: View, pid: number): void {
    this.bag.hidden = !isUnlocked(view.campaign, 'gear');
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

  /** One tick of input. Without a drag to aim, thumbs face the nearest enemy. */
  read(me: Player | null, view: View | null): Raw {
    let buttons = 0;
    for (const [n, t] of this.down) {
      if (n !== 'attack' || me?.craft !== 'foot' || t % REPEAT < REPEAT / 2) buttons |= BIT[n];
      this.down.set(n, t + 1);
    }
    for (const n of this.tapped) buttons |= BIT[n];
    this.tapped.clear();
    const out = { mx: this.move.mx, my: this.move.my, ax: this.aim.ax, ay: this.aim.ay, buttons };
    if (out.ax || out.ay || !me || !view) return out;
    const on = (n: Name) => this.down.has(n) || !!(buttons & BIT[n]);
    const foe = autoAim(me, view.enemies, on('shoot') || on('special') ? 'gun' : on('attack') || on('heavy') ? 'swing' : 'idle', this.target);
    this.target = foe?.id ?? 0;
    if (!foe) return out;
    const l = Math.hypot(foe.x - me.x, foe.y - me.y) || 1;
    return { ...out, ax: (foe.x - me.x) / l, ay: (foe.y - me.y) / l };
  }
}
