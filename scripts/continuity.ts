/** Pose and blocking checks on the actual meshes. Run against Vite after editing the opening sets. */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import pkg from '../package.json' with { type: 'json' };
import type { ShotArt } from '../src/story/scenes.ts';

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  await page.goto(process.env.SILK_URL ?? 'http://localhost:' + pkg.config.webPort);
  await page.waitForSelector('.deck .sail');
  const result = await page.evaluate(async () => {
    const source = '/src/client/three/';
    const { buildSet }: typeof import('../src/client/three/stages.ts') = await import(source + 'stages.ts');
    const { adultWrist, barWrist, childWrist, padWrist, restWrist }: typeof import('../src/client/three/grips.ts') = await import(source + 'grips.ts');
    const { prop }: typeof import('../src/client/three/props.ts') = await import(source + 'props.ts');
    const { landmarks }: typeof import('../src/client/three/land.ts') = await import(source + 'land.ts');
    const { STAGES }: typeof import('../src/sim/stages.ts') = await import(source + '../../sim/stages.ts');
    const peak = { family: 0, tablet: 0, rail: 0, lever: 0, rest: 0, projection: 0, neighbours: Infinity, stuck: 0, dishes: 0, lowest: 1, aim: 0, mercury: 0, gaze: 0 };
    for (const [art, span] of [
      ['ferry', 10],
      ['noon', 6],
      ['earthIce', 6.32],
      ['harvest', 10.6],
      ['capsule', 11],
      ['shelter', 6.5],
      ['watch', 7.5],
      ['parley', 7.5],
      ['magpie', 8.35],
      ['magpieAfter', 15.2],
      ['gunOrder', 1.74],
      ['helm', 2.8],
      ['warBridge', 6],
      ['penelopeHit', 8],
    ] as const) {
      const s = buildSet(art, undefined);
      const clasp = s.scene.getObjectByName('Family handhold');
      const pedestrians = s.scene.children.filter((c) => c.name === 'pedestrian');
      const receivers = s.scene.children.filter((c) => c.name === 'radioDish');
      if (['ferry','noon','earthIce','shelter','harvest'].includes(art) && !clasp) throw Error('Missing handhold');
      if (art === 'shelter' && pedestrians.length < 17) throw Error('Missing residents');
      if (art === 'capsule' && !s.scene.getObjectByName('Data tablet')) throw Error('Missing reader');
      const projection = s.scene.getObjectByName('Hologram focus');
      if (art === 'capsule' && !projection) throw Error('Missing projection');
      const bridge = art === 'magpie' || art === 'magpieAfter' || art === 'helm' || art === 'gunOrder';
      if (bridge && !s.scene.getObjectByName('Magpie command rail')) throw Error('Missing command rail');
      const planted = new Map<number, number>();
      for (let frame = 0; frame <= Math.floor(span * 30); frame++) {
        const t = frame / 30;
        const call = art === 'warBridge' || art === 'penelopeHit';
        const speaker = call ? (t < span / 2 ? 'maro' : 'elias') : bridge ? 'maro' : null;
        s.pose({ t, k: t / span, mouth: 0, blink: false, speaker, delivery: (t / span * 2) % 1 }, 1 / 30);
        if (call) {
          for (const id of ['maro', 'elias'] as const) {
            const head = s.cast.get(id)!.f!.root.getObjectByName('Head joint')!;
            const other = s.cast.get(id === 'maro' ? 'elias' : 'maro')!.f!;
            const aim = other.eyes(head.position.clone()).sub(head.getWorldPosition(head.position.clone())).normalize();
            const facing = head.position.clone().set(1, 0, 0).transformDirection(head.matrixWorld);
            peak.gaze = Math.max(peak.gaze, facing.angleTo(aim));
          }
        }
        if (clasp)
          for (const { f } of s.people) {
            if (f.root.name !== 'Mother' && f.root.name !== 'Daughter') continue;
            const adult = f.root.name === 'Mother';
            const wrist = clasp.localToWorld((adult ? adultWrist : childWrist).clone());
            const cuff = f.cuff(adult ? 'L' : 'R');
            peak.family = Math.max(peak.family, wrist.distanceTo(cuff));
            if (art === 'earthIce' || art === 'shelter') {
              for (const ankle of f.root.getObjectsByProperty('name','Ankle')) {
                const p = ankle.localToWorld(ankle.position.clone().set(0,-5.5,0));
                const last = planted.get(ankle.id);
                if (p.y < -.001) throw Error('Boot through ground at ' + t);
                if (p.y > .00001) planted.delete(ankle.id);
                else {
                  if (last !== undefined && Math.abs(p.z-last) > .001) throw Error('Sliding boot at ' + t);
                  planted.set(ankle.id,p.z);
                }
              }
            }
          }
        for (const { f, anim } of s.people)
          if (anim === 'atEase') {
            const hands = f.root.getObjectByName('Hands behind back')!;
            for (const side of ['L', 'R'] as const) {
              const wrist = hands.localToWorld(restWrist(side));
              peak.rest = Math.max(peak.rest, wrist.distanceTo(f.cuff(side)));
              if (f.root.worldToLocal(wrist).x >= 0) throw Error('Wrist in front of torso');
            }
          }
        if (projection)
          for (const { f, anim } of s.people) {
            if (anim !== 'read' && anim !== 'atEase') continue;
            const head = f.root.getObjectByName('Head joint')!;
            const aim = projection.position.clone().sub(head.getWorldPosition(projection.position.clone())).normalize();
            const actual = aim.clone().set(1, 0, 0).transformDirection(head.matrixWorld);
            peak.projection = Math.max(peak.projection, actual.angleTo(aim));
            if (actual.y < 0) throw Error('Looking down at tablet during the briefing');
          }
        for (const { f, anim } of s.people)
          if (anim === 'read') {
            const tablet = f.root.getObjectByName('Data tablet')!;
            for (const side of ['L', 'R'] as const) {
              const wrist = tablet.localToWorld(padWrist(side));
              const cuff = f.cuff(side);
              peak.tablet = Math.max(peak.tablet, wrist.distanceTo(cuff));
            }
          }
        if (art === 'penelopeHit' || bridge)
          for (const { f, anim } of s.people)
            if (anim === 'tinker' || anim === 'brace') {
              const lever = anim === 'tinker';
              const bar = s.scene.getObjectByName(lever ? 'Emergency shutoff' : bridge ? 'Magpie command rail' : 'Penelope command rail')!;
              const key = lever ? 'lever' : 'rail';
              for (const side of ['L', 'R'] as const) peak[key] = Math.max(peak[key], f.cuff(side).distanceTo(bar.localToWorld(barWrist(side))));
            }
        for (const o of pedestrians) {
          const [x, z] = o.userData.velocity;
          if (x !== 0 || !z || -Math.sin(o.rotation.y) * z < 0.99 * Math.abs(z)) peak.stuck++;
          for (const other of pedestrians) if (other !== o) peak.neighbours = Math.min(peak.neighbours, o.position.distanceTo(other.position)/Math.max(o.scale.x, other.scale.x));
        }
        for (const head of receivers) {
          const axis = head.position.clone().set(0, 1, 0).applyQuaternion(head.quaternion);
          peak.lowest = Math.min(peak.lowest, axis.y);
          if (t === span) {
            const signal = head.position.clone().set(1238, 1970, -4150).sub(head.position).normalize();
            peak.aim = Math.max(peak.aim, axis.angleTo(signal));
            peak.mercury++;
          }
        }
      }
      s.dispose();
    }
    const dishes = STAGES.mars.props.flatMap((v, i) => (v.kind === 'dish' ? [prop(v.kind, v.r, i)] : []));
    const horizon = landmarks('mars', () => 0);
    const examine = (o: (typeof horizon.children)[number]) => {
      if (o.name !== 'Mars receiver') return;
      o.updateWorldMatrix(true, false);
      const up = o.matrixWorld.elements;
      peak.dishes++;
      peak.lowest = Math.min(peak.lowest, up[5] / Math.hypot(up[4], up[5], up[6]));
    };
    for (const d of dishes) {
      d.tick?.(0);
      d.root.traverse(examine);
    }
    horizon.traverse(examine);
    return peak;
  });
  console.log(result);
  assert.equal(result.stuck, 0);
  assert.ok(result.neighbours > 41);
  assert.ok(result.family < 0.001 && result.tablet < 0.001 && result.rail < 0.001 && result.lever < 0.001);
  assert.ok(result.rest < 0.001 && result.projection < 0.01);
  assert.equal(result.dishes, 5);
  assert.equal(result.mercury, 5);
  assert.ok(result.lowest > 0.35 && result.aim < 0.001);
  assert.ok(result.gaze < 0.05, 'Both ends of the Penelope call should look at each other even during the reply nod');
  const cockpit = await page.evaluate(async () => {
    const source = '/src/client/three/';
    const { strider }: typeof import('../src/client/three/rides.ts') = await import(source + 'rides.ts');
    const { barWrist }: typeof import('../src/client/three/grips.ts') = await import(source + 'grips.ts');
    const { slotColor }: typeof import('../src/client/colors.ts') = await import(source + '../colors.ts');
    const { buildSet }: typeof import('../src/client/three/stages.ts') = await import(source + 'stages.ts');
    const { marks }: typeof import('../src/client/three/toon.ts') = await import(source + 'toon.ts');
    const { CRATER_CUTS }: typeof import('../src/story/scenes.ts') = await import(source + '../../story/scenes.ts');
    let yoke = 0,
      rounds = 0,
      bore = 0,
      edge = Infinity;
    for (const [slot, hero] of (['kaito', 'mira', 'juno', 'reyes'] as const).entries()) {
      const rig = strider(hero, slotColor(slot));
      const controls = rig.root.getObjectByName('Control yoke')!;
      for (let i = 0; i < 100; i++) {
        const t = i / 60;
        rig.root.rotation.y = t * 5;
        rig.root.position.set(23 * t, 41 * t, -78 * t);
        rig.pose(t, 1 / 60, {
          aim: 0.6 * Math.sin(t * 5),
          leap: i > 36 && i < 71 ? (i - 36) / 34 : 0,
          fire: i % 2,
          lean: 0,
          speed: 170,
          limp: false,
        });
        for (const side of ['L', 'R'] as const) {
          yoke = Math.max(yoke, controls.localToWorld(barWrist(side)).distanceTo(rig.pilot.cuff(side)));
        }
      }
      rig.drop();
    }
    // Measure the tail just as each tracer appears, and the head at the blade contact.
    for (const cut of ['counterfire', 'deflect'] as const) {
      const set = buildSet(cut, undefined, { hero: 'juno', slot: 2 });
      const ports = marks(set.scene, 'gun'),
        blade = marks(set.scene, 'edge')[0]!;
      const samples = cut === 'deflect' ? [12.12 - 1e-8] : [10.71, 10.87, 11.02, 11.19, 11.72].map((t) => t + 1e-5);
      for (const now of samples) {
        const t = now - CRATER_CUTS[cut];
        set.pose({ t, k: t / 1.44, mouth: 0, blink: false, speaker: null }, 1 / 60);
        const tracers = set.scene.children.filter((o) => o.visible && o.name === 'strider tracer');
        if (cut === 'deflect') {
          const tip = tracers[0]!.localToWorld(set.camera.position.clone().set(0, 0.5, 0));
          edge = tip.distanceTo(blade.getWorldPosition(tip.clone()));
        } else {
          const shot = tracers.find((o) => o.scale.y < 1)!;
          const tail = shot.localToWorld(set.camera.position.clone().set(0, -0.5, 0));
          const muzzle = ports[rounds % 2]!;
          const direction = tail.clone().set(0, 1, 0).applyQuaternion(shot.quaternion);
          bore = Math.max(
            bore,
            tail.distanceTo(muzzle.getWorldPosition(tail.clone())),
            direction.distanceTo(tail.clone().set(1, 0, 0).applyQuaternion(muzzle.getWorldQuaternion(shot.quaternion.clone()))),
          );
          rounds++;
        }
      }
      set.dispose();
    }
    return { yoke, rounds, bore, edge };
  });
  console.log(cockpit);
  assert.equal(cockpit.rounds, 5);
  assert.ok(cockpit.yoke < 0.001 && cockpit.bore < 0.001 && cockpit.edge < 0.001);
  const alignment = await page.evaluate(async () => {
    const source = '/src/client/three/';
    const { FilmSet }: typeof import('../src/client/three/stages.ts') = await import(source + 'stages.ts');
    const { Fleet }: typeof import('../src/client/three/fleet.ts') = await import(source + 'fleet.ts');
    const { Effects }: typeof import('../src/client/three/fx.ts') = await import(source + 'fx.ts');
    const { createWorld, newCampaign, loadStage }: typeof import('../src/sim/world.ts') = await import(source + '../../sim/world.ts');
    const { addHazard }: typeof import('../src/sim/combat.ts') = await import(source + '../../sim/combat.ts');
    const { BARRAGE }: typeof import('../src/sim/data.ts') = await import(source + '../../sim/data.ts');
    const world = createWorld(1, newCampaign());
    loadStage(world, 'saturn');
    world.done = 3;
    addHazard(world, {
      kind: 'beam',
      x: 0,
      y: -300,
      a: Math.PI,
      r: BARRAGE.width,
      len: BARRAGE.len,
      damage: 1,
      delay: BARRAGE.delay,
      life: BARRAGE.life,
    });
    const shot = world.hazards[0]!;
    const set = new FilmSet();
    const fleet = new Fleet();
    const camera = set.camera;
    const fx = new Effects(camera);
    let separation = 0,
      offset = 0,
      beams = 0;
    fx.beam = (x, y, z, angle, length) => {
      const muzzle = fleet.root.getObjectByName('Pursuit gun')!;
      const ray = camera.position.clone().set(x, y, z);
      separation = Math.max(separation, ray.distanceTo(muzzle.getWorldPosition(ray.clone())));
      const end = ray
        .clone()
        .set(shot.x - shot.len, 4, shot.y)
        .project(camera);
      const rendered = ray
        .clone()
        .add(ray.clone().set(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(length))
        .project(camera);
      offset = Math.max(offset, Math.hypot(rendered.x - end.x, rendered.y - end.y));
      beams++;
    };
    // Try a moving camera at phone, desktop and ultrawide ratios. Check all live frames.
    for (const aspect of [9 / 16, 16 / 9, 21 / 9]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      for (let i = 0; i < shot.warn + BARRAGE.life; i++) {
        shot.delay = Math.max(0, shot.warn - i);
        shot.life = BARRAGE.life - Math.max(0, i - shot.warn);
        const cam = { x: -1820 - i * 5, z: i * 2, h: 930 };
        camera.position.set(cam.x, 840 + Math.cos(i) * 5, cam.z + 975);
        camera.lookAt(cam.x, 0, cam.z);
        camera.updateMatrixWorld();
        fx.begin(i / 60);
        if (fleet.chase(world, i / 60, 1 / 60, cam, camera, fx) !== shot) throw Error('Missing pursuit gun');
        fx.end(1 / 60);
      }
    }
    fleet.muster(null);
    set.dispose();
    return { separation, offset, beams, expected: 3 * BARRAGE.life };
  });
  console.log(alignment);
  assert.equal(alignment.beams, alignment.expected);
  assert.ok(alignment.separation < 0.001 && alignment.offset < 0.00001);
  const sets = (
    process.argv.length > 2 ? process.argv.slice(2) : ['ferry', 'noon', 'parley', 'capsule', 'magpie', 'magpieAfter', 'gunOrder', 'helm', 'warBridge', 'penelopeHit', 'shelter', 'earthIce','harvest']
  ) as ShotArt[];
  for (const art of sets) {
    const report = await page.evaluate(async (shot) => {
      const url = '/src/client/clip.ts';
      const { clip }: typeof import('../src/client/clip.ts') = await import(url);
      return clip(shot);
    }, art);
    console.log(report.join('\n'));
    if (report.length > 1) process.exitCode = 1;
  }
} finally {
  await browser.close();
}
