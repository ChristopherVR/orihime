import type { CastId } from './cast.ts';
import type { Line } from './scenes.ts';

const say = (who: CastId, text: string): Line => ({ who, text });

/** Voiced chatter during missions. Never blocks play. */
export const RADIO = {
  harborStart: [say('maro', 'The dock is on the far side of the harbor. The Regency is between you and it.'), say('juno', 'So, the usual.')],
  harborGun: [say('kaito', 'Rifles on the ridge. Keep moving, or put something solid between you.')],
  harborWalker: [say('mira', 'That walker is wearing half a building. Break its balance, then hit it while it is down!')],
  harborDone: [say('maro', 'Path is clear. Get aboard. She is waiting for you.')],
  moonStart: [say('maro', 'Helm, she turns like a cathedral. Think ahead of her.'), say('kaito', 'Main guns answer to you. Lead your targets.')],
  moonWave: [say('juno', 'Destroyers, coming around the limb!')],
  moonCannon: [say('mira', 'Cannon is yours whenever the bow is charged. We are deaf and blind while it builds, so pick your moment.')],
  marsStart: [say('reyes', 'The capsule signal is under the old relay. So is a garrison, naturally.')],
  marsShield: [say('kaito', 'Shield bearers. Go around them, or make them swing and turn it aside.')],
  marsBox: [say('pip', 'I am hearing music from behind that wall. I am choosing to mention it.')],
  marsWardens: [say('mira', 'Two of them, back to back. Split them up!')],
  marsDone: [say('reyes', 'I have it. Come home, all of you.')],
  jupiterStart: [say('maro', 'Mind the storm. It has eaten bigger ships than ours.')],
  jupiterSignal: [say('kaito', 'Faint beacon, low in the clouds. One of our own codes. That is not possible.')],
  jupiterHeart: [say('kaito', 'Turrets are gone! Her heart is open, Captain!')],
  forgeStart: [say('mira', 'Three shield keys, one door. Try not to touch anything that is glowing.'), say('pip', 'Everything is glowing.')],
  forgeVane: [say('tessaly', 'They sent children. Come here, then. Let us see what your sun taught you.')],
  forgeVaneLow: [say('tessaly', 'Better. Much better. Again!')],
  glassStart: [say('reyes', 'Do not stand still on the pale sand. It listens for footsteps.')],
  glassWorm: [say('juno', 'Something big just went under us!')],
  glassQueen: [say('reyes', 'It bends light. Watch the ground, not the creature.')],
  choirStart: [say('juno', 'Wing is out. It is like flying through somebody else\'s dream.')],
  choirVault: [say('pip', 'There is a comet parked over there. Comets do not park.')],
  choirLow: [say('reyes', 'Hold your fire a moment. Listen to it.')],
  gateStart: [say('maro', 'Here they come. Hold the line, and hold it together.')],
  gateCorvane: [say('corvane', 'Escorts, withdraw. This is between the two of us.')],
  gateLow: [say('corvane', 'Magnificent. All batteries. Give her everything we have!')],
  boxStart: [say('pip', 'We are three inches tall. My warranty does not cover this.')],
  penelopeStart: [say('kaito', 'No power, no air. Something is still walking about, though.')],
  vaultStart: [say('mira', 'No heroics. Fill the holds and go.')],
  shipHurt: [say('mira', 'Hull is buckling! We cannot take much more of this!')],
  shipCannon: [say('mira', 'Dawn Cannon is charged!')],
  downed: [say('reyes', 'One of ours is down. Get to them!')],
  bossDown: [say('kaito', 'Target destroyed. I say again, target destroyed!')],
  hubFirst: [say('maro', 'Walk her decks a while. The helm is forward when you are ready.')],
  hubMira: [say('mira', 'Bring me scrap and I will make you something unreasonable.')],
  hubReyes: [say('reyes', 'You again. Sit. Breathe. Other arm.')],
  hubJuno: [say('juno', 'If you want to fly with me, bring a friend. The ship needs one of you at the wheel.')],
  hubPip: [say('pip', 'I have counted the stars. There are too many. I recommend fewer.')],
  hubMaro: [say('maro', 'I was younger than you when I first came out here. It has not got any smaller.')],
} satisfies Record<string, Line[]>;

export type RadioId = keyof typeof RADIO;
