import * as THREE from 'three';
import courtUrl from '../court.worker.ts?url';
import { baked } from './toon.ts';
import type { ShotArt } from '../../story/scenes.ts';
import type { Packed, RoomFixtures } from './vertexStream.ts';

function mesh(data:Packed|null,ink=false){
  if(!data)return null;
  const g=new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(data.index,1));
  g.setAttribute('position',new THREE.BufferAttribute(data.position,3));
  g.setAttribute(ink?'onorm':'normal',new THREE.BufferAttribute(data.normal,3));
  g.setAttribute('color',new THREE.BufferAttribute(data.color,3));
  if(data.gloss)g.setAttribute('gloss',new THREE.BufferAttribute(data.gloss,1));
  return g;
}

let started=false;
let deadline=0;
const ready=new Set<ShotArt>();

/** Let a replay follow the loading order without racing the worker to bake
 * the same room twice. A stalled worker must never hold up the screening. */
export function roomPending(art:ShotArt):boolean {
  return performance.now()<deadline && !ready.has(art==='closeup'?'bridge':art);
}

/** A missing worker or a fast chapter skip always uses normal assembly.
 * Never replace a part already in use by the renderer. */
export function prepareCourt():void {
  if(started)return;
  started=true;
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return;
  try{
    const task=new Worker(courtUrl,{type:'module'});
    deadline=performance.now()+5000;
    const stop=()=>{deadline=0;task.terminate();};
    task.onerror=event=>{
      event.preventDefault();
      stop();
      if(import.meta.env.DEV)console.warn('Preparing Nightforge on demand',event.message);
    };
    task.onmessageerror=stop;
    task.onmessage=({data}:MessageEvent<RoomFixtures|null>)=>{
      if(!data)return stop();
      ready.add(data.art);
      for(const {key,solid,ink,light} of data.parts)if(!baked.has(key))
        baked.set(key,{solid:mesh(solid),ink:mesh(ink,true),light:mesh(light)});
    };
  }catch{ /* Some hosts block worker creation. */ }
}
