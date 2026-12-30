import type { ShotArt } from '../../story/scenes.ts';

export interface RoomFixtures {
  art:ShotArt;
  parts:Fixture[];
}

/** Lossless, transferable buffers for a rigid part. A sharp normal,
 * a paint edge or a seam in the ink must always split the vertex. */
export interface Surface {
  position:Float32Array;
  normal:Float32Array;
  color:Float32Array;
  gloss?:Float32Array;
}
export interface Packed extends Surface {
  index:Uint32Array|Uint16Array;
}
export interface Fixture {
  key:string;
  solid:Packed|null;
  ink:Packed|null;
  light:Packed|null;
}

export function compact(surface:Surface):Packed {
  const {position:p,normal:n,color:c,gloss:g}=surface;
  const count=p.length/3;
  // Store one-based source offsets. Look up the full tuple on every
  // collision and retain the authored ordering of the triangles.
  const slots=2**Math.ceil(Math.log2(Math.max(4,count*1.5)));
  const table=new Uint32Array(slots),mask=slots-1;
  const unique=new Uint32Array(count),indices=new Uint32Array(count);
  const bits=(a:Float32Array)=>new Uint32Array(a.buffer,a.byteOffset,a.length);
  const a=bits(p),b=bits(n),d=bits(c),e=g&&bits(g);
  const {imul}=Math;
  const equal=(q:Uint32Array,i:number,j:number)=>q[i]===q[j]&&q[i+1]===q[j+1]&&q[i+2]===q[j+2];
  let used=0;
  for(let v=0;v<count;v++){
    const i=v*3;
    let hash=imul(a[i]!,0x9e3779b1)^imul(a[i+1]!,0x85ebca6b)^imul(a[i+2]!,0xc2b2ae35)^b[i]!;
    hash=imul(hash^(hash>>>16),0x27d4eb2d);
    let k=(hash^(hash>>>15))&mask;
    while(table[k]){
      const u=table[k]!-1,j=3*u;
      if(equal(a,i,j)&&equal(b,i,j)&&equal(d,i,j)&&(!e||e[u]===e[v]))break;
      k=(k+1)&mask;
    }
    if(table[k])indices[v]=indices[table[k]!-1]!;
    else{
      table[k]=v+1;
      unique[used]=v;
      indices[v]=used++;
    }
  }
  const take=(attribute:Float32Array,stride:number)=>{
    const out=new Float32Array(stride*used);
    for(let i=0;i<used;i++){
      const from=unique[i]!*stride;
      for(let j=0;j<stride;j++)out[i*stride+j]=attribute[from+j]!;
    }
    return out;
  };
  return {
    position:take(p,3),normal:take(n,3),color:take(c,3),gloss:g&&take(g,1),
    index:used<=65535?new Uint16Array(indices):indices,
  };
}
