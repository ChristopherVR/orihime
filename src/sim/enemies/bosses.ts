import { damagePoise, emit, isTargetable, radio, random, scale, setEnemy } from '../combat.ts';
import { CHOIR, ENEMIES } from '../data.ts';
import { angleDiff, clamp, dist, normalize } from '../math.ts';
import { isStanding } from '../player.ts';
import { DT, type BossKind, type Enemy, type Player, type World } from '../types.ts';
import { nearestInside, type Env, type Shape } from '../zone.ts';
import { barrage, beams, blink, burrow, charge, impactDelay, leap, radial, ring, spawnHook, summon, sweep, thrust, volley, type Move } from './moves.ts';

export interface BossDef {
  /** Health fractions at which it changes gear. */
  phases: number[];
  /** chase: get in close. range: hold distance and line up. drift: barely moves. */
  motion: 'chase' | 'range' | 'drift';
  keep: number;
  opener: Record<number, string>;
  moves: Record<string, Move>;
  onPhase?: (w: World, e: Enemy) => void;
}

/** Main guns along each hull, as drawn, facing right. */
const TURRETS: Record<'picket' | 'mirage' | 'carrion' | 'noctuary', [number, number][]> = {
  picket: [[0, 0], [36, 0], [70, 0]], mirage: [[116, -14], [98, 0], [116, 14]], carrion: [[16, 0], [76, 0], [122, 0]], noctuary: [[10, 0], [54, 0], [96, 0]],
};

export const BOSSES: Record<BossKind, BossDef> = {
  // ---- on foot
  walker: {
    phases: [0.45], motion: 'chase', keep: 130, opener: { 2: 'barrage' },
    moves: {
      stomp: leap(150, 1.3, { windup: 34, min: 0, max: 700, height: 130, cooldown: 230 }),
      leg: sweep(190, 1.3, 1, { windup: 40, recover: 50, weight: 5 }),
      gun: volley(5, 0.16, 430, { waves: 2, gap: 20 }),
      ram: charge(560, 1.2, { cooldown: 380 }),
      barrage: barrage(6, 95, 1.1, { phase: 2 }),
    },
  },
  warden: {
    phases: [0.5], motion: 'chase', keep: 110, opener: {},
    moves: {
      cut: sweep(145, 1.1, 0.9, { windup: 30, recover: 34, weight: 5, chain: 'back', turn: 0.08 }),
      back: sweep(155, 1.3, 1.1, { windup: 42, recover: 46, weight: 0, pink: true, turn: 0.08 }),
      lunge: thrust(430, 1.2, { dash: 32 }),
      shots: volley(5, 0.2, 520, { waves: 2, gap: 14, cooldown: 90, weight: 6 }),
      rockets: barrage(5, 105, 1.1, { gap: 9, cooldown: 240 }),
      vault: leap(120, 1.2, { height: 190, cooldown: 340, rings: 1 }),
    },
  },
  burrower: {
    phases: [0.5], motion: 'chase', keep: 120, opener: { 2: 'dive' },
    moves: {
      bite: sweep(170, 0.8, 1.1, { windup: 34, weight: 5 }),
      lash: sweep(210, 2.6, 0.9, { windup: 48, recover: 56, pink: true, cooldown: 200 }),
      dive: burrow(150, 1.5),
      spit: volley(7, 0.15, 520, { waves: 2, gap: 18, kind: 'shard', cooldown: 90 }),
      spray: radial(20, 3, 360, { cooldown: 300 }),
      surge: charge(760, 1.3, { cooldown: 300, stun: 90 }),
      quake: barrage(7, 120, 1, { gap: 7, scatter: 330, phase: 2 }),
    },
  },
  loader: {
    phases: [0.5], motion: 'chase', keep: 130, opener: { 2: 'quake' },
    moves: {
      swing: sweep(215, 1.2, 1.1, { windup: 48, recover: 58, weight: 5, chain: 'clamp' }),
      clamp: sweep(190, 0.6, 0.7, { windup: 40, recover: 50, weight: 2, hold: true, cooldown: 420 }),
      crates: barrage(5, 110, 1.2, { gap: 16 }),
      haul: charge(520, 1.4, { windup: 56 }),
      quake: leap(180, 1.5, { height: 90, min: 0, rings: 2, cooldown: 360 }),
    },
  },
  tessaly: {
    phases: [0.66, 0.33], motion: 'chase', keep: 105, opener: { 2: 'waves', 3: 'dance' },
    onPhase: (w, e) => {
      if (e.phase === 3) radio(w, 'forgeVaneLow');
      else for (const s of [-1, 1]) spawnHook(w, 'drone', e.x + s * 160, e.y - 60, e.room);
    },
    moves: {
      slash: sweep(150, 1, 0.8, { windup: 24, recover: 22, weight: 6, chain: 'second', turn: 0.09, cooldown: 30 }),
      second: sweep(160, 1.1, 0.9, { windup: 22, recover: 26, weight: 0, chain: 'finish', turn: 0.09 }),
      finish: sweep(175, 1.4, 1.2, { windup: 46, recover: 56, weight: 0, pink: true }),
      lunge: thrust(400, 1.2, { windup: 36, dash: 26 }),
      snare: thrust(420, 0.5, { windup: 46, pink: false, hold: true, cooldown: 520, dash: 4 }),
      step: blink(130, { chain: 'slash' }),
      waves: volley(3, 0.26, 520, { waves: 3, gap: 18, phase: 2, kind: 'shard' }),
      dance: radial(14, 4, 330, { gap: 20, phase: 3, windup: 40 }),
      cross: beams(4, 15, 0.011, 0.9, { phase: 2, life: 130 }),
    },
  },
  sovereign: {
    phases: [0.6, 0.3], motion: 'chase', keep: 170, opener: { 2: 'prism', 3: 'storm' },
    onPhase: (w, e) => {
      for (let i = 0; i < e.phase; i++) spawnHook(w, 'crab', e.x + (i - 1) * 190, e.y + 170, e.room);
    },
    moves: {
      claw: sweep(230, 1.1, 1, { windup: 38, weight: 5, chain: 'other' }),
      other: sweep(240, 1.2, 1.1, { windup: 34, weight: 0, pink: true }),
      spikes: barrage(7, 88, 1, { gap: 8, delay: 50, scatter: 260 }),
      prism: beams(3, 20, 0.0085, 1, { life: 170, phase: 2 }),
      gaze: beams(1, 34, 0.013, 1.2, { life: 100, cooldown: 380 }),
      shards: volley(9, 0.13, 410, { kind: 'shard' }),
      storm: radial(20, 4, 270, { phase: 3, gap: 26 }),
      pounce: leap(180, 1.4, { rings: 2, phase: 2 }),
    },
  },
  baron: {
    phases: [0.5], motion: 'chase', keep: 150, opener: { 2: 'burst' },
    moves: {
      swipe: sweep(235, 1.15, 0.95, { weight: 5, chain: 'backhand', cooldown: 50 }),
      backhand: sweep(250, 1.3, 1.2, { windup: 52, recover: 60, weight: 0, phase: 2, pink: true }),
      thrust: thrust(400, 1.3),
      fan: volley(5, 0.23, 400, { kind: 'pin', waves: 2 }),
      slam: leap(165, 1.5, { rings: 2 }),
      roll: charge(690, 1.2),
      burst: radial(15, 4, 290, { phase: 2 }),
    },
  },

  // ---- in space
  picket: {
    phases: [0.5], motion: 'range', keep: 620, opener: { 2: 'ram' },
    moves: {
      broadside: volley(3, 0.12, 460, { waves: 3, gap: 22, gun: TURRETS.picket, k: 0.55, cooldown: 60 }),
      torpedoes: volley(3, 0.5, 260, { kind: 'torpedo', homing: 0.02, k: 1.1, pink: false, cooldown: 300 }),
      lance: beams(1, 26, 0.0065, 1.5, { len: 2200, life: 100 }),
      ram: charge(520, 2, { phase: 2, windup: 60, stun: 140 }),
      mines: summon('mine', 4, { cooldown: 700 }),
    },
  },
  // Cloaked until the moment it fires.
  mirage: {
    phases: [0.6, 0.3], motion: 'range', keep: 560, opener: { 2: 'field', 3: 'wolf' },
    onPhase: (w, e) => { if (e.phase === 2) radio(w, 'reefWolf'); },
    moves: {
      spread: volley(4, 0.34, 270, { kind: 'torpedo', homing: 0.024, k: 1, pink: false, windup: 44, cooldown: 170, weight: 5 }),
      vanish: blink(470, { min: 0, cooldown: 260, chain: 'ambush' }),
      ambush: volley(5, 0.13, 520, { waves: 2, gap: 18, gun: TURRETS.mirage, k: 0.5, windup: 30, cooldown: 90 }),
      field: summon('mine', 5, { phase: 2, cooldown: 760 }),
      lance: beams(1, 24, 0.008, 1.4, { len: 2200, life: 90 }),
      wolf: radial(22, 3, 270, { phase: 3, gap: 28 }),
    },
  },
  carrion: {
    phases: [0.6, 0.25], motion: 'drift', keep: 780, opener: { 2: 'sweep', 3: 'burst' },
    onPhase: (w, e) => {
      for (const s of [-1, 1]) spawnHook(w, 'bomber', e.x - 120, e.y + s * 260, e.room);
    },
    moves: {
      broadside: volley(5, 0.1, 430, { waves: 3, gap: 26, gun: TURRETS.carrion, k: 0.5, cooldown: 80 }),
      torpedoes: volley(4, 0.45, 250, { kind: 'torpedo', homing: 0.022, k: 1.2, pink: false, cooldown: 320 }),
      launch: summon('fighter', 4, { cooldown: 760 }),
      sweep: beams(2, 32, 0.0062, 1.6, { len: 2600, life: 150, phase: 2 }),
      burst: radial(26, 4, 270, { gap: 30, phase: 2 }),
      flak: barrage(8, 120, 1, { gap: 9, scatter: 340 }),
    },
  },
  leviathan: {
    phases: [0.65, 0.35], motion: 'range', keep: 520, opener: { 2: 'chorus', 3: 'aria' },
    moves: {
      note: { ...radial(18, 2, 260, { cooldown: 220, windup: 44 }) },
      chorus: { ...barrage(9, 130, 1, { gap: 8, scatter: 420, phase: 2 }) },
      spores: summon('spore', 6, { cooldown: 620 }),
      swim: charge(560, 1.6, { windup: 54, stun: 40 }),
      hum: {
        pose: 'cast', windup: 40, active: 110, recover: 60, min: 0, max: 2000, weight: 4, phase: 1, cooldown: 340, turn: 0.02,
        tick: (w, e, t) => { if (t % 36 === 0) ring(w, e, 0, 0.8, 360, 1300); },
      },
      aria: beams(5, 22, 0.0055, 1.2, { len: 2000, life: 190, phase: 3 }),
      dive: blink(420, { phase: 2, chain: 'note', cooldown: 500 }),
    },
  },
  noctuary: {
    phases: [0.7, 0.35], motion: 'range', keep: 700, opener: { 2: 'warp', 3: 'everything' },
    onPhase: (w, e) => {
      if (e.phase === 3) radio(w, 'gateLow');
      else spawnHook(w, 'destroyer', e.x + 100, e.y - 420, e.room);
    },
    moves: {
      broadside: volley(4, 0.11, 480, { waves: 4, gap: 20, gun: TURRETS.noctuary, k: 0.5, cooldown: 60 }),
      torpedoes: volley(5, 0.4, 290, { kind: 'torpedo', homing: 0.026, k: 1.1, pink: false, cooldown: 300 }),
      lance: beams(1, 40, 0.007, 1.8, { len: 2800, warn: 66, life: 110 }),
      warp: blink(560, { phase: 2, min: 0, chain: 'broadside', cooldown: 420 }),
      ram: charge(640, 2.2, { windup: 58, phase: 2, stun: 130 }),
      mines: summon('mine', 5, { cooldown: 800 }),
      everything: radial(30, 6, 290, { gap: 22, phase: 3, windup: 70 }),
      net: beams(6, 20, 0.0042, 1.2, { len: 1700, life: 170, phase: 3 }),
    },
  },
  lantern: {
    phases: [0.5], motion: 'range', keep: 480, opener: { 2: 'wheel' },
    moves: {
      motes: volley(7, 0.2, 340, { waves: 2, gap: 24, cooldown: 90 }),
      halo: radial(20, 3, 250, { cooldown: 300 }),
      wheel: beams(4, 20, 0.0075, 1.1, { len: 1600, life: 170, phase: 2 }),
      flare: barrage(7, 125, 1.1, { gap: 9, scatter: 300 }),
      flit: blink(400, { cooldown: 380 }),
    },
  },
};

/** Mostly whoever is hurting it, sometimes anyone: nobody gets to relax. */
function pickTarget(w: World, e: Enemy): Player | undefined {
  const near = w.players.filter((p) => isStanding(p) && (e.room < 0 || p.room === e.room));
  if (!near.length) return undefined;
  if (random(w) < 0.35) return near[Math.floor(random(w) * near.length)];
  return near.reduce((a, b) => ((e.mem.threat[b.id] ?? 0) > (e.mem.threat[a.id] ?? 0) ? b : a));
}

function pickMove(w: World, e: Enemy, def: BossDef, d: number): string {
  const options = Object.entries(def.moves).filter(
    ([id, m]) => m.weight > 0 && m.phase <= e.phase && d >= m.min && d <= m.max && !((e.mem.cooldowns[id] ?? 0) > w.tick) && (m.only?.(w, e) ?? true),
  );
  let roll = random(w) * options.reduce((s, [, m]) => s + m.weight, 0);
  for (const [id, m] of options) if ((roll -= m.weight) <= 0) return id;
  return '';
}

function turn(e: Enemy, tx: number, ty: number, max: number): void {
  const a = Math.atan2(e.dy, e.dx);
  const n = a + clamp(angleDiff(a, Math.atan2(ty - e.y, tx - e.x)), -max, max);
  [e.dx, e.dy] = [Math.cos(n), Math.sin(n)];
}

function begin(w: World, e: Enemy, def: BossDef, id: string, target: Player | undefined, area: Shape): void {
  e.mem.struck = [];
  setEnemy(e, 'windup', id);
  // Give the whole windup to the two notes, also after a jump behind the player.
  if(e.kind==='mirage' && (id==='spread'||id==='ambush')) emit(w,{e:'echo',x:e.x,y:e.y});
  def.moves[id]!.start?.(w, e, target, area);
}

/** The same tick clock drives the fight, the creature's pose and every warning. */
export const bossTempo = (base: number, phase: number) => base * (1 + (phase - 1) * 0.1);
export const windupTicks = (m: Move, tempo: number) => Math.round(m.windup / Math.sqrt(tempo));
export const recoveryTicks = (m: Move, tempo: number) => Math.ceil(m.recover * (1 / tempo));
export const AIM_LOCK = 10;
export const WAKE_TICKS = 100;
export const ROAR_TICKS = 95;

export function stepBoss(w: World, e: Enemy, env: Env): void {
  const def = BOSSES[e.kind as BossKind];
  const area = env.stage.rooms[e.room]?.area ?? { kind: 'circle', x: e.homeX, y: e.homeY, r: 700 };
  e.t++;
  if (e.poiseDelay > 0) e.poiseDelay--;
  else e.poise = Math.min(e.maxPoise, e.poise + e.maxPoise * 0.0025);
  const target = w.players.find((p) => p.id === e.target && isStanding(p));
  const tempo = bossTempo(scale(w).tempo, e.phase);
  const rest = 1 / tempo;

  if (e.kind === 'leviathan' && e.hp > 0 && e.hp <= Math.ceil(e.maxHp * CHOIR.call) && !e.mem.cooldowns.plead) {
    e.mem.cooldowns.plead = e.hp;
    e.phase = 3;
    e.z = 0;
    setEnemy(e, 'plead', '');
    // The entire shoal goes quiet. Disperse spores without explosions or bounties.
    w.enemies = w.enemies.filter(o => {
      if (o === e || o.room !== e.room || o.kind !== 'spore') return true;
      setEnemy(o, 'dead');
      return false;
    });
    w.shots.length = 0;
    w.hazards = w.hazards.filter(h => !!h.owner);
    radio(w, 'choirLow');
    emit(w, { e: 'song', moment: 'call', x: e.x, y: e.y });
  }
  const next = def.phases[e.phase - 1];
  if (next !== undefined && e.hp <= e.maxHp * next && e.hp > 0 && e.z === 0 && e.state !== 'stagger' && e.state !== 'wake' && e.state !== 'plead') {
    e.phase++;
    e.poise = e.maxPoise;
    w.hazards = w.hazards.filter((h) => h.from !== e.id);
    setEnemy(e, 'roar');
    emit(w, { e: 'roar', x: e.x, y: e.y });
    def.onPhase?.(w, e);
  }

  switch (e.state) {
    case 'sleep':
    case 'dead':
      return;
    case 'wake':
      if(e.kind==='mirage' && e.t===1) emit(w,{e:'echo',x:e.x,y:e.y});
      if (e.t >= WAKE_TICKS) setEnemy(e, 'stalk', '');
      break;
    case 'plead':
      if (e.hp < e.mem.cooldowns.plead!) setEnemy(e, 'stalk', '');
      else if (e.t >= CHOIR.listen) {
        e.hp = 0;
        e.mem.cooldowns.spared = 1;
      }
      break;
    case 'roar':
      if (e.t === 30) {
        for (const p of w.players) {
          if (p.craft === 'ship' || dist(p.x, p.y, e.x, e.y) > 280) continue;
          const [nx, ny] = normalize(p.x - e.x, p.y - e.y);
          [p.kx, p.ky] = [nx * 900, ny * 900];
        }
      }
      if (e.t >= ROAR_TICKS) begin(w, e, def, def.opener[e.phase] ?? Object.keys(def.moves)[0]!, target, area);
      break;
    case 'stagger':
      if (e.t >= e.stun) setEnemy(e, 'stalk', '');
      break;
    case 'stalk': {
      if (!target || e.t === 1) e.target = pickTarget(w, e)?.id ?? 0;
      const goal = w.players.find((p) => p.id === e.target);
      if (!goal) break;
      const d = dist(e.x, e.y, goal.x, goal.y);
      turn(e, goal.x, goal.y, 0.09);
      const v = ENEMIES[e.kind].speed * (1 + (e.phase - 1) * 0.2) * (e.bound > 0 ? 0.3 : 1) * DT;
      if (def.motion === 'chase') {
        if (d > def.keep) {
          e.x += e.dx * v;
          e.y += e.dy * v;
        }
      } else {
        // Warships hold their distance and slide up and down to line up a broadside.
        const wantX = goal.x + (e.x >= goal.x ? def.keep : -def.keep);
        const k = def.motion === 'drift' ? 0.45 : 1;
        e.x += clamp(wantX - e.x, -v * k, v * k);
        e.y += clamp(goal.y + Math.sin(w.tick / 90) * 120 - e.y, -v * k, v * k);
      }
      if (e.t >= e.pause) {
        const id = pickMove(w, e, def, Math.max(0, d - (ENEMIES[e.kind].half ?? 0)));
        if (id) begin(w, e, def, id, goal, area);
      }
      break;
    }
    case 'windup': {
      const m = def.moves[e.move]!;
      const ticks = windupTicks(m, tempo);
      // An audible pre-beat for direct attacks. Delayed impacts cue in their
      // active stage, while volleys already have their own shot sounds.
      const tell = m.tell;
      if ((tell?.kind === 'fan' || tell?.kind === 'charge') && e.t === Math.max(1, ticks - 16)) {
        emit(w, { e: 'tell', parry: tell.kind === 'fan' && tell.pink, x: e.x, y: e.y });
      }
      if (target && e.t < ticks - AIM_LOCK) turn(e, target.x, target.y, m.turn);
      if (e.t >= ticks) setEnemy(e, 'active');
      break;
    }
    case 'active': {
      const m = def.moves[e.move]!;
      const impact = impactDelay(m.tell);
      if (impact && e.t === impact - 16) emit(w, { e: 'tell', parry: false, x: e.x, y: e.y });
      m.tick(w, e, e.t - 1, target, area);
      if (e.state !== 'active' || e.t < m.active) break;
      e.z = 0;
      e.mem.cooldowns[e.move] = w.tick + m.cooldown * rest;
      if (m.chain && e.phase >= def.moves[m.chain]!.phase && random(w) < 0.6 + e.phase * 0.06) begin(w, e, def, m.chain, target, area);
      else setEnemy(e, 'recover');
      break;
    }
    case 'recover':
      if (e.t >= recoveryTicks(def.moves[e.move]!, tempo)) {
        setEnemy(e, 'stalk', '');
        e.pause = Math.round((14 + random(w) * 34) * rest);
      }
      break;
  }
  [e.x, e.y] = nearestInside(area, e.x, e.y, e.radius);
}

/** Called for each tick a taut line crosses it. */
export function snareBoss(w: World, e: Enemy, poise: number): void {
  if (!isTargetable(e) || e.state === 'stagger') return;
  if (e.bound === 0) emit(w, { e: 'snare', x: e.x, y: e.y });
  e.bound = 8;
  damagePoise(w, e, poise);
  // Charging into the line is the big payoff: clothesline.
  if (e.state === 'active' && BOSSES[e.kind as BossKind].moves[e.move]?.pose === 'charge') damagePoise(w, e, 9999);
}
