import { hasNews } from '../sim/errands.ts';
import { STAGES } from '../sim/stages.ts';
import { crewSpots, TALK_RANGE } from '../sim/world.ts';
import { castOf, type CastId } from '../story/cast.ts';
import type { Line } from '../story/scenes.ts';
import { talkOf, type TalkId } from '../story/talks.ts';
import { talkLine } from '../story/voice.ts';
import { hush, sfx, speak } from './audio.ts';
import { blinkAt, flap, lineTime } from './cinema.ts';
import { button, el } from './dom.ts';
import { keyFor } from './bindings.ts';
import type { Device } from './input.ts';
import type { View } from './session.ts';
import type { Studio } from './three/studio.ts';

type Spot = NonNullable<(typeof STAGES)[View['stage']]['spots']>[number];
/** The nearest thing aboard to use, talk to or look at. */
export function spotNear(view: View, p: { x: number; y: number }): Spot | null {
  const here = (STAGES[view.stage].spots ?? []).filter((s) => s.kind !== 'crew' || !view.players.some((o) => o.hero === s.who));
  const d = (s: Spot) => Math.hypot(s.x - p.x, s.y - p.y);
  const best = here.reduce<Spot | null>((a, b) => (!a || d(b) < d(a) ? b : a), null);
  return best && d(best) < TALK_RANGE ? best : null;
}
/** Everyone aboard with something new to say. */
export const wantsWord = (view: View): CastId[] => crewSpots(view).filter((s) => s.kind === 'crew' && hasNews(view.campaign, s)).map((s) => s.who!);

const FPS = 12;

/** A conversation aboard: their face, their voice, and now and then something for you to answer. */
export class Talk {
  private readonly root = el('aside', 'talk');
  private readonly face = el('canvas');
  private readonly who = el('b');
  private readonly role = el('small');
  private readonly words = el('p');
  private readonly foot = el('footer');
  private readonly studio: Studio;
  /** Heard to the end. The server decides what comes of it. */
  onDone: (pid: number, id: TalkId, pick: number) => void = () => {};
  private id: TalkId | null = null;
  private device: Device = 'keys';
  private at = 0;
  private pick = -1;
  private asking = false;
  private choice = 0;
  private t = 0;
  private len = 0;
  private step = -1;
  private tilt = 0;
  pid = 0;
  /** Who is speaking now, so their model moves its mouth too. */
  talking: CastId | null = null;

  constructor(host: HTMLElement, studio: Studio) {
    this.studio = studio;
    this.face.width = this.face.height = 420;
    this.root.append(this.face, el('div', '', '', el('header', '', '', this.who, this.role), this.words, this.foot));
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-live', 'polite');
    this.root.hidden = true;
    this.root.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (!this.asking) this.next();
    });
    host.append(this.root);
  }

  get isOpen(): boolean {
    return this.id !== null;
  }

  open(id: TalkId, pid: number, device: Device): void {
    [this.id, this.pid, this.device, this.at, this.pick, this.tilt] = [id, pid, device, 0, -1, 0];
    this.root.classList.toggle('look', !!talkOf(id).look);
    this.root.hidden = false;
    this.say();
  }
  /** Walking off in the middle: nothing is settled, and it can be had again. */
  close(): void {
    if (!this.isOpen) return;
    this.id = this.talking = null;
    this.root.hidden = true;
    hush();
  }

  private get lines(): Line[] {
    const t = talkOf(this.id!);
    return this.pick < 0 ? t.lines : t.ask![this.pick]!.lines;
  }
  private say(): void {
    const line = this.lines[this.at]!;
    const voice = talkLine(this.id!, this.at, this.pick);
    const c = castOf(line.who);
    this.asking = false;
    [this.t, this.step, this.len] = [0, -1, lineTime(voice, line.text)];
    this.who.textContent = line.who === 'narrator' ? '' : c.name;
    this.role.textContent = line.who === 'narrator' ? '' : c.role;
    this.words.textContent = line.text;
    this.talking = line.who;
    const last = this.at === this.lines.length - 1 && (this.pick >= 0 || !talkOf(this.id!).ask);
    this.foot.replaceChildren(el('span', 'on', this.device === 'touch' ? (last ? 'Tap to finish' : 'Tap to go on') : `${keyFor(this.device, 'interact')}: ${last ? 'finish' : 'go on'}`));
    speak(voice);
  }
  private ask(): void {
    this.asking = true;
    this.choice = 0;
    this.talking = null;
    this.foot.replaceChildren(...talkOf(this.id!).ask!.map((a, i) => {
      const b = button(a.say, 'reply', () => this.answer(i));
      b.addEventListener('pointerenter', () => this.lean(i));
      return b;
    }));
    this.lean(0);
  }
  private lean(i: number): void {
    this.choice = i;
    [...this.foot.children].forEach((b, k) => b.classList.toggle('main', k === i));
  }
  private answer(i: number): void {
    if (!this.asking) return;
    [this.pick, this.at] = [i, 0];
    sfx('ui_ok', 0.5);
    this.say();
  }
  private next(): void {
    if (this.t < 0.25) return;
    if (++this.at < this.lines.length) return this.say();
    if (this.pick < 0 && talkOf(this.id!).ask) return this.ask();
    const [pid, id, pick] = [this.pid, this.id!, Math.max(0, this.pick)];
    this.close();
    this.onDone(pid, id, pick);
  }

  /** What whoever is talking pressed this tick. `my`: the stick, to move between answers. */
  press(use: boolean, back: boolean, my: number): void {
    if (!this.isOpen) return;
    if (back) return this.close();
    const tilt = Math.abs(my) > 0.5 ? Math.sign(my) : 0;
    if (this.asking && tilt && tilt !== this.tilt) {
      this.lean((this.choice + tilt + this.foot.childElementCount) % this.foot.childElementCount);
      sfx('ui_move', 0.4);
    }
    this.tilt = tilt;
    if (use) this.asking ? this.answer(this.choice) : this.next();
  }

  update(dt: number, view: View): void {
    if (!this.isOpen) return;
    if (view.scene || STAGES[view.stage].mode !== 'hub' || !view.players.some((p) => p.id === this.pid)) return this.close();
    this.t += dt;
    if (this.t > this.len) this.talking = null;
    const step = Math.floor(this.t * FPS);
    const line = this.lines[Math.min(this.at, this.lines.length - 1)]!;
    if (step === this.step || line.who === 'narrator') return;
    this.step = step;
    const open = this.talking ? flap(this.t, this.len) : 0;
    this.studio.caller(this.face.getContext('2d')!, 420, line.who, open > 0.62 ? 'talk' : open > 0.25 ? 'oh' : blinkAt(this.t, line.text.length) ? 'shut' : 'open', this.t);
  }
}
