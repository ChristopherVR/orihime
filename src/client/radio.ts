import { STAGES, type StageId } from '../sim/stages.ts';
import { castOf, type CastId } from '../story/cast.ts';
import { RADIO, type RadioId } from '../story/radio.ts';
import type { Line } from '../story/scenes.ts';
import { radioLine } from '../story/voice.ts';
import { hush, sfx, speak } from './audio.ts';
import { blinkAt, flap, lineTime } from './cinema.ts';
import { el } from './dom.ts';
import type { Studio } from './three/studio.ts';

const FPS = 12;

/** Everyone who calls in during a mission. */
export function callersOn(stage: StageId): CastId[] {
  const s = STAGES[stage];
  const ids = [s.hello, ...s.rooms.flatMap((r) => [r.radio, ...(r.calls ?? [])]), s.bye].filter((id) => !!id) as RadioId[];
  return ids.flatMap((id) => (RADIO[id] as Line[]).map((l) => l.who));
}

/** Voices over the radio during play: a talking portrait, a subtitle, one speaker at a time. */
export class Radio {
  private readonly root = el('aside', 'radio');
  private readonly face = el('canvas');
  private readonly who = el('b');
  private readonly role = el('small');
  private readonly words = el('p');
  private readonly studio: Studio;
  private queue: { id: string; line: Line; len: number }[] = [];
  private t = 0;
  private on = false;
  private step = -1;
  /** Who is speaking now, so their model can move its mouth too. */
  talking: CastId | null = null;

  constructor(host: HTMLElement, studio: Studio) {
    this.studio = studio;
    this.face.width = this.face.height = 220;
    this.root.append(this.face, el('div', '', '', this.who, this.role, this.words));
    this.root.setAttribute('role', 'status');
    host.append(this.root);
  }

  say(id: RadioId): void {
    // Chatter that has waited too long is no longer about what is happening.
    if (this.queue.length > 3) this.queue.length = 1;
    (RADIO[id] as Line[]).forEach((line, i) => this.queue.push({ id: radioLine(id, i), line, len: lineTime(radioLine(id, i), line.text) }));
  }
  clear(): void {
    if (this.on) hush();
    this.queue = [];
    this.on = false;
    this.talking = null;
    this.root.classList.remove('on');
  }

  update(dt: number): void {
    const now = this.queue[0];
    if (!now) return;
    if (!this.on) {
      this.on = true;
      this.t = -0.18;
      this.step = -1;
      if (!this.root.classList.contains('on')) sfx('radio_open', 0.5);
      const c = castOf(now.line.who);
      this.who.textContent = c.name;
      this.role.textContent = c.role;
      this.words.textContent = now.line.text;
      this.talking = now.line.who;
      this.root.classList.add('on');
      speak(now.id);
    }
    this.t += dt;
    const step = Math.floor(this.t * FPS);
    if (step !== this.step) {
      this.step = step;
      const mood = flap(this.t, now.len) > 0.62 ? 'talk' : flap(this.t, now.len) > 0.25 ? 'oh' : blinkAt(this.t, now.line.text.length) ? 'shut' : 'open';
      this.studio.caller(this.face.getContext('2d')!, 220, now.line.who, mood, this.t);
    }
    if (this.t < now.len + 0.35) return;
    this.queue.shift();
    this.on = false;
    this.talking = null;
    if (this.queue.length) return;
    this.root.classList.remove('on');
    sfx('radio_close', 0.35);
  }
}
