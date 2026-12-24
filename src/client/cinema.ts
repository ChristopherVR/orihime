import type { CastId } from '../story/cast.ts';
import { castOf } from '../story/cast.ts';
import { sceneOf, type Scene, type SceneId, type Shot } from '../story/scenes.ts';
import times from '../story/voice-times.json' with { type: 'json' };
import { readingTime, sceneLine } from '../story/voice.ts';
import { hush, speak } from './audio.ts';
import { el } from './dom.ts';
import type { Screen } from './three/screen.ts';
import { buildSet, type FilmSet } from './three/stages.ts';

const GAP = 0.45;
export const lineTime = (id: string, text: string) => (times as Record<string, number>)[id] ?? readingTime(text);
/** Mouths follow syllables near enough: quick, uneven, and shut at the end of a line. */
export const flap = (t: number, len: number) => (t < 0 || t > len - 0.12 ? 0 : Math.max(0, Math.sin(t * 21) * 0.5 + Math.sin(t * 13.7 + 1) * 0.5) ** 0.7);
export const blinkAt = (t: number, seed: number) => ((t + seed * 1.7) % (3.1 + (seed % 3) * 0.6)) < 0.13;

interface Cue {
  shot: number;
  line: number;
  who: CastId;
  text: string;
  from: number;
  len: number;
}

/** Plays a scripted scene on 3D film sets: cameras on rails, voices, subtitles. The party watches together. */
export class Cinema {
  private readonly root = el('div', 'cinema');
  private readonly sub = el('p', 'subtitle');
  private readonly who = el('b');
  private readonly words = el('span');
  private readonly caption = el('div', 'caption');
  private readonly hint = el('div', 'skip');
  private readonly logo = el('div', 'logo', '', el('small', '', 'The voyage of the'), el('b', '', 'Orihime'), el('em', '', 'Act One: The First Stitch'));
  private readonly screen: Screen;
  private id: SceneId | null = null;
  private scene: Scene | null = null;
  private cues: Cue[] = [];
  private starts: number[] = [];
  private total = 0;
  private t = 0;
  private built = -1;
  private spoken = -1;
  private step = -1;
  private voted = false;
  private set: FilmSet | null = null;
  onDone: (id: SceneId) => void = () => {};

  constructor(host: HTMLElement, screen: Screen) {
    this.screen = screen;
    this.sub.append(this.who, this.words);
    this.root.append(this.logo, this.caption, this.sub, this.hint);
    this.root.hidden = true;
    host.append(this.root);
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
    [this.t, this.built, this.spoken, this.step, this.voted] = [0, -1, -1, -1, false];
    let at = 0;
    this.scene.shots.forEach((s: Shot, i) => {
      this.starts.push(at);
      at += 0.6;
      s.lines?.forEach((l, k) => {
        const len = lineTime(sceneLine(id, i, k), l.text);
        this.cues.push({ shot: i, line: k, who: l.who, text: l.text, from: at, len });
        at += len + GAP;
      });
      at += s.hold ?? 0.4;
    });
    this.total = at;
    this.sub.hidden = true;
    this.root.hidden = false;
  }

  stop(): void {
    if (!this.id) return;
    this.id = null;
    this.set = null;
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
    const key = document.body.classList.contains('touching') ? 'Tap' : 'Space';
    const hint = this.voted && party > 1 ? `Waiting for the others (${ready} of ${party})` : party > 1 && ready ? `${key}: skip (${ready} of ${party} ready)` : `${key}: skip`;
    if (this.hint.textContent !== hint) this.hint.textContent = hint;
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
    this.show(shot, t, now);
  }

  /** Any moment of any shot, for screenshots. */
  peek(id: SceneId, shot: number, st: number): void {
    this.play(id);
    this.voted = true;
    const cue = this.cues.find((c) => c.shot === shot);
    this.words.textContent = cue?.text ?? '';
    this.who.textContent = cue ? castOf(cue.who).name : '';
    this.sub.hidden = !cue;
    for (let i = 0; i <= 12; i++) this.show(shot, this.starts[shot]! + (st * i) / 12, cue);
  }

  private show(shot: number, t: number, now: Cue | undefined): void {
    const s = this.scene!.shots[shot]! as Shot;
    if (this.built !== shot) {
      this.built = shot;
      this.step = -1;
      this.set = buildSet(s.art, s.on);
      this.screen.glow(1);
      this.caption.textContent = s.caption ?? '';
      this.caption.hidden = !s.caption;
      this.logo.hidden = !this.set.title;
    }
    const set = this.set!;
    const st = t - this.starts[shot]!;
    const len = (this.starts[shot + 1] ?? this.total) - this.starts[shot]!;
    const k = Math.min(1, st / len);
    // Models are drawn twelve times a second, like the real thing; the camera moves every frame.
    const step = Math.floor(st * 12);
    if (step !== this.step) {
      const gap = this.step < 0 ? 1 / 12 : Math.min(0.3, (step - this.step) / 12);
      this.step = step;
      set.pose({ t: step / 12, k, speaker: now?.who ?? null, mouth: now ? flap(t - now.from, now.len) : 0, blink: blinkAt(t, shot) }, gap);
    }
    const [a, z] = s.move ?? [[0, 0, 1], [0, 0, 1.04]];
    const e = k * k * (3 - 2 * k);
    set.frame(k, [a[0] + (z[0] - a[0]) * e, a[1] + (z[1] - a[1]) * e, a[2] + (z[2] - a[2]) * e], this.screen.aspect, st);
    const u = this.screen.finish.uniforms;
    (u.uShade!.value as { set: (c: string) => void }).set(set.shade);
    (u.uSun!.value as { set: (c: string) => void }).set(set.warm);
    u.uFade!.value = 0;
    u.uPunch!.value = 0;
    u.uBlack!.value = 1 - Math.max(0, Math.min(1, st / 0.28, (len - st) / 0.22));
    this.screen.render(set.scene, set.camera, t);
  }
}
