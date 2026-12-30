import { ENTRANCES } from '../story/entrances.ts';
import { ACTS, finale } from '../story/acts.ts';
import { salute } from './salutes.ts';
import { PaintedPortrait, warmCel } from './portraits.ts';
import { PRINTS, planRank } from '../sim/plans.ts';
import { HEROES, baseOf } from '../sim/items.ts';
import { ORDER_IDS, ORDERS, ORDER_TICKS, SIGNALS, elapsed, rescuedCount } from '../sim/rescue.ts';
import { STAGES } from '../sim/stages.ts';
import { TICK_RATE, type HeroId, type Player } from '../sim/types.ts';
import { sfx } from './audio.ts';
import { el, glyph } from './dom.ts';
import { setUiOpen } from './input.ts';
import { calm } from './presentation.ts';
import type { Session, View } from './session.ts';
import { cosmos, saturn } from './three/orbit.ts';
import { capsule } from './three/petrel.ts';
import type { Screen } from './three/screen.ts';
import { FilmSet } from './three/stages.ts';

const badges = {
  reserve: 'M8 3h8v5h5v8h-5v5H8v-5H3V8h5z',
  salvo: 'M2 14l10-9 10 9M5 19l7-6 7 6',
  surge: 'M14 2L4 14h7l-1 8 10-13h-7z',
};
const star = () => glyph('M12 1l2.8 8.2L23 12l-8.2 2.8L12 23l-2.8-8.2L1 12l8.2-2.8z');
const number = (n: number, what: string) => el('span', '', n===1 && what.endsWith('s') ? what.slice(0,-1) : what, el('strong', '', String(n)));

function returnFlight(view: View) {
  const set = new FilmSet();
  set.light('#fff3db', 2.32, '#c3d7ff', '#bd849c', 1.38, [-.68,.51,.85], { rim:'#8cdeff', shade:'#171b4b', warm:'#ffd39e', reach:200 });
  set.lights.sun.castShadow = false;
  if (view.stage === 'saturn') saturn(set, { x:.72, y:.42, r:.51, tilt:-.23, open:.18, light:-.76, full:.12 });
  else cosmos(set, view.stage === 'mars' ? 'fire' : view.stage === 'harbor' ? 'blue' : 'orchid');
  const saved = rescuedCount(view.sortie.signals);
  for (let i = 0; i < saved; i++) {
    const buoy = set.make('petrel', capsule, -37+i*8, 113, -72-i*26, -1.2, .10);
    buoy.rotation.z = -.42+i*.7;
    set.tick(({ t }) => {
      buoy.position.x = (innerHeight>innerWidth ? -31 : -37)+i*8;
      buoy.position.y = 114+i*8+Math.sin(t*.76+i*1.2)*1.3;
      buoy.rotation.y = -1.1+.37*Math.sin(t*.45+i);
    });
  }
  return set;
}

/** Every local seat signs exactly once, in seat order on a shared display.
 * The server counts the ballots, including votes cast on other screens. */
export class RollCall {
  private readonly root = el('section', 'roll-call');
  private readonly screen: Screen;
  private readonly portrait=new PaintedPortrait();
  private readonly drawing=el('p','earned-plan');
  private hero:HeroId='kaito';
  private readonly score = el('div', 'citations');
  private readonly totals = el('div', 'manifest');
  private readonly name = el('span');
  private readonly status = el('span', 'countdown');
  private readonly voters = el('span', 'voters');
  private readonly choices = ORDER_IDS.map((id, i) => {
    const o = ORDERS[id];
    const b = el('button','order','', glyph(badges[id]), el('b','',o.name), el('span','',o.effect), el('small'));
    b.type = 'button';
    b.onclick = () => this.select(i);
    return b;
  });
  private readonly accept = el('button', 'continue');
  private readonly heading = el('header');
  private readonly issued = new Set<number>();
  private set: FilmSet | null = null;
  private who: Player | null = null;
  private current = 0;
  private time = 0;
  private session: Session | null = null;
  private caption = '';
  private aspect = 0;

  constructor(host: HTMLElement, screen: Screen) {
    this.screen = screen;
    this.accept.type = 'button';
    this.accept.onclick = () => this.confirm();
    this.status.setAttribute('role','timer');
    const line = el('div', 'sign-off', '', this.accept, this.voters, this.status);
    const orders = el('section','directives','',
      el('h3','', 'Next mission', this.name), el('div','ballot','', ...this.choices), line);
    this.root.setAttribute('aria-label','Mission report');
    this.root.append(el('div','return-portrait','',this.portrait.sheet),el('div','report-body','',this.heading,this.score,this.totals,this.drawing,orders));
    this.root.hidden = true;
    host.append(this.root);
  }

  get playing() { return !!this.session; }

  play(v: View, s: Session) {
    const stage = STAGES[v.stage], { signals, losses, ticks, result } = v.sortie;
    const found = rescuedCount(signals);
    this.session = s;
    this.root.classList.toggle('chapter-return',!!s.chapter);
    setUiOpen(true);
    this.time = 0;
    this.root.hidden = false;
    this.root.scrollTop=0;
    this.hero=v.players[0]?.hero??'kaito';
    for (const p of v.players) warmCel(salute[p.hero]);
    this.drawing.replaceChildren();
    if (s.chapter) {
      this.drawing.append(el('span','','Chapter complete'),el('b','','Your voyage is unchanged.'));
    } else if(result?.recovered && v.stage!=='orihime') {
      const plans=PRINTS[v.stage];
      const tuned=planRank(v.campaign,v.stage)===2;
      this.drawing.append(glyph('M3 8l9-5 9 5-9 5ZM3 12l9 5 9-5M3 16l9 5 9-5'),el('span','',tuned?'Workshop · Tuning unlocked':'Workshop · New plan'),el('b','',baseOf(plans.base).name));
    }
    const opening = v.campaign.pendingAct;
    this.caption = opening && v.scene!.queue.includes(opening)
      ? ENTRANCES[opening].act.label : STAGES[v.scene!.next ?? 'orihime'].title;
    const finished = !s.chapter && ACTS.find(act => finale(act) === v.stage);
    const resultLabel = finished ? finished.label + ' complete'
      : v.stage === 'choir' ? v.sortie.choirSpared ? 'The Choir answered' : 'The Choir fell silent'
      : 'Mission clear';
    this.heading.replaceChildren(
      el('div','logline',resultLabel, el('i'), el('span','',elapsed(ticks)), ...(!s.chapter && result?.record ? [el('b','','New best')] : [])),
      el('h2','', stage.title),
    );
    const achievement = (label: string, on: boolean) => el('span',on ? 'won' : '', '', star(), el('span','',label));
    this.score.replaceChildren(achievement('Cleared',true), achievement('No crew wipe', !losses), achievement(`${found}/2 rescued`,found === 2));
    if (s.chapter==='duel') {
      this.score.lastElementChild!.remove();
      this.score.title='';
    } else if (v.stage !== 'orihime') this.score.title = SIGNALS[v.stage].map((p,i) => p.name + (signals & (1<<i) ? ' • Aboard' : ' • Missing')).join('\n');
    this.select(0, false);
    this.updateSeat(v,s);
  }

  stop() {
    if (!this.playing) return;
    this.root.hidden = true;
    this.set?.dispose();
    this.session = this.set = this.who = null;
    this.issued.clear();
    setUiOpen(false);
  }

  private select(index: number, sound = true) {
    if (sound && this.current !== index) sfx('ui_move',.42);
    this.current = index;
    this.choices.forEach((b,i) => b.setAttribute('aria-pressed',String(i===index)));
  }
  move(n: number) {
    if (!this.who || this.session?.chapter) return;
    this.select((this.current+n+ORDER_IDS.length)%ORDER_IDS.length);
    if (document.activeElement instanceof HTMLButtonElement && this.choices.includes(document.activeElement)) this.choices[this.current]!.focus();
  }
  confirm() {
    if (!this.who || !this.session || this.time < .25 || this.issued.has(this.who.id)) return;
    if (this.session.chapter) {
      for (const seat of this.session.locals) {
        this.session.act(seat.pid,{a:'ready',scene:'rollCall'});
        this.issued.add(seat.pid);
      }
      return;
    }
    this.issued.add(this.who.id);
    sfx('order',.77);
    this.session.act(this.who.id, { a:'ready', scene:'rollCall', order:ORDER_IDS[this.current]! });
  }
  key(e: KeyboardEvent) {
    if (['ArrowLeft','KeyA','ArrowUp','KeyW'].includes(e.code)) this.move(-1);
    else if (['ArrowRight','KeyD','ArrowDown','KeyS'].includes(e.code)) this.move(1);
    else if (['Space','Enter','NumpadEnter','Escape'].includes(e.code)) {
      if (e.target instanceof HTMLButtonElement && this.choices.includes(e.target) && e.target !== this.choices[this.current] && e.code !== 'Escape') {
        this.select(this.choices.indexOf(e.target));
        this.accept.focus();
      } else this.confirm();
    } else return;
    e.preventDefault();
  }

  private updateSeat(v: View, s: Session) {
    const ready = v.scene!.ready;
    const seats = s.locals.map(l => v.players.find(p => p.id === l.pid)).filter(p => !!p && !ready.includes(p.id) && !this.issued.has(p.id));
    const p = seats[0];
    if (p && this.who?.id !== p.id) {
      this.hero=p.hero;
      this.set ??= returnFlight(v);
      this.aspect = 0;
      const totals = v.sortie.earned[p.id];
      this.totals.replaceChildren(number(totals?.scrap ?? 0,'Scrap'), number(totals?.cores ?? 0,'Cores'), number(totals?.finds ?? 0,'Finds'));
      this.name.textContent = (v.players.length > 1 ? `P${p.slot+1} · ${HEROES[p.hero].name} · Vote for one order` : 'Choose one order');
      this.accept.replaceChildren(el('span','',s.chapter ? 'Return to chapter' : seats.length>1 ? 'Lock in vote' : 'Continue to '+this.caption), glyph('M3 12h18M14 5l7 7-7 7'));
      this.accept.disabled = false;
      for (const b of this.choices) b.disabled = false;
    } else if (!p && (this.who || !this.set)) {
      this.set ??= returnFlight(v);
      this.name.textContent = 'Waiting for crew';
      this.accept.textContent = 'Vote recorded';
      this.accept.disabled = true;
      for (const b of this.choices) b.disabled = true;
    }
    this.who = p ?? null;
    const voted = v.players.filter(p => ready.includes(p.id));
    this.voters.textContent = v.players.length>1 ? `${voted.length}/${v.players.length} ready` : '';
    const votes = v.sortie.result?.votes;
    this.choices.forEach((b,i) => {
      const count = voted.filter(p => votes?.[p.id]===ORDER_IDS[i]).length;
      b.lastElementChild!.textContent = count ? String(count) : '';
    });
    this.status.textContent = Math.max(0, Math.ceil((ORDER_TICKS-v.scene!.t)/TICK_RATE))+'s';
  }

  update(dt: number, v: View, s: Session) {
    this.time += dt;
    this.updateSeat(v,s);
    const set = this.set!, screen = this.screen;
    const a = screen.aspect;
    if (this.aspect !== a) {
      this.aspect = a;
      const portrait = a < 1;
      const y = portrait ? 83 : 93;
      const x = (portrait ? -.145*98 : -.235*73)*a;
      set.cam([x,y+4,portrait ? 321 : 234], [x,y+2,portrait ? 296 : 210], [x,y,0], [x,y+2,0], 19);
    }
    const t = calm ? 3 : this.time, k = calm ? 1 : Math.min(1,t/6);
    const key=salute[this.hero];
    const shut=!calm && ((t>.86 && t<1.24) || (t+1.25)%3.94<.138);
    if(warmCel(key)) this.portrait.show(this.hero,shut,0,{key});
    else this.portrait.hide();
    set.pose({ t, k, speaker:null, mouth:0, blink:false },dt);
    set.frame(k,[0,0,Math.max(1,1.7/a)],a,t,calm);
    screen.plain();
    screen.glow(.76);
    set.dress(screen,t,0,calm);
    screen.render(set.scene,set.camera,t);
  }
}
