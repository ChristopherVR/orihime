import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/krona-one/latin-400.css';
import '@fontsource/saira-extra-condensed/latin-500.css';
import '@fontsource/saira-extra-condensed/latin-700.css';
import './style.css';
import { HERO_IDS } from '../sim/items.ts';
import { STAGES, type TrackId } from '../sim/stages.ts';
import { Btn, DT } from '../sim/types.ts';
import { newCampaign } from '../sim/world.ts';
import { inside } from '../sim/zone.ts';
import { sceneOf, type SceneId } from '../story/scenes.ts';
import { bed, music, playEvent, preload, startAudio, toggleMute } from './audio.ts';
import { Cinema } from './cinema.ts';
import { Cutins } from './cutin.ts';
import { Hud } from './hud.ts';
import { Icons } from './icons.ts';
import { endInputTick, joiners, padEdges, pads, read, startInput, type Device } from './input.ts';
import { Jump } from './jump.ts';
import { Menu, type Mode } from './menu.ts';
import { Panels, TRACKS, type PanelHost, type Tab } from './panels.ts';
import { warmStone } from './three/stone.ts';
import { Radio } from './radio.ts';
import { Renderer } from './renderer.ts';
import { loadCampaign, loadProfile, mergeCampaign, saveCampaign, saveProfile } from './save.ts';
import { Session, type View } from './session.ts';
import { StarChart } from './starchart.ts';
import { Chart } from './three/chart.ts';
import { Screen } from './three/screen.ts';
import { buildSet, type FilmSet } from './three/stages.ts';
import { Studio } from './three/studio.ts';
import { Touch, touchy } from './touch.ts';

const $ = (q: string) => document.querySelector<HTMLElement>(q)!;
const [stage, film] = [$('#stage'), $('#film')];
const screen = new Screen(stage);
const studio = new Studio(screen.gl);
const icons = new Icons(studio);
const renderer = new Renderer(screen);
const cinema = new Cinema(film, screen);
const jump = new Jump(film, screen);
const filming = () => !!cinema.playing || jump.playing;
const hud = new Hud($('#hud'), icons);
const radio = new Radio($('#hud'), studio);
const cutins = new Cutins($('#hud'), studio);
const thumbs = touchy ? new Touch(document.body) : null;
document.body.classList.toggle('thumbs', touchy);
const panels = new Panels($('#panels'), new StarChart(new Chart(screen)));
const menu = new Menu($('#menu'), icons, start);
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
  // Whoever pressed Play with a pad plays with the pad.
  const pad = pads().find((p) => p.buttons.some((b) => b.pressed));
  const device: Device = pad ? (`pad${pad.index}` as Device) : thumbs ? 'touch' : 'keys';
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
  cinema.stop();
  jump.stop();
  radio.clear();
  renderer.reset();
  thumbs?.show(false);
  hud.clear();
  hud.show(false);
  menu.show(true, why);
  // The phone build has no room in its address, and its frame may refuse the call
  if (import.meta.env.MODE !== 'phone') history.replaceState(null, '', location.pathname);
}

function persist(): void {
  if (!session || !lastView) return;
  session.locals.forEach((l, seat) => {
    const p = lastView!.players.find((q) => q.id === l.pid);
    const bag = session!.bags.get(l.pid);
    if (p && bag) saveProfile(seat, p, bag);
  });
  // Whoever opened the room owns its story; a guest only ever gains from it.
  const host = !session.online || lastView.players[0]?.id === session.locals[0]?.pid;
  saveCampaign(host ? lastView.campaign : mergeCampaign(loadCampaign(), lastView.campaign));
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

function padMenus(s: Session): void {
  for (const l of s.locals) {
    if (!l.device.startsWith('pad')) continue;
    const e = padEdges(Number(l.device.slice(3)));
    if (jump.playing) {
      if (e.ok) jump.pull(l.device);
      if (e.back || e.menu) jump.skip();
    } else if (cinema.playing) {
      if (e.ok || e.back || e.menu) cinema.skip();
    } else if (panels.isOpen) panels.pad(e);
    else if (e.bag) open(l.pid, 'gear');
    else if (e.menu) open(l.pid, 'settings');
  }
}
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || !session || e.repeat) return;
  if (jump.playing) {
    e.preventDefault();
    if (e.code === 'Space') jump.pull('keys');
    if (e.code === 'Numpad0') jump.pull('keys2');
    if (e.code === 'Enter' || e.code === 'Escape') jump.skip();
    return;
  }
  if (cinema.playing) {
    if (['Space', 'Enter', 'Escape'].includes(e.code)) cinema.skip();
    return;
  }
  if (e.code === 'KeyM') hud.say(toggleMute() ? 'Sound off' : 'Sound on');
  if (panels.isOpen) return;
  const by = (d: Device) => session!.locals.find((l) => l.device === d)?.pid;
  const me = by('keys') ?? session.locals[0]?.pid;
  if (me === undefined) return;
  if (e.code === 'Tab') (e.preventDefault(), open(me, 'gear'));
  if (e.code === 'Escape') open(me, 'settings');
  if (e.code === 'NumpadDivide' && by('keys2') !== undefined) open(by('keys2')!, 'gear');
});
if (thumbs) {
  const mine = (tab: Tab) => () => session?.locals[0] && open(session.locals[0].pid, tab);
  [thumbs.onMenu, thumbs.onBag] = [mine('settings'), mine('gear')];
}
const ready = (scene: SceneId) => session?.locals.forEach((l) => session!.act(l.pid, { a: 'ready', scene }));
cinema.onDone = ready;
jump.onSkip = () => ready('jump');
jump.onPull = (t, seat) => {
  const who = session?.locals.find((l) => l.device === seat) ?? session?.locals[0];
  if (who) session!.act(who.pid, { a: 'pull', t });
};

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
  // She rides above the crew, and larger than life on a screen held upright
  poster.frame(sway, screen.aspect < 1 ? [-0.02, 0.25, 2.3] : [-0.22, 0.27, 1.2], screen.aspect, posterT);
  poster.dress(screen, posterT, Math.max(0, 1 - posterT / 0.8), true);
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
  if (!session) {
    music((song = 'theme'));
    bed('engine_loop', 0);
    bed('wind_loop', 0);
    if (menu.shown) menu.pads();
    return drawTitle(dt);
  }
  const s = session;
  padMenus(s);
  // Alone on one screen, opening a menu stops the clock.
  s.frozen = !s.online && panels.isOpen;

  debt += dt;
  while (debt >= DT) {
    debt -= DT;
    if (!panels.isOpen && !filming() && s.locals.length && s.locals.length === s.usedDevices.length && s.locals.length < 4) {
      const d = joiners(s.usedDevices)[0];
      if (d) {
        const taken = lastView?.players.map((p) => p.hero) ?? [];
        s.addLocal(loadProfile(s.locals.length, HERO_IDS.find((h) => !taken.includes(h)) ?? 'mira', ''), d);
      }
    }
    s.step((l) => {
      const i = l.device === 'touch' ? thumbs!.read(lastView, l.now ?? { x: 0, y: 0 }) : read(l.device, l.now ?? { x: 0, y: 0 }, (x, y) => renderer.groundAt(x, y));
      // While somebody has a menu up, their hands are off the controls.
      const idle = panels.isOpen && (panels.owner === l.pid || l.device === 'keys' || l.device === 'touch');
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
  if (scene !== (jump.playing ? 'jump' : cinema.playing)) {
    cinema.stop();
    jump.stop();
    if (scene) radio.clear();
    if (scene === 'jump') jump.play(view.scene!.next ?? view.stage, view.campaign, view.scene!.t);
    else if (scene) cinema.play(scene);
    hud.show(!scene);
    cutins.hide();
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
    cutins.react(e, view);
    playEvent(e, (x) => renderer.pan(x), (id) => view.players.find((p) => p.id === id)?.d.gunKind ?? 'pistol', (id) => pids.includes(id));
  }
  panels.update(view);
  thumbs?.show(!scene && !panels.isOpen);
  if (thumbs && !scene) thumbs.update(view, pids[0]!);
  if (jump.playing) {
    jump.update(dt, view.scene!, view.players.length);
  } else if (scene) {
    cinema.update(dt, view.scene!.ready.length, view.players.length);
  } else {
    radio.update(dt);
    renderer.talking = radio.talking;
    // The star chart takes the whole screen, so the game behind it need not be drawn
    if (panels.charting) panels.drawChart(dt);
    else renderer.draw(view, pids, s.frozen ? 0 : dt);
    cutins.update(view);
    hud.update(view, s, (x, y, h) => renderer.toScreen(x, y, h));
  }
  if ((sinceSave += dt) > 5) {
    sinceSave = 0;
    persist();
  }
}

addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => document.hidden && persist());
startInput(stage);
warmStone((all) => screen.ready(all));
requestAnimationFrame(frame);

// Handle for scripts/shots.ts and the console; stripped from production builds.
if (import.meta.env.DEV) Object.assign(window, { orihime: { view: () => lastView, session: () => session, renderer, cinema, jump, panels, open } });
