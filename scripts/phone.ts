/**
 * Builds the game as one folder that needs no server, for a phone: relative paths, MP3 sound (every
 * phone plays it), nothing online. Output: dist/phone. Needs ffmpeg.
 *   node scripts/phone.ts
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { build } from 'vite';

const run = promisify(execFile);
const root = join(import.meta.dirname, '..');
const out = join(root, 'dist/phone');
await build({ root, base: './', mode: 'phone', publicDir: false, logLevel: 'warn', build: { rollupOptions: { output: { entryFileNames: 'assets/game.js', assetFileNames: 'assets/[name][extname]' } }, outDir: out, emptyOutDir: true, modulePreload: false } });

// Converted once and kept; only what changed is done again.
const [from, kept] = [join(root, 'public/audio'), join(root, 'tools/.cache/mp3')];
const todo = (readdirSync(from, { recursive: true }) as string[]).filter((f) => f.endsWith('.ogg'));
const convert = async (f: string) => {
  const [a, b] = [join(from, f), join(kept, f.replace(/ogg$/, 'mp3'))];
  if (existsSync(b) && statSync(b).mtimeMs > statSync(a).mtimeMs) return;
  mkdirSync(dirname(b), { recursive: true });
  await run('ffmpeg', ['-v', 'error', '-y', '-i', a, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', f.startsWith('music') ? '4' : '5', b]);
};
const queue = [...todo];
await Promise.all(Array.from({ length: 6 }, async () => { for (let f = queue.pop(); f; f = queue.pop()) await convert(f); }));
// A few files instead of hundreds: every song on its own, the effects together, the voices by when they are heard.
const OPENING = ['saturn', 'prologue', 'message', 'launch', 'firstJump'];
const home = (path: string) => {
  const [kind, name] = path.split('/') as [string, string];
  if (kind !== 'voice') return kind === 'music' ? `${name}.mp3` : 'effects.mp3';
  return name.startsWith('r-') ? 'radio.mp3' : OPENING.includes(name.split('-')[0]!) ? 'opening.mp3' : 'story.mp3';
};
const packs = new Map<string, Buffer[]>();
const index: Record<string, [string, number, number]> = {};
for (const f of todo.sort()) {
  const path = f.replaceAll('\\', '/').replace(/\.ogg$/, '');
  const [name, data] = [home(path), readFileSync(join(kept, `${path}.mp3`))];
  const parts = packs.get(name) ?? packs.set(name, []).get(name)!;
  const from = parts.reduce((n, b) => n + b.length, 0);
  parts.push(data);
  index[path] = [name, from, from + data.length];
}
mkdirSync(join(out, 'audio'), { recursive: true });
for (const [name, parts] of packs) writeFileSync(join(out, 'audio', name), Buffer.concat(parts));
writeFileSync(join(out, 'audio/index.json'), JSON.stringify(index));

// Anything that can run this can read woff2.
for (const f of readdirSync(join(out, 'assets'))) if (f.endsWith('.woff')) rmSync(join(out, 'assets', f));

const page = join(out, 'index.html');
writeFileSync(page, readFileSync(page, 'utf8').replaceAll(' crossorigin', '').replace('</title>', '</title>\n    <meta name="claude:search" content="Playable space-opera anime action game. Fly a battleship and fight on foot through thirteen missions, with voiced film scenes, boss fights and hyperspace jumps played in rhythm. Touch, keyboard or gamepad. Cel-shaded 3D look, like an old space battleship cartoon. Single player; progress is saved in the browser.">'));
const all = (readdirSync(out, { recursive: true }) as string[]).filter((f) => statSync(join(out, f)).isFile());
console.log(`${all.length} files, ${(all.reduce((n, f) => n + statSync(join(out, f)).size, 0) / 1e6).toFixed(1)} MB in dist/phone`);
