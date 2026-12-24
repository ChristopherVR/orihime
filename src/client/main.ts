import '@fontsource/limelight';
import '@fontsource/ranchers';
import './style.css';
import { cleanProfile } from '../net/protocol.ts';
import { HEROES, HERO_IDS } from '../sim/data.ts';
import { DT, type HeroId, type Player, type Profile } from '../sim/types.ts';
import { drawHero } from './art/hero.ts';
import { SQUASH } from './art/ground.ts';
import { playEvent, setMood, startAudio, toggleMute } from './audio.ts';
import { Hud, el } from './hud.ts';
import { endInputTick, joiners, pads, read, startInput, type Device } from './input.ts';
import { Renderer } from './renderer.ts';
import { Session, type View } from './session.ts';

const stage = document.querySelector<HTMLElement>('#stage')!;
const menu = document.querySelector<HTMLElement>('#menu')!;
const hud = new Hud(document.querySelector<HTMLElement>('#hud')!);
const renderer = new Renderer();
let session: Session | null = null;
let lastView: View | null = null;

// ---- saves: one character per hero and couch seat, kept in this browser

const saveKey = (seat: number, hero: HeroId) => `silk:${seat}:${hero}`;
function load(seat: number, hero: HeroId, name: string): Profile {
  let raw: unknown;
  try {
    raw = JSON.parse(localStorage.getItem(saveKey(seat, hero)) ?? '{}');
  } catch {
    raw = {};
  }
  return { ...cleanProfile(raw), hero, name: cleanProfile({ name }).name };
}
function save(seat: number, p: Player): void {
  localStorage.setItem(saveKey(seat, p.hero), JSON.stringify({ stats: p.stats, buttons: p.buttons }));
}

// ---- menu

let hero: HeroId = localStorage.getItem('silk:hero') === 'thimble' ? 'thimble' : 'bobbin';
const nameBox = el('input');
nameBox.maxLength = 14;
nameBox.placeholder = 'Your name';
nameBox.setAttribute('aria-label', 'Your name');
nameBox.value = localStorage.getItem('silk:name') ?? '';
const codeBox = el('input');
codeBox.maxLength = 4;
codeBox.placeholder = 'Room code';
codeBox.setAttribute('aria-label', 'Room code');
codeBox.value = new URLSearchParams(location.search).get('room')?.slice(0, 4).toUpperCase() ?? '';
const note = el('p', 'note');
note.setAttribute('role', 'status');

function button(text: string, cls: string, run: () => void): HTMLButtonElement {
  const b = el('button', `btn ${cls}`, text);
  b.type = 'button';
  b.onclick = run;
  return b;
}

function buildMenu(): void {
  const picks = HERO_IDS.map((id, slot) => {
    const art = el('canvas');
    art.width = art.height = 260;
    const c = art.getContext('2d')!;
    c.translate(104, 240);
    c.scale(1.32, 1.32);
    drawHero(c, id, slot, 'idle', 1, false);
    const b = el('button', 'hero', '', art, el('b', '', HEROES[id].name), el('small', '', HEROES[id].blurb));
    b.type = 'button';
    b.onclick = () => {
      hero = id;
      picks.forEach((p, i) => p.setAttribute('aria-pressed', String(HERO_IDS[i] === id)));
    };
    b.setAttribute('aria-pressed', String(id === hero));
    return b;
  });
  const keys = el('p', 'keys');
  for (const [k, v] of [
    ['WASD', 'move'], ['Mouse', 'aim'], ['Click', 'attack'], ['Right click', 'heavy'], ['Space', 'roll'], ['Q', 'parry pink'],
    ['R', 'oil'], ['F', 'special'], ['E', 'rest / revive'], ['Shift', 'thread (with a friend)'],
  ] as const) keys.append(el('b', '', k), ` ${v}   `);
  menu.append(el('div', 'card', '',
    el('h1', '', 'Silk'),
    el('p', 'tag', 'A co-operative calamity in needle and thread'),
    el('div', 'heroes', '', ...picks),
    el('div', 'row', '', nameBox, button('Play here', 'main', () => start({ online: false }))),
    el('div', 'row', '', button('Host online', '', () => start({ online: true, code: '' })), codeBox,
      button('Join', '', () => (codeBox.value.trim() ? start({ online: true, code: codeBox.value }) : void (note.textContent = 'Type the room code first.')))),
    note, keys));
}

function start(mode: { online: false } | { online: true; code: string }): void {
  if (session) return;
  startAudio();
  localStorage.setItem('silk:name', nameBox.value);
  localStorage.setItem('silk:hero', hero);
  note.textContent = mode.online ? 'Threading the line…' : '';
  // Whoever pressed Play with a pad plays with the pad.
  const device: Device = pads().find((p) => p.buttons.some((b) => b.pressed)) ? 'pad0' : 'keys';
  const me = session = new Session(mode, [{ profile: load(0, hero, nameBox.value), device }], {
    onReady: (room) => {
      menu.hidden = true;
      note.textContent = '';
      hud.show(true);
      if (room) {
        history.replaceState(null, '', `?room=${room}`);
        hud.say(`Room ${room}: share the code or this page's link`);
      }
    },
    onClosed: (why) => me === session && leave(why),
    onNotice: (msg) => hud.say(msg),
  });
}

function leave(why = ''): void {
  persist();
  session?.close();
  session = null;
  lastView = null;
  renderer.reset();
  hud.show(false);
  setMood('silent');
  menu.hidden = false;
  note.textContent = why;
  history.replaceState(null, '', location.pathname);
}

function persist(): void {
  if (!session || !lastView) return;
  session.locals.forEach((l, seat) => {
    const p = lastView!.players.find((q) => q.id === l.pid);
    if (p) save(seat, p);
  });
}

// ---- main loop

let last = performance.now();
let debt = 0;
let sinceSave = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!session) return;
  const s = session;

  debt += dt;
  while (debt >= DT) {
    debt -= DT;
    if (s.locals.length && s.locals.length === s.usedDevices.length && s.locals.length < 4) {
      for (const d of joiners(s.usedDevices)) {
        const other = HERO_IDS[(HERO_IDS.indexOf(hero) + s.locals.length) % HERO_IDS.length]!;
        s.addLocal(load(s.locals.length, other, `Player ${s.locals.length + 1}`), d);
        break;
      }
    }
    s.step((l) => read(l.device, l.now ? renderer.toScreen(l.now.x, l.now.y) : { x: 0, y: 0 }, SQUASH));
    endInputTick();
  }

  const view = s.view(debt / DT);
  if (!view) return;
  lastView = view;
  for (const e of view.events) {
    renderer.react(e, view);
    hud.react(e);
    playEvent(e);
  }
  const boss = view.enemies.find((e) => e.kind === 'baron');
  setMood(view.wipe ? 'silent' : view.fight === 'active' ? (boss?.phase === 2 ? 'frenzy' : 'fight') : 'calm');
  renderer.draw(view, s.locals.map((l) => l.pid), s.online, dt);
  hud.update(view, s);
  if ((sinceSave += dt) > 5) {
    sinceSave = 0;
    persist();
  }
}

addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || !session) return;
  if (e.code === 'Escape') leave();
  if (e.code === 'KeyM') hud.say(toggleMute() ? 'Sound off' : 'Sound on');
});
addEventListener('pagehide', persist);

buildMenu();
startInput(stage);
await renderer.init(stage);
requestAnimationFrame(frame);

// Handle for scripts/shots.ts and the console; stripped from production builds.
if (import.meta.env.DEV) Object.assign(window, { silk: { view: () => lastView, session: () => session, renderer } });
