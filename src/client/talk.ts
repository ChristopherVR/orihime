import { hasNews } from '../sim/errands.ts';
import { inside } from '../sim/zone.ts';
import { STAGES } from '../sim/stages.ts';
import { crewSpots, TALK_RANGE } from '../sim/world.ts';
import { castOf, type CastId } from '../story/cast.ts';
import type { Line } from '../story/scenes.ts';
import { talkOf, type TalkId } from '../story/talks.ts';
import { talkLine } from '../story/voice.ts';
import { hush, sfx, speak, voiceTime } from './audio.ts';
import { blinkAt, flap, lineTime } from './cinema.ts';
import { button, el, glyph } from './dom.ts';
import { keyFor } from './bindings.ts';
import type { Device } from './input.ts';
import type { View } from './session.ts';
import { saveText, loadText } from './save.ts';
import type { Renderer } from './renderer.ts';
import { Keepsake } from './three/keepsakes.ts';
import { developing, PaintedPortrait, warmCel, warmPortrait, type Expression } from './portraits.ts';
import { keyFor as actingKey } from './takes.ts';
import { jawAt, lipAt } from './visemes.ts';
import { Conversation } from './three/conversation.ts';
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

const inspect = { wall: 'The roll of honour', wings: 'Under the canopies', window: 'The observation port', board: 'The notice board' };
const tool = (name: string, path: string, run: () => void) => {
  const b = button('', 'talk-tool', run);
  b.setAttribute('aria-label',name);
  b.title=name;
  b.append(glyph(path),el('span','',name));
  return b;
};

/** A conversation aboard. Lines, answers and branches all use the same cue clock. */
export class Talk {
  private readonly root = el('aside', 'talk');
  private readonly face = el('canvas');
  private readonly picture = new PaintedPortrait();
  private readonly focus = el('div','seat','',this.picture.sheet);
  private readonly deck = el('span','place');
  private readonly who = el('h2');
  private readonly role = el('small');
  private readonly words = el('p');
  private readonly foot = el('footer');
  private readonly line = el('i');
  private readonly count = el('strong');
  private readonly replay = tool('Replay','M4 6v6h6M4 12a8 8 0 1 1 2.35 5.65',()=>this.repeat());
  private readonly auto = tool('Auto','M3 5v14l8-7z M13 5v14l8-7z',()=>this.toggleAuto());
  private readonly studio: Studio;
  private quarters?: Conversation;
  private display?: Keepsake;
  private full = false;
  private timer = 0;
  private level = 0;
  private voice='';
  private readonly expression:Expression={};
  /** Heard to the end. The server decides what comes of it. */
  onDone: (pid: number, id: TalkId, pick: number) => void = () => {};
  onOpen: () => void = () => {};
  private id: TalkId | null = null;
  private device: Device = 'keys';
  private at = 0;
  private pick = -1;
  private asking = false;
  private choice = 0;
  private t = 0;
  private len = 0;
  private tilt = 0;
  private playThrough = loadText('dialogue-auto')==='yes';
  pid = 0;
  /** Who is speaking now, so their model moves its mouth too. */
  talking: CastId | null = null;

  constructor(host: HTMLElement, studio: Studio) {
    this.studio = studio;
    this.face.width = this.face.height = 420;
    const close = tool('Leave','M5 5l14 14M5 19L19 5',()=>this.close());
    close.title='Leave conversation (Esc)';
    const location = el('div','location','',glyph('M12 2v20M2 12h20M12 4l4 8-4 8-4-8z'),this.deck);
    const text = el('section','lines','',el('header','','',this.role,this.who),
      el('div','cue','',el('span','','',this.line),this.count),this.words,this.foot);
    this.root.append(this.focus, location, this.face, text, el('nav','','',this.replay, this.auto, close));
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Conversation');
    text.setAttribute('aria-live', 'polite');
    this.root.hidden = true;
    this.root.addEventListener('pointerdown', e=>e.stopPropagation());
    this.root.addEventListener('click', e=>{
      const b = (e.target as Element).closest('button');
      if (b) { if(e.detail) b.blur(); return; }
      if (this.id && !this.asking) this.next();
    });
    host.append(this.root);
  }
  get isOpen(): boolean {
    return this.id !== null;
  }

  open(id: TalkId, pid: number, device: Device): void {
    this.close();
    this.onOpen();
    [this.id, this.pid, this.device, this.at, this.pick, this.tilt, this.timer] = [id, pid, device, 0, -1, 0, 0];
    const t=talkOf(id);
    if(!t.look) for(const line of t.lines) {
      warmPortrait(line.who);
      const key=line.how?.feel==='sad' && actingKey(line.who,'sad',false);
      if(key)warmCel(key);
    }
    this.root.classList.toggle('look', !!t.look);
    this.root.classList.remove('solo');
    this.root.hidden = false;
    this.auto.setAttribute('aria-pressed',String(this.playThrough));
    this.replay.title = device.startsWith('pad') ? 'Replay (X)' : 'Replay line';
    this.auto.title = device.startsWith('pad') ? 'Auto advance (RB)' : 'Automatically advance until the next reply';
    this.say();
  }
  /** Walking off in the middle leaves the conversation available. */
  close(): void {
    if (!this.isOpen) return;
    this.id = this.talking = null;
    this.root.hidden = true;
    this.drop();
    hush();
  }
  private drop() {
    this.picture.hide();
    this.display?.dispose();
    this.display=undefined;
    this.quarters?.dispose();
    this.quarters = undefined;
    this.full = false;
  }
  private get lines(): Line[] {
    const t = talkOf(this.id!);
    return this.pick < 0 ? t.lines : t.ask![this.pick]!.lines;
  }
  private get current() { return this.lines[this.at]!; }

  repeat() {
    if (!this.id) return;
    const voice = this.voice = talkLine(this.id, this.at, this.pick);
    // Keep the conversation lighting and everyday clothes. The private
    // moments about the lost crew share the quiet reaction drawings.
    const key=this.current.how?.feel==='sad'?actingKey(this.current.who,'sad',false):undefined;
    this.expression.key=key;
    if(key)warmCel(key);
    this.expression.lip=0;
    this.t = this.level = 0;
    this.len = lineTime(voice, this.current.text);
    this.talking = this.current.who;
    speak(voice);
  }
  toggleAuto() {
    this.playThrough = !this.playThrough;
    saveText('dialogue-auto', this.playThrough ? 'yes' : 'no');
    this.auto.setAttribute('aria-pressed',String(this.playThrough));
    if (this.playThrough && this.t>=this.len) this.t=this.len;
    sfx('ui_move',.38);
  }
  private say(): void {
    const line = this.current;
    const c = castOf(line.who), t=talkOf(this.id!);
    this.asking = false;
    this.root.classList.remove('asking');
    this.role.textContent = t.look ? 'Aboard Orihime' : c.role;
    this.who.textContent = t.look ? inspect[t.look] : c.name;
    this.words.textContent = line.text;
    const lead = this.pick >= 0 ? t.lines.length : 0;
    const next = this.pick < 0 && t.ask;
    const end = this.at === this.lines.length - 1;
    this.count.textContent = `${String(lead+this.at+1).padStart(2,'0')}  /  ${String(lead+this.lines.length).padStart(2,'0')}`;
    const onward = button('','on',()=>this.next());
    const key = this.device.startsWith('pad') ? 'A' : keyFor(this.device, 'interact');
    if (this.device!=='touch') onward.append(el('kbd','',key));
    onward.append(end ? next ? 'Reply' : 'Finish' : 'Continue',glyph('M4 12h15m-6-6 6 6-6 6'));
    this.foot.replaceChildren(onward);
    this.repeat();
  }
  private ask(): void {
    this.asking = true;
    this.root.classList.add('asking');
    this.talking = null;
    this.t=this.len;
    hush();
    this.foot.replaceChildren(...talkOf(this.id!).ask!.map((a, i) => {
      const b = button('', 'reply', () => this.answer(i));
      b.append(glyph('M4 5v10h15m-5-5 5 5-5 5'),el('span','',a.say));
      b.addEventListener('pointerenter', () => this.lean(i));
      b.addEventListener('focus',()=>this.lean(i));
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
    if (this.t < 0.25 || this.asking || !this.id) return;
    if (this.at+1 < this.lines.length) { this.at++; return this.say(); }
    if (this.pick < 0 && talkOf(this.id).ask) return this.ask();
    const [pid, id, pick] = [this.pid, this.id, Math.max(0, this.pick)];
    this.close();
    this.onDone(pid, id, pick);
  }

  move(dir: number) {
    if (!this.asking) return;
    this.lean((this.choice + dir + this.foot.childElementCount) % this.foot.childElementCount);
    sfx('ui_move', 0.4);
  }
  press(use: boolean, back: boolean, my: number): void {
    if (!this.isOpen) return;
    if (back) return this.close();
    const tilt = Math.abs(my) > 0.5 ? Math.sign(my) : 0;
    if (tilt && tilt !== this.tilt) this.move(tilt);
    this.tilt = tilt;
    if (use) this.asking ? this.answer(this.choice) : this.next();
  }
  key(e: KeyboardEvent, single: boolean) {
    if (e.code === 'Escape') return this.close();
    if (this.device!=='keys' && !single) return;
    if ((e.target as Element)?.closest?.('.talk button') && (e.code==='Enter'||e.code==='Space')) return;
    if (e.code==='Enter'||e.code==='Space') {
      e.preventDefault();
      this.press(true,false,0);
    } else if (single && this.device==='keys') {
      if (e.code==='ArrowDown') this.move(1);
      if (e.code==='ArrowUp') this.move(-1);
    }
  }

  update(dt: number, view: View, single: boolean) {
    if (!this.id) return;
    const stage=STAGES[view.stage];
    if (view.scene || stage.mode !== 'hub' || !view.players.some((p) => p.id === this.pid)) return this.close();
    const full=single;
    if (this.full!==full) {
      this.drop();
      this.full=full;
      this.root.classList.toggle('solo',full);
    }
    this.timer+=dt;
    this.t+=dt;
    if (this.t > this.len) this.talking = null;
    if (!this.asking && this.playThrough && this.t >= this.len+.72) {
      this.next();
      if (!this.id) return;
    }
    this.line.style.transform = `scaleX(${Math.min(1,this.t/this.len)})`;
    const line = this.current;
    if (line.who === 'narrator') return;
    this.expression.lip = this.talking ? lipAt(this.voice,voiceTime(this.t)) : 0;
    this.expression.shut = blinkAt(this.timer,line.text.length);
    this.level = jawAt(this.expression.lip,this.talking ? flap(this.t, this.len) : 0);
    if (!this.full) this.studio.broadcast(this.face, line.who, this.level > 0.62 ? 'talk' : this.level > 0.25 ? 'oh' : blinkAt(this.timer, line.text.length) ? 'shut' : 'open', this.timer,this.expression);
  }

  draw(renderer: Renderer, view: View, dt: number): boolean {
    if (!this.full || !this.id) return false;
    const stage=STAGES[view.stage], line=this.current;
    const look=talkOf(this.id).look;
    const spot=stage.spots?.find(v=>look ? v.look === look : v.kind==='crew' && v.who===line.who);
    if (!spot) return false;
    if (!this.quarters && !this.display) this.deck.textContent =
      stage.areas?.find(a=>inside(a.shape,spot.x,spot.y,0))?.name ?? 'Orihime';
    if (look) {
      this.display ??= new Keepsake(look,this.id==='wall2');
      this.display.draw(renderer.screen,dt,this.timer,this.focus.getBoundingClientRect());
      return true;
    }
    const blink=blinkAt(this.timer,line.text.length);
    const paper=this.picture.show(line.who,blink,this.level,this.expression);
    this.quarters ??= new Conversation(renderer.screen,renderer.scene,line.who,spot.x,spot.y);
    this.quarters.draw(renderer.screen, {
      k:1-Math.exp(-this.timer*.13), t:this.timer, delivery: Math.min(1,this.t/this.len),
      speaker:line.who, feel:line.how?.feel ?? 'calm', mouth:this.level, blink,
    },dt,this.asking,this.focus.getBoundingClientRect(),paper || developing(line.who));
    return true;
  }
}
