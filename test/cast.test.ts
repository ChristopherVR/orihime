import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, test } from 'vitest';
import { allLines } from '../src/story/voice.ts';
import { checkIdentity, checkTake, verifyCast, verifyRoster, type Role } from '../scripts/cast.ts';
import roster from '../tools/audio/roster.json' with {type:'json'};
import sound from '../tools/audio/sound.lock.json' with {type:'json'};
import local from '../tools/audio/local.lock.json' with {type:'json'};
import ten from '../tools/audio/eleven.lock.json' with {type:'json'};

test('the same actor performs each role in all films, radio traffic and conversations',()=>{
  expect(verifyCast()).toEqual({roles:Object.keys(roster).length,takes:allLines().length});
});

test('reject an actor switch, changed model, fallback engine or substituted audio even when captions match',()=>{
  const unit=allLines().find(q=>q.id==='saturn-4-1')!;
  const original=ten['saturn-4-1'];
  const bytes=readFileSync('public/audio/voice/saturn-4-1.ogg');
  const check=(voice: Role=roster.maro as Role, sound=bytes)=>checkTake(unit,voice,'eleven',original,'eleven:'+original.take,sound);
  expect(()=>check()).not.toThrow();
  expect(()=>check(roster.juno as Role)).toThrow(/voice, model/);
  expect(()=>check({...roster.maro,model:'other'} as Role)).toThrow(/voice, model/);
  expect(()=>checkTake(unit,roster.maro as Role,'local',original,'',bytes)).toThrow(/studio/);
  expect(()=>check(roster.maro as Role,readFileSync('public/audio/voice/launch-1-0.ogg'))).toThrow(/master/);
});

test('the opening company and Vane stay bound before the studio accepts a changed script',()=>{
  const role=roster.maro as Role;
  const captain=ten['saturn-4-1'];
  expect(role).toMatchObject({service:'eleven',voice:'pFZP5JQG7iQjIQuC4Bku',model:'eleven_v4'});
  for(const [key,record] of Object.entries(ten)){
    if(record.actor==='maro')checkIdentity(key,role,'eleven',record);
  }
  expect(()=>checkIdentity('saturn-4-1',{...role,voice:roster.mira.voice},'eleven',captain)).toThrow(/roster/);
  const v=sound['forgeOut-pier-1'];
  expect(()=>checkIdentity('forgeOut-pier-1',roster.tessaly as Role,'sound',{...v,session:'other'})).toThrow(/session/);
  const [key,take]=Object.entries(local)[0]!;
  const actor=roster[take.actor as keyof typeof roster] as Role;
  expect(()=>checkIdentity(key,{...actor,anchor:'changed'},'local',take)).toThrow(/reference/);
});

test('the offline studio preflight catches a recast or a source copied from another actor',()=>{
  const root=mkdtempSync(join(tmpdir(),'orihime-cast-'));
  try {
    const audio=join(root,'tools/audio');
    for(const file of ['roster.json','eleven.lock.json','local.lock.json','sound.lock.json',
      ...Object.keys({...roster.vael.sessions,...roster.corvane.sessions}).map(key=>'cast/'+key+'.ogg')])
      cpSync(join('tools/audio',file),join(audio,file));
    expect(verifyRoster(root).parts.size).toBe(allLines().length);
    writeFileSync(join(audio,'roster.json'),JSON.stringify({...roster,maro:{...roster.maro,voice:roster.juno.voice}}));
    expect(()=>verifyRoster(root)).toThrow(/maro.*roster/);
    writeFileSync(join(audio,'roster.json'),JSON.stringify(roster));
    const records=structuredClone(ten);
    const other=Object.values(records).find(t=>t.actor==='juno')!;
    records['reefOut-0-5'].source=other.source;
    writeFileSync(join(audio,'eleven.lock.json'),JSON.stringify(records));
    expect(()=>verifyRoster(root)).toThrow(/Recording shared/);
  } finally {
    rmSync(root,{recursive:true,force:true});
  }
});
