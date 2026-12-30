import * as THREE from 'three';
import type { WeaponKind } from '../../sim/items.ts';
import type { Stroke } from './fencing.ts';

export const swordEnds={twin:[65,-2.4,0],Drawn:[78,6,0],Parrying:[64,4,0]} as const;

const SAMPLES=28;
const STEPS=4;
const ROWS=(SAMPLES-1)*STEPS+1;
const row=()=>({p:new THREE.Vector3(),q:new THREE.Quaternion(),age:0});
const vertexShader=/* glsl */`
  varying vec2 vUV;
  void main(){
    vUV=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=/* glsl */`
  uniform vec3 uTint;
  varying vec2 vUV;
  void main(){
    float fade=1.-smoothstep(.04,1.,vUV.x);
    float d=vUV.y;
    float edge=.027+clamp(fwidth(d)*.6,0.,.08);
    float outer=1.-smoothstep(.0,edge,abs(d-.956));
    float arc=1.-smoothstep(.001,edge*.65,abs(d-.74-vUV.x*.12));
    float sheen=.32*pow(max(0.,d),2.)+.21*arc+.91*outer;
    vec3 tint=mix(uTint*.82,uTint*1.38+vec3(.58),outer);
    gl_FragColor=vec4(tint,fade*sheen);
    #include <colorspace_fragment>
  }`;

/** A tapered strip from the recent history of one cutting edge. Interpolate
 * the blade's rotation between samples so a fast sweep follows the arc
 * around the wrist. A straight line between tips would cut through the palm. */
export class BladeTrail {
  readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
  private readonly samples=Array.from({length:SAMPLES},row);
  private readonly pos=new THREE.BufferAttribute(new Float32Array(ROWS*6),3).setUsage(THREE.DynamicDrawUsage);
  private readonly uv=new THREE.BufferAttribute(new Float32Array(ROWS*4),2).setUsage(THREE.DynamicDrawUsage);
  private readonly inner=new THREE.Vector3();
  private readonly outer=new THREE.Vector3();
  private readonly point=new THREE.Vector3();
  private readonly at=new THREE.Vector3();
  private readonly rot=new THREE.Quaternion();
  private readonly local=new THREE.Matrix4();
  private readonly scale=new THREE.Vector3();
  private count=0;
  private life=.16;

  constructor(weapon:WeaponKind | keyof typeof swordEnds,color:string) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',this.pos);
    g.setAttribute('uv',this.uv);
    const index=[];
    for (let i=0;i<ROWS-1;i++) {
      const n=i*2;
      index.push(n,n+1,n+2,n+2,n+1,n+3);
    }
    g.setIndex(index);
    g.setDrawRange(0,0);
    const material=new THREE.ShaderMaterial({
      vertexShader,fragmentShader,uniforms:{uTint:{value:new THREE.Color(color)}},
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    });
    material.forceSinglePass=true;
    this.mesh=new THREE.Mesh(g,material);
    this.mesh.name='Edge light';
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=3;
    this.mesh.visible=false;
    switch(weapon){
      case 'twin': case 'Drawn': case 'Parrying':
        this.inner.set(13,-4,0);this.outer.fromArray(swordEnds[weapon]);break;
      case 'sabre': this.inner.set(14,-1,0);this.outer.set(67,6,0);break;
      case 'maul': this.inner.set(36,-10,0);this.outer.set(65,-14,0);break;
      case 'claws': this.inner.set(10,-1,0);this.outer.set(39,-3,0);break;
      case 'pike': this.inner.set(57,-4,0);this.outer.set(107,.4,0);break;
    }
  }

  update(actor:THREE.Group,tool:THREE.Group,s:Pick<Stroke,'heavy'|'tracing'>|null,dt:number) {
    if (dt>.18) {
      this.count=0;
      this.mesh.visible=false;
      return;
    }
    if (dt<=0) return;
    if (s?.tracing && this.count===0) this.life=s.heavy ? .211 : .157;
    for (let i=0;i<this.count;i++) this.samples[i]!.age+=dt;
    while (this.count && this.samples[this.count-1]!.age>this.life) this.count--;
    if (s?.tracing) {
      tool.updateWorldMatrix(true,false);
      this.local.copy(actor.matrixWorld).invert().multiply(tool.matrixWorld);
      const n=Math.min(this.count,SAMPLES-1);
      const sample=this.samples[n]!;
      if (!this.count || this.samples[0]!.age>=1/180) {
        sample.age=0;
        for (let i=n;i>0;i--) this.samples[i]=this.samples[i-1]!;
        this.count=n+1;
        this.samples[0]=sample;
      }
      const h=this.samples[0]!;
      this.local.decompose(h.p,h.q,this.scale);
    }
    this.mesh.visible=this.count>1;
    if (!this.mesh.visible) return;
    let rowIndex=0;
    for (let i=0;i<this.count-1;i++) {
      const a=this.samples[i]!,b=this.samples[i+1]!;
      for(let k=i?1:0;k<=STEPS;k++) {
        const t=k/STEPS;
        const age=THREE.MathUtils.lerp(a.age,b.age,t)/this.life;
        this.at.lerpVectors(a.p,b.p,t);
        this.rot.slerpQuaternions(a.q,b.q,t);
        const base=rowIndex*2;
        this.point.lerpVectors(this.inner,this.outer,age*age*.87).applyQuaternion(this.rot).add(this.at);
        this.pos.setXYZ(base,this.point.x,this.point.y,this.point.z);
        this.point.copy(this.outer).applyQuaternion(this.rot).add(this.at);
        this.pos.setXYZ(base+1,this.point.x,this.point.y,this.point.z);
        this.uv.setXY(base,age,0);
        this.uv.setXY(base+1,age,1);
        rowIndex++;
      }
    }
    this.pos.needsUpdate=this.uv.needsUpdate=true;
    this.mesh.geometry.setDrawRange(0,(rowIndex-1)*6);
  }
  dispose(){
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
