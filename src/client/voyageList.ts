import { VOYAGE_END, currentAct } from '../story/acts.ts';
import { HEROES } from '../sim/items.ts';
import { DIFFICULTIES } from '../sim/difficulty.ts';
import { MISSIONS, nextMission, STAGES } from '../sim/stages.ts';
import { ALL_CREWS, wingSize } from '../sim/support.ts';
import type { Campaign } from '../sim/types.ts';
import { locationArt } from './art/panorama.ts';
import { button, el, glyph } from './dom.ts';
import type { Voyage } from './save.ts';
import './voyageList.css';

export function destination(c: Campaign): string {
  if (c.done.includes(VOYAGE_END)) return 'Voyage complete';
  const next = nextMission(c);
  return next ? STAGES[next].title : 'Aboard Orihime';
}

const serial = (n: number) => String(n).padStart(2, '0');
const course = MISSIONS.filter(id => !STAGES[id].hidden);
const date = new Intl.DateTimeFormat(undefined, {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});

function ticket({id, saved, campaign:c, officer}: Voyage, current: boolean, enter: ()=>void) {
  const stage = c.done.includes(VOYAGE_END) ? VOYAGE_END : nextMission(c) ?? 'orihime';
  const last = STAGES[stage];
  const picture = el('img');
  picture.alt = '';
  picture.src = locationArt(last.theme);
  const route = el('span','ports');
  route.setAttribute('aria-hidden','true');
  for (const stop of course) route.append(el('i',c.done.includes(stop) ? 'visited' : stop === stage ? 'ahead' : ''));
  const count = course.filter(stop=>c.done.includes(stop)).length;
  const rescued = wingSize(c.records,'orihime',0);
  const stops = el('span','logged','',el('b','',count+' / '+course.length),el('span','','Missions'));
  const crews = el('span','logged','',el('b','',rescued+' / '+ALL_CREWS),el('span','','Rescues'));
  const rank = DIFFICULTIES[c.difficulty]!.name;
  const crew = HEROES[officer.hero].name;
  const detail = el('span','log-summary','',
    el('small','','Log '+serial(id)+'  ·  '+currentAct(c).label+'  ·  '+crew+'  ·  '+rank+(c.loop?'  ·  Voyage '+(c.loop+1):'')),
    el('strong','',destination(c)),route,
    el('time','',saved ? date.format(saved) : 'Previous voyage'),
  );
  const select = el('button','journey','',picture,detail,stops,crews,
    el('span','resume','',glyph('M8 4l8 8-8 8')));
  select.type = 'button';
  select.dataset.log = String(id);
  if (current) {
    select.dataset.first = '';
    select.setAttribute('aria-current','true');
    select.append(el('span','current','Active'));
  }
  select.setAttribute('aria-label','Resume log '+serial(id)+', '+currentAct(c).label+', '+currentAct(c).title+', '+destination(c)+', '+crew+', '+rank+', '+rescued+' rescues');
  select.onclick = enter;
  return select;
}

export function voyageList(list: Voyage[], close: ()=>void, enter:(id:number)=>void) {
  const back = button('', 'reel-back', close);
  back.append(glyph('M20 12H4 M10 6l-6 6 6 6'),el('span','','Back'));
  const header = el('header','','',back,el('h2','','Saved voyages'),el('small','kicker','On this device'));
  const shelf = el('div','tickets','',...list.map((v,i)=>ticket(v,i===0,()=>enter(v.id))));
  return el('section','voyages','',header,
    el('p','','Select a log to review your route. Each voyage keeps its missions, ship and story. Officers share levels and equipment.'),
    shelf);
}
