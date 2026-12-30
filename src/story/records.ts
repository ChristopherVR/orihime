import type { TrackId } from '../sim/stages.ts';

export type Genre = 'Club' | 'Orbit' | 'Orchestra' | 'Battle';
export interface Recording {
  id: TrackId;
  title: string;
  genre: Genre;
  sleeve: string;
  /** Rounded seconds for the catalogue. Playback uses the decoded buffer's clock. */
  seconds: number;
}
export const RECORDS: Recording[] = [
  {id:'club1', title:'Zero Gravity Lounge', genre:'Club', sleeve:'airlock', seconds:117},
  {id:'club2', title:'Airlock at Midnight', genre:'Club', sleeve:'airlock', seconds:117},
  {id:'club3', title:'Neon Bulkhead', genre:'Club', sleeve:'airlock', seconds:98},
  {id:'northstar', title:'North Star', genre:'Orchestra', sleeve:'orihime', seconds:84},
  {id:'overture', title:'Rendezvous at Saturn', genre:'Orchestra', sleeve:'saturn', seconds:185},
  {id:'vanguard', title:'The Courier Lane', genre:'Battle', sleeve:'films/saturn', seconds:94},
  {id:'dreadnought', title:'Dreadnought', genre:'Orchestra', sleeve:'films/carrionCome', seconds:20},
  {id:'standfast', title:'Hold the Line', genre:'Battle', sleeve:'films/rearguard', seconds:53},
  {id:'lifeline', title:'The Penelope', genre:'Orchestra', sleeve:'penelope', seconds:41},
  {id:'breakout', title:'The Ice Channel', genre:'Battle', sleeve:'films/alone', seconds:63},
  {id:'redfall', title:'Redfall', genre:'Orchestra', sleeve:'films/descent', seconds:31},
  {id:'outpost', title:'Outpost', genre:'Orchestra', sleeve:'melas', seconds:13},
  {id:'redline', title:'The East Line', genre:'Orchestra', sleeve:'melas', seconds:39},
  {id:'express', title:'Across the Salt', genre:'Battle', sleeve:'melas', seconds:62},
  {id:'thirteen', title:'The Passenger List', genre:'Orchestra', sleeve:'films/descent', seconds:41},
  {id:'twoknocks', title:'Two Knocks', genre:'Orchestra', sleeve:'jove', seconds:28},
  {id:'screening', title:'The Last Thirteen', genre:'Battle', sleeve:'jove', seconds:62},
  {id:'million', title:'A Million Seats', genre:'Orchestra', sleeve:'films/forgeIn', seconds:42},
  {id:'contact', title:'First Contact', genre:'Orchestra', sleeve:'films/marsContact', seconds:13},
  {id:'wardens', title:'Blades in the Dust', genre:'Battle', sleeve:'films/marsContact', seconds:71},
  {id:'lys', title:'A Message from Lys', genre:'Orchestra', sleeve:'films/message', seconds:40},
  {id:'drydock', title:'Twelve Metres of Ice', genre:'Orchestra', sleeve:'films/homecoming', seconds:52},
  {id:'icebreak', title:'A Lamp in the Window', genre:'Orchestra', sleeve:'films/launch', seconds:41},
  {id:'theme', title:'The Voyage of the Orihime', genre:'Orchestra', sleeve:'orihime', seconds:73},
  {id:'pluto', title:'In Pluto’s Shadow', genre:'Orchestra', sleeve:'films/forgeIn', seconds:42},
  {id:'upperGate', title:'Two Knocks at the Upper Gate', genre:'Orchestra', sleeve:'films/atGate', seconds:46},
  {id:'bell', title:'Keep My Place', genre:'Orchestra', sleeve:'films/forgeOut', seconds:350},
  {id:'sunrise', title:'Sunrise', genre:'Orchestra', sleeve:'dawn', seconds:78},
  {id:'home', title:'Aboard Orihime', genre:'Orbit', sleeve:'films/firstJump', seconds:107},
  {id:'transit', title:'Thread the Needle', genre:'Orchestra', sleeve:'films/crossing', seconds:26},
  {id:'rollcall', title:'Roll Call', genre:'Orchestra', sleeve:'films/penelopeLog', seconds:37},
  {id:'saturn', title:'Ring Ice', genre:'Orbit', sleeve:'saturn', seconds:80},
  {id:'saturn_fight', title:'Outer Patrol', genre:'Battle', sleeve:'films/saturn', seconds:80},
  {id:'mars', title:'Red Plains', genre:'Orbit', sleeve:'melas', seconds:76},
  {id:'mars_fight', title:'Dust Storm', genre:'Battle', sleeve:'films/descent', seconds:76},
  {id:'harbor', title:'Winter Harbour', genre:'Orbit', sleeve:'frost', seconds:80},
  {id:'harbor_fight', title:'Break the Blockade', genre:'Battle', sleeve:'films/launch', seconds:80},
  {id:'boss', title:'Enemy Colours', genre:'Battle', sleeve:'films/carrionCome', seconds:74},
  {id:'threeSeconds', title:'Three Seconds', genre:'Orchestra', sleeve:'films/dawn', seconds:95},
  {id:'moon', title:'Sea of Tranquillity', genre:'Orbit', sleeve:'luna', seconds:77},
  {id:'moon_fight', title:'Over the Terminator', genre:'Battle', sleeve:'luna', seconds:77},
  {id:'skirmish', title:'Rifles on the Ridge', genre:'Battle', sleeve:'melas', seconds:77},
  {id:'jupiter', title:'The Great Red Spot', genre:'Orbit', sleeve:'jove', seconds:83},
  {id:'jupiter_fight', title:'Giant Killer', genre:'Battle', sleeve:'films/carrionIn', seconds:83},
  {id:'penelope', title:'Left of the Line', genre:'Orbit', sleeve:'penelope', seconds:80},
  {id:'penelope_fight', title:'Last Transmission', genre:'Battle', sleeve:'films/secretPenelope', seconds:80},
  {id:'toybox', title:'Paper Stars', genre:'Orbit', sleeve:'box', seconds:64},
  {id:'toybox_fight', title:'Wind the Spring', genre:'Battle', sleeve:'films/secretBox', seconds:64},
  {id:'forge', title:'Inside the Nightforge', genre:'Orbit', sleeve:'forge', seconds:102},
  {id:'forge_fight', title:'A Hammer in the Dark', genre:'Battle', sleeve:'films/forgeIn', seconds:102},
  {id:'duel', title:'Vane’s Lesson', genre:'Orchestra', sleeve:'films/firstCut', seconds:91},
  {id:'menace', title:'The Regency', genre:'Orchestra', sleeve:'films/carrionOut', seconds:80},
  {id:'menace_siege', title:'Siege', genre:'Battle', sleeve:'films/gateIn', seconds:80},
  {id:'menace_rematch', title:'Second Challenge', genre:'Battle', sleeve:'films/forgeOut', seconds:80},
  {id:'longwatch', title:'The Long Watch', genre:'Orchestra', sleeve:'films/reefIn', seconds:74},
  {id:'reef', title:'The Shoals', genre:'Orbit', sleeve:'shoal', seconds:95},
  {id:'reef_fight', title:'Running the Reef', genre:'Battle', sleeve:'films/reefIn', seconds:95},
  {id:'orders', title:'I Relieve You of the Watch', genre:'Orchestra', sleeve:'films/reefOut', seconds:82},
  {id:'swarm', title:'Too Many Lights', genre:'Battle', sleeve:'films/reefOut', seconds:89},
  {id:'glass', title:'Singing Dunes', genre:'Orbit', sleeve:'kharis', seconds:72},
  {id:'glass_fight', title:'The Glass Sea', genre:'Battle', sleeve:'films/glassIn', seconds:72},
  {id:'pursuit', title:'Open Throttle', genre:'Battle', sleeve:'films/glassOut', seconds:71},
  {id:'choir', title:'An Unanswered Call', genre:'Orbit', sleeve:'choir', seconds:80},
  {id:'choir_fight', title:'Falling Voices', genre:'Battle', sleeve:'films/choirIn', seconds:80},
  {id:'choir_heart', title:'Heart of the Choir', genre:'Battle', sleeve:'films/choirOut', seconds:80},
  {id:'wonder', title:'Lost Starlight', genre:'Orbit', sleeve:'comet', seconds:76},
  {id:'wonder_fight', title:'Through the Crystal', genre:'Battle', sleeve:'films/secretVault', seconds:76},
  {id:'gate', title:'At the Rim', genre:'Orbit', sleeve:'rim', seconds:80},
  {id:'gate_fight', title:'Close the Gate', genre:'Battle', sleeve:'films/gateIn', seconds:80},
  {id:'gate_duel', title:'The General', genre:'Battle', sleeve:'films/gateOut', seconds:80},
  {id:'lament', title:'The Ones We Leave', genre:'Orchestra', sleeve:'films/alone', seconds:87},
  {id:'lament_run', title:'Run for Home', genre:'Battle', sleeve:'films/dawn', seconds:87},
  {id:'afterglow', title:'Three Hundred and One Days', genre:'Orchestra', sleeve:'films/afterglow', seconds:76},
  {id:'finale', title:'The First Stitch', genre:'Orchestra', sleeve:'films/crossing', seconds:118},
  {id:'embers', title:'Embers of Pluto', genre:'Orchestra', sleeve:'painted/nightforge', seconds:94},
  {id:'laststar', title:'The Last Star', genre:'Orchestra', sleeve:'painted/last-star', seconds:85},
];
export const recording = (id: TrackId) => RECORDS.find(t=>t.id===id)!;
export const duration = (seconds:number) => {
  const n=Math.max(0,Math.floor(seconds));
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
};
