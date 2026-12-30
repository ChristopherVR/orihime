import '@fontsource/saira-extra-condensed/latin-700.css';
/** Developer contact sheet: /gallery.html?sheet=orihime. Not part of the build. */
import * as THREE from 'three';
import type { StageId } from '../sim/stages.ts';
import type { EnemyKind, HeroId } from '../sim/types.ts';
import type { View } from './session.ts';
import type { Shot } from '../story/scenes.ts';
import { drawSky } from './art/sky.ts';
import { Lights, Screen } from './three/screen.ts';
import { enemyBody, type Act } from './three/beasts.ts';
import { Figure3, isSoft, person, type Anim } from './three/people.ts';
import { CAST, type CastId } from '../story/cast.ts';
import { VESSELS, earthship, magpie, orihime, rock, wing, wreck, type Craft3 } from './three/ships.ts';

const screen = new Screen(document.body);
const scene = new THREE.Scene();
const lights = new Lights(1100);
scene.add(lights.root);
const camera = new THREE.PerspectiveCamera(28, 1, 10, 9000);
const look = (x: number, y: number, z: number, tx = 0, ty = 0, tz = 0) => {
  camera.position.set(x, y, z);
  camera.lookAt(tx, ty, tz);
};
const sky = document.createElement('canvas');
sky.width = 1920;
sky.height = 1200;
drawSky(sky.getContext('2d')!, 1920, 1200, 'luna');
const backdrop = () => {
  scene.background = new THREE.CanvasTexture(sky);
  (scene.background as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
};
const put = (c: Craft3, x: number, z: number, turn = 0, power = 0, s = 1) => {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = turn;
  g.scale.setScalar(s);
  g.add(c.root);
  c.pose(1.3, { thrust: 1, power, aim: 0.4, limp: false });
  scene.add(g);
};
const PI_ = Math.PI;
const SHEETS: Record<string, () => void> = {
  orihime: () => { backdrop(); put(orihime(), 0, 0, 0.5, 0.35); look(60, 190, 480, 0, 12, 0); },
  fleet: () => { backdrop(); put(earthship('cruiser'), -120, 60, 0.5, 0, 1.4); put(earthship('escort'), 190, 120, 0.5, 0, 1.4); put(VESSELS.carrion!(), 60, -330, PI_ + 0.5); look(-40, 120, 620, 20, 10, 0); },
  play: () => { backdrop(); look(0, 1150, 800, 0, 0, 40); put(orihime(), -200, 60); put(VESSELS.destroyer!(), 260, -120, Math.PI); put(VESSELS.fighter!(), 120, 90, 2.6); put(VESSELS.fighter!(), 200, 160, 2.9); put(wing('#d8475a'), -120, 190, -0.2); scene.add(rock(2, 60).translateX(420).translateZ(140)); },
  vessels: () => {
    backdrop();
    look(0, 900, 1250, 0, 0, 0);
    const all: [EnemyKind, number, number][] = [['fighter', -470, -330], ['bomber', -340, -330], ['mine', -230, -330], ['platform', -110, -330], ['turret', 30, -330], ['spore', 160, -330], ['destroyer', 330, -330], ['carrier', -400, -120], ['picket', 0, -120], ['lantern', 380, -80], ['carrion', -330, 210], ['noctuary', 130, 210], ['leviathan', 480, 230]];
    for (const [k, x, z] of all) put(VESSELS[k]!(), x, z, 0.35, 0.3, k === 'carrion' || k === 'noctuary' ? 0.75 : 0.9);
    scene.add(wreck(1).translateX(-100).translateZ(380));
  },
  /** One hull close up: ship&kind=destroyer */
  ship: () => { backdrop(); const kind = (new URLSearchParams(location.search).get('kind') ?? 'destroyer') as EnemyKind; const c = (kind as string) === 'orihime' ? orihime() : (kind as string) === 'magpie' ? magpie() : VESSELS[kind]!(); const r = new THREE.Box3().setFromObject(c.root).getSize(new THREE.Vector3()).x; put(c, 0, 0, 0.62, 0.4); look(r * 0.2, r * 0.62, r * 2.1, 0, 0, 0); },
  cast: () => {
    scene.background = new THREE.Color('#5a6a98');
    look(0, 170, 760, 0, 62, 0);
    (Object.keys(CAST) as CastId[]).filter((k) => k !== 'narrator').forEach((id, i) => stand(person(id), i * 44 - 242, 0, i % 2 ? -1.15 : -1.9, 'idle'));
    floor();
  },
  sidearms: () => {
    scene.background = new THREE.Color('#4a5a8c');
    look(0, 92, 814, 0, 67, 0);
    const kits = [
      ['kaito', 'sabre', 'uniform', 'pistol'], ['mira', 'maul', 'plate', 'scatter'],
      ['juno', 'claws', 'void', 'repeater'], ['reyes', 'pike', 'coat', 'lancer'],
    ] as const;
    const by = new URLSearchParams(location.search).get('turn');
    kits.forEach(([id, arm, outfit, gun], i) => {
      const actor = new Figure3({ look: CAST[id].look, arm, outfit, gun, gunGlow: i, soft: isSoft(id) });
      const port = actor.port!;
      for (let frame = 0; frame < 120; frame++) {
        const t = frame / 60;
        actor.root.rotation.y = t * 3;
        actor.play('aim', t % .25, t, 1 / 60, t < 1 ? 1 : -1);
        const muzzle = port.getWorldPosition(new THREE.Vector3());
        const behind = port.localToWorld(new THREE.Vector3(-1, 0, 0));
        const forward = new THREE.Vector3(1, 0, 0).applyQuaternion(actor.root.quaternion);
        if (!port.parent?.visible || muzzle.sub(behind).normalize().dot(forward) < .99999)
          throw new Error(`${gun} barrel out of line at frame ${frame}`);
      }
      stand(actor, i * 140 - 240, 0, Number(by ?? -.32), 'aim');
    });
    floor();
  },
  heroes: () => {
    scene.background = new THREE.Color('#4a5a8c');
    look(0, 112, 470, 0, 77, 0);
    lights.set('#fff2dc', 1.9, '#a8b8ff', '#6a4a7a', 1.25, [-0.35, 0.8, 0.9]);
    const kits = [['kaito', 'sabre', 'uniform'], ['mira', 'maul', 'plate'], ['juno', 'claws', 'void'], ['reyes', 'pike', 'coat']] as const;
    const by = new URLSearchParams(location.search).get('turn');
    kits.forEach(([id, arm, outfit], i) => stand(new Figure3({ look: CAST[id].look, outfit: by ? outfit : 'uniform', arm: by ? arm : 'none', scarf: ['#ff5a4a', '#ffb02e', '#2ac0d8', '#8a6aff'][i], soft: i === 1 || i === 2 }), i * 84 - 126, 0, Number(by ?? -1.05), 'idle'));
    floor();
  },
  grunts: () => {
    scene.background = new THREE.Color('#7a5a78');
    look(0, 560, 560, 0, 20, 0);
    (['trooper', 'lancer', 'shield', 'wraith', 'drone', 'hound', 'mortar', 'crawler', 'crab', 'lint'] as EnemyKind[]).forEach((e, i) => (['move', 'wind'] as Act[]).forEach((a, r) => beast(e, a, (i % 5) * 150 - 300, Math.floor(i / 5) * 270 + r * 120 - 190, 1)));
    floor();
  },
  /** Named creatures close up, at rest and winding up: &who=crab,hound&far=420 */
  zoo: () => {
    scene.background = new THREE.Color('#7a5a78');
    const q = new URLSearchParams(location.search);
    const far = Number(q.get('far') ?? 420);
    look(0, far * 0.75, far, 0, 30, 0);
    (q.get('who') ?? 'drone,hound,crab').split(',').forEach((e, i, all) => (['move', 'wind'] as Act[]).forEach((a, r) => beast(e as EnemyKind, a, (i - (all.length - 1) / 2) * far * 0.42 + r * 20, r * far * 0.42 - far * 0.24, 1)));
    floor();
  },
  bosses: () => {
    scene.background = new THREE.Color('#7a5a78');
    look(0, 1250, 1350, 0, 60, 40);
    (['walker', 'burrower', 'loader', 'sovereign', 'baron', 'warden', 'tessaly'] as EnemyKind[]).forEach((e, i) => (['move', 'wind'] as Act[]).forEach((a, r) => beast(e, a, (i % 4) * 380 - 560 + r * 40, Math.floor(i / 4) * 640 + r * 300 - 420, 1)));
    floor();
  },
  moves: () => {
    scene.background = new THREE.Color('#5a6a98');
    look(0, 760, 640, 0, 20, 0);
    const kits = [['kaito', 'sabre', 'uniform'], ['mira', 'maul', 'plate'], ['juno', 'claws', 'void'], ['reyes', 'pike', 'coat']] as const;
    const anims: [Anim, number][] = [['idle', 0], ['run', 0], ['wind', 0], ['cut', 0.5], ['finish', 1], ['heavyWind', 1], ['heavy', 1], ['parry', 0.5], ['aim', 0], ['down', 0]];
    kits.forEach(([id, arm, outfit], r) => anims.forEach(([a, k], c) => stand(new Figure3({ look: CAST[id].look, outfit, arm, gun: 'pistol', glow: r, scarf: ['#ff5a4a', '#ffb02e', '#2ac0d8', '#8a6aff'][r], soft: r === 1 || r === 2 }), c * 100 - 450, r * 165 - 250, r % 2 ? 0 : -0.5, a, 0, k)));
    floor();
  },
};
const floor = () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color: '#8a9ac0' }));
  m.receiveShadow = true;
  scene.add(m);
};
function beast(e: EnemyKind, act: Act, x: number, z: number, k: number): void {
  const b = enemyBody(e);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = -0.55;
  g.add(b.root);
  scene.add(g);
  for (let i = 0; i < 40; i++) b.pose(1.05, 0.05, { act, k, pose: 'swing', speed: act === 'move' ? 90 : 0, aim: 0 });
}
function stand(f: Figure3, x: number, z: number, turn: number, a: Anim, y = 0, k = 0): void {
  f.root.position.set(x, y, z);
  f.root.rotation.y = turn;
  for (let i = 0; i < 40; i++) f.play(a, k, 1.05, 0.05, a === 'run' ? 1 : 0);
  scene.add(f.root);
}
/** A real mission, frozen after some steps: ?sheet=stage&id=mars&x=0&y=400&n=90&co=2 */
async function stageSheet(q: URLSearchParams): Promise<void> {
  const { createWorld, addPlayer, loadStage, stepWorld, newCampaign } = await import('../sim/world.ts');
  const { cleanProfile } = await import('../net/protocol.ts');
  const { Renderer } = await import('./renderer.ts');
  const id = q.get('id') as StageId;
  const w = createWorld(7, { ...newCampaign(), done: ['saturn', 'mars', 'harbor', 'moon'] });
  const heroes = (q.get('who') ?? 'kaito,mira').split(',');
  for (const hero of heroes) addPlayer(w, cleanProfile({ name: hero[0]!.toUpperCase() + hero.slice(1), hero }));
  loadStage(w, id);
  w.done = Number(q.get('done') ?? 0);
  w.open = Number(q.get('open') ?? 0);
  if (q.get('x')) w.players.forEach((p, i) => Object.assign(p, { x: Number(q.get('x')) + i * 90, y: Number(q.get('y')) + i * 40, iframes: 9999 }));
  const r = new Renderer(screen);
  const n = Number(q.get('n') ?? 60);
  const keys = (q.get('keys') ?? '').split(',').map(Number);
  const { STAGES } = await import('../sim/stages.ts');
  const at = (p: { x: number; y: number }): { ax: number; ay: number } => {
    if (!q.get('hit')) return { ax: Number(q.get('ax') ?? 0.7), ay: Number(q.get('ay') ?? -0.7) };
    const near = STAGES[id].props.filter((o, i) => o.kind === 'rock' && !(w.broken & (1 << i))).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]!;
    const d = Math.hypot(near.x - p.x, near.y - p.y) || 1;
    return { ax: (near.x - p.x) / d, ay: (near.y - p.y) / d };
  };
  // Only the last pictures are looked at, so only they are drawn.
  const paint = screen.render.bind(screen);
  screen.render = () => {};
  // &ago=3: carry on until somebody's shot has been in the air this long. &hit=2: aim at the nearest asteroid and stop this long after it breaks.
  const [ago, hit] = [Number(q.get('ago') ?? 0), Number(q.get('hit') ?? 0)];
  let newest = 0;
  let [fired, broke, last] = [0, 0, ago || hit ? n + 1500 : n];
  for (let i = 0; i < last; i++) {
    if (ago || hit) {
      const foe = q.get('foe') !== null;
      if (i > n && !fired && w.events.length === 0 && w.shots.some((b) => !!b.owner !== foe && b.kind !== 'missile' && b.id > newest)) [fired, last] = [i, hit ? last : Math.min(last, i + ago)];
      newest = Math.max(newest, ...w.shots.map((b) => b.id));
      if (hit && w.broken && !broke) [broke, last] = [i, i + hit];
    }
    if (i >= last - 3) screen.render = paint;
    w.scene = null;
    stepWorld(w, new Map(w.players.map((p, k) => [p.id, [{ seq: i + 1, mx: Number(q.get('mx') ?? 0), my: Number(q.get('my') ?? 0), ...at(p), buttons: i % 16 < 8 ? keys[k] ?? 0 : 0 }]])));
    for (const p of w.players) p.hp = Math.max(p.hp, 50);
    const view = { ...w, events: w.events.splice(0) } as unknown as View;
    for (const e of view.events) r.react(e, view);
    // &boom=8: explosions of several ages, seen this many ticks after the last.
    if (q.get('boom') && (n - i) % 9 === Number(q.get('boom')) && n - i < 50) for (const p of w.players) r.fx.boom(p.x + 260 - (n - i) * 13, 34, p.y - 150, 60 + ((n - i) % 4) * 20);
    r.draw(view, w.players.map((p) => p.id), 1 / 60);
  }
}
await Promise.all([document.fonts.load("700 40px 'Saira Extra Condensed'"), (await import('./art/panorama.ts')).paintings]);
const sheet = new URLSearchParams(location.search).get('sheet') ?? 'orihime';
if (sheet === 'film') {
  // Contact sheet of every kind of shot, three across.
  const { Cinema } = await import('./cinema.ts');
  const { SCENES } = await import('../story/scenes.ts');
  const cinema = new Cinema(document.body, screen);
  const q = new URLSearchParams(location.search);
  const all = [...new Map(Object.entries(SCENES).flatMap(([id, sc]) => sc.shots.map((sh, i) => [('on' in sh ? `${sh.on}` : '') + sh.art, [id, i]] as const))).values()].slice(Number(q.get('id')) * 12, Number(q.get('id')) * 12 + 12);
  const page = document.createElement('canvas');
  [page.width, page.height] = [1600, 1200];
  const c = page.getContext('2d')!;
  for (const [n, [id, i]] of all.entries()) {
    await cinema.peek(id as never, i, Number(q.get('t') ?? 2.2));
    c.drawImage(screen.gl.domElement, (n % 3) * 533, Math.floor(n / 3) * 250, 444, 248);
  }
  document.body.replaceChildren(page);
} else if (sheet === 'cuts') {
  // Every cut the film player makes in a scene (cuts&id=launch&t=0.6&page=0), t as a share of each.
  const q = new URLSearchParams(location.search);
  const { Cinema } = await import('./cinema.ts');
  const cinema = new Cinema(document.body, screen);
  const page = document.createElement('canvas');
  [page.width, page.height] = [1600, 1200];
  const c = page.getContext('2d')!;
  c.font = '20px sans-serif';
  c.fillStyle = '#fff';
  const all = cinema.cuts((q.get('id') ?? 'launch') as never);
  console.log(all.map((v) => `${v.face} ${v.len.toFixed(1)}`).join(' | '));
  all.slice(Number(q.get('page') ?? 0) * 9).slice(0, 9).forEach((v, i) => {
    cinema.freeze(v.at + v.len * Number(q.get('t') ?? 0.6));
    c.drawImage(screen.gl.domElement, (i % 3) * 533, Math.floor(i / 3) * 300, 530, 298);
    c.fillText(v.face, (i % 3) * 533 + 8, Math.floor(i / 3) * 300 + 24);
  });
  document.body.replaceChildren(page);
} else if (sheet === 'shot') {
  // One shot of a scene at nine moments, faces off (shot&id=saturn&n=5).
  const q = new URLSearchParams(location.search);
  const { SCENES } = await import('../story/scenes.ts');
  const { film } = await import('./jump.ts');
  const { buildSet } = await import('./three/stages.ts');
  const page = document.createElement('canvas');
  [page.width, page.height] = [1600, 900];
  const c = page.getContext('2d')!;
  const shot: Shot = SCENES[(q.get('id') ?? 'saturn') as keyof typeof SCENES].shots[Number(q.get('n') ?? 0)]!;
  const len = Number(q.get('len') ?? (shot.hold ?? 0) + (shot.lines?.length ?? 0) * 2.4);
  const set = buildSet(shot.art, shot.on);
  for (let i = 0; i < 9; i++) { film(screen, set, len, ((i + 0.5) / 9) * len, true); c.drawImage(screen.gl.domElement, (i % 3) * 533, Math.floor(i / 3) * 300, 530, 298); }
  document.body.replaceChildren(page);
} else if (sheet === 'reel' || sheet === 'folds') {
  // One scene (reel&id=saturn&t=0.5, t as a share of each shot) or every camera of a jump (folds&to=mars&t=0.5).
  const q = new URLSearchParams(location.search);
  const t = Number(q.get('t') ?? 0.6);
  const page = document.createElement('canvas');
  [page.width, page.height] = [1600, 1000];
  await document.fonts.ready;
  const c = page.getContext('2d')!;
  const lay = (i: number) => c.drawImage(screen.gl.domElement, (i % 3) * 533, Math.floor(i / 3) * 333, 530, 330);
  if (sheet === 'reel') {
    const { Cinema } = await import('./cinema.ts');
    const { SCENES } = await import('../story/scenes.ts');
    const cinema = new Cinema(document.body, screen);
    const id = (q.get('id') ?? 'saturn') as keyof typeof SCENES;
    for (const i of SCENES[id].shots.keys()) {
      await cinema.peek(id, i, cinema.length(id, i) * t);
      lay(i);
    }
  } else {
    const { CUTS, film } = await import('./jump.ts');
    CUTS.forEach((cut, i) => { film(screen, cut.build((q.get('to') ?? 'mars') as StageId), cut.len, cut.len * t, true); lay(i); });
  }
  document.body.replaceChildren(page);
} else if (sheet === 'sets') {
  // Any film sets, bare: sets&of=magpie,bridge&t=2&n=1 (n across). `eye` and `at` put the camera anywhere.
  const q = new URLSearchParams(location.search);
  const { buildSet } = await import('./three/stages.ts');
  const arts = (q.get('of') ?? 'bridge').split(',');
  const n = Number(q.get('n') ?? Math.ceil(Math.sqrt(arts.length)));
  const page = document.createElement('canvas');
  [page.width, page.height] = [1600, 1000];
  const c = page.getContext('2d')!;
  const [w, h] = [1600 / n, 1000 / n];
  arts.forEach((art, i) => {
    const t0 = performance.now();
    const s = buildSet(art as never, undefined);
    const t = Number(q.get('t') ?? 2.4);
    for (let j = 0; j <= 14; j++) s.pose({ t: (t * j) / 14, k: Math.min(1, (t * j) / 14 / 6), speaker: null, mouth: 0, blink: false }, 1 / 12);
    s.frame(Math.min(1, t / 6), [0, 0, 1], 1.6, t);
    if (q.get('eye')) {
      const [e, a] = [q.get('eye')!, q.get('at') ?? '0,80,0'].map((v) => v.split(',').map(Number)) as [number[], number[]];
      s.camera.position.set(e[0]!, e[1]!, e[2]!);
      s.camera.lookAt(a[0]!, a[1]!, a[2]!);
      s.camera.fov = Number(q.get('fov') ?? 40);
      s.camera.updateProjectionMatrix();
    }
    s.dress(screen, t, 0, true);
    s.render(screen, t, t);
    s.render(screen, t, t);
    c.drawImage(screen.gl.domElement, (i % n) * w, Math.floor(i / n) * h, w - 3, h - 3);
    const first = Math.round(performance.now() - t0);
    const px = new Uint8Array(4);
    const gl = screen.gl.getContext();
    const t1 = performance.now();
    for (let j = 0; j < 12; j++) { s.pose({ t: t + j / 12, k: 0.5, speaker: null, mouth: 0, blink: false }, 1 / 12); s.render(screen, t, t+j/12); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    console.warn(`${art}: first picture ${first} ms, then ${((performance.now() - t1) / 12).toFixed(1)} ms each`);
  });
  document.body.replaceChildren(page);
} else if (sheet === 'clip') {
  // Does anybody stand in anything? clip&of=magpie,bridge, or every set there is. Faults are printed.
  const { clip, check } = await import('./clip.ts');
  const { SETS } = await import('./three/stages.ts');
  const q = new URLSearchParams(location.search);
  const arts = q.get('of')?.split(',') ?? Object.keys(SETS).filter((a) => a !== 'closeup');
  const [part, parts] = (q.get('part') ?? '0/1').split('/').map(Number) as [number, number];
  for (const a of arts.filter((_, i) => i % parts === part)) {
    for (const line of clip(a as never)) console.warn(line);
    await new Promise((go) => setTimeout(go));
  }
  // The cameras of a jump are sets too
  if (!q.get('of') && part === 0) {
    const { CUTS } = await import('./jump.ts');
    CUTS.forEach((cut, i) => check(`jump camera ${i}`, () => cut.build('mars')).forEach((l) => console.warn(l)));
  }
} else if (sheet === 'atlas') {
  // The star chart: atlas&at=sol,near,galaxy,mars,choir (whole charts and places), six to a page.
  const { Chart, SCALES } = await import('./three/chart.ts');
  const { newCampaign } = await import('../sim/world.ts');
  const chart = new Chart(screen);
  chart.calm = true;
  const q = new URLSearchParams(location.search);
  const all = (q.get('at') ?? 'sol,near,galaxy').split(',');
  const done = (q.get('done') ?? 'saturn,mars,harbor,moon,jupiter,nightforge,reef,kharis,choir').split(',') as StageId[];
  const page = document.createElement('canvas');
  const n = all.length;
  const wide = n > 1 ? 2 : 1;
  [page.width, page.height] = [1600, Math.ceil(n / wide) * (1000 / wide)];
  const c = page.getContext('2d')!;
  const t0 = performance.now();
  all.forEach((at, i) => {
    const whole = SCALES.find((s) => s === at);
    chart.set({ ...newCampaign(), done, found: ['box', 'penelope', 'vault'] }, done.at(-1)!, whole ? 'gate' : (at as StageId));
    if (whole) chart.overview(whole); else chart.focus(at as StageId, true);
    chart.settle();
    chart.draw(0.4);
    chart.draw(0.1);
    c.drawImage(screen.gl.domElement, (i % wide) * (1600 / wide), Math.floor(i / wide) * (1000 / wide), 1600 / wide - 4, 1000 / wide - 4);
  });
  console.log(`atlas ${Math.round(performance.now() - t0)} ms`);
  document.body.replaceChildren(page);
} else if (sheet === 'worlds') {
  const { WORLDS, stars } = await import('./art/sky.ts');
  const { world } = await import('./art/worlds.ts');
  const page = document.createElement('canvas');
  [page.width, page.height] = [1600, 1000];
  const c = page.getContext('2d')!;
  c.fillStyle = '#05060f';
  c.fillRect(0, 0, 1600, 1000);
  stars(c, 1600, 1000, 300, 3);
  const t0 = performance.now();
  Object.values(WORLDS).forEach((w, i) => world(c, 210 + (i % 4) * 393, 260 + Math.floor(i / 4) * 470, 180, w));
  c.getImageData(0, 0, 1, 1);
  console.log(`worlds ${Math.round(performance.now() - t0)} ms`);
  document.body.replaceChildren(page);
} else if (sheet === 'difficulty') {
  // Render the cards from real ships once, without compiling the fleet on the title screen.
  const { Studio } = await import('./three/studio.ts');
  const studio = new Studio(screen.gl);
  document.body.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;place-items:center;background:#08132b';
  document.body.replaceChildren(...(['fighter', 'destroyer', 'carrion', 'noctuary'] as const).map(kind => {
    const ship = VESSELS[kind]!();
    ship.pose(1, { thrust: .7, power: .5, aim: 0, limp: false });
    ship.root.rotation.y = -.55;
    const size = new THREE.Box3().setFromObject(ship.root).getSize(new THREE.Vector3());
    const far = Math.max(size.x, size.z) * .4 / Math.tan(.157);
    const still = studio.shoot(ship.root, 760, 460, [far * .12, far * .36, far], [0, 0, 0], 18);
    ship.skin.dispose();
    return still;
  }));
} else if (sheet === 'strikes') {
  const { Strike } = await import('./three/strike.ts');
  const { slotColor } = await import('./colors.ts');
  const shot = new Strike(screen);
  const board = document.createElement('canvas');
  [board.width,board.height] = [1600,1000];
  const ctx = board.getContext('2d')!;
  const area = new DOMRect(0,0,innerWidth,innerWidth/4);
  const steps = [.115,.32,.592,.792];
  ctx.fillStyle='#090e1e';
  ctx.fillRect(0,0,board.width,board.height);
  for (const [slot,id] of (['kaito','mira','juno','reyes'] as const).entries()) {
    for (const helmet of [false,true]) {
      const pilot = shot.prepare(id,helmet);
      ctx.save();
      ctx.translate(23,247*slot+Number(helmet)*123+62);
      ctx.rotate(-Math.PI/2);
      ctx.fillStyle=slotColor(slot);
      ctx.textAlign='center';
      ctx.font='700 19px "Saira Extra Condensed"';
      ctx.fillText(helmet?'FLIGHT':id.toUpperCase(),0,4);
      ctx.restore();
      for(const [j,t] of steps.entries()){
        screen.gl.clear();
        shot.draw(pilot,slotColor(slot),t,false,area,0,1,1);
        ctx.drawImage(screen.gl.domElement,area.width*.052,0,area.width*.766,area.height,385*j+47,247*slot+Number(helmet)*123,374,122);
      }
    }
  }
  document.body.replaceChildren(board);
} else if (sheet === 'pilots') {
  // Helmeted concept portraits in the illustration gallery.
  const {prepareInsert}=await import('./inserts.ts');
  const officers:HeroId[]=['kaito','mira','juno','reyes'];
  await Promise.all(officers.flatMap(id=>[prepareInsert(id,true),prepareInsert(id,false)]));
  const { Studio } = await import('./three/studio.ts');
  const st = new Studio(screen.gl);
  document.body.style.background = '#16345a';
  document.body.replaceChildren(...officers.flatMap((id) => [st.pilot(id, 1200, 300),st.pilot(id, 1200, 300,false)]));
  document.body.style.cssText += 'display:grid;grid-template-columns:1fr 1fr;gap:12px;align-content:start;overflow:auto';
  document.querySelectorAll('canvas').forEach((c) => (c.style.width = '100%'));
} else if (sheet === 'loadouts') {
  // Every officer can equip every weapon. Check the line of sight down each
  // blade and the angle of heavier weapons in the narrow inventory portrait.
  const { Studio } = await import('./three/studio.ts');
  const st = new Studio(screen.gl);
  const page = document.createElement('canvas');
  [page.width, page.height] = [1600, 1000];
  const c = page.getContext('2d')!;
  const first = Number(new URLSearchParams(location.search).get('pair') ?? 0) * 2;
  for (const [i, id] of (['kaito', 'mira', 'juno', 'reyes'] as const).entries()) {
    for (const [j, arm] of (['sabre', 'maul', 'claws', 'pike'] as const).entries()) {
      if (j < first || j >= first + 2) continue;
      const outfit = (['uniform', 'plate', 'void', 'coat'] as const)[(i + j) % 4]!;
      const f = new Figure3({ look: CAST[id].look, soft: isSoft(id), arm, outfit, scarf: CAST[id].look.trim });
      const pic = st.full(f, 640, 1280);
      c.fillStyle = (i + j) % 2 ? '#182c47' : '#0e1c33';
      c.fillRect(i * 400, (j - first) * 500, 400, 500);
      c.drawImage(pic, 0, 205, 640, 800, i * 400, (j - first) * 500, 400, 500);
    }
  }
  document.body.replaceChildren(page);
} else if (sheet === 'heads' || sheet === 'officers' || sheet === 'gaze') {
  // Frame each actor independently. A second row of full bodies would hide
  // the heads below it, and perspective would change the angle at each end.
  const { Studio, officerPortrait } = await import('./three/studio.ts');
  const st = new Studio(screen.gl);
  const page = document.createElement('canvas');
  [page.width, page.height] = [1600, 1000];
  const c = page.getContext('2d')!;
  const q = new URLSearchParams(location.search);
  const portrait = sheet === 'officers';
  const who = (q.get('who') ?? 'kaito,mira,juno,reyes').split(',') as CastId[];
  const suit = q.has('suit') ? { outfit: 'void' as const, helmet: true, cape: undefined } : {};
  const size = Math.floor(Math.min(portrait ? 500 : 400, page.height / (portrait ? Math.ceil(who.length / 2) : who.length)));
  who.forEach((id, row) => {
    const f = person(id, suit);
    for (let i = 0; i < 30; i++) f.play('idle', 0, 1.2, .05, 0);
    f.setMood((q.get('mood') ?? 'open') as Parameters<typeof f.setMood>[0], portrait);
    const y = f.eyes(new THREE.Vector3()).y;
    const shot = portrait && !q.has('turn') && !q.has('suit') && ['kaito','mira','juno','reyes'].includes(id)
      ? officerPortrait(f, id as HeroId) : null;
    const angles = portrait ? [Number(q.get('turn') ?? (shot ? f.root.rotation.y : -.95))] : [-PI_ / 2, -1.03, -.12, 1.04];
    angles.forEach((turn, col) => {
      f.root.rotation.y = turn;
      if (sheet === 'gaze') {
        f.root.rotation.y = -Math.PI / 2;
        const poses = [[-1.18,.41],[0,0],[1.18,-.42],[0,0]] as const;
        const [dx,dy] = poses[col]!;
        f.glance(dx,dy);
        f.setMood(col===3 ? 'shut' : 'open');
      }
      const target = Number(q.get('y') ?? y - (portrait ? 6.9 : 1));
      const at = portrait ? (page.width - size * 2) / 2 + (row % 2) * size : col * 400;
      const y0 = (portrait ? Math.floor(row / 2) : row) * size;
      const w = portrait ? size : 400;
      c.drawImage(sky, at, y0, w, size);
      const img = st.shoot(f.root, w * 2, size * 2, shot?.eye ?? [0, target - (portrait ? 41 : 0), 300],
        shot?.at ?? [0, target, 0], Number(q.get('fov') ?? shot?.fov ?? (portrait ? 6.88 : 5.92)));
      c.drawImage(img, at, y0, w, size);
    });
    f.dispose();
  });
  document.body.replaceChildren(page);
} else if (sheet === 'busts') {
  const { Studio } = await import('./three/studio.ts');
  const st = new Studio(screen.gl);
  const page = document.createElement('canvas');
  [page.width, page.height] = [1600, 1000];
  const c = page.getContext('2d')!;
  const {preparePortraits,warmPortrait}=await import('./portraits.ts');
  const ids:CastId[]=['kaito','mira','juno','reyes','maro','pip','ilma','elias','adeyemi','vael','corvane','tessaly'];
  await Promise.all([preparePortraits(ids),document.fonts.load('700 24px "Saira Extra Condensed"')]);
  c.fillStyle='#050c1c'; c.fillRect(0,0,1600,1000);
  const mood=new URLSearchParams(location.search).get('act');
  ids.forEach((id,i)=>{
    if (!warmPortrait(id)) throw new Error('Missing portrait for '+id);
    c.save();
    c.translate((i%4)*400+5,Math.floor(i/4)*331+8);
    c.beginPath(); c.rect(0,0,390,322); c.clip();
    st.caller(c,390,id,mood==='speak' ? (i%2?'talk':'oh') : mood==='shut'?'shut':'open',1);
    const shade=c.createLinearGradient(0,229,0,322);
    shade.addColorStop(0,'#020b1a00'); shade.addColorStop(1,'#010813df');
    c.fillStyle=shade; c.fillRect(0,229,390,94);
    c.fillStyle='#ffdf98'; c.fillRect(17,286,2,19);
    c.fillStyle='#fff6e8'; c.font='700 23px "Saira Extra Condensed"'; c.letterSpacing='2.5px';
    c.fillText(CAST[id].name.toUpperCase(),28,304);
    c.restore();
  });
  document.body.replaceChildren(page);
} else if (sheet === 'stage') await stageSheet(new URLSearchParams(location.search));
else {
  SHEETS[sheet]!();
  screen.render(scene, camera, 1);
  screen.render(scene, camera, 1);
}
document.title = 'ready';
