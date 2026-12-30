/** Offline release gate. No accounts, downloads or private studio files. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CAST } from '../src/story/cast.ts';
import { allLines, delivery } from '../src/story/voice.ts';

type Origin='eleven'|'sound'|'local';
export type Role={service: Origin; model:string; voice:string; anchor?:string; sessions?:Record<string,string>};
type Take={
  actor:string; text:string; feel:string; fx:string; take:string; master:string;
  performance?:string; model?:string; anchor?:string; session?:string; source?:string;
};
type Unit=ReturnType<typeof allLines>[number];
const hash=(bytes:Buffer|string)=>createHash('sha256').update(bytes).digest('hex');
const read=<T>(path:string):T=>JSON.parse(readFileSync(path,'utf8'));

// Preserve the existing Python request fingerprint including ASCII escapes.
// Changing the voice, model or performance directions invalidates that take.
export function fingerprint(role:Role,performance:string){
  const ascii=(text:string)=>JSON.stringify(text).replace(/[^\x20-\x7e]/g,
    c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  return hash('['+[role.model,role.voice,performance].map(ascii).join(', ')+']').slice(0,16);
}

export function checkIdentity(id:string,role:Role|undefined,origin:Origin,record:Take){
  const require=(ok:boolean,item:string)=>{
    if(!ok)throw new Error(`${id} (${record.actor}) — ${item}`);
  };
  if(!role)throw new Error('Unknown actor '+record.actor);
  require(role.service===origin,'wrong recording studio');
  if(origin==='eleven'){
    require(!!record.source && /^[a-f0-9]{64}$/.test(record.source),'no matching recording source');
    require(!!record.performance && fingerprint(role,record.performance)===record.take,'voice, model or take differs from the roster');
  }else{
    require(!!role.anchor && record.anchor===role.anchor && record.model===role.model,'reference voice or model changed');
    require(!!record.session && !!record.source && role.sessions?.[record.session]===record.source,'unapproved source session');
    if(origin==='local'){
      const preset=record.actor+'-'+record.feel;
      require(record.session===(role.sessions?.[preset]?preset:role.voice),'incorrect expression reference');
    }else{
      require(record.master.slice(0,16)===record.take,'incorrect session edit');
    }
  }
}

export function checkTake({id,line}:Unit,role:Role,origin:Origin,record:Take,stamp:string,bytes:Buffer){
  const require=(ok:boolean,item:string)=>{
    if(!ok)throw new Error(`${id} (${line.who}) — ${item}`);
  };
  require(line.who===record.actor,'wrong actor');
  checkIdentity(id,role,origin,record);
  require(line.text===record.text && (line.how?.feel??'calm')===record.feel && delivery(id,line.who)===record.fx,
    'script, emotion or radio routing no longer matches the recording');
  require(stamp===(origin==='local'?record.take:origin+':'+record.take),'incorrect take in playback index');
  require(hash(bytes)===record.master,'audio differs from the approved master');
}

/** Check every previous take against the proposed roster before any studio
 * can record. Dialogue edits and new lines are allowed at this stage. */
export function verifyRoster(root=process.cwd()){
  const studio=join(root,'tools/audio');
  const roster=read<Record<string,Role>>(join(studio,'roster.json'));
  const parts=new Map<string,[Origin,Take]>();
  const owners=new Map<string,string>();
  // Each render and source must belong to just one actor, even if two
  // officers have the same line. One session may contain many takes.
  const claim=(key:string,who:string)=>{
    const existing=owners.get(key);
    if(existing && existing!==who)throw new Error('Recording shared by '+existing+' and '+who);
    owners.set(key,who);
  };
  for(const origin of ['eleven','sound','local'] as const){
    const book=read<Record<string,Take>>(join(studio,origin+'.lock.json'));
    for(const [id,record] of Object.entries(book)){
      if(parts.has(id))throw new Error('Two recordings for '+id);
      checkIdentity(id,roster[record.actor],origin,record);
      claim(record.master,record.actor);
      if(record.source)claim(record.source,record.actor);
      parts.set(id,[origin,record]);
    }
  }
  const expected=new Set(Object.keys(CAST));
  const voices=new Set<string>();
  for(const [who,role] of Object.entries(roster)){
    if(!expected.delete(who)||!role.model||!role.voice)throw new Error('Invalid roster entry for '+who);
    const key=role.service+'/'+role.voice;
    if(voices.has(key))throw new Error('Voice shared across roles at '+who);
    voices.add(key);
    if(role.anchor)claim(role.anchor,who);
    if(role.service!=='eleven'){
      if(!role.anchor||role.sessions?.[role.voice]!==role.anchor)
        throw new Error('Invalid source session for '+who);
      for(const [name,digest] of Object.entries(role.sessions)){
        claim(digest,who);
        if(role.service==='local' && (!name.startsWith(who+'-') ||
            hash(readFileSync(join(studio,'cast',name+'.ogg')))!==digest))
          throw new Error('Changed voice reference for '+who);
      }
    }
  }
  if(expected.size)throw new Error('Assign a voice to '+[...expected].join(', '));
  return {roster,parts,voices};
}

export function verifyCast(root=process.cwd()){
  const {roster,parts,voices}=verifyRoster(root);
  const tracks=join(root,'public/audio/voice');
  const index=read<Record<string,string>>(join(root,'tools/audio/voices.lock.json'));
  const timings=read<Record<string,number>>(join(root,'src/story/voice-times.json'));
  const files=new Set(readdirSync(tracks).filter(file=>file.endsWith('.ogg')));
  const units=allLines();
  for(const unit of units){
    const {id,line}=unit;
    const take=parts.get(id);
    if(!take)throw new Error('Missing or duplicate cast entry for '+id);
    parts.delete(id);
    if(!files.delete(id+'.ogg'))throw new Error('Missing audio for '+id);
    const bytes=readFileSync(join(tracks,id+'.ogg'));
    checkTake(unit,roster[line.who]!,take[0],take[1],index[id]!,bytes);
    const duration=(Number(bytes.readBigUInt64LE(bytes.lastIndexOf('OggS')+6))-bytes.readUInt16LE(bytes.indexOf('OpusHead')+10))/48000;
    if(!timings[id]||Math.abs(duration-timings[id])>1/60)throw new Error('Incorrect dialogue timing for '+id);
  }
  if(parts.size||files.size||Object.keys(index).length!==units.length||Object.keys(timings).length!==units.length)
    throw new Error('Obsolete dialogue or take in the release. Check the recording index.');
  return {roles:voices.size, takes:units.length};
}

if(import.meta.main){
  const {roles,takes}=verifyCast();
  console.log(`Verified ${roles} cast members across ${takes} recordings.`);
}
