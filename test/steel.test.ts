import { readFileSync } from 'node:fs';
import { Group, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { PIER } from '../src/story/nightforge.ts';
import { clearance, fallAngle, settle, swordPose } from '../src/client/three/steel.ts';

// Test the vertices actually shipped. Like the runtime kit, use the mesh
// in local blade coordinates, ignoring the layout of Blender's showroom.
function vertices(prefix:string) {
  const file=readFileSync('src/client/art/regency.glb');
  const length=file.readUInt32LE(12);
  const glb=JSON.parse(file.toString('utf8',20,20+length));
  const points:Vector3[]=[];
  for(const node of glb.nodes){
    if(!node.name.startsWith(prefix+'_'))continue;
    for(const primitive of glb.meshes[node.mesh].primitives){
      const accessor=glb.accessors[primitive.attributes.POSITION];
      expect([accessor.type,accessor.componentType]).toEqual(['VEC3',5126]);
      const view=glb.bufferViews[accessor.bufferView];
      const offset=28+length+(view.byteOffset??0)+(accessor.byteOffset??0);
      for(let i=0;i<accessor.count;i++){
        const at=offset+i*(view.byteStride??12);
        points.push(new Vector3(file.readFloatLE(at),file.readFloatLE(at+4),file.readFloatLE(at+8)));
      }
    }
  }
  expect(points.length).toBeGreaterThan(500);
  return points;
}

function lowest(blade:Group,points:Vector3[]) {
  blade.updateMatrix();
  const m=blade.matrix.elements;
  let y=Infinity;
  for(const p of points)y=Math.min(y,m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13]);
  return y;
}

test('Vane releases a planted point, rocks over the bevel and comes to rest on the quay',()=>{
  const points=vertices('Drawn');
  const sword=new Group();
  // The curved tip is six units off the blade axis. Pick its lower
  // corner in world space and compare to the actual first contact.
  swordPose(sword,0);
  sword.updateMatrix();
  const height=(p:Vector3)=>p.clone().applyMatrix4(sword.matrix).y;
  const tip=points.reduce((a,b)=>height(a)<height(b)?a:b);
  const planted=tip.clone().applyMatrix4(sword.matrix);
  expect(tip.x).toBeCloseTo(78);
  const before=new Vector3();
  let floorError=0,step=0;
  for(let i=0;i<=300;i++) {
    const t=i/120;
    swordPose(sword,t);
    floorError=Math.max(floorError,Math.abs(lowest(sword,points)-.12));
    if(i>0)step=Math.max(step,before.distanceTo(sword.position));
    before.copy(sword.position);
    if(t<=PIER.loose+.28){
      const world=tip.clone().applyMatrix4(sword.matrix);
      expect(world.distanceTo(planted)).toBeLessThan(.003);
    }
  }
  expect(floorError).toBeLessThan(.003);
  expect(step).toBeLessThan(1.5);
  expect(fallAngle(PIER.steel)).toBeCloseTo(settle('Drawn'),8);
  expect(fallAngle(PIER.steel+.085)).toBeGreaterThan(settle('Drawn'));
  expect(fallAngle(PIER.steel+.17)).toBeCloseTo(settle('Drawn'),8);
  swordPose(sword,PIER.steel);
  expect(sword.position.distanceTo(before)).toBeCloseTo(2.9,5);
  swordPose(sword,PIER.steel+.38);
  expect(sword.position.distanceTo(before)).toBeLessThan(1e-6);
});

test('the shorter sword rests on its own hilt and edge',()=>{
  const points=vertices('Parrying');
  const blade=new Group();
  const angle=settle('Parrying');
  blade.position.y=clearance('Parrying',angle);
  blade.rotation.set(Math.PI/2,2.39,-angle,'YZX');
  for(const part of [points.filter(v=>v.x<20),points.filter(v=>v.x>60)])
    expect(Math.abs(lowest(blade,part)-.12)).toBeLessThan(.003);
});
