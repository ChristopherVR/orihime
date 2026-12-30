import type { Mission } from '../sim/rescue.ts';

/** Handwritten slips in the flight log. Arrive with the corresponding crew,
 * including calls answered on an earlier visit to the same mission. */
export const DISPATCHES: Record<Mission, readonly [string,string]> = {
  saturn: [
    'I counted all thirty-one lights. Then I counted down. I wish you’d seen what it meant when yours turned back.',
    'Tell the Magpie’s gunner I owe them a canopy. The shell that cut us free took the glass off my gauges.',
  ],
  mars: [
    'If you hear tapping under the hangar floor, it’s my drill bit. I couldn’t bear to leave it in the canyon.',
    'The red dust in this envelope is for the greenhouse. We used to grow onions in it.',
  ],
  harbor: [
    'We towed that hull under the ice in six pieces. Seeing her fly from inside is a first.',
    'The last tram was empty, Captain. We went back along the track and checked every car twice.',
  ],
  moon: [
    'The blockade went up on my first day of flight school. Today I finally got to fly the other side of the Moon.',
    'We had the whole Earth in our rear mirror. Even through a crack in the silver, I could see the coast.',
  ],
  jupiter: [
    'The strike welded my radio switch open. Sorry about the singing. It was the only way to tell if I was still on air.',
    'Found a sliver of blue paint on our grapnel. Someone got close enough to leave a mark on that thing.',
  ],
  nightforge: [
    'Our youngest machinist can cut a key by feel. I’ve told her this ship has quite a few doors.',
    'When the searchlight slid over us we held our breath. Then we heard your boots on the grating.',
  ],
  reef: [
    'I’ve sorted the names we took from the wrecks by home port. There’s a box left over for ports I can’t find on any chart.',
    'That shimmer? My father used to spot it by covering one eye. It saved us once. Pass it on.',
  ],
  kharis: [
    'You can tell a good skiff by the sound the sand makes when you turn. Yours needs a new port runner.',
    'I brought the glass chimes in my pocket. Try them over the air vent when the ship is quiet.',
  ],
  choir: [
    'One note followed us into the airlock. I hummed it to the medic and he made me stay another night.',
    'My copilot held the receiver to my ear so I’d hear you over the song. She’s still got your frequency pencilled on her glove.',
  ],
  gate: [
    'When I was little I used to put a pin through a map of the stars. I think we’re looking through that hole.',
    'I had a good view of everyone coming through. You should have seen how many of those little lights were flying your colours.',
  ],
  box: [
    'A tooth off the brass comb makes an excellent propeller. I’ve left the pattern with engineering.',
    'All the way home I could hear the tune when I blinked. It’s gone now. I rather miss it.',
  ],
  penelope: [
    'The port watch kept a lamp burning over the mess table. When your beam came round the corner we set another place.',
    'You found the only working hatch. We’d chalked arrows to it in the dark, for whoever came after us.',
  ],
  vault: [
    'We left the brightest lantern at the door. It felt like a fair price for the way home.',
    'That comet is hollow all the way down. Drop a coin in the well and the whole ceiling lights up.',
  ],
};
