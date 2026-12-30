import { cleanCampaign, cleanProfile } from '../src/net/protocol.ts';
import { ENEMIES, isBoss, onGround } from '../src/sim/data.ts';
import { BOSSES } from '../src/sim/enemies/bosses.ts';
import { angleDiff, dist, normalize, segmentDistance } from '../src/sim/math.ts';
import { besideVane, settled, yieldedVane } from '../src/sim/parley.ts';
import { isStanding } from '../src/sim/player.ts';
import { STAGES, type StageId } from '../src/sim/stages.ts';
import { Btn, type BossKind, type Campaign, type Enemy, type HeroId, type Player, type PlayerInput, type World } from '../src/sim/types.ts';
import { addPlayer, createWorld, loadStage, stepWorld } from '../src/sim/world.ts';
import { envOf, inside, nearestInside, type Shape } from '../src/sim/zone.ts';

export const input = (o: Partial<PlayerInput> = {}): PlayerInput => ({ seq: 0, mx: 0, my: 0, ax: 0, ay: 0, buttons: 0, ...o });

export function party(stage: StageId, heroes: HeroId[], campaign: Partial<Campaign> = {}, seed = 7, level = 0): { w: World; ps: Player[] } {
  const w = createWorld(seed, cleanCampaign({ done: ['harbor'], difficulty: 1, ...campaign }));
  const stat = Math.min(20, Math.round(level / 4));
  const ps = heroes.map((hero, i) => addPlayer(w, cleanProfile({ name: `P${i}`, hero, stats: { vigor: stat, grit: stat, edge: stat, aim: stat } }))!);
  if (level) for (const p of ps) for (const i of w.bags.get(p.id)!.items) Object.assign(i, { level, rarity: 1, plus: Math.min(5, Math.floor(level / 4)) });
  w.scene = null;
  loadStage(w, stage);
  return { w, ps };
}

export function run(w: World, ticks: number, brain: (p: Player, t: number) => Partial<PlayerInput> = () => ({})): void {
  for (let t = 0; t < ticks; t++) {
    stepWorld(w, new Map(w.players.map((p) => [p.id, [input({ seq: p.lastSeq + 1, ...brain(p, t) })]])));
  }
}
/** Put everybody in an encounter and let it begin. */
export function enter(w: World, room: number): void {
  const area = STAGES[w.stage].rooms[room]!.area;
  w.enemies = [];
  for (let i = 0; i < room; i++) w.done |= 1 << i;
  w.players.forEach((p, i) => {
    const [x, y] = area.kind === 'circle' ? [area.x, area.y + area.r * 0.6] : STAGES[w.stage].mode === 'space' ? [area.x0 + 300, (area.y0 + area.y1) / 2] : [(area.x0 + area.x1) / 2, area.y1 - 150];
    [p.x, p.y] = nearestInside(area, x + i * 70, y + (STAGES[w.stage].mode === 'space' ? i * 90 : 0), 60);
  });
}

// ---------------------------------------------------------------- finding the way

const portals = new Map<Shape, Map<Shape, [number, number] | null>>();
function portal(a: Shape, b: Shape): [number, number] | null {
  const known = portals.get(a) ?? new Map();
  portals.set(a, known);
  if (!known.has(b)) known.set(b, findPortal(a, b));
  return known.get(b);
}
function findPortal(a: Shape, b: Shape): [number, number] | null {
  let p: [number, number] = a.kind === 'rect' ? [(a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2] : [a.x, a.y];
  for (let i = 0; i < 60; i++) p = nearestInside(a, ...nearestInside(b, ...p, 26), 26);
  return inside(a, p[0], p[1], 22.5) && inside(b, p[0], p[1], 22.5) ? p : null;
}
/** Next point to walk to on the way from (x,y) to (tx,ty), across whatever floor exists right now. Null if there is no way. */
export function route(w: World, x: number, y: number, tx: number, ty: number): [number, number] | null {
  const floor = envOf(w).floor;
  // A small craft can hug the very edge, which is still on the floor
  const at = (px: number, py: number) => [20, 0].map((m) => floor.map((_, i) => i).filter((i) => inside(floor[i]!, px, py, m))).find((l) => l.length) ?? [];
  const goals = new Set(at(tx, ty));
  const from = at(x, y);
  if (from.some((i) => goals.has(i))) return [tx, ty];
  const prev = new Map<number, [number, number] | null>(from.map((i) => [i, null]));
  const first = new Map<number, [number, number]>();
  for (const q = [...from]; q.length; ) {
    const i = q.shift()!;
    for (let j = 0; j < floor.length; j++) {
      if (prev.has(j)) continue;
      const gate = portal(floor[i]!, floor[j]!);
      if (!gate) continue;
      prev.set(j, gate);
      first.set(j, first.get(i) ?? gate);
      if (goals.has(j)) return first.get(j)!;
      q.push(j);
    }
  }
  return null;
}

// ---------------------------------------------------------------- a stand-in player

/**
 * A middling player: spaces, dodges most warnings a little late, punishes openings, heals when safe,
 * then walks on to whatever comes next. `skill` is the chance of reacting to any given threat.
 */
export function bot(w: World, skill: number, rand: () => number) {
  const read = new Map<string, true>();
  const press = new Map<number, boolean>();
  const stuck = new Map<number, { x: number; y: number; n: number }>();
  return (p: Player): Partial<PlayerInput> => {
    // Buttons are edge-triggered, so tap on alternate ticks.
    const tap = (b: number) => {
      const on = !press.get(p.id);
      press.set(p.id, on);
      return on ? b : 0;
    };
    const foot = p.craft === 'foot';
    const react = (key: string, m: { mx: number; my: number }): Partial<PlayerInput> | null => {
      const k = `${p.id}:${key}`;
      if (read.has(k)) return null;
      read.set(k, true);
      return rand() < skill ? { ...m, buttons: Btn.Dodge } : null;
    };

    const foes = w.enemies.filter((e) => e.state !== 'dead' && e.state !== 'sleep' && (w.active < 0 || e.room === w.active)).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y));
    for (const e of foes.slice(0, 5)) {
      const [ax, ay] = normalize(e.x - p.x, e.y - p.y);
      const side = { mx: -ay, my: ax };
      const aimed = Math.abs(angleDiff(Math.atan2(e.dy, e.dx), Math.atan2(p.y - e.y, p.x - e.x))) < 1.5;
      if (isBoss(e.kind)) {
        const m = BOSSES[e.kind as BossKind].moves[e.move];
        if (m && e.state === 'windup' && aimed && ['swing', 'thrust', 'charge'].includes(m.pose) && e.t > m.windup * 0.86 - 7) {
          const r = react(`${e.id}${e.move}${w.tick - e.t}`, side);
          if (r) return r;
        }
        if (e.state === 'active' && m?.pose === 'slam' && e.t > 42) {
          const r = react(`${e.id}slam${w.tick - e.t}`, { mx: -ax, my: -ay });
          if (r) return r;
        }
      } else if (foot && aimed && e.state === 'windup' && e.t > 24 && dist(e.x, e.y, p.x, p.y) < 260 && ['lancer', 'hound', 'lint', 'shield', 'crab', 'wraith', 'crawler'].includes(e.kind)) {
        const r = react(`${e.id}${w.tick - e.t}`, side);
        if (r) return r;
      }
    }
    for (const h of w.hazards) {
      if (h.owner) continue;
      const d = dist(p.x, p.y, h.x, h.y);
      if (h.kind === 'ring' && h.delay === 0 && d - h.r > 0 && d - h.r < 60) {
        const [mx, my] = normalize(h.x - p.x, h.y - p.y);
        const r = react(`ring${h.id}`, { mx, my });
        if (r) return r;
      }
      if ((h.kind === 'blast' || h.kind === 'pool') && d < h.r + 30 && (h.kind === 'pool' || h.delay < 45)) {
        const k = `${p.id}walk${h.id}`;
        if (!read.has(k) && rand() < skill) read.set(k, true);
        if (read.has(k)) {
          const [mx, my] = normalize(p.x - h.x || 1, p.y - h.y);
          return { mx, my, buttons: h.kind === 'blast' && h.delay < 12 ? Btn.Dodge : 0 };
        }
      }
      if (h.kind === 'beam' && h.delay < 6) {
        const near = segmentDistance(p.x, p.y, h.x, h.y, h.x + Math.cos(h.a) * h.len, h.y + Math.sin(h.a) * h.len);
        if (near < h.r + (foot ? 50 : 90)) {
          const s = Math.sign(h.speed) || 1;
          const r = react(`beam${h.id}:${Math.floor(w.tick / 40)}`, { mx: Math.sin(h.a) * s, my: -Math.cos(h.a) * s });
          if (r) return r;
        }
      }
    }
    for (const b of w.shots) {
      if (!b.owner && dist(p.x, p.y, b.x, b.y) < (p.craft === 'ship' ? 210 : 85)) {
        const [vx, vy] = normalize(b.vx, b.vy);
        const r = react(`shot${Math.floor(b.id / 5)}`, { mx: -vy, my: vx });
        if (r) return p.craft === 'ship' ? { buttons: Btn.Parry } : r;
      }
    }

    const fallen = w.players.find((o) => o.state === 'down');
    const threat = foes[0] && ['windup', 'active'].includes(foes[0].state) && dist(foes[0].x, foes[0].y, p.x, p.y) < 260;
    if (fallen && !threat) {
      const [mx, my] = normalize(fallen.x - p.x, fallen.y - p.y);
      return dist(p.x, p.y, fallen.x, fallen.y) < 70 ? { buttons: Btn.Interact } : { mx, my };
    }

    const awake: Enemy | undefined = foes.find((e) => e.z > -20 && !(e.kind === 'carrion' && w.enemies.some((o) => o.parent === e.id)));
    const e = awake ?? foes[0] ?? w.enemies.find((o) => o.state === 'sleep' && dist(o.x, o.y, p.x, p.y) < 500);
    if (e) {
      const [ax, ay] = normalize(e.x - p.x, e.y - p.y);
      const d = dist(p.x, p.y, e.x, e.y);
      const safe = ['recover', 'stagger', 'roar', 'wake', 'sleep'].includes(e.state);
      if (p.hp < p.d.maxHp * 0.42 && p.flasks > 0 && (safe || d > 380)) return { buttons: tap(Btn.Heal) };
      if (!foot) {
        const keep = { ship: 520, wing: 330, strider: 230, skiff: 280, foot: 0 }[p.craft];
        if (onGround(p.craft) && w.active < 0) {
          const way = route(w, p.x, p.y, e.x, e.y);
          if (way && (way[0] !== e.x || way[1] !== e.y)) {
            const [mx, my] = normalize(way[0] - p.x, way[1] - p.y);
            return nudge(p, { mx, my, ax, ay, buttons: Btn.Attack });
          }
        }
        const m = d > keep + 60 ? { mx: ax, my: ay } : d < keep - 80 ? { mx: -ax, my: -ay } : { mx: 0, my: Math.sin(w.tick / 40 + p.id) };
        // Lead the target a little.
        const lead = d / 980;
        const [bx, by] = normalize(e.x + e.vx * lead - p.x, e.y + e.vy * lead - p.y);
        const big = isBoss(e.kind) && p.meter >= (p.craft === 'ship' ? 100 : 50) && e.state !== 'charge' as string && d < 1500;
        return { ...m, ax: bx, ay: by, buttons: big && p.state === 'free' ? tap(Btn.Special) : p.cool2 === 0 ? Btn.Heavy : Btn.Attack };
      }
      if (p.meter >= 50 && isBoss(e.kind) && d < 260) return { ax, ay, buttons: tap(Btn.Special) };
      const way = route(w, p.x, p.y, e.x, e.y);
      const [wx, wy] = way && w.active < 0 ? normalize(way[0] - p.x, way[1] - p.y) : [ax, ay];
      const reach = e.radius + 62;
      if (!['trooper', 'drone', 'mortar'].includes(e.kind) && !safe && e.state !== 'stalk') return d < reach + 150 ? { mx: -ax, my: -ay, ax, ay, buttons: Btn.Shoot } : { ax, ay, buttons: Btn.Shoot };
      if (d > reach) return nudge(p, { mx: wx, my: wy, ax, ay, buttons: d < 450 ? Btn.Shoot : 0 });
      if (p.stamina > 30) return { ax, ay, buttons: tap(e.state === 'stagger' && ENEMIES[e.kind].boss ? Btn.Heavy : Btn.Attack) };
      return { mx: -ax, my: -ay, ax, ay };
    }

    // Nothing to fight: carry on with the mission.
    const st = STAGES[w.stage];
    const marks: [number, number][] = [];
    for (let i = 0; i < st.rooms.length; i++) {
      if (w.done & (1 << i)) continue;
      const a = st.rooms[i]!.area;
      marks.push(a.kind === 'circle' ? [a.x, a.y] : [(a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2]);
    }
    const out = st.exits.find((x) => x.secret === undefined);
    if (!w.complete && w.recovery >= 0 && st.recovery) marks.unshift([st.recovery.x, st.recovery.y]);
    const vane=yieldedVane(w);
    if (vane && besideVane(p,vane)) return { buttons: settled(vane) ? tap(Btn.Interact) : 0 };
    if (vane) marks.unshift([vane.x,vane.y]);
    else if (w.complete && out) marks.unshift([out.x, out.y]);
    for (const [tx, ty] of marks) {
      const way = route(w, p.x, p.y, tx, ty) ?? route(w, p.x, p.y, tx + 160, ty + 160);
      if (!way) continue;
      const [mx, my] = normalize(way[0] - p.x, way[1] - p.y);
      return way[0] === tx && way[1] === ty && dist(p.x, p.y, tx, ty) < 60 ? {} : nudge(p, { mx, my });
    }
    return {};
  };

  /** Slide round furniture instead of leaning on it. */
  function nudge(p: Player, i: Partial<PlayerInput>): Partial<PlayerInput> {
    const s = stuck.get(p.id) ?? { x: p.x, y: p.y, n: 0 };
    stuck.set(p.id, s);
    if (w.tick % 20 === 0) {
      s.n = dist(s.x, s.y, p.x, p.y) < 20 ? s.n + 1 : Math.max(0, s.n - 1);
      [s.x, s.y] = [p.x, p.y];
    }
    if (!s.n) return i;
    const k = Math.floor(w.tick / 90) % 2 ? 1 : -1;
    return { ...i, mx: (i.mx ?? 0) * 0.3 - (i.my ?? 0) * k, my: (i.my ?? 0) * 0.3 + (i.mx ?? 0) * k };
  }
}
export const seeded = (n: number) => () => {
  n = (n * 16807) % 2147483647;
  return n / 2147483647;
};
export const alive = (w: World) => w.players.filter(isStanding).length;
