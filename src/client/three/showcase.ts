import * as THREE from 'three';
import { baseOf, type Bag } from '../../sim/items.ts';
import type { HeroId } from '../../sim/types.ts';
import type { ActionId } from '../bindings.ts';
import { WEAPONS } from '../../sim/data.ts';
import { sequence, type Attack } from './fencing.ts';
import { demonstrate } from './demonstrate.ts';
import { sfx } from '../audio.ts';
import { OUTFIT } from '../icons.ts';
import { calm } from '../presentation.ts';
import { person, type Anim, type Figure3 } from './people.ts';
import { portraitSky, swatches } from './portraitSky.ts';
import { Lights, type Screen } from './screen.ts';
import { officerPortrait } from './studio.ts';
import { rimLight } from './toon.ts';

export const fits = ['Portrait','Uniform','Field kit','Flight suit'] as const;
export type Fit = typeof fits[number];
const ease = (n:number) => n <= 0 ? 0 : n >= 1 ? 1 : n*n*(3-2*n);
const clamp = THREE.MathUtils.clamp;

/** Viewport for the officer file and equipment screens. This uses the same
 * WebGL device, pose solver, starter patterns and weapon meshes as combat. */
export class Showcase {
  private readonly scene = new THREE.Scene();
  private readonly backdrop = portraitSky(this.scene);
  private readonly camera = new THREE.PerspectiveCamera(9,1,5,2500);
  private readonly lights = new Lights(260);
  private readonly pivot = new THREE.Vector3();
  private readonly orbit = new THREE.Euler(0,0,0,'YXZ');
  private subject: Figure3 | null = null;
  private id: HeroId = 'kaito';
  private fit: Fit = 'Portrait';
  private t = 0;
  private yaw = 0;
  private tilt = 0;
  private angle = 0;
  private pitch = 0;
  private zoom = 1;
  private scale = 1;
  private take = -1;
  private lastCue = -1;
  private lesson?: { move:ActionId; start:number };

  demonstrate(move:ActionId) {
    if (this.lesson?.move!==move) this.lesson={move,start:this.t};
  }
  auto = false;
  art = false;
  constructor() {
    this.lights.set('#ffe2bf',2.29,'#c3d7ff','#bd849c',1.38,[.68,.51,.85]);
    this.lights.aim(0,0);
    this.lights.sun.castShadow = false;
    this.scene.add(this.lights.root);
  }
  load(id:HeroId, fit:Fit, bag:Bag, scarf?:string) {
    if (this.subject) {
      this.scene.remove(this.subject.root);
      this.subject.dispose();
    }
    this.id = id;
    this.fit = fit;
    const item = (k:'suit'|'weapon'|'sidearm') => bag.items.find(i => i.uid === bag.worn[k]);
    const arm = item('weapon'), gun = item('sidearm'), suit = item('suit');
    const actor = this.subject = person(id,
      fit === 'Field kit' ? {
        arm: arm ? baseOf(arm.base).weapon ?? 'none' : 'none',
        gun: gun ? baseOf(gun.base).gun : undefined,
        weaponBase: arm?.base, gunBase: gun?.base,
        glow: arm?.rarity ?? 0, gunGlow: gun?.rarity ?? 0,
        outfit: OUTFIT[suit?.base ?? 'jacket'] ?? 'uniform', scarf:scarf ?? swatches[id],
      } : fit === 'Flight suit' ? { outfit:'void', helmet:true } : {});
    this.scene.add(actor.root);
    this.backdrop.nebula.material.uniforms.band!.value.set(swatches[id]);
    this.t = 0;
    this.reset();
    this.angle = calm ? 0 : -.13;
    this.pitch = 0;
    this.scale = calm ? 1 : .944;
    for (let i=0;i<18;i++) actor.play('idle',0,1,.05);
  }
  reset() {
    this.yaw = this.tilt = 0;
    this.zoom = 1;
    this.auto = false;
    this.take = -1;
  }
  turn(yaw:number, pitch=0) {
    this.auto = false;
    this.yaw += yaw;
    this.tilt = clamp(this.tilt+pitch,-.52,.52);
  }
  magnify(change:number) { this.zoom = clamp(this.zoom*change,.73,1.77); }
  perform() {
    this.reset();
    this.take = 0;
    this.lastCue = -1;
    if (this.fit !== 'Field kit') sfx('ui_ok',.48);
  }
  private gesture(dt:number): [Anim,number,Attack?] {
    if (this.take < 0) return ['idle',0];
    this.take += dt;
    if (this.fit !== 'Field kit') {
      if (this.take > 3.15) this.take = -1;
      return ['idle',0];
    }
    const weapon=this.subject?.weapon;
    const swing=weapon && sequence(weapon,this.take*44,'both');
    if (weapon && swing) {
      const cue=swing.heavy ? 9 : swing.index;
      const s=swing.heavy ? WEAPONS[weapon].heavy : WEAPONS[weapon].light[swing.index]!;
      if (this.lastCue!==cue && swing.tick>=s.windup) {
        sfx(swing.heavy ? 'swing_heavy' : 'swing_light',.58);
        this.lastCue=cue;
      }
      return ['idle',0,swing];
    }
    this.take=-1;
    return ['idle',0];
  }
  draw(screen:Screen, dt:number, area:DOMRect, fitting?:'idle'|'aim') {
    const actor = this.subject;
    if (!actor || !area.height) return;
    this.t += dt;
    const time = calm ? 1 : this.t+1;
    if (this.auto) this.yaw += dt*.61;
    const k = calm ? 1 : 1-Math.exp(-dt*14);
    this.angle += (this.yaw-this.angle)*k;
    this.pitch += (this.tilt-this.pitch)*k;
    this.scale += (this.zoom-this.scale)*k;
    const [anim,fraction,swing] = this.gesture(dt);
    const demo = this.lesson && demonstrate(this.lesson.move,this.t-this.lesson.start,calm,actor.weapon);
    if (calm && swing) swing.trace=false;
    const active = this.take>=0 || !!demo?.attack || !!(demo && demo.anim!=='idle' && demo.anim!=='run');
    const field = this.fit==='Field kit', close = this.fit==='Portrait' || this.fit==='Flight suit';
    const nod = !field && active ? ease(this.take*2.45)-ease((this.take-2.17)*1.22) : 0;
    const bow = !field && active ? ease((this.take-.35)*3.4)-ease((this.take-.81)*2.47) : 0;
    if (demo) actor.play(demo.anim,demo.k,time,calm ? 1 : dt,demo.run,'calm',demo.attack);
    else actor.play(fitting ?? anim, fitting === 'aim' ? .9 : fraction, time,dt,0,'calm',swing);
    const blink = time%4.52 < .116 || bow>.92;
    actor.setMood(`${field && active ? 'stern' : nod>.45 ? 'warm' : 'calm'}:${blink?'shut':'open'}`,close);
    let span: number;
    const { camera, pivot } = this;
    if (demo) {
      const narrow = area.width<area.height*1.25;
      const fromRight = demo.turn<-Math.PI/2;
      const bias = narrow && !demo.run && demo.turn>-.82;
      actor.root.rotation.y = bias ? demo.turn-.38 : demo.turn;
      pivot.set(demo.run ? fromRight ? -4 : 4 : bias ? 17 : 6,demo.center,0);
      camera.position.set(0,demo.center+17,415);
      span=demo.span;
    } else if (close) {
      const {eye,at} = officerPortrait(actor,this.id,time,1-nod);
      camera.position.set(...eye);
      pivot.set(...at);
      const offset = (this.fit==='Flight suit'?5:3)+nod*4.8;
      pivot.y -= offset;
      camera.position.y -= offset;
      span = (this.fit==='Flight suit' ? 55 : 46) + nod*12;
    } else if (fitting) {
      // A three-quarter view framed above the attribute panel. Keep the
      // drawn sidearm clear of the face when switching weapons.
      const aim = fitting === 'aim';
      actor.root.rotation.y = aim ? -1.42 : -1.11;
      pivot.set(aim ? 9 : 1,88,0);
      camera.position.set(0,84,415);
      span = aim ? 123 : 112;
    } else {
      actor.root.rotation.y = field ? -1.14 : -1.33;
      // Track the head as the frame closes over the uniform. Raising the
      // camera and aim together keeps the perspective and the feet stable.
      const rise=29*ease((this.scale-1)/.77);
      pivot.set(field ? 4 : 0,67+rise,0);
      camera.position.set(0,77+rise,415);
      span = field ? 158 : 147;
    }
    if (!demo && !fitting && this.fit==='Uniform') {
      actor.portraitStance(1-nod);
      const bank = { kaito:.032, mira:-.082, juno:.052, reyes:-.03 }[this.id];
      actor.leanTowards(0,0,bank*(1-nod));
      actor.faceDirection({kaito:.57,mira:.22,juno:.35,reyes:.31}[this.id],.029,-bank);
    }
    if (nod) {
      actor.handToHeart(nod);
      actor.faceDirection(-.14*nod,.03-bow*.19,-.03);
    }
    this.orbit.set(-this.pitch,-this.angle,0);
    camera.position.sub(pivot).applyEuler(this.orbit).add(pivot);
    camera.lookAt(pivot);
    const h = innerHeight, w = innerWidth;
    const height = span * Math.max(h/area.height, (demo ? .96 : fitting === 'aim' ? .62 : fitting ? .48 : close ? .97 : field ? .9 : .59)*h/area.width);
    camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(.5*height/camera.position.distanceTo(pivot)));
    camera.zoom = this.scale;
    // An off-centre film gate keeps the face undistorted at the edge of an
    // ultrawide monitor. Portrait phones see exactly the same close-up.
    camera.setViewOffset(w,h,(w-area.width)*.5-area.left,(h-area.height)*.5-area.top,w,h);
    const {sky,nebula} = this.backdrop;
    sky.position.copy(camera.position);
    sky.quaternion.copy(camera.quaternion);
    sky.rotateY(.017*Math.sin(this.angle));
    nebula.material.uniforms.shift!.value=.21*Math.sin(this.angle)+time*.032;
    rimLight.value.set('#78cbff').multiplyScalar(1.23);
    screen.plain();
    screen.glow(.45);
    const u = screen.finish.uniforms;
    u.uBlack!.value = u.uFade!.value = u.uPunch!.value = 0;
    u.uGrade!.value = .08;
    u.uShade!.value.set('#211a46');
    u.uSun!.value.set('#ffd8a8');
    actor.root.visible = !this.art;
    screen.render(this.scene,camera,time);
  }
  dispose() {
    this.subject?.dispose();
    this.subject = null;
    this.backdrop.dispose();
    this.lights.sun.dispose();
    this.scene.clear();
  }
}
