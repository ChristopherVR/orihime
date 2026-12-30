import type { CastId } from './cast.ts';
import type { Line } from './scenes.ts';

const say = (who: CastId, text: string, feel?: NonNullable<Line['how']>['feel']): Line => ({ who, text, how: { feel } });

/** Seconds to open the link and let a transmission breathe before the next one. */
export const RADIO_LEAD = .18;
export const RADIO_TAIL = .35;

/** Each section starts in the pause before the first word. Keep the
 * transcript and its caption cards together when editing the performances. */
const quiet = [
  [0, 'They don’t know we’re here. Stay behind them, out of the lights.'],
  [3.77, 'Use your blade. One shot and we wake the whole place up.'],
] as const;
const keys = [
  [0, 'Three shield keys. One door.'],
  [2.98, 'Try not to touch anything that’s glowing.'],
] as const;

/** Voiced chatter during missions. Never blocks play. */
export const RADIO = {
  saturnStart: [say('maro', 'Magpie to all ships. Clear a path for the courier.', 'stern'), say('kaito', 'Lead the fighters. Put the shot where they’re going.', 'stern')],
  saturnWave: [say('juno', 'Bombers breaking through! Watch your starboard side!', 'shout')],
  saturnThin: [say('kaito', 'Destroyer in the lane. We need those guns silenced!', 'stern')],
  saturnSiege: [say('mira', 'Fifty seconds to intercept! Evade the beams. We can’t hurt that thing!', 'shout')],
  saturnFall: [say('kaito', 'Twenty-five seconds. Come on, where are you?', 'shock')],
  saturnRun: [say('maro', 'Hard to port! Lose them in the rings!', 'shout')],
  saturnAim: [say('kaito', 'Incoming! Change course!', 'shout')],
  saturnLast: [say('juno', 'Two destroyers at the gap. I’ll take the fighters.', 'stern')],
  saturnOut: [say('maro', 'Get me a fix on the capsule.', 'sad')],
  harborStart: [say('maro', 'The dock is on the far side of the harbor. The Regency is between you and it.', 'stern'), say('juno', 'So, the usual.', 'warm')],
  harborGun: [say('kaito', 'Rifles on the ridge. Keep moving, or put something solid between you.', 'stern')],
  harborTram: [say('reyes', 'This was the tram terminus. I used to buy oranges here. Mind the mortar.', 'sad')],
  harborWalker: [say('mira', 'That walker is wearing half a building. Break its balance, then hit it while it is down!', 'shout')],
  harborDone: [say('maro', 'Path is clear. Get aboard. She is waiting for you.', 'warm')],
  moonStart: [say('maro', 'Helm, give her room to turn. She’s a big ship.', 'calm'), say('kaito', 'Main guns answer to you. Lead your targets.', 'stern')],
  moonWave: [say('juno', 'Fighters, coming around the limb!', 'stern')],
  moonCannon: [say('mira', 'Line her up first. Pick your moment.', 'stern')],
  marsStart: [say('reyes', 'Straight through the relay. The crater’s on the far side.', 'calm'), say('mira', 'Your Strider weighs ten tonnes. Jump, and let gravity do the work.', 'warm')],
  marsShield: [say('kaito', 'Flank the shields. Hit them from behind.', 'stern')],
  marsBox: [say('pip', 'I hear music behind that wall. Is that normal on Mars?', 'calm')],
  brakeOff: [say('kaito','Brake’s off!','shout')],
  pinned: [say('tessaly','I’m pinned! Get to the rear winch!','shout')],
  doubleKnock: [say('tessaly','Take the points! Wait for my knock!','shout')],
  rescueTug: [say('kaito','I’ve got thirteen names and a tug sitting idle. Put her down at the relay. Bring them home.','stern')],
  screenHits: [say('kaito','She’s taking hits! Get between them!','shout')],
  screenRepair: [say('kaito','Give her some power before the next wave!','stern')],
  marsDig: [say('reyes', 'There, in the crater. Hold position while I free the capsule.', 'stern')],
  marsDone: [say('juno', 'Cargo secure. North ridge, everyone! I’m bringing the shuttle down.', 'shout')],
  jupiterStart: [say('maro', 'Mind the storm. It has eaten bigger ships than ours.', 'stern')],
  jupiterSignal: [say('kaito', 'Faint beacon, low in the clouds. One of our own codes. That is not possible.', 'shock')],
  jupiterHeart: [say('kaito', 'Turrets are gone! Her heart is open, Captain!', 'shout')],
  tugStandby: [say('kaito','I’ve asked for a tug. If we can get her out early, we’ll bring fuel back.','stern')],
  warmBeds: [say('tessaly','There’s heat in the infirmary again.','warm')],
  warmSchool: [say('tessaly','You got the lights back on in the school.','warm')],
  warmMains: [say('tessaly','The old pipes are hot. Who’s feeding power into the mains?','shock')],
  warmQuay: [say('tessaly','The whole South Quay just lit up.','warm')],
  forgeQuiet: [say('kaito', quiet.map(([,text])=>text).join(' '), 'stern')],
  forgeAlarm: [say('mira', 'That’s the alarm! So much for quiet!', 'shout')],
  reefStart: [say('kaito', 'Some of those engines are still warm. We might find people out there.', 'stern')],
  reefMines: [say('juno', 'Mines in the channel! Shoot them before they wake up.', 'shout')],
  reefHunter: [say('kaito', 'There’s a wake! Follow the torpedoes back!', 'shout')],
  reefDown: [say('kaito', 'That’s it. She’s gone.', 'sad')],
  reefWolf: [say('mira', 'Her cloak’s failing! We’ve got it!', 'shout')],
  forgeStart: [say('mira', keys.map(([,text])=>text).join(' '), 'stern'), say('pip', 'Everything is glowing.', 'calm')],
  forgeVane: [say('tessaly', 'Again!', 'shout')],
  forgeVaneLow: [say('tessaly', 'Better! Much better. Again!', 'warm')],
  glassSkiff: [say('juno', 'Sand skiffs! Keep the throttle open, and ram whatever you cannot shoot.', 'warm')],
  glassFoot: [say('juno', 'The skiffs will not climb this. We go in on foot from here.', 'calm')],
  glassStart: [say('reyes', 'Do not stand still on the pale sand. It listens for footsteps.', 'stern')],
  glassWorm: [say('juno', 'Something big just went under us!', 'shock')],
  glassQueen: [say('reyes', 'It bends light. Watch the ground, not the creature.', 'stern')],
  choirStart: [say('juno', 'Wing is out. It is like flying through somebody else\'s dream.', 'calm')],
  choirVault: [say('pip', 'There is a comet parked over there. Comets do not park.', 'calm')],
  choirLow: [say('reyes', 'Hold your fire a moment. Listen to it.', 'sad')],
  gateStart: [say('maro', 'Here they come. Hold the line, and hold it together.', 'stern')],
  gateCorvane: [say('corvane', 'Escorts, withdraw. This is between the two of us.', 'stern')],
  gateLow: [say('corvane', 'Magnificent. All batteries. Give her everything we have!', 'shout')],
  boxStart: [say('pip', 'We are three inches tall. My warranty does not cover this.', 'calm')],
  penelopeStart: [say('kaito', 'No power, no air. Something is still walking about, though.', 'stern'), say('reyes', 'They hate the light. Hold a lamp on them, and strike while they cannot move.', 'stern')],
  vaultStart: [say('mira', 'No heroics. Fill the holds and go.', 'stern')],
  shipHurt: [say('mira', 'Hull is buckling! We cannot take much more of this!', 'shout')],
  shipCannon: [say('mira', 'Dawn Cannon ready!', 'stern')],
  downed: [say('reyes', 'One of ours is down. Get to them!', 'shout')],
  bossDown: [say('kaito', 'Target destroyed. I say again, target destroyed!', 'shock')],
  hubFirst: [say('maro', 'Walk her decks a while. The helm is forward when you are ready.', 'warm')],
  jumpSpin: [say('mira', 'Loom is turning. Three knots on the thread. Pull as each one crosses the eye.', 'stern')],
  jumpFold: [say('maro', 'Take us through.', 'stern')],
  jumpOut: [say('juno', 'Stars are where they should be. We are through!', 'warm')],
  jumpClean: [say('mira', 'Not a thread out of place. I have power to spare, so every weapon aboard is charged.', 'warm')],
  jumpFair: [say('mira', 'That will hold. I would not lean on it.', 'calm')],
  jumpRough: [say('mira', 'We are through. I would not call that sewing.', 'calm')],
} satisfies Record<string, Line[]>;

export type RadioId = keyof typeof RADIO;

export function radioCaption(clip: string, text: string, time: number): string {
  const parts = clip === 'r-forgeQuiet-0' ? quiet : clip === 'r-forgeStart-0' ? keys : undefined;
  return parts?.findLast(([from]) => time < 0 || time >= from)?.[1] ?? text;
}

/** Quiet intervals in the actual recordings. The alarm can take the
 * channel here without clipping a word or waiting through a stale briefing. */
const pauses: Record<string, [number,number][]> = {
  'r-forgeQuiet-0': [[0,.05],[1.5,1.68],[2.78,2.88],[3.71,3.84],[4.88,5.01],[7.29,Infinity]],
  'r-forgeStart-0': [[0,.03],[1.65,1.81],[2.74,3.25],[4.15,4.22],[5.52,Infinity]],
  'r-forgeStart-1': [[1.82,Infinity]],
};
export function yieldToAlarm(clip: string, time: number): boolean {
  const rests = pauses[clip];
  return !!rests && (time < 0 || rests.some(([inAt, outAt]) => time >= inAt && time <= outAt));
}
