import { expect, test } from 'vitest';
import { cleanBindings } from '../src/net/protocol.ts';
import { DEFAULTS, bindings, keyFor, label, learnKeyboard, rebind, reset, restore, setBindings, usable, withKeys, type Bindings } from '../src/client/bindings.ts';

const change = (b: Bindings, ...[device, action, n, code]: [Parameters<typeof rebind>[1], Parameters<typeof rebind>[2], number, string]) => rebind(b, device, action, n, code)!;
/** Every action keeps as many keys as it started with, and no key does two things. */
const sound = (b: Bindings) => {
  expect(Object.keys(b)).toEqual(Object.keys(DEFAULTS));
  for (const k of Object.keys(DEFAULTS)) expect(b[k], k).toHaveLength(DEFAULTS[k]!.length);
  const all = Object.values(b).flat();
  expect(new Set(all).size).toBe(all.length);
};

test('the defaults do not clash and could all be chosen by hand', () => {
  sound(DEFAULTS);
  for (const [k, codes] of Object.entries(DEFAULTS)) for (const c of codes) expect(usable(k.split('.')[0] as 'keys', c), c).toBe(true);
});

test('a free key moves in, and a taken one is traded', () => {
  const free = change(DEFAULTS, 'keys', 'dodge', 0, 'KeyX');
  expect(free.swap).toBeNull();
  expect(free.next['keys.dodge']).toEqual(['KeyX']);
  const taken = change(free.next, 'keys', 'parry', 0, 'KeyE');
  expect(taken.swap).toEqual({ device: 'keys', action: 'interact', code: 'KeyQ' });
  expect(taken.next['keys.interact']).toEqual(['KeyQ']);
  expect(change(DEFAULTS, 'keys', 'parry', 0, 'KeyQ')).toEqual({ next: DEFAULTS, swap: null });
  sound(taken.next);
});

test('two players on one keyboard trade with each other, while every pad is its own', () => {
  const keys = change(DEFAULTS, 'keys', 'up', 0, 'ArrowUp');
  expect(keys.swap).toEqual({ device: 'keys2', action: 'up', code: 'KeyW' });
  sound(keys.next);
  const pad = change(DEFAULTS, 'pad1', 'dodge', 0, 'pad1:1');
  expect(pad.swap).toEqual({ device: 'pad1', action: 'heal', code: 'pad1:0' });
  expect(pad.next['pad0.dodge']).toEqual(['pad0:0']);
  expect(rebind(DEFAULTS, 'pad1', 'dodge', 0, 'pad0:1')).toBeNull();
});

test('keys that menus, joining or the browser need are refused', () => {
  for (const c of ['Escape', 'Enter', 'NumpadEnter', 'KeyM', 'ControlLeft', 'MetaLeft', 'F5', '', 'pad0:1']) expect(usable('keys', c), c).toBe(false);
  for (const c of ['pad0:9', 'pad0:16', 'KeyA']) expect(usable('pad0', c), c).toBe(false);
});

test('reset puts one device back and leaves the others whole', () => {
  let b = change(DEFAULTS, 'pad0', 'dodge', 0, 'pad0:1').next;
  b = change(b, 'keys2', 'heal', 0, 'KeyT').next;
  b = change(b, 'keys', 'up', 0, 'ArrowUp').next;
  b = change(b, 'keys', 'attack', 0, 'KeyE').next;
  const after = reset(b, 'keys');
  sound(after);
  for (const k of Object.keys(DEFAULTS).filter((k) => k.startsWith('keys.'))) expect(after[k]).toEqual(DEFAULTS[k]);
  expect(after['keys2.heal']).toEqual(['KeyT']);
  expect(after['pad0.dodge']).toEqual(['pad0:1']);
});

test('saved keys come back exactly, and a spoiled save still gives a full set', () => {
  let b = DEFAULTS;
  for (const [a, c] of [['up', 'ArrowUp'], ['attack', 'KeyW'], ['bag', 'Mouse2'], ['heavy', 'Tab']] as const) b = change(b, 'keys', a, 0, c).next;
  expect(restore(cleanBindings(JSON.parse(JSON.stringify(b))))).toEqual(b);
  for (const raw of [null, 7, 'x', [], { 'keys.up': 'KeyT' }, { __proto__: 1, 'keys.up': ['KeyE', 'KeyE', {}], 'keys.down': ['KeyE'], 'keys.attack': [null, 'Escape', 'x'.repeat(99)], 'pad0.dodge': ['pad1:0'], nope: ['KeyT'] }]) sound(restore(cleanBindings(raw)));
});

test('prompts follow the keys in use', () => {
  const store = new Map<string, string>();
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } });
  setBindings(change(bindings(), 'keys', 'interact', 0, 'KeyG').next);
  expect(withKeys('Hold {interact}', 'keys')).toBe('Hold G');
  expect([keyFor('keys2', 'interact'), keyFor('pad2', 'bag'), keyFor('keys', 'attack')]).toEqual(['Num 5', 'Back', 'Left click']);
  expect(JSON.parse(store.get('orihime:controls')!)['keys.interact']).toEqual(['KeyG']);
  learnKeyboard([['KeyQ', 'a']]);
  expect([label('KeyQ'), label('Digit4'), label('Mouse3'), label('pad0:12')]).toEqual(['A', '4', 'Mouse 4', 'D-pad ↑']);
});
