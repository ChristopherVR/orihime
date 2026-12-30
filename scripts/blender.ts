/** Local artist build. The default checks the saved casts without writing models.
 * See docs/blender.md. Every Blender job opens in a fresh background process. */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import pkg from '../package.json' with {type:'json'};

const root=resolve(import.meta.dirname,'..');
const [mode='check',...selection]=process.argv.slice(2);
const parts=['officers','company','uniforms','kite','petrel','rides','regency','armoury','singer','hands','kin','foundry'];
const files=['Orihime','Bridge'];
if (!['check','all','parts','cast'].includes(mode) || selection.some(k=>!(mode==='parts'?parts:mode==='all'?[]:files).includes(k))) {
  throw new Error('Use check [Orihime Bridge], parts [officers company uniforms kite petrel rides regency armoury singer hands kin foundry], cast [Orihime Bridge] or all.');
}
const exe=process.env.BLENDER ?? [
  resolve(process.env.ProgramFiles ?? 'C:/Program Files','Blender Foundation/Blender 5.3/blender.exe'),
  '/Applications/Blender.app/Contents/MacOS/Blender',
].find(p=>existsSync(p)) ?? 'blender';
function run(program:string,args:string[],company=false) {
  const child=spawnSync(program,args,{
    cwd:root,stdio:'inherit',windowsHide:true,
    env:{...process.env,CAST_COMPANY:company?'1':'0'},
  });
  if(child.error) throw child.error;
  if(child.status!==0) throw new Error('Failed to run '+[program,...args].join(' '));
}
const blender=(job:string,company=false)=>run(exe,[
  '--background','--factory-startup','--python-exit-code','1','--python',`tools/blender/${job}.py`,
],company);
if (mode!=='parts') {
  const base=process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
  const status=await fetch(new URL('/crew.html',base),{signal:AbortSignal.timeout(5000)}).catch(()=>null);
  if (!status?.ok || !(await status.text()).includes('crew.ts')) throw new Error('Start the local review build with pnpm dev:up first.');
}
if (mode==='parts'||mode==='all') {
  for(const part of selection.length ? selection : parts) blender(part);
}
if (mode!=='parts') {
  const both=selection.length ? selection : files;
  for (const id of both) {
    const company=id==='Bridge';
    run(process.execPath,['scripts/rig.ts',...company?['--company']:[]],company);
    if(mode!=='check') blender('rig',company);
    blender('check_cast',company);
  }
}
if(mode==='all') run(process.execPath,['scripts/stills.ts']);
