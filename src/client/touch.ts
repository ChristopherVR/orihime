import { Btn, type Craft, type Player, type PlayerInput } from '../sim/types.ts';
import { autoAim } from './aim.ts';
import { button, el } from './dom.ts';
import type { View } from './session.ts';

type Pad = 'attack' | 'shoot' | 'heavy' | 'dodge' | 'parry' | 'special' | 'heal' | 'interact' | 'thread';
const BITS: Record<Pad, number> = {
  attack: Btn.Attack, shoot: Btn.Shoot, heavy: Btn.Heavy, dodge: Btn.Dodge, parry: Btn.Parry, special: Btn.Special, heal: Btn.Heal, interact: Btn.Interact, thread: Btn.Thread,
};
const FOOT: Partial<Record<Pad, string>> = { attack: 'Attack', shoot: 'Gun', heavy: 'Heavy', dodge: 'Roll', parry: 'Parry', special: 'Special', heal: 'Repair', interact: 'Use', thread: 'Line' };
/** What each button does in each craft. Anything left out is not on the screen. */
const NAMES: Record<Craft, Partial<Record<Pad, string>>> = {
  foot: FOOT,
  ship: { attack: 'Guns', heavy: 'Missiles', dodge: 'Burn', parry: 'Screen', special: 'Cannon', heal: 'Repair', interact: 'Use' },
  wing: { attack: 'Guns', heavy: 'Missiles', dodge: 'Burn', parry: 'Deflect', heal: 'Repair', interact: 'Use', thread: 'Line' },
  strider: { attack: 'Guns', heavy: 'Rockets', dodge: 'Leap', parry: 'Deflect', special: 'Special', heal: 'Repair', interact: 'Use' },
  skiff: { attack: 'Guns', heavy: 'Charge', dodge: 'Boost', parry: 'Deflect', heal: 'Repair', interact: 'Use' },
};
/** Drawn in a 24 by 24 box. */
const ICONS: Record<Pad | 'bag' | 'menu', string> = {
  attack: 'M20 3 9 14M7 12l5 5M9 15l-5 5', shoot: 'M3 8h17v4h-9l-1 3H8l-1 5H3z', heavy: 'M12 2l2.6 6.4L21 6l-2.4 6.4L22 18l-6.5-.8L12 22l-3.5-4.8L2 18l3.4-5.6L3 6l6.4 2.4z',
  dodge: 'M4 6l6 6-6 6M12 6l6 6-6 6', parry: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', special: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  heal: 'M12 5v14M5 12h14', interact: 'M8 12V5a2 2 0 0 1 4 0v5l6 1.5V16l-2.5 5H10l-5-6.5 1.5-1.5z', thread: 'M4 12h16M4 8v8M20 8v8', bag: 'M5 8h14l1 12H4zM9 8V6a3 3 0 0 1 6 0v2', menu: 'M5 7h14M5 12h14M5 17h14',
};
function icon(d: string): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}

/** Thumb travel from the middle of the stick to full speed, in page pixels. */
const THROW = 46;
/** Sliding this far off an attack button aims by hand. */
const SLIDE = 26;
/** On foot every swing is its own press, so holding the button presses it again this often, in ticks. */
const REPEAT = 10;

/** True where fingers are the main way in, before anyone has touched anything. */
export const fingersFirst = () => matchMedia('(pointer: coarse)').matches;

export function canFullscreen(): boolean {
  return fingersFirst() && document.fullscreenEnabled;
}
/** Sideways shows the most, so ask for that too where the browser allows it. */
export async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) return await document.exitFullscreen();
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch { /* Refused: the game plays just as well without. */ }
}

/** Thumb controls: a stick wherever the left thumb lands, buttons under the right one, and aim that finds the nearest enemy. */
export class Touch {
  private readonly root = el('div', 'thumbs');
  private readonly zone = el('div', 'zone');
  private readonly stick = el('div', 'stick', '', el('i'));
  private readonly pads = {} as Record<Pad, { root: HTMLElement; name: HTMLElement }>;
  private readonly held = new Map<Pad, number>();
  private readonly tapped = new Set<Pad>();
  private thumb: { id: number; x: number; y: number } | null = null;
  private move = { x: 0, y: 0 };
  /** Aim by hand, from sliding off an attack button. */
  private slid: { pad: Pad; x: number; y: number } | null = null;
  private target = 0;
  private craft: Craft | null = null;

  constructor(host: HTMLElement, open: (tab: 'gear' | 'settings') => void) {
    this.root.hidden = true;
    this.root.append(this.zone, this.stick);
    for (const k of Object.keys(BITS) as Pad[]) this.root.append(this.pad(k));
    const corner = (k: 'bag' | 'menu', name: string, tab: 'gear' | 'settings') => {
      const b = button('', `to-${k}`, () => open(tab));
      b.setAttribute('aria-label', name);
      b.append(icon(ICONS[k]));
      return b;
    };
    this.root.append(el('div', 'system', '', corner('bag', 'Loadout', 'gear'), corner('menu', 'Menu', 'settings')));
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    host.append(this.root);
    this.startStick();
    addEventListener('blur', () => this.release());
  }

  show(on: boolean): void {
    if (this.root.hidden === !on) return;
    this.root.hidden = !on;
    this.release();
  }
  private release(): void {
    this.held.clear();
    this.tapped.clear();
    this.thumb = this.slid = null;
    this.move = { x: 0, y: 0 };
    this.stick.classList.remove('on');
    for (const p of Object.values(this.pads)) p.root.classList.remove('down');
  }

  private startStick(): void {
    const { zone, stick } = this;
    const nub = stick.firstElementChild as HTMLElement;
    const place = (x: number, y: number) => (stick.style.transform = `translate(${x}px, ${y}px)`);
    zone.addEventListener('pointerdown', (e) => {
      if (this.thumb) return;
      zone.setPointerCapture(e.pointerId);
      this.thumb = { id: e.pointerId, x: e.clientX, y: e.clientY };
      place(e.clientX, e.clientY);
      nub.style.transform = '';
      stick.classList.add('on');
    });
    zone.addEventListener('pointermove', (e) => {
      const t = this.thumb;
      if (t?.id !== e.pointerId) return;
      let [dx, dy] = [e.clientX - t.x, e.clientY - t.y];
      const l = Math.hypot(dx, dy);
      // The base follows a thumb that wanders, so turning back is always a short move.
      if (l > THROW) {
        [t.x, t.y] = [e.clientX - (dx / l) * THROW, e.clientY - (dy / l) * THROW];
        [dx, dy] = [e.clientX - t.x, e.clientY - t.y];
        place(t.x, t.y);
      }
      nub.style.transform = `translate(${dx}px, ${dy}px)`;
      this.move = l < 7 ? { x: 0, y: 0 } : { x: dx / THROW, y: dy / THROW };
    });
    const up = (e: PointerEvent) => {
      if (this.thumb?.id !== e.pointerId) return;
      this.thumb = null;
      this.move = { x: 0, y: 0 };
      stick.classList.remove('on');
    };
    zone.addEventListener('pointerup', up);
    zone.addEventListener('pointercancel', up);
  }

  private pad(k: Pad): HTMLElement {
    const name = el('span');
    const root = el('div', `pad ${k}`, '', icon(ICONS[k]), name);
    root.setAttribute('role', 'button');
    this.pads[k] = { root, name };
    const aims = k === 'attack' || k === 'shoot' || k === 'heavy';
    let from = { id: -1, x: 0, y: 0 };
    root.addEventListener('pointerdown', (e) => {
      if (this.held.has(k)) return;
      root.setPointerCapture(e.pointerId);
      from = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.held.set(k, 0);
      this.tapped.add(k);
      root.classList.add('down');
    });
    if (aims) root.addEventListener('pointermove', (e) => {
      if (from.id !== e.pointerId || !this.held.has(k)) return;
      const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
      const l = Math.hypot(dx, dy);
      if (l > SLIDE) this.slid = { pad: k, x: dx / l, y: dy / l };
      else if (this.slid?.pad === k) this.slid = null;
    });
    const up = (e: PointerEvent) => {
      if (from.id !== e.pointerId) return;
      from.id = -1;
      this.held.delete(k);
      if (this.slid?.pad === k) this.slid = null;
      root.classList.remove('down');
    };
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    return root;
  }

  /** One tick of intent. */
  read(me: Player | null, view: View | null): Omit<PlayerInput, 'seq'> {
    let buttons = 0;
    for (const [k, t] of this.held) {
      if (k !== 'attack' || me?.craft !== 'foot' || t % REPEAT < REPEAT / 2) buttons |= BITS[k];
      this.held.set(k, t + 1);
    }
    for (const k of this.tapped) buttons |= BITS[k];
    this.tapped.clear();
    const out = { mx: this.move.x, my: this.move.y, ax: 0, ay: 0, buttons };
    if (this.slid) return { ...out, ax: this.slid.x, ay: this.slid.y };
    if (!me || !view) return out;
    const on = (k: Pad) => this.held.has(k) || !!(buttons & BITS[k]);
    const foe = autoAim(me, view.enemies, on('shoot') || on('special') ? 'gun' : on('attack') || on('heavy') ? 'swing' : 'idle', this.target);
    this.target = foe?.id ?? 0;
    if (!foe) return out;
    const l = Math.hypot(foe.x - me.x, foe.y - me.y) || 1;
    return { ...out, ax: (foe.x - me.x) / l, ay: (foe.y - me.y) / l };
  }

  /** Keep the buttons in step with what the player can do right now. */
  update(me: Player | undefined, use: boolean, friends: boolean): void {
    if (!me) return;
    const names = NAMES[me.craft];
    if (me.craft !== this.craft) {
      this.craft = me.craft;
      for (const k of Object.keys(this.pads) as Pad[]) this.pads[k].name.textContent = names[k] ?? '';
      // Only people on foot attack with a blade.
      this.pads.attack.root.querySelector('path')!.setAttribute('d', ICONS[me.craft === 'foot' ? 'attack' : 'shoot']);
    }
    const hide = (k: Pad, gone: boolean) => {
      const { root } = this.pads[k];
      if (root.hidden === gone) return;
      root.hidden = gone;
      if (gone) this.held.delete(k);
    };
    for (const k of Object.keys(this.pads) as Pad[]) hide(k, !names[k] || (k === 'interact' && !use) || (k === 'thread' && !friends));
    const dim = (k: Pad, on: boolean) => this.pads[k].root.classList.toggle('dim', on);
    dim('special', me.meter < (me.craft === 'ship' ? 100 : 50));
    dim('heal', me.flasks <= 0 || me.hp >= me.d.maxHp);
    dim('shoot', me.jam);
    dim('dodge', me.stamina <= 0);
  }
}
