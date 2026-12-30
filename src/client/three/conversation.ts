import * as THREE from 'three';
import type { CastId } from '../../story/cast.ts';
import { BRIDGE } from '../../sim/bridge.ts';
import { commandChair } from './commandChair.ts';
import { calm } from '../presentation.ts';
import { portraitLens } from './cel.ts';
import { stageSet, type Beat, type FilmSet } from './stages.ts';
import { annunciation } from './weaver.ts';
import type { Screen } from './screen.ts';
import { rimLight } from './toon.ts';

// Shoot from the free side of each station, towards the ship's windows or work light.
const axis: Partial<Record<CastId, [number,number]>> = {
  maro: [.1,-1], kaito: [.52,-1], juno: [.78,-.56], mira: [-.44,.98],
  reyes: [.22,-1], pip: [-1,-.15], ilma: [1,-.82],
};

/** Close coverage on the upper deck. The actual room at the speaker's post
 * is photographed once, with the near plane just beyond the speaker. */
export class Conversation {
  private readonly film: FilmSet;
  private readonly point = new THREE.Vector3();
  private readonly gaze = new THREE.Vector3();
  private readonly who: CastId;
  private pull = 0;
  private readonly height: number;
  constructor(screen: Screen, deck: THREE.Scene, who: CastId, x: number, z: number) {
    this.who = who;
    const [dx,dz] = axis[who] ?? [0,-1];
    const cool = who === 'ilma' || who === 'reyes';
    const warm = who === 'mira' || who === 'juno';
    this.film = stageSet(s => {
      s.light(cool ? '#ffefda' : '#ffe2bf', 2.32, warm ? '#ffceb9' : '#b2c9ff', '#493472', 1.23,
        [.62,.68,.94], {shade:'#222267', warm:'#ffe4bb', reach:200});
      s.lights.sun.castShadow = false;
      const lens = portraitLens(screen.gl);
      s.own(lens);
      const cam = new THREE.PerspectiveCamera(48, 16/9, 206, 12000);
      const high = who === 'maro' ? BRIDGE.upper : 0;
      cam.position.set(x-164*dx, 81+high, z-164*dz);
      cam.lookAt(x, 73+high, z);
      lens.render(deck,cam);
      s.feed(lens.texture);
      const actor=s.actor(who,0,0,-Math.PI*.5 + (who === 'ilma' ? .11 : .47), who==='maro'?'sit':'idle');
      if (who==='maro') {
        // If the illustration fails to load, keep her at her station.
        const rig=commandChair(actor);
        s.command=s.add(rig.chair,0,0,0,actor.root.rotation.y);
        s.tick(({t})=>rig.pose(t));
      }
      if (who === 'ilma') annunciation(s);
      else s.drift(46, [180,130,80], 1.5, warm ? '#ffc77c' : '#86caff', [1.9,2.4,.1],103);
      s.para = .26;
    });
    this.height = this.film.cast.get(who)!.f!.eyes(this.point).y;
  }

  draw(screen: Screen, beat: Beat, dt: number, listening: boolean, focus: DOMRect, paper: boolean) {
    const s=this.film, actor=s.cast.get(this.who)!.f!;
    s.pose(beat,dt);
    const time = calm ? 0 : beat.t;
    const sway = Math.sin(.78*time);
    // As the officer waits for a reply, hold the eyeline and slowly push in.
    this.pull += ((listening ? 1 : 0) - this.pull) * (1-Math.exp(-dt*3.8));
    const intimacy = calm ? 0 : .11*this.pull+.058*(1-Math.exp(-time*.17));
    const emphasis = Math.sin(Math.PI*(beat.delivery ?? 0));
    const down = beat.feel === 'sad' ? .088*emphasis : 0;
    const weight = beat.feel === 'stern' ? -.042 : .015;
    const nod = Math.exp(-(((beat.delivery ?? 0)-.64)**2)*57);
    actor.lookAtPoint(this.gaze.set(43 + 4*sway + down*138, this.height+5, 141), weight-.072*nod-down+.011*sway);
    // An eye flick precedes the held look at the player. A speaker who
    // looks away on a difficult line returns to the questioner for a reply.
    const answer = beat.delivery ?? 0;
    const aside = calm || listening ? 0 : THREE.MathUtils.smoothstep(answer,.085,.14)-THREE.MathUtils.smoothstep(answer,.36,.43);
    const flick = calm ? 0 : .12*Math.tanh(5.2*Math.sin(time*1.61));
    actor.glance(-.38+flick+aside*(beat.feel==='sad'?.61:-.32), .042+nod*.176-down*4);
    const q = this.who === 'pip' ? .72 : 1;
    const w = innerWidth, h = innerHeight;
    const span = (this.who === 'ilma' ? 72 : this.who === 'pip' ? 76 : 60)*q*(1-intimacy);
    const fit = Math.min(focus.height, focus.width*1.32);
    const height = span*h/Math.max(1,fit);
    const at = this.height - span*(this.who === 'pip' ? .12 : .177) + intimacy*15*q;
    const z = 214*q;
    const dx = -7+sway*2;
    s.cam([dx,at-9,z],[dx,at-9,z],[0,at,0],undefined,THREE.MathUtils.radToDeg(2*Math.atan(.5*height/z)));
    s.frame(0,[0,0,1],screen.aspect,time,calm);
    const cam = s.camera;
    cam.zoom = 1;
    cam.setViewOffset(w,h,(w-focus.width)*.5-focus.left,(h-focus.height)*.5-focus.top,w,h);
    rimLight.value.set(this.who === 'mira' ? '#9fe0ff' : '#78caff').multiplyScalar(1.13);
    screen.plain();
    screen.glow(.44);
    s.dress(screen,beat.t,calm ? 0 : Math.max(0,.42-beat.t*2.85),calm);
    screen.finish.uniforms.uGrade!.value=.08;
    actor.root.visible=!paper;
    if(s.command)s.command.visible=!paper;
    s.render(screen,time,time);
  }
  dispose() { this.film.dispose(); }
}
