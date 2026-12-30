import { expect, test } from 'vitest';
import { pagePolicy } from '../src/server/headers.ts';
import { allowance, MAX_MESSAGE, publicOrigin, roomLimit, sameSite, trafficLimit } from '../src/server/policy.ts';
import { MAX_PLAYERS, TICK_RATE } from '../src/sim/types.ts';

test('a browser must come from the game site, including its port', () => {
  const host = 'localhost:5173';
  expect(sameSite('http://' + host, host)).toBe(true);
  for (const origin of [undefined, 'null', '', 'file://', 'https://localhost', 'http://localhost:51730', 'https://elsewhere.test']) {
    expect(sameSite(origin, host)).toBe(false);
  }
  const pinned = publicOrigin('https://play.example.org/');
  expect(sameSite(pinned, 'game:8787', pinned)).toBe(true);
  expect(sameSite('http://play.example.org', 'play.example.org', pinned)).toBe(false);
  expect(sameSite('https://elsewhere.test', 'elsewhere.test', pinned)).toBe(false);
});

test('public settings fail closed on unusable limits and ambiguous origins', () => {
  expect(roomLimit()).toBe(200);
  expect(roomLimit('20')).toBe(20);
  for (const bad of ['0', '-1', '1.2', '1001', '', 'Infinity', 'NaN']) expect(() => roomLimit(bad)).toThrow();
  expect(publicOrigin()).toBeUndefined();
  for (const bad of ['*', 'http://play.test', 'https://play.test/other', 'https://user@play.test', 'https://play.test?flag']) {
    expect(() => publicOrigin(bad)).toThrow();
  }
});

test('a lobby burst drains and refills without accumulating unbounded credit', () => {
  const permit = allowance(2, 4, 0);
  expect(permit(4, 0)).toBe(true);
  expect(permit(1, 499)).toBe(false);
  expect(permit(1, 501)).toBe(true);
  expect(permit(5, 60_000)).toBe(false);
  expect(permit(4, 60_000)).toBe(true);
});

test('four seats can sustain 60 Hz inputs, chatty or oversized senders run out of credit', () => {
  const client = trafficLimit(0);
  expect(client.accept(MAX_MESSAGE, 0)).toBe(true);
  for (let tick = 0; tick < 10 * TICK_RATE; tick++) {
    const time = 1000 * tick / TICK_RATE;
    for (let i = 0; i < MAX_PLAYERS; i++) expect(client.accept(200, time)).toBe(true);
    if (tick % TICK_RATE === 0) expect(client.commands(1, time)).toBe(true);
  }
  const burst = trafficLimit(0);
  expect(burst.accept(MAX_MESSAGE, 0)).toBe(true);
  expect(burst.accept(MAX_MESSAGE, 0)).toBe(true);
  expect(burst.accept(1, 0)).toBe(false);
  expect(burst.accept(1, 100)).toBe(true);
  expect(burst.commands(61, 0)).toBe(false);
  expect(burst.commands(60, 0)).toBe(true);
  expect(burst.commands(1, 0)).toBe(false);
  const many = trafficLimit(0);
  expect(Array.from({length: 1000}, () => many.accept(1, 0)).filter(Boolean)).toHaveLength(600);
});

test('the page allows its launch code by digest, with an optional secure socket for live rooms', () => {
  const html = '<script>start()</script>';
  const site = pagePolicy(html);
  expect(site).toContain("connect-src 'self';");
  const scripts = site.split('script-src')[1]!;
  expect(scripts).toContain("'sha256-");
  expect(scripts).not.toMatch(/'unsafe-(inline|eval)'/);
  expect(site).not.toEqual(pagePolicy('<script>changed()</script>'));
  expect(pagePolicy(html, 'https://play.test')).toContain("connect-src 'self' wss://play.test/ws;");
});
