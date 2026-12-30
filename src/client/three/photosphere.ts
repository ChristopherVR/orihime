import * as THREE from 'three';
import { FIELD, NOISE } from './heavens.ts';
import { cosmos, WORLD_VERTEX } from './orbit.ts';
import type { FilmSet } from './stages.ts';
import { dice } from './toon.ts';

const BURN = /* glsl */ `
  varying vec3 vP, vN, vEye;
  uniform float time, dim;
  ${NOISE}
  void main(){
    vec3 p=normalize(vP);
    float facing=max(0.,dot(normalize(vN),normalize(vEye)));
    vec3 wind=p*14.+vec3(time*.097,0.,0.);
    float g=fbm(wind);
    vec3 curls=vec3(g,fbm(wind*.9+3.1),g*g-.3);
    vec3 q=wind*2.6+3.4*curls;
    float core=fbm(q-vec3(.126*time,.078*time,0.));
    float grain=noise(q*7.);
    float v=.53*g+.58*core+.19*(grain-.42);
    float streams=pow(1.-abs(fbm(2.*q+core*4.6+time*.08)*2.-1.),6.);
    float rim=exp(-facing*10.);
    vec3 col=mix(vec3(.076,.002,.02),vec3(.76,.03,.004),smoothstep(.35,.6,v));
    col=mix(col,vec3(1.74,.32,.016),smoothstep(.59,.78,v));
    col+=vec3(1.27,.28,.028)*streams*smoothstep(.21,.87,v);
    col+=vec3(3.,1.05,.23)*rim;
    gl_FragColor=vec4(col*dim,1.);
  }`;

const PLASMA = /* glsl */ `
  varying vec3 vP,vN,vEye;
  uniform float time,dim;
  ${NOISE}
  void main(){
    vec3 n=normalize(vP);
    float d=abs(dot(normalize(vN),normalize(vEye)));
    float height=1.34*sqrt(max(.0,1.-d*d))-1.;
    // Wind emerges radially from active regions on the photosphere.
    vec2 polar=normalize(n.xy+vec2(.00001));
    float a=atan(polar.x,polar.y);
    vec3 p=vec3(a*22.+height*11.*sin(22.*a+time*.33),height*23.-time*.38,3.17);
    float curl=fbm(p*.48+time*.092);
    float f=fbm(p*vec3(3.1,.49,1.)+curl*3.8);
    float wave=noise(vec3(a*475.+14.*curl+4.*f,p.y,1.));
    float c=.63*f+.36*curl+.26*wave;
    float hot=exp(-max(.0,height)*max(7.,mix(23.,193.,1.-c)));
    float soft=exp(-abs(height)*11.);
    float rope=pow(max(.01,c),3.5)*exp(-max(.0,height)*17.);
    vec3 light=vec3(1.,.11,.024)*(.13*soft+rope*.51);
    light+=vec3(1.93,.53,.058)*hot*(.64+c)+vec3(.94,.79,.34)*smoothstep(.53,1.,hot);
    gl_FragColor=vec4(light*dim*smoothstep(0.,.11,d),1.);
  }`;

// The geometry follows a magnetic arch between two footpoints on the sphere.
// Each strand has its own length, twist and outward speed, all on the film clock.
const ARC = /* glsl */ `
  attribute vec4 loop;
  attribute vec3 strand;
  varying vec2 coord;
  varying float alpha, phase;
  uniform float time;
  ${FIELD}
  void main(){
    float u=uv.x;
    float a=u*3.14159265;
    float h=sin(a);
    float seed=strand.y;
    float tick=seed+time*strand.z;
    float angle=loop.x+loop.y*cos(a)+h*loop.z*(.27*sin(2.*a+time*.49)+.29*strand.x);
    float z=loop.w+h*.054*sin(3.*a+tick);
    float radius=1.+h*loop.z*(.83+.12*sin(tick*.52)+.048*sin(4.*a+tick));
    float twist=a*3.6+seed-time*.52;
    vec3 p=vec3(angle*42.,radius*35.,time*.16);
    float turbulence=fbm(p+vec3(time*.3,0.,.22))-.5;
    float width=.003+.016*abs(strand.x)+.0036*sin(tick+a);
    float w=(uv.y-.5)*width;
    float drift=loop.z*.105*h*sin(twist)+.038*turbulence;
    angle+=w*cos(a)+.027*turbulence+drift;
    radius+=w*h+drift*.69+.008*(noise(4.*p)-.5);
    vec3 dir=vec3(sin(angle)*cos(z),cos(angle)*cos(z),sin(z));
    vec3 pos=dir*radius;
    coord=uv;
    phase=seed;
    alpha=(.65+.35*sin(a*5.+tick*2.6))*(1.12-.68*h);
    vec4 eye=modelViewMatrix[3];
    vec3 local=mat3(modelViewMatrix)*pos;
    eye.xyz+=vec3(local.xy,local.z*.24);
    gl_Position=projectionMatrix*eye;
    gl_Position.z=gl_Position.w*(.99977+.0002*clamp(-eye.z/20000.,0.,1.));
  }`;
const FILAMENT = /* glsl */ `
  uniform float dim,time;
  varying vec2 coord;
  varying float alpha,phase;
  ${NOISE}
  void main(){
    vec3 p=vec3(coord*vec2(25.,3.),phase)+vec3(time*.79,0.,time*.16);
    float flow=fbm(p);
    float y=coord.y-.5+.39*(flow-.5);
    float plume=noise(p*vec3(1.48,3.,6.));
    float c=exp(-22.*y*y)*alpha*flow*plume*(.46+.54*plume);
    vec3 col=mix(vec3(.69,.034,.011),vec3(1.76,.56,.089),smoothstep(.32,.87,flow));
    gl_FragColor=vec4(col*dim*c,1.);
  }`;

function arches(mirror: number) {
  const base = new THREE.PlaneGeometry(1, 1, 138, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.getAttribute('position'));
  geo.setAttribute('uv', base.getAttribute('uv'));
  const loops = [],
    fiber = [];
  const d = dice(149);
  for (let i = 0; i < 22; i++) {
    const angle = mirror * (i === 0 ? 0.152 : i === 1 ? 0.397 : d() * 0.99 - 0.18);
    const size = i === 0 ? 0.142 : i === 1 ? 0.074 : 0.012 + d() ** 2 * 0.065;
    const z = 0.29 + (d() - 0.5) * 0.25;
    const count = i < 2 ? 146 : 20;
    for (let j = 0; j < count; j++) {
      const diff = d() - 0.5;
      loops.push(angle + diff * size * 0.23, (0.73 + 0.26 * d()) * size, (0.85 + 0.58 * d()) * size, z + diff * 0.17);
      fiber.push(d() * 2 - 1, d() * 6.28, 0.46 + d() * 0.32);
    }
  }
  geo.setAttribute('loop', new THREE.InstancedBufferAttribute(new Float32Array(loops), 4));
  geo.setAttribute('strand', new THREE.InstancedBufferAttribute(new Float32Array(fiber), 3));
  geo.instanceCount = loops.length / 4;
  return geo;
}

export function photosphere(s: FilmSet, exposure: number, flip: boolean, scale: number) {
  const sky = cosmos(s, 'fire');
  const sun = new THREE.Group();
  const options = { time: sky.time, dim: { value: exposure } };
  const surface = new THREE.Mesh(
    new THREE.SphereGeometry(1, 164, 120),
    new THREE.ShaderMaterial({
      uniforms: options,
      vertexShader: WORLD_VERTEX,
      fragmentShader: BURN,
    }),
  );
  const light = { uniforms: options, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const gas = new THREE.Mesh(
    new THREE.SphereGeometry(1.34, 136, 96),
    new THREE.ShaderMaterial({
      ...light,
      vertexShader: WORLD_VERTEX,
      fragmentShader: PLASMA,
      side: THREE.BackSide,
    }),
  );
  const loops = new THREE.Mesh(
    arches(flip ? -1 : 1),
    new THREE.ShaderMaterial({
      ...light,
      vertexShader: ARC,
      fragmentShader: FILAMENT,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    }),
  );
  for (const part of [surface, gas, loops]) part.frustumCulled = false;
  gas.renderOrder = -201;
  loops.renderOrder = -200;
  sun.add(surface, gas, loops);
  sun.name = 'Sun and magnetic prominences';
  const r = 1.64 * scale;
  sky.body(sun, { x: flip ? 1.025 : -0.025, y: 0.623 + r, r, open: 0, tilt: 0 });
}
