/** Build the static parts of Keep My Place while the duel is still being
 * played. Only indexed geometry crosses threads. Casting, acting, paint
 * and lighting all run in the actual screening. */
import type { BufferGeometry } from 'three';
import { nightfall } from '../story/nightforge.ts';
import type { ShotArt } from '../story/scenes.ts';
import type { CastId } from '../story/cast.ts';
import { compact, type Fixture, type RoomFixtures } from './three/vertexStream.ts';
import { baked } from './three/toon.ts';
import { FilmSet, SETS } from './three/stages.ts';

const rooms=new Map<ShotArt,CastId|undefined>();
for(const shot of nightfall.shots){
  const key=shot.art==='closeup'?'bridge':shot.art;
  rooms.set(key,shot.on);
  for(const i of shot.inserts??[])rooms.set(i.art,undefined);
}

// Transferred parts still count as cached for subsequent sets. The worker
// never renders them, so it doesn't need to retain their original buffers.
const sent={solid:null,ink:null,light:null};
for(const [id,who] of rooms){
  const room=new FilmSet();
  SETS[id](room,who);
  const transfer:Transferable[]=[];
  const parts:Fixture[]=[];
  function layer(g:BufferGeometry|null,ink=false){
    if(!g)return null;
    const read=(name:string)=>g.getAttribute(name).array as Float32Array;
    const mesh=compact({position:read('position'),normal:read(ink?'onorm':'normal'),
      color:read('color'),gloss:g.hasAttribute('gloss')?read('gloss'):undefined});
    for(const attr of Object.values(mesh))if(attr)transfer.push(attr.buffer);
    return mesh;
  }
  for(const [key,part] of baked){
    if(part===sent)continue;
    const {solid,ink,light}=part;
    baked.set(key,sent);
    parts.push({key,solid:layer(solid),ink:layer(ink,true),light:layer(light)});
  }
  self.postMessage({art:id,parts} satisfies RoomFixtures,{transfer});
  room.dispose();
}
self.postMessage(null);
