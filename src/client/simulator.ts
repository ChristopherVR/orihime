import { Trial, CHAIN_TICKS } from '../sim/drills.ts';
import { HEROES } from '../sim/items.ts';
import { elapsed, SIGNALS } from '../sim/rescue.ts';
import { TICK_RATE } from '../sim/types.ts';
import { awards, best, clockTime, insignia, points, record, type Entry } from './academy.ts';
import { sfx } from './audio.ts';
import { keyFor, type Device } from './bindings.ts';
import { button, el, glyph } from './dom.ts';
import { focusFirst, moveFocus, pressFocused } from './focus.ts';
import type { padEdges } from './input.ts';
import type { View } from './session.ts';

const actions = {
  strike: ['attack','Melee'], dawn: ['special','Dawn Cannon'], ram: ['dodge','Ram'],
  stomp: ['dodge','Jump'], torpedo: ['heavy','Torpedo'],
} as const;

const write = (n: HTMLElement, s: string) => { if (n.textContent !== s) n.textContent = s; };
const stat = (label: string, value: string) => el('div','run-stat','',el('span','',label),el('strong','',value));
type Command = 'retry' | 'courses' | 'leave';

/** Runs on the same clock as the local Session. Hold simulation during the
 * stage fade, ready cue, pause and readback, including on slower phones. */
export class Simulator {
  readonly trial: Trial;
  private readonly entry: Entry;
  private readonly act: (command:Command)=>void;
  private readonly root = el('div','practice');
  private readonly sheet = el('section','readback');
  private readonly wave = el('strong');
  private readonly time = el('time');
  private readonly score = el('strong');
  private readonly chain = el('span','multiplier');
  private readonly pilot = el('span','winch-goal');
  private readonly move = el('b');
  private readonly skill = el('span','practice-goal');
  private readonly banner = el('div','run-cue','',el('small'),el('strong'));
  private readonly pauseButton: HTMLButtonElement;
  private readonly hud: HTMLElement;
  private readonly goalKey: string;
  private ready = 1.9;
  private cue = '';
  private hold = .5;
  private paused = false;
  private finished = false;
  private improved = false;
  private saved = false;

  constructor(hud: HTMLElement, entry:Entry, device:Device, act:(command:Command)=>void) {
    this.hud = hud;
    this.entry = entry;
    this.act = act;
    const c = entry.course;
    this.trial = new Trial(c);
    if ('boss' in c) {
      this.root.classList.add('boss-run');
      this.goalKey=c.boss==='leviathan'?'Spare the Choir':`Win in ${c.par}s`;
      this.skill.append(insignia(3),el('span','',c.boss==='leviathan'?'Mercy':'Time'),this.move);
      this.hold=c.boss==='leviathan'?1.8:.85;
    } else {
      const [action,label]=actions[c.goal];
      const key=keyFor(device,action);
      this.goalKey=device==='touch'?label:key+' · '+label;
      this.skill.append(el('kbd','',device==='touch'?'':key),el('span','',label),this.move);
    }
    this.pauseButton = button('','pause-drill',()=>this.pause());
    this.pauseButton.ariaLabel = 'Pause simulator';
    this.pauseButton.title = 'Pause simulator';
    this.pauseButton.append(glyph('M8 5v14 M16 5v14'));
    const main = el('div','run-score','',this.chain,this.score,el('small','','pts'));
    this.root.append(el('div','run-clock','',this.pauseButton,this.wave,this.time),main,
      el('div','run-goals','',this.pilot,this.skill),this.banner,this.sheet);
    this.sheet.hidden = this.banner.hidden = true;
    this.sheet.setAttribute('aria-label','Simulator');
    this.sheet.setAttribute('role','dialog');
    this.sheet.setAttribute('aria-modal','true');
    this.hud.classList.add('training-run');
    this.hud.classList.toggle('boss-training','boss' in c);
    document.body.append(this.root);
  }
  get frozen() { return this.ready > 0 || this.paused || !!this.trial.outcome; }
  get animate() { return !this.paused && !this.finished; }
  get covered() { return this.paused || this.finished; }
  dispose() {
    this.hud.classList.remove('training-run','boss-training');
    this.root.remove();
  }

  pause() {
    if (this.trial.outcome) return;
    this.paused = !this.paused;
    if (this.paused) this.showSheet();
    else {
      this.sheet.replaceChildren();
      this.sheet.hidden = true;
      this.root.classList.remove('covered');
      this.pauseButton.disabled = false;
    }
  }

  key(e: KeyboardEvent) {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (this.finished) this.act('courses');
      else this.pause();
      return;
    }
    if (!this.covered) {
      if (e.code === 'Tab') e.preventDefault();
      return;
    }
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Tab') {
      e.preventDefault();
      moveFocus(this.sheet, e.code === 'ArrowUp' || e.shiftKey ? 'up' : 'down');
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      if (this.sheet.contains(document.activeElement)) pressFocused();
      else focusFirst(this.sheet);
    }
  }

  pad(e: ReturnType<typeof padEdges>) {
    if (!this.covered) {
      if (e.menu) this.pause();
      return;
    }
    if (e.menu || e.back) {
      if (this.finished) this.act('courses');
      else this.pause();
    } else if (e.up || e.down) moveFocus(this.sheet,e.up ? 'up' : 'down');
    else if (e.ok) pressFocused();
  }

  private call(label = '', title = '') {
    const cue = label+title;
    if (cue === this.cue) return;
    this.cue = cue;
    this.banner.hidden = !cue;
    this.banner.classList.toggle('callout', !this.ready);
    if (!cue) return;
    this.banner.replaceChildren(el('small','',label),el('strong','',title));
    sfx('ui_move',.42);
  }

  update(view: View,dt:number,entering:boolean) {
    if (this.covered) return;
    const t = this.trial;
    const c = t.course;
    this.root.classList.toggle('entering',entering);
    if (entering) return;
    if (this.ready > 0) {
      this.ready = Math.max(0,this.ready-dt);
      this.call(c.station + '  /  ' + c.title, this.ready > .88 ? 'Ready' : 'Stand by');
      if (this.ready === 0) sfx('ui_ok',.7);
    } else if (t.breather) this.call('Wave '+(t.wave+1)+' clear','Recharging');
    else if (t.ticks < 50) this.call('boss' in c?c.title:'Wave 1','Engage');
    else this.call();
    write(this.wave,'boss' in c?'Duel':`Wave ${t.wave+1} / 3`);
    write(this.time,elapsed(Math.ceil(t.left/TICK_RATE)*TICK_RATE));
    this.time.classList.toggle('urgent',t.left <= 15*TICK_RATE);
    write(this.score,points(t.score));
    this.chain.hidden = !t.chain;
    if (t.chain) {
      write(this.chain,`×${Math.min(5,t.chain)}`);
      this.chain.style.setProperty('--remaining', String(t.chainLeft / CHAIN_TICKS));
    }
    if ('boss' in c) {
      const choir=c.boss==='leviathan';
      const remaining=Math.max(0,Math.ceil(c.par-t.ticks/TICK_RATE));
      write(this.move,choir?t.spared?'✓':'':t.outcome==='clear'&&t.skilled?'✓':remaining?remaining+'s':'—');
      this.skill.classList.toggle('met',t.skilled && !!t.outcome);
      this.pilot.classList.toggle('met',t.silver);
      write(this.pilot,`HP ${Math.floor(t.health*100)}%`);
    } else {
      write(this.move,t.skilled ? '✓' : t.hits+'/'+c.quota);
      this.skill.classList.toggle('met',t.skilled);
      const left = view.sortie.calls[0]?.left;
      const gone = !t.saves && left === 0;
      this.pilot.classList.toggle('met',!!t.saves);
      this.pilot.classList.toggle('lost',gone);
      const seconds = Math.ceil((left ?? 0) / TICK_RATE);
      write(this.pilot,t.saves ? 'Pilot aboard ✓' : gone ? 'Signal lost' :
        !seconds || seconds > SIGNALS[c.stage][0].seconds ? 'Find pilot' : 'Winch · '+seconds+'s');
    }
    if (!t.outcome) return;
    if (!this.saved) {
      this.saved = true;
      this.improved = record(this.entry,t);
    }
    this.hold -= dt;
    if (this.hold <= 0) {
      this.finished = true;
      this.showSheet();
      sfx(t.medal ? 'order' : 'signal_lost',.7);
    }
  }

  private showSheet() {
    const t = this.trial;
    const c = t.course;
    const pb = best(this.entry);
    const h = HEROES[this.entry.hero];
    const name = this.paused ? 'Paused' : t.outcome === 'expired' ? 'Time up' : t.outcome === 'down' ? 'Defeated' : awards[t.medal]!;
    const heading = el('h2','',name);
    if (t.medal) heading.prepend(insignia(t.medal));
    const summary = el('div','run-total','',el('strong','',points(t.score)),el('span','','Points'),
      el('b','', this.improved ? 'Personal best' : pb ? 'Best  '+points(pb.score) : ''));
    const ledger = el('div','run-ledger','',
      stat('Combat',points(t.combat)),stat('boss' in c?'HP 50%+':'Pilot',t.silverBonus?'+1,000':'—'),
      stat('boss' in c?c.boss==='leviathan'?'Song':'Pace':'Technique',t.goldBonus?'+750':'—'),stat('Time + health',t.medal ? '+'+points(t.timeBonus+t.condition) : '—'));
    const tip = 'boss' in c ? c.advice : this.paused ? 'Chain kills within four seconds. Timed defenses keep the chain going.' :
      !t.saves ? 'Stay inside the cyan ring to winch the pilot before the last kill.' :
      !t.skilled ? c.brief : 'A faster finish and more health earn extra points.';
    const info = el('div','run-info','',
      el('span','academy-line','Simulator   /   '+h.name+'   /   '+c.title),
      heading, summary, ledger,
      el('div','run-stats','',stat('Time',clockTime(t.ticks)),stat('Kills',String(t.kills)),
        'boss' in c?stat('Health',Math.floor(t.health*100)+'%'):stat('Best chain',String(t.longest)),stat('Defenses',String(t.defenses))));
    const options = el('nav','run-options');
    if (this.paused) options.append(button('Resume','main resume-drill',()=>this.pause()));
    options.append(button('Retry', this.paused ? 'retry' : 'main retry',()=>this.act('retry')),
      button('Change course','select-drill',()=>this.act('courses')), button('Return to title','to-title',()=>this.act('leave')));
    (options.firstElementChild as HTMLButtonElement).dataset.first = '';
    this.root.classList.add('covered');
    this.pauseButton.disabled = true;
    this.sheet.hidden = false;
    this.sheet.replaceChildren(el('article','run-panel','',info,el('div','run-tip','',
      el('b','',this.goalKey+('boss' in c?'   /   HP 50%+':'   /   '+t.hits+' of '+c.quota)),el('p','',tip)),options));
    focusFirst(this.sheet);
  }
}
