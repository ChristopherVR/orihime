import { CAST } from '../../src/story/cast.ts';
import { allLines } from '../../src/story/voice.ts';

console.log(JSON.stringify(allLines().map(({ id, line }) => ({ id, text: line.text, voice: CAST[line.who].voice }))));
