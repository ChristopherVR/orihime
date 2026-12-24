import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/oswald/latin-500.css';
import '@fontsource/oswald/latin-700.css';
import './style.css';
import { HERO_IDS } from '../sim/items.ts';
import { STAGES, type TrackId } from '../sim/stages.ts';
import { Btn, DT } from '../sim/types.ts';
import { newCampaign } from '../sim/world.ts';
import { inside } from '../sim/zone.ts';
import { sceneOf } from '../story/scenes.ts';
import { bed, music, playEvent, hushWhileAway, preload, startAudio, toggleMute } from './audio.ts';
import { Cinema } from './cinema.ts';
import { Hud } from './hud.ts';
import { Icons } from './icons.ts';
import { endInputTick, joiners, listenToPads, padEdges, pads, read, startInput, wantsBag, type Device } from './input.ts';
import { Menu, type Mode } from './menu.ts';
import { Panels, TRACKS, type PanelHost, type Tab } from './panels.ts';
import { Radio } from './radio.ts';
import { Renderer } from './renderer.ts';
import { loadCampaign, loadProfile, mergeCampaign, saveCampaign, saveProfile } from './save.ts';
import { Session, type View } from './session.ts';
import { Screen } from './three/screen.ts';
import { buildSet, type FilmSet } from './three/stages.ts';
import { Studio } from './three/studio.ts';
import { fingersFirst, Touch } from './touch.ts';

const $ = (q: string) => document.querySelector<HTMLElement>(q)!;
const [stage, film] = [$('#stage'), $('#film')];
const screen = new Screen(stage);
// First, so that choosing a new key is heard before any menu acts on it.
startInput(stage);
const studio = new Studio(screen.gl);
const icons = new Icons(studio);
const renderer = new Renderer(screen);
const cinema = new Cinema(film, screen);
const hud = new Hud($('#hud'), icons);
const radio = new Radio($('#hud'), studio);
const panels = new Panels($('#panels'));
const menu = new Menu($('#menu'), icons, start);
const thumbs = new Touch($('#touch'), (tab) => {
  const l = session?.locals.find((o) => o.device === 'touch');
  if (l) open(l.pid, tab);
});
/** Whether the last press was a finger, which decides how whoever pressed Play will play. */
let finger = fingersFirst();
addEventListener('pointerdown', (e) => (finger = e.pointerType === 'touch'), true);
let session: Session | null = null;
let lastView: View | null = null;
/** What the Airlock Club is playing. */
let disc: TrackId = TRACKS[0]![0];
let song: TrackId | null = null;

// ---------------------------------------------------------------- coming and going

function start(mode: Mode): void {
  if (session) return;
  startAudio();
  preload(['hit', 'hit_big', 'swing_light', 'swing_heavy', 'dodge', 'parry', 'hurt', 'boom_small', 'boom_big', 'enemy_bolt', 'shell', 'radio_open', 'pickup']);
  // Whoever pressed Play with a pad plays with the pad, and whoever tapped it with their thumbs.
  const pad = pads().find((p) => p.buttons.some((b) => b.pressed));
  const device: Device = pad ? (`pad${pad.index}` as Device) : finger ? 'touch' : 'keys';
  document.body.classList.toggle('touching', device === 'touch');
  const me: Session = (session = new Session(mode, [{ profile: loadProfile(0, menu.hero, menu.playerName), device }], loadCampaign() ?? newCampaign(), {
    onReady: (room) => {
      menu.show(false);
      hud.clear();
      hud.show(true);
      if (!room) return;
      history.replaceState(null, '', `?room=${room}`);
      hud.say(`Room ${room}. Share the code or this page's link.`);
    },
    onClosed: (why) => me === session && leave(why),
    onNotice: (msg) => hud.say(msg),
    onBag: () => {},
  }));
}

function leave(why = ''): void {
  persist();
  session?.close();
  session = null;
  lastView = null;
  panels.close();
  thumbs.show(false);
  document.body.classList.remove('touching');
  cinema.stop();
  radio.clear();
  renderer.reset();
  hud.clear();
  hud.show(false);
  menu.show(true, why);
  if (location.search) history.replaceState(null, '', location.pathname);
}

function persist(): void {
  if (!session || !lastView) return;
  session.locals.forEach((l, seat) => {
    const p = lastView!.players.find((q) => q.id === l.pid);
    const bag = session!.bags.get(l.pid);
    if (p && bag) saveProfile(seat, p, bag);
  });
  // Whoever opened the room owns its story; a guest only ever gains from it.
  saveCampaign(session.host ? lastView.campaign : mergeCampaign(loadCampaign(), lastView.campaign));
}

const game = (): PanelHost => ({ session: session!, icons, leave, jukebox: (t) => (disc = t), playing: () => song });
function open(pid: number, tab: Tab): void {
  if (session && lastView && !lastView.scene && !panels.isOpen) panels.open(game(), lastView, pid, tab);
}

// ---------------------------------------------------------------- input beyond the fight

const held = new Map<number, number>();
/** Interact opens whatever you are standing at; the server only hears about it if it matters there. */
function touch(pid: number, buttons: number): void {
  const fresh = buttons & ~(held.get(pid) ?? 0);
  held.set(pid, buttons);
  if (!(fresh & Btn.Interact) || !lastView || lastView.active >= 0) return;
  const p = lastView.players.find((o) => o.id === pid);
  const spot = p && STAGES[lastView.stage].spots?.find((s) => s.kind !== 'crew' && Math.hypot(s.x - p.x, s.y - p.y) < 115);
  if (spot) open(pid, ({ helm: 'chart', bench: 'workshop', dj: 'jukebox', trials: 'trials', crew: 'gear' } as const)[spot.kind]);
}

function padMenus(s: Session, taken: boolean): void {
  for (const l of s.locals) {
    if (!l.device.startsWith('pad')) continue;
    const e = padEdges(Number(l.device.slice(3)));
    // Read even when the press was meant for the controls page, so it does not count again next frame.
    if (taken) continue;
    if (cinema.playing) {
      if (e.ok || e.back || e.menu) cinema.skip();
    } else if (panels.isOpen) panels.pad(e);
    else if (e.bag) open(l.pid, 'gear');
    else if (e.menu) open(l.pid, 'settings');
  }
}
const playerOn = (s: Session, d: Device) => s.locals.find((l) => l.device === d)?.pid;
/** Whoever the main keyboard speaks for: its own player, or the first one here if everyone holds a pad. */
const keyboardPlayer = (s: Session) => playerOn(s, 'keys') ?? s.locals[0]?.pid;
function keyboardBags(s: Session): void {
  const pid = wantsBag('keys') ? keyboardPlayer(s) : wantsBag('keys2') ? playerOn(s, 'keys2') : undefined;
  if (pid !== undefined) open(pid, 'gear');
}
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || !session || e.repeat) return;
  if (cinema.playing) {
    if (['Space', 'Enter', 'Escape'].includes(e.code)) cinema.skip();
    return;
  }
  if (e.code === 'KeyM') hud.say(toggleMute() ? 'Sound off' : 'Sound on');
  if (panels.isOpen) return;
  const me = keyboardPlayer(session);
  if (me !== undefined && e.code === 'Escape') open(me, 'settings');
});
cinema.onDone = (scene) => session?.locals.forEach((l) => session!.act(l.pid, { a: 'ready', scene }));

// ---------------------------------------------------------------- sound

function songFor(v: View, s: Session): TrackId | null {
  const def = STAGES[v.stage];
  if (v.scene) return sceneOf(v.scene.id).music;
  if (v.wipe) return null;
  if (v.active >= 0) return def.rooms[v.active]!.music ?? def.fight;
  const me = v.players.find((p) => p.id === s.locals[0]?.pid);
  const area = me && def.areas?.find((a) => a.music && inside(a.shape, me.x, me.y, 0));
  return area ? disc : def.music;
}

// ---------------------------------------------------------------- the title screen's backdrop

let poster: FilmSet | null = null;
let posterT = 0;
let posterStep = -1;
function drawTitle(dt: number): void {
  poster ??= buildSet('title', undefined);
  posterT += dt;
  const step = Math.floor(posterT * 12);
  if (step !== posterStep) {
    posterStep = step;
    poster.pose({ t: step / 12, k: 0, speaker: null, mouth: 0, blink: false }, 1 / 12);
  }
  const sway = 0.5 + Math.sin(posterT * 0.13) * 0.5;
  poster.frame(sway, [-0.12, -0.04, 1.1], screen.aspect, posterT);
  const u = screen.finish.uniforms;
  (u.uShade!.value as { set: (c: string) => void }).set(poster.shade);
  (u.uSun!.value as { set: (c: string) => void }).set(poster.warm);
  u.uFade!.value = u.uPunch!.value = 0;
  u.uBlack!.value = Math.max(0, 1 - posterT / 0.8);
  screen.render(poster.scene, poster.camera, posterT);
}

// ---------------------------------------------------------------- main loop

let last = performance.now();
let debt = 0;
let sinceSave = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  screen.watch(dt);
  const taken = listenToPads();
  if (!session) {
    music((song = 'theme'));
    bed('engine_loop', 0);
    bed('wind_loop', 0);
    if (menu.shown) menu.pads(taken);
    return drawTitle(dt);
  }
  const s = session;
  padMenus(s, taken);
  // Alone on one screen, opening a menu stops the clock.
  s.frozen = !s.online && panels.isOpen;

  debt += dt;
  while (debt >= DT) {
    debt -= DT;
    if (!cinema.playing) keyboardBags(s);
    if (!panels.isOpen && !cinema.playing && s.locals.length && s.locals.length === s.usedDevices.length && s.locals.length < 4) {
      const d = joiners(s.usedDevices)[0];
      if (d) {
        const taken = lastView?.players.map((p) => p.hero) ?? [];
        s.addLocal(loadProfile(s.locals.length, HERO_IDS.find((h) => !taken.includes(h)) ?? 'mira', ''), d);
      }
    }
    s.step((l) => {
      const i = l.device === 'touch' ? thumbs.read(l.now, lastView) : read(l.device, l.now ?? { x: 0, y: 0 }, (x, y) => renderer.groundAt(x, y));
      // While somebody has a menu up, their hands are off the controls.
      const idle = panels.isOpen && (panels.owner === l.pid || l.device === 'keys');
      const out = idle ? { mx: 0, my: 0, ax: 0, ay: 0, buttons: 0 } : i;
      touch(l.pid, out.buttons);
      return out;
    });
    endInputTick();
  }

  const view = s.view(debt / DT);
  if (!view) return;
  lastView = view;
  const pids = s.locals.map((l) => l.pid);

  const scene = view.scene?.id ?? null;
  if (scene !== cinema.playing) {
    if (scene) {
      radio.clear();
      cinema.play(scene);
    } else cinema.stop();
    hud.show(!scene);
    if (!scene) persist();
  }
  if ((song = songFor(view, s)) !== undefined) music(song);
  const space = STAGES[view.stage].mode === 'space';
  const outside = ['ice', 'mars', 'glass'].includes(STAGES[view.stage].theme);
  bed('engine_loop', scene ? 0 : space ? 0.32 : STAGES[view.stage].mode === 'hub' ? 0.12 : 0);
  bed('wind_loop', scene ? 0 : outside ? 0.4 : 0);

  for (const e of view.events) {
    if (e.e === 'radio') radio.say(e.id);
    if (scene) continue;
    renderer.react(e, view);
    hud.react(e, s);
    playEvent(e, (x) => renderer.pan(x), (id) => view.players.find((p) => p.id === id)?.d.gunKind ?? 'pistol', (id) => pids.includes(id));
  }
  panels.update(view);
  const thumb = s.locals.find((l) => l.device === 'touch');
  thumbs.show(!!thumb && !scene && !panels.isOpen);
  if (scene) {
    cinema.update(dt, view.scene!.ready.length, view.players.length);
  } else {
    radio.update(dt);
    renderer.talking = radio.talking;
    renderer.draw(view, pids, s.frozen ? 0 : dt);
    hud.update(view, s, (x, y, h) => renderer.toScreen(x, y, h));
    if (thumb) thumbs.update(view.players.find((p) => p.id === thumb.pid), hud.canUse, view.players.length > 1);
  }
  if ((sinceSave += dt) > 5) {
    sinceSave = 0;
    persist();
  }
}

addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => {
  hushWhileAway(document.hidden);
  if (!document.hidden) return;
  persist();
  // A phone that was put away mid-fight comes back to a paused game, not a lost one.
  const l = session?.locals.find((o) => o.device === 'touch');
  if (l && !session!.online) open(l.pid, 'settings');
});
requestAnimationFrame(frame);

// Handle for scripts/shots.ts and the console; stripped from production builds.
if (import.meta.env.DEV) Object.assign(window, { orihime: { view: () => lastView, session: () => session, renderer, cinema, panels, open } });
