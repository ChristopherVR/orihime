import '@fontsource/oswald/700.css';
/** Developer contact sheet: /gallery.html?sheet=people. Not part of the build. */
import type { HeroId } from '../sim/types.ts';
import { CAST } from '../story/cast.ts';
import { FOES } from './art/foes.ts';
import { FRAMES, drawFigure, type Anim, type Figure } from './art/figure.ts';
import { CHUNK, drawGround } from './art/ground.ts';
import type { Ctx } from './art/ink.ts';
import { drawProp, drawShot, drawThing, drawFx, type Thing } from './art/props.ts';
import { drawCaller } from './art/portrait.ts';
import { PAINTINGS } from './art/shots.ts';
import { VESSELS, drawOrihime, drawWing } from './art/ships.ts';
import { drawSky } from './art/sky.ts';
import type { Theme } from '../sim/stages.ts';

const W = 1600;
const H = 1000;
const canvas = document.createElement('canvas');
canvas.width = W;
canvas.height = H;
document.body.append(canvas);
const c = canvas.getContext('2d')!;
c.fillStyle = '#56607c';
c.fillRect(0, 0, W, H);
const at = (x: number, y: number, s: number, draw: (c: Ctx) => void, label = '') => {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  draw(c);
  c.restore();
  c.fillStyle = '#fff';
  c.fillText(label, x - 30, y + 26);
};
const SHEETS: Record<string, () => void> = {
  people: () => {
    const arms = { kaito: 'sabre', mira: 'maul', juno: 'claws', reyes: 'pike' } as const;
    const anims: [Anim, number, boolean?][] = [['idle', 0], ['run', 1], ['run', 3], ['wind', 0], ['cut', 0], ['finish', 0], ['heavyWind', 0], ['heavy', 0], ['parry', 0], ['aim', 0], ['down', 0], ['idle', 0, true]];
    (Object.keys(arms) as HeroId[]).forEach((h, row) => {
      const f: Figure = { look: CAST[h].look, outfit: (['uniform', 'plate', 'void', 'coat'] as const)[row]!, arm: arms[h], glow: row };
      anims.forEach(([a, i, b], col) => at(75 + col * 130, 190 + row * 195, 1.25, (g) => drawFigure(g, f, a, i % FRAMES[a], !!b), `${a}`));
    });
    (['trooper', 'lancer', 'shield', 'wraith'] as const).forEach((k, i) => (['move', 'wind', 'act'] as const).forEach((a, j) => at(80 + (i * 3 + j) * 130, 965, 1.15, (g) => FOES[k]!.draw(g, a, 1, ''), k)));
  },
  machines: () => {
    (['drone', 'hound', 'mortar', 'crawler', 'crab'] as const).forEach((k, i) => (['move', 'wind', 'act'] as const).forEach((a, j) => at(70 + (i * 3 + j) * 105, 130, 1.05, (g) => FOES[k]!.draw(g, a, 1, ''), k)));
    (['walker', 'burrower', 'loader', 'sovereign'] as const).forEach((k, i) => (['move', 'wind'] as const).forEach((a, j) => at(200 + i * 400, 520 + j * 420, 0.98, (g) => FOES[k]!.draw(g, a, 1, 'swing'), k)));
    (['warden', 'tessaly'] as const).forEach((k, i) => at(1400 + i * 110, 190, 0.9, (g) => FOES[k]!.draw(g, 'wind', 1, 'swing'), k));
  },
  ships: () => {
    drawSky(c, W, H, 'luna');
    at(300, 150, 1.7, (g) => drawOrihime(g, 1));
    at(800, 150, 1.7, (g) => drawOrihime(g, 1, 1));
    ['#c23b32', '#dd9a2b', '#2c7f8f'].forEach((k, i) => at(1150 + i * 110, 90, 1.5, (g) => drawWing(g, k, i)));
    (['fighter', 'bomber', 'mine', 'platform', 'turret', 'spore'] as const).forEach((k, i) => at(1090 + i * 95, 215, 1, (g) => VESSELS[k]!.draw(g, 'move', 1, ''), k));
    (['destroyer', 'carrier', 'picket'] as const).forEach((k, i) => at(180 + i * 400, 380, 1.15, (g) => VESSELS[k]!.draw(g, 'move', 1, ''), k));
    at(1400, 400, 1, (g) => VESSELS.lantern!.draw(g, 'move', 1, ''));
    (['carrion', 'noctuary', 'leviathan'] as const).forEach((k, i) => at(330 + i * 530, 740, 0.85, (g) => VESSELS[k]!.draw(g, i ? 'wind' : 'move', 1, ''), k));
  },
  faces: () => (Object.keys(CAST) as (keyof typeof CAST)[]).filter((k) => k !== 'narrator').forEach((k, i) => at((i % 4) * 330, Math.floor(i / 4) * 330, 1, (g) => drawCaller(g, 324, k, i % 3 === 0 ? 0.7 : 0, i === 7 ? 1 : 0, 1), k)),
  shots: () => paintings(0),
  shots2: () => paintings(16),
  skies: () => (['luna', 'storm', 'nebula', 'rim', 'comet'] as Theme[]).forEach((t, i) => at((i % 2) * 800, Math.floor(i / 2) * 333, 0.5, (g) => { g.beginPath(); g.rect(0, 0, 1590, 660); g.clip(); drawSky(g, 1600, 900, t); })),
  grounds: () => (['ice', 'mars', 'forge', 'glass', 'box', 'derelict', 'ship'] as Theme[]).forEach((t, i) => at((i % 4) * 400, Math.floor(i / 4) * 500, 0.39, (g) => {
    g.beginPath(); g.rect(0, 0, CHUNK, 1260); g.clip();
    drawGround(g, t, [{ kind: 'circle', x: 520, y: 760, r: 430 }, { kind: 'rect', x0: 420, y0: 100, x1: 620, y1: 500 }], 0, 0);
  })),
  props: () => {
    ['crate', 'container', 'crane', 'dish', 'tank', 'pillar', 'loom', 'reactor', 'crystal', 'bones', 'pipe', 'bed', 'console', 'chairCommand', 'locker', 'engine', 'speaker', 'bar', 'table', 'spool', 'button', 'rock', 'wreck'].forEach((k, i) => at(100 + (i % 9) * 175, 230 + Math.floor(i / 9) * 235, 0.95, (g) => drawProp(g, k, 60, i, 1), k));
    (['beacon', 'chest', 'chestOpen', 'grave', 'heal', 'exit', 'crackWall', 'bench', 'helm', 'dj', 'signal', 'trials'] as Thing[]).forEach((k, i) => at(70 + i * 130, 890, 0.95, (g) => drawThing(g, k, 2), k));
    (['slug', 'lance', 'shell', 'bolt', 'shard', 'pin', 'missile', 'torpedo'] as const).forEach((k, i) => at(900 + i * 85, 640, 1, (g) => drawShot(g, k, false, i % 2 === 0, 0), k));
    (['hit', 'spark', 'star', 'puff', 'boom', 'boom', 'warp'] as const).forEach((k, i) => at(80 + i * 220, 970, 0.7, (g) => drawFx(g, k, i === 5 ? 5 : 2)));
  },
};
function paintings(from: number): void {
  Object.entries(PAINTINGS).slice(from, from + 16).forEach(([id, p], i) => at((i % 4) * 400, Math.floor(i / 4) * 250, 0.247, (g) => {
    g.beginPath(); g.rect(0, 0, 1600, 900); g.clip();
    p.back(g, 'ilma');
    p.live?.(g, { t: 1.7, k: 0.5, on: 'ilma', speaker: 'ilma', mouth: 0.6, blink: 0 });
  }, id));
}
await document.fonts.load('700 40px Oswald');
SHEETS[new URLSearchParams(location.search).get('sheet') ?? 'people']!();
document.title = 'ready';
