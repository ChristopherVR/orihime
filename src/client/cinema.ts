import type { CastId } from '../story/cast.ts';
import { castOf } from '../story/cast.ts';
import { sceneOf, type Line, type Scene, type SceneId, type Shot, type ShotArt } from '../story/scenes.ts';
import { CALM } from './jump.ts';
import times from '../story/voice-times.json' with { type: 'json' };
import { readingTime, sceneLine } from '../story/voice.ts';
import { hush, speak } from './audio.ts';
import { el } from './dom.ts';
import type { Screen } from './three/screen.ts';
import type { Feel } from './three/people.ts';
import { cover, homeOf } from './three/cover.ts';
import { buildSet, type FilmSet } from './three/stages.ts';
import { touchy } from './touch.ts';

const GAP = 0.45;
const SKIP = touchy ? 'Skip' : 'Space: skip';
export const lineTime = (id: string, text: string) => (times as Record<string, number>)[id] ?? readingTime(text);
/** Mouths follow syllables near enough: quick, uneven, and shut at the end of a line. */
export const flap = (t: number, len: number) => (t < 0 || t > len - 0.12 ? 0 : Math.max(0, Math.sin(t * 21) * 0.5 + Math.sin(t * 13.7 + 1) * 0.5) ** 0.7);
export const blinkAt = (t: number, seed: number) => ((t + seed * 1.7) % (3.1 + (seed % 3) * 0.6)) < 0.13;

/** Longest wait in the dark before a film, in seconds. */
const PATIENCE = 2.5;

interface Cue {
  shot: number;
  line: number;
  who: CastId;
  text: string;
  from: number;
  len: number;
  how: Line['how'];
}
/** One cut: the shot's own picture, or a face while it speaks. */
interface View {
  shot: number;
  from: number;
  face: Cue | null;
}
/** Pictures of the ship far from home: Earth is a voice on a screen here. */
const YARD: ShotArt[] = ['flyby', 'crossing', 'galaxy'];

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
  private views: View[] = [];
  private view = -1;
  /** Every set this scene has used: rooms are gone back to, and stand behind the faces filmed in them. */
  private sets = new Map<string, FilmSet>();
  /** Views whose sets are still to be built, and sets still to be drawn once. The film waits in the dark for them. */
  private toBuild: number[] = [];
  private toDraw: FilmSet[] = [];
  private compiling = 0;
  private dark = 0;
  private began = 0;
  onDone: (id: SceneId) => void = () => {};

  constructor(host: HTMLElement, screen: Screen) {
    this.screen = screen;
    this.sub.append(this.who, this.words);
    this.root.append(this.logo, this.caption, this.sub, this.hint);
    this.root.hidden = true;
    host.append(this.root);
    // On a phone a stray thumb must not end the film: only the words themselves skip.
    (touchy ? this.hint : this.root).addEventListener('click', () => this.skip());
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
        this.cues.push({ shot: i, line: k, who: l.who, text: l.text, from: at, len, how: l.how });
        at += len + GAP;
      });
      at += s.hold ?? 0.4;
    });
    this.total = at;
    this.views = this.cut();
    this.view = -1;
    this.strike();
    this.toBuild = this.views.map((_, i) => i);
    [this.dark, this.began] = [0, performance.now()];
    this.sub.hidden = true;
    this.root.hidden = false;
  }

  stop(): void {
    if (!this.id) return;
    this.id = null;
    this.strike();
    this.root.hidden = true;
    hush();
  }

  private strike(): void {
    [this.toBuild, this.toDraw] = [[], []];
    this.root.classList.remove('dark');
    for (const s of this.sets.values()) s.dispose();
    this.sets.clear();
    this.set = null;
  }

  /** The edit: hold on the picture, then go to whoever is talking, and back when they have finished. */
  private cut(): View[] {
    const out: View[] = [];
    this.scene!.shots.forEach((s: Shot, shot) => {
      const end = this.starts[shot + 1] ?? this.total;
      const wide = (from: number) => void (out.at(-1)?.face || out.at(-1)?.shot !== shot ? out.push({ shot, from, face: null }) : 0);
      wide(this.starts[shot]!);
      for (const q of this.cues.filter((c) => c.shot === shot)) {
        const mine = s.art === 'closeup' && q.who === s.on;
        const how = q.how?.cut;
        if (q.who === 'narrator' || how === 'wide' || mine) { wide(q.from - 0.1); continue; }
        // The first words are heard over the place; a reply is always seen.
        const late = q.line || how === 'open' ? 0 : Math.min(2.2, Math.max(1.1, q.len * 0.42));
        if (q.len - late < 1) continue;
        // Still talking, in the same breath: stay on them
        const was = out.at(-1)?.face;
        if (was && was.shot === shot && was.who === q.who && was.how?.feel === q.how?.feel && was.how?.cut === how) continue;
        // Opening on a face: the picture has not been seen yet, so there is nothing to cut away from
        const opened = how === 'open' && !q.line;
        if (opened) out.pop();
        out.push({ shot, from: opened ? this.starts[shot]! : q.from + late - 0.1, face: q });
        if (how === 'open') wide(q.from + q.len * 0.55);
      }
      const last = this.cues.findLast((c) => c.shot === shot);
      if (last && end - last.from - last.len > 1.1) wide(last.from + last.len + 0.35);
    });
    return out;
  }
  /** Every cut of a scene, for screenshots: when it starts and how long it lasts. */
  cuts(id: SceneId): { at: number; len: number; face: string }[] {
    this.play(id);
    return this.views.map((v, i) => ({ at: v.from, len: (this.views[i + 1]?.from ?? this.total) - v.from, face: v.face ? `${v.face.who} ${v.face.how?.feel ?? ''}` : this.scene!.shots[v.shot]!.art }));
  }
  /** Play up to a moment and stop there, for screenshots. */
  freeze(t: number): void {
    this.voted = true;
    const now = this.cues.find((q) => t >= q.from && t < q.from + q.len + GAP * 0.7);
    this.words.textContent = now?.text ?? '';
    this.who.textContent = now ? castOf(now.who).name : '';
    this.sub.hidden = !now;
    for (let i = 8; i >= 0; i--) this.show(Math.max(this.views.findLast((v) => v.from <= t)?.from ?? 0, t - i / 12), now);
  }

  /**
   * Get every set ready before the first shot, a piece a frame: building one at the cut would freeze the picture
   * there. Gives up after a while on a slow machine, and the rest are built as they come.
   */
  private setUp(): boolean {
    if (!this.toBuild.length && !this.toDraw.length) return true;
    this.root.classList.add('dark');
    this.dark = (performance.now() - this.began) / 1000;
    const next = this.toBuild.shift();
    if (next !== undefined) {
      const had = this.sets.size;
      const set = this.setOf(next);
      if (this.sets.size > had) {
        this.toDraw.push(set);
        this.compiling++;
        void this.screen.compile(set.scene, set.camera).finally(() => this.compiling--);
      }
    } else if (!this.compiling) {
      const set = this.toDraw.shift()!;
      set.pose({ t: 0, k: 0, speaker: null, mouth: 0, blink: false }, 1 / 12);
      set.frame(0, [0, 0, 1], this.screen.aspect, 0);
      set.dress(this.screen, 0, 1, true);
      this.screen.render(set.scene, set.camera, 0);
    }
    if (this.dark > PATIENCE) [this.toBuild, this.toDraw] = [[], []];
    return false;
  }

  skip(): void {
    if (!this.id || this.voted || this.t + this.dark < 0.4) return;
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
    if (!this.voted && !this.setUp()) return;
    this.root.classList.remove('dark');
    if (!this.voted) {
      this.t += dt;
      if (this.t >= this.total) this.finish();
    }
    const t = Math.min(this.t, this.total - 0.01);
    const hint = this.voted && party > 1 ? `Waiting for the others (${ready} of ${party})` : party > 1 && ready ? `${SKIP} (${ready} of ${party} ready)` : SKIP;
    if (this.hint.textContent !== hint) this.hint.textContent = hint;
    const cue = this.cues.findIndex((q) => t >= q.from && t < q.from + q.len + GAP * 0.7);
    const now = this.cues[cue];
    if (cue !== this.spoken) {
      this.spoken = cue;
      if (now && !this.voted) speak(sceneLine(this.id, now.shot, now.line));
      this.who.textContent = now ? castOf(now.who).name : '';
      this.words.textContent = now?.text ?? '';
      this.sub.hidden = !now;
    }
    this.show(t, now);
  }

  /** Seconds a shot lasts, for screenshots. */
  length(id: SceneId, shot: number): number {
    this.play(id);
    return (this.starts[shot + 1] ?? this.total) - this.starts[shot]!;
  }
  /** Any moment of any shot, for screenshots. */
  peek(id: SceneId, shot: number, st: number): void {
    this.play(id);
    this.voted = true;
    const cue = this.cues.find((c) => c.shot === shot);
    this.words.textContent = cue?.text ?? '';
    this.who.textContent = cue ? castOf(cue.who).name : '';
    this.sub.hidden = !cue;
    for (let i = 0; i <= 12; i++) this.show(this.starts[shot]! + (st * i) / 12, cue);
  }

  /** What a view is filmed on. */
  private setOf(n: number): FilmSet {
    const v = this.views[n]!;
    const s = this.scene!.shots[v.shot]! as Shot;
    if (v.face) return this.face(v.shot, v.face.who, v.face.how, n);
    return s.art === 'closeup' && s.on ? this.face(v.shot, s.on, this.cues.find((c) => c.shot === v.shot && c.who === s.on)?.how, n) : this.room(s.art, s.on);
  }
  private room(art: ShotArt, on?: CastId): FilmSet {
    const key = art + (on ?? '');
    let s = this.sets.get(key);
    if (!s) this.sets.set(key, (s = buildSet(art, on)));
    return s;
  }
  /** A face on its own ground. */
  private face(shot: number, who: CastId, how: Line['how'], seed: number): FilmSet {
    const s = this.scene!.shots[shot]! as Shot;
    const key = `${shot}:${who}:${how?.feel}:${how?.cut}`;
    const had = this.sets.get(key);
    if (had) return had;
    const near = s.art === 'closeup' ? null : this.room(s.art);
    const home = homeOf(who, this.id!);
    const place = near?.cast.has(who) ? near : home ? this.room(home) : null;
    // Whoever speaks first in a conversation looks right, whoever answers looks left
    const others = [...new Set([s.on, ...this.cues.filter((c) => c.shot === shot && c.who !== 'narrator').map((c) => c.who)].filter(Boolean))];
    const set = cover(this.screen.gl, who, place, {
      feel: (how?.feel ?? 'calm') as Feel, framing: how?.cut === 'eyes' ? 'eyes' : how?.cut === 'tight' ? 'tight' : 'bust',
      side: (others.indexOf(who) < 0 ? seed : others.indexOf(who)) % 2 ? -1 : 1,
      comm: YARD.includes(s.art) && who === 'adeyemi',
    });
    this.sets.set(key, set);
    return set;
  }

  private show(t: number, now: Cue | undefined): void {
    let n = this.views.length - 1;
    while (n > 0 && this.views[n]!.from > t) n--;
    const v = this.views[n]!;
    const shot = v.shot;
    const s = this.scene!.shots[shot]! as Shot;
    if (this.view !== n) {
      this.view = n;
      this.step = -1;
      const first = this.cues.find((c) => c.shot === shot && c.who === s.on);
      this.set = this.setOf(n);
      this.screen.glow(1);
      if (this.built !== shot) {
        this.caption.textContent = s.caption ?? '';
        this.caption.hidden = !s.caption;
        this.logo.hidden = !this.set.title;
        this.built = shot;
      }
      const eyes = (v.face ? v.face.how : s.art === 'closeup' ? first?.how : null)?.cut === 'eyes';
      this.root.classList.toggle('strip', eyes);
    }
    const set = this.set!;
    const face = v.face !== null || s.art === 'closeup';
    // A face keeps its own time from the cut; a picture keeps the shot's, even when it has been away from it.
    const start = face ? v.from : this.starts[shot]!;
    const end = face ? this.views[n + 1]?.from ?? this.total : this.starts[shot + 1] ?? this.total;
    const st = Math.max(0, t - start);
    const len = end - start;
    const k = Math.min(1, st / len);
    // Models are drawn twelve times a second, like the real thing; the camera moves every frame.
    const step = Math.floor(st * 12);
    if (step !== this.step) {
      const gap = this.step < 0 ? 1 / 12 : Math.min(0.3, (step - this.step) / 12);
      this.step = step;
      const cue = now ?? this.cues.findLast((c) => c.shot === shot && c.from <= t);
      set.pose({ t: step / 12, k, speaker: cue?.who ?? v.face?.who ?? null, feel: cue?.how?.feel ?? 'calm', mouth: now ? flap(t - now.from, now.len) : 0, blink: blinkAt(t, shot) }, gap);
    }
    const [a, z] = (face ? null : s.move) ?? [[0, 0, 1], [0, 0, 1.04]];
    const e = 1 - (1 - k) ** 1.7;
    set.frame(k, [a[0] + (z[0] - a[0]) * e, a[1] + (z[1] - a[1]) * e, a[2] + (z[2] - a[2]) * e], this.screen.aspect, st);
    // Shots fade; faces are cut to.
    const [opens, shuts] = [n === 0 || this.views[n - 1]!.shot !== shot, (this.views[n + 1]?.shot ?? -1) !== shot];
    const edge = (shut: boolean) => (shut && !face ? 0.24 : 0);
    const last = this.views[n + 1]?.from ?? this.total;
    const black = 1 - Math.max(0, Math.min(1, edge(opens) ? (t - v.from) / edge(opens) : 1, edge(shuts) ? (last - t) / edge(shuts) : 1));
    set.dress(this.screen, st, black, CALM);
    this.screen.render(set.scene, set.camera, t);
  }
}
