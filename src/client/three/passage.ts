import * as THREE from 'three';
import { RUST } from './planets.ts';
import { NOISE } from './heavens.ts';
import { GRID, planetGrid } from './planetGrid.ts';
import type { FilmSet } from './stages.ts';
import { dice, type V3 } from './toon.ts';

/** A world-space aperture. The portal itself writes depth so the capsule,
 * hull, exhaust and tracers each cross the boundary at their own position.
 * The ray for the far sky changes with camera position. */
const view = /* glsl */ `
  varying vec2 coord;
  varying vec3 ray;
  void main() {
    vec4 p = modelMatrix * vec4(position,1.);
    coord = position.xy;
    ray = (p.xyz - cameraPosition) * mat3(modelMatrix);
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;
const THREADS = /* glsl */ `
  varying vec2 coord;
  varying vec3 ray;
  uniform float time;
  uniform float collapse;
  float filament(float d,float w){
    float px=max(.0003,fwidth(d));
    return (1.-smoothstep(w-px,w+px,abs(d)))*min(1.,1.85*w/px);
  }
  float profile(vec2 n,float t) {
    return 1.+.016*sin(12.*n.x+6.*n.y+t*2.3)+.009*sin(17.*n.y-2.*n.x-t*1.65)
      +collapse*(.033*sin(11.*n.y+t*3.4)+.042*cos(6.*n.x+4.*n.y-t*4.));
  }`;

const windowShader=/* glsl */ `
  ${THREADS}
  ${NOISE}
  ${RUST}
  uniform bool returning;
  vec3 mars(vec2 v, vec3 stars) {
    vec2 q=(v-vec2(.128,-.068))/.686;
    float r=length(q);
    float feather=max(.002,fwidth(r));
    float z=sqrt(max(0.,1.-r*r));
    vec3 p=vec3(q,z);
    vec3 n=normalize(p);
    float side=dot(n,normalize(vec3(-.49,.72,.31)));
    float day=smoothstep(-.115,.35,side);
    float rim=pow(1.-z,3.);
    p.xy=mat2(.955,-.296,.296,.955)*p.xy;
    float t=.16+.011*time;
    p.xz=mat2(cos(t),sin(t),-sin(t),cos(t))*p.xz;
    vec3 land=surface(p,day,z);
    vec3 sun=land*vec3(1.22,1.09,.92)*(.5+max(0.,side));
    vec3 night=vec3(.016,.009,.033)+land*vec3(.18,.2,.24);
    vec3 c=mix(night,sun,day);
    c+=rim*vec3(1.73,.62,.29)*(.11+day);
    stars+=vec3(.76,.13,.029)*exp(-abs(r-1.)*16.)*(day+.16);
    return mix(c,stars,smoothstep(1.-feather,1.+feather,r));
  }
  vec3 rings(vec2 v,vec3 stars){
    vec2 q=mat2(.949,-.315,.315,.949)*(v-vec2(-.11,.035));
    float r=length(q);
    vec3 n=normalize(vec3(q/.54,sqrt(max(0.,1.-r*r/.2916))));
    float gas=fbm(n*vec3(3.,24.,2.));
    vec3 c=mix(vec3(.37,.086,.056),vec3(1.16,.69,.36),gas);
    c*=.18+smoothstep(-.03,.67,dot(n,vec3(.73,.51,.23)));
    float ring=length(q*vec2(1.,5.6));
    float ice=(smoothstep(.64,.67,ring)-smoothstep(.94,.98,ring))*(.63+.24*sin(124.*ring));
    ice*=1.-smoothstep(.806,.816,ring)+smoothstep(.83,.842,ring);
    vec3 planet=mix(c,stars,smoothstep(.533,.549,r));
    return mix(planet,vec3(1.3,.86,.51),ice*max(smoothstep(.53,.54,r),step(q.y,0.)));
  }
  void main(){
    float r=length(coord);
    vec2 n=coord/max(.00001,r);
    float d=profile(n,time)-r;
    vec2 v=coord+.138*normalize(ray).xy;
    v+=n*(.015+.037*collapse)*sin(35.*d+time*4.3)*exp(-abs(d)*9.);
    vec3 seed=vec3(v*2.4,time*.027);
    vec3 space=mix(vec3(.002,.004,.021),vec3(.033,.085,.139),fbm(seed));
    vec2 lattice=v*65.;
    float star=hash3(vec3(floor(lattice),1.));
    space+=.72*smoothstep(.988,1.,star)*(1.-smoothstep(.02,.42,length(fract(lattice)-.5)));
    vec3 world=returning?rings(v,space):mars(v,space);
    world+=vec3(.015,.117,.176)*pow(r,4.);
    world+=vec3(.23,1.13,.97)*exp(-abs(d)*64.);
    if(d<0.)discard;
    gl_FragColor=vec4(world,1.);
  }`;

// Many nearly tangent lines, with bright knots moving in opposite directions.
// These ride the opening in 3D, outside the flat cut through space.
const corona=/* glsl */ `
  ${THREADS}
  void main(){
    float r=length(coord);
    vec2 n=coord/max(.0001,r);
    float h=profile(n,time), d=r-h;
    float theta=atan(n.y,n.x);
    vec3 teal=vec3(.109,.85,1.);
    vec3 gold=vec3(1.,.53,.19);
    float pitch=sin(5.*theta+2.8*time);
    float twist=sin(7.*theta-4.2*time);
    vec3 glow=teal*(.18+.07*twist)*exp(-abs(d)*11.);
    glow+=vec3(.51,1.,.87)*(.29+.14*pitch)*exp(-abs(d)*42.);
    for(int i=0;i<7;i++){
      float index=float(i);
      float side=mod(index,2.)*2.-1.;
      float orbit=side*theta+time*(.62+index*.04)+index*1.2;
      float track=d-.012*index-(.024+.005*index)*sin(orbit*3.)-.027*twist;
      float knot=pow(.5+.5*sin(orbit*4.),8.);
      vec3 color=mix(teal,gold,step(3.5,index));
      glow+=color*filament(track,.0031+.004*knot)*(.47+1.72*knot);
    }
    float jets=pow(.5+.5*cos(theta*64.+24.*d+time*1.8),5.);
    glow+=teal*jets*exp(-abs(d)*10.)*(.14+collapse*.27);
    gl_FragColor=vec4(glow,1.);
  }`;

export function passage(s:FilmSet,at:V3,normal:V3,radius:number,returning=false){
  const gate=s.add(new THREE.Group(),...at);
  gate.name=returning?'Saturn through the passage':'Mars through the passage';
  gate.lookAt(new THREE.Vector3(...at).add(new THREE.Vector3(...normal)));
  const uGrid={value:planetGrid()}, time={value:0}, collapse={value:0};
  const uniforms={uGrid,time,collapse,returning:{value:returning}};
  const shape=new THREE.PlaneGeometry(2.79,2.79);
  s.own(shape);
  for (const aura of [false,true]) {
    const material = new THREE.ShaderMaterial({
      uniforms, defines:{PLANET_GRID:GRID}, vertexShader:view, fragmentShader:aura?corona:windowShader,
      side:THREE.DoubleSide, transparent:aura, depthWrite:!aura,
      blending:aura?THREE.AdditiveBlending:THREE.NormalBlending,
    });
    material.forceSinglePass=true;
    const plane=new THREE.Mesh(shape,material);
    if(aura)plane.position.z=.004;
    gate.add(plane);
  }
  const rng=dice(48);
  const count=300;
  const seeds=new Float32Array(count*3);
  for (let i=0;i<seeds.length;i++) seeds[i]=rng();
  const dust=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(seeds,3));
  s.own(dust);
  const motes=new THREE.Points(dust,new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float time,collapse;
      varying vec3 pigment;
      void main(){
        float t=fract(position.z+time*(.24+.29*position.y));
        float a=position.x*6.2831853+time*(.28+position.y*.26);
        float r=1.+t*t*(.31+position.y*.22);
        vec3 p=vec3(cos(a)*r,sin(a)*r,.45*t*sin(position.y*19.));
        pigment=mix(vec3(.08,1.2,1.45),vec3(2.,.92,.21),step(.71,position.y))*sin(t*3.14159);
        gl_PointSize=1.+position.y*3.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 pigment;
      void main(){gl_FragColor=vec4(pigment*(1.-smoothstep(.11,.5,length(gl_PointCoord-.5))),1.);}`,
  }));
  motes.frustumCulled=false;
  gate.add(motes);
  return (t:number, size:number, tension=0)=>{
    time.value=t;
    collapse.value=tension;
    gate.visible=size>.0001;
    gate.scale.setScalar(Math.max(.001,size)*radius);
  };
}

/** A hull on the far side can otherwise peek out beyond the curved rim.
 * Test real world positions for the armour, ink, lamps and exhaust alike. */
export function crossBoundary(ship:THREE.Group, at:V3, direction:THREE.Vector3) {
  const plane=new THREE.Vector4(...direction.toArray(),-direction.dot(new THREE.Vector3(...at)));
  const surfaces=new Set<THREE.Material>();
  ship.traverse(o=>{
    if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) surfaces.add(o.material);
  });
  for (const surface of surfaces) {
    const compile=surface.onBeforeCompile;
    const key=surface.customProgramCacheKey();
    surface.customProgramCacheKey=()=>key+'-passage';
    surface.onBeforeCompile=(program,renderer)=>{
      compile.call(surface,program,renderer);
      program.uniforms.boundary={value:plane};
      const main=/void\s+main\s*\(\s*\)\s*\{/;
      program.vertexShader='uniform vec4 boundary; varying float distanceToGate;\n'+program.vertexShader.replace(main,
        '$&\n distanceToGate=dot(boundary,modelMatrix*vec4(position,1.));');
      program.fragmentShader='varying float distanceToGate;\n'+program.fragmentShader.replace(main,
        '$&\n if(distanceToGate > 0.) discard;').replace('#include <opaque_fragment>',`
          outgoingLight+=vec3(.48,2.43,2.15)*exp(distanceToGate*.18);
          #include <opaque_fragment>`);
    };
  }
}
