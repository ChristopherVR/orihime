import { expect, test } from 'vitest';
import { publicFile } from '../scripts/check-pages.ts';

test('Pages only accepts game assets at the known output paths', () => {
  for (const file of ['index.html','assets/index-AB_c1234.js','assets/officers.glb-YuYJzR26.gz','assets/saturn-COK2ZZ0O.webp','audio/story.mp3','credits/three.txt']) {
    expect(publicFile(file), file).toBe(true);
  }
  for (const file of ['.env', '.git/config','server.js','src/server/main.ts','tools/.cache/key.pem','tools/audio/roster.json',
    'assets/unexpected-ABcd1234.js','assets/index.js','assets/index.css','assets/officers.glb.gz',
    'assets/game.js.map','assets/saturn.webp','assets/saturn2.webp','assets/.secret.png','assets/../key.svg','audio/master.wav','audio/voices.lock.json']) {
    expect(publicFile(file), file).toBe(false);
  }
});
