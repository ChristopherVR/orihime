import type { CastId } from '../story/cast.ts';
import { castOf } from '../story/cast.ts';
import { sceneOf, type Scene, type SceneId, type Shot } from '../story/scenes.ts';
import times from '../story/voice-times.json' with { type: 'json' };
import { readingTime, sceneLine } from '../story/voice.ts';
import { FH, FW, PAINTINGS } from './art/shots.ts';
import { hush, speak } from './audio.ts';
import { el } from './dom.ts';

const GAP = 0.45;
export const lineTime = (id: string, text: string) => (times as Record<string, number>)[id] ?? readingTime(text);
/** Mouths follow syllables near enough: quick, uneven, and shut at the end of a line. */
export const flap = (t: number, len: number) => (t < 0 || t > len - 0.12 ? 0 : Math.max(0, Math.sin(t * 21) * 0.5 + Math.sin(t * 13.7 + 1) * 0.5) ** 0.7);
export const blinkAt = (t: number, seed: number) => (((t + seed * 1.7) % (3.1 + (seed % 3) * 0.6)) < 0.13 ? 1 : 0);

interface Cue {
  shot: number;
  line: number;
  who: CastId;
  text: string;
  from: number;
  len: number;
}

/** Plays a scripted scene: paintings, slow camera, voices, subtitles. Everyone in the party watches together. */
export class Cinema {
  private readonly root = el('div', 'cinema');
  private readonly canvas = el('canvas');
  private readonly sub = el('p', 'subtitle');
  private readonly who = el('b');
  private readonly words = el('span');
  private readonly caption = el('div', 'caption');
  private readonly hint = el('div', 'skip');
  private readonly c: CanvasRenderingContext2D;
  private readonly back = document.createElement('canvas');
  private readonly grain: HTMLCanvasElement[] = [];
  private id: SceneId | null = null;
  private scene: Scene | null = null;
  private cues: Cue[] = [];
  private starts: number[] = [];
  private total = 0;
  private t = 0;
  private painted = -1;
  private spoken = -1;
  private lastDraw = -1;
  private voted = false;
  onDone: (id: SceneId) => void = () => {};

  constructor(host: HTMLElement) {
    this.canvas.width = this.back.width = FW;
    this.canvas.height = this.back.height = FH;
    this.c = this.canvas.getContext('2d')!;
    this.sub.append(this.who, this.words);
    this.root.append(this.canvas, this.caption, this.sub, this.hint);
    this.root.hidden = true;
    host.append(this.root);
    for (let k = 0; k < 4; k++) {
      const g = document.createElement('canvas');
      g.width = g.height = 256;
      const gc = g.getContext('2d')!;
      const d = gc.createImageData(256, 256);
      for (let i = 0; i < d.data.length; i += 4) {
        const v = Math.random() * 255;
        d.data.set([v, v, v, 20], i);
      }
      gc.putImageData(d, 0, 0);
      this.grain.push(g);
    }
    this.root.addEventListener('click', () => this.skip());
  }

  get playing(): SceneId | null {
    return this.id;
  }

  play(id: SceneId): void {
    this.id = id;
    this.scene = sceneOf(id);
    this.cues = [];
    this.starts = [];
    [this.t, this.painted, this.spoken, this.lastDraw, this.voted] = [0, -1, -1, -1, false];
    let at = 0;
    this.scene.shots.forEach((s: Shot, i) => {
      this.starts.push(at);
      at += 0.5;
      s.lines?.forEach((l, k) => {
        const len = lineTime(sceneLine(id, i, k), l.text);
        this.cues.push({ shot: i, line: k, who: l.who, text: l.text, from: at, len });
        at += len + GAP;
      });
      at += s.hold ?? 0.4;
    });
    this.total = at;
    this.root.hidden = false;
  }

  stop(): void {
    if (!this.id) return;
    this.id = null;
    this.root.hidden = true;
    hush();
  }

  skip(): void {
    if (!this.id || this.voted || this.t < 0.4) return;
    this.finish();
  }
  private finish(): void {
    this.voted = true;
    hush();
    this.onDone(this.id!);
  }

  /** `ready` of `party` have finished watching or asked to skip. */
  update(dt: number, ready: number, party: number): void {
    if (!this.id || !this.scene) return;
    if (!this.voted) {
      this.t += dt;
      if (this.t >= this.total) this.finish();
    }
    const t = Math.min(this.t, this.total - 0.01);
    this.hint.textContent = this.voted && party > 1 ? `Waiting for the others (${ready} of ${party})` : party > 1 && ready ? `Space: skip (${ready} of ${party} ready)` : 'Space: skip';
    let shot = this.starts.length - 1;
    while (shot > 0 && this.starts[shot]! > t) shot--;
    const cue = this.cues.findIndex((q) => t >= q.from && t < q.from + q.len + GAP * 0.7);
    const now = this.cues[cue];
    if (cue !== this.spoken) {
      this.spoken = cue;
      if (now && !this.voted) speak(sceneLine(this.id, now.shot, now.line));
      this.who.textContent = now ? castOf(now.who).name : '';
      this.words.textContent = now?.text ?? '';
      this.sub.hidden = !now;
    }
    // Twelve drawings a second, like the real thing.
    const step = Math.floor(t * 12);
    if (step === this.lastDraw) return;
    this.lastDraw = step;
    const s = this.scene.shots[shot]! as Shot;
    const paint = PAINTINGS[s.art];
    if (this.painted !== shot) {
      this.painted = shot;
      const b = this.back.getContext('2d')!;
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.clearRect(0, 0, FW, FH);
      paint.back(b, s.on);
      this.caption.textContent = s.caption ?? '';
      this.caption.hidden = !s.caption;
    }
    const st = t - this.starts[shot]!;
    const len = (this.starts[shot + 1] ?? this.total) - this.starts[shot]!;
    const k = Math.min(1, st / len);
    const c = this.c;
    const [a, z] = s.move ?? [[0, 0, 1.02], [0, 0, 1.02]];
    const e = k * k * (3 - 2 * k);
    const [mx, my, zoom] = [0, 1, 2].map((i) => a[i]! + (z[i]! - a[i]!) * e) as [number, number, number];
    c.save();
    c.fillStyle = '#05060f';
    c.fillRect(0, 0, FW, FH);
    c.translate(FW / 2 - mx * FW + (step % 2) * 0.8, FH / 2 - my * FH);
    c.scale(zoom, zoom);
    c.translate(-FW / 2, -FH / 2);
    c.drawImage(this.back, 0, 0);
    paint.live?.(c, { t: st, k, on: s.on, speaker: now?.who ?? null, mouth: now ? flap(t - now.from, now.len) : 0, blink: blinkAt(t, shot) });
    c.restore();
    // Dip to black on cuts, then the wear of the print.
    const edge = Math.min(1, st / 0.25, (len - st) / 0.2);
    if (edge < 1) { c.fillStyle = `rgba(4,4,12,${1 - edge})`; c.fillRect(0, 0, FW, FH); }
    const g = this.grain[step % 4]!;
    for (let x = -((step * 97) % 256); x < FW; x += 256) for (let y = -((step * 61) % 256); y < FH; y += 256) c.drawImage(g, x, y);
  }
}
