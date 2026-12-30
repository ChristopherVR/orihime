/** Only the portable game's output is eligible for GitHub Pages. */
import assert from 'node:assert/strict';
import { lstatSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const output = join(import.meta.dirname, '../dist/phone');
const rootFiles = new Set(['index.html', 'orihime.webmanifest', 'orihime-192.png', 'orihime-512.png', 'favicon.ico']);
const media = /^assets\/[\w-]+-[\w-]{8}\.(?:png|svg|webp|woff2)$/;
const model = /^assets\/[\w-]+\.glb-[\w-]{8}\.gz$/;
const bundles = /^assets\/(?:index|actors|voyage|stages|rehearse|three)-[\w-]{8}\.js$/;
const styles = /^assets\/index-[\w-]{8}\.css$/;
const tracks = /^audio\/[\w-]+\.mp3$/;
const notices = /^credits\/(?:amd-fsr|meshoptimizer|three|fonts)\.txt$/;

export function publicFile(file: string): boolean {
  return rootFiles.has(file) || media.test(file) || model.test(file) || bundles.test(file)
    || styles.test(file) || tracks.test(file) || notices.test(file)
    || file === 'audio/index.json' || file === 'revision.txt';
}

export function checkPages(root: string) {
  assert(lstatSync(root).isDirectory(), 'Expected the static build directory');
  const files = new Set<string>();
  for (const item of readdirSync(root, {recursive:true, withFileTypes:true})) {
    const path = join(item.parentPath, item.name);
    const file = path.slice(root.length + 1).replaceAll('\\','/');
    if (item.isDirectory() && ['assets','audio','credits'].includes(file)) continue;
    assert(item.isFile() && publicFile(file), 'Unexpected Pages content: ' + file);
    assert(statSync(path).size > 0, 'Empty file: ' + file);
    files.add(file);
    if (bundles.test(file)) {
      assert(!/\bWebSocket\b|api\.elevenlabs\.io|sourceMappingURL=|node:child_process/.test(readFileSync(path,'utf8')),
        'Network client, recording tool or debug data in ' + file);
    }
  }
  for (const file of [...rootFiles, 'audio/index.json']) {
    assert(files.has(file), 'Missing Pages asset: ' + file);
  }
  const assets = [...files];
  assert(assets.some(file => styles.test(file)) && assets.some(file => model.test(file)), 'Missing styles or models');
  for (const entry of ['index','rehearse']) {
    assert(assets.some(file => bundles.test(file) && file.startsWith('assets/' + entry + '-')), 'Missing entry: ' + entry);
  }
  const html = readFileSync(join(root,'index.html'),'utf8');
  assert(html.includes('http-equiv="Content-Security-Policy"') && html.includes('name="referrer" content="no-referrer"'));
  for (const [,url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert(url?.startsWith('./') && files.has(url.slice(2)), 'Invalid project link: ' + url);
  }
  const audio: Record<string,[string,number,number]> = JSON.parse(readFileSync(join(root,'audio/index.json'),'utf8'));
  for (const [id,[name,start,end]] of Object.entries(audio)) {
    assert(tracks.test('audio/' + name) && files.has('audio/' + name), 'Missing audio for ' + id);
    assert(Number.isInteger(start) && Number.isInteger(end) && start >= 0 && start < end &&
      end <= statSync(join(root, 'audio', name)).size, 'Invalid audio range for ' + id);
  }
  if (files.has('revision.txt')) assert.match(readFileSync(join(root,'revision.txt'),'utf8').trim(), /^[0-9a-f]{40}$/);
  console.log(`Verified ${files.size} static files and ${Object.keys(audio).length} audio cues for Pages.`);
}

if (import.meta.main) {
  if (process.env.GITHUB_SHA) writeFileSync(join(output, 'revision.txt'), process.env.GITHUB_SHA + '\n');
  checkPages(output);
}
