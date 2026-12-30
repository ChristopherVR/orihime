import type { HeroId } from '../sim/types.ts';
import { keyFor } from './takes.ts';
import { preparePortraits, warmCel, warmImage, warmPortrait } from './portraits.ts';
import scramble from './art/painted/scramble.webp';

const row:Record<HeroId,number>={kaito:0,mira:1,juno:2,reyes:3};
// Midpoint between the eyes and height of the strip in source pixels.
const at:Record<HeroId,[number,number,number]>={
  kaito:[491,359,178],mira:[563,327,181],
  juno:[573,325,144],reyes:[571,315,137],
};
function pose(id:HeroId) {
  // Arden and Solheim each have a separate action key.
  if (id==='kaito'||id==='mira')return keyFor(id,'shout',false);
}
export function prepareInsert(id:HeroId,helmet:boolean) {
  const key=pose(id);
  return helmet ? preparePortraits([],[],[scramble]) : preparePortraits([id],key?[key]:[]);
}

/** Expose the hero's eyes under the left half of the caption. Leave the
 * right edge clear for the strokes and the skill name drawn at runtime. */
export function insert(id:HeroId,w:number,h:number,helmet:boolean) {
  const canvas=document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  const c=canvas.getContext('2d')!;
  if(helmet) {
    const img=warmImage(scramble);
    if(!img)return;
    // Read inside each cut to keep a neighboring row out of the filter.
    const y=[0,313,626,940,1254],i=row[id];
    const top=y[i]!+2,span=y[i+1]!-top-2;
    const width=h*img.naturalWidth/span;
    c.drawImage(img,0,top,img.naturalWidth,span,w*.343-width*.582,0,width,h);
  } else {
    const key=pose(id);
    const ready=key ? warmCel(key) : warmPortrait(id);
    if(!ready)return;
    const {spec,img}=ready;
    const [x,y,span]=at[id];
    const left=spec.frame?.[0]??0;
    const width=spec.frame?.[2]??img.naturalWidth;
    c.drawImage(img,left,y-span*.5,width,span,w*.343-x*h/span,0,width*h/span,h);
  }
  // Carry the last sliver of rim light into the title.
  c.globalCompositeOperation='destination-in';
  const edge=c.createLinearGradient(w*.51,0,w*.704,0);
  edge.addColorStop(0,'#fff');
  edge.addColorStop(1,'#fff0');
  c.fillStyle=edge;
  c.fillRect(0,0,w,h);
  return canvas;
}
