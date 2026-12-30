import * as THREE from 'three';
import type { CastId } from '../../story/cast.ts';
import { calm } from '../presentation.ts';
import type { Angle } from './cover.ts';
import type { Figure3 } from './people.ts';
import type { FilmSet } from './stages.ts';

const {sin,exp,PI}=Math;
const S=THREE.MathUtils.smoothstep;
const accent=(x:number,at:number,w:number)=>exp(-(((x-at)/w)**2));

// Chin, bank, three-quarter angle, and the beat on which the character
// tends to commit. The rig keeps the same handedness on reverse angles.
type Bearing=readonly [number,number,number,number];
const direction:Partial<Record<CastId,Bearing>>={
  kaito:[.093,-.118,.659,.57],
  juno:[.098,-.103,.632,.39],
  mira:[.104,-.121,.492,.32],
  reyes:[.018,-.063,.573,.68],
  maro:[.071,-.074,.542,.61],
  ilma:[.082,-.066,.318,.52],
  adeyemi:[.044,-.041,.499,.69],
  elias:[.066,-.103,.594,.65],
  vael:[.144,-.083,.481,.79],
  corvane:[.095,-.035,.562,.45],
  tessaly:[.056,-.162,.527,.37],
  pip:[.056,-.036,.284,.29],
};

/** Follow a speaker's shoulders and leave air on their eyeline. All the
 * action happens in subject space, including the light caught by the eyes.
 * The same neck turn has to read from either side of the set. */
export function performance(set: FilmSet, f:Figure3, who: CastId, a: Angle, flight: boolean) {
  const {side,feel,framing}=a;
  const small=who==='pip', envoy=who==='ilma', eyes=framing==='eyes', tight=framing==='tight';
  const quiet=feel==='sad', urgent=feel==='shout', startled=feel==='shock';
  const [chin,bank,turn,stress]=direction[who]!;
  const [fov,drop,room]=small ? [18.8,2.6,7.8]
    : eyes ? [4.52,-.54,1.67] : tight ? [9,2.63,5.74]
      : flight ? [16.6,6.38,4.1] : [14.56,4.87,9.52];
  const head = new THREE.Vector3();
  const base=flight ? .018 : eyes ? .042 : .146;
  f.root.rotation.y=-PI/2+side*base;
  f.restMood=feel;
  set.gate=eyes?1.12:1.36;
  const c=calm ? .3 : 1;
  const breath=small?3.4:who==='maro'||who==='vael'?1.81:2.39;
  set.tick((b)=>{
    // The eyes move first. The head follows when the turn is past its
    // fastest point. The shoulders arrive last, with the weight of the line.
    const {t,k}=b;
    const u=b.delivery??k, mark=accent(u,stress,.121);
    const inhale=sin(t*breath+stress*5);
    const setUp=1-S(t,0,.58), shift=S(u,.17,.41)-S(u,.57,.827);
    const away=S(u,.046,.112)-S(u,.326,.4);
    const resolve=S(u,.59,.82);
    const take=accent(t,.165,.157);
    const body=(urgent?.269:startled?-.13:quiet?-.21:feel==='warm'?-.081:.142);
    const walk=c*(.62*shift-.38*resolve-.73*setUp);
    let yaw=(eyes ? turn*.41 : turn)+walk*body+.015*inhale;
    let nod=chin-.073*mark+.011*inhale;
    let tilt=bank+.028*inhale-.044*shift+.042*setUp;
    let look=.194*away+.096*setUp, up=.137*mark;
    if(quiet){
      nod-=.147*shift+.044-.067*resolve;
      look-=.64*away;
      up-=.291*away;
      tilt+=.114*shift;
    } else if(urgent) {
      nod+=.093*(setUp-mark)+.023*inhale;
      yaw-=.13*S(t,0,.534);
      tilt-=.05;
    } else if(startled) {
      nod+=.125*take-.081*S(t,.23,.88);
      yaw-=.14*S(t,.062,.69);
      look+=.23*take;
    } else if(feel==='warm') {
      tilt-=.09*shift; nod+=.049*resolve;
    } else if(feel==='stern') nod-=.032+resolve*.044;
    if(flight){
      const glance=S(t,.21,.87)-S(t,1.04,1.58);
      yaw=.273+.21*glance+.093*sin(2.2*t);
      nod-=.074+.039*sin(4*t)*c;
      tilt+=.1*sin(t*2.72)*c;
      look+=.39*(S(t,.08,.19)-S(t,.9,1.01));
      f.leanTowards(.04*side, .086+.028*sin(t*2.74), -.041*sin(t*2.72)*c);
    } else if(!small) f.leanTowards(side*(.043*walk-.025),0,side*(.025+.025*walk));
    f.holdDirection(side*(yaw-base),nod,side*tilt);
    f.glance(side*(look+(envoy?-.25:flight?-.19:.034)),up);
    if(!flight && !eyes && !tight && !urgent && !startled && who==='juno') f.portraitStance();
    if(quiet && u>.56 && u<.606 && b.speaker===who) f.speak(feel,b.mouth,true,b.lip);

    // Keep the camera low enough for the jaw to read against the collar.
    // A very tight insert tracks the head. Wide takes allow more movement.
    f.eyes(head);
    const track=eyes?.93:tight?.76:flight?.14:.41;
    const x=side*room+head.x*track, y=head.y-drop;
    const lift=urgent?-24:quiet?4:eyes?-3:-11;
    const sweep=side*(eyes?3:flight?14:10)*c;
    set.cam([x-sweep,y+lift,194],[x+sweep*.42,y+lift+2,flight?169:178],
      [x,y,0],[x,y+.62,0],fov);
  });
}
