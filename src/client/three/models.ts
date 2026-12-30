import * as THREE from 'three';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import commandFile from '../art/company.glb?url';
import crewFile from '../art/officers.glb?url';
import uniformFile from '../art/uniforms.glb?url';
import kiteFile from '../art/kite.glb?url';
import petrelFile from '../art/petrel.glb?url';
import armouryFile from '../art/armoury.glb?url';
import regencyFile from '../art/regency.glb?url';
import ridesFile from '../art/rides.glb?url';
import foundryFile from '../art/foundry.glb?url';
import kinFile from '../art/kin.glb?url';
import gloveFile from '../art/hands.glb?url';
import whaleFile from '../art/singer.glb?url';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface Piece {
  geometry: THREE.BufferGeometry;
  color: THREE.Color;
  /** GLTFLoader keeps these on the mesh, separate from the position deltas. */
  targets?: Record<string, number>;
}

/** One progress unit per glTF, independent of whether the host serves a
 * raw Blender file, a .gz or an already-expanded gzip response. */
async function download(url: string, report: (fraction: number) => void) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Model download failed ('+response.status+')');
  const size = Number(response.headers.get('Content-Length'));
  let data: ArrayBuffer;
  if (size && response.body && !response.headers.get('Content-Encoding')) {
    let bytes=0;
    const track = new TransformStream<Uint8Array,Uint8Array>({
      transform(chunk,controller) {
        bytes+=chunk.byteLength;
        report(Math.min(1,bytes/size));
        controller.enqueue(chunk);
      },
    });
    data = await new Response(response.body.pipeThrough(track)).arrayBuffer();
  } else data = await response.arrayBuffer();
  const magic = new Uint8Array(data,0,2);
  if (magic[0] === 0x1f && magic[1] === 0x8b) {
    const raw = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    data = await new Response(raw).arrayBuffer();
  }
  return data;
}

/** Named, pivot-local surfaces from Blender. The scene's layout is for
 * authoring, not for posing. The GPU buffers live for the entire session. */
async function models(url: string, report: (fraction: number)=>void) {
  const pieces = new Map<string, Piece>();
  let template: THREE.Group | undefined;
  if (typeof document !== 'undefined' || typeof self!=='undefined' && 'importScripts' in self) {
    const binary = await download(url,report);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene } = await loader.parseAsync(binary,'');
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o instanceof THREE.SkinnedMesh) template = scene;
      const { geometry, material } = o;
      if (pieces.has(o.name) || Array.isArray(material)) throw new Error('Duplicate mesh ' + o.name);
      pieces.set(o.name, { geometry, color: material.color.clone(), targets: o.morphTargetDictionary });
      material.dispose();
    });
    report(1);
  }
  const find = (name: string) => {
    const model = pieces.get(name);
    if (!model) throw new Error('Missing Blender mesh ' + name);
    return model;
  };
  return Object.assign(find, {
    rig() {
      if (!template) throw new Error('This model has no skeleton');
      return clone(template) as THREE.Group;
    },
    assembly(prefix:string) {
      const group = [...pieces.entries()].filter(([name]) => name.startsWith(prefix+'_'));
      if (!group.length) throw new Error('Missing Blender assembly '+prefix);
      return group.map(([name,piece])=>({ ...piece, finish:name.slice(prefix.length+1) }));
    },
  });
}

const meter = typeof document === 'undefined' ? null : document.querySelector<HTMLProgressElement>('#launch progress');
const counter = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('#launch output');
const files = { officers:crewFile, company:commandFile, pattern:uniformFile, kite:kiteFile, petrel:petrelFile, vehicles:ridesFile, guard:regencyFile, armoury:armouryFile, singer:whaleFile, hands:gloveFile, kin:kinFile, foundry:foundryFile };
const progress = Object.keys(files).map(() => 0);
function file(url:string, seat:number) {
  return models(url, fraction => {
    if (!meter) return;
    progress[seat]=fraction;
    meter.value=progress.reduce((total,f)=>total+f,0)/progress.length;
    if (counter) counter.textContent=Math.floor(100*meter.value)+'%';
  });
}

/** Start these together even when the bundler collapses the module graph. */
const entries = await Promise.all(Object.entries(files).map(async ([name, url], seat) =>
  [name, await file(url,seat)] as const));
type Collection = Record<keyof typeof files, Awaited<ReturnType<typeof models>>>;
export const { officers, company, pattern, kite, petrel, vehicles, guard, armoury, singer, hands, kin, foundry } = Object.fromEntries(entries) as Collection;
