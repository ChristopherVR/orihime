import '@fontsource/barlow/latin-500.css';
import { reliefCells } from '../sim/relief.ts';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/cinzel/latin-500.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/saira-extra-condensed/latin-700.css';
import './style.css';
import './cinema.css';
import './passage.css';
import './title.css';
import './archive.css';
import './instruments.css';
import './controls.css';
import './hud.css';
import './talk.css';
import './rollCall.css';
import './officerFile.css';
import './atlas.css';
import './navigation.css';
import './survey.css';
import './outfitting.css';
import './armoury.css';
import './plans.css';
import './flightLog.css';
import './jukebox.css';
import './preferences.css';
import './academy.css';
import './chapter.css';
import './simulator.css';
import { Simulator } from './simulator.ts';
import { cleanProfile } from '../net/protocol.ts';
import { HEROES, HERO_IDS } from '../sim/items.ts';
import { STAGES, type TrackId } from '../sim/stages.ts';
import { Btn, DT } from '../sim/types.ts';
import { FEATURES, LOCKED, isUnlocked, talkFor, type Feature } from '../sim/errands.ts';
import { atStation, foresee, newCampaign, stepWorld } from '../sim/world.ts';
import { sceneOf, type SceneId } from '../story/scenes.ts';
import type { FilmId } from '../story/films.ts';
import { nightforgeStills, type NightforgeStill } from '../story/replay.ts';
import { bed, listenToChoir, music, playEvent, hushWhileAway, preload, startAudio, sfx, toggleMute, turntable } from './audio.ts';
import { Cinema } from './cinema.ts';
import { prepareCourt } from './three/rehearsal.ts';
import { Cutins } from './cutin.ts';
import { Hud } from './hud.ts';
import { Icons } from './icons.ts';
import { endInputTick, joiners, listenToPads, padEdges, pads, read, startInput, wantsBag, type Device } from './input.ts';
import { PassagePlayer } from './passage.ts';
import { isPassage } from '../sim/passage.ts';
import { Jump } from './jump.ts';
import { RollCall } from './rollCall.ts';
import { OfficerFile } from './officerFile.ts';
import { chapterCampaign, chapterProfile } from './chapter.ts';
import { Menu, type Mode } from './menu.ts';
import { Panels, type PanelHost, type PanelPage } from './panels.ts';
import { warmStone } from './three/stone.ts';
import { callersOn, Radio } from './radio.ts';
import { Renderer } from './renderer.ts';
import { loadCampaign, loadProfile, mergeCampaign, saveCampaign, saveProfile, voyages } from './save.ts';
import { Session, type View } from './session.ts';
import { StarChart } from './starchart.ts';
import { Chart } from './three/chart.ts';
import { Score } from './score.ts';
import { Screen } from './three/screen.ts';
import { drawPreview } from './three/preview.ts';
import { Studio } from './three/studio.ts';
import { Talk, spotNear } from './talk.ts';
import { fingersFirst, Touch, touchy } from './touch.ts';
import * as graphics from './video.ts';

const $ = (q: string) => document.querySelector<HTMLElement>(q)!;
const [stage, film] = [$('#stage'), $('#film')];
const screen = new Screen(stage);
// First, so that choosing a new key is heard before any menu acts on it.
startInput(stage);
const studio = new Studio(screen.gl);
const icons = new Icons(studio);
const officers = new OfficerFile(icons);
const renderer = new Renderer(screen);
renderer.shipSound=sfx;
const cinema = new Cinema(film, screen);
const jump = new Jump(film, screen);
const passage = new PassagePlayer(film, screen);
const report = new RollCall(film, screen);
const filming = () => !!cinema.playing || jump.playing || !!passage.playing || report.playing;
const hud = new Hud($('#hud'), icons);
const radio = new Radio($('#hud'), studio);
const cutins = new Cutins($('#hud'), screen);
const talk = new Talk($('#hud'), studio);
talk.onOpen = () => {radio.suspend(); renderer.leaveIntercom();};
talk.onDone = (pid, id, pick) => session?.act(pid, { a: 'talk', id, pick });
document.body.classList.toggle('thumbs', touchy);
const chart = new Chart(screen);
const panels = new Panels($('#panels'), new StarChart(chart));
const menu = new Menu($('#menu'), icons, officers, start, replay);
function replay(id: FilmId, still?: NightforgeStill) {
  if (session) return;
  menu.show(false);
  // Replay the most recent available version of each film without switching logs.
  const list=voyages();
  const log=list.find(v=>v.campaign.seen.includes(id)) ?? list[0];
  const campaign=log?.campaign;
  const hero=log?.officer.hero ?? menu.hero;
  if (id==='forgeOut') prepareCourt();
  cinema.play(id, {hero, slot: HERO_IDS.indexOf(hero)}, 'replay', campaign?.records,campaign?.districts);
  if (still) cinema.deck.compare(still);
  startAudio();
}
const thumbs = new Touch(document.body, (tab) => {
  const l = session?.locals.find((o) => o.device === 'touch');
  if (l) open(l.pid, tab);
});
/** Whether the last press was a finger, which decides how whoever pressed Play will play. */
let finger = fingersFirst();
addEventListener('pointerdown', (e) => (finger = e.pointerType === 'touch'), true);
let session: Session | null = null;
let voyageId = 1;
let simulator: Simulator | null = null;
let lastView: View | null = null;
/** What the Airlock Club is playing. */
let song: TrackId | null = null;
const score = new Score();

// ---------------------------------------------------------------- coming and going

function start(mode: Mode): void {
  if (session) return;
  startAudio();
  preload([
    'hatch_part', 'hatch_seal', 'deck_boot_0', 'deck_boot_1', 'deck_boot_2', 'deck_boot_3',
    'mayday', 'winch', 'docked', 'signal_lost', 'order', 'kite_pass', 'support', 'deflect_cue', 'evade_cue',
    'shell', 'missile', 'enemy_bolt', 'hit', 'hit_big', 'flak', 'torpedo', 'enemy_shell', 'boom_small', 'boom_big',
    'shoot_wing', 'radio_open', 'hurt', 'charge', 'cannon', 'barrage_lock', 'barrage_fire', 'swing_light', 'swing_heavy', 'dodge', 'parry', 'block',
    'shoot_pistol', 'shoot_repeater', 'shoot_scatter', 'shoot_lancer', 'shoot_strider', 'shoot_skiff', 'pickup',
  ]);
  // Whoever pressed Play with a pad plays with the pad, and whoever tapped it with their thumbs.
  const pad = pads().find((p) => p.buttons.some((b) => b.pressed));
  const device: Device = pad ? (`pad${pad.index}` as Device) : finger ? 'touch' : 'keys';
  document.body.classList.toggle('thumbs', touchy || device === 'touch');
  const chapter = mode.online ? undefined : mode.chapter;
  const entry = mode.online ? undefined : mode.training;
  if (entry) {
    simulator = new Simulator($('#hud'),entry,device,command=>{
      leave();
      if (command === 'courses') menu.courses(entry);
      if (command === 'retry') start({ online:false, training:entry });
    });
  }
  const profile = chapter ? chapterProfile(chapter.hero) : entry ? cleanProfile({ hero:entry.hero, name:HEROES[entry.hero].name }) : loadProfile(0, menu.hero, menu.playerName);
  const current = entry || chapter ? undefined : voyages()[0];
  voyageId = current?.id ?? 1;
  const campaign = chapter ? chapterCampaign(chapter.difficulty) : entry ? newCampaign() : current?.campaign ?? { ...newCampaign(), difficulty:menu.startingDifficulty };
  if (mode.online && !mode.code) campaign.difficulty = mode.difficulty;
  const me: Session = (session = new Session(mode.online ? mode : { online:false, trial:simulator?.trial, chapter:chapter?.point }, [{ profile, device }], campaign, {
    onReady: (room) => {
      menu.show(false);
      hud.clear();
      // Joining precedes the first snapshot. Keep the HUD hidden until
      // we know whether we're entering a film or a playable room.
      hud.show(false);
      if (!room) return;
      history.replaceState(null, '', `#room=${room}`);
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
  simulator?.dispose();
  simulator = null;
  held.clear();
  cutins.hide();
  turntable.stop();
  turntable.listen(false);
  icons.reset();
  lastView = null;
  officers.close();
  panels.close();
  talk.close();
  thumbs.show(false);
  document.body.classList.toggle('thumbs', touchy);
  cinema.stop();
  jump.stop();
  passage.stop();
  report.stop();
  radio.clear();
  renderer.reset();
  coming = null;
  hud.clear();
  hud.show(false);
  menu.show(true, why);
  // A lone page has no room in its address, and its frame may refuse the call
  if ((location.search || location.hash.startsWith('#room=')) && !menu.inChapter) history.replaceState(null, '', location.pathname);
}

function persist(): void {
  if (!session || session.trial || session.chapter || !lastView) return;
  session.locals.forEach((l, seat) => {
    const p = lastView!.players.find((q) => q.id === l.pid);
    const bag = session!.bags.get(l.pid);
    if (p && bag) saveProfile(seat, p, bag);
  });
  // Whoever opened the room owns its story; a guest only ever gains from it.
  saveCampaign(session.host ? lastView.campaign : mergeCampaign(loadCampaign(voyageId), lastView.campaign), voyageId,
    {hero:menu.hero, name:menu.playerName});
}

const game = (): PanelHost => ({ session: session!, icons, officers, leave });
function open(pid: number, tab: PanelPage): void {
  if (!session || !lastView || lastView.scene || panels.isOpen) return;
  if (simulator) {
    if (tab === 'pause' && !simulator.covered) simulator.pause();
    return;
  }
  if (tab in FEATURES && !isUnlocked(lastView.campaign, tab as Feature, lastView.players.map((p) => p.hero))) return hud.say(LOCKED[tab as Feature]);
  if (tab === 'training' || tab === 'jukebox' || tab === 'workshop') {
    const p=lastView.players.find(p=>p.id===pid);
    if (!p || !atStation(lastView,p,tab)) return;
  }
  talk.close();
  panels.open(game(), lastView, pid, tab);
}

// ---------------------------------------------------------------- input beyond the fight

const held = new Map<number, number>();
/** Interact opens whatever you are standing at; the server only hears about it if it matters there. */
function touch(pid: number, buttons: number, my: number): void {
  const fresh = buttons & ~(held.get(pid) ?? 0);
  held.set(pid, buttons);
  if (talk.isOpen && talk.pid === pid) {
    // Pads use A to confirm. The D-pad is free to choose a reply even
    // when it doubles as Interact during ordinary play.
    if (!session?.locals.find(l=>l.pid===pid)?.device.startsWith('pad')) talk.press(!!(fresh & Btn.Interact), false, my);
    return;
  }
  if (!(fresh & Btn.Interact) || !lastView || lastView.active >= 0) return;
  const p = lastView.players.find((o) => o.id === pid);
  const spot = p && spotNear(lastView, p);
  if (!spot) return;
  if (spot.kind !== 'crew' && spot.kind !== 'look') return open(pid, ({ helm: 'chart', bench: 'workshop', jukebox: 'jukebox', training: 'training' } as const)[spot.kind]);
  const id = talkFor(lastView.campaign, spot);
  if (id && !talk.isOpen) talk.open(id, pid, session!.locals.find((l) => l.pid === pid)!.device);
}

function padMenus(s: Session, taken: boolean, dt: number): void {
  for (const l of s.locals) {
    if (!l.device.startsWith('pad')) continue;
    const e = padEdges(Number(l.device.slice(3)));
    // Read even when the press was meant for the controls page, so it does not count again next frame.
    if (taken) continue;
    if (simulator) return simulator.pad(e);
    if (report.playing) {
      if (e.left || e.up || e.prev) report.move(-1);
      if (e.right || e.down || e.next) report.move(1);
      if (e.ok || e.menu) report.confirm();
    } else if (passage.playing) {
      passage.pad(e);
    } else if (jump.playing) {
      if (e.ok) jump.pull(l.device);
      if (e.back || e.menu) jump.skip();
    } else if (cinema.playing) {
      cinema.deck.pad(e);
    } else if (panels.isOpen) panels.pad(e, dt);
    else if (talk.isOpen && talk.pid === l.pid) {
      if (e.up || e.down) talk.move(e.up ? -1 : 1);
      if (e.alt) talk.repeat();
      if (e.next) talk.toggleAuto();
      if (e.ok || e.back) talk.press(e.ok,e.back,0);
    }
    else if (e.bag) open(l.pid, 'gear');
    else if (e.menu) open(l.pid, 'pause');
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
  if (e.repeat) return;
  if (cinema.playing) return cinema.deck.key(e);
  if (e.target instanceof HTMLInputElement || !session) return;
  if (report.playing) return report.key(e);
  if (jump.playing) {
    e.preventDefault();
    if (e.code === 'Space') jump.pull('keys');
    if (e.code === 'Numpad0') jump.pull('keys2');
    if (e.code === 'Enter' || e.code === 'Escape') jump.skip();
    return;
  }
  if (e.code === 'KeyM') hud.say(toggleMute() ? 'Sound off' : 'Sound on');
  if (passage.playing) return passage.key(e);
  if (simulator) return simulator.key(e);
  if (panels.isOpen) return;
  if (talk.isOpen) return talk.key(e,session.locals.length===1);
  const me = keyboardPlayer(session);
  if (me !== undefined && e.code === 'Escape') open(me, 'pause');
});
const ready = (scene: SceneId) => session?.locals.forEach((l) => session!.act(l.pid, { a: 'ready', scene }));
cinema.onDone = (id) => {
  if (session) return ready(id);
  cinema.stop();
  menu.show(true);
};
passage.onSkip = ready;
passage.onLeave = () => leave();
jump.onSkip = () => ready('jump');
jump.onPull = (t, seat) => {
  const who = session?.locals.find((l) => l.device === seat) ?? session?.locals[0];
  if (who) session!.act(who.pid, { a: 'pull', t });
};

// ---------------------------------------------------------------- sound

function songFor(v: View, s: Session): TrackId | null {
  if (s.trial) {
    const stage=STAGES[v.stage];
    const score='boss' in s.trial.course ? stage.rooms[v.active]?.music : null;
    return s.trial.outcome ? 'rollcall' : score ?? stage.fight ?? stage.music;
  }
  return score.pick(v, panels.playingRecord ? panels.owner : s.locals[0]?.pid, turntable.id, performance.now() / 1000);
}


// ---------------------------------------------------------------- the next mission, made ready behind the film

let coming: View | null = null;
let frames = 0;
function prepare(view: View, pids: number[]): void {
  const next = view.scene?.next;
  if (!next || coming?.stage === next) return;
  const preview = foresee(view, next);
  if (next === 'reef') preload(['watch_call']);
  if (next === 'choir') preload(['choir_call','choir_reply','buoy_lost']);
  if (STAGES[next].recovery) preload(['shuttle', 'liftoff']);
  // An encounter can start on the first playable tick. Rehearse its initial
  // formation using the isolated preview, without advancing the crew's save.
  stepWorld(preview, new Map());
  coming = preview;
  renderer.rehearse(coming, pids);
  studio.want(callersOn(next));
}
/** A little at a time, so the film does not stutter instead. */
function backstage(): void {
  if (!coming) return;
  renderer.dressRehearsal();
  // Get the synchronous portrait readbacks out of the way while the film
  // shaders are compiling. Short loads can finish the queue at a slower pace.
  const interval = cinema.preparing ? 2 : 12;
  if (++frames % interval === 0) studio.develop();
  else if (frames % interval === interval / 2) cutins.pose(coming);
}

// ---------------------------------------------------------------- main loop

let last = performance.now();
let debt = 0;
let sinceSave = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // A one-off shader compile or texture upload says little about frame cost in battle.
  const playing = !!(session || cinema.playing) && !cinema.preparing && !document.hidden;
  const live = playing && !simulator?.frozen && !cinema.paused && !passage.paused && !panels.isOpen && !talk.isOpen;
  screen.beginFrame(now, playing, live, !!cinema.playing);
  if (live) screen.watch(dt);
  const taken = listenToPads();
  if (!session) {
    listenToChoir();
    if (cinema.playing) {
      for (const p of pads()) {
        const e = padEdges(p.index);
        cinema.deck.pad(e);
      }
      cinema.update(dt, 0, 1);
      return;
    }
    music((song = menu.theme));
    bed('engine_loop', 0);
    bed('wind_loop', 0);
    if (officers.open) officers.draw(screen,dt);
    else if (menu.shown) {
      // Players can watch Keep My Place without ever entering the level.
      if (menu.inChapter) prepareCourt();
      menu.animate(now);
      menu.pads(taken,dt);
      if (menu.academy) menu.academy.draw(screen,dt);
      else if (!menu.controls?.draw(screen,dt)) drawPreview(screen,now,true);
    }
    return;
  }
  const s = session;
  if (!officers.open) padMenus(s, taken, dt);
  if (s !== session) return;
  // Alone on one screen, opening a menu stops the clock.
  s.frozen = !s.online && (panels.isOpen || cinema.paused || passage.paused || !!simulator?.frozen);
  if (s.frozen && passage.paused && lastView?.scene?.passage) {
    endInputTick();
    passage.update(0, lastView, s.locals);
    return;
  }
  if (s.frozen && cinema.paused && lastView?.scene) {
    // No loadout or other mutations to publish here. Repeated snapshots
    // would eventually push the frame we paused on out of interpolation.
    endInputTick();
    cinema.update(0, lastView.scene.ready.length, lastView.players.length);
    return;
  }

  debt += dt;
  while (debt >= DT) {
    debt -= DT;
    if (!s.trial && !filming() && !talk.isOpen) keyboardBags(s);
    if (!s.trial && !panels.isOpen && !filming() && s.locals.length && s.locals.length === s.usedDevices.length && s.locals.length < 4) {
      const d = joiners(s.usedDevices)[0];
      if (d) {
        const taken = lastView?.players.map((p) => p.hero) ?? [];
        const hero = HERO_IDS.find((h) => !taken.includes(h)) ?? 'mira';
        s.addLocal(s.chapter ? chapterProfile(hero) : loadProfile(s.locals.length,hero,''), d);
      }
    }
    s.step((l) => {
      if (passage.playing) return passage.read(l);
      const i = l.device === 'touch' ? thumbs.read(l.now, lastView) : read(l.device, l.now ?? { x: 0, y: 0 }, (x, y) => renderer.groundAt(x, y));
      // While somebody has a menu up, their hands are off the controls.
      const idle = filming() || (panels.isOpen && (panels.owner === l.pid || l.device === 'keys' || l.device === 'touch'));
      const still = { mx: 0, my: 0, ax: 0, ay: 0, buttons: 0 };
      const chatting = talk.isOpen && talk.pid === l.pid;
      if (!s.trial) touch(l.pid, idle ? 0 : i.buttons, i.my);
      return idle || chatting ? still : i;
    });
    endInputTick();
  }

  const view = s.view(debt / DT);
  if (!view) return;
  if (s.chapter && view.stage === 'orihime' && !view.scene) return leave();
  if (!lastView) hud.show(!view.scene);
  else if (lastView.stage !== view.stage) radio.clear();
  lastView = view;
  if (!s.chapter && !chart.ready && (view.stage === 'harbor' || view.campaign.done.includes('harbor'))) void chart.prepare();
  const pids = s.locals.map((l) => l.pid);

  const scene = view.scene?.id ?? null;
  const opening = scene === 'rollCall' ? view.campaign.pendingAct : undefined;
  if(!s.trial&&view.stage==='nightforge'&&(view.done&7))prepareCourt();
  if (scene !== (report.playing ? 'rollCall' : jump.playing ? 'jump' : passage.playing ?? cinema.playing)) {
    const court = view.stage==='nightforge' && (!scene || scene==='firstCut' || scene==='forgeOut');
    cinema.stop(court || scene === view.campaign.pendingAct);
    jump.stop();
    passage.stop();
    report.stop();
    if (scene) {
      radio.clear();
      officers.close();
      if (panels.isOpen) panels.close();
    }
    if (scene === 'rollCall') {
      persist();
      report.play(view, s);
    } else if (scene === 'jump') jump.play(view.scene!.next ?? view.stage, view.campaign, view.scene!.t);
    else if (scene && isPassage(scene)) passage.play(view.scene!.passage!, s);
    else if (scene) cinema.play(scene, view.players.find(p => p.craft === 'strider' && p.room === view.active && p.hp > 0), s.online ? 'online' : 'voyage', view.campaign.records, view.sortie.bank===-1?reliefCells(view.campaign):0);
    if (scene === view.campaign.pendingAct) persist(); // Save the order before the first frame.
    if (scene) prepare(view, pids);
    hud.show(!scene);
    cutins.hide();
    talk.close();
    if (!scene) {
      coming = null;
      persist();
    }
  }
  // The fight half of a mission is fetched while the calm half plays, so it is there when the first shot is.
  song = songFor(view, s);
  if (!scene && !panels.isOpen && view.active < 0 && isUnlocked(view.campaign, 'gear')) {
    for (const p of view.players) {
      const bag = s.bags.get(p.id);
      if (bag) icons.prepare(p.hero,p.slot,bag);
    }
  }
  const inClub = score.inClub && !!turntable.id;
  turntable.listen(inClub);
  const singer = view.stage === 'choir' && !scene ? view.enemies.find(e => e.state === 'plead' || e.move === 'farewell') : undefined;
  const note = singer?.state === 'plead' ? 'plead' : singer ? 'farewell' : undefined;
  listenToChoir(s.frozen ? undefined : note, singer?.t, singer ? renderer.pan(singer.x) : 0);
  if (note === 'plead') music(null, song);
  else if (inClub) music(null,turntable.id);
  else if (!cinema.score) {
    const next=!scene&&view.stage==='nightforge'&&!s.trial&&(view.active===3||view.complete);
    const soon = opening ? sceneOf(opening).music : next ? 'bell'
      : !scene && song === STAGES[view.stage].music ? STAGES[view.stage].fight : null;
    music(song, soon);
  }
  const space = STAGES[view.stage].mode === 'space';
  const outside = ['ice', 'mars', 'glass'].includes(STAGES[view.stage].theme);
  bed('engine_loop', passage.playing === 'blueRun' ? .23 : scene ? 0 : space ? 0.32 : STAGES[view.stage].mode === 'hub' ? 0.12 : 0);
  bed('wind_loop', passage.playing === 'redRun' ? .29 : scene ? 0 : outside ? 0.4 : 0);

  for (const e of view.events) {
    // Vane's coaching call belongs to the exhibition rematch. Leave
    // the third movement of the campaign duel to the orchestra.
    if(e.e==='radio'){
      const coaching=e.id==='forgeVaneLow';
      if(s.trial?coaching && !s.trial.outcome:!coaching)radio.say(e.id);
    }
    if (scene) continue;
    renderer.react(e, view);
    hud.react(e, s);
    cutins.react(e, view);
    // The reply is the reward sound. Keep the salvage feed but let the last
    // note come through without the usual door and rare-item stingers.
    if (note === 'farewell' && (e.e === 'cleared' || e.e === 'loot')) continue;
    playEvent(e, (x) => renderer.pan(x), (id) => view.players.find((p) => p.id === id), (id) => pids.includes(id));
  }
  if(s.trial?.outcome && radio.talking)radio.clear();
  panels.update(view);
  if (officers.open && !panels.isOpen) officers.close();
  talk.update(dt, view, s.locals.length === 1);
  const thumb = s.locals.find((l) => l.device === 'touch');
  thumbs.show(!!thumb && !simulator?.covered && !scene && !panels.isOpen && !talk.isOpen);
  if (scene) backstage();
  if (report.playing) {
    if (opening) cinema.prepareEntrance(opening);
    report.update(dt,view,s);
  } else if (jump.playing) {
    jump.update(dt, view.scene!, view.players.length);
  } else if (passage.playing) {
    passage.update(dt, view, s.locals);
  } else if (scene) {
    cinema.update(dt, view.scene!.ready.length, view.players.length);
  } else {
    // A call starts when the player can see the scene it refers to. Let
    // the HUD build during the first fraction of the fade without flashing.
    const entering = renderer.entering(view.stage);
    hud.entering(entering);
    simulator?.update(view,dt,entering);
    if (!entering && !talk.isOpen) radio.update(dt);
    renderer.talking = talk.talking ?? radio.talking;
    renderer.commandCall = view.stage==='orihime' && !talk.isOpen ? radio.commandCall : null;
    // The star chart takes the whole screen, so the game behind it need not be drawn
    if (officers.open) officers.draw(screen,dt);
    else if (panels.charting) panels.drawChart(dt);
    else if (!panels.drawModels(screen,dt) && !talk.draw(renderer,view,dt)) renderer.draw(view, pids, s.frozen && !simulator?.animate ? 0 : dt);
    if(panels.isOpen)drawPreview(screen,now,false);
    if (panels.isOpen || officers.open || talk.isOpen || simulator?.covered) cutins.hide();
    else cutins.update(view);
    hud.update(view, s, (x, y, h) => renderer.toScreen(x, y, h));
    if (thumb) thumbs.update(view, thumb.pid, hud.canUse);
  }
  if ((sinceSave += dt) > 5) {
    sinceSave = 0;
    persist();
  }
}

addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => {
  hushWhileAway(document.hidden || cinema.paused || (passage.paused && !session?.online));
  if (!document.hidden) return;
  persist();
  // A phone that was put away mid-fight comes back to a paused game, not a lost one.
  const l = session?.locals.find((o) => o.device === 'touch');
  if (passage.playing && !session?.online) passage.pause(true);
  else if (simulator && !simulator.covered) simulator.pause();
  else if (l && !session!.online && !filming()) open(l.pid, 'pause');
});
// Direct links use the same replay, settings and actors as Watch aftermath.
if (menu.inChapter) {
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot && Object.hasOwn(nightforgeStills, shot))
    replay('forgeOut', shot as NightforgeStill);
}
warmStone((all) => screen.ready(all));
if (loadCampaign()?.done.includes('harbor')) void chart.prepare();
requestAnimationFrame(frame);
const launch = document.getElementById('launch');
if (launch) {
  launch.dispatchEvent(new Event('ready'));
  launch.classList.add('clear');
  setTimeout(()=>launch.remove(),340);
}

// Handle for scripts/shots.ts and the console; stripped from production builds.
if (import.meta.env.DEV) Object.assign(window, { orihime: { view: () => lastView, session: () => session, renderer, officers, cinema, jump, passage, report, menu, panels, talk, open, graphics, turntable } });
