import { line } from './direction.ts';
import type { Scene } from './scenes.ts';

// All times are seconds in Three Seconds. The impact of the brass is
// the start of the recoil, exactly three seconds after crossing the stop.
export const SUN = {
  cut:2.63, bridge:10.64, below:13.79, surface:18.37, cover:21.35,
  commit:37.14, route:39.54, eighty:44.76, hundred:46.54,
  bow:47.57, overload:52.32, order:53.54, release:55.32, hit:55.57,
  burst:57.27, dark:62.86, shake:74.34, answer:77.97, back:85.99,
} as const;

export const firstLight = {
  music:'threeSeconds',duration:94.5,
  shots:[
    {art:'breakaway',at:0,caption:'Lunar orbit',take:0,lines:[
      line(2.71,'kaito','Captain!','shock'),
      line(3.79,'kaito','The picket cut something loose.','stern'),
      line(6.97,'kaito','That’s a mountain with engines.','shock'),
    ]},
    {art:'redLine',at:SUN.bridge,take:1,lines:[
      line(10.88,'maro','Where’s it going to hit?','stern'),
      line(13.49,'kaito','District Six.','sad'),
      line(16.98,'maro','Mira, can the Dawn Cannon stop it?','stern'),
      line(20.48,'mira','We’d punch a hole right through the middle. The rest keeps going.','stern'),
      line(25.16,'maro','How much would you need?','stern'),
      line(28.77,'mira','A hundred and twenty percent.','stern'),
      line(32.01,'maro','Will she hold?','stern'),
      line(34.33,'mira','For three seconds.','stern'),
      line(SUN.commit,'maro','Then give me three.','calm'),
    ],inserts:[{art:'shelter',from:SUN.below,until:SUN.surface}]},
    {art:'overdrive',at:SUN.route,take:3,lines:[
      line(39.79,'mira','All power to the cannon! Lights, heat, everything!','shout'),
      line(SUN.eighty,'mira','Eighty.','stern'),
      line(SUN.hundred,'mira','One hundred.','stern'),
      line(47.79,'kaito','Target locked.','stern'),
      line(49.48,'kaito','Look away!','shout'),
      line(51.53,'mira','One hundred and twenty!','shout'),
    ],inserts:[{art:'cannon',from:SUN.bow,until:51.44}]},
    {art:'fireOrder',at:SUN.order,take:2,lines:[line(53.76,'maro','Fire!','stern')]},
    {art:'fire',at:SUN.release-.55,move:[[0,0,1.15],[0,0,1]]},
    {art:'blindFlight',at:SUN.dark,take:4,lines:[
      line(63.71,'maro','Juno, talk to me.','calm'),
      line(66.65,'juno','It’s gone.','shock'),
      line(69.63,'juno','That whole mountain is just… gone.','shock'),
      line(SUN.shake,'juno','I can’t stop my hands shaking.','sad'),
      line(78.91,'maro','Neither can I.','sad'),
      line(82.09,'maro','Remember how that felt. All of you.','sad'),
    ]},
    {art:'ashFall',at:SUN.back,take:5,lines:[
      line(86.39,'maro','I never want it to feel like nothing.','sad'),
    ]},
  ],
} satisfies Scene;
