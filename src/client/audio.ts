import type { GameEvent } from '../sim/types.ts';

/** Everything is synthesised, so there are no audio assets to license. Swap for recordings later. */
let ctx: AudioContext | null = null;
let master: GainNode;
let band: GainNode;
let noise: AudioBuffer;
let muted = false;

/** Browsers only allow audio after a click, so call this from one. */
export function startAudio(): void {
  if (ctx) return void ctx.resume();
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.5;
  // A gramophone horn: no deep bass, no sparkle.
  const lo = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 130 });
  const hi = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 5200 });
  const squash = new DynamicsCompressorNode(ctx, { threshold: -18, ratio: 5 });
  master.connect(lo).connect(hi).connect(squash).connect(ctx.destination);
  band = ctx.createGain();
  band.gain.value = 0.32;
  band.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(playBand, 60);
}

export function toggleMute(): boolean {
  muted = !muted;
  if (ctx) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(type: OscillatorType, from: number, to: number, dur: number, gain: number, at = 0, out: AudioNode = master): void {
  const t = ctx!.currentTime + at;
  const o = new OscillatorNode(ctx!, { type, frequency: from });
  const g = new GainNode(ctx!, { gain: 0 });
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function hiss(freq: number, q: number, dur: number, gain: number, at = 0, out: AudioNode = master): void {
  const t = ctx!.currentTime + at;
  const s = new AudioBufferSourceNode(ctx!, { buffer: noise, loop: true });
  const f = new BiquadFilterNode(ctx!, { type: 'bandpass', frequency: freq, Q: q });
  const g = new GainNode(ctx!, { gain });
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur);
}

export function playEvent(e: GameEvent): void {
  if (!ctx) return;
  switch (e.e) {
    case 'swing': return hiss(e.big ? 700 : 1500, 1.4, e.big ? 0.2 : 0.11, 0.35);
    case 'hit':
      tone('square', e.big ? 190 : 270, 70, 0.1, 0.22);
      return hiss(e.big ? 900 : 1900, 0.8, 0.08, 0.5);
    case 'ouch':
      tone('sawtooth', 420, 110, 0.22, 0.28);
      return hiss(500, 0.7, 0.14, 0.5);
    case 'parry':
      tone('triangle', 880, 1760, 0.16, 0.4);
      return tone('triangle', 1320, 2640, 0.24, 0.3, 0.05);
    case 'evade': return tone('sine', 600, 1100, 0.09, 0.12);
    case 'dodge': return tone('sine', 260, 560, 0.16, 0.2);
    case 'heal': return [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.2, 0.25, i * 0.07));
    case 'special': return tone('sawtooth', 300, 1400, 0.24, 0.22);
    case 'down': return tone('triangle', 520, 60, 0.8, 0.4);
    case 'revived':
    case 'levelup': return [392, 523, 659, 1047].forEach((f, i) => tone('triangle', f, f, 0.25, 0.26, i * 0.08));
    case 'slam':
      tone('sine', 170, 40, 0.5, 0.9);
      return hiss(240, 0.6, 0.35, 0.9);
    case 'bonk': return tone('sine', 900, 140, 0.4, 0.5);
    case 'break': return [220, 330, 440].forEach((f) => tone('square', f, f * 0.5, 0.5, 0.14));
    case 'roar':
      tone('sawtooth', 130, 60, 1, 0.5);
      return hiss(420, 1.2, 0.9, 0.6);
    case 'pins': return [0, 1, 2].forEach((i) => tone('triangle', 1500 + i * 300, 900, 0.08, 0.16, i * 0.03));
    case 'whoosh': return hiss(420, 1, 0.7, 0.5);
    case 'poof': return hiss(800, 0.5, 0.25, 0.5);
    case 'snare': return tone('triangle', 200, 210, 0.3, 0.4);
    case 'pickup': return tone('square', 900, 1400, 0.12, 0.14);
    case 'rest': return [392, 494, 587, 784].forEach((f, i) => tone('sine', f, f, 0.6, 0.2, i * 0.12));
    case 'wipe': return [440, 415, 392, 330].forEach((f, i) => tone('triangle', f, f * 0.97, 0.45, 0.34, i * 0.32));
    case 'victory': return [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('square', f, f, 0.24, 0.16, i * 0.13));
    case 'fight': return;
  }
}

// ---- the band: a tiny stride-piano trio that vamps over a rag progression

export type Mood = 'calm' | 'fight' | 'frenzy' | 'silent';
let mood: Mood = 'silent';
let beat = 0;
let nextBeat = 0;
export const setMood = (m: Mood) => void (mood = m);

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** I - VI7 - II7 - V7, two bars each: the backbone of half the rags ever written. */
const CHORDS = [
  [48, 52, 55, 60], [48, 52, 55, 60], [45, 49, 52, 55], [45, 49, 52, 55],
  [50, 54, 57, 60], [50, 54, 57, 60], [43, 47, 50, 53], [43, 47, 50, 53],
] as const;

function playBand(): void {
  if (!ctx || mood === 'silent' || muted) return void (nextBeat = 0);
  const spb = 60 / { calm: 92, fight: 176, frenzy: 208 }[mood];
  if (!nextBeat || nextBeat < ctx.currentTime - 1) nextBeat = ctx.currentTime + 0.05;
  while (nextBeat < ctx.currentTime + 0.2) {
    const at = nextBeat - ctx.currentTime;
    const chord = CHORDS[Math.floor(beat / 4) % CHORDS.length]!;
    if (beat % 2 === 0) {
      const bass = chord[beat % 4 === 0 ? 0 : 2]! - 12;
      tone('triangle', hz(bass), hz(bass), spb * 0.9, 0.6, at, band);
    } else {
      for (const n of chord.slice(1)) tone('square', hz(n + 12), hz(n + 12), spb * 0.35, 0.09, at, band);
      if (mood !== 'calm') hiss(3600, 1.2, 0.06, 0.3, at, band);
    }
    // Right hand improvises chord tones on swung eighths.
    for (const swing of [0, 0.64]) {
      if (Math.random() > (mood === 'calm' ? 0.3 : 0.62)) continue;
      const n = chord[Math.floor(Math.random() * 4)]! + 24 + (Math.random() < 0.15 ? 1 : 0);
      tone('square', hz(n), hz(n), spb * 0.42, 0.13, at + swing * spb, band);
    }
    beat++;
    nextBeat += spb;
  }
}
