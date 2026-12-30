import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { pagePolicy } from './headers.ts';

const DIST = join(import.meta.dirname, '../../dist');
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary', '.gz': 'application/gzip', '.woff': 'font/woff', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg',
};
const squeeze = promisify(gzip);

function cacheFor(path: string): string {
  if (path.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  if (path.startsWith('/audio/')) return 'public, max-age=86400';
  return 'no-cache';
}

export function site(origin?: string) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405, { allow: 'GET, HEAD' }).end();
    let path: string;
    try {
      path = decodeURIComponent((req.url ?? '/').split('?', 1)[0]!);
    } catch {
      return void res.writeHead(400).end();
    }
    if (path === '/healthz') return void res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end('ok');
    if (!path.startsWith('/') || /[\\:\x00-\x1f]/.test(path) || path.split('/').some(part => part.startsWith('.'))) {
      return void res.writeHead(400).end();
    }
    const file = normalize(join(DIST, path === '/' ? 'index.html' : path));
    const type = MIME[extname(file)];
    if (!file.startsWith(DIST + sep) || !type) return void res.writeHead(404).end();
    try {
      let body: Buffer = await readFile(file);
      const headers: Record<string, string> = { 'content-type': type, 'cache-control': cacheFor(path) };
      if (type.startsWith('text/html')) {
        headers['content-security-policy'] = pagePolicy(body.toString('utf8'), origin) + "; frame-ancestors 'none'";
      }
      // Some download managers intercept the first music request without this.
      if (type.startsWith('audio/')) headers['content-disposition'] = 'inline';
      if (/^(text|application\/json)/.test(type)) {
        headers.vary = 'accept-encoding';
        if (/\bgzip\b/.test(String(req.headers['accept-encoding']))) {
          body = await squeeze(body);
          headers['content-encoding'] = 'gzip';
        }
      }
      headers['content-length'] = String(body.byteLength);
      res.writeHead(200, headers);
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      if (res.headersSent) return void res.destroy();
      res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found.');
    }
  };
}
