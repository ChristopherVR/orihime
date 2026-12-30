import {expect,test} from 'vitest';
import {allLines} from '../src/story/voice.ts';
import times from '../src/story/voice-times.json' with {type:'json'};
import sheet from '../src/story/visemes.json' with {type:'json'};
import {jawAt,lipAt,SHAPES} from '../src/client/visemes.ts';

test('every character has a sequence of valid lip drawings ending at rest',()=>{
  const dialogue=allLines().filter(t=>t.line.who!=='narrator').map(t=>t.id).sort();
  expect(Object.keys(sheet).sort()).toEqual(dialogue);
  const used=new Set<number>();
  for(const [clip,track] of Object.entries(sheet)) {
    const duration=(times as Record<string,number>)[clip]!;
    expect(duration,clip).toBeGreaterThan(0);
    expect(lipAt(clip,-.25),clip).toBe(0);
    expect(lipAt(clip,duration+.01),clip).toBe(0);
    expect(Math.floor(track[0]!/10),clip).toBe(0);
    expect(track.at(-1)!%10,clip).toBe(0);
    expect(track.at(-1)!,clip).toBeLessThan((duration+.04)*1000);
    let previous=-1;
    for(const exposure of track) {
      used.add(exposure%10);
      const centiseconds=Math.floor(exposure/10);
      expect(centiseconds,clip).toBeGreaterThan(previous);
      previous=centiseconds;
    }
  }
  expect([...used].sort()).toEqual(Array.from({length:SHAPES},(_,i)=>i));
});

test('a seek or replay can hit the same exposure from either direction',()=>{
  const take='saturn-patrol-0';
  for(const t of [.65,.5,.13,.43,3.13,0].reverse()){
    const target=sheet[take].findLast(entry=>Math.floor(entry/10)<=(t+1/30)*100);
    expect(lipAt(take,t)).toBe(target!%10);
  }
  expect(lipAt('not-recorded',1)).toBeUndefined();
  expect(jawAt(undefined,.62)).toBe(.62);
  expect(jawAt(0,1)).toBe(0);
  expect(jawAt(2,.1)).toBeGreaterThan(jawAt(4,.96));
  expect(jawAt(4,.1)).toBeGreaterThan(jawAt(5,1));
});
