import { HERO_IDS } from '../sim/items.ts';
import { castOf, type CastId } from '../story/cast.ts';
import type { FilmId } from '../story/films.ts';
import type { Box } from './ink.ts';
import { portraitSpec } from './portraits.ts';
import { keyFor } from './takes.ts';
import { salute } from './salutes.ts';
import original from './art/officers.webp';
import scramble from './art/painted/scramble.webp';
import sisters from './art/painted/sisters.webp';
import orange from './art/painted/orange.webp';
import logbook from './art/painted/logbook.webp';
import earthlight from './art/painted/earthlight.webp';
import lookout from './art/painted/lookout.webp';
import nightforge from './art/painted/nightforge.webp';
import lastStar from './art/painted/last-star.webp';
import airlock from './art/airlock.webp';

export interface Illustration {
  film: FilmId;
  title: string;
  collection: string;
  art: { file:string; frame?:Box };
  portrait?: boolean;
}

function crew(id: CastId, film: FilmId): Illustration {
  return {film, title:castOf(id).name, collection:castOf(id).role, art:portraitSpec(id)!, portrait:true};
}

function pose(film:FilmId, title:string, id:CastId, feeling:Parameters<typeof keyFor>[1], wing=false): Illustration {
  return {film, title, collection:castOf(id).name, art:keyFor(id,feeling,wing)!, portrait:true};
}

const originals = HERO_IDS.map((id,i): Illustration => ({
  film:'saturn', title:castOf(id).name, collection:'Original crew portraits',
  art:{file:original,frame:[(i%2)*627 + 1,Math.floor(i/2)*627 + 1,625,625]},
}));

const salutes = HERO_IDS.map((id): Illustration => ({
  film:'rearguard', title:castOf(id).name, collection:'Roll call', art:salute[id], portrait:true,
}));

/** The reference paintings remain available in the menu. The corresponding
 * films use the live, rigged characters and the current campaign. */
export const ILLUSTRATIONS: Illustration[] = [
  ...originals,
  ...HERO_IDS.map(id=>crew(id,'saturn')),
  crew('maro','saturn'), crew('elias','saturn'), crew('corvane','saturn'),
  pose('saturn','Blue Flight','juno','shout',true),
  {film:'saturn',title:'Launch order',collection:'Flight deck',art:{file:scramble}},
  pose('carrionCome','Battle stations','maro','stern'),
  pose('rearguard','Distress signal','kaito','shock'),
  pose('rearguard','Last transmission','elias','sad'),
  pose('rearguard','The empty channel','maro','sad'),
  ...salutes,
  pose('alone','The long night','kaito','sad'),
  pose('descent','Emergency power','mira','shout'),
  crew('pip','marsContact'), crew('ilma','message'), crew('adeyemi','homecoming'),
  {film:'launch',title:'Off duty',collection:'The listening room',art:{file:airlock}},
  crew('vael','carrionOut'), crew('tessaly','forgeIn'),
  {film:'forgeOut',title:'The Nightforge',collection:'Chapter VI',art:{file:nightforge}},
  pose('reefOut','Broken formation','juno','shock'),
  pose('glassOut','After the fighting','reyes','sad'),
  {film:'crossing',title:'The Last Star',collection:'Act III',art:{file:lastStar}},
  {film:'afterglow',title:'One pair of headphones',collection:'Afterword',art:{file:sisters}},
  {film:'afterglow',title:'The last segment',collection:'Afterword',art:{file:orange}},
  {film:'afterglow',title:'A reply from Elias',collection:'Afterword',art:{file:logbook}},
  {film:'afterglow',title:'The light in the window',collection:'Afterword',art:{file:earthlight}},
  {film:'afterglow',title:'Looking back',collection:'Afterword',art:{file:lookout}},
];
