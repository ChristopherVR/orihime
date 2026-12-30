/** Seen intact on approach and in freefall after the duel. */
import { drawn } from './cel.ts';
import { ease, pulse } from './lastWatch.ts';
import { cosmos } from './orbit.ts';
import { world } from './planets.ts';
import { VESSELS } from './ships.ts';
import type { FilmSet } from './stages.ts';
import { dice, type V3 } from './toon.ts';
import { video } from '../video.ts';

const {sin, cos, PI} = Math;
export function nightworks(s: FilmSet,abandoned=false) {
  s.light('#ffb070', 2, '#6a4ad8', '#3a1020', 1, [0.25, 0.3, -0.2], { rim: '#ff9a5a', shade: '#1a0a4a', reach: 1900 });
  world(cosmos(s,'violet'),'forge',{x:.5,y:1.55,r:1.02,light:-1.2,full:.3});
  const IRON = '#3b3450';
  const cage = s.make('forgecage', (k) => {
    for (const [r, a] of [[300, 0], [274, 0.62], [250, -0.7]] as const) k.torus(r, 13, IRON, { rot: [0, a, 0], n: 90, gloss: 0.4 }).torus(r - 14, 3, '#ff9a4a', { rot: [0, a, 0], n: 90, glow: 1.7 });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; k.box(26, 16, 38, i % 3 ? '#544a72' : '#7a4a3a', { at: [cos(a) * 304, sin(a) * 304, 0], rot: [0, 0, a], r: 3 }); if (i % 2) k.limb([cos(a) * 296, sin(a) * 296, 0], [cos(a) * 112, sin(a) * 112, 0], 4, 1.4, '#6a5f8a'); }
  }, 170, 110, -340);
  const orb = s.add(drawn('fire', 3, '#ffc070'), 170, 110, -340);
  orb.material.uniforms.uSize!.value = 118;
  s.tick((b) => { cage.rotation.y = 0.5 + b.t * 0.03; orb.material.uniforms.uK!.value = 0.06 + 0.03 * sin(b.t * 7); orb.material.uniforms.uSeed!.value = 3 + (Math.floor(b.t * 12) % 5) * 0.3; });
  const glow=s.glow('#ff8a3a', 1500, 0.75, 170, 110, -360, 0.05);
  glow.position.z -= 40;
  // Thread, hot where it leaves the fire and black by the time it is wound
  const d = dice(12);
  const thread=s.make('forgethread', (k) => {
    for (let i = 0; i < 46; i++) { const y = -150 + d() * 40; const [x, z] = [-760 + d() * 420, -520 + d() * 420]; const mid: V3 = [170 + (x - 170) * 0.42, 110 + (y - 110) * 0.3 - 20 * d(), -340 + (z + 340) * 0.42]; k.limb([170 - 60 * d(), 70 + d() * 80, -330], mid, 1.5, 1.2, '#ff9a4a', { glow: 1.5 }); k.limb(mid, [x, y, z], 1.2, 1, '#14101f'); }
  });
  // Spindle towers, decks and gantries, with windows small enough to say how big it all is
  s.make('forgeworks', (k) => {
    for (let i = 0; i < 26; i++) {
      const [x, z] = [-1100 + (i % 13) * 185 + d() * 90, i < 13 ? -760 - d() * 300 : -330 + d() * 330];
      if (i >= 13 && x > -260 && x < 560) continue;
      const [w, top] = [34 + d() * 46, -120 + d() * (i < 13 ? 330 : 90)];
      k.stack([[-620, w * 1.3, w * 1.3, w * 1.3], [top - 130, w, w, w], [top - 124, w * 1.16, w * 1.16, w * 1.16], [top - 96, w * 1.16, w * 1.16, w * 1.16], [top - 90, w * 0.7, w * 0.7, w * 0.7], [top, w * 0.5, w * 0.5, w * 0.5]], i % 3 ? '#2b2542' : '#3a2c44', { at: [x, 0, z], n: 12 });
      k.limb([x, top, z], [x + 4, top + 60 + d() * 90, z], 2.4, 0.6, '#6a5f8a').ball(3, 3, 3, '#ff5a4a', { at: [x + 4, top + 66, z], glow: 2, n: 8 });
      for (let j = 0; j < 9; j++) k.box(3, 5, 3, j % 3 ? '#ffb45a' : '#ffe0a0', { at: [x + (d() - 0.5) * w * 1.1, top - 104 - Math.floor(d() * 12) * 17, z + w * 1.02], glow: 1.3, r: 0 });
      if (i % 2) k.box(210, 9, 16, '#3b3450', { at: [x + 90, top - 150, z + 6], r: 1 }).box(200, 1.6, 2, '#ff9a4a', { at: [x + 90, top - 143, z + 15], glow: 1.3, r: 0 });
    }
  });
  if(!abandoned) for (let i = 0; i < 5; i++) { const g = s.craft(VESSELS.carrier!(), 0, 0, 0, i % 2 ? PI : 0, 0.2); s.tick((b) => void g.position.set(-500 + i * 230 + (i % 2 ? -1 : 1) * b.t * 16, -30 + (i * 67) % 150, -170 - i * 60)); }
  s.drift(170, [2000, 900, 900], 5, '#ffa860', [14, 34, 0]);
  s.cam([-330, -70, 820], [-250, -40, 730], [90, 60, -260], [100, 74, -260], 46);
  return {orb,cage,thread,glow};
}

/** Detach individual ring links on the pressure front. Drive each link
 * from time since fracture so that archive scrubbing is reversible. */
export function coreOpens(s: FilmSet) {
  const {orb,cage,thread,glow}=nightworks(s,true);
  const rupture=1.12, d=dice(517);
  const seam=s.flare('#ff9846',479,170,110,-246);
  const vent=s.make('Core to trunk',k=>{
    k.limb([0,0,0],[0,-1149,0],15,37,'#fffade',{glow:2.47});
    for(let j=0;j<22;j++){
      const a=j*PI/11, r=28+d()*23;
      k.limb([14*cos(a),0,14*sin(a)],[r*cos(a),-192-d()*668,r*sin(a)],4.6,.49,'#ff9a36',{n:7,glow:1.54});
    }
  },170,110,-340);
  const down=s.glow('#ffb953',441,0,170,-291,-340);
  const ring=s.make('Reflected shock',k=>{
    for(const r of [178,183,204])k.torus(r,1.62,'#ffe666',{rot:[PI/2,.12,.087],n:128,glow:2.1});
  },170,110,-340);
  s.blast(170,110,-346,174,rupture)
   .blast(558,-81,-629,97,rupture+.43)
   .blast(-401,-85,-209,86,rupture+.86)
   .blast(-555,-185,-71,147,rupture+1.29);
  s.groupImpacts();
  s.jolt(rupture,.49).jolt(rupture+.91,.26);
  // The pressure front leaves the dust from all three hoops suspended
  // against the planet even after the luminous core has gone out.
  const clouds=Array.from({length:47},(_,i)=>{
    const a=2*PI*i/47;
    const size=106+d()*117;
    const c=s.add(drawn('cloud',d()*53,i%3?'#946061':'#f5945b',.22));
    return {a,c,size,radius:149+d()*103,z:(d()-.5)*176};
  });
  const core=s.glow('#ee541a',765,1.25,170,110,-337);
  s.tick(({t})=>{
    const u=Math.max(0,t-rupture);
    core.material.opacity=(video.flash==='low'?.4:.89)*ease(u,.41,.72)*(1-ease(u,.8,3.17));
    for(const {c,a,radius,z,size} of clouds) {
      const v=Math.max(0,u-.24-.11*cos(a*11));
      c.visible=v>0;
      if(!c.visible) continue;
      const r=radius*(1-Math.exp(-1.85*v))+67*v;
      c.position.set(170+r*cos(a),110+(.68+.07*v)*r*sin(a)+.36*z,-339+z+.29*r*sin(a));
      c.material.uniforms.uSize!.value=size*ease(v,0,.87)*(1+.28*v);
      c.material.uniforms.uK!.value=.08+.24*v;
    }
  });
  const links=Array.from({length:42},(_,i)=>{
    const a=PI*i/7+d()*.12;
    const r=76+12*(i%3);
    const v=156+257*d();
    const g=s.make('broken link '+i%3,k=>{
      k.box(11,33,21,'#483852',{r:1.5});
      k.box(17,13,26,'#2c2742',{r:1.5});
      k.box(1.5,39,15,'#fe6d2e',{at:[-6.7,0,0],glow:1.47});
      k.box(1.8,7,6,'#ffc968',{at:[0,0,13],glow:1.5});
    });
    return {g,a,r,v,dz:(d()-.29)*536,spin:2+d()*4,delay:d()*.072,size:.3+d()*.98};
  });
  s.tick(({t})=>{
    const sink=ease(t,-.21,rupture);
    const shock=Math.max(0,t-rupture);
    const flash=video.flash==='low'?.38:1;
    const fade=1-ease(t,rupture,rupture+2.17);
    const fall=ease(shock,0,.96);
    vent.visible=shock>0;
    vent.scale.set(.77+.34*sin(11*t),fall+.01,1);
    down.material.opacity=fall*(.38+.12*sin(t*14));
    down.position.y=110-641*ease(shock,0,3.61);
    ring.visible=shock>0;
    ring.scale.setScalar(.001+shock*2.81);
    const a=ease(t,-.62,4.8),h=ease(t,2.48,4.82);
    const eye:V3=[-167+874*a,251-491*a,468+472*a];
    const at:V3=[159,105-364*h,-334];
    s.cam(eye,eye,at,at,46.52-11*h);
    s.roll=-.063+.07*a;
    cage.rotation.x=-.346-.06*t-.54*sink;
    cage.rotation.z=.67+.06*t+1.86*sink;
    cage.scale.setScalar(.78-.46*sink);
    cage.visible=t<rupture+.08;
    thread.visible=false;
    orb.material.uniforms.uSize!.value=(123-65*sink+238*ease(shock,0,.56))*fade;
    glow.material.opacity=.77*(1-sink)+fade*flash*.48;
    seam(flash*(.08+.42*sink+.94*pulse(t,rupture,.128))*fade);
    for(const l of links){
      const time=shock-l.delay;
      l.g.visible=time>0;
      if(!l.g.visible) continue;
      const r=l.r+l.v*time;
      l.g.position.set(170+r*cos(l.a),110+r*sin(l.a)-time*time*23,-350+time*l.dz);
      l.g.rotation.set(l.spin*time,l.spin*time*.574,l.a+.57*time);
      l.g.scale.setScalar(l.size*ease(time,0,.096));
    }
  });

}
