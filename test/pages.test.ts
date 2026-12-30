import { expect, test } from 'vitest';
import { publicFile } from '../scripts/check-pages.ts';

test('Pages only accepts game assets at the known output paths', () => {
  for (const file of ['index.html','assets/game.js','assets/officers.glb.gz','audio/story.mp3','credits/three.txt']) {
    expect(publicFile(file), file).toBe(true);
  }
  for (const file of ['.env', '.git/config','server.js','src/server/main.ts','tools/.cache/key.pem','tools/audio/roster.json',
    'assets/unexpected.js','assets/game.js.map','assets/.secret.png','assets/../key.svg','audio/master.wav','audio/voices.lock.json']) {
    expect(publicFile(file), file).toBe(false);
  }
});
