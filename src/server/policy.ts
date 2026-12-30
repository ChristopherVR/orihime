import { MAX_PLAYERS, TICK_RATE } from '../sim/types.ts';

export function roomLimit(value = '200'): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 1000) throw new Error('MAX_ROOMS must be an integer from 1 to 1000.');
  return n;
}

export function publicOrigin(value?: string): string | undefined {
  if (value === undefined) return;
  const url = new URL(value);
  if (url.protocol !== 'https:' || (value !== url.origin && value !== url.origin + '/')) {
    throw new Error('PUBLIC_ORIGIN must be an HTTPS origin without a path.');
  }
  return url.origin;
}

/** Browsers always send Origin. A public host can pin it even behind a proxy.
 * Never derive it from the client's Forwarded or X-Forwarded-* headers. */
export function sameSite(origin?: string, host?: string, expected?: string): boolean {
  if (!origin || !host) return false;
  if (expected) return origin === expected;
  return origin === 'http://' + host || origin === 'https://' + host;
}

/** Token bucket with a bounded burst. Costs can be messages, bytes or connections. */
export function allowance(perSecond: number, burst: number, initial = performance.now()) {
  let credit = burst;
  let last = initial;
  return (cost = 1, now = performance.now()): boolean => {
    credit = Math.min(burst, credit + Math.max(0, now - last) * perSecond / 1000);
    last = now;
    if (cost > credit) return false;
    credit -= cost;
    return true;
  };
}

export const MAX_MESSAGE = 64 * 1024;
/** One connection can send four separate inputs on every simulation tick.
 * Large profile messages are for joining. Normal control frames are tiny. */
export function trafficLimit(now = performance.now()) {
  const perSecond = MAX_PLAYERS * TICK_RATE + 60;
  const messages = allowance(perSecond, perSecond * 2, now);
  const bytes = allowance(MAX_MESSAGE, 2 * MAX_MESSAGE, now);
  const commands = allowance(30, 60, now);
  return { accept: (size: number, at = performance.now()) => messages(1, at) && bytes(size, at), commands };
}
