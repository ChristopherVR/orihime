import { expect, test } from 'vitest';
import { STAGES } from '../src/sim/stages.ts';
import { confine, envOf, inside } from '../src/sim/zone.ts';

/** The ship you walk about in: everything in her can be reached, and nothing is in the way. */
const ship = STAGES.orihime;
const env = envOf({ stage: 'orihime', done: 0, open: 0, active: -1 } as Parameters<typeof envOf>[0]);
const spots = ship.spots!;
const name = (s: (typeof spots)[number]) => s.who ?? s.look ?? s.kind;
/** `PACE`: walking speed on foot, units a second. */
const [BODY, STEP, PACE] = [24, 12, 230];
const stands = (x: number, y: number) => { const [a, b] = confine(env, x, y, BODY, null); return Math.hypot(a - x, b - y) < 0.01; };

/** Steps walked from the start to everywhere a body can stand. */
function walk(): Map<string, number> {
  const [sx, sy] = [ship.start.x, ship.start.y];
  const seen = new Map([['0,0', 0]]);
  const queue: [number, number][] = [[0, 0]];
  for (const [i, j] of queue) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const key = `${i + a},${j + b}`;
    if (seen.has(key) || !stands(sx + (i + a) * STEP, sy + (j + b) * STEP)) continue;
    seen.set(key, seen.get(`${i},${j}`)! + 1);
    queue.push([i + a, j + b]);
  }
  return seen;
}
const paths = walk();
const reached = [...paths].map(([key, n]) => { const [i, j] = key.split(',').map(Number) as [number, number]; return { x: ship.start.x + i * STEP, y: ship.start.y + j * STEP, n }; });

test('there is exactly one of everything aboard', () => {
  expect(spots.map(name).sort()).toEqual(['bench', 'board', 'helm', 'ilma', 'jukebox', 'juno', 'kaito', 'maro', 'mira', 'pip', 'reyes', 'training', 'wall', 'window', 'wings']);
  // Conversations belong to the people now, not to where they stand
  expect(spots.some((s) => s.radio)).toBe(false);
});

test.each(spots.map((s) => [name(s), s] as const))('%s can be walked up to', (_, s) => {
  // Use works within 115 units; leave a little to spare
  const near = reached.filter((q) => Math.hypot(q.x - s.x, q.y - s.y) < 100);
  expect(near.length).toBeGreaterThan(20);
  // and from the south, where the camera is, there is room to stand back
  if (s.kind !== 'crew') for (const x of [-24, 0, 24]) expect(near.some((q) => Math.abs(q.x - s.x - x) < STEP && q.y - s.y > 60), `${name(s)} from the south`).toBe(true);
});

test('the captain occupies her chair and each station stays clear of unrelated furniture', () => {
  const chairs = ship.props.filter(p => p.kind === 'captain');
  expect(chairs).toHaveLength(1);
  const captain = spots.find(s => s.who === 'maro')!;
  expect(chairs[0]).toMatchObject({x:captain.x,y:captain.y});
  expect(stands(captain.x, captain.y)).toBe(false);
  expect(stands(0, captain.y)).toBe(true);
  for (const s of spots) {
    expect(env.floor.some((f) => inside(f, s.x, s.y, 40)), name(s)).toBe(true);
    if (s.kind === 'crew' || s.kind === 'look') for (const p of ship.props) {
      if (s === captain && p === chairs[0]) continue;
      expect(Math.hypot(p.x - s.x, p.y - s.y) - p.r, `${name(s)} and ${p.kind}`).toBeGreaterThan(20);
    }
    for (const o of spots) if (o !== s) expect(Math.hypot(o.x - s.x, o.y - s.y), `${name(s)} and ${name(o)}`).toBeGreaterThan(240);
  }
});

test('every room has a name, and no part of the floor is cut off', () => {
  expect(ship.areas!.map((a) => a.name)).toHaveLength(9);
  expect(ship.areas!.find((a) => a.name === 'The Airlock Club')!.music).toBe('club1');
  for (const a of ship.areas!) expect(reached.some((q) => inside(a.shape, q.x, q.y, 60)), a.name).toBe(true);
  for (const s of spots.filter((q) => q.kind !== 'helm')) expect(ship.areas!.some((a) => inside(a.shape, s.x, s.y, 0)), name(s)).toBe(true);
  // Anywhere a body could stand is somewhere it could have walked to
  for (let x = -1800; x <= 1800; x += STEP * 3) for (let y = -1260 + (ship.start.y % STEP); y <= 2260; y += STEP * 3) if (stands(x, y)) expect(reached.some((q) => Math.hypot(q.x - x, q.y - y) < STEP * 2.5), `${x},${y}`).toBe(true);
});

test('nowhere aboard is more than half a minute from the start', () => {
  const longest = Math.max(...reached.map((q) => q.n)) * STEP;
  expect(longest / PACE).toBeLessThan(30);
});

test('players start on open floor', () => {
  for (let i = 0; i < 4; i++) expect(stands(ship.start.x + (i - 1.5) * 60, ship.start.y)).toBe(true);
});
