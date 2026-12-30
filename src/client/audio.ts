import type { TrackId } from '../sim/stages.ts';
import type { GameEvent, Player } from '../sim/types.ts';
import type { Cue, Effect } from '../story/edit.ts';
import { Effects, gunSound, takes } from './arsenal.ts';
import { Turntable } from './turntable.ts';
import { FilmPosition } from './video.ts';
import { loadText, saveText } from './save.ts';

/** Music, voices and effects are all files in public/audio; how each was made is in tools/audio. */
export interface Volumes {
  master: number;
  music: number;
  effects: number;
  voice: number;
}
const KEY = 'orihime:volumes';
/** Continuous underscoring during dialogue in the scored films. */
export const FILM_UNDERSCORE = .84;
export const mixes = ['Cinematic','Dialogue','Even'] as const;
export let mix = mixes.find(name=>name===loadText('audio-mix'))??mixes[0];
export function setMix(value:typeof mixes[number]) {
  mix=value;
  saveText('audio-mix',value);
  if(speech&&ctx)duck.gain.setTargetAtTime(dialogueLevel(),ctx.currentTime,.1);
}
export function dialogueLevel(scored = !!playing && !playing.src.loop) {
  return mix === 'Even' ? 1 : mix === 'Dialogue' ? .32 : scored ? FILM_UNDERSCORE : .48;
}
export const volumes: Volumes = { master: 0.8, music: 0.6, effects: 0.8, voice: 1, ...read() };
function read(): Partial<Volumes> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'number' && x >= 0 && x <= 1));
  } catch {
    return {};
  }
}

let suspended = false;
let ctx: AudioContext | null = null;
let bus: Record<keyof Volumes, GainNode>;
let duck: GainNode;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

/** Normal playback starts from a gesture. A linked still prepares the
 * suspended mixer in advance. Resume unlocks it with the first play input. */
export function startAudio(): void {
  if (ctx) {
    if (!suspended) void ctx.resume();
    return;
  }
  ctx = new AudioContext();
  if (suspended) void ctx.suspend();
  ({ bus, duck } = mixer(ctx));
  applyVolumes();
}
/** The offline preview and the live game share the mix and output limiter. */
export function mixer(context: BaseAudioContext) {
  const out = new DynamicsCompressorNode(context, { threshold: -14, ratio: 4 });
  out.connect(context.destination);
  const gain = (to: AudioNode) => {
    const g = context.createGain();
    g.connect(to);
    return g;
  };
  const master = gain(out);
  const duck = gain(master);
  return { bus: { master, music: gain(duck), effects: gain(master), voice: gain(master) }, duck };
}
export function setVolumes(v: Partial<Volumes>): void {
  Object.assign(volumes, v);
  try {
    localStorage.setItem(KEY, JSON.stringify(volumes));
  } catch { /* Storage is off: the volumes last until the page closes. */ }
  applyVolumes();
}
function applyVolumes(): void {
  if (ctx) for (const k of Object.keys(bus) as (keyof Volumes)[]) bus[k].gain.setTargetAtTime(quiet && k === 'master' ? 0 : volumes[k] ** 1.5, ctx.currentTime, 0.05);
}
/** A phone keeps playing a page that is out of sight, so fall silent there. */
export function hushWhileAway(away: boolean): void {
  // Touch unlocks on pointer-up, including on the pause button itself.
  suspended = away;
  if (ctx) void (away ? ctx.suspend() : ctx.resume());
}
let quiet = false;
export function toggleMute(): boolean {
  quiet = !quiet;
  if (ctx) bus.master.gain.value = quiet ? 0 : volumes.master ** 1.5;
  return quiet;
}

const revision = import.meta.env.AUDIO_VERSION ? `?v=${import.meta.env.AUDIO_VERSION}` : '';
async function file(name: string): Promise<ArrayBuffer> {
  const url = `${import.meta.env.BASE_URL}audio/${name}${revision}`;
  // Give a dropped connection time to recover. A clipped Ogg can still
  // decode successfully, leaving the back half of the film silent.
  for (const wait of [0, 120, 500, 1600]) {
    if (wait) await new Promise((resume) => setTimeout(resume, wait));
    try {
      const response = await fetch(url, { cache: wait ? 'reload' : 'default' });
      if (response.ok) {
        const data = await response.arrayBuffer();
        const length = response.headers.get('content-length');
        if (data.byteLength && (!length || response.headers.has('content-encoding') || data.byteLength === Number(length))) return data;
      } else if (response.status < 500 && response.status !== 408) {
        break;
      }
    } catch { /* Interrupted download. */ }
  }
  throw new Error(name);
}
/** The phone build keeps its sounds in a few big files: path to [file, from, to]. See `scripts/phone.ts`. */
type Packs = Record<string, [string, number, number]>;
let index: Promise<Packs> | null = null;
const packs = new Map<string, Promise<ArrayBuffer>>();
async function packed(path: string): Promise<ArrayBuffer> {
  index ??= file('index.json').then((d) => JSON.parse(new TextDecoder().decode(d)) as Packs)
    .catch((e) => { index = null; throw e; });
  const at = (await index)[path];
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
    b = bytes(path).then((d) => ctx!.decodeAudioData(d)).catch(() => {
      // Permit a subsequent replay after a network interruption. Throttle
      // repeat requests for missing effects during a burst of gunfire.
      setTimeout(() => { if (buffers.get(path) === b) buffers.delete(path); }, 10000);
      return null;
    });
    buffers.set(path, b);
  }
  return b;
}

// ---------------------------------------------------------------- music

let track: TrackId | null = null;
let next: TrackId | null = null;
let request = 0;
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
export const turntable = new Turntable(
  ()=>ctx ? {ctx,destination:bus.music} : null,
  async id=>{
    hold([id]);
    const path='music/'+id;
    const piece=await load(path);
    if (!piece) buffers.delete(path);
    return piece;
  },
);

/** Fade it out over about four times `slow` seconds. */
function letGo(slow: number): void {
  if (!playing || !ctx) return;
  const { id, gain, src, began } = playing;
  gain.gain.cancelScheduledValues(ctx.currentTime);
  // An old cue cannot fade during a pause. Stop it here or its tail
  // will play over the new position when the viewer presses Resume.
  if (suspended) src.stop();
  else {
    gain.gain.setTargetAtTime(0, ctx.currentTime, slow);
    src.stop(ctx.currentTime + slow * 7);
  }
  // It may be let go before its first bar has come round
  left.set(family(id), { at: Math.max(0, ctx.currentTime - began) % src.buffer!.duration, when: ctx.currentTime });
  playing = null;
}

/**
 * Two of a family cross over in place, at the same bar. Anything else falls away first, leaves a breath, and then the
 * new piece begins. `soon` is fetched in the meantime. For a timed scene,
 * pass its elapsed seconds once to start a non-looping cue on the scene clock.
 */
export function music(id: TrackId | null, soon: TrackId | null = null, elapsed?: number): void {
  if (!ctx || (elapsed === undefined && id === track && soon === next)) return;
  const sync = elapsed === undefined ? undefined : ctx.currentTime - elapsed;
  next = soon;
  hold([soon, id].filter((s) => s !== null));
  if (soon) void load(`music/${soon}`);
  if (id === track && sync === undefined) return;
  const mine = ++request;
  track = id;
  let from = ctx.currentTime;
  if (playing && (sync !== undefined || !id || family(playing.id) !== family(id))) {
    const cut = sync !== undefined || (!id && !!soon) || !playing.src.loop;
    letGo(cut ? 0.12 : id ? 0.45 : 1.3);
    from += cut ? 0 : 1.1;
  }
  if (!id) return;
  void load(`music/${id}`).then((buffer) => {
    if (!buffer || request !== mine) return;
    const at = Math.max(from, ctx!.currentTime + 0.03);
    const was = id === 'rollcall' ? undefined : left.get(family(id));
    const began = sync ?? playing?.began ?? at - (was && at - was.when < REMEMBER ? was.at : 0);
    if (sync !== undefined && at - began >= buffer.duration) return;
    // Into a fight quickly, out of one slowly.
    const grows = id.includes('_');
    const fade = playing ? (grows ? 0.3 : 1.4) : sync !== undefined ? .035 : .16;
    if (playing) letGo(grows ? 0.45 : 1.8);
    const gain = new GainNode(ctx!, { gain: 0 });
    gain.gain.setTargetAtTime(1, at, fade);
    const src = new AudioBufferSourceNode(ctx!, { buffer, loop: sync === undefined || id === soon });
    src.connect(gain).connect(bus.music);
    src.start(at, Math.max(0, at - began) % buffer.duration);
    playing = { id, gain, src, began };
  });
}

// ---------------------------------------------------------------- voices

let speech: AudioBufferSourceNode | null = null;
let spokenAt = 0;
let ended = false;
/** Stay on the recording's clock, even if it took a moment to load. */
export function voiceTime(fallback:number):number {
  if(ended)return -1;
  return ctx && speech?.buffer ? ctx.currentTime-spokenAt : fallback;
}
/** Energy over the last syllable, with a short look ahead for the lips to part. */
export function mouth(fallback: number): number {
  if (ended) return 0;
  if (!speech?.buffer || !ctx) return fallback;
  return envelope(speech.buffer, ctx.currentTime - spokenAt);
}
export function envelope(buffer: AudioBuffer, time: number): number {
  const { sampleRate, length } = buffer;
  const data = buffer.getChannelData(0);
  const i = Math.floor(time * sampleRate);
  const start = Math.max(0, i - Math.floor(sampleRate * 0.022));
  const end = Math.min(length, i + Math.floor(sampleRate * 0.047));
  if (end <= start) return 0;
  let energy = 0;
  for (let j = start; j < end; j += 8) energy += data[j]! ** 2;
  const rms = Math.sqrt((energy * 8) / (end - start));
  return Math.min(1, Math.max(0, (rms - 0.009) * 7.5) ** 0.7);
}
export function hush(): void {
  // Still loading: it was never started, and stopping it would throw.
  if (speech?.buffer) speech.stop();
  speech = null;
  ended = false;
  if (ctx) duck.gain.setTargetAtTime(1, ctx.currentTime, 0.3);
}
/** Speak a recorded line. The music leans back while someone talks. */
export function speak(id: string, offset = 0): void {
  if (!ctx) return;
  hush();
  const mine = (speech = new AudioBufferSourceNode(ctx));
  const from = ctx.currentTime - offset;
  void load(`voice/${id}`).then((buffer) => {
    if (!buffer || speech !== mine) return;
    mine.buffer = buffer;
    mine.connect(bus.voice);
    duck.gain.setTargetAtTime(dialogueLevel(), ctx!.currentTime, 0.1);
    mine.onended = () => {
      if (speech !== mine) return;
      hush();
      ended = true;
    };
    spokenAt = offset ? from : ctx!.currentTime;
    mine.start(0, offset ? Math.min(buffer.duration, ctx!.currentTime - from) : 0);
  });
}

// ---------------------------------------------------------------- effects

/** Audition a local recording without advancing, replacing or re-triggering a line of story. */
export function soundCheck(voice:boolean) {
  startAudio();
  const node=new AudioBufferSourceNode(ctx!);
  let stopped=false;
  void load(voice?'voice/r-saturnAim-0':'sfx/shell').then(buffer=>{
    if(stopped||!buffer)return;
    node.buffer=buffer;
    node.connect(new GainNode(ctx!,{gain:voice?1:.4})).connect(voice?bus.voice:bus.effects);
    if(voice&&!speech)duck.gain.setTargetAtTime(dialogueLevel(),ctx!.currentTime,.1);
    node.onended=()=>{
      if(voice&&!speech)duck.gain.setTargetAtTime(1,ctx!.currentTime,.15);
      stopped=true;
    };
    node.start();
  });
  return ()=>{
    if(stopped)return;
    stopped=true;
    if(!node.buffer)return;
    node.onended=null;
    node.stop();
    if(voice&&!speech)duck.gain.setTargetAtTime(1,ctx!.currentTime,.15);
  };
}

const effects = new Effects();
const loops = new Map<string, { gain: GainNode }>();
/** `pan` -1..1. The same sound will not stack on itself within a few milliseconds. */
export function sfx(name: string, gain = 1, pan = 0, gap = 45, source = 0): void {
  if (!ctx) return;
  const now = performance.now();
  const take = effects.next(name, now, gap, source);
  if (!take) return;
  void load(`sfx/${take.file}`).then((buffer) => {
    if (!buffer || performance.now() - now > (source ? 95 : 250)) return;
    const src = new AudioBufferSourceNode(ctx!, { buffer, playbackRate: take.rate });
    src.connect(new GainNode(ctx!, { gain })).connect(new StereoPannerNode(ctx!, { pan: Math.max(-0.8, Math.min(0.8, pan)) })).connect(bus.effects);
    src.start();
  });
}
/** One long effect at its true pitch. Returns what fades it out, for when the moment is cut short. */
export function cue(name: string, gain = 1, pan = 0, offset = 0): () => void {
  return ctx ? effectAt(ctx, name, gain, pan, ctx.currentTime - offset) : () => {};
}
function effectAt(audio: AudioContext, name: string, gain: number, pan: number, at: number): () => void {
  const level = new GainNode(audio, { gain });
  const src = new AudioBufferSourceNode(audio);
  let over = false;
  src.connect(level).connect(new StereoPannerNode(audio, { pan })).connect(bus.effects);
  src.onended = () => { over = true; };
  void load(`sfx/${name}`).then((buffer) => {
    const when = Math.max(at, audio.currentTime);
    if (over || !buffer || when - at >= buffer.duration) return;
    src.buffer = buffer;
    src.start(when, when - at);
  });
  return () => {
    if (over) return;
    over = true;
    if (!src.buffer) return;
    const now = audio.currentTime;
    // A future alarm or volley must never start in the next scene.
    if (suspended || at >= now) return src.stop();
    level.gain.setTargetAtTime(0, now, 0.12);
    src.stop(now + 0.8);
  };
}
let call: { name: string; stop: () => void } | undefined;
/** Follow the simulation clock. Pausing locally releases a sustained note and
 * resuming or joining mid-fight picks it up at the correct sample. */
export function listenToChoir(moment?: 'plead' | 'farewell', tick = 0, pan = 0): void {
  const name = moment === 'plead' ? 'choir_call' : moment === 'farewell' ? 'choir_reply' : undefined;
  if (call?.name === name) return;
  call?.stop();
  call = name ? { name, stop: cue(name, moment === 'plead' ? .45 : .47, pan * .36, tick / 60) } : undefined;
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
export function preload(names: string[]): void {
  if (!ctx) return;
  // Leave bandwidth for the dialogue and score during the initial load.
  const pending = names.flatMap(takes).reverse();
  async function fetchNext() {
    while (pending.length) await load(`sfx/${pending.pop()}`);
  }
  for (let i = 0; i < 4; i++) void fetchNext();
}

/** Fetch while the sets are built. A late score starts at the same point as the picture. */
export async function prepareFilm(voices: Cue[], effects: Effect[], score: TrackId | null, segue?: TrackId): Promise<void> {
  if (!ctx) return;
  if (score) music(null, score);
  // A wipe can return to this film within the resume window. Its next
  // downbeat always belongs to the first playable frame.
  if (segue) left.delete(family(segue));
  await Promise.all([
    ...voices.map(({ clip }) => load(`voice/${clip}`)),
    ...[...new Set(effects.map((e) => e.name))].map((id) => load(`sfx/${id}`)),
    score && load(`music/${score}`),
  ]);
}

/** Queue sound before its corresponding picture. Waiting for the first
 * frame of a line lost entire syllables when the display thread stalled. */
export function playFilm(voices: Cue[], effects: Effect[], score: TrackId | null, segue?: TrackId) {
  const audio = ctx;
  let first = audio?.currentTime ?? 0;
  let position = new FilmPosition(first);
  let offset = 0;
  const takes = new Map<Cue, AudioBuffer>();
  const speaking = new Set<AudioBufferSourceNode>();
  const silence: (() => void)[] = [];
  let nextVoice = 0, nextEffect = 0, generation = 0;
  if (score) music(score, segue, 0);

  function cancel() {
    generation++;
    for (const src of speaking) src.stop();
    speaking.clear();
    for (const stop of silence) stop();
    silence.length = 0;
    if (audio) {
      duck.gain.cancelScheduledValues(audio.currentTime);
      duck.gain.setTargetAtTime(1, audio.currentTime, .3);
    }
  }

  function voiceAt(context: AudioContext, line: Cue, at: number) {
    const mine = generation;
    void load(`voice/${line.clip}`).then((buffer) => {
      if (mine !== generation || !buffer) return;
      const when = Math.max(at, context.currentTime);
      if (when - at >= buffer.duration) return;
      const src = new AudioBufferSourceNode(context, { buffer });
      src.connect(bus.voice);
      speaking.add(src);
      src.onended = () => speaking.delete(src);
      takes.set(line, buffer);
      // Schedule the music envelope on the same clock, including the
      // release. A busy animation thread cannot leave the orchestra ducked.
      duck.gain.setTargetAtTime(dialogueLevel(!!score), when, .1);
      duck.gain.setTargetAtTime(1, at + buffer.duration, .3);
      src.start(when, when - at);
    });
  }

  return {
    seek(t: number) {
      cancel();
      const at = audio?.currentTime ?? 0;
      position = new FilmPosition(at);
      offset = t;
      first = at - t;
      nextVoice = nextEffect = 0;
      if (score) music(score, segue, t);
    },
    tick(dt: number) {
      const now = audio?.state === 'running' ? audio.currentTime : undefined;
      const t = offset + position.tick(dt, now, audio?.state === 'suspended');
      if (!audio || now === undefined) return t;
      // If the browser suspended audio while pictures kept running,
      // replace pending starts and rejoin the score at the current frame.
      if (Math.abs(now - first - t) > .09) {
        cancel();
        first = now - t;
        nextVoice = nextEffect = 0;
        if (score) music(score, segue, t);
      }
      const through = t + 1.5;
      while (nextVoice < voices.length && voices[nextVoice]!.from <= through) {
        const line = voices[nextVoice++]!;
        if (line.from + line.len > t) voiceAt(audio, line, first + line.from);
      }
      while (nextEffect < effects.length && effects[nextEffect]!.from <= through) {
        const e = effects[nextEffect++]!;
        if (t - e.from < .4) silence.push(effectAt(audio, e.name, e.level, e.pan, first + e.from));
      }
      return t;
    },
    lips(line: Cue, time: number) {
      const buffer = takes.get(line);
      return buffer ? envelope(buffer, time) : undefined;
    },
    stop() {
      cancel();
      // In an uninterrupted scene-to-combat performance, the existing
      // source owns the next bar. Keep playing as the HUD returns.
      if (score && score !== segue) music(null);
    },
  };
}

/** `where` turns a world x into -1..1 across the screen. */
export function playEvent(e: GameEvent, where: (x: number) => number, playerOf: (who: number) => Player | undefined, mine: (who: number) => boolean): void {
  const at = 'x' in e ? where(e.x) : 0;
  switch (e.e) {
    case 'echo': return sfx('watch_call', .43, at * .73, 225);
    case 'tell': return sfx(e.parry ? 'deflect_cue' : 'evade_cue', e.parry ? .74 : .46, at * .6, 120);
    case 'song': if (e.moment === 'broken') sfx('buoy_lost', .63, at * .52); return;
    case 'cover': if (mine(e.who)) sfx('support', .87, at*.36, 130); return;
    case 'incoming': return sfx('kite_pass', mine(e.who) ? .86 : .53, at*.81, 120);
    case 'flyby': return sfx('boom_small', .46, at, 128);
    case 'mayday': return sfx('mayday', .83, at * .7);
    case 'winch': return sfx('winch', .68, at, 740, e.i);
    case 'rescued': return sfx('docked', .87, at);
    case 'lostSignal': return sfx('signal_lost', .57, at * .7);
    case 'radio':
      if (e.id === 'marsStart') sfx('liftoff', .33, .48);
      if (e.id === 'marsDone') sfx('shuttle', .31);
      return;
    case 'swing': return sfx(e.big ? 'swing_heavy' : 'swing_light', 0.6, at);
    case 'hit': return sfx(e.big ? 'hit_big' : 'hit', e.big ? .49 : .34, at, e.big ? 98 : 70);
    case 'ouch': return sfx('hurt', mine(e.who) ? .77 : .38, at);
    case 'shoot': {
      const [name, level] = gunSound(e.kind, e.who, e.who ? playerOf(e.who) : undefined);
      if (!e.who) return sfx(name, level, at, 115);
      const local = mine(e.who);
      return sfx(name, local ? level : level * .57, local ? at * .6 : at, 38, e.who);
    }
    case 'boom': return e.r > 130 ? sfx('boom_big', .63, at, 235) : sfx('boom_small', e.r <= 42 ? .31 : .48, at, 124);
    case 'thunder': sfx('shell', .27, at); return sfx('hull', .63, at, 90);
    case 'flak': return sfx('flak', .34, at, 110);
    case 'parry': return sfx('parry', 1, at);
    case 'evade': case 'dodge': return sfx('dodge', 0.5, at);
    case 'heal': return sfx('heal', 0.8, at);
    case 'special': return sfx(playerOf(e.who)?.craft === 'ship' ? 'missile' : 'shoot_lancer', .87, at, 65, e.who);
    case 'down': return sfx('down', 1, at);
    case 'revived': case 'freed': return sfx('revive', 0.8, at);
    case 'levelup': return sfx('levelup', 0.9, at);
    case 'held': return sfx('snare', 1, at);
    case 'snare': return sfx('snare', 0.7, at, 400);
    case 'charge': return sfx('charge', .77, at, 90, e.who);
    case 'cannon': return sfx('cannon', .94, at, 90, e.who);
    case 'barrage': return e.firing ? sfx('barrage_fire', .62, at * .26) : sfx('barrage_lock', .41, at * .44);
    case 'jam': return sfx('jam', 0.8, at);
    case 'chip': return sfx('rock_hit', 0.5, at, 90);
    case 'shatter': return sfx('rock_break', 1, at, 120);
    case 'bladeFall': return sfx('blade_falls',.59,at);
    case 'poof': return sfx('boom_small', 0.35, at, 80);
    case 'slam': return sfx('slam', 1, at);
    case 'bonk': case 'break': return sfx('bonk', 1, at);
    case 'roar': return sfx('roar', 1, at);
    case 'pins': return sfx('enemy_bolt', .48, at, 115);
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
    case 'alarm': return sfx('alarm', .68, at, 850);
    case 'mount': return sfx('door', 0.6, at);
    default: return;
  }
}
