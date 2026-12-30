import { RAIL } from '../sim/passage.ts';
import { TICK_RATE } from '../sim/types.ts';
import { line } from './direction.ts';
import type { Scene } from './scenes.ts';

// The actor, the metal strikes and the playable points switch keep
// the same interval. A later, hesitant answer takes a little longer.
export const SIGNAL={roof:37.79,ferry:.76,ember:3.82,gap:RAIL.second/TICK_RATE,lead:.05} as const;

/** The list goes from Mars to the launch desk, then into Kaito's coat.
 * On Jupiter, Vane hears the same two strokes that meant "clear" on Mars. */
export const trainFilms={
  underRed:{
    music:'redline', duration:39.47, segue:'express',
    shots:[
      {art:'eastLine',at:0,caption:'Mars\nEast relay  •  412 days left',lines:[
        line(4.36,'tessaly','Hold it. Take your hand off the sword.','stern'),
        line(9.23,'kaito','They’re firing on you.','shock'),
        line(11.31,'tessaly','Disposal drones. They burn everything we leave behind.','stern'),
        line(15.37,'kaito','There are people on that train!','shout'),
        line(17.75,'tessaly','Seventy-six. I counted them myself.','stern'),
        line(21.09,'kaito','Prisoners?','shock'),
        line(22.71,'tessaly','It’s a school.','sad'),
        line(25.82,'kaito','Which end’s the brake?','stern'),
        line(27.99,'tessaly','Up front. Get it off and I’ll cover you.','stern'),
        line(31.71,'kaito','If we lose the radio?','stern'),
        line(33.81,'tessaly','Knock twice on the roof. I’ll know you’re clear.','warm'),
      ],inserts:[{art:'schoolTrain',from:14.92,until:20.68}]},
    ],
  },
  passengerList:{
    music:'thirteen',duration:41,
    shots:[
      {art:'platform',at:0,caption:'Melas station',lines:[
        line(2.31,'tessaly','Tessaly Vane.','warm'),
        line(4.22,'kaito','Kaito Arden. Did we get them all?','stern'),
        line(8.73,'tessaly','Seventy-six.','warm'),
        line(10.84,'kaito','Well, why are you still writing?','shock'),
        line(13.79,'tessaly','These are the ones they wouldn’t let on.','sad'),
        line(18.32,'kaito','Give me the list. I can get a ship here.','stern'),
        line(22.68,'tessaly','You’d use a rescue ship on us?','shock'),
        line(26.14,'kaito','I didn’t ask whose kids they were.','stern'),
        line(30.09,'tessaly','Then fold it up. Put it inside your coat.','warm'),
        line(34.58,'tessaly','If they find it on you, you’re a dead man.','stern'),
      ]},
    ],
  },
  twoKnocks:{
    music:'twoknocks',duration:28,segue:'screening',
    shots:[
      {art:'listSignal',at:0,caption:'Jupiter\nSixteen days later',lines:[
        line(2.6,'tessaly','Kaito? You still got that list?','warm'),
        line(5.7,'kaito','Vane? I put a tug down at the relay. We got the last thirteen off.','warm'),
        line(10.38,'tessaly','They’re with me now. And I’ve got a problem.','stern'),
        line(14.57,'kaito','I see it. Those guns are tracking your ferry.','stern'),
        line(18.28,'tessaly','We don’t have clearance. They need the power for the fleet.','stern'),
        line(23.37,'kaito','Tuck in behind us. We’ll take the first hit.','stern'),
      ],inserts:[{art:'batteryLine',from:13.93,until:20.48}]},
    ],
  },
  inTow:{
    music:'million',duration:42,
    shots:[
      {art:'homeSignal',at:0,lines:[
        line(2.21,'kaito','You owe me a new paint job.','warm'),
        line(5.18,'tessaly','I owe you more than that.','warm'),
        line(8.56,'kaito','Where are you taking them?','warm'),
        line(11.46,'tessaly','Pluto. My people live under the forge.','calm'),
        line(15.67,'kaito','The forge? Vane, that’s what’s killing our sun.','shock'),
        line(20.31,'tessaly','I know where the heat comes from, Kaito.','stern'),
        line(24.08,'tessaly','I also know whose hands I used to warm with it.','sad'),
        line(28.52,'kaito','Come with us, Vane. We’ll find a way.','stern'),
        line(32.19,'tessaly','You found a ship for thirteen.','sad'),
        line(35.25,'tessaly','Can you find me a million seats?','sad'),
      ],inserts:[{art:'colony',from:22.92,until:28.44}]},
    ],
  },
} satisfies Record<string,Scene>;
