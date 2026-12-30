import { ENTRANCES, ENTRANCE_IDS } from './entrances.ts';
import type { Campaign } from '../sim/types.ts';
import type { StageId } from '../sim/stages.ts';
import { ACTS, actOf } from './acts.ts';
import type { SceneId } from './scenes.ts';

export type FilmId = Exclude<SceneId, 'jump' | 'rollCall' | 'redRun' | 'blueRun'>;

/** Transmission order on the title screen. The interactive scenes belong to the voyage. */
export const FILMS = {
  saturn: ['Saturn', 'Rendezvous at Saturn', 'saturn'],
  carrionCome: ['Saturn', 'The Dreadnought', 'saturn'],
  rearguard: ['Saturn', 'The Penelope', 'saturn'],
  alone: ['Mars', 'A Hard Landing', 'mars'],
  descent: ['Mars', 'Outpost', 'mars'],
  underRed: ['Mars', 'The East Line', 'mars'],
  passengerList: ['Mars', 'The Passenger List', 'mars'],
  marsContact: ['Mars', 'First Contact', 'mars'],
  message: ['The spindle', 'A Message from Lys', 'mars'],
  homecoming: ['Earth', 'Twelve Metres of Ice', 'harbor'],
  launch: ['Earth', 'A Lamp in the Window', 'harbor'],
  dawn: ['Luna', 'The Dawn Cannon', 'moon'],
  actTwo: ['Act opening', ENTRANCES.actTwo.act.title, 'jupiter'],
  firstJump: ['The loom', 'A Tacking Stitch', 'jupiter'],
  twoKnocks: ['Jupiter', 'Two Knocks', 'jupiter'],
  inTow: ['Jupiter', 'A Million Seats', 'jupiter'],
  carrionIn: ['Jupiter', 'The Ardent', 'jupiter'],
  carrionOut: ['Jupiter', 'Both Ships', 'jupiter'],
  forgeIn: ['Nightforge', 'Inside the Shield', 'nightforge'],
  atGate: ['Nightforge', 'The Upper Gate', 'nightforge'],
  firstCut: ['Nightforge', 'Vane’s Lesson', 'nightforge'],
  forgeOut: ['Nightforge', 'Keep My Place', 'nightforge'],
  actThree: ['Act opening', ENTRANCES.actThree.act.title, 'reef'],
  reefIn: ['The reef', 'The Long Watch', 'reef'],
  reefOut: ['The reef', 'Orders', 'reef'],
  glassIn: ['Glass', 'Another Sun', 'kharis'],
  glassOut: ['Glass', 'In the Shade', 'kharis'],
  choirIn: ['The Choir', 'Silent Running', 'choir'],
  choirOut: ['The Choir', 'A Change of Song', 'choir'],
  choirLost: ['The Choir', 'The Last Note', 'choir'],
  gateIn: ['The Gate', 'A Polite Request', 'gate'],
  gateOut: ['The Gate', 'The Last Watch', 'gate'],
  crossing: ['The Rim', 'One Minute Each', 'gate'],
  afterglow: ['Afterword', 'Three Hundred and One Days', 'gate'],
  secretBox: ['Recovery', 'The Music Box', 'box'],
  secretPenelope: ['Recovery', 'Release Tow', 'penelope'],
  penelopeLog: ['Recovery', 'Nine Hours', 'penelope'],
  secretVault: ['Recovery', 'Leave a Light', 'vault'],
} as const satisfies Record<FilmId, readonly [string, string, Exclude<StageId, 'orihime'>]>;

/** Prior saves already earned these short films. Keep their stored
 * screening history untouched, including the last actual selection. */
export function unlockedReels(c: Pick<Campaign, 'done' | 'seen' | 'pendingAct'>) {
  const legacy = ENTRANCE_IDS.filter(id => c.done.includes(ENTRANCES[id].from) && c.pendingAct !== id && !c.seen.includes(id));
  return [...legacy, ...c.seen];
}

export const filmAct = (id: FilmId) => actOf(FILMS[id][2])!;

export const REELS = Object.keys(FILMS) as FilmId[];
/** A stable shelf number in story order, including each act's optional recoveries. */
export const ARCHIVE_ORDER = ACTS.flatMap(act => REELS.filter(id => filmAct(id) === act));
export const filmTime = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
