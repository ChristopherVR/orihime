import { Btn, type PlayerInput } from '../sim/types.ts';

export type Device = 'touch' | 'keys' | 'keys2' | `pad${0 | 1 | 2 | 3}`;

type Raw = Omit<PlayerInput, 'seq'>;

/** Keyboard one: WASD + mouse. Keyboard two: arrows + numpad, for couch play without a pad. */
const KEYS: Record<string, number> = {
  Mouse0: Btn.Attack, Mouse2: Btn.Shoot, Mouse1: Btn.Heavy, KeyC: Btn.Heavy, KeyJ: Btn.Attack, KeyK: Btn.Heavy, KeyL: Btn.Shoot,
  Space: Btn.Dodge, KeyQ: Btn.Parry, KeyR: Btn.Heal, KeyE: Btn.Interact, ShiftLeft: Btn.Thread, KeyF: Btn.Special,
};
const KEYS2: Record<string, number> = {
  Numpad1: Btn.Attack, Numpad2: Btn.Heavy, Numpad0: Btn.Dodge, Numpad3: Btn.Parry, Numpad4: Btn.Heal, Numpad5: Btn.Interact,
  NumpadDecimal: Btn.Thread, Numpad6: Btn.Special, NumpadAdd: Btn.Shoot,
};
/** Standard gamepad mapping. */
const PAD: Record<number, number> = {
  0: Btn.Dodge, 1: Btn.Heal, 2: Btn.Attack, 3: Btn.Special, 4: Btn.Thread, 5: Btn.Parry, 6: Btn.Heavy, 7: Btn.Shoot, 12: Btn.Interact, 13: Btn.Interact,
};

type Prompt = 'interact' | 'thread' | 'bag' | 'menu' | 'special' | 'parry';
export const PROMPTS: Record<'touch' | 'keys' | 'keys2' | 'pad', Record<Prompt, string>> = {
  touch: { interact: 'Use', thread: 'Thread', bag: 'Gear', menu: 'Menu', special: 'Cannon', parry: 'Parry' },
  keys: { interact: 'E', thread: 'Shift', bag: 'Tab', menu: 'Esc', special: 'F', parry: 'Q' },
  keys2: { interact: 'Num 5', thread: 'Num .', bag: 'Num /', menu: 'Esc', special: 'Num 6', parry: 'Num 3' },
  pad: { interact: 'D-pad ↑', thread: 'LB', bag: 'Back', menu: 'Start', special: 'Y', parry: 'RB' },
};
export const promptsFor = (d: Device) => PROMPTS[d === 'touch' || d === 'keys' || d === 'keys2' ? d : 'pad'];

/** Everything a player can do, for the help screen: [what, keyboard, gamepad]. */
export const CONTROLS: [string, string, string][] = [
  ['Move', 'W A S D', 'Left stick'], ['Aim', 'Mouse', 'Right stick'], ['Attack / main guns', 'Left click', 'X'], ['Shoot sidearm', 'Right click', 'RT'],
  ['Heavy attack / missiles', 'C or middle click', 'LT'], ['Roll / burn', 'Space', 'A'], ['Parry magenta / screen', 'Q', 'RB'], ['Special / salvo / Dawn Cannon', 'F', 'Y'],
  ['Repair', 'R', 'B'], ['Use, rest, revive (hold)', 'E', 'D-pad up'], ['Thread, with a friend', 'Shift (hold)', 'LB (hold)'], ['Loadout', 'Tab', 'Back'], ['Menu', 'Esc', 'Start'],
];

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

export function startInput(surface: HTMLElement): void {
  const press = (code: string) => {
    if (!down.has(code)) tapped.add(code);
    down.add(code);
  };
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || uiOpen) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) press(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());
  surface.addEventListener('mousemove', (e) => Object.assign(mouse, { x: e.clientX, y: e.clientY, seen: true }));
  surface.addEventListener('mousedown', (e) => {
    e.preventDefault();
    press(`Mouse${e.button}`);
  });
  addEventListener('mouseup', (e) => down.delete(`Mouse${e.button}`));
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
}

const held = (code: string) => down.has(code) || tapped.has(code);
const axis = (neg: string, pos: string) => (held(pos) ? 1 : 0) - (held(neg) ? 1 : 0);
const bits = (map: Record<string, number>) => Object.entries(map).reduce((b, [k, v]) => (held(k) ? b | v : b), 0);

/** Pages shown inside another page may be refused gamepads, by an error rather than an empty list. */
const allPads = (): (Gamepad | null)[] => {
  try {
    return [...navigator.getGamepads()];
  } catch {
    return [];
  }
};
export const pads = () => allPads().filter((p): p is Gamepad => !!p?.connected && p.index < 4);

/** Read a device. `from` is where that player stands and `ground` finds the world point under the mouse. */
export function read(device: Device, from: { x: number; y: number }, ground: (px: number, py: number) => { x: number; y: number }): Raw {
  if (device === 'keys') {
    const buttons = bits(KEYS);
    const at = ground(mouse.x, mouse.y);
    const [dx, dy] = [at.x - from.x, at.y - from.y];
    const l = Math.hypot(dx, dy);
    const aim = mouse.seen && l > 8;
    return { mx: axis('KeyA', 'KeyD'), my: axis('KeyW', 'KeyS'), ax: aim ? dx / l : 0, ay: aim ? dy / l : 0, buttons };
  }
  if (device === 'keys2') {
    return { mx: axis('ArrowLeft', 'ArrowRight'), my: axis('ArrowUp', 'ArrowDown'), ax: 0, ay: 0, buttons: bits(KEYS2) };
  }
  const pad = allPads()[Number(device.slice(3))];
  if (!pad) return { mx: 0, my: 0, ax: 0, ay: 0, buttons: 0 };
  const stick = (i: number): [number, number] => {
    const x = pad.axes[i] ?? 0;
    const y = pad.axes[i + 1] ?? 0;
    return Math.hypot(x, y) < 0.22 ? [0, 0] : [x, y];
  };
  const [mx, my] = stick(0);
  const [ax, ay] = stick(2);
  let buttons = 0;
  for (const [i, bit] of Object.entries(PAD)) if (pad.buttons[Number(i)]?.pressed) buttons |= bit;
  return { mx, my, ax, ay, buttons };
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
  const pad = allPads()[index];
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
    ok: edge('ok', b(0)), back: edge('back', b(1)), menu: edge('menu', b(9)), bag: edge('bag', b(8)), next: edge('next', b(5)), prev: edge('prev', b(4)), alt: edge('alt', b(2)),
  };
}
