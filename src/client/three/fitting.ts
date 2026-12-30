/** A single painted surface for a hand at conversational distance.
 * The fingers can hold a prop, give way, or settle individually. */
import * as THREE from 'three';
import { hands } from './models.ts';
import { TOOTH } from './illustration.ts';
import { at, vec } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import type { FilmSet } from './stages.ts';
import { cel, rimLight, type V3 } from './toon.ts';

export type HandFabric='knit'|'leather'|'regency'|'flight';
const wool=/*glsl*/`
  // A narrow stripe of two-colour knitting and small seed stitches.
  vec2 stitch=vec2(p.x*3.82,p.z*4.18);
  float cut=1.-smoothstep(.31,.88,max(fwidth(stitch.x),fwidth(stitch.y)));
  float zig=abs(fract(stitch.y)-.5);
  float fibre=abs(fract(stitch.x-.734*zig)-.5);
  float row=abs(fract(p.z*.575)-.5);
  float dye=abs(p.x-3.84)+row*1.57;
  float cross=band(dye-.862,.176);
  float border=band(abs(p.x-3.84)-1.38,.137);
  float flecks=band(abs(p.x-3.84)-1.804,.091)*band(row-.49,.178);
  paint=mix(paint,vec3(.214,.017,.063),min(1.,border+cross+flecks)*.96);
  paint=mix(paint,vec3(1.,.861,.534),band(dye,.413));
  paint*=1.-cut*(.18*smoothstep(.22,.445,zig)+.22*smoothstep(.27,.511,fibre));
`;
const piping=/*glsl*/`
  // Three raised cords converge at the gauntlet.
  float sep=.586+.32*smoothstep(1.,5.6,p.x);
  float braid=min(abs(abs(p.z)-sep*1.5),abs(p.z));
  float back=smoothstep(.46,1.,p.y);
  float lance=band(braid,.099)*smoothstep(1.,3.2,p.x)*(1.-smoothstep(5.49,6.63,p.x));
  paint*=1.-.54*back*band(braid,.175)*smoothstep(1.,2.,p.x)*(1.-smoothstep(5.31,6.87,p.x));
  paint=mix(paint,uThread,lance*back*.74);
  float size=abs(p.x-2.85)*.83+abs(p.z);
  float bridge=band(p.x-2.54,1.05)*smoothstep(-.7,.8,p.y);
  float boss=soft(1.22,size)*back;
  paint=mix(paint,vec3(.332,.022,.058),max(bridge*.88,boss));
  paint=mix(paint,uThread,band(size-1.09,.21)*back);
  paint+=vec3(.614,.248,.064)*boss*step(0.,p.z)*soft(.75,size);
  paint+=vec3(.85,.794,.361)*soft(.297,size)*back;
`;
const edge=/*glsl*/`
  varying vec3 vRest;
  varying vec3 vMark;
  varying vec3 vGlove;
`;
const shadow=/*glsl*/`
  // A narrow occlusion band where light cannot get between the two
  // gloves. Use the live distal joints so it stays on the touch.
  vec3 d0=vGlove-uPads[0], d1=vGlove-uPads[1];
  vec3 d2=vGlove-uPads[2], d3=vGlove-uPads[3];
  float r=min(min(dot(d0,d0),dot(d1,d1)),min(dot(d2,d2),dot(d3,d3)));
  paint*=mix(vec3(.47,.37,.53),vec3(1.),smoothstep(1.24,14.6,r));
`;
const seams=/*glsl*/`
  float pin=abs(p.z*.93+.07);
  float stripe=min(pin,abs(pin-1.31));
  float lengthwise=smoothstep(1.,3.71,p.x)*(1.-smoothstep(5.11,6.23,p.x));
  float row=band(stripe,.047)*lengthwise*smoothstep(.71,1.,p.y);
  paint=mix(paint,uThread,row*.89);
  paint+=vec3(.164,.18,.19)*band(stripe-.081,.031)*lengthwise*smoothstep(.73,1.,p.y);
`;
function fabric(kind:HandFabric,colour:string,pads:THREE.Vector3[],night:{value:number}){
  const mat=new THREE.MeshToonMaterial({color:colour,vertexColors:true,gradientMap:cel});
  mat.customProgramCacheKey=()=>'glove-'+kind;
  mat.onBeforeCompile=s=>{
    s.uniforms.uRim=rimLight;
    s.uniforms.uNight=night;
    s.uniforms.uPads={value:pads};
    s.uniforms.uThread={value:new THREE.Color(kind==='regency'?'#ffca67':kind==='flight'?'#ad795d':'#f8c577')};
    s.vertexShader=s.vertexShader
      .replace('#include <project_vertex>','#include <project_vertex>\nvGlove=(modelMatrix*vec4(transformed,1.)).xyz;')
      .replace('#include <common>','#include <common>\n'+edge)
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position; vMark=color.rgb;');
    s.fragmentShader=s.fragmentShader
      .replace('#include <common>',`#include <common>
        ${edge}
        ${TOOTH}
        uniform vec3 uRim;
        uniform vec3 uThread;
        uniform float uNight;
        uniform vec3 uPads[4];
        float soft(float thresh,float n) {
          float a=min(.18,.73*fwidth(n))+.003;
          return 1.-smoothstep(thresh-a,thresh+a,n);
        }
        float band(float n,float h){return soft(h,abs(n));}
      `)
      .replace('#include <color_fragment>','')
      .replace('#include <opaque_fragment>',`
        vec3 p=vRest;
        vec3 paint=diffuseColor.rgb;
        ${kind==='knit'?wool:kind==='regency'?piping:kind==='flight'?seams:''}
        vec3 eye=normalize(vViewPosition);
        float grazing=1.-clamp(dot(normal,eye),0.,1.);
        vec3 bounced=clamp(outgoingLight/(diffuseColor.rgb+.008),vec3(.08),vec3(1.68));
        float cutLight=soft(.091,normal.y*.71-normal.x*.47+normal.z*.28);
        float seam=smoothstep(.456,.629,vMark.g);
        float fold=band(vMark.b-.436,.014)+.67*band(vMark.b-.727,.014);
        float piping=soft(.178,p.x)*smoothstep(-.5,.48,p.y);
        paint=mix(paint,uThread,piping*.26);
        paint*=mix(vec3(1.),vec3(.46,.346,.469),cutLight);
        paint*=mix(vec3(1.),bounced,.222)*vMark.r;
        paint*=1.-.436*seam-.31*fold*smoothstep(.231,.682,p.y);
        paint*=1.-.59*smoothstep(.71,.83,grazing);
        float shine=smoothstep(.63,.8,grazing)*smoothstep(-.31,.64,normal.y);
        paint+=uRim*(.31*shine+.117*band(normal.x+.43,.161)*step(.84,normal.y));
        ${kind==='flight'||kind==='regency'?shadow:''}
        paint*=mix(vec3(1.),vec3(.392,.47,.811),uNight);
        outgoingLight=paper(paint);
        #include <opaque_fragment>
      `);
  };
  return mat;
}

const X=vec(1,0,0),Y=vec(0,1,0),Z=vec(0,0,1);
const labels=['Index','Middle','Ring','Little'];
export function fitting(s:FilmSet,f:Figure3,side:'L'|'R',kind:HandFabric,colour:string,name:string){
  const g=gloveRig(f,side,kind,colour,name);
  s.scene.add(g.hand);
  s.own(g.skeleton);
  g.hand.scale.multiplyScalar(g.scale);
  return g;
}

/** Scene hands are aimed at world-space contacts. A duellist also
 * carries the same skeleton on the forearm during play. */
export function gloveRig(f:Figure3,side:'L'|'R',kind:HandFabric,colour:string,name:string){
  const hand=hands.rig();
  hand.name=name;
  hand.updateMatrixWorld(true);
  const glove=hand.getObjectByName('Glove') as THREE.SkinnedMesh;
  const pads=Array.from({length:4},()=>vec(1000,0,0));
  const material=fabric(kind,colour,pads,f.skin.night);
  glove.material=material;
  glove.boundingSphere=new THREE.Sphere(vec(4,0,0),13);
  glove.castShadow=true;
  const line=glove.clone(false);
  line.name='Seam';
  const ink=new THREE.MeshBasicMaterial({color:kind==='knit'?'#2c1423':'#130e1f',side:THREE.BackSide});
  ink.customProgramCacheKey=()=>'glove-line';
  ink.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed+=normal*.051;');
  };
  line.material=ink;
  line.bind(glove.skeleton,glove.bindMatrix);
  line.castShadow=false;
  glove.parent!.add(line);
  const scale=f.root.scale.x;
  const rotation=new THREE.Quaternion();
  const control=(name:string)=>{
    const bone=hand.getObjectByName(name)!;
    const rest=bone.quaternion.clone();
    const world=bone.getWorldQuaternion(new THREE.Quaternion());
    const inv=world.clone().invert();
    const x=X.clone().applyQuaternion(inv),y=Y.clone().applyQuaternion(inv),z=Z.clone().applyQuaternion(inv);
    return (roll:number,yaw:number,pitch:number)=>{
      bone.quaternion.copy(rest);
      if(roll)bone.quaternion.multiply(rotation.setFromAxisAngle(x,roll));
      if(yaw)bone.quaternion.multiply(rotation.setFromAxisAngle(y,yaw));
      if(pitch)bone.quaternion.multiply(rotation.setFromAxisAngle(z,pitch));
    };
  };
  const finger=(name:string)=>[control(name+'1'),control(name+'2'),control(name+'3')] as const;
  const fingers=labels.map(finger);
  const thumb=finger('Thumb'),sleeve=control('Sleeve');
  const cuff=hand.getObjectByName('Sleeve')!;
  const elbow=f.root.getObjectByName('Forearm.'+side)!;
  const axis=vec(0,0,0);
  const sign=side==='L'?1:-1;
  hand.scale.z=sign;

  function wrist(point:THREE.Vector3,yaw:number,pitch:number,roll:number,pole:V3) {
    f.reachFrom(side,point.clone(),at(f.root,...pole));
    hand.position.copy(f.cuff(side));
    hand.rotation.set(roll,yaw,pitch,'YZX');
    hand.userData.error=hand.position.distanceTo(point);
    join();
  }

  function join(weapon=false){
    // A gameplay hilt is fixed in forearm space. On a thrust the
    // gauntlet needs to enter the cuff at an angle. Extend the knitted
    // end under the rim without pulling any fingers off the weapon.
    if(weapon) {
      const y=elbow.worldToLocal(hand.getWorldPosition(axis)).y;
      axis.set(0,Math.max(y+3.84,-14.34),0);
      hand.worldToLocal(elbow.localToWorld(axis));
      cuff.scale.y=THREE.MathUtils.clamp(1+.83*(axis.length()/3.67-1),1,2.72);
    }else{
      cuff.scale.y=1;
      hand.worldToLocal(elbow.getWorldPosition(axis));
    }
    axis.negate().normalize();
    sleeve(0,Math.atan2(-axis.z,axis.x),Math.asin(THREE.MathUtils.clamp(axis.y,-1,1)));
  }

  function flex(i:number,fan:number,proximal:number,middle:number,distal:number,twist=0){
    const [a,b,c]=fingers[i]!;
    a(twist,fan,-proximal);
    b(0,0,-middle);
    c(0,0,-distal);
  }
  function oppose(roll:number,fan:number,bend:number,curl:number) {
    thumb[0](roll,fan,-bend);
    thumb[1](0,.34*curl,-.37*curl);
    thumb[2](0,.42*curl,-.18*curl);
  }
  function relax(curl:number,fan:number){
    for(let i=0;i<4;i++){
      const k=curl*(.86+.09*i);
      flex(i,(i-1.5)*.153*fan,.086+.43*k,.067+1.12*k,.04+.78*k,.029*(i-1.3));
    }
    oppose(.11+.79*curl,.34*(1-fan),.31*curl,.26+.7*curl);
  }
  function place(pos:THREE.Vector3,turn:number,pitch:number,curl:number,fan:number,pole:V3,roll=0) {
    wrist(pos,turn,pitch,roll,pole);
    relax(curl,fan);
  }
  const tips=['Thumb3','Index3','Middle3','Ring3'].map(name=>hand.getObjectByName(name)!);
  function shade(other:THREE.Object3D[]) {
    other.forEach((bone,i)=>bone.getWorldPosition(pads[i]!));
  }
  function dispose(){
    glove.skeleton.dispose();
    ink.dispose();
    material.dispose();
  }
  return {hand,wrist,flex,oppose,relax,place,scale,tips,shade,join,dispose,skeleton:glove.skeleton};
}
export type Glove=ReturnType<typeof fitting>;
