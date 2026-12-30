import times from './voice-times.json' with { type: 'json' };
import { CHALLENGE, NIGHT, PIER } from './nightforge.ts';
import { SIGNAL } from './passage.ts';
import { SUN } from './luna.ts';
import { ARRIVAL, ORDERS, WATCH } from './reef.ts';
import { LOOM } from './loom.ts';
import { readingTime, sceneLine } from './voice.ts';
import { sceneOf, type Line, type SceneId, type ShotArt } from './scenes.ts';

export const GAP = 0.45;
/** Return to the action mid-line. Camera, engine and transit effects share this clock. */
export const cutToAction = (from: number, len: number) => from + len * .55;
export const lineTime = (id: string, text: string) => (times as Record<string, number>)[id] ?? readingTime(text);
export interface Cue extends Line {
  clip: string;
  shot: number;
  line: number;
  from: number;
  len: number;
}
/** Absolute score time drives the chair in both a wide view and its
 * close-up, including when the player scrubs backwards through the cut. */
export interface Transmission { t:number; len:number; insert:boolean }
export function transmission(cues:readonly Cue[],time:number):Transmission|undefined {
  for(const cue of cues){
    if(!cue.channel)continue;
    const t=time-cue.from-cue.channel.offset;
    const len=cue.len-cue.channel.offset;
    if(t>=-.56 && t<len+.36)return {t,len,insert:cue.channel.insert};
  }
}

export interface Effect {
  from: number;
  name: string;
  level: number;
  pan: number;
}

// Seconds from the establishing shot, including any cutaways. A flyby peaks a second in.
type Sound = [seconds: number, file: string, gain: number, pan?: number];
const footfalls=Array.from({length:ARRIVAL.landings},(_,i):Sound=>{
  const from=ARRIVAL.heel-ORDERS.glass+i*ARRIVAL.step-.036;
  const weight=[.056,.09,.168,.203,.267,.153,.174,.151,.128,.117,.081][i]!;
  return [from,'deck_boot_'+[0,3,1,2,0,1,3,2,1,0,3][i],weight,.041*i-.18];
});
const knocks=(mark:number,level:number,pan:number):Sound[]=>[
  [mark-SIGNAL.lead,'rap',level,pan],
  [mark+SIGNAL.gap-SIGNAL.lead,'reply_rap',level*.91,pan],
];
const SOUNDS: Partial<Record<ShotArt, Sound[]>> = {
  lunarEye: [[2.42, 'burn', .128, .19]],
  earthset: [[.55, 'wake_line', .058, -.39], [2.29, 'kite_pass', .044, .37]],
  lastEmber: [[.08, 'ejecta', .031, .21], ...knocks(SIGNAL.ember, .127, -.23)],
  beyondPluto: [[.04, 'burn', .089, -.14]],
  eastLine:[[0,'wind_loop',.28],[7.32,'enemy_bolt',.22,.47],[7.77,'rock_break',.29,-.32],[23.91,'hull',.27],
    [32.29,'wind_loop',.164,.14],...knocks(SIGNAL.roof,.68,.08)],
  schoolTrain:[[0,'hull',.43,-.18],[.3,'burn',.41,.48]],
  platform:[[0,'wind_loop',.19],[9.11,'pen_strokes',.162,.13],
    [27.71,'letter',.122,-.21],[30.37,'flutter',.157,-.16],[32.98,'turn_page',.238,-.26]],
  listSignal:[[.1,'bridge',.17],...knocks(SIGNAL.ferry,.51,-.08),[24.89,'transmit',.15]],
  homeSignal:[[0,'bridge',.16],[15.1,'telemetry',.09,.39],[38.87,'release_key',.14]],
  batteryLine:[[.02,'hull',.26],[.98,'flyby',.28,-.34]],
  colony:[[.04,'loom_drive',.08]],
  missedFold: [[.31,'unfold',.38,-.25],[WATCH.tear-.1,'hull',.39,-.28],[WATCH.fire-.36,'overload',.26,.29],
    [WATCH.fire+.19,'damage_control',.25,.35],[WATCH.engine-.22,'burn',.32,-.36],[WATCH.engine+1,'rock_break',.115,-.47]],
  surge:[[0,'bridge',.12],[.02,'hull',.14,.22],[WATCH.intercom-WATCH.recover-.036,'channel_open',.138,-.19]],
  cutPower:[[.03,'loom_drive',.07],[WATCH.off-WATCH.isolate-.37,'lever',.35],[WATCH.off-WATCH.isolate-.08,'catch',.46,.28]],
  reliefBand: [[0,'bridge',.19],[WATCH.hail-WATCH.desk,'watch_call',.21,-.48],
    [WATCH.second-WATCH.desk,'watch_call',.28,.37],[WATCH.chorus-WATCH.desk,'watch_call',.15,-.3],
    [WATCH.reply-WATCH.desk,'watch_call',.48,-.25],[WATCH.pass-WATCH.desk-1.44,'wake_line',.64,.36]],
  reef: [[.12,'hull',.083,-.4],[2.24,'watch_call',.058,.52]],
  tornDecks: [[.07,'hull',.18,-.54],[1.07,'watch_call',.073,.38]],
  blindStern: [[.13,'burn',.11,-.22]],
  breakPort: [[.88,'hull',.48],[1.42,'flyby',.29,-.55]],
  deadWatch: [[.03,'hull',.154,-.43],[2.03,'watch_call',.135,.31]],
  lastOrders: [[0,'bridge',.12],[ORDERS.patch-ORDERS.log-.34,'lever',.20,-.33],
    [ORDERS.live-ORDERS.log-.036,'channel_open',.245,-.17],[ORDERS.off-ORDERS.log-.036,'channel_clear',.159,-.1]],
  fourthStar: [[0,'bridge',.15,.13],[ORDERS.unlock-ORDERS.glass-.036,'door_part',.222,-.27],
    [ORDERS.close-ORDERS.glass-.036,'door_seal',.116,.26],...footfalls],
  forge: [[.42,'hull',.11,-.25],[6.31,'loom_drive',.078,.33],[8.44,'bridge',.15,-.12],
    [16.81,'flyby',.19,-.4]],
  twoSeats: [[.02,'bridge',.147,.25],[8.86,'telemetry',.052,-.38]],
  slipstream: [[.12,'burn',.31,.33],[2.31,'flyby',.23,-.38],[3.87,'loom_drive',.16,.29]],
  parleyCourt:[[0,'kiln',.073],[20.8,'kiln',.098,.23],[39.46,'regency_ring',.18,-.13]],
  departure:[[0,'loom_drive',.13],[1.42,'flyby',.32,.32]],
  bladeSalute: [[0,'kiln',.082,.17],[CHALLENGE.lift+.07,'swing_light',.077,-.23],
    [4.39,'regency_ring',.26,-.16],[CHALLENGE.signal-.28,'swing_light',.11,.38],
    [CHALLENGE.flick-.16,'swing_heavy',.119,-.21],[CHALLENGE.flick-.36,'regency_guard',.28,.12]],
  theOffer: [
    [0,'kiln',.085,-.26],[PIER.steel-.695,'fallen_steel',.59,-.31],
    [PIER.memoryOut-.74,'kiln',.137,.21],
    [PIER.unseal-.046,'hatch_part',.138,-.14],[PIER.hoist-.04,'door_part',.17,.08],
    [PIER.raised-.49,'lever',.143,-.06],
    [PIER.wheel-.36,'kiln',.115,-.27],[PIER.wheel+.56,'open_valve',.169,.21],
    [PIER.flow-.16,'loom',.116,-.36],[135.49,'pawl',.292,.2],
    [PIER.edge-.38,'swing_light',.075,-.35],[PIER.pawl-.108,'sword_brace',.47,-.32],
    [PIER.break-.108,'sword_shear',.6,.22],[PIER.break-.02,'regency_ring',.23,.21],
    [PIER.break+.26,'rock_break',.17,-.38],[145.97,'kiln',.115,-.17],
    [161.9,'tremor',.096,.32],[166.8,'kiln',.073,.29],
    [PIER.clear-.37,'bridge',.062,-.17],[PIER.first-.05,'rap',.71,.26],
    [PIER.second-.05,'reply_rap',.69,.18],[PIER.back+.33,'kiln',.061,-.18],
    [PIER.launch-.21,'beam',.27,.28],[PIER.fire-.19,'steam_jet',.198,.38],
    [PIER.fire+1.22,'slag',.191,-.45],[PIER.core-.21,'beam',.31,.34],
    [PIER.light-.46,'loom',.154,-.21],[PIER.warm+.6,'lever',.21,-.34],
    [PIER.face-.19,'slag',.13,.33],[PIER.release-.22,'burn',.19,-.25],
  ],
  harborWatch: [
    [0,'past_tide',.2,.26],[NIGHT.race-PIER.memoryIn,'running',.47,-.38],
    [10.21,'quayside',.2,-.19],[10.31,'running',.28,.26],[NIGHT.win-PIER.memoryIn-.65,'ferry_bell',.27,-.27],
    [NIGHT.ice-PIER.memoryIn-.32,'icebound',.205,-.39],
    [NIGHT.aisle-PIER.memoryIn-.33,'gangway',.201,.14],[33.04,'port_wind',.14,.39],
    [39.59,'flutter',.128,.17],[44.76,'port_wind',.1,-.32],
    [NIGHT.push-PIER.memoryIn-.13,'ice_parts',.346,.19],[50.27,'rock_break',.22,-.4],
    [50.29,'wake',.38,-.27],[54.42,'quayside',.249,.21],[60.13,'fog_horn',.24,.13],
  ],
  eclipse: [[.23,'hull',.285,-.22],[3.48,'flyby',.34,.37],[12.77,'burn',.19,.22],
    [NIGHT.shadow-NIGHT.fleet-.49,'beam',.101,-.24],[20.44,'tremor',.17,.1]],
  breakFree: [[0,'running',.45,-.28],[.42,'hull',.26],[PIER.ferry-PIER.run-.9,'door_part',.24,.29],
    [6.52,'door_part',.29,-.32]],
  lastLaunch:[[.03,'hull',.28,.14],[1.2,'burn',.17,.26]],
  forgeFall: [[.04,'hull',.24,-.24],[1.62,'burn',.24,-.26],[3.73,'flyby',.36,.41],
    [PIER.impact-PIER.launch-.66,'implosion',.31],[4.93,'boom_small',.184,.39],[5.28,'rock_break',.18,-.41]],
  frostBell: [[0,'hillwind',.17,.29]],
  hearsHer: [[.02,'bridge',.13,.18]],
  seaLetter: [[0,'sea_air',.51],[3,'letter',.3,.13],[11.19,'flutter',.17,-.15],
    [PIER.turn-PIER.letter-.38,'turn_page',.33,.15],[28.47,'flutter',.19],
    [PIER.place-PIER.letter+.74,'fog_horn',.27,-.21]],
  threadCall: [[.02,'loom_drive',.07,.21],[7.51,'loom',.1,-.21],[11.58,'knot',.22,-.14]],
  firstStitch: [[.17,'fold',.38,-.1],[3.86,'burn',.21,.19]],
  stitch: [[0,'loom_drive',.13,.21],[5.16,'fold',.31,-.16]],
  choir: [[.35,'choir_call',.14,.22]],
  answer: [[.36,'buoy',.44,-.34],[1.42,'buoy',.26,.21],[12.55,'choir_reply',.28,.18]],
  silence: [[.4,'buoy_lost',.37,-.36]],
  receiverLamp: [[.11,'tuning',.26,.13],[1.84,'radio_open',.19,.11]],
  windowLamp: [[0,'hillwind',.122,-.26]],
  outbound: [[.02,'burn',.22,-.24]],
  honourFlight: [[2.24,'kite_pass',.205,-.22],[3.73,'kite_pass',.118,.31]],
  ferry: [[0, 'quay', .46], [6.4, 'radio_close', .06, -.6], [7.82, 'radio_close', .09, .4]],
  watch: [[0, 'telemetry', .27], [3.25, 'radio_open', .08, .3]],
  intrusion: [[0, 'infall', .35], [3.64, 'burn', .18, -.4]],
  parley: [[.75, 'loom', .15], [3.72, 'charge', .14]],
  picket: [[0, 'radio_open', .17, -.2], [.08, 'burn', .35, .2], [2.8, 'flyby', .44, -.52], [5.64, 'lock', .32]],
  crossfire: [
    [.02, 'battery', .68, -.46], [.24, 'hit_big', .31, .2], [.63, 'shell_2', .41, -.22], [.91, 'shell_3', .32, -.49],
    [1.05, 'hull', .45, .52], [1.53, 'hit_big', .42, .44], [1.89, 'boom_small', .52, .29],
    [2.42, 'enemy_shell', .61, .52], [2.68, 'shoot_lancer', .45, .34], [2.96, 'hull', .72, -.35],
    [3.17, 'flyby', .51, -.22], [4.24, 'enemy_shell', .7, .52], [4.52, 'boom_small_3', .38, -.4],
    [4.81, 'hit_big', .4, -.31], [5.11, 'boom_big', .61, -.35],
  ],
  lastLight: [[0, 'hull', .56, -.29], [.27, 'burn', .34], [2.51, 'boom_big', .25, .45], [4.24, 'radio_close', .11]],
  unspool: [[0, 'loom_drive', .36], [1.26, 'charge', .15, -.4], [3.58, 'loom', .2, .24]],
  weft: [[.11, 'burn', .33, .36], [3.9, 'fold', .19, -.4]],
  sunDim: [[0, 'burn', .3, -.3], [4.7, 'warp', .2]],
  shadow: [[0, 'loom', .18], [.13, 'burn', .22, .1]],
  noon: [[0, 'ice_wind', .31], [1.15, 'alarm', .056, -.2], [2.78, 'radio_open', .08, .38], [3.46, 'radio_open', .08, -.4]],
  frost: [[1.17, 'rock_break', .11, .34], [4.64, 'rock_hit', .12, -.45]],
  earthIce: [[0, 'engine_loop', .15, -.47], [0, 'ice_steps', .36], [4.87, 'door', .13, -.4]],
  shelter: [[0, 'district', .37]],
  harvest: [[0, 'grow_room', .26]],
  receiver: [[0, 'telemetry', .3], [2.45, 'radio_open', .24, .1], [3.22, 'loom', .23]],
  capsule: [[.5, 'loom', .2], [3.7, 'telemetry', .21]],
  saturnLine: [[0, 'burn', 0.45, 0.25], [1.6, 'shell', 0.22, -0.65], [3.4, 'hull', 0.17, -0.25]],
  magpie: [[0.06, 'radio_open', 0.13], [.2, 'telemetry', .18]],
  passage: [[0, 'loom', .18, .28], [.2, 'telemetry', .18]],
  transit: [[0, 'burn', .44, -.35], [.52, 'flyby', .33, .16], [1.8, 'fold', .54, .3]],
  formation: [[0, 'burn', .36, -.46], [2.49, 'shell', .19, .35]],
  warBridge: [[0.17, 'radio_open', 0.17, -0.4], [.2, 'telemetry', .14]],
  penelopeHit: [[0, 'general_quarters', .58, -.13], [.05, 'hull', .28, .41], [2.86, 'hit_big', .22, -.44]],
  scramble: [[.85, 'flyby', .68, -.4], [.9, 'enemy_bolt', .29, .56], [1.32, 'enemy_bolt_3', .28, .4],
    [1.7, 'hull', .29, .32], [2.23, 'flyby', .4, .45], [2.58, 'enemy_bolt_2', .34, -.12], [2.9, 'boom_small', .38, .23]],
  pursuit: [
    [0, 'flyby', .81, .58], [.65, 'shoot_wing', .65, .4], [.89, 'shoot_wing_2', .62, .32],
    [1.13, 'shoot_wing_3', .57, .21], [1.37, 'shoot_wing', .52, .13], [1.61, 'shoot_wing_2', .57, .06],
    [1.85, 'boom_small_2', .66, -.34], [2.44, 'enemy_bolt', .38, -.46], [2.57, 'flyby', .6, -.6],
    [2.82, 'enemy_bolt_2', .41, -.19], [3.2, 'enemy_bolt_3', .39, .06], [3.58, 'enemy_bolt', .42, .27],
    [4.15, 'hull', .52, .31], [4.19, 'boom_small_3', .35, .24],
  ],
  gunnery: [[1.9, 'lock', .36], [2.72, 'battery', .84, -.16], [2.9, 'shell_2', .62, .09], [3.08, 'shell_3', .59, .29]],
  broadside: [[.24, 'battery', .56, -.5], [.68, 'enemy_shell', .46, .52], [1.15, 'shell', .41, -.39],
    [1.5, 'hull', .4, -.52], [1.9, 'boom_small', .37, .45], [2.1, 'boom_big', .54, -.36], [2.6, 'hull', .64, .29],
    [2.68, 'boom_small_2', .49, .36], [3.22, 'flyby', .37, -.45]],
  breach: [[0, 'shell_3', .44, -.57], [.18, 'hull', .78, .28], [.62, 'hit_big', .48, .29],
    [.81, 'rock_break', .32], [1.12, 'boom_small', .46, .2], [3.7, 'flyby', .58, -.57]],
  chargeLine: [[0, 'burn', .52], [2.62, 'battery', .27, -.36], [3.8, 'flyby', .65, .42],
    [3.91, 'enemy_shell', .36, .5], [4.3, 'hull', .47, -.58]],
  eject: [[.02, 'rock_break', .38, -.11], [.08, 'hull', .38, .18], [.34, 'burn', .22, .47], [.61, 'mayday', .64, -.14]],
  struck: [[.14, 'hull', .64], [.46, 'hit_big', .49, .19], [.78, 'boom_small_3', .31, -.39], [1.2, 'alarm', .2]],
  carrionFire: [[.01, 'prime', .61], [1.7, 'sweep', .77], [1.75, 'burn', .38]],
  fleetDies: [[0.48, 'hull', 0.72, -0.38], [0.8, 'boom_big', 0.52, -0.1], [1.44, 'hull', 0.6, 0.25], [2.2, 'boom_big', 0.6, 0.68]],
  intercept: [[0, 'flyby', 0.4, 0.3], [3.1, 'shoot_lancer', 0.42, 0.66], [3.52, 'shoot_lancer', .36, .4],
    [3.76, 'hull', 0.74, -0.3], [6.85, 'fold', 0.42], [8.66, 'damage_control', .27]],
  tether: [[.25, 'missile', .49, -.3], [.58, 'flak_2', .45, -.24], [.87, 'hit_big', .52, .34],
    [1.05, 'flak', .42, -.12], [1.31, 'hit', .46, .51], [1.75, 'hit_big', .42, .29], [2.23, 'hull', .41, .43], [3.16, 'rock_break', .38]],
  turnAway: [[0, 'burn', 0.62], [0.36, 'hull', 0.26, -0.6]],
  alone: [[0, 'burn', .17, -.34], [2.37, 'rock_hit', .09, .48]],
  entry: [[0, 'burn', 0.64], [1.85, 'flyby', 0.6, 0.32]],
  impact: [[1.34, 'hull', 0.9], [1.42, 'boom_big', 0.41], [1.62, 'ejecta', .43], [2.24, 'rock_break', 0.26, 0.3]],
  magpieAfter: [[0, 'damage_control', .31], [.46, 'radio_open', .12, -.26], [8.2, 'telemetry', .1, .28]],
  marsOrbit: [[0, 'bridge', .23], [1.19, 'telemetry', .11, .35]],
  marsDrop: [[0, 'burn', .31, -.34], [.12, 'flyby', .31, .21]],
  crater: [[0, 'wind_loop', .27], [.2, 'telemetry', .16], [1.19, 'swing_heavy', .3, -.48],
    [1.64, 'slam', .72, -.45], [1.68, 'rock_break', .52, -.52], [3.18, 'swing_heavy', .42, .34]],
  blades: [[0, 'slam', .66, .41], [.06, 'rock_break', .39, .37], [.29, 'radio_open', .12],
    [1.86, 'swing_light', .5, -.22], [2.07, 'lock', .27, -.25], [3.06, 'swing_heavy', .42, .46]],
  cockpit: [[0, 'wind_loop', .17], [.23,'telemetry',.12,-.24],[.60, 'lock', .26, .34], [.96, 'rock_hit', .42, .33]],
  evade: [[.29, 'dodge', .63, -.42], [.31, 'burn', .43, -.37], [.52, 'swing_heavy', .78, -.14],
    [.79, 'rock_break', .42, -.18], [1.54, 'slam', .62, -.4], [1.6, 'rock_hit', .36, -.32], [2.14, 'dodge', .34, .34]],
  counterfire: [[.19,'shoot_strider',.57,.35],[.35,'shoot_strider_2',.54,.28],[.41,'rock_hit',.38,-.21],
    [.50,'shoot_strider_3',.57,.35],[.67,'shoot_strider',.54,.28],[.81,'rock_break',.42,-.31],
    [1.04,'rock_hit',.37,-.22],[1.2,'shoot_strider_2',.61,.35],[1.3,'slam',.32,-.27]],
  deflect: [[.04,'swing_light',.42,-.38],[.16,'parry',.74,-.23],[.18,'block',.45,-.27],[.45,'wind_loop',.21]],
  spindle: [[0.1, 'telemetry', .13, .2], [0.61, 'loom', 0.28], [3.98, 'radio_open', .15]],
  harbor: [[0, 'burn', .24, -.35], [4.7, 'wind_loop', .09], [5.92, 'door', .31]],
  council: [[.02, 'bridge', .18]],
  loom: [[.12, 'loom_drive', .14], [3.65, 'telemetry', .16, -.27]],
  loomTest: [
    [0, 'bridge', .15], [1.58, 'telemetry', .21, -.2], [LOOM.test - .59, 'charge', .19],
    [LOOM.test, 'loom', .18], [LOOM.fail, 'radio_close', .3], [LOOM.fail + .07, 'jam', .16],
    [LOOM.project, 'telemetry', .19, .22], [LOOM.lock, 'lock', .26], [LOOM.lock, 'loom_drive', .21],
    [LOOM.fly + .67, 'unfold', .17], [LOOM.fly + 2.3, 'flyby', .16, .35],
  ],
  shipIce: [[0, 'ice_wind', .15], [6.33, 'rock_break', .14, .34]],
  raid: [[0.1, 'flyby', 0.5, -0.5], [1.36, 'hull', 0.33, 0.38], [8.98, 'flyby', .29, -.43], [10.15, 'burn', .16, .19]],
  bridge: [[0, 'bridge', .19]],
  launch: [[0, 'burn', 0.63], [1.2, 'rock_break', 0.4, -0.26], [2.03, 'rock_break', 0.45, 0.26]],
  breakaway: [[.29,'hull',.2,-.61],[SUN.cut-2.2,'hawser',.31,.26],[6.4,'burn',.18,.55]],
  redLine: [[0,'bridge',.16],[SUN.cover-SUN.bridge,'catch',.31,-.21],[13.41,'lever',.18,-.2]],
  overdrive: [[.08,'bridge',.13],[2.97,'loom_drive',.16],[4.21,'lever',.26,-.38],
    [SUN.hundred-SUN.route-.05,'catch',.19,-.3],[SUN.overload-SUN.route-.14,'overload',.34,.18]],
  cannon: [[.01,'burn',.12,-.4],[2.76,'charge',.26]],
  fire: [[.55,'cannon',.76],[.82,'boom_small',.23,.46],[2.5,'hull',.48,.56]],
  fireOrder:[[0,'bridge',.063]],
  blindFlight: [[.61,'bridge',.076],[SUN.shake-SUN.dark-.73,'tremor',.175,.18]],
  ashFall: [[.69,'burn',.069,-.47]],
};

/** Shots with a score land on bar lines. Elsewhere the edit follows the recorded takes. */
export function edit(id: SceneId) {
  const scene = sceneOf(id);
  const starts: number[] = [];
  const cues: Cue[] = [];
  const effects: Effect[] = [];
  let at = 0;
  scene.shots.forEach((s, shot) => {
    at = s.at ?? at;
    starts.push(at);
    if (id === 'rearguard' && s.art === 'closeup') {
      // Keep the Penelope's alarm inside her hull. The reverse shot is aboard the Magpie.
      if (s.on === 'elias') effects.push({ from: at, name: 'distress', level: .41, pan: -.21 });
      if (s.on === 'maro') effects.push({ from: at, name: 'bridge', level: .15, pan: .12 });
    }
    if (id === 'launch' && s.art === 'closeup' && s.on === 'juno') {
      effects.push({ from: at, name: 'bridge', level: .17, pan: 0 });
    }
    for (const [offset, name, level, pan = 0] of SOUNDS[s.art] ?? []) {
      effects.push({ from: at + offset, name, level, pan });
    }
    for (const cut of s.inserts ?? []) {
      for (const [offset,name,level,pan=0] of SOUNDS[cut.art] ?? [])
        effects.push({from:cut.from+offset,name,level,pan});
    }
    at += s.lead ?? 0.6;
    s.lines?.forEach((l, line) => {
      at = l.at ?? at;
      const clip = sceneLine(id, shot, line);
      const len = lineTime(clip, l.text);
      cues.push({ ...l, clip, shot, line, from: at, len });
      if(l.channel)effects.push({from:at+l.channel.offset-.036,name:'channel_open',level:l.channel.insert?.135:.071,pan:-.18});
      if (s.outro && line === s.lines!.length - 1) {
        for (const [offset, name, level, pan = 0] of SOUNDS[s.outro] ?? []) {
          effects.push({ from: cutToAction(at, len) + offset, name, level, pan });
        }
      }
      at += len + GAP;
    });
    at += s.hold ?? 0.4;
  });
  return { starts, cues, effects: effects.sort((a, b) => a.from - b.from), total: scene.duration ?? at };
}
