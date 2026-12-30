import { createHash } from 'node:crypto';

/** The launch screen must be able to offer Retry even if the entry module
 * fails to load. Authorize just that inline script, including its whitespace. */
export function pagePolicy(html: string, origin?: string): string {
  const bootstrap = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  if (!bootstrap) throw new Error('Missing launch script');
  const hash = createHash('sha256').update(bootstrap.replaceAll('\r\n', '\n')).digest('base64');
  const socket = origin ? ' ' + origin.replace(/^http/, 'ws') + '/ws' : '';
  return [
    "default-src 'self'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
    "frame-src 'none'", "worker-src 'self'", "img-src 'self' data: blob:", "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'", "connect-src 'self'" + socket,
    `script-src 'self' 'wasm-unsafe-eval' 'sha256-${hash}'`,
  ].join('; ');
}
