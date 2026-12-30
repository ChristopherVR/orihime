import { DIFFICULTIES } from '../sim/difficulty.ts';
import { HEROES, HERO_IDS } from '../sim/items.ts';
import { edit } from '../story/edit.ts';
import { filmTime } from '../story/films.ts';
import { sfx } from './audio.ts';
import type { ChapterChoice, ChapterStart } from './chapter.ts';
import { el, glyph } from './dom.ts';
import type { Icons } from './icons.ts';

const arrow = 'M3 12h18M15 5l7 7-7 7';
const star = 'M12 2c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10z';
const swords = 'M3 3l4 1 12 13-2 2L4 7Z M15 20l5-5 M18 18l4 4 M14 8l3-4 4-1-1 4-4 3 M10 14l-5 5-1-2 4-5 M4 15l5 5 M6 18l-4 4';
const projection = 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM4 7h16M4 17h16M9 3v4M15 3v4M9 17v4M15 17v4M10 10l4 2-4 2z';

export function chapterMenu(icons:Icons, choice:ChapterChoice, start:(point:ChapterStart)=>void, watch:()=>void, back:()=>void, fromArchive:boolean) {
  const exit=el('button','chapter-exit','',glyph('M21 12H4 M10 6l-6 6 6 6'),el('span','',fromArchive?'Film archive':'Title screen'));
  exit.onclick=back;
  const brand=el('div','chapter-number','',el('b','','Orihime'),el('i'),glyph(star),el('span','','Act II  ·  Chapter VI'));
  const time=el('p','chapter-orbit','',el('span','','Pluto'),el('i'),el('span','','383 days left'));
  const name=el('h1','','The Nightforge');
  const intro=el('p','chapter-intro','Save a school train with Commander Vane on Mars. Face her across a blade on Pluto.');
  const unit=el('div','boarding-party');
  unit.setAttribute('role','group');
  unit.setAttribute('aria-label','Choose an officer');
  const officer=el('span');
  const seats=HERO_IDS.map(hero=>{
    const b=el('button','','',icons.bust(hero));
    const {name,blurb}=HEROES[hero];
    b.setAttribute('aria-label',name);
    b.title=name+' · '+blurb;
    b.onclick=()=>{
      choice.hero=hero;
      sfx('ui_ok',.34);
      update();
    };
    return b;
  });
  unit.append(...seats);
  const rank=el('button','chapter-rank','',glyph('M4 15l8-6 8 6M4 20l8-6 8 6 M9 5l3-2 3 2'),el('span'),glyph('M8 5l7 7-7 7'));
  function update() {
    officer.textContent=HEROES[choice.hero].name;
    seats.forEach((seat,i)=>seat.setAttribute('aria-pressed',String(choice.hero===HERO_IDS[i])));
    const d=DIFFICULTIES[choice.difficulty]!;
    rank.querySelector('span')!.textContent=d.name;
    rank.setAttribute('aria-label','Change difficulty · '+d.name);
    rank.title=d.name+' · '+d.blurb;
  }
  rank.onclick=()=>{
    choice.difficulty=(choice.difficulty+1)%DIFFICULTIES.length;
    update();
    sfx('ui_move',.66);
  };
  update();
  const pilots=el('div','chapter-crew','',unit,officer,rank);
  const go=(point:ChapterStart)=>{
    sfx('ui_ok',.66);
    start(point);
  };
  const play=el('button','chapter-play','',glyph('M6 4l14 8-14 8z'),el('b','','Play from Mars'),glyph(arrow));
  play.dataset.first='';
  play.onclick=()=>go('history');
  const approach=el('button','chapter-approach','',glyph('M12 2C8 6 7 10 7 14l-3 4 5-1 3 4 3-4 5 1-3-4c0-4-1-8-5-12Z M12 9v3'),el('b','','Start at Pluto'),glyph(arrow));
  approach.onclick=()=>go('approach');
  const duel=el('button','chapter-duel','',glyph(swords),el('b','','Duel Vane'),glyph(arrow));
  duel.onclick=()=>go('duel');
  const ending=el('button','chapter-ending','',glyph(projection),el('b','','Watch aftermath'),el('time','',filmTime(edit('forgeOut').total)));
  ending.onclick=watch;
  const note=el('p','chapter-note','',glyph('M6 10V7a6 6 0 1 1 12 0v3M4 10h16v11H4ZM12 14v3'),el('span','','Your voyage and crew saves stay unchanged.'));
  const options=el('nav','chapter-actions','',play,approach,duel,ending);
  const panel=el('div','chapter-details','',brand,name,time,intro,pilots,options,note);
  const root=el('section','nightforge','',exit,panel);
  root.setAttribute('aria-label','The Nightforge');
  return root;
}
