import * as THREE from 'three';
import type { HeroId } from '../../sim/types.ts';
import { castOf } from '../../story/cast.ts';
import { Figure3, isSoft } from './people.ts';
import { vehicles } from './models.ts';
import { stride, suspension, tread } from './suspension.ts';
import { Plume, Skin, mark, part } from './toon.ts';

const { PI, sin, min } = Math;

/** Something with a person in it. */
export interface Ride3 {
  root: THREE.Group;
  skins: Skin[];
  pilot: Figure3;
  pose: (t: number, dt: number, s: { speed: number; leap: number; fire: number; limp: boolean; lean: number; aim: number; course?: number }) => void;
  drop: () => void;
}

/** Bake metal and enamel in the same two toon passes as the fleet, including
 * the seat colour, with a separate additive pass for instrument lamps. */
function chassis(skin: Skin, module: string, color: string) {
  const group = part(skin, `machine:${module}:${color}`, (kit)=>{
    for (const { geometry, color: base, finish } of vehicles.assembly(module)) {
      const enamel = finish==='paint';
      const glass = finish==='glass';
      const bright = finish==='lamp' || finish==='ember' || finish==='led';
      const metal = finish==='brass' || finish==='chrome' || finish==='alloy';
      kit.add(geometry,enamel ? color : '#'+base.getHexString(),{
        gloss: glass ? .85 : metal ? .65 : enamel ? .36 : .2,
        glow: bright ? (finish==='lamp'?1.66:1.27) : undefined,
        paint(c,p) {
          if (!bright) c.multiplyScalar(.78 + .22*THREE.MathUtils.smoothstep(p.y, -33, 12));
        },
      });
    }
  });
  group.name = module;
  return group;
}

function handle(skin:Skin) {
  const bar=part(skin,'Flight controls',k=>{
    k.limb([0,0,-18],[0,0,18],2,2,'#202d4c');
    k.tube(4.1,4.1,6,'#cb8e41',{rot:[PI/2,0,0]});
    for (const side of [-1,1]) {
      k.tube(2.7,2.7,1.9,'#dddde4',{at:[0,0,side*18.6],rot:[PI/2,0,0]});
      k.ball(1.2,1.1,1.3,'#ff5837',{at:[0,2.05,side*18.5],glow:.8});
    }
  });
  bar.name='Control yoke';
  return bar;
}

function pilot(hero: HeroId, color: string): Figure3 {
  return new Figure3({ look: castOf(hero).look, outfit: 'uniform', arm: 'none', scarf: color, soft: isSoft(hero) });
}

/** Strider frame: an open cockpit on two enormous legs, with a cannon for each arm. */
export function strider(hero: HeroId, color: string): Ride3 {
  const skin = new Skin();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(chassis(skin,'Cab',color));
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(0, 14, s * 46);
    g.add(chassis(skin,'Rotary',color));
    g.add(mark('gun', 71.31, -35, 0));
    body.add(g);
    return g;
  });
  for (let i = 0; i < 6; i++) body.add(mark('tube', -30 + (i % 3) * 11, 53, i < 3 ? -18 : 18));
  const bogie = chassis(skin,'Cradle',color);
  root.add(bogie);
  const legs = [-1, 1].map(s => {
    const hip = chassis(skin,'Thigh',color);
    const knee = chassis(skin,'Shin',color);
    const foot = chassis(skin,'Tread',color);
    hip.position.set(0, 0, s*27);
    knee.position.set(20,-34,0);
    foot.position.set(-22,-38,0);
    hip.add(knee);
    knee.add(foot);
    bogie.add(hip);
    return { hip, knee, foot };
  });
  const jets = [-18, 18].map((z) => { const p = new Plume(46, 12, '#7fdcff'); p.root.position.set(-52, -24, z); p.root.rotation.z = PI / 2 - 0.35; body.add(p.root); return p; });
  const yoke=handle(skin);
  yoke.position.set(24,29,0);
  body.add(yoke);
  const who = pilot(hero, color);
  who.root.position.set(0, -15.5, 0);
  who.root.scale.setScalar(0.8);
  body.add(who.root);
  // Start seated so the pilot can reach both handles on the very first frame.
  who.play('sit', 0, 0, 1);
  who.braceAt(yoke);
  let walk = 0;
  return {
    root, skins: [skin, who.skin], pilot: who, drop: () => { skin.dispose(); who.dispose(); },
    pose: (t, dt, s) => {
      if (!s.leap && !s.limp) walk = (walk + dt*s.speed/stride)%1;
      const spring = suspension(walk,s.speed,s.leap,s.limp);
      const { travel, height } = spring;
      const angle = -(s.course ?? 0)-bogie.rotation.y;
      bogie.rotation.y += Math.atan2(sin(angle),Math.cos(angle))*(1-Math.exp(-dt*11));
      bogie.position.set(-4,height,0);
      body.position.y = height + 26 + sin(t*2)*.84;
      body.rotation.set(sin(walk*2*PI)*.038*travel,0,-.094*travel-(s.limp?.4:0));
      legs.forEach((l,i)=>{
        const angles=tread(walk+i*.5,spring);
        l.hip.rotation.z=angles.hip;
        l.knee.rotation.z=angles.knee;
        l.foot.rotation.z=angles.ankle;
      });
      arms.forEach((g, i) => { g.rotation.y = -s.aim; g.position.x = -(s.fire && Math.floor(t * 20) % 2 === i ? 7 : 0); });
      jets.forEach((j) => j.set(s.leap ? 1.4 : 0.12, t));
      who.root.rotation.y=-s.aim*.2;
      yoke.rotation.x=-s.aim*.27;
      who.play('sit', 0, t, dt, 0);
      who.braceAt(yoke);
      who.glance(-s.aim*1.35, -.1+.24*spring.air);
    },
  };
}

/** Sand skiff: a sled with a sail-fin, a ram for a bow and somebody standing on the back. */
export function skiff(hero: HeroId, color: string): Ride3 {
  const skin = new Skin();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(chassis(skin,'Skiff',color));
  const yoke=handle(skin);
  yoke.position.set(14,68,0);
  body.add(yoke);
  for (const z of [-12, 12]) body.add(mark('gun', 64.82, 7, z));
  const jets = [-22, 22].map((z) => { const p = new Plume(58, 13, '#8fe6ff'); p.root.position.set(-76, 0, z); body.add(p.root); return p; });
  const who = pilot(hero, color);
  who.root.position.set(-13, 11.2, 0);
  who.root.scale.setScalar(0.86);
  body.add(who.root);
  who.play('ride',0,0,1);
  who.braceAt(yoke);
  return {
    root, skins: [skin, who.skin], pilot: who, drop: () => { skin.dispose(); who.dispose(); },
    pose: (t, dt, s) => {
      body.position.y = 22 + sin(t * 3.4) * 3 - (s.limp ? 14 : 0);
      body.rotation.set(s.lean, 0, min(0.13, s.speed / 3600) + (s.leap ? 0.08 : 0));
      jets.forEach((j) => j.set(s.limp ? 0 : 0.3 + s.speed / 480 + (s.leap ? 0.7 : 0), t));
      yoke.rotation.y = -s.aim*.46;
      yoke.rotation.x = -.38*s.lean;
      who.play(s.limp ? 'hurt' : 'ride', min(1,s.speed/490), t, dt);
      if (!s.limp) who.braceAt(yoke);
      who.glance(-s.aim*1.43,-.12+.23*s.leap);
    },
  };
}
