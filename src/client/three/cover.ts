import * as THREE from 'three';
import type { CastId } from '../../story/cast.ts';
import type { ShotArt, SceneId } from '../../story/scenes.ts';
import { calm } from '../presentation.ts';
import { portraitLens, rush } from './cel.ts';
import { cosmos } from './orbit.ts';
import { at, ease } from './lastWatch.ts';
import { commandChair, KEY_DEPTH } from './commandChair.ts';
import { performance } from './performances.ts';
import { cockpit, column } from './decks.ts';
import { annunciation } from './weaver.ts';
import type { Feel } from './people.ts';
import { stageSet, type Beat, type FilmSet } from './stages.ts';

/** Where somebody is standing when they speak and the camera is somewhere else. */
const HOME: Partial<Record<CastId, ShotArt>> = { maro: 'bridge', kaito: 'bridge', mira: 'bridge', juno: 'bridge', reyes: 'bridge', pip: 'bridge', elias: 'warBridge', adeyemi: 'council', vael: 'throne', corvane: 'enemyBridge', tessaly: 'forge' };
/** Before the Orihime flies, the same people are aboard the Magpie, whole at first and then in pieces. */
const EARLY: Partial<Record<SceneId, ShotArt>> = { saturn: 'magpie', carrionCome: 'magpie', rearguard: 'magpie', alone: 'magpieAfter', descent: 'magpieAfter', message: 'magpieAfter', homecoming: 'magpieAfter' };
export function homeOf(who: CastId, scene: SceneId): ShotArt | null {
  const early = EARLY[scene];
  // Juno flies her interceptor outside the Magpie.
  if (early && who === 'juno') return null;
  if (who === 'elias' && scene === 'rearguard') return 'penelopeHit';
  return early && HOME[who] === 'bridge' ? early : HOME[who] ?? null;
}
export type Framing = 'bust' | 'tight' | 'eyes';
export interface Angle {
  feel: Feel;
  framing: Framing;
  /** Which way they look: 1 is to the right of the picture. Two people talking look at each other. */
  side: 1 | -1;
  /** On a screen, from somewhere else. */
  comm: boolean;
}

/** A face, filmed on the set it belongs to: the place itself, far out of focus, is what stands behind it. */
export function cover(gl: THREE.WebGLRenderer, who: CastId, near: FilmSet | null, a: Angle): FilmSet {
  // Someone heard over a picture of the ship is filmed inside it
  const place = near?.cast.get(who)?.room?.() ?? near;
  const { feel, framing } = a;
  const loud = feel === 'shout';
  const there = place?.cast.get(who);
  const flight = who === 'juno' && !place;
  const command = who==='maro' && there?.anim==='sit' ? place?.command : undefined;
  const { side } = a;
  let filmRoom: ((b:Beat, dt:number) => void) | undefined;
  const s = stageSet((set) => {
    const mood = place?.mood ?? (['#ffeacc', 1.8, who === 'ilma' ? '#8fe0ff' : '#8fb0ff', '#3a2050', 1.1, [-0.6, 0.6, 0.9], { rim: '#9fd8ff', shade: '#1a2a7a' }] as FilmSet['mood']);
    // The set's own colours, but lit for a face: key from where they look, half the head in shade
    set.light(mood[0], Math.max(2.22, mood[1]), mood[2], mood[3], Math.max(1.25, mood[4]), [side * .65, .49, .89], { ...mood[6], reach: 160 });
    // The cheek and jaw have their own cel shadows. A cast shadow from
    // animated hair or a hand would flicker across them in a tight shot.
    set.lights.sun.castShadow = false;
    if (flight) cockpit(set);
    else if (place && who !== 'ilma') {
      const cam = new THREE.PerspectiveCamera(34, 16 / 9, 172, 20000); // starts behind them: nothing in front of a face can smear across the picture
      const root = there?.f?.root;
      const at = root ? root.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 0, -60);
      const turn = root ? root.rotation.y : -Math.PI / 2;
      const ahead = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn));
      const tall = (command ? 87 : 112) * (root ? root.scale.y : 1);
      // Same side of them as the close-up will be, so the room keeps its shape
      cam.position.copy(at).addScaledVector(ahead, 150).add(new THREE.Vector3(ahead.z * side * 60, tall, -ahead.x * side * 60));
      cam.lookAt(at.x, at.y + tall + 14, at.z);
      const start = cam.position.clone();
      const behind = portraitLens(gl);
      set.location = near ?? place;
      set.portraitRoom = place;
      set.own(behind);
      set.feed(behind.texture);
      filmRoom = (b, dt) => {
        place.pose(b, dt);
        place.frame(b.k, [0, 0, 1], 16 / 9, b.t, calm);
        cam.position.copy(start).addScaledVector(ahead, -8 * b.k);
        cam.translateX(5 * side * b.k);
        cam.lookAt(at.x, at.y + tall + 14, at.z);
        const visible = root?.visible;
        const showSeat=command?.visible;
        if (root) root.visible = false;
        if (command) command.visible=false;
        try { behind.render(place.scene, cam); }
        finally {
          if (root) root.visible = visible!;
          if (command) command.visible=showSeat!;
        }
      };
    } else cosmos(set, who === 'ilma' ? 'aqua' : 'blue');
    if (loud) {
      const back = rush(set.shade, set.mood[2], set.warm);
      back.scale.set(150, 84, 1);
      set.add(back, 0, 112, -160);
      set.tick((b) => {
        back.visible = !calm;
        back.material.uniforms.uK!.value = b.t;
      });
    }
    const pose = there?.anim === 'atEase' || who === 'maro' || who === 'elias' || who === 'corvane' ? 'atEase' : 'idle';
    const actor = set.actor(who, 0, 0, -Math.PI/2, flight || command ? 'sit' : pose,
      there?.o ?? (flight ? {helmet:true} : {}), flight ? 24 : 0);
    if(who==='ilma') annunciation(set);
    performance(set,actor,who,a,flight);
    if (flight) column(set,actor);
    if (command) {
      const rig=commandChair(actor);
      set.command=set.add(rig.chair,0,0,0,actor.root.rotation.y);
      set.tick(({t,channel,mouth})=>{
        rig.transmit(t,channel,mouth);
        if(channel?.insert && channel.t>=-.51 && channel.t<.512){
          // The turn from speaking to the crew to addressing every deck.
          const u=ease(channel.t,-.62,.69);
          const eye=at(rig.arm,-45+10*u,84-7*u,KEY_DEPTH+31-4*u).toArray();
          const target=at(rig.arm,-18,54,KEY_DEPTH-3+2*u).toArray();
          set.cam(eye,eye,target,target,28.6);
        }
      });
    }
    if (feel === 'sad' || feel === 'warm') set.drift(26, [200, 160, 120], 3, set.warm, [3, 5, 0], 110);
    set.para = 0.8;
    set.comm = a.comm || there?.comm ? 1 : 0;
    set.snap = loud || feel === 'shock' ? framing==='bust' ? .19 : .108 : framing === 'eyes' ? 0.16 : 0.035;
    set.roll = loud ? side * 0.13 : feel === 'shock' ? side * -0.07 : 0;
    if (loud) set.jolt(0.02, 0.9);
    if (feel === 'shock') set.rays(0, 0.7, 0.9, 1);
  });
  // The 24 settling steps in stageSet apply to the performer alone. Render
  // the room once for each displayed pose, including the initial warm-up.
  if (filmRoom) s.tick(filmRoom);
  return s;
}
