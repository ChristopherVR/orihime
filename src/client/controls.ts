import { sfx } from './audio.ts';
import { ACTIONS, bindings, codesOf, label, rebind, reset, setBindings, type ActionId, type Device } from './bindings.ts';
import { button, el } from './dom.ts';
import { listen, pads } from './input.ts';

const deviceName = (d: Device) => (d === 'keys' ? 'Keyboard and mouse' : d === 'keys2' ? 'Second keyboard player' : `Gamepad ${Number(d.slice(3)) + 1}`);
/** What cannot be moved, so nobody hunts for it. */
const FIXED = { pad: 'Left stick moves, right stick aims, Start opens the menu.', keys: 'The mouse aims. Esc opens the menu and M mutes.', keys2: 'Aims where you walk.' };

/** Thumbs have nothing to rebind, so say how they work instead. */
function touchPage(): HTMLElement {
  const lines: [string, string][] = [
    ['Left thumb', 'Touch anywhere on the left and slide to move. A small slide walks.'],
    ['Aim', 'You face the nearest enemy by yourself. To aim by hand, slide your thumb off Attack, Gun or Heavy.'],
    ['Attack', 'Tap for one swing or hold to keep swinging. Every swing costs stamina, the green bar.'],
    ['Parry', 'Press it as a magenta attack lands. Magenta can always be turned aside.'],
    ['Roll', 'Slide the way you want to go, then press.'],
    ['Use', 'Appears when there is something to use, someone to revive, or guards to creep past.'],
  ];
  return el('div', 'bindings', '', el('div', 'thumbhelp', '', ...lines.flatMap(([b, t]) => [el('b', '', b), el('p', '', t)])));
}

/** Every device's keys, each changed by pressing it and then the new one. Opens on the asking player's own device. */
export function controlsPage(mine: Device): HTMLElement {
  if (mine === 'touch') return touchPage();
  const own = mine;
  const root = el('div', 'bindings');
  const note = el('p', 'note');
  note.setAttribute('role', 'status');
  let device: Exclude<Device, 'touch'> = own;
  let waiting = '';

  const choose = (action: ActionId, n: number, k: string) => {
    waiting = k;
    note.textContent = device.startsWith('pad') ? `Press a button on ${deviceName(device).toLowerCase()}. Start cancels.` : 'Press a key or mouse button. Esc cancels.';
    draw(k);
    listen(device, (code) => {
      waiting = '';
      note.textContent = '';
      const done = code && rebind(bindings(), device, action, n, code);
      if (done) {
        setBindings(done.next);
        const { swap } = done;
        const whose = swap && swap.device !== device ? ` (${deviceName(swap.device).toLowerCase()})` : '';
        note.textContent = swap ? `${label(code)} was taken, so they traded: ${ACTIONS[swap.action]}${whose} is now ${label(swap.code)}.` : `${ACTIONS[action]} is now ${label(code)}.`;
      }
      sfx(done ? 'ui_ok' : 'ui_back', 0.5);
      draw(k);
    });
  };

  function draw(focus = ''): void {
    const kind = device.startsWith('pad') ? 'pad' : (device as 'keys' | 'keys2');
    const all = [...new Set<Exclude<Device, 'touch'>>(['keys', 'keys2', 'pad0', own, ...pads().map((p) => `pad${p.index}` as `pad${0 | 1 | 2 | 3}`)])].sort();
    const devices = el('div', 'line', '', ...all.map((d) => {
      const b = button(deviceName(d), 'device', () => {
        device = d;
        note.textContent = '';
        draw(`dev-${d}`);
      });
      b.dataset.k = `dev-${d}`;
      b.setAttribute('aria-pressed', String(d === device));
      return b;
    }));
    const rows = (Object.keys(ACTIONS) as ActionId[]).filter((a) => codesOf(device, a).length).map((a) => el('div', 'bind', '', el('span', '', ACTIONS[a]), ...codesOf(device, a).map((code, n) => {
      const k = `bind-${a}-${n}`;
      const b = button(k === waiting ? 'Press…' : label(code), 'key', () => choose(a, n, k));
      b.dataset.k = k;
      b.setAttribute('aria-label', `${ACTIONS[a]}: ${k === waiting ? 'press a key' : label(code)}`);
      if (k === waiting) b.classList.add('waiting');
      return b;
    })));
    const undo = button('Reset to defaults', '', () => {
      setBindings(reset(bindings(), device));
      note.textContent = `${deviceName(device)} is back to its defaults.`;
      sfx('ui_ok', 0.5);
      draw('reset');
    });
    undo.dataset.k = 'reset';
    root.replaceChildren(devices, el('div', 'binds', '', ...rows), el('p', 'fixed', FIXED[kind]), el('div', 'line', '', undo, note));
    if (focus) root.querySelector<HTMLElement>(`[data-k="${focus}"]`)?.focus({ focusVisible: true });
  }
  draw();
  return root;
}
