import { line } from './direction.ts';
import type { Scene } from './scenes.ts';

// The failed fold, third drive, two radio pulses and wreck field are one
// sequence. Use the same clock for the camera changes and the sound edit.
export const WATCH = {
  tear:2.32, fire:4.12, recover:7.14, intercom:7.98, engine:9.53, isolate:11.55, off:14.11, exhaust:15.32,
  desk:16.89, hail:17.84, second:26.74, chorus:28.03,
  wrecks:35.04, breach:43.12, bridge:46.3, stern:48.38, captain:52.39, reply:63.45,
  rudder:67.39, turn:68.82, pass:69.84,
} as const;
export const ORDERS = {
  log:6.38, patch:28.73, reach:29.25, touch:30.95, live:31.18, off:40.49,
  horn:41.42, gone:52.44, glass:57.39, unlock:57.74, open:58.92,
  close:60.97, shut:62.1, report:59.88, liftLens:61.66, world:72.87, return:78.81,
} as const;

// Successive heel plants on the raised deck. Use this same metronome
// for the keyed turn, the fall of the lens and the metal floor sounds.
export const ARRIVAL={heel:57.52,step:.505,landings:11} as const;

export const longWatch = {
  music:'longwatch',duration:74,segue:'reef',
  shots:[
    {art:'missedFold',at:0,caption:'371 days left',lines:[
      line(5.06,'mira','We’re out. Forty light-years short.','shock'),
      line(8.19,'maro','Can we jump again?','stern'),
      line(9.85,'mira','Number Three’s on fire, Captain! Give me a minute.','shout'),
    ],inserts:[
      {art:'surge',from:WATCH.recover,until:WATCH.engine},
      {art:'cutPower',from:WATCH.isolate,until:WATCH.exhaust},
    ]},
    {art:'reliefBand',at:WATCH.desk,lines:[
      line(18.95,'juno','Captain, I’m picking up a distress call. It’s on the old relief band.','stern'),
      line(24.21,'maro','Put it on the speakers.','stern'),
      line(28.56,'juno','Hang on, I’m getting a second one. They’re coming in together.','shock'),
      line(32.67,'maro','Show me what’s ahead.','stern'),
      line(38.03,'kaito','Oh, God. They’re ships. That whole field is ships.','shock'),
      line(44.15,'kaito','Look where they took the hit. Right through the engines. Every single one.','stern'),
      line(52.56,'maro','Juno, where’s that last signal coming from?','stern'),
      line(55.92,'juno','Two hundred yards dead astern, and closing!','shout'),
      line(59.01,'maro','Kill the transmitter!','shout'),
      line(60.87,'juno','We’re receiving only, Captain!','shout'),
      line(64.93,'kaito','Captain, it’s answering them!','shout'),
      line(WATCH.rudder,'maro','Hard to port!','shout'),
    ],inserts:[
      {art:'reef',from:WATCH.wrecks,until:WATCH.breach},
      {art:'tornDecks',from:WATCH.breach,until:WATCH.bridge},
      {art:'blindStern',from:WATCH.stern,until:WATCH.captain},
    ]},
    {art:'breakPort',at:WATCH.turn},
  ],
} satisfies Scene;

export const orders = {
  music:'orders',duration:82,
  shots:[
    {art:'deadWatch',at:0},
    {art:'lastOrders',at:ORDERS.log,take:0,lines:[
      line(6.81,'juno','I got into the Mirage’s log. Listen to this.','stern'),
      line(10.54,'juno','“Keep the relief band open until the last passenger ship gets through.”','stern'),
      line(15.72,'maro','What’s the date on that order?','stern'),
      line(18.52,'juno','That’s twenty-six years ago, Captain.','sad'),
      line(21.66,'juno','And she’s answered every call since.','sad'),
      line(27.06,'maro','Juno, open a channel.','stern'),
      line(32.27,'maro','Mirage, this is Captain Maro of the Orihime.','stern'),
      line(36.02,'maro','We have the channel. I relieve you of the watch.','sad'),
      line(53.65,'maro','Get me that crew list. They go in our log tonight.','sad'),
    ],inserts:[{art:'offWatch',from:ORDERS.horn,until:ORDERS.gone}]},
    {art:'fourthStar',at:ORDERS.glass,take:1,lines:[
      line(ORDERS.report,'mira','Captain, the jump cracked our lens.','stern'),
      line(63.52,'maro','How bad?','stern'),
      line(64.86,'mira','Well, you got a couple of tons of pure crystal lying around?','warm'),
      line(69.11,'reyes','As a matter of fact, I do. See that fourth star, just off the bow?','warm'),
      line(74.25,'reyes','Kharis. Those beaches are solid glass.','warm'),
    ],inserts:[{art:'kharisOrbit',from:ORDERS.world,until:ORDERS.return}]},
  ],
} satisfies Scene;
