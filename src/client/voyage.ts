import { isRoomCode } from '../net/protocol.ts';
import { DIFFICULTIES } from '../sim/difficulty.ts';
import { HEROES, HERO_IDS } from '../sim/items.ts';
import { nextMission, STAGES } from '../sim/stages.ts';
import type { Campaign, HeroId } from '../sim/types.ts';
import { ACTS, currentAct, finale, VOYAGE_END } from '../story/acts.ts';
import { castOf } from '../story/cast.ts';
import { sfx } from './audio.ts';
import { slotColor } from './colors.ts';
import { button, el, glyph } from './dom.ts';
import type { Icons } from './icons.ts';
import { inspect, type OfficerFile } from './officerFile.ts';
import { portraitSpec, warmPortrait } from './portraits.ts';
import type { OfficerChoice } from './save.ts';
import './voyage.css';

const arrow = 'M3 12h17m-6-6 6 6-6 6';
const star = 'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z';
const check = 'M4 12l5 5L20 6';

export type Departure = { officer: OfficerChoice; difficulty: number };
export type Setup = 'new' | 'resume' | 'online';

interface Options {
  kind: Setup;
  campaign: Campaign | null;
  officer: OfficerChoice;
  difficulty: number;
  hasSave: boolean;
  code: HTMLInputElement;
  back(): void;
  depart(choice: Departure, join: boolean): void;
}

/** The route is a record of this log, never a level skip. */
function itinerary(c: Campaign | null) {
  const active = currentAct(c);
  const done = c?.done ?? [];
  const journey = el('ol', 'act-route');
  journey.setAttribute('aria-label', 'Voyage route');
  for (const [i, act] of ACTS.entries()) {
    const finished = done.includes(finale(act));
    const current = act === active && !finished;
    const reached = act.missions.filter(m => done.includes(m)).length;
    const marker = el('span', 'act-marker');
    if (finished) marker.append(glyph(check));
    const badge = el('div', 'act-label', '', el('b', '', act.label));
    if (finished) badge.append(el('span', '', 'Complete'));
    else if (current) badge.append(el('span', '', done.length ? 'Current' : 'Start'));
    const count = current && reached ? reached + ' / ' + act.missions.length : act.missions.length;
    const line = el('div', 'act-route-line', '', el('span','',act.route), el('i'), el('span','',count+' missions'));
    const leg = el('li', 'act-leg', '', marker, el('div', 'act-legend', '', badge, el('h3', '', act.title), line));
    leg.dataset.act = String(i + 1);
    leg.dataset.state = current ? 'current' : finished ? 'complete' : 'ahead';
    if (current) leg.setAttribute('aria-current', 'step');
    journey.append(leg);
  }
  const next = c ? nextMission(c) : 'saturn';
  const clear = done.includes(VOYAGE_END);
  const stop = el('div', 'next-port', '',
    glyph('M12 2l2 7 8 3-8 3-2 7-2-7-8-3 8-3zM12 9v6m-3-3h6'),
    el('div','', '', el('small', 'kicker', clear ? 'Voyage complete' : done.length ? 'Next mission' : 'First mission'),
      el('strong', '', clear || !next ? 'Aboard Orihime' : STAGES[next].title)));
  return el('section', 'itinerary', '', journey, stop);
}

function group(label: string, cls: string) {
  const g = el('div', cls);
  g.setAttribute('role', 'group');
  g.setAttribute('aria-label', label);
  return g;
}

/** Choices stay local until the player confirms departure. Inspecting an
 * officer or leaving setup cannot create, edit or switch a voyage. */
export function voyageSetup(icons: Icons, officers: OfficerFile, options: Options) {
  const { kind, campaign, code } = options;
  let { hero } = options.officer;
  let difficulty = options.difficulty;
  const online = kind === 'online';
  const back = button('', 'reel-back', options.back);
  back.append(glyph('M20 12H4 M10 6l-6 6 6 6'), el('span', '', 'Back'));
  const title = kind === 'new' ? 'New voyage' : online ? 'Online co-op' : 'Continue voyage';
  const header = el('header', 'voyage-head', '', back, el('h2', '', title), el('i'), el('small', '', 'Orihime'));
  const name = el('input');
  Object.assign(name, { maxLength: 14, placeholder: 'Your name', value: options.officer.name, spellcheck: false });
  name.setAttribute('aria-label', 'Your name');
  const callsign = el('label', 'callsign', '', name, glyph('M4 20l1-5L16 4a2.8 2.8 0 0 1 4 4L9 19z M14 6l4 4'));
  const crew = group('Choose your officer', 'crew');
  const profile = el('div', 'officer-copy');
  profile.setAttribute('aria-live', 'polite');
  const portrait = el('img', 'officer-art');
  portrait.alt = '';
  portrait.draggable = false;
  const dossier = el('div', 'dossier', '', portrait, profile);
  function choose(id: HeroId) {
    hero = id;
    warmPortrait(id);
    const h = HEROES[id];
    portrait.src = portraitSpec(id)!.file;
    dossier.dataset.hero = id;
    profile.replaceChildren(
      el('small', 'kicker', h.title), el('h3', '', castOf(id).name),
      el('p', '', h.blurb), el('strong', 'ability', '', glyph(star), el('span', '', h.special)));
    for (const b of heroes) b.setAttribute('aria-pressed', String(b.dataset.hero === id));
  }
  const heroes = HERO_IDS.map((id, i) => {
    const h = HEROES[id];
    const b = el('button', 'hero', '', icons.bust(id), el('b', '', h.name));
    b.type = 'button';
    b.dataset.hero = id;
    b.style.setProperty('--me', slotColor(i));
    b.title = `${h.title} · ${h.blurb} ${h.passive} ${h.special}`;
    b.onclick = () => { choose(id); sfx('ui_ok', .5); };
    return b;
  });
  crew.append(...heroes);
  choose(hero);
  const look = inspect(() => officers.show(hero, { choose: id => {
    choose(id);
    heroes[HERO_IDS.indexOf(id)]!.focus({preventScroll:true});
  }}));
  const top = el('header', 'crew-head', '', el('h3', 'kicker', 'Select officer'), el('i'), look, callsign);

  const ranks = group('Difficulty', 'difficulty-options');
  const detail = el('p', 'difficulty-detail');
  detail.setAttribute('aria-live', 'polite');
  function rank(n: number) {
    difficulty = n;
    detail.textContent = DIFFICULTIES[n]!.blurb;
    buttons.forEach((b,i) => b.setAttribute('aria-pressed', String(i === n)));
  }
  const buttons = DIFFICULTIES.map((d,i) => {
    const b = button(d.name, 'challenge', () => { rank(i); sfx('ui_ok', .46); });
    b.title = d.blurb;
    return b;
  });
  ranks.append(...buttons);
  rank(difficulty);
  const levels = el('section', 'select-rank', '',
    el('h3', 'kicker', online ? 'Host difficulty' : 'Difficulty', el('i')), ranks, detail);

  const leave = (join: boolean) => options.depart({ officer: { hero, name: name.value.trim() }, difficulty }, join);
  const go = button('', 'depart', () => leave(false));
  go.append(el('span', '', online ? 'Host online' : kind === 'resume' ? 'Resume voyage' : 'Begin voyage'), glyph(arrow));
  const actions = el('div', 'departure', '', go);
  let first = kind === 'new' ? heroes[HERO_IDS.indexOf(hero)]! : go;
  if (online) {
    const join = button('Join', 'join-room', () => leave(true));
    code.onkeydown = e => {
      if (e.key === 'Enter') { e.preventDefault(); join.click(); }
    };
    actions.append(el('div', 'join', '', code, join));
    if (isRoomCode(code.value)) first = join;
  }
  first.dataset.first = '';
  const crewPanel = el('section', 'muster', '', top, dossier, crew, levels, actions);
  const route = itinerary(campaign);
  if (kind === 'new' && options.hasSave)
    route.append(el('p', 'voyage-hint', 'Your current voyage stays in Saved voyages. Officers keep their gear and levels.'));
  if (online)
    route.append(el('p', 'voyage-hint', 'Host this voyage or join another crew with their six-letter code.'));
  return el('section', 'voyage-setup', '', header, route, crewPanel);
}
