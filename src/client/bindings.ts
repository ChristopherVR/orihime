import { Btn } from '../sim/types.ts';
import { loadControls, saveControls } from './save.ts';

/** `touch` is the thumbs on a phone. Its buttons are on the screen (`touch.ts`), so it has no keys to change. */
export type Device = 'touch' | 'keys' | 'keys2' | `pad${0 | 1 | 2 | 3}`;

/** Everything that can be moved to another key, in the order the controls page lists it. */
export const ACTIONS = {
  up: 'Move up', down: 'Move down', left: 'Move left', right: 'Move right',
  attack: 'Attack / main guns', shoot: 'Shoot sidearm', heavy: 'Heavy attack / missiles', dodge: 'Roll / burn', parry: 'Parry magenta / screen', special: 'Special / salvo / Dawn Cannon',
  heal: 'Repair', interact: 'Use, rest, revive (hold)', thread: 'Thread, with a friend (hold)', bag: 'Loadout',
};
export type ActionId = keyof typeof ACTIONS;

export const BUTTONS: Partial<Record<ActionId, number>> = {
  attack: Btn.Attack, shoot: Btn.Shoot, heavy: Btn.Heavy, dodge: Btn.Dodge, parry: Btn.Parry, special: Btn.Special, heal: Btn.Heal, interact: Btn.Interact, thread: Btn.Thread,
};

/** The first key of each action is the one prompts show. */
type Layout = Partial<Record<ActionId, readonly string[]>>;
/** Keyboard one: WASD + mouse. Keyboard two: arrows + numpad, for couch play without a pad. */
const KEYS: Layout = {
  up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
  attack: ['Mouse0', 'KeyJ'], shoot: ['Mouse2', 'KeyL'], heavy: ['KeyC', 'KeyK', 'Mouse1'], dodge: ['Space'], parry: ['KeyQ'], special: ['KeyF'],
  heal: ['KeyR'], interact: ['KeyE'], thread: ['ShiftLeft'], bag: ['Tab'],
};
const KEYS2: Layout = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  attack: ['Numpad1'], shoot: ['NumpadAdd'], heavy: ['Numpad2'], dodge: ['Numpad0'], parry: ['Numpad3'], special: ['Numpad6'],
  heal: ['Numpad4'], interact: ['Numpad5'], thread: ['NumpadDecimal'], bag: ['NumpadDivide'],
};
/** Standard gamepad mapping. The sticks and Start stay put. */
const PAD: Partial<Record<ActionId, readonly number[]>> = {
  attack: [2], shoot: [7], heavy: [6], dodge: [0], parry: [5], special: [3], heal: [1], interact: [12, 13], thread: [4], bag: [8],
};

/**
 * One flat table: `device.action` to the codes that trigger it. Pad codes carry their pad (`pad0:2`), so a code
 * belongs to one action in the whole table, and the two keyboard players can never end up sharing a key.
 */
export type Bindings = Record<string, readonly string[]>;
const slot = (device: Device, action: ActionId) => `${device}.${action}`;
const layout = (device: Device, l: Layout) => Object.entries(l).map(([a, codes]) => [slot(device, a as ActionId), codes] as const);
export const DEFAULTS: Bindings = Object.fromEntries([
  ...layout('keys', KEYS), ...layout('keys2', KEYS2),
  ...([0, 1, 2, 3] as const).flatMap((n) => layout(`pad${n}`, Object.fromEntries(Object.entries(PAD).map(([a, b]) => [a, b.map((i) => `pad${n}:${i}`)])))),
]);

const isPad = (d: Device) => d.startsWith('pad');
/** Keys the game or the browser needs: menus, joining, mute, and combinations like Ctrl+W that would close the page. */
const RESERVED = /^(Escape|Enter|NumpadEnter|KeyM|(Control|Alt|Meta|OS).*|F\d+|CapsLock|NumLock|ScrollLock|PrintScreen|Pause|ContextMenu|Unidentified)$/;
export function usable(device: Device, code: string): boolean {
  if (isPad(device)) return code.startsWith(`${device}:`) && /^\d:([0-8]|1[0-5])$/.test(code.slice(3));
  return /^[A-Z][A-Za-z0-9]{1,23}$/.test(code) && !RESERVED.test(code);
}

export interface Swap {
  device: Device;
  action: ActionId;
  /** What that action uses from now on. */
  code: string;
}
/**
 * Give an action a new key. If something already uses it the two trade keys, so nothing is ever left without one.
 * Null if the key cannot be used there.
 */
export function rebind(b: Bindings, device: Device, action: ActionId, n: number, code: string): { next: Bindings; swap: Swap | null } | null {
  const at = slot(device, action);
  const old = b[at]?.[n];
  if (!old || !usable(device, code)) return null;
  const was = Object.keys(b).find((k) => b[k]!.includes(code));
  const next = Object.fromEntries(Object.entries(b).map(([k, codes]) => [k, codes.map((c, i) => (k === at && i === n ? code : c === code ? old : c))]));
  const [d, a] = (was ?? '').split('.') as [Device, ActionId];
  return { next, swap: was && was !== at ? { device: d, action: a, code: old } : null };
}

/** Lay a set of keys over another by trading, so the result is always complete and free of clashes whatever `over` holds. */
function lay(base: Bindings, over: Bindings, only?: Device): Bindings {
  let b = base;
  for (const k of Object.keys(DEFAULTS)) {
    const [device, action] = k.split('.') as [Device, ActionId];
    if (!only || device === only) over[k]?.forEach((code, n) => (b = rebind(b, device, action, n, code)?.next ?? b));
  }
  return b;
}
export const restore = (saved: Bindings) => lay(DEFAULTS, saved);
export const reset = (b: Bindings, device: Device) => lay(b, DEFAULTS, device);

// ---------------------------------------------------------------- the ones in use

let now = restore(loadControls());
let version = 0;
export const bindings = () => now;
/** Goes up with every change, so whatever shows keys knows to redraw. */
export const bindingsVersion = () => version;
export function setBindings(b: Bindings): void {
  now = b;
  version++;
  saveControls(b);
}

const NONE: readonly string[] = [];
export const codesOf = (device: Device, action: ActionId) => now[slot(device, action)] ?? NONE;
export const isBound = (code: string) => Object.values(now).some((codes) => codes.includes(code));

// ---------------------------------------------------------------- names

const NAMES: Record<string, string> = {
  Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', ShiftLeft: 'Shift', ShiftRight: 'Right Shift',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: '\'', Backquote: '`', Backslash: '\\', Comma: ',', Period: '.', Slash: '/',
};
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →'];

/** What is printed on this keyboard, where the browser will say. Codes name positions: KeyQ is labelled A on AZERTY. */
const printed = new Map<string, string>();
export function learnKeyboard(keys: Iterable<[string, string]>): void {
  for (const [code, key] of keys) if (key.trim()) printed.set(code, key.toUpperCase());
  version++;
}
export function label(code: string): string {
  if (code.startsWith('pad')) return PAD_NAMES[Number(code.slice(5))] ?? code;
  return printed.get(code) ?? NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/^Mouse(\d+)$/, (_, n) => `Mouse ${Number(n) + 1}`);
}
/** What the buttons on the screen are called in prompts. */
const THUMBS: Partial<Record<ActionId, string>> = { attack: 'Attack', shoot: 'Gun', heavy: 'Heavy', dodge: 'Roll', parry: 'Parry', special: 'Special', heal: 'Repair', interact: 'Use', thread: 'Line', bag: 'Gear' };
/** The key to show in a prompt. */
export const keyFor = (device: Device, action: ActionId) => device === 'touch' ? THUMBS[action] ?? '' : label(codesOf(device, action)[0] ?? '');
/** Put this player's keys into a line: "Hold {interact}". */
export const withKeys = (text: string, device: Device) => text.replace(/\{(\w+)\}/g, (_, a) => keyFor(device, a as ActionId));
