/** Blender's authoring files stay uncompressed. Distribute standard binary
 * glTF with meshopt views, then gzip the file once at build time. */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { gzipSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import type { Plugin } from 'vite';

interface Slice {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  target?: number;
  extensions?: Record<string, unknown>;
}
interface Document {
  buffers: { byteLength: number; extensions?: Record<string, unknown> }[];
  bufferViews: Slice[];
  accessors: {
    bufferView?: number;
    count: number;
    sparse?: { count: number; indices: { bufferView:number }; values: { bufferView:number } };
  }[];
  extensionsRequired?: string[];
  extensionsUsed?: string[];
}

const codec='EXT_meshopt_compression';
const padding=(n: number)=>(4-n%4)%4;
const words=(...values:number[])=>{
  const buf=Buffer.alloc(4*values.length);
  values.forEach((v,i)=>buf.writeUInt32LE(v,i*4));
  return buf;
};

/** For the mesh-only Blender files produced by tools/blender/forms.py.
 * Each attribute and sparse shape-key component owns one packed view.
 * INDICES preserves triangle corner order as well as winding. */
export async function packModel(file: Buffer): Promise<Buffer> {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const end=20+file.readUInt32LE(12);
  if(file.toString('ascii',0,4)!=='glTF' || file.readUInt32LE(4)!==2 ||
      file.toString('ascii',16,20)!=='JSON' || file.toString('ascii',end+4,end+7)!=='BIN') {
    throw new Error('Expected a binary glTF 2 model');
  }
  const doc: Document=JSON.parse(file.toString('utf8',20,end));
  const bin=file.subarray(end+8);
  if(doc.buffers.length!==1 || doc.extensionsUsed?.includes(codec)) throw new Error('Expected one uncompressed buffer');
  const compressed:Buffer[]=[];
  let byteLength=0;
  doc.bufferViews.forEach((view,i)=>{
    const owners=doc.accessors.filter(a=>a.bufferView===i || a.sparse?.indices.bufferView===i || a.sparse?.values.bufferView===i);
    if(owners.length!==1 || view.buffer!==0) throw new Error('Expected a single owner of view '+i);
    const a=owners[0]!;
    const count=a.bufferView===i ? a.count : a.sparse!.count;
    const byteStride=view.byteLength/count;
    const mode=a.sparse?.indices.bufferView===i || view.target===34963 ? 'INDICES':'ATTRIBUTES';
    const start=view.byteOffset ?? 0;
    const source=bin.subarray(start,start+view.byteLength);
    const chunk=Buffer.from(MeshoptEncoder.encodeGltfBuffer(source,count,byteStride,mode,0));
    const check=Buffer.alloc(view.byteLength);
    MeshoptDecoder.decodeGltfBuffer(check,count,byteStride,chunk,mode);
    if(!source.equals(check)) throw new Error('Lossy model encoding at view '+i);
    view.buffer=1;
    view.extensions={...view.extensions,[codec]:{buffer:0,byteOffset:byteLength,byteLength:chunk.length,byteStride,count,mode}};
    compressed.push(chunk,Buffer.alloc(padding(chunk.length)));
    byteLength+=chunk.length+padding(chunk.length);
  });
  doc.buffers=[{byteLength},{byteLength:doc.buffers[0]!.byteLength,extensions:{[codec]:{fallback:true}}}];
  doc.extensionsUsed=[...doc.extensionsUsed ?? [],codec];
  doc.extensionsRequired=[...doc.extensionsRequired ?? [],codec];
  const json=Buffer.from(JSON.stringify(doc));
  const size=json.length+padding(json.length);
  const glb=Buffer.concat([words(0x46546c67,2,28+size+byteLength,size,0x4e4f534a),json,Buffer.alloc(padding(json.length),32),
    words(byteLength,0x004e4942),...compressed]);
  return gzipSync(glb,{level:9});
}

export function packModels(): Plugin {
  return {
    name:'fleet-models', enforce:'pre', apply:'build',
    async load(id) {
      if (!id.endsWith('.glb?url')) return;
      const path=id.slice(0,-4);
      this.addWatchFile(path);
      const source=await packModel(readFileSync(path));
      const ref=this.emitFile({type:'asset',name:basename(path)+'.gz',source});
      return `export default import.meta.ROLLUP_FILE_URL_${ref};`;
    },
  };
}
