/** Time the inked mouth shapes to the original dialogue. No recognizer runs in
 * game. Needs ffmpeg and https://github.com/DanielSWolf/rhubarb-lip-sync
 * v1.14.0 on PATH or RHUBARB set to the binary. node tools/audio/visemes.ts */
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { allLines } from '../../src/story/voice.ts';

const run = promisify(execFile);
const root=resolve(import.meta.dirname,'../..');
const cache=resolve(root,'tools/.cache/visemes');
await mkdir(cache,{recursive:true});
// Supply one or more clip prefixes while a film is being recut. A full
// pass still rejects missing masters and drops obsolete recordings.
const select=process.argv.slice(2);
const output=resolve(root,'src/story/visemes.json');
const all=allLines().filter(q=>q.line.who!=='narrator');
const records=select.length?all.filter(q=>select.some(prefix=>q.id.startsWith(prefix))):all;
if(!records.length)throw new Error('No matching voice clips');
const shapes={X:0,A:0,B:5,C:1,D:2,E:3,F:4} as const;
type MouthCue={start:number;end:number;value:keyof typeof shapes};
const tracks:Record<string,number[]>=select.length?JSON.parse(await readFile(output,'utf8')):{};
let todo=0,done=0;

async function analyze(i:number) {
  const {id,line}=records[i]!;
  const take=resolve(root,'public/audio/voice',id+'.ogg');
  const script=line.text.replace(/[‘’]/g,"'").replace(/[—–]/g,', ');
  const key=createHash('sha256').update(await readFile(take)).update(script).digest('hex').slice(0,10);
  const base=resolve(cache,id+'-'+key);
  let json:string;
  try {
    json=await readFile(base+'.json','utf8');
    JSON.parse(json);
  } catch {
    await writeFile(base+'.txt',script);
    await run('ffmpeg',['-v','error','-y','-i',take,'-ar','16000','-ac','1',base+'.wav'],{windowsHide:true});
    await run(process.env.RHUBARB??'rhubarb',[
      '--quiet','--threads','1','--extendedShapes','X','-f','json','-d',base+'.txt','-o',base+'.json',base+'.wav',
    ],{windowsHide:true});
    json=await readFile(base+'.json','utf8');
  }
  const {mouthCues,metadata}:{mouthCues:MouthCue[];metadata:{duration:number}}=JSON.parse(json);
  const track:number[]=[];
  // The units digit indexes a drawing. Higher places encode the first
  // centisecond of that exposure, relative to the start of the voice.
  const expose=(time:number,pose:number)=>{
    if(track.length && track.at(-1)!%10===pose) return;
    track.push(Math.round(time*100)*10+pose);
  };
  for (const {start,value} of mouthCues) expose(start,shapes[value]);
  if (!track.length || !track.some(t=>t%10)) throw new Error('No lip animation detected in '+id);
  expose(metadata.duration,0);
  tracks[id]=track;
  if(++done%20===0)console.log(done,'of',records.length);
}

const workers=Math.min(6,Math.max(1,Math.floor(availableParallelism()*.45)));
await Promise.all(Array.from({length:workers},async()=>{
  while(todo<records.length) await analyze(todo++);
}));
const ordered=all.filter(q=>tracks[q.id]).map(({id})=>'  '+JSON.stringify(id)+': '+JSON.stringify(tracks[id]));
await writeFile(output,'{\n'+ordered.join(',\n')+'\n}\n');
console.log(done,'performances.',Object.values(tracks).reduce((s,t)=>s+t.length,0),'exposures.');
