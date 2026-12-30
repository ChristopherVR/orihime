import { REMATCHES, type Rematch } from '../sim/rematches.ts';
import { crests } from './enemyBar.ts';
import { COURSES, type Course, type Exercise, type RunRecord } from '../sim/drills.ts';
import { HEROES, HERO_IDS, starterBag } from '../sim/items.ts';
import { elapsed } from '../sim/rescue.ts';
import { STAGES } from '../sim/stages.ts';
import { TICK_RATE, type HeroId } from '../sim/types.ts';
import { locationArt } from './art/panorama.ts';
import { sfx } from './audio.ts';
import { slotColor } from './colors.ts';
import { button, el, glyph } from './dom.ts';
import type { Icons } from './icons.ts';
import { loadText, saveText } from './save.ts';
import { Drydock, turntable } from './three/drydock.ts';
import type { Screen } from './three/screen.ts';
import { Showcase } from './three/showcase.ts';

export type Entry = { course: Course; hero: HeroId };
export const awards = ['Unranked', 'Bronze', 'Silver', 'Gold'];
export const clockTime = (ticks: number) => elapsed(ticks) + '.' + Math.floor((ticks % TICK_RATE) * 10 / TICK_RATE);
export const points = (n: number) => n.toLocaleString('en-US');
const recordKey = ({course, hero}: Entry) =>
  'boss' in course ? `duel1-${course.boss}-${hero}` : `sim1-${course.stage}-${hero}`;
export function best(entry: Entry): RunRecord | undefined {
  const data = loadText(recordKey(entry));
  if (!data) return;
  try {
    const r = JSON.parse(data) as RunRecord;
    if ([r.medal, r.ticks, r.score].every(n => Number.isSafeInteger(n) && n > 0) &&
      r.medal <= 3 && r.ticks <= entry.course.seconds * TICK_RATE && r.score < 1_000_000) return r;
  } catch { /* Ignore damaged local records. */ }
}

export function record(entry: Entry, run: RunRecord): boolean {
  if (!run.medal) return false;
  const prior = best(entry);
  if (prior && (prior.medal > run.medal || (prior.medal === run.medal &&
    (prior.score > run.score || (prior.score === run.score && prior.ticks <= run.ticks))))) return false;
  saveText(recordKey(entry), JSON.stringify({ medal: run.medal, ticks: run.ticks, score: run.score }));
  return true;
}

const crest = 'M5 2h5l3 5 M19 2h-5L9 9 M12 8a7 7 0 1 0 .001 0 M12 11v8 M8 15h8 M10 13l4 4 M10 17l4-4';
export const insignia = (rank: number) => {
  const medal = el('b','badge grade-'+rank,'',glyph(crest));
  medal.title = awards[rank]!;
  medal.ariaLabel = medal.title;
  return medal;
};

const tactics: Record<Exercise['goal'], string> = {
  dawn: 'Line up the first two ships as the bow gun charges.',
  strike: 'Hold attack to chain quick blows. Use heavy attacks to break a guard.',
  stomp: 'Leap just short of your target. The landing sends out a shock wave.',
  ram: 'Aim down a line of crabs and dash straight through them.',
  torpedo: 'Point the nose near a target and fire. The torpedo turns to follow it.',
};

/** The five exercises share the shipyard and officer turntables. Keep only
 * the selected model on the GPU, including while changing course rapidly. */
export class Academy {
  readonly root = el('section','academy');
  private readonly boots = el('div','field-view');
  private readonly art = el('div','course-model');
  private readonly brief = el('aside','course-brief');
  private readonly title = el('div','course-name');
  private readonly roster = el('div','cadets');
  private readonly manifest = el('div','exercises');
  private readonly tabs=el('nav','drill-tabs');
  private readonly caption=el('div','academy-line');
  private readonly hint=el('span','academy-keys');
  private readonly message=el('div','practice-message');
  private list:readonly Course[]=[];
  private remembered: [Course,Course]=[COURSES[0]!,REMATCHES[0]!];
  private readonly count = el('b','academy-count');
  private readonly pilotName = el('b');
  private readonly go: HTMLButtonElement;
  private model?: Showcase | Drydock;
  private entry: Entry;
  constructor(icons: Icons, entry: Entry, back: ()=>void, launch: (entry: Entry)=>void) {
    this.entry = entry;
    const header = el('header','academy-head','',el('h2','','Simulator'),this.tabs,this.count,button('Back','return',back));
    this.tabs.ariaLabel='Simulator mode';
    for (const [i, name] of ['Drills','Bosses'].entries()) {
      const tab=button(name,'drill-tab',()=>this.select({...this.entry,course:this.remembered[i]!}));
      this.tabs.append(tab);
    }
    const roster = el('div','pilot-select','',el('div','academy-line','',el('span','','Officer'),this.pilotName),this.roster);
    this.go = button('Launch','main launch-drill',()=>launch(this.entry));
    this.go.append(glyph('M4 12h15 M13 5l7 7-7 7'));
    this.go.dataset.first = '';
    this.root.append(header,el('nav','course-list','',this.caption,this.manifest),
      el('section','course-holo','',this.title, this.art, this.hint),this.brief,roster,
      this.message,
      this.go);
    turntable(this.boots,(x,y)=>this.turn(x,y));

    for (const [i,hero] of HERO_IDS.entries()) {
      const b = button('','cadet',()=>this.select({ ...this.entry, hero }));
      b.style.setProperty('--me',slotColor(i));
      b.append(icons.bust(hero),el('b','',HEROES[hero].name));
      this.roster.append(b);
    }
    this.select(entry);
  }
  private catalog(isBoss:boolean) {
    const list = isBoss ? REMATCHES : COURSES;
    if (this.list===list) return;
    this.list=list;
    this.root.classList.toggle('boss-catalog',isBoss);
    for(const [i,tab] of [...this.tabs.children].entries()) tab.setAttribute('aria-pressed',String(i===Number(isBoss)));
    this.caption.replaceChildren(el('span','',isBoss?'Opponent':'Course'),el('small','',isBoss?'Solo  /  13 fights':'Solo  /  3 waves'));
    this.message.textContent=isBoss?'Mission equipment. Your voyage stays saved.':'Standard equipment. Your voyage stays saved.';
    this.manifest.replaceChildren();
    for (const [i,course] of list.entries()) {
      const b = button('','course-row',()=>this.select({ ...this.entry, course }));
      b.style.setProperty('--print',`url("${locationArt(STAGES[course.stage].theme)}")`);
      if ('boss' in course) b.dataset.boss=course.boss;
      b.append('boss' in course ? glyph(crests[course.boss]) : el('i','',String(i+1).padStart(2,'0')),
        el('span','',course.title,el('small','',course.station)),insignia(0));
      this.manifest.append(b);
    }
  }
  private card(c:Rematch) {
    const id=c.boss;
    this.root.style.setProperty('--sky',`url("${locationArt(STAGES[c.stage].theme)}")`);
    const paper=el('div','opponent-print');
    paper.dataset.foe=id;
    paper.append(glyph(crests[id]));
    this.art.replaceChildren(paper);
    this.hint.replaceChildren(glyph(crests[id]),document.createTextNode(c.station));
  }
  private select(entry: Entry) {
    const { hero, course: c } = entry;
    if (this.list.length && c === this.entry.course && hero === this.entry.hero) return;
    if (this.list.length) sfx('ui_move',.46);
    const match='boss' in c;
    this.catalog(match);
    this.remembered[Number(match)]=c;
    this.entry = entry;
    const old = best(entry);
    const selected = this.list.indexOf(c);
    let gold = 0;
    for (const [i, b] of [...this.manifest.children].entries()) {
      const r = best({ hero, course: this.list[i]! });
      if (r?.medal === 3) gold++;
      b.setAttribute('aria-pressed', String(i === selected));
      b.lastElementChild!.replaceWith(insignia(r?.medal ?? 0));
    }
    this.count.replaceChildren(insignia(3),document.createTextNode(`${gold} / ${this.list.length}`));
    if (match) requestAnimationFrame(()=>this.manifest.children[selected]?.scrollIntoView({block:'nearest',inline:'nearest'}));
    for (const [i, b] of [...this.roster.children].entries()) b.setAttribute('aria-pressed',String(hero === HERO_IDS[i]));
    this.pilotName.textContent = HEROES[hero].name;
    this.title.replaceChildren(el('div','academy-line','',el('span','',STAGES[c.stage].title),
      el('time','',elapsed(c.seconds * TICK_RATE))),el('h3','',c.title));
    const targets=match
      ? [`Win within ${elapsed(c.seconds*TICK_RATE)}.`,'Finish with at least 50% health.',c.boss==='leviathan'?'Keep 50% HP and spare the Choir.':`Win in ${c.par}s with 50% HP or more.`]
      : [`Clear all three waves in ${c.seconds}s.`,'Winch the pilot before the last kill.',c.brief];
    this.brief.replaceChildren(el('div','academy-line','',el('span','','Medals')),
      el('ol','targets','',...targets.map((line,i)=>
        el('li','','',insignia(i+1),el('span','',line)))),
      el('p','tip','',el('b','','Tactics'),el('span','',match?c.advice:tactics[c.goal])),
      el('div','pb','',el('div','academy-line','',el('span','','Personal best'),el('small','',old ? clockTime(old.ticks) : '')),
        el('strong','',old ? points(old.score) : '—'),old ? insignia(old.medal) : el('small','','No clear yet')));
    this.model?.dispose();
    this.model=undefined;
    if (match) return this.card(c);
    this.hint.replaceChildren(glyph('M9 5l-7 7 7 7 M15 5l7 7-7 7'),document.createTextNode('Drag to rotate'));
    const color = slotColor(HERO_IDS.indexOf(hero));
    if (c.craft === 'foot') {
      const actor = this.model = new Showcase();
      actor.load(hero,'Field kit',starterBag(hero),color);
      actor.turn(-.19);
      this.art.replaceChildren(this.boots);
    } else {
      const model = this.model = new Drydock(c.craft === 'ship' ? 'orihime' : c.craft === 'wing' ? 'kite' : c.craft,hero,color);
      this.art.replaceChildren(model.area);
    }
  }

  step(delta:number) {
    const k = (this.list.indexOf(this.entry.course) + delta + this.list.length) % this.list.length;
    this.select({ ...this.entry, course: this.list[k]! });
    if (this.manifest.contains(document.activeElement)) (this.manifest.children[k] as HTMLButtonElement).focus();
  }
  turn(dx:number,dy:number) { this.model?.turn(dx,dy); }
  draw(screen:Screen,dt:number) {
    if (this.model instanceof Showcase) this.model.draw(screen,dt,this.boots.getBoundingClientRect());
    else this.model?.draw(screen,dt);
  }
  dispose() { this.model?.dispose(); this.model = undefined; }
}
