import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import { paint } from './scenery.ts';

/** Soft occlusion under each boot, even outside the sun's shadow map. */
export function groundWalkers(s: FilmSet,actor?:THREE.Group,floor=0) {
  const feet=actor
    ? ['Ankle.R','Ankle.L'].map(name=>actor.getObjectByName(name)!)
    : s.scene.getObjectsByProperty('name','walking boot').concat(s.scene.getObjectsByProperty('name','Ankle'));
  const map = paint('Foot contact',96,96,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    g.addColorStop(0,'#fff');
    g.addColorStop(.34,'rgba(255,255,255,.74)');
    g.addColorStop(.61,'rgba(255,255,255,.36)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=g;
    c.fillRect(0,0,w,h);
  });
  const geo = new THREE.PlaneGeometry().rotateX(-Math.PI/2);
  const mat = new THREE.MeshBasicMaterial({map, color:'#081532', transparent:true, depthWrite:false, opacity:.8});
  const stamps = s.add(new THREE.InstancedMesh(geo,mat,feet.length*2));
  stamps.name='Boot shadows';
  stamps.frustumCulled=false;
  stamps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  s.own(geo); s.own(mat); s.own(stamps);
  const matrix=new THREE.Matrix4();
  const at=new THREE.Vector3();
  s.tick(()=>{
    feet.forEach((foot,i)=>{
      foot.updateWorldMatrix(true,false);
      const m = foot.matrixWorld.elements;
      const scale = Math.hypot(m[0],m[1],m[2]);
      const heel = foot.name.startsWith('Ankle') ? 5.5 : 4.5;
      at.set(2,-heel,0).applyMatrix4(foot.matrixWorld);
      const strength = 1-THREE.MathUtils.smoothstep((at.y-floor)/scale,0,9);
      matrix.makeScale(24*scale,.1,32*scale).setPosition(at.x,floor+.071,at.z);
      stamps.setMatrixAt(2*i,matrix);
      matrix.makeScale(13*scale*strength,.1,23*scale*strength).setPosition(at.x,floor+.075,at.z);
      stamps.setMatrixAt(2*i+1,matrix);
    });
    stamps.instanceMatrix.needsUpdate=true;
  });
}

/** Leave each impression at the heel plant used by the walking rig.
 * Precompute contact times so seeking the film never drags or loses tracks. */
export class Tracks {
  private readonly points: number[]=[];
  line(x: number, z: number, speed: number, size: number, stride: number, offset: number, spread: number) {
    const frequency = speed / (size*stride);
    for (const side of [-1,1]) {
      const start = offset + (side<0?.5:0);
      for (let cycle=Math.ceil(start-14*frequency);cycle<start+6.32*frequency;cycle++) {
        const t = (cycle-start)/frequency;
        this.points.push(x+side*spread*size, z-speed*t-(stride*.28+3)*size, size, t);
      }
    }
  }
  build(s:FilmSet) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,-1,1,0,-1,1,0,1,-1,0,1],3));
    geo.setIndex([0,2,1,2,0,3]);
    geo.setAttribute('plant',new THREE.InstancedBufferAttribute(new Float32Array(this.points),4));
    geo.instanceCount=this.points.length/4;
    const time={value:0};
    const mat = new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, uniforms:{time},
      vertexShader:`
        uniform float time;
        attribute vec4 plant;
        varying vec2 sole;
        varying float ink;
        void main(){
          sole=position.xz;
          float age=time-plant.w;
          ink=smoothstep(-.025,.064,age)*(1.-smoothstep(4.,14.,age));
          vec2 p=plant.xy+sole*vec2(6.7,11.6)*plant.z;
          gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.053,p.y,1.);
        }`,
      fragmentShader:`
        varying vec2 sole;
        varying float ink;
        void main(){
          float heel=smoothstep(.12,.55,sole.y);
          float edge=length(max(abs(sole)-vec2(.43-.091*heel,.56),vec2(0.)));
          float tread=smoothstep(.33,.75,cos(sole.y*21.5));
          float mark=(1.-smoothstep(.17,.38,edge))*(.61-.19*tread);
          vec3 color=mix(vec3(.021,.056,.12),vec3(.67,.82,.94),smoothstep(.16,.33,edge)*max(0.,sole.y));
          gl_FragColor=vec4(color,mark*ink);
        }`,
    });
    const mesh=s.add(new THREE.Mesh(geo,mat));
    mesh.name='Snow tracks';
    mesh.frustumCulled=false;
    mesh.renderOrder=-2;
    s.own(geo);
    s.tick(({t})=>{time.value=t;});
  }
}
