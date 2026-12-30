import { transmit } from './direction.ts';
import { ENTRANCES } from './entrances.ts';
import { firstLight } from './luna.ts';
import { longWatch, orders } from './reef.ts';
import { trainFilms } from './passage.ts';
import { atGate, challenge, inside, nightfall } from './nightforge.ts';
import type { CastId } from './cast.ts';
import type { RadioId } from './radio.ts';

/** Cuts in the crater fight follow the accents in Outpost. */
export const CRATER_CUTS = { cockpit: 7.18, evade: 8.22, counterfire: 10.52, deflect: 11.96 } as const;

/** Film sets a shot can use; each is built in client/three/stages.ts. */
export type ShotArt =
  | 'lunarEye' | 'earthset' | 'lastEmber' | 'beyondPluto'
  | 'eastLine' | 'schoolTrain' | 'platform' | 'listSignal' | 'homeSignal' | 'batteryLine' | 'colony'
  | 'breakaway' | 'redLine' | 'overdrive' | 'fireOrder' | 'blindFlight' | 'ashFall'
  | 'missedFold' | 'surge' | 'cutPower' | 'reliefBand' | 'blindStern' | 'tornDecks' | 'breakPort' | 'deadWatch' | 'lastOrders' | 'offWatch' | 'fourthStar' | 'kharisOrbit'
  | 'twoSeats' | 'slipstream' | 'parleyCourt' | 'departure' | 'bladeSalute'
  | 'coreOpens' | 'whiteSun' | 'schoolHeat' | 'aboard' | 'eclipse' | 'iceFerry' | 'harborWatch' | 'frostBell' | 'ferryGate' | 'breakFree' | 'lastLaunch' | 'seaLetter' | 'hearsHer' | 'threadCall'
  | 'receiverLamp' | 'sisters' | 'orange' | 'logbook' | 'windowLamp' | 'earthlight' | 'outbound' | 'honourFlight' | 'ledger' | 'lookout' | 'lonelyStar'
  | keyof typeof CRATER_CUTS
  | 'ferry' | 'watch' | 'intrusion' | 'parley' | 'picket' | 'crossfire' | 'lastLight' | 'unspool' | 'weft'
  | 'shadow' | 'noon' | 'frost' | 'shelter' | 'harvest' | 'receiver' | 'formation' | 'crater' | 'blades'
  | 'pursuit' | 'breach' | 'chargeLine' | 'eject' | 'intercept' | 'entry' | 'impact' | 'spindle'
  | 'sunDim' | 'pall' | 'earthIce' | 'harbor' | 'council' | 'capsule' | 'shipIce' | 'launch' | 'bridge' | 'closeup' | 'flyby' | 'cannon'
  | 'fire' | 'firstStitch' | 'stitch' | 'throne' | 'enemyBridge' | 'enemyFleet' | 'forge' | 'theOffer' | 'forgeFall' | 'sunrise' | 'desert' | 'choir' | 'answer' | 'silence' | 'galaxy'
  | 'crossing' | 'grave' | 'box' | 'derelict' | 'vault' | 'title' | 'mess' | 'reef'
  | 'saturnLine' | 'warBridge' | 'penelopeHit' | 'gunnery' | 'broadside' | 'struck' | 'carrionFire' | 'fleetDies' | 'loom' | 'loomTest'
  | 'magpie' | 'magpieAfter' | 'gunOrder' | 'helm' | 'scramble' | 'tether' | 'turnAway' | 'alone' | 'marsOrbit' | 'marsDrop' | 'homeward' | 'raid' | 'passage' | 'transit';

export interface Line {
  /** If set, the first sound is synchronized to this second of the score. */
  at?: number;
  who: CastId;
  text: string;
  channel?: {offset:number; insert:boolean};
  /**
   * How it is played. `feel` sets the face. `cut` sets the camera: `tight` on the face, `eyes` for a strip across the
   * eyes, `wide` to stay on the picture, `open` to start on the face and go back to the picture halfway.
   */
  how?: { feel?: 'calm' | 'stern' | 'shout' | 'sad' | 'shock' | 'warm'; cut?: 'tight' | 'eyes' | 'wide' | 'open' };
}
export interface Shot {
  art: ShotArt;
  /** Leave a running scene for a memory or a detail, then return to it. */
  inserts?: {art:ShotArt; from:number; until:number}[];
  /** Recording slate. Keep existing takes when inserting or moving shots in the edit. */
  take?: string | number;
  /** Hard sync points in the recorded score and the lead-in to the first line, in seconds. */
  at?: number;
  lead?: number;
  /** Who the shot is about, for closeups. */
  on?: CastId;
  /** Film the opening line on another set before cutting to the action. */
  reverse?: ShotArt;
  /** Return from the last close-up to a different place, carrying the voice over the cut. */
  outro?: ShotArt;
  /** Seconds to hold with no dialogue, or extra time after it. */
  hold?: number;
  /** Slow camera move: start and end [x, y, zoom], in frame widths. */
  move?: [[number, number, number], [number, number, number]];
  caption?: string;
  /** Limit the place card when a single set has several camera angles. */
  captionFor?: number;
  lines?: Line[];
}
export interface Scene {
  /** An alternate edit may use a subset of another film's recorded takes. */
  recordings?: string;
  music: MusicId;
  /** An exact running time gives the film its own synchronised score. */
  duration?: number;
  /** Start the next piece on its downbeat. Repeat the score ID to carry the same performance into play. */
  segue?: MusicId;
  /** First call when the film hands control back in the same mission. */
  resume?: RadioId;
  shots: Shot[];
}
export type MusicId =
  | 'earthset' | 'solitude'
  | 'redline' | 'express' | 'thirteen' | 'twoknocks' | 'screening' | 'million'
  | 'threeSeconds' | 'longwatch' | 'orders' | 'pluto' | 'upperGate' | 'bell' | 'rollcall' | 'afterglow'
  | 'overture' | 'transit' | 'northstar' | 'embers' | 'laststar' | 'vanguard' | 'dreadnought' | 'standfast' | 'lifeline' | 'breakout'
  | 'redfall' | 'outpost' | 'contact' | 'wardens' | 'lys' | 'drydock' | 'icebreak'
  | 'theme' | 'sunrise' | 'finale' | 'home' | 'duel' | 'boss' | 'lament' | 'lament_run' | 'menace' | 'menace_siege' | 'menace_rematch' | 'saturn' | 'saturn_fight' | 'mars' | 'mars_fight'
  | 'harbor' | 'harbor_fight' | 'moon' | 'moon_fight' | 'jupiter' | 'jupiter_fight' | 'forge' | 'forge_fight' | 'reef' | 'reef_fight' | 'glass' | 'glass_fight' | 'choir' | 'choir_fight' | 'choir_heart'
  | 'gate' | 'gate_fight' | 'gate_duel' | 'toybox' | 'toybox_fight' | 'penelope' | 'penelope_fight' | 'wonder' | 'wonder_fight';

const say = (who: CastId, text: string, feel?: NonNullable<Line['how']>['feel'], cut?: NonNullable<Line['how']>['cut']): Line => ({ who, text, how: { feel, cut } });
const IN: Shot['move'] = [[0, 0, 1], [0, 0, 1.14]];
const OUT: Shot['move'] = [[0, 0, 1.16], [0, 0, 1]];
const PAN: Shot['move'] = [[-0.05, 0, 1.12], [0.05, 0, 1.12]];
const RISE: Shot['move'] = [[0, 0.05, 1.12], [0, -0.05, 1.12]];

const heardIt = say('reyes', 'It was not hunting us. It was calling. All this time it thought there might be another one.', 'sad');
const rimOrder: Shot = { art: 'enemyBridge', move: IN, lines: [
  say('corvane', 'They came through the Choir alive. I should have liked to meet this captain in a better century.', 'calm'),
  say('corvane', 'Bring the Rim Fleet about. We will wait for her at the Gate, and we will not insult her by hiding.', 'stern', 'tight'),
] };

export const SCENES = {
  /** One uninterrupted overture, ending on Kestrel 04’s beacon. */
  saturn: {
    music: 'overture', duration: 185, segue: 'vanguard',
    shots: [
      { at: 0, lead: 2.2, art: 'ferry', take: 'dawn', caption: 'Earth   /   2211\nPacific coast', lines: [
        say('narrator', 'I was waiting for the first ferry. The sun came up, and one by one the streetlights went out.')] },
      { at: 10, lead: .6, art: 'watch', take: 'watch', caption: 'Mercury\nSolar observatory', lines: [
        say('narrator', 'Out on Mercury, the night watch logged seven new stars. All in a row.')] },
      { at: 17.5, lead: 2.1, art: 'intrusion', take: 'arrival', lines: [
        say('narrator', 'Seven warships, heading straight for the Sun.')] },
      { at: 23.5, lead: .35, art: 'parley', take: 'hail', lines: [
        say('narrator', 'The Regency gave us their name, and a single instruction. Keep clear of the sun.')] },
      { at: 31, lead: .35, art: 'picket', take: 'patrol', caption: 'First Solar Patrol', lines: [
        say('maro', 'Magpie to patrol. See those cables? They’re towing something.', 'stern', 'wide'),
        say('maro', 'Cut them loose!', 'shout', 'wide')] },
      { at: 37.45, art: 'crossfire' },
      { at: 43.25, lead: 1.15, art: 'lastLight', take: 'loss', lines: [
        say('narrator', 'Our patrol held them for eleven minutes.')] },
      { at: 49, lead: .65, art: 'unspool', take: 'loom', lines: [
        say('narrator', 'Behind the warships came the looms. Each one paid out a ribbon a thousand miles wide.')] },
      { at: 57.4, lead: .7, art: 'weft', take: 'weft', lines: [
        say('narrator', 'One fleet flew over the Sun’s poles. The other circled its equator.')] },
      { at: 64.5, lead: .75, art: 'sunDim', take: 0, move: OUT, lines: [
        say('narrator', 'Strand by strand, they wove a shroud around our sun.')] },
      { at: 70.5, lead: .55, art: 'shadow', take: 'shadow', lines: [
        say('narrator', 'We had eight minutes of sunlight left.')] },
      { at: 76, lead: 1.4, art: 'noon', take: 'noon', lines: [
        say('narrator', 'At ten past noon, the streetlights came back on.')] },
      { at: 82, lead: .45, art: 'frost', take: 'cold', lines: [
        say('narrator', 'That week, the orchards froze. By September, the last ships were trapped in port.')] },
      { at: 89.2, lead: .25, art: 'earthIce', take: 1, lines: [
        say('narrator', 'We called it the Pall. By the second winter, the Pacific had frozen over.')] },
      { at: 95.52, lead: .26, art: 'shelter', take: 'shelter', caption: 'Earth   /   2214\nGeothermal district 6', lines: [
        say('narrator', 'We built cities underground, where the rock was still warm.')] },
      { at: 100.55, lead: .52, art: 'harvest', take: 'harvest', lines: [
        say('narrator', 'Earth had four hundred and twelve days of food left.')] },
      { at: 111.15, lead: .42, art: 'receiver', take: 'signal', lines: [
        say('narrator', 'After three years of silence, someone answered.')] },
      { at: 116, lead: .16, art: 'capsule', take: 2, move: IN, lines: [
        say('narrator', 'They called their world Lys. They sent plans for a ship that could reach it.'),
        say('narrator', 'The heart of its engine was coming by courier. We were to meet her at Saturn.')] },
      { at: 126, lead: 1.35, art: 'saturnLine', take: 3, caption: 'Saturn   /   2214\nOuter rings', lines: [
        say('narrator', 'We sent thirty-one ships to bring her in.')] },
      { at: 131.4, lead: .4, art: 'magpie', take: 4, move: IN, lines: [
        say('kaito', 'Sixty Regency hulls. They’re between us and the rendezvous.', 'stern'),
        say('maro', 'Where’s the Penelope? I’ve lost her in the glare.', 'stern', 'tight')] },
      { at: 139.75, lead: .3, art: 'formation', take: 'left', lines: [
        say('elias', 'Look to port. Just coming up alongside you now.', 'warm', 'wide')] },
      { at: 144.25, lead: .18, art: 'warBridge', take: 5, move: IN, lines: [
        say('maro', 'There you are. How’s the weather over there?', 'warm', 'wide'),
        say('elias', 'Clear skies, Mother.', 'warm', 'wide')] },
      { at: 151.55, lead: .25, art: 'scramble', take: 6, lines: [
        say('juno', 'Blue Flight, on me! Take them down into the ice!', 'shout', 'open')] },
      { at: 156.5, art: 'pursuit' },
      { at: 161.65, art: 'gunnery', reverse: 'gunOrder', take: 8, lines: [say('maro', 'Forward batteries. Fire!', 'shout', 'open')] },
      { at: 165.65, art: 'broadside' },
      { at: 169.9, lead: 1.2, art: 'breach', take: 10, lines: [say('kaito', 'A gap in their line! Bearing zero four zero!', 'shout', 'wide')] },
      { at: 175.5, lead: .22, art: 'helm', take: 11, lines: [say('maro', 'Helm, take us in.', 'stern', 'wide')] },
      { at: 178.3, lead: .85, art: 'chargeLine', take: 12, lines: [say('maro', 'Keep that lane open until the courier gets through.', 'stern', 'wide')] },
      { at: 182.67, art: 'eject', hold: 2.33, caption: 'Kestrel 04\nDistress signal' },
    ],
  },
  carrionCome: {
    music: 'dreadnought', duration: 19.8, segue: 'standfast',
    shots: [
      { art: 'struck', hold: 0.6, lines: [
        say('juno', 'Something’s coming through the smoke.', 'shock', 'wide'),
        say('kaito', 'It’s still coming! Our shells are bouncing off!', 'shout')] },
      { art: 'carrionFire', hold: 2.8 },
      { art: 'fleetDies', hold: 3.1 },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'All ships, break formation! Give her a moving target!', 'shout', 'tight')] },
    ],
  },
  rearguard: {
    music: 'lifeline', duration: 41.32, segue: 'breakout', resume: 'saturnRun',
    shots: [
      { art: 'intercept', hold: 0.8, lines: [
        say('juno', 'I’ve got her! Little white ship, just under the rings!', 'shout', 'wide'),
        say('kaito', 'The courier’s breaking up! Juno, pull out!', 'shout', 'wide')] },
      { art: 'passage', take: 1, move: IN, lines: [
        say('kaito', 'The capsule opened a passage! That’s Mars!', 'shock', 'open'),
        say('maro', 'Penelope, fall back with us.', 'stern')] },
      { art: 'penelopeHit', move: IN, lines: [
        say('elias', 'We’ve lost both engines. I can buy you a minute.', 'stern', 'wide'),
        say('maro', 'Elias, I’m not leaving you.', 'shock', 'wide')] },
      { art: 'tether', hold: 2.6, lines: [say('elias', 'Fire the grapnels!', 'shout', 'wide')] },
      { art: 'closeup', on: 'elias', hold: 1, lines: [say('elias', 'Mum, please. Get them home.', 'sad')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Helm. Full burn.', 'sad')] },
      { art: 'turnAway', hold: 2.6, move: OUT },
    ],
  },
  alone: {
    music: 'redfall', duration: 30.68,
    shots: [
      { art: 'alone', hold: 1.6, move: OUT, lines: [say('narrator', 'Of the thirty-one ships at Saturn, only the Magpie cleared the rings.')] },
      { art: 'entry', caption: 'Mars\nValles Marineris', hold: 2.7 },
      { art: 'impact', hold: 4.1 },
      { art: 'magpieAfter', take: 3, move: IN, outro: 'transit', lines: [
        say('reyes', 'Captain? We’ve got a pulse from the capsule. It survived the impact.', 'shock'),
        say('mira', 'That gap’s closing. If we want to reach Mars, we go now.', 'stern'),
        say('maro', 'Send those coordinates to Orihime. Full speed ahead.', 'sad', 'open')] },
    ],
  },
  descent: {
    music: 'outpost', duration: 13.27, segue: 'mars',
    shots: [
      { art: 'marsOrbit', outro: 'marsDrop', move: PAN, caption: 'Mars orbit\nForty minutes later', lines: [
        say('pip', 'The signal is coming from a crater north of the old relay.', 'calm', 'wide'),
        say('kaito', 'Regency troops on the rim. They’re digging it out.', 'stern'),
        say('maro', 'Take the Striders. Recover the artifact and get to the north ridge for pickup.', 'stern', 'open')] },
    ],
  },
  ...trainFilms,
  redRun: { music:'express', shots:[] },
  blueRun: { music:'screening', shots:[] },
  marsContact: {
    music: 'contact', duration: 13.36, segue: 'wardens',
    shots: [
      { at: 0, art: 'crater' },
      { at: 3.74, art: 'blades', lead: .42, lines: [
        say('mira', 'Two by the capsule! Draw them apart!', 'shout', 'wide')] },
      { at: CRATER_CUTS.cockpit, art: 'cockpit' },
      { at: CRATER_CUTS.evade, art: 'evade' },
      { at: CRATER_CUTS.counterfire, art: 'counterfire' },
      { at: CRATER_CUTS.deflect, art: 'deflect' },
    ],
  },
  /** Home, with the missing half aboard. */
  homecoming: {
    music: 'drydock', duration: 52, segue: 'harbor',
    shots: [
      { art: 'harbor', move: IN, hold: 1.2, caption: 'ISV Orihime\nIce docks', lines: [say('juno', 'Drydock, this is Blue One. We have the spindle. Clear us to land.', 'stern', 'wide')] },
      { art: 'council', move: IN, lines: [
        say('adeyemi', 'Captain, in four hundred and twelve days, we issue the last rations on Earth.', 'stern'),
        say('maro', 'Then we sail tonight, Director.', 'stern')] },
      { art: 'loomTest', lines: [
        say('mira', 'This is the Loom. It can open a fold, but it collapses in under a second.', 'stern', 'wide'),
        say('maro', 'What does the Spindle do?', 'stern', 'wide'),
        say('mira', 'It holds the fold open long enough to fly a battleship through.', 'calm', 'wide')] },
      { art: 'shipIce', move: RISE, lines: [
        say('narrator', 'Beneath twelve metres of ice lay Earth’s last battleship.'),
        say('narrator', 'We named her for the weaver star. Orihime.')] },
      { art: 'raid', hold: 1.6, move: PAN, lines: [
        say('kaito', 'They followed us from Mars! Troopships coming down on the dock!', 'shout'),
        say('maro', 'Get that spindle aboard Orihime. I’ll hold the dock until you’re through.', 'stern', 'tight')] },
    ],
  },
  launch: {
    music: 'icebreak', duration: 41,
    shots: [
      { art: 'bridge', move: IN, lines: [
        say('mira', 'Reactor is lit. She is grumbling, but she is lit.', 'warm'),
        say('kaito', 'More of them overhead, Captain. A whole wing.', 'shock'),
        transmit(say('maro', 'Then they are in time to wave us off. All hands, stations.', 'stern', 'tight'), 2.11, true)] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Engineer. Break the ice.', 'stern', 'wide')] },
      { art: 'launch', hold: 3.5, move: RISE },
      { art: 'closeup', on: 'juno', lines: [say('juno', 'Look at her. Look at her go!', 'warm')] },
      { art: 'flyby', hold: 1.5, move: PAN, lines: [
        say('adeyemi', 'Orihime, this is Earth. Everyone who can stand is standing. Come back to us.', 'sad'),
        transmit(say('maro', 'Keep a lamp in the window, Director.', 'warm'))] },
      { art: 'title', hold: 4 },
    ],
  },
  dawn: firstLight,
  actTwo: {
    music: 'earthset', duration: ENTRANCES.actTwo.end, segue: 'home',
    shots: [
      { art: 'lunarEye', at: 0 },
      { art: 'earthset', at: ENTRANCES.actTwo.cut },
    ],
  },
  /** Before the first course that needs the loom. The jump itself follows, and the crew fly it. */
  firstJump: {
    music: 'wonder',
    shots: [
      { art: 'bridge', move: IN, lines: [
        say('mira', 'The loom is warm, Captain. The last thing we sent through one was a probe. We are still finding pieces of it.', 'warm'),
        say('maro', 'Then we shall be more careful than the probe.', 'calm')] },
      { art: 'loom', move: PAN, lines: [
        say('mira', 'We call it a tacking stitch. Short, loose, and you do not look at it too closely.', 'calm'),
        say('juno', 'And if it comes undone?', 'shock'),
        say('mira', 'Then nobody aboard will ever be late for anything again.', 'warm', 'tight')] },
      { art: 'closeup', on: 'maro', lines: [transmit(say('maro', 'All hands to the thread. We pull together, or we do not go. Engineer, start the loom.', 'stern', 'tight'))] },
    ],
  },
  /** Played by client/jump.ts, which knows where the ship is bound. */
  jump: { music: 'transit', shots: [] },
  /** Interactive return to the flight deck. The crew choose the next order. */
  rollCall: { music: 'rollcall', shots: [] },
  message: {
    music: 'lys', duration: 39.86,
    shots: [
      { art: 'spindle', move: IN, lines: [say('reyes', 'It’s answering the signal. Listen.', 'calm', 'wide')] },
      { art: 'closeup', on: 'ilma', lines: [
        say('ilma', 'To whoever found my Spindle. I am Ilma, of Lys.', 'sad'),
        say('ilma', 'We built the Pall to shelter dying stars. The Regency stole it.', 'sad')] },
      { art: 'galaxy', move: IN, lines: [
        say('ilma', 'I can free your sun. Bring the Spindle to me, before the last thread closes.', 'sad', 'wide'),
        say('kaito', 'How far?', 'shock'),
        say('pip', 'Lys is in Andromeda. Two and a half million light years.', 'calm')] },
      { art: 'closeup', on: 'maro', lines: [
        say('mira', 'The Spindle fits the loom we built for Orihime. We can reach her.', 'warm'),
        say('maro', 'Then set course for Orihime. We leave for Lys as soon as we’re aboard.', 'stern', 'tight')] },
    ],
  },
  carrionIn: {
    music: 'menace',
    shots: [
      { art: 'enemyFleet', move: PAN, caption: 'Regency transmission intercepted\nCall sign   /   Carrion', lines: [
        say('kaito', 'There she is. She still has the Penelope\'s lines hanging from her jaw.', 'stern'),
        say('mira', 'My brother was aboard the Ardent.', 'sad', 'tight')] },
      { art: 'closeup', on: 'maro', lines: [transmit(say('maro', 'Then this is for the Ardent, and for the Penelope. We will do it properly. Turrets first, then the heart.', 'stern', 'wide'))] },
    ],
  },
  carrionOut: {
    music: 'lament',
    shots: [
      { art: 'grave', move: OUT, lines: [
        say('juno', 'She is going down into the storm. All of her.', 'shock', 'wide'),
        say('reyes', 'There were eight hundred people aboard that ship.', 'sad'),
        say('kaito', 'There were eleven thousand aboard ours.', 'stern', 'tight'),
        say('reyes', 'I know, lad. I can count both.', 'sad')] },
      { art: 'throne', move: IN, lines: [
        say('vael', 'A single ship. They have sent a single ship.', 'calm'),
        say('corvane', 'It has sunk the Carrion, Regent.', 'stern'),
        say('vael', 'Then it is a single ship with good luck. Tell Commander Vane to finish it at the Nightforge.', 'stern', 'tight')] },
    ],
  },
  forgeIn: inside,
  atGate,
  firstCut: challenge,
  forgeOut: nightfall,
  actThree: {
    music: 'solitude', duration: ENTRANCES.actThree.end, segue: 'home',
    shots: [
      { art: 'lastEmber', at: 0 },
      { art: 'beyondPluto', at: ENTRANCES.actThree.cut },
    ],
  },
  reefIn: longWatch,
  reefOut: orders,
  glassIn: {
    music: 'glass',
    shots: [
      { art: 'desert', move: PAN, caption: '352 days left', lines: [
        say('juno', 'Another sun. We are standing under another sun.', 'warm'),
        say('reyes', 'The drive needs lens crystal, and that desert is made of it. So is whatever is moving under the sand.', 'stern')] },
      { art: 'mess', move: IN, lines: [
        say('pip', 'Statistically, someone will be eaten. I have started a list.', 'calm'),
        say('mira', 'Take your name off the top and carry the drill, Pip.', 'warm')] },
    ],
  },
  glassOut: {
    music: 'lament',
    shots: [
      { art: 'desert', move: OUT, lines: [
        say('kaito', 'It was not guarding the crystal. It was guarding those. They are eggs.', 'sad'),
        say('reyes', 'Leave them the shade. We have what we came for.', 'warm')] },
      { art: 'closeup', on: 'maro', lines: [
        say('maro', 'Doctor. How long?', 'stern'),
        say('reyes', 'If you rest, a year. If you do not rest, less.', 'sad'),
        say('maro', 'A year is what everyone has. Not a word to the crew.', 'stern', 'tight')] },
    ],
  },
  choirIn: {
    music: 'choir',
    shots: [
      { art: 'choir', move: IN, caption: '330 days left', lines: [
        say('pip', 'The nebula is singing. I do not have a setting for that.', 'calm'),
        say('juno', 'I have lost two buoys in there. They did not break. They just stopped answering.', 'shock'),
        say('maro', 'It is the only road to the Rim. Quietly, then. Rig for silent running.', 'stern')] },
    ],
  },
  choirOut: {
    music: 'choir',
    shots: [
      { art: 'answer', move: OUT, lead: 1.45, hold: 2.84, lines: [
        heardIt,
        say('juno', 'It let us go, in the end. Did you hear? It changed the song.', 'sad', 'tight')] },
      rimOrder,
    ],
  },
  choirLost: {
    music: 'choir', recordings: 'choirOut',
    shots: [
      { art: 'silence', move: PAN, lead: 2.25, hold: 3.1, lines: [heardIt] },
      rimOrder,
    ],
  },
  gateIn: {
    music: 'gate',
    shots: [
      { art: 'enemyFleet', move: IN, caption: '309 days left', lines: [
        say('corvane', 'Captain of the Orihime. I am Corvane. Behind me is the last star of your galaxy. I am ordered to see you never pass it.', 'stern'),
        transmit(say('maro', 'General. I have a sun to fetch. Will you stand aside?', 'stern')),
        say('corvane', 'I cannot. I think you knew that.', 'sad'),
        transmit(say('maro', 'I did. It seemed polite to ask.', 'warm', 'tight'))] },
      { art: 'bridge', move: IN, lines: [transmit(say('maro', 'All hands. This is the last wall. On the other side of it there is nothing at all, and we are going through that too.', 'stern', 'open'))] },
    ],
  },
  gateOut: {
    music: 'gate',
    shots: [
      { art: 'enemyBridge', move: OUT, lines: [
        say('corvane', 'Well fought. The Regent will tell my people that I failed. Tell yours that I did not mind losing to you.', 'sad'),
        transmit(say('maro', 'I will tell them your name, General.', 'sad'))] },
      { art: 'grave', hold: 3, move: OUT },
    ],
  },
  crossing: {
    music: 'finale',
    shots: [
      { art: 'mess', move: IN, lines: [
        say('pip', 'Last call before we leave the galaxy. One minute each. The queue is very long.', 'calm'),
        say('mira', 'Mama? It is me. Yes, I am eating.', 'warm'),
        say('kaito', 'There is nobody on my list. I will just listen, if that is all right.', 'sad'),
        say('juno', 'Then come and shout at my sisters with me. There are five of them. They will adore you.', 'warm')] },
      { art: 'closeup', on: 'adeyemi', lines: [
        say('adeyemi', 'Captain. Three hundred and one days. The lamp is still in the window.', 'warm'),
        transmit(say('maro', 'I can see it from here, old friend.', 'sad', 'tight'))] },
      { art: 'crossing', move: OUT, lines: [
        say('narrator', 'Behind them lay every place a human being had ever stood. Ahead there was only the dark, and one small light in it.')] },
      { art: 'stitch', hold: 3.5, move: IN, lines: [say('maro', 'Take us out, Engineer. All the way out.', 'stern')] },
      { art: 'galaxy', hold: 2, move: OUT, caption: 'End of Act III', lines: [
        say('narrator', 'Two and a half million light years remain. Orihime, sail on. Three hundred and one days.')] },
      { art: 'title', hold: 5 },
    ],
  },
  // Closing reel. The motif is passed between the two lamps on the oboe
  // phrase, then the fleet crosses the lens with the rise of the strings.
  afterglow: {
    music:'afterglow', duration:76,
    shots:[
      {at:0,art:'receiverLamp'},
      {at:4.71,art:'sisters'},
      {at:13.85,art:'orange'},
      {at:21.24,art:'logbook'},
      {at:28.73,art:'windowLamp'},
      {at:33.25,art:'earthlight'},
      {at:40.14,art:'outbound'},
      {at:47.6,art:'honourFlight'},
      {at:54.4,art:'ledger'},
      {at:61.1,art:'lookout'},
      {at:68.68,art:'lonelyStar'},
    ],
  },
  secretBox: {
    music: 'toybox',
    shots: [
      { art: 'box', move: IN, lines: [
        say('pip', 'It is a music box. Somebody carried this all the way to Mars.', 'calm'),
        say('juno', 'Why does the tune make me feel so small?', 'shock'),
        say('kaito', 'Juno. I do not think we are getting bigger. I think the box is.', 'shock', 'tight')] },
    ],
  },
  secretPenelope: {
    music: 'penelope',
    shots: [
      // This diversion is reachable before the main interception at Jupiter.
      { art: 'derelict', move: PAN, caption: 'Recovered Regency tow order\nCarrion   /   Release tow', lead: 1.85, lines: [
        say('kaito', 'Hull reads Penelope. The Carrion dragged her here, and then cut her loose.', 'sad', 'wide'),
        transmit(say('maro', 'I would like to know what my son was doing, at the end. If you would.', 'sad', 'tight'))] },
    ],
  },
  penelopeLog: {
    music: 'lament',
    shots: [
      { art: 'derelict', move: IN, lines: [
        say('reyes', 'The log runs nine more hours after the reactor died. He got forty people into the boats, and then he went back for the cook.', 'sad'),
        transmit(say('maro', 'Yes. That is him. Thank you. Bring the log home.', 'sad', 'tight'))] },
    ],
  },
  secretVault: {
    music: 'wonder',
    shots: [
      { art: 'vault', move: IN, lines: [
        say('mira', 'It is hollow. The whole comet is hollow, and somebody left the lights on.', 'warm'),
        say('pip', 'Weaver script. It says: take what you need, and leave a light for the next.', 'calm')] },
    ],
  },
} satisfies Record<string, Scene>;

export type SceneId = keyof typeof SCENES;
export const sceneOf = (id: SceneId): Scene => SCENES[id];
