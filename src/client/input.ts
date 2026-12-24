import type { PlayerInput } from '../sim/types.ts';
import { BUTTONS, codesOf, isBound, learnKeyboard, usable, type ActionId, type Device } from './bindings.ts';

export type { Device };
type Raw = Omit<PlayerInput, 'seq'>;

/** While a menu is up, keys belong to it. */
let uiOpen = false;
export const setUiOpen = (on: boolean) => {
  uiOpen = on;
  down.clear();
  tapped.clear();
};

const down = new Set<string>();
/** Presses since the last read, so a tap shorter than a tick still counts. */
const tapped = new Set<string>();
const mouse = { x: 0, y: 0, seen: false };

/** Waiting for the player to press the key they want for something. */
let listening: { device: Device; done: (code: string | null) => void } | null = null;
/** The key or click that answered: its release must not press anything in the menu. */
let answered = '';
/** Pad buttons still down from choosing what to change. */
let padsHeld = new Set<string>();
const padsDown = () => new Set(pads().flatMap((p) => p.buttons.flatMap((b, i) => (b.pressed ? [`pad${p.index}:${i}`] : []))));

/** Hear the next usable key, click or button for a device. Null means they changed their mind (Esc or Start). */
export function listen(device: Device, done: (code: string | null) => void): void {
  stopListening();
  listening = { device, done };
  padsHeld = padsDown();
}
export function stopListening(): void {
  hear(null);
}
export const isListening = () => !!listening;
function hear(code: string | null): void {
  const l = listening;
  listening = null;
  l?.done(code);
}
/** Call every frame, before menus read the pads. True if this frame's presses were an answer, not a menu command. */
export function listenToPads(): boolean {
  if (!listening) return false;
  const on = padsDown();
  const { device } = listening;
  const fresh = [...on].filter((c) => !padsHeld.has(c));
  padsHeld = on;
  if (fresh.some((c) => c.endsWith(':9'))) hear(null);
  else {
    const code = fresh.find((c) => usable(device, c));
    if (code) hear(code);
  }
  return true;
}

/** Runs ahead of every other listener on the page, so the answer never also works a menu. */
function startListening(): void {
  const eat = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const offer = (code: string) => {
    if (!listening || !usable(listening.device, code)) return;
    answered = code;
    hear(code);
  };
  addEventListener('keydown', (e) => {
    if (!listening) return;
    eat(e);
    if (e.repeat) return;
    if (e.code === 'Escape') hear(null);
    else offer(e.code);
  }, true);
  addEventListener('keyup', (e) => {
    if (e.code !== answered) return;
    answered = '';
    eat(e);
  }, true);
  addEventListener('mousedown', (e) => {
    answered = '';
    if (!listening) return;
    // A pad is being asked, so a click means they went back to the mouse.
    if (listening.device.startsWith('pad')) return hear(null);
    eat(e);
    offer(`Mouse${e.button}`);
  }, true);
  for (const type of ['mouseup', 'click', 'auxclick', 'contextmenu'] as const) {
    addEventListener(type, (e) => {
      if (!answered.startsWith('Mouse')) return;
      eat(e);
      // The click and the context menu come straight after the release.
      if (type === 'mouseup') setTimeout(() => (answered = ''), 60);
    }, true);
  }
}

/** Call before anything else listens for keys. */
export function startInput(surface: HTMLElement): void {
  startListening();
  const board = (navigator as { keyboard?: { getLayoutMap?: () => Promise<Iterable<[string, string]>> } }).keyboard;
  board?.getLayoutMap?.().then(learnKeyboard, () => {});
  const press = (code: string) => {
    if (!down.has(code)) tapped.add(code);
    down.add(code);
  };
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || uiOpen) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) || (isBound(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey)) e.preventDefault();
    if (!e.repeat) press(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());
  surface.addEventListener('mousemove', (e) => Object.assign(mouse, { x: e.clientX, y: e.clientY, seen: true }));
  surface.addEventListener('mousedown', (e) => {
    e.preventDefault();
    press(`Mouse${e.button}`);
  });
  addEventListener('mouseup', (e) => {
    down.delete(`Mouse${e.button}`);
    // The side buttons would leave the page.
    if (e.button > 2) e.preventDefault();
  });
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
}

const held = (code: string) => down.has(code) || tapped.has(code);
const doing = (device: Device, action: ActionId) => codesOf(device, action).some(held);
const axis = (device: Device, neg: ActionId, pos: ActionId) => (doing(device, pos) ? 1 : 0) - (doing(device, neg) ? 1 : 0);
const bits = (on: (action: ActionId) => boolean) => Object.entries(BUTTONS).reduce((b, [a, bit]) => (on(a as ActionId) ? b | bit : b), 0);
/** A keyboard player just asked for their loadout. Pads ask through `padEdges`. */
export const wantsBag = (device: 'keys' | 'keys2') => codesOf(device, 'bag').some((c) => tapped.has(c));

/** A page shown inside another one may be refused gamepads, and then even asking throws. */
const gamepads = (): (Gamepad | null)[] => {
  try {
    return navigator.getGamepads();
  } catch {
    return [];
  }
};
export const pads = () => [...gamepads()].filter((p): p is Gamepad => !!p?.connected && p.index < 4);

const padHas = (pad: Gamepad, device: Device, action: ActionId) => codesOf(device, action).some((c) => pad.buttons[Number(c.slice(5))]?.pressed);

/** Read a device. `from` is where that player stands and `ground` finds the world point under the mouse. */
export function read(device: Device, from: { x: number; y: number }, ground: (px: number, py: number) => { x: number; y: number }): Raw {
  if (device === 'keys') {
    const buttons = bits((a) => doing(device, a));
    const at = ground(mouse.x, mouse.y);
    const [dx, dy] = [at.x - from.x, at.y - from.y];
    const l = Math.hypot(dx, dy);
    const aim = mouse.seen && l > 8;
    return { mx: axis(device, 'left', 'right'), my: axis(device, 'up', 'down'), ax: aim ? dx / l : 0, ay: aim ? dy / l : 0, buttons };
  }
  if (device === 'keys2') {
    return { mx: axis(device, 'left', 'right'), my: axis(device, 'up', 'down'), ax: 0, ay: 0, buttons: bits((a) => doing(device, a)) };
  }
  const pad = gamepads()[Number(device.slice(3))];
  if (!pad) return { mx: 0, my: 0, ax: 0, ay: 0, buttons: 0 };
  const stick = (i: number): [number, number] => {
    const x = pad.axes[i] ?? 0;
    const y = pad.axes[i + 1] ?? 0;
    return Math.hypot(x, y) < 0.22 ? [0, 0] : [x, y];
  };
  const [mx, my] = stick(0);
  const [ax, ay] = stick(2);
  return { mx, my, ax, ay, buttons: bits((a) => padHas(pad, device, a)) };
}

/** Call once per sim tick, after every device has been read. */
export const endInputTick = () => tapped.clear();

/** Devices nobody is using whose join button is being pressed. */
export function joiners(used: Device[]): Device[] {
  const out: Device[] = [];
  if (!used.includes('keys2') && held('NumpadEnter')) out.push('keys2');
  if (!used.includes('keys') && held('Enter')) out.push('keys');
  for (const p of pads()) {
    const d = `pad${p.index}` as Device;
    if (!used.includes(d) && (p.buttons[9]?.pressed || p.buttons[0]?.pressed)) out.push(d);
  }
  return out;
}

/** Pad buttons and stick pushes that went down since last asked: how menus are driven from the couch. */
const padWas = new Map<string, boolean>();
export function padEdges(index: number): { up: boolean; down: boolean; left: boolean; right: boolean; ok: boolean; back: boolean; menu: boolean; bag: boolean; next: boolean; prev: boolean; alt: boolean } {
  const pad = gamepads()[index];
  const edge = (name: string, on: boolean) => {
    const key = `${index}:${name}`;
    const was = padWas.get(key) ?? false;
    padWas.set(key, on);
    return on && !was;
  };
  const b = (i: number) => !!pad?.buttons[i]?.pressed;
  const [x, y] = [pad?.axes[0] ?? 0, pad?.axes[1] ?? 0];
  return {
    up: edge('up', b(12) || y < -0.6), down: edge('down', b(13) || y > 0.6), left: edge('left', b(14) || x < -0.6), right: edge('right', b(15) || x > 0.6),
    ok: edge('ok', b(0)), back: edge('back', b(1)), menu: edge('menu', b(9)), bag: edge('bag', !!pad && padHas(pad, `pad${index}` as Device, 'bag')), next: edge('next', b(5)), prev: edge('prev', b(4)), alt: edge('alt', b(2)),
  };
}
