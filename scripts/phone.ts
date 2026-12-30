/**
 * Builds the game as one folder that needs no server, for a phone: relative paths, MP3 sound (every
 * phone plays it), nothing online. Output: dist/phone. Needs ffmpeg.
 *   node scripts/phone.ts
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { build } from 'vite';

const run = promisify(execFile);
const root = join(import.meta.dirname, '..');
const out = join(root, 'dist/phone');
await build({ root, base: './', mode: 'phone', publicDir: false, logLevel: 'warn',
  build: { outDir: out, emptyOutDir: true, modulePreload: false } });

// The same line ID can hold different cuts. A restored older recording
// can predate an obsolete MP3, so compare both files by content.
const [from, kept] = [join(root, 'public/audio'), join(root, 'tools/.cache/mp3')];
const todo = (readdirSync(from, { recursive: true }) as string[]).filter((f) => f.endsWith('.ogg'));
const manifest = join(kept, 'masters.json');
type Receipts = Record<string, { master:string; encoded:string }>;
const prior:Receipts = existsSync(manifest) ? JSON.parse(readFileSync(manifest,'utf8')) : {};
const receipts:Receipts = {};
const digest = (file:string) => createHash('sha256').update(readFileSync(file)).digest('hex');
let converted = 0;
const convert = async (f: string) => {
  const [a, b] = [join(from, f), join(kept, f.replace(/ogg$/, 'mp3'))];
  const key = f.replaceAll('\\','/');
  const quality = f.startsWith('music') ? '4' : '5';
  const master = `libmp3lame-q${quality}:${digest(a)}`;
  const old = prior[key];
  if (old?.master === master && existsSync(b) && digest(b) === old.encoded) {
    receipts[key] = old;
    return;
  }
  mkdirSync(dirname(b), { recursive: true });
  await run('ffmpeg', ['-v', 'error', '-y', '-i', a, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', quality, b],{windowsHide:true});
  receipts[key] = { master, encoded:digest(b) };
  converted++;
};
const queue = [...todo];
await Promise.all(Array.from({ length: 6 }, async () => { for (let f = queue.pop(); f; f = queue.pop()) await convert(f); }));
writeFileSync(manifest, JSON.stringify(receipts));
console.log(`Verified ${todo.length} phone tracks, converted ${converted}.`);
// A few files instead of hundreds: every song on its own, the effects together, the voices by when they are heard.
const OPENING = ['saturn', 'carrionCome', 'rearguard', 'alone', 'descent', 'marsContact', 'message', 'homecoming', 'launch', 'firstJump'];
const home = (path: string) => {
  const [kind, name] = path.split('/') as [string, string];
  if (kind !== 'voice') return kind === 'music' ? `${name}.mp3` : 'effects.mp3';
  // Conversations aboard, one file to a person: nobody waits for the whole crew to hear one of them
  if (name.startsWith('t-')) return `talk-${/^t-([a-z]+)/.exec(name)![1]}.mp3`;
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
mkdirSync(join(out,'credits'),{recursive:true});
for (const name of ['amd-fsr.txt','meshoptimizer.txt','three.txt','fonts.txt']) {
  copyFileSync(join(root,'public/credits',name),join(out,'credits',name));
}
for (const name of ['orihime.webmanifest', 'orihime-192.png', 'orihime-512.png', 'favicon.ico']) {
  copyFileSync(join(root, 'public', name), join(out, name));
}
writeFileSync(page, readFileSync(page, 'utf8').replaceAll(' crossorigin', '').replace('href="/orihime.webmanifest"', 'href="./orihime.webmanifest"'));
const all = (readdirSync(out, { recursive: true }) as string[]).filter((f) => statSync(join(out, f)).isFile());
console.log(`${all.length} files, ${(all.reduce((n, f) => n + statSync(join(out, f)).size, 0) / 1e6).toFixed(1)} MB in dist/phone`);
