import '@fontsource/oswald/700.css';
/** Developer contact sheet: /gallery.html?sheet=orihime. Not part of the build. */
import * as THREE from 'three';
import type { StageId } from '../sim/stages.ts';
import type { EnemyKind } from '../sim/types.ts';
import type { View } from './session.ts';
import { drawSky } from './art/sky.ts';
import { Lights, Screen } from './three/screen.ts';
import { enemyBody, type Act } from './three/beasts.ts';
import { Figure3, person, type Anim } from './three/people.ts';
import { CAST, type CastId } from '../story/cast.ts';
import { VESSELS, orihime, rock, wing, wreck, type Craft3 } from './three/ships.ts';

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
const SHEETS: Record<string, () => void> = {
  orihime: () => { backdrop(); put(orihime(), 0, 0, 0.5, 0.35); look(60, 190, 480, 0, 12, 0); },
  play: () => { backdrop(); look(0, 1150, 800, 0, 0, 40); put(orihime(), -200, 60); put(VESSELS.destroyer!(), 260, -120, Math.PI); put(VESSELS.fighter!(), 120, 90, 2.6); put(VESSELS.fighter!(), 200, 160, 2.9); put(wing('#d8475a'), -120, 190, -0.2); scene.add(rock(2, 60).translateX(420).translateZ(140)); },
  vessels: () => {
    backdrop();
    look(0, 900, 1250, 0, 0, 0);
    const all: [EnemyKind, number, number][] = [['fighter', -470, -330], ['bomber', -340, -330], ['mine', -230, -330], ['platform', -110, -330], ['turret', 30, -330], ['spore', 160, -330], ['destroyer', 330, -330], ['carrier', -400, -120], ['picket', 0, -120], ['lantern', 380, -80], ['carrion', -330, 210], ['noctuary', 130, 210], ['leviathan', 480, 230]];
    for (const [k, x, z] of all) put(VESSELS[k]!(), x, z, 0.35, 0.3, k === 'carrion' || k === 'noctuary' ? 0.75 : 0.9);
    scene.add(wreck(1).translateX(-100).translateZ(380));
  },
  cast: () => {
    scene.background = new THREE.Color('#5a6a98');
    look(0, 150, 640, 0, 75, 0);
    (Object.keys(CAST) as CastId[]).filter((k) => k !== 'narrator').forEach((id, i) => stand(person(id), (i % 6) * 74 - 185, i < 6 ? -40 : 90, -1.15, 'idle', i < 6 ? 0 : -60));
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
  const w = createWorld(7, { ...newCampaign(), done: ['harbor', 'moon'] });
  const heroes = (q.get('who') ?? 'kaito,mira').split(',');
  for (const hero of heroes) addPlayer(w, cleanProfile({ name: hero[0]!.toUpperCase() + hero.slice(1), hero }));
  loadStage(w, id);
  w.done = Number(q.get('done') ?? 0);
  w.open = Number(q.get('open') ?? 0);
  if (q.get('x')) w.players.forEach((p, i) => Object.assign(p, { x: Number(q.get('x')) + i * 90, y: Number(q.get('y')) + i * 40, iframes: 9999 }));
  const r = new Renderer(screen);
  const n = Number(q.get('n') ?? 60);
  const keys = (q.get('keys') ?? '').split(',').map(Number);
  // Only the last pictures are looked at, so only they are drawn.
  const paint = screen.render.bind(screen);
  screen.render = () => {};
  for (let i = 0; i < n; i++) {
    if (i === n - 2) screen.render = paint;
    w.scene = null;
    stepWorld(w, new Map(w.players.map((p, k) => [p.id, [{ seq: i + 1, mx: Number(q.get('mx') ?? 0), my: Number(q.get('my') ?? 0), ax: 0.7, ay: k ? 0.7 : -0.7, buttons: i % 16 < 8 ? keys[k] ?? 0 : 0 }]])));
    for (const p of w.players) p.hp = Math.max(p.hp, 50);
    const view = { ...w, events: w.events.splice(0) } as unknown as View;
    for (const e of view.events) r.react(e, view);
    // &boom=8: explosions of several ages, seen this many ticks after the last.
    if (q.get('boom') && (n - i) % 9 === Number(q.get('boom')) && n - i < 50) for (const p of w.players) r.fx.boom(p.x + 260 - (n - i) * 13, 34, p.y - 150, 60 + ((n - i) % 4) * 20);
    r.draw(view, w.players.map((p) => p.id), 1 / 60);
  }
}
await document.fonts.load('700 40px Oswald');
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
  all.forEach(([id, i], n) => {
    cinema.peek(id as never, i, Number(q.get('t') ?? 2.2));
    c.drawImage(screen.gl.domElement, (n % 3) * 533, Math.floor(n / 3) * 250, 444, 248);
  });
  document.body.replaceChildren(page);
} else if (sheet === 'busts') {
  const { Studio } = await import('./three/studio.ts');
  const st = new Studio(screen.gl);
  const page = document.createElement('canvas');
  [page.width, page.height] = [1600, 1000];
  const c = page.getContext('2d')!;
  (Object.keys(CAST) as CastId[]).filter((k) => k !== 'narrator').forEach((id, i) => { c.save(); c.translate((i % 5) * 310 + 10, Math.floor(i / 5) * 320 + 10); st.caller(c, 300, id, i % 2 ? 'talk' : 'open', 1); c.restore(); });
  document.body.replaceChildren(page);
} else if (sheet === 'stage') await stageSheet(new URLSearchParams(location.search));
else {
  SHEETS[sheet]!();
  screen.render(scene, camera, 1);
  screen.render(scene, camera, 1);
}
document.title = 'ready';
