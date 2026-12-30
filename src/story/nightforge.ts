import { line, transmit } from './direction.ts';
import type { Scene } from './scenes.ts';

/** Seconds on the score. Pauses belong to the performances, including the
 * rest before Kaito answers Vane and the long hold on the empty seat. */
export const APPROACH={ferry:16.64,seats:20.14,home:32.85,pass:35.63} as const;

export const inside={
  music:'pluto',duration:41.8,segue:'forge',
  shots:[
    {art:'forge',at:0,caption:'383 days left',lines:[
      line(5.68,'mira','There. In Pluto’s shadow.','shock'),
      line(8.61,'mira','The Nightforge. Every thread of the Pall starts here.','stern','tight'),
      line(13.87,'maro','Our guns can’t touch it through that shield.','stern','tight'),
      line(17.02,'kaito','That’s Vane’s ferry.','shock'),
    ]},
    {art:'twoSeats',at:APPROACH.seats,lines:[
      line(20.18,'kaito','Put me under that freighter. I can get inside.','stern'),
      line(23.17,'juno','You can’t fly a shuttle.','warm'),
      line(25.83,'kaito','I can land one.','stern'),
      line(28.82,'juno','Once.','warm'),
      line(30.04,'juno','Move over.','warm'),
    ]},
    {art:'closeup',on:'maro',at:APPROACH.home,lines:[
      transmit(line(32.94,'maro','Bring them home, Juno.','warm')),
    ]},
    {art:'slipstream',at:APPROACH.pass},
  ],
} satisfies Scene;

export const GATE={window:12.3,return:17.24} as const;
export const atGate={
  music:'upperGate',duration:46,
  shots:[{art:'parleyCourt',at:0,lines:[
    line(1.46,'tessaly','Did you find me a million seats?','calm'),
    line(5.04,'kaito','No, Vane. I looked.','sad'),
    line(8.09,'tessaly','Then the forge stays lit.','stern'),
    line(10.94,'kaito','Your fleet’s leaving, Vane. Look out the window.','stern'),
    line(14.95,'tessaly','Those are our transports.','shock'),
    line(17.78,'tessaly','He promised he’d take the children first.','sad'),
    line(21.53,'kaito','That core could heat your city for years. Let me open the mains.','stern'),
    line(26.07,'tessaly','Get that valve wrong by an inch and you’ll boil them alive.','stern'),
    line(31.14,'kaito','And if I walk away, what happens to Earth?','stern'),
    line(34.76,'tessaly','I know.','sad'),
    line(36.92,'tessaly','Do you remember the first thing I asked you on Mars?','warm'),
    line(42.57,'kaito','To take my hand off the sword.','sad'),
  ],inserts:[{art:'departure',from:GATE.window,until:GATE.return}]}],
} satisfies Scene;

/** The first four phrases of the duel. The last violin pickup belongs to
 * the player, with no tape stop or second downbeat at the transition. */
export const CHALLENGE = { lift:3.82, salute:4.92, signal:6.14, flick:11.28, control:12.12 } as const;
export const challenge = {
  music:'duel', segue:'duel', duration:CHALLENGE.control,
  shots:[{art:'bladeSalute',at:0,lines:[
    line(1.65,'tessaly','I’m asking you again, Kaito.','sad'),
    line(5.48,'kaito','I can’t.','stern'),
    line(7.49,'tessaly','If you want that gate, you’ll have to go through me.','stern'),
  ]}],
} satisfies Scene;

/** The two shores share a gesture. A child saves her brother's seat at
 * NIGHT.hand. Years later Kaito does the same for her at PIER.place.
 * The knock timings are the actual impacts, not the starts of the samples. */
export const NIGHT={
  dark:15.74,race:18.87,lace:26.88,win:33.49,ice:38.34,
  aisle:46.42,order:49.63,coat:55.12,remember:61.43,promise:62.02,
  push:64.14,hand:70.65,openWater:76.47,fleet:82.41,shadow:97.12,pall:106.85,
} as const;
export const PIER={
  loose:1.01,steel:1.59,memoryIn:14.96,memoryOut:107.43,
  stand:123.32,unseal:123.63,hoist:124.09,raised:125.63,
  wheel:127.9,flow:131.73,edge:138.74,pawl:140.48,break:143.97,
  reach:155.23,lift:161.16,hold:167.82,leave:184.17,run:188.06,
  ferry:193.25,seal:195.34,clear:197.85,school:200.37,first:203.62,second:204.31,
  back:204.71,cut:210.19,launch:214.28,impact:215.83,fire:220.37,core:225.63,light:230.24,
  warm:234.42,face:237.91,flash:242.47,
  release:240.34,quiet:244.16,sun:245.77,answer:261.73,return:266.09,
  year:269.19,move:274.55,command:281.05,countdown:286.35,order:291.275,stitch:293.33,
  letter:309.07,turn:323.18,place:328.9,end:350,
} as const;

export const nightfall:Scene & {duration:number}={
  music:'bell',duration:PIER.end,
  shots:[
    {art:'theOffer',at:0,take:'pier',
      inserts:[
        {art:'harborWatch',from:PIER.memoryIn,until:NIGHT.ice},
        {art:'iceFerry',from:NIGHT.ice,until:NIGHT.fleet},
        {art:'eclipse',from:NIGHT.fleet,until:PIER.memoryOut},
        {art:'ferryGate',from:PIER.flow,until:134.51},
        {art:'breakFree',from:PIER.run,until:PIER.seal},
        {art:'lastLaunch',from:PIER.seal,until:PIER.clear},
        {art:'aboard',from:PIER.clear,until:PIER.school},
        {art:'schoolHeat',from:PIER.school,until:202.21},
        {art:'aboard',from:202.21,until:PIER.back},
        {art:'aboard',from:208.78,until:PIER.launch},
        {art:'forgeFall',from:PIER.launch,until:PIER.fire},
        {art:'coreOpens',from:PIER.core,until:PIER.light},
        {art:'ferryGate',from:PIER.light,until:PIER.warm},
        {art:'schoolHeat',from:PIER.warm,until:PIER.face},
        {art:'whiteSun',from:PIER.flash,until:PIER.quiet},
      ],
      lines:[
        line(5.11,'kaito','How much colder did it have to get, Vane? When were you going to stop?','stern'),
        line(11.47,'tessaly','I was nine when our sun went out.','sad'),
        line(19.23,'tessaly','My brother and I used to race each other down to the ferry.','warm'),
        line(25.83,'tessaly','He’d get a few steps ahead of me, and then he’d have to stop and tie his shoe.','warm'),
        line(33.42,'tessaly','Took me years to work that out.','warm'),
        line(39.02,'tessaly','The night we left, there were so many of us on that boat, she couldn’t break free of the ice.','sad'),
        line(46.33,'tessaly','An officer came down the aisle. He asked the older boys to get out and push.','stern'),
        line(55.18,'tessaly','My brother put his coat in my lap.','sad'),
        line(NIGHT.remember,'tessaly','“Keep my place.”','warm'),
        line(68.64,'tessaly','I did.','sad'),
        line(72.05,'tessaly','I sat there with my hand on that empty seat, all the way across the bay.','sad'),
        line(84.93,'tessaly','Years later, when the Regent offered me a fleet, I asked him one question.','stern'),
        line(93.31,'tessaly','How long could we keep our children warm with your sun?','stern'),
        line(100.36,'tessaly','I never asked how many children you had.','sad'),
        line(107.72,'tessaly','I gave the order, Kaito. I closed the sky over your world.','sad'),
        line(116.14,'kaito','On Mars, you counted every last one.','sad'),
        line(120.69,'tessaly','On Mars, I could see their faces.','sad'),
        line(126.34,'kaito','Show me how to open it.','stern'),
        line(134.57,'kaito','There. Lock it there.','stern'),
        line(136.42,'tessaly','The catch is broken.','shock'),
        line(139.08,'kaito','Here. Try my sword.','stern'),
        line(145.44,'tessaly','When your captain cuts the thread, this whole platform will burn.','stern'),
        line(150.47,'tessaly','Someone has to hold this open till the core is empty.','stern'),
        line(155.62,'kaito','Then I’ll hold it. Get to the ferry.','stern'),
        line(159.23,'tessaly','I won’t be the one on the boat this time.','sad'),
        line(166.31,'kaito','Come with me.','sad'),
        line(170.45,'tessaly','I nearly did.','warm'),
        line(173.25,'tessaly','At Jupiter.','warm'),
        line(176.42,'kaito','Vane…','sad'),
        line(179.64,'tessaly','Two knocks. When you’re clear.','sad'),
        line(PIER.cut,'kaito','Captain. Cut the thread.','stern'),
      ]},
    {art:'frostBell',at:PIER.quiet},
    {art:'sunrise',at:PIER.sun,take:2,lines:[
      line(PIER.sun+1.31,'adeyemi','Captain, there’s a break in the Pall.','stern'),
      line(PIER.sun+5.27,'adeyemi','There’s sunlight on the ice.','warm'),
    ]},
    {art:'hearsHer',at:PIER.answer},
    {art:'closeup',at:PIER.return,on:'maro',take:3,lines:[
      transmit(line(PIER.return+.17,'maro','Director, how long will it stay open?','stern')),
    ]},
    {art:'sunrise',at:PIER.year,on:'adeyemi',take:'year',lines:[
      line(PIER.year+.37,'adeyemi','The gap will close again in a year.','sad'),
    ]},
    {art:'closeup',at:PIER.move,on:'maro',take:'order',lines:[
      line(PIER.move+.27,'maro','Then we’d better get moving.','stern'),
      line(PIER.move+2.96,'maro','Mira, take us through the first fold.','stern','tight'),
    ]},
    {art:'threadCall',at:PIER.command,take:4,lines:[
      line(PIER.command+.38,'mira','Ready, Captain!','warm'),
      line(PIER.command+2.2,'mira','Loom’s steady.','stern'),
      line(PIER.countdown,'mira','Folding in three… two… one.','stern'),
      line(PIER.order,'mira','Pull the thread!','shout'),
    ]},
    {art:'firstStitch',at:PIER.stitch},
    {art:'seaLetter',at:PIER.letter,take:'post',caption:'Years later\nPacific coast',captionFor:4.31,lines:[
      line(313.23,'kaito','“Dear Mr Arden, we’ve been back at school for a month.','warm'),
      line(317.67,'kaito','I lost my mittens on the very first day.','warm'),
      line(321.57,'kaito','Please don’t tell my mum. She still hasn’t noticed.”','warm'),
    ]},
  ],
};
