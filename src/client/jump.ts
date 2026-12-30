import type { StageId } from '../sim/stages.ts';
import { reach, berth, daysLeft } from './atlas.ts';
import { STAGES } from '../sim/stages.ts';
import { CLEAN, FAIR, JUMP, gradeOf, knotAt, stitchScore, type Stitch } from '../sim/jump.ts';
import { calm } from './presentation.ts';
import type { Campaign } from '../sim/types.ts';
import { JUMP_CALLS } from '../story/loom.ts';
import { SCENES } from '../story/scenes.ts';
import { castOf } from '../story/cast.ts';
import { radioLine } from '../story/voice.ts';
import { cue, hush, music, preload, sfx, speak } from './audio.ts';
import { blinkAt, lineTime } from './cinema.ts';
import { el } from './dom.ts';
import type { Device } from './input.ts';
import { touchy } from './touch.ts';
import type { Screen } from './three/screen.ts';
import { away, arrive, bow, rings, weave, windows } from './three/folds.ts';
import { stageSet, type FilmSet } from './three/stages.ts';

const TICK = 60;
interface Cut {
  /** Tick it starts on. */
  at: number;
  /** Seconds. */
  len: number;
  build: (to: StageId) => FilmSet;
}
const cut = (from: number, to: number, build: (to: StageId) => (s: FilmSet) => void): Cut => ({ at: from, len: (to - from) / TICK, build: (id) => stageSet(build(id)) });
/** Six cameras. The knots fall inside a cut, never on one, so nobody is thrown by a change of picture. */
export const CUTS: Cut[] = [
  cut(0, 300, () => away), cut(300, 480, () => rings), cut(480, 680, () => windows), cut(680, JUMP.fold, () => bow), cut(JUMP.fold, JUMP.out, () => weave), cut(JUMP.out, JUMP.end, arrive),
];

const steps = new WeakMap<FilmSet, number>();
/** Draw one moment of a cut. `jump` also runs everything up to it, for a still picture. */
export function film(screen: Screen, set: FilmSet, len: number, t: number, jump = false): void {
  const pose = (at: number, dt: number) => set.pose({ t: at, k: Math.min(1, at / len), speaker: null, mouth: 0, blink: blinkAt(at, 2) }, dt);
  if (jump) for (let i = 0; i < 24; i++) pose((t * i) / 24, t / 24);
  const last = steps.get(set) ?? -1;
  if (t !== last || jump) {
    steps.set(set, t);
    pose(t, last < 0 || t < last ? 1 / TICK : Math.min(0.3, t - last));
  }
  set.frame(Math.min(1, t / len), [0, 0, 1], screen.aspect, t, calm);
  screen.glow(1);
  set.dress(screen, t, 0, calm);
  screen.render(set.scene, set.camera, t);
}


const GRADE = ['Missed', 'Held', 'Clean'];

/** The jump: six cameras, one thread, three knots. Everyone aboard pulls on the same line. */
export class Jump {
  private readonly root = el('div', 'jump');
  private readonly thread = document.createElement('canvas');
  private readonly clock = el('b');
  private readonly phase = el('span');
  private readonly route = el('div', 'route');
  private readonly lamps = JUMP.pulls.map((_, i) => el('li', '', '', el('i'), el('b', '', String(i + 1)), el('span')));
  private readonly call = el('div', 'call');
  private readonly words = el('p', 'subtitle');
  private readonly days = el('div', 'days');
  private readonly screen: Screen;
  private to: StageId | null = null;
  private set: FilmSet | null = null;
  private shot = -1;
  /** Our own clock, eased toward the server's so the thread never stutters. */
  private t = 0;
  private said = new Set<string>();
  private line = { until: 0 };
  private stitch: Stitch | null = null;
  /** When each seat at this screen pulled: seat and knot to moment. */
  private pulled = new Map<string, number>();
  private flash = 0;
  private quiet: () => void = () => {};
  private left = [412, 412];
  private far = '';
  onPull: (t: number, seat: Device) => void = () => {};
  onSkip: () => void = () => {};

  constructor(host: HTMLElement, screen: Screen) {
    this.screen = screen;
    const pullKey = el('button', 'pull', '', el('b', '', 'Pull'), ...(touchy ? [] : [el('kbd', '', 'Space')]));
    pullKey.type = 'button';
    // Pointer presses have already fired on the root. A second pull on
    // release could accidentally hit the next knot after a long press.
    pullKey.onclick = (e) => { if (!e.detail) this.pull(); };
    const skip = el('button', 'skip', '', ...(touchy ? [] : [el('kbd', '', 'Enter')]), el('span', '', 'Skip'));
    skip.type = 'button';
    skip.onclick = () => this.skip();
    skip.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.append(
      this.route, el('div', 'count', '', this.phase, this.clock), this.days,
      el('div', 'jump-lower', '', this.words, this.call,
        el('div', 'loom', '', el('ol', '', '', ...this.lamps), this.thread, pullKey)), skip,
    );
    this.root.hidden = true;
    this.root.addEventListener('pointerdown', () => this.pull());
    host.append(this.root);
  }

  get playing(): boolean {
    return !!this.to;
  }

  play(to: StageId, campaign: Campaign, t: number): void {
    const from = berth(campaign);
    [this.to, this.shot, this.t, this.flash] = [to, -1, t, 0];
    this.said.clear();
    this.pulled.clear();
    this.stitch = null;
    // Going back somewhere never gives Earth its days back.
    this.left = [daysLeft(campaign), daysLeft(campaign, to)];
    this.far = reach(from, to);
    this.route.replaceChildren(el('b', '', STAGES[from].place), el('i'), el('b', '', STAGES[to].place), el('span', '', this.far));
    this.days.replaceChildren(el('small', '', 'Days left for Earth'), el('b', '', String(this.left[0])));
    this.words.hidden = true;
    this.root.hidden = false;
    this.root.className = 'jump';
    music(SCENES.jump.music, null, t / TICK);
    preload(['knot', 'snare', 'jam', 'fold', 'unfold']);
    if (t < JUMP.fold) this.quiet = cue('loom', 1, 0, t / TICK);
  }
  stop(): void {
    if (!this.to) return;
    this.to = null;
    this.set?.dispose();
    this.set = null;
    this.root.hidden = true;
    this.quiet();
    hush();
  }
  skip(): void {
    if (this.to && this.t > 20) this.onSkip();
  }

  /** Someone at this keyboard, mouse or pad pulls the thread. */
  pull(seat: Device = 'keys'): void {
    if (!this.to) return;
    const t = Math.round(this.t);
    const knot = knotAt(t);
    if (knot < 0 || this.pulled.has(seat + knot)) return;
    this.pulled.set(seat + knot, t);
    this.flash = 1;
    // Heard at once; the server's word lights the lamp.
    sfx(['jam', 'snare', 'knot'][gradeOf(t, knot)]!, 0.9);
    this.onPull(t, seat);
  }
  /** The best pull made at this screen for a knot, if any. */
  private mine(knot: number): number | undefined {
    let best: number | undefined;
    for (const [k, t] of this.pulled) if (k.endsWith(String(knot)) && (best === undefined || gradeOf(t, knot) > gradeOf(best, knot))) best = t;
    return best;
  }

  private say({ id, at, offset, text, who }: typeof JUMP_CALLS.spin): void {
    if (this.t <= at || this.said.has(id)) return;
    this.said.add(id);
    // A pilot joining mid-jump only hears the part still being spoken.
    const line = radioLine(id, 0);
    const elapsed = offset + (this.t - at) / TICK;
    const duration = lineTime(line, text);
    if (elapsed >= duration) return;
    speak(line, elapsed);
    this.words.replaceChildren(el('b', '', castOf(who).name), text);
    this.words.hidden = false;
    this.line.until = at + (duration - offset + 0.5) * TICK;
  }

  update(dt: number, s: { t: number; ready: number[]; stitch?: Stitch }, party: number): void {
    if (!this.to) return;
    this.t += dt * TICK;
    const slip = s.t - this.t;
    this.t += Math.abs(slip) > 30 ? slip : slip * Math.min(1, dt * 3);
    const t = this.t;
    this.stitch = s.stitch ?? this.stitch;
    this.flash = Math.max(0, this.flash - dt * 2.4);

    let n = CUTS.length - 1;
    while (n > 0 && CUTS[n]!.at > t) n--;
    if (n !== this.shot) {
      this.shot = n;
      this.set?.dispose();
      this.set = CUTS[n]!.build(this.to);
      if (t >= JUMP.fold) this.quiet();
      if (t - CUTS[n]!.at < TICK * .2) {
        if (CUTS[n]!.at === JUMP.fold) sfx('fold', 1);
        if (CUTS[n]!.at === JUMP.out) sfx('unfold', 1);
      }
    }
    film(this.screen, this.set!, CUTS[n]!.len, Math.max(0, (t - CUTS[n]!.at) / TICK));
    this.paint(t, s, party);
  }

  private paint(t: number, s: { ready: number[] }, party: number): void {
    const score = this.stitch ? stitchScore(this.stitch) : 0;
    const calls = JUMP_CALLS;
    this.say(calls.spin);
    this.say(calls.fold);
    this.say(calls.out);
    this.say(score >= CLEAN ? calls.clean : score >= FAIR ? calls.fair : calls.rough);
    if (t > this.line.until) this.words.hidden = true;

    const [inside, through] = [t >= JUMP.fold, t >= JUMP.out];
    this.root.classList.toggle('inside', inside);
    this.root.classList.toggle('through', through);
    const to = (JUMP.fold - t) / TICK;
    write(this.phase, through ? 'Through' : inside ? 'In the fold' : 'Fold in');
    write(this.clock, inside ? (through ? STAGES[this.to!].title : this.far) : `${Math.floor(to / 60)}:${(to % 60).toFixed(1).padStart(4, '0')}`);

    const knot = knotAt(Math.round(t));
    this.lamps.forEach((l, i) => {
      const g = this.stitch?.best[i] ?? 0;
      const over = t > JUMP.pulls[i]! + JUMP.near;
      const cls = g ? `g${g}` : over ? 'g0' : i === knot ? 'now' : '';
      if (l.className !== cls) l.className = cls;
      write(l.lastElementChild as HTMLElement, g || over ? GRADE[g]! : '');
    });
    const wait = s.ready.length && party > 1 ? `${s.ready.length} of ${party} ready to skip` : '';
    const mine = knot < 0 ? undefined : this.mine(knot);
    const tip = (this.words.hidden || document.documentElement.dataset.subtitles === 'Off') && t < JUMP.pulls[0] - 60 ? 'Pull as each knot crosses the eye' : '';
    write(this.call, through ? (score >= CLEAN ? 'Clean stitch. All specials charged.' : score >= FAIR ? 'Sound stitch. Specials half charged.' : 'Ragged stitch.') : wait || (mine !== undefined ? GRADE[gradeOf(mine, knot)]! : tip));

    // The calendar runs down while she is in the fold: time outside does not wait.
    const k = Math.min(1, Math.max(0, (t - JUMP.fold - 30) / (JUMP.out - JUMP.fold - 40)));
    write(this.days.lastElementChild as HTMLElement, String(Math.round(this.left[0]! + (this.left[1]! - this.left[0]!) * k)));
    this.drawThread(t);
  }

  /** The thread runs right to left through a needle's eye; knots are where to pull. */
  private drawThread(t: number): void {
    const c = this.thread.getContext('2d')!;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [this.thread.clientWidth, this.thread.clientHeight];
    if (!w) return;
    if (this.thread.width !== Math.round(w * ratio) || this.thread.height !== Math.round(h * ratio)) {
      [this.thread.width, this.thread.height] = [Math.round(w * ratio), Math.round(h * ratio)];
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    const [mid, y] = [w / 2, h / 2];
    const px = Math.min(3.4, w / 330);
    // Distance scale, so speed can be read against something
    c.fillStyle = 'rgba(159,220,255,.34)';
    for (let i = Math.floor((t - mid / px) / 10); i < (t + mid / px) / 10; i++) c.fillRect(mid + (i * 10 - t) * px, h - (i % 6 ? 7 : 13), 1, i % 6 ? 7 : 13);
    // The windows either side of the eye: sound, then clean
    for (const [r, a] of [[JUMP.fair, 0.13], [JUMP.clean, 0.3]] as const) { c.fillStyle = `rgba(255,180,84,${a})`; c.fillRect(mid - r * px, 8, r * px * 2, h - 24); }
    const slack = (x: number) => Math.sin(x * 0.021 + t * 0.09) * 5 * Math.min(1, Math.abs(x - mid) / 150) * (1 - this.flash);
    for (const [wide, col] of [[7, 'rgba(255,200,112,.2)'], [2, '#ffd28a']] as const) {
      c.lineWidth = wide;
      c.strokeStyle = col;
      c.beginPath();
      for (let x = 0; x <= w; x += 6) c.lineTo(x, y + slack(x));
      c.stroke();
    }
    JUMP.pulls.forEach((p, i) => {
      // A pulled knot stops in the eye and tightens there.
      const mine = this.mine(i);
      const at = mine !== undefined && t - mine < 40 ? mine : t;
      const x = mid + (p - at) * px;
      if (x < -20 || x > w + 20) return;
      const g = mine !== undefined ? gradeOf(mine, i) : -1;
      c.fillStyle = g === 2 ? '#ffffff' : g === 1 ? '#ffb454' : g === 0 ? '#ff5238' : '#fff1d0';
      c.save();
      c.translate(x, y + slack(x));
      c.rotate(Math.PI / 4);
      const r = g >= 0 ? 7 : 11;
      c.fillRect(-r, -r, r * 2, r * 2);
      c.strokeStyle = '#0a0f1c';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r);
      c.stroke();
      c.restore();
    });
    // The needle's eye
    c.lineWidth = 3;
    c.strokeStyle = this.flash > 0.02 ? '#ffffff' : '#9fdcff';
    c.beginPath();
    c.ellipse(mid, y, 13 + this.flash * 7, h / 2 - 8, 0, 0, Math.PI * 2);
    c.stroke();
  }
}
const write = (e: HTMLElement, s: string) => void (e.textContent !== s && (e.textContent = s));
