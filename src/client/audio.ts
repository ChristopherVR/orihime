import type { TrackId } from '../sim/stages.ts';
import type { GameEvent } from '../sim/types.ts';

/** Music, voices and effects are all files in public/audio; how each was made is in tools/audio. */
export interface Volumes {
  master: number;
  music: number;
  effects: number;
  voice: number;
}
const KEY = 'orihime:volumes';
export const volumes: Volumes = { master: 0.8, music: 0.6, effects: 0.8, voice: 1, ...read() };
function read(): Partial<Volumes> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'number' && x >= 0 && x <= 1));
  } catch {
    return {};
  }
}

let ctx: AudioContext | null = null;
let bus: Record<keyof Volumes, GainNode>;
let duck: GainNode;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

/** Browsers only allow audio after a click, so call this from one. */
export function startAudio(): void {
  if (ctx) return void ctx.resume();
  ctx = new AudioContext();
  const out = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 4 });
  out.connect(ctx.destination);
  const gain = (to: AudioNode) => {
    const g = ctx!.createGain();
    g.connect(to);
    return g;
  };
  const master = gain(out);
  duck = gain(master);
  bus = { master, music: gain(duck), effects: gain(master), voice: gain(master) };
  setVolumes({});
}
export function setVolumes(v: Partial<Volumes>): void {
  Object.assign(volumes, v);
  try {
    localStorage.setItem(KEY, JSON.stringify(volumes));
  } catch { /* Storage is off: the volumes last until the page closes. */ }
  if (ctx) for (const k of Object.keys(bus) as (keyof Volumes)[]) bus[k].gain.setTargetAtTime(volumes[k] ** 1.5, ctx.currentTime, 0.05);
}
/** A phone keeps playing a page that is out of sight, so fall silent there. */
export function hushWhileAway(away: boolean): void {
  if (ctx) void (away ? ctx.suspend() : ctx.resume());
}
let quiet = false;
export function toggleMute(): boolean {
  quiet = !quiet;
  if (ctx) bus.master.gain.value = quiet ? 0 : volumes.master ** 1.5;
  return quiet;
}

const file = (name: string): Promise<ArrayBuffer> => fetch(`${import.meta.env.BASE_URL}audio/${name}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(name))));
/** The phone build keeps its sounds in a few big files: path to [file, from, to]. See `scripts/phone.ts`. */
type Packs = Record<string, [string, number, number]>;
let index: Promise<Packs> | null = null;
const packs = new Map<string, Promise<ArrayBuffer>>();
async function packed(path: string): Promise<ArrayBuffer> {
  const at = (await (index ??= file('index.json').then((d) => JSON.parse(new TextDecoder().decode(d)) as Packs)))[path];
  if (!at) throw new Error(path);
  const [name, from, to] = at;
  // Songs are big and decoded once, so only the packs of short sounds are held on to.
  let pack = packs.get(name);
  if (!pack) {
    pack = file(name);
    if (!path.startsWith('music/')) packs.set(name, pack);
    pack.catch(() => packs.delete(name));
  }
  return (await pack).slice(from, to);
}
const bytes = import.meta.env.MODE === 'phone' ? packed : (path: string) => file(`${path}.ogg`);

function load(path: string): Promise<AudioBuffer | null> {
  let b = buffers.get(path);
  if (!b) {
    b = bytes(path).then((d) => ctx!.decodeAudioData(d)).catch(() => null);
    buffers.set(path, b);
  }
  return b;
}

// ---------------------------------------------------------------- music

let track: TrackId | null = null;
let next: TrackId | null = null;
/** `began`: when its first bar was, or would have been, on the clock of `ctx`. */
let playing: { id: TrackId; gain: GainNode; src: AudioBufferSourceNode; began: number } | null = null;
/** Decoded songs are large (30 MB for a mission's piece, 60 for a club one), so only the last few are kept, and fewer on a phone. */
const KEEP = matchMedia('(pointer: coarse)').matches ? 2 : 3;
const songs: string[] = [];
/** Pieces named `mars` and `mars_fight` are one piece at two sizes, bar for bar. See tools/audio/score.py. */
const family = (id: TrackId) => id.split('_')[0]!;
/** Where each was when it was last left, and when: coming back soon carries on instead of starting over. */
const left = new Map<string, { at: number; when: number }>();
const REMEMBER = 90;

/** Keep these, the last most of all, and drop what has not been wanted for longest. */
function hold(ids: TrackId[]): void {
  const paths = new Set(ids.map((id) => `music/${id}`));
  songs.splice(0, songs.length, ...songs.filter((s) => !paths.has(s)), ...paths);
  while (songs.length > KEEP) buffers.delete(songs.shift()!);
}
/** Fade it out over about four times `slow` seconds. */
function letGo(slow: number): void {
  if (!playing || !ctx) return;
  const { id, gain, src, began } = playing;
  gain.gain.cancelScheduledValues(ctx.currentTime);
  gain.gain.setTargetAtTime(0, ctx.currentTime, slow);
  src.stop(ctx.currentTime + slow * 7);
  // It may be let go before its first bar has come round
  left.set(family(id), { at: Math.max(0, ctx.currentTime - began) % src.buffer!.duration, when: ctx.currentTime });
  playing = null;
}

/**
 * Two of a family cross over in place, at the same bar. Anything else falls away first, leaves a breath, and then the
 * new piece begins. `soon` is fetched in the meantime.
 */
export function music(id: TrackId | null, soon: TrackId | null = null): void {
  if (!ctx || (id === track && soon === next)) return;
  next = soon;
  hold([soon, id].filter((s) => s !== null));
  if (soon) void load(`music/${soon}`);
  if (id === track) return;
  track = id;
  let from = ctx.currentTime;
  if (playing && !(id && family(playing.id) === family(id))) {
    letGo(id ? 0.45 : 1.3);
    from += 1.1;
  }
  if (!id) return;
  void load(`music/${id}`).then((buffer) => {
    if (!buffer || track !== id || playing?.id === id) return;
    const at = Math.max(from, ctx!.currentTime + 0.03);
    const was = left.get(family(id));
    const began = playing?.began ?? at - (was && at - was.when < REMEMBER ? was.at : 0);
    // Into a fight quickly, out of one slowly.
    const grows = id.includes('_');
    const fade = playing ? (grows ? 0.3 : 1.4) : 0.25;
    if (playing) letGo(grows ? 0.45 : 1.8);
    const gain = new GainNode(ctx!, { gain: 0 });
    gain.gain.setTargetAtTime(1, at, fade);
    const src = new AudioBufferSourceNode(ctx!, { buffer, loop: true });
    src.connect(gain).connect(bus.music);
    src.start(at, Math.max(0, at - began) % buffer.duration);
    playing = { id, gain, src, began };
  });
}

// ---------------------------------------------------------------- voices

let speech: AudioBufferSourceNode | null = null;
export function hush(): void {
  // Still loading: it was never started, and stopping it would throw.
  if (speech?.buffer) speech.stop();
  speech = null;
  if (ctx) duck.gain.setTargetAtTime(1, ctx.currentTime, 0.3);
}
/** Speak a recorded line. The music leans back while someone talks. */
export function speak(id: string): void {
  if (!ctx) return;
  hush();
  const mine = (speech = new AudioBufferSourceNode(ctx));
  void load(`voice/${id}`).then((buffer) => {
    if (!buffer || speech !== mine) return;
    mine.buffer = buffer;
    mine.connect(bus.voice);
    duck.gain.setTargetAtTime(0.42, ctx!.currentTime, 0.1);
    mine.onended = () => speech === mine && hush();
    mine.start();
  });
}

// ---------------------------------------------------------------- effects

const last = new Map<string, number>();
const loops = new Map<string, { gain: GainNode }>();
/** `pan` -1..1. The same sound will not stack on itself within a few milliseconds. */
export function sfx(name: string, gain = 1, pan = 0, gap = 45): void {
  if (!ctx) return;
  const now = performance.now();
  if (now - (last.get(name) ?? -1e9) < gap) return;
  last.set(name, now);
  void load(`sfx/${name}`).then((buffer) => {
    if (!buffer || performance.now() - now > 400) return;
    // A little pitch variety keeps repeated hits from sounding like a machine.
    const src = new AudioBufferSourceNode(ctx!, { buffer, playbackRate: name.startsWith('ui') ? 1 : 0.94 + Math.random() * 0.12 });
    src.connect(new GainNode(ctx!, { gain })).connect(new StereoPannerNode(ctx!, { pan: Math.max(-0.8, Math.min(0.8, pan)) })).connect(bus.effects);
    src.start();
  });
}
/** One long effect at its true pitch. Returns what fades it out, for when the moment is cut short. */
export function cue(name: string, gain = 1): () => void {
  if (!ctx) return () => {};
  const level = new GainNode(ctx, { gain });
  const src = new AudioBufferSourceNode(ctx);
  const asked = ctx.currentTime;
  let over = false;
  src.connect(level).connect(bus.effects);
  void load(`sfx/${name}`).then((buffer) => {
    if (!buffer || over) return;
    src.buffer = buffer;
    // If it had to be fetched, come in where it should be by now.
    src.start(0, Math.min(buffer.duration, ctx!.currentTime - asked));
  });
  return () => {
    if (over) return;
    over = true;
    level.gain.setTargetAtTime(0, ctx!.currentTime, 0.12);
    if (src.buffer) src.stop(ctx!.currentTime + 0.8);
  };
}
/** Looping bed such as wind or engines; call every frame with the level wanted. */
export function bed(name: string, level: number): void {
  if (!ctx) return;
  const l = loops.get(name);
  if (l) return void l.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.4);
  if (!level) return;
  const gain = new GainNode(ctx, { gain: 0 });
  gain.connect(bus.effects);
  loops.set(name, { gain });
  void load(`sfx/${name}`).then((buffer) => {
    if (!buffer) return;
    const src = new AudioBufferSourceNode(ctx!, { buffer, loop: true });
    src.connect(gain);
    src.start();
  });
}
export const preload = (names: string[]) => names.forEach((n) => ctx && void load(`sfx/${n}`));

/** `where` turns a world x into -1..1 across the screen. */
export function playEvent(e: GameEvent, where: (x: number) => number, gunOf: (who: number) => string, mine: (who: number) => boolean): void {
  const at = 'x' in e ? where(e.x) : 0;
  switch (e.e) {
    case 'swing': return sfx(e.big ? 'swing_heavy' : 'swing_light', 0.6, at);
    case 'hit': return sfx(e.big ? 'hit_big' : 'hit', e.big ? 0.9 : 0.55, at);
    case 'ouch': return sfx('hurt', mine(e.who) ? 1 : 0.5, at);
    case 'shoot':
      if (!e.who) return sfx(e.kind === 'shell' || e.kind === 'torpedo' ? 'missile' : 'enemy_bolt', 0.35, at, 70);
      return sfx(e.kind === 'shell' ? 'shell' : e.kind === 'missile' ? 'missile' : `shoot_${gunOf(e.who)}`, 0.5, at);
    case 'boom': return sfx(e.r > 130 ? 'boom_big' : 'boom_small', 0.85, at, 90);
    case 'flak': return sfx('shoot_pistol', 0.16, at, 90);
    case 'parry': return sfx('parry', 1, at);
    case 'evade': case 'dodge': return sfx('dodge', 0.5, at);
    case 'heal': return sfx('heal', 0.8, at);
    case 'special': return sfx('shoot_lancer', 0.9, at);
    case 'down': return sfx('down', 1, at);
    case 'revived': case 'freed': return sfx('revive', 0.8, at);
    case 'levelup': return sfx('levelup', 0.9, at);
    case 'held': return sfx('snare', 1, at);
    case 'snare': return sfx('snare', 0.7, at, 400);
    case 'charge': return sfx('charge', 1, at);
    case 'cannon': return sfx('cannon', 1.2, at);
    case 'jam': return sfx('jam', 0.8, at);
    case 'chip': return sfx('rock_hit', 0.5, at, 90);
    case 'shatter': return sfx('rock_break', 1, at, 120);
    case 'poof': return sfx('boom_small', 0.35, at, 80);
    case 'slam': return sfx('slam', 1, at);
    case 'bonk': case 'break': return sfx('bonk', 1, at);
    case 'roar': return sfx('roar', 1, at);
    case 'pins': return sfx('enemy_bolt', 0.7, at, 80);
    case 'pickup': return sfx('pickup', 0.8, at);
    case 'open': return sfx('door', 1, at);
    case 'chest': return sfx('chest', 1, at);
    case 'loot': return mine(e.who) ? sfx(e.rarity >= 2 ? 'loot_rare' : 'pickup', 0.8, 0, 150) : undefined;
    case 'warp': return sfx('warp', 0.3, at, 120);
    case 'whoosh': return sfx('swing_heavy', 0.9, at);
    case 'block': return sfx('block', 0.55, at, 60);
    case 'boss': return sfx('alarm', 0.7);
    case 'cleared': return sfx('door', 0.7);
    case 'rest': return sfx('revive', 0.8);
    case 'alarm': return sfx('alarm', 1, at);
    case 'mount': return sfx('door', 0.6, at);
    default: return;
  }
}
