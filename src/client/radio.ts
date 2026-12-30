import { STAGES, type StageId } from '../sim/stages.ts';
import { castOf, type CastId } from '../story/cast.ts';
import { RADIO, RADIO_LEAD, RADIO_TAIL, radioCaption, yieldToAlarm, type RadioId } from '../story/radio.ts';
import { sceneOf, type Line } from '../story/scenes.ts';
import { radioLine } from '../story/voice.ts';
import { hush, sfx, speak, voiceTime } from './audio.ts';
import { blinkAt, flap, lineTime } from './cinema.ts';
import { keyFor } from './takes.ts';
import { warmCel } from './portraits.ts';
import { jawAt, lipAt } from './visemes.ts';
import { el } from './dom.ts';
import type { Studio } from './three/studio.ts';

/** Everyone who calls in during a mission. */
export function callersOn(stage: StageId): CastId[] {
  const s = STAGES[stage];
  const ids = [s.hello, ...s.rooms.flatMap((r) => [
    r.radio, r.retry, ...(r.calls ?? []), r.scene && sceneOf(r.scene).resume, ...(r.after ? (typeof r.after === 'string' ? [r.after] : r.after).map(id => sceneOf(id).resume) : []),
  ]), ...(stage==='harbor'?['rescueTug']:[]), s.bye].filter((id) => !!id) as RadioId[];
  return ids.flatMap((id) => (RADIO[id] as Line[]).map((l) => l.who));
}

function angle(clip:string,line:Line) {
  return keyFor(line.who,line.how?.feel??'calm',clip.startsWith('r-saturn'));
}

/** Voices over the radio during play: a talking portrait, a subtitle, one speaker at a time. */
export class Radio {
  private readonly root = el('aside', 'radio');
  private readonly face = el('canvas');
  private readonly who = el('b');
  private readonly role = el('small');
  private readonly words = el('p');
  private readonly studio: Studio;
  private queue: { id: string; line: Line; len: number; call: RadioId; interrupted?: boolean }[] = [];
  private t = 0;
  private on = false;
  /** Who is speaking now, so their model can move its mouth too. */
  talking: CastId | null = null;
  private level=0;

  /** Same pre-roll, release and measured mouth motion as the radio portrait. */
  get commandCall(){
    const line=this.queue[0];
    if(!line||this.talking!=='maro')return null;
    return {t:this.t,len:line.len,lead:RADIO_LEAD,tail:RADIO_TAIL,level:this.level};
  }

  constructor(host: HTMLElement, studio: Studio) {
    this.studio = studio;
    this.face.width = this.face.height = 220;
    this.root.append(this.face, el('div', '', '', this.who, this.role, this.words));
    this.root.setAttribute('role', 'status');
    host.append(this.root);
  }

  say(id: RadioId): void {
    if (id === 'forgeAlarm') {
      this.queue = this.queue.filter((entry,i) => {
        if (entry.call !== 'forgeQuiet' && entry.call !== 'forgeStart') return true;
        if (i || !this.on) return false;
        entry.interrupted = true;
        return true;
      });
    }
    // Chatter that has waited too long is no longer about what is happening.
    if (this.queue.length > 3) this.queue.length = 1;
    (RADIO[id] as Line[]).forEach((line,i)=>{
      const clip=radioLine(id,i);
      const key=angle(clip,line);
      if(key)warmCel(key);
      this.queue.push({id:clip,line,call:id,len:lineTime(clip,line.text)});
    });
  }
  clear(): void {
    if (this.on) hush();
    this.queue = [];
    this.on = false;
    this.talking = null;
    this.root.classList.remove('on');
  }

  /** Yield the voice bus while the player is speaking to someone in person. */
  suspend(): void {
    if (!this.on) return;
    if (this.queue[0]!.interrupted || this.t >= this.queue[0]!.len-.32) this.queue.shift();
    this.on = false;
    this.talking = null;
    this.root.classList.remove('on');
    hush();
  }

  update(dt: number): void {
    const now = this.queue[0];
    if (!now) return;
    if (!this.on) {
      this.on = true;
      this.t = -RADIO_LEAD;
      if (!this.root.classList.contains('on')) sfx('radio_open', 0.5);
      const c = castOf(now.line.who);
      this.who.textContent = c.name;
      this.role.textContent = c.role;
      this.talking = now.line.who;
      this.root.classList.add('on');
      speak(now.id);
    }
    this.t += dt;
    const time = voiceTime(Math.max(0,this.t));
    if (now.interrupted && yieldToAlarm(now.id,time)) {
      this.queue.shift();
      this.on = false;
      this.talking = null;
      hush();
      return;
    }
    const caption = radioCaption(now.id,now.line.text,time);
    if (this.words.textContent !== caption) this.words.textContent = caption;
    const lip=lipAt(now.id,time);
    const open=jawAt(lip,flap(this.t,now.len));
    this.level=open;
    const shut=blinkAt(this.t,now.line.text.length);
    const mood = open > .62 ? 'talk' : open > .25 ? 'oh' : shut ? 'shut' : 'open';
    this.studio.broadcast(this.face,now.line.who,mood,this.t,{shut,lip,key:angle(now.id,now.line)});
    if (this.t < now.len + RADIO_TAIL) return;
    this.queue.shift();
    this.on = false;
    this.talking = null;
    if (this.queue.length) return;
    this.root.classList.remove('on');
    sfx('radio_close', 0.35);
  }
}
