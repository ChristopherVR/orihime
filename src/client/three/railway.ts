/** Melas Chasma, the two sides of the valley moving independently of
 * the train. Car lengths, footrests and joints come from the simulation. */
import * as THREE from 'three';
import { RAIL } from '../../sim/passage.ts';
import type { FilmSet } from './stages.ts';
import { dice, type Kit, type V3 } from './toon.ts';
import { brass, front, ink, lamp, navy } from './lastWatch.ts';

const {PI,sin}=Math;
const rose='#b93630', gold='#f5b95a', chalk='#e6c193', rust='#682f36';
const sea='#82efe9', engine='#24455b';
const offset=(x:number,loop:number)=>((x%loop)+loop)%loop;
const day=/* glsl */`
varying vec3 v;
void main() {
  v=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const haze=/* glsl */`
varying vec3 v;
uniform float t;
float h(vec2 p) {
  return fract(52.982 * fract(dot(floor(p),vec2(.06711056,.00583715))));
}
float blur(vec2 a){
  vec2 f=smoothstep(vec2(0.),vec2(1.),fract(a));
  return mix(mix(h(a),h(a+vec2(1,0)),f.x),mix(h(a+vec2(0,1)),h(a+vec2(1,1)),f.x),f.y);
}
void main(){
  vec3 d=normalize(v);
  vec3 sun=normalize(vec3(-.412,.164,-1.));
  float w=clamp(dot(d,sun),0.,1.);
  float r=distance(d,sun);
  vec3 sky=mix(vec3(1.,.49,.224),vec3(.49,.127,.203),smoothstep(-.03,.293,d.y));
  sky=mix(sky,vec3(.05,.023,.133),smoothstep(.135,.49,d.y));
  sky=mix(sky,vec3(.07,.034,.092),smoothstep(.05,.58,-d.y));
  vec2 q=vec2(d.x+d.z*.084+t*.009,d.y+.014*d.x)*vec2(10.,127.);
  float n=blur(q)*.53+blur(q*2.3)*.33+blur(q*5.8)*.14;
  sky+=vec3(.44,.189,.078)*smoothstep(.555,.615,n)*(1.-smoothstep(.25,.54,d.y));
  sky+=vec3(.67,.414,.194)*pow(w,62.);
  sky+=vec3(2.1,1.6,.84)*(1.-smoothstep(.057,.058,r));
  sky+=vec3(.13,.074,.042)*pow(1.-abs(sin(25.*r)),12.)*pow(w,6.);
  sky+=.011*(h(gl_FragCoord.xy)-.5);
  gl_FragColor=vec4(sky,1.);
}`;

/** Angular sandstone walls with folded strata and scree. Use a single
 * indexed rock face for each depth, a little lighter through the dust. */
function escarpment(s:FilmSet, depth:number,base:number,top:number,key:string,light:string,seed:number,pace:number){
  const rnd=dice(seed);
  const vertices:number[]=[], colors:number[]=[], index:number[]=[];
  const n=162, stride=140, levels=[0,.5,.66,.72,.81,.84,.94,1];
  let x=0, summit=0;
  const body=new THREE.Color(key),edge=new THREE.Color(light);
  for(let i=0;i<n;i++){
    const old=summit;
    if(i%3===0)summit=(.23+rnd()*.81)*(top-base);
    else summit+=rnd()*35-18;
    const steep=Math.abs(summit-old)>80;
    x+=steep?40+45*rnd():stride*(.62+rnd());
    const z=-depth+stride*rnd();
    const k=rnd();
    for(let j=0;j<levels.length;j++){
      const hill=levels[j]!;
      const pale=[0,.13,.17,.23,.26,.19,.34,.42][j]!;
      const c=body.clone().lerp(edge,Math.min(1,pale+(steep?.37:.075)*k));
      vertices.push(x-9400+hill*42+rnd()*21,base+summit*hill,z-hill*275+rnd()*31);
      colors.push(c.r,c.g,c.b);
      if(i&&j){
        const p=i*levels.length+j;
        index.push(p,p-1,p-1-levels.length,p-1-levels.length,p-levels.length,p);
      }
    }
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geom.setIndex(index);
  s.own(geom);
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false});
  const faces=Array.from({length:2},()=>s.add(new THREE.Mesh(geom,mat)));
  s.tick(({t})=>{
    const k=offset(t*pace,x-300);
    faces[0]!.position.x=-k;
    faces[1]!.position.x=x-300-k;
  });
}

export function valley(s:FilmSet,moving=true) {
  const time={value:0};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(13500,44,32),new THREE.ShaderMaterial({
    vertexShader:day,fragmentShader:haze,uniforms:{t:time},side:THREE.BackSide,depthWrite:false,
  }));
  s.add(sky);
  sky.renderOrder=-50;
  s.own(sky.geometry);
  const speed=moving?1:0;
  s.light('#ffd29c',2.13,'#cbb4d7','#985746',1.19,[-.86,.43,.67],
    {shade:'#31184e',warm:'#ffb871',rim:'#ffab5e',reach:600});
  s.gate=1.78;
  s.para=.29;
  s.tick(({t})=>{time.value=t;});
  escarpment(s,5860,-2700,464,'#a34450','#ff995f',92,179*speed);
  escarpment(s,3680,-2130,394,'#722f4c','#e4664d',98,327*speed);
  escarpment(s,1950,-1570,203,'#371939','#da5d46',501,535*speed);
  // A disused mining pipeline beyond the gorge. Keep its base above
  // the distant horizon but silhouetted against the afternoon glow.
  const relay=Array.from({length:8},(_,i)=>{
    const tower=s.make('Melas receiver '+(i%2),k=>{
      const tall=i%2?430:670;
      k.tube(164,48,1760,'#442036',{at:[0,-1270,0],n:7});
      k.box(180,66,152,'#722639',{at:[0,-409,0],r:0});
      k.box(52,tall,48,rust,{at:[0,tall*.5-363,0],r:0});
      for(const f of [-1,1]){
        k.limb([f*71,-387,0],[f*12,tall-331,0],6,4,'#371830',{n:5});
        k.box(12,tall*.72,18,'#4e1c35',{at:[f*39,tall*.36-390,0],r:0});
      }
      for(let a=0;a<6;a++)k.box(100,4,90,brass,{at:[0,tall-a*17-374,0],r:0});
      k.tube(9,4,178,ink,{at:[0,tall-310,0],n:7});
      k.box(7,14,7,'#ffd08a',{at:[0,tall-221,0],glow:2});
      k.box(1590,44,55,'#422336',{at:[792,-332,0],r:0});
      k.box(1590,5,68,gold,{at:[792,-309,0],r:0});
    });
    tower.position.z=-1285;
    return tower;
  });
  s.tick(({t})=>relay.forEach((a,i)=>a.position.x=offset(1580*i-672*speed*t,12640)-5080));
  s.drift(480,[5500,715,670],3.7,'#ffdab1',[-64-518*speed,18,7],104);
}

function carriage(k:Kit,l:number,head:boolean) {
  const a=l/2;
  k.loft([[-a+5,75,-197,-16],[-a+23,92,-208,-7,3],[a-66,92,-208,-7,3],[a-7,75,-189,-13]],chalk);
  k.box(l-12,22,158,navy,{at:[0,-19,0],r:4});
  k.box(l,8,144,'#a17362',{at:[0,-4,0],r:1});
  k.box(l-8,3,11,gold,{at:[0,-1.51,64],mirror:true,r:0});
  k.box(l-4,6,6,'#ffe1b0',{at:[0,-4,72],mirror:true,glow:1.04,r:0});
  k.box(l-18,80,191,engine,{at:[0,-95,0],r:5});
  k.box(l-8,25,184,rose,{at:[0,-145,0],r:3});
  k.box(l-3,9,186,gold,{at:[0,-161,0],r:1});
  k.box(l-46,28,145,ink,{at:[0,-200,0],r:1});
  const windows=Math.floor((l-70)/69);
  for(let i=0;i<windows;i++){
    const x=(i-(windows-1)*.5)*69;
    // Warm school carriages. The dark silhouettes remain inside the
    // glass when the outside light catches its top edge.
    k.box(57,58,9,navy,{at:[x,-96,95],mirror:true,r:4});
    k.box(50,49,1.9,lamp,{at:[x,-96,100],glow:1.21,r:.78,mirror:true});
    for(const j of [-1,1]){
      const y=i%3===0&&j===1?-99:-108;
      const cx=x+j*(11+2*sin(i));
      k.ball(5.86,6.63,1.1,bronzeGlass,{at:[cx,y,101],bare:true,mirror:true,n:10});
      k.ball(6.1,4.2,1,bronzeGlass,{at:[cx,y+2.6,101.07],rot:[0,0,.37*j],bare:true,mirror:true,n:9});
      k.ball(8.4,6.7,1,bronzeGlass,{at:[cx,-117.1,101.01],bare:true,mirror:true,n:8});
      k.box(5.2,14,.4,bronzeGlass,{at:[cx,y-7,101.13],r:0,bare:true,mirror:true});
      if(i%3===0&&j===1){
        k.box(12,13,1,bronzeGlass,{at:[cx,-114,101.33],r:.44,bare:true,mirror:true});
        k.limb([cx-3,-113,101.64],[cx-9,-106,101.66],1.64,1.3,bronzeGlass,{n:5,bare:true,mirror:true});
        k.limb([cx-9,-106,101.66],[cx-11,-97,101.66],1.3,1.1,bronzeGlass,{n:5,bare:true,mirror:true});
        k.ball(2.13,2.83,.72,bronzeGlass,{at:[cx-11,-96,102],bare:true,mirror:true,n:6});
      }
    }
    k.box(52,4,2,brass,{at:[x,-121,101.15],r:0,mirror:true});
    k.box(53,3,2,brass,{at:[x,-84,101],r:0,mirror:true});
    k.box(3,5,116,ink,{at:[x,-2.55,0],r:0});
  }
  for(const d of [-1,1]){
    const x=d*(a-27);
    k.box(39,187,207,rose,{at:[x,-108,0],r:6});
    for(let i=0;i<3;i++)k.box(23,5,208,gold,{at:[x,-42-11*i,0],r:0});
    k.box(15,63,7,navy,{at:[x,-114,104],r:1,mirror:true});
    k.box(7,56,8,sea,{at:[x,-114,105],r:0,glow:1.36,mirror:true});
    for(const n of [24,89]){
      k.tube(38,38,82,ink,{at:[x-d*n,-217,19],n:12,rot:front});
      k.tube(29,29,10,brass,{at:[x-d*n,-217,64],n:16,rot:front});
      k.torus(20,3,ink,{at:[x-d*n,-217,70],n:18});
    }
    k.box(25,8,54,rust,{at:[x,-4,0],r:0});
    k.box(8,4,42,sea,{at:[x,-1.92,0],r:0,glow:1.26});
  }
  if(head){
    k.loft([[a-18,79,-192,-15],[a+73,91,-184,-35],[a+193,70,-188,-124],[a+218,42,-183,-167]],rose);
    k.loft([[a+40,85,-80,-23],[a+85,93,-93,-35],[a+159,80,-131,-83]],engine);
    k.box(44,12,158,gold,{at:[a+193,-142,0]});
    k.box(44,8,158,'#fff8bf',{at:[a+196,-143,0],glow:2.1});
  } else k.box(137,23,54,ink,{at:[a+50,-163,0],r:3});
}
const bronzeGlass='#683740';
export function railway(s:FilmSet,velocity=790) {
  for(const [a,b] of RAIL.cars){
    const l=b-a;
    s.make('East line car '+l,k=>carriage(k,l,b>RAIL.length),(a+b)/2);
  }
  s.make('East line rails',k=>{
    k.box(12600,74,150,ink,{at:[0,-295,0],r:0});
    k.box(12600,16,10,brass,{at:[0,-254,50],mirror:true,r:0});
    k.box(12600,7,3,lamp,{at:[0,-272,77],r:0,glow:1.27,mirror:true});
  },1110);
  const bridges=Array.from({length:14},()=>s.make('Rail supports',k=>{
    k.box(113,1047,112,'#47253c',{at:[0,-836,0]});
    k.box(343,39,189,rust,{at:[0,-331,0]});
    for(const d of [-1,1])k.limb([0,-610,0],[d*147,-329,0],22,13,brass,{n:7});
    for(let i=0;i<6;i++){
      k.box(14,14,179,navy,{at:[i*96,-267,0],r:0});
      k.box(11,5,23,rose,{at:[i*96,-254,78],r:0});
    }
  }));
  s.tick(({t})=>bridges.forEach((b,i)=>b.position.x=offset(576*i-t*velocity,8064)-2930));
}

/** Wheel used for the brake, the lifting gear and the switch. */
export function capstan(s:FilmSet,i:number) {
  const x=RAIL.tasks[i]!.x;
  const base=s.make('Rail brake',k=>{
    k.box(89,10,33,ink,{at:[0,5,0]});
    k.box(54,64,22,rose,{at:[0,36,0]});
    for(const d of [-1,1]){
      k.box(6,72,26,brass,{at:[d*27,36,0]});
      k.box(8,12,13,gold,{at:[d*26,73,0]});
    }
    k.box(67,9,35,navy,{at:[0,65,0]});
    k.tube(13,13,27,ink,{at:[0,56,24],rot:front});
    k.limb([-38,5,2],[-25,34,3],4,4,brass);
    k.limb([38,5,2],[25,34,3],4,4,brass);
  },x,0,-54);
  const wheel=s.make('Rail brake wheel',k=>{
    k.torus(29.4,3.3,brass);
    for(let j=0;j<3;j++)k.box(59,3.6,4,gold,{rot:[0,0,j*PI/3],r:.51});
    k.tube(7.2,7.2,12,ink,{rot:front});
    k.tube(5,5,17,rose,{rot:front,at:[28,0,7]});
  },x,56,-15);
  const ring=s.make('Rail brake lamp',k=>k.torus(29.4,1.24,lamp,{at:[0,0,3],glow:1.69}));
  wheel.add(ring);
  const star=s.glow('#fff754',143,.96,x,62,15,.12);
  return {base,wheel,star,ring};
}
export function drone(s:FilmSet) {
  const body=s.make('Purge drone',k=>{
    k.ball(27,20,23,ink,{n:10});
    k.torus(22,4,rose,{at:[0,0,8],n:12});
    k.torus(14,3,brass,{at:[0,0,19],n:12});
    k.ball(11,10,8,'#ff363a',{at:[0,0,21],glow:2.21,n:9});
    for(const j of [-1,1]){
      k.limb([j*14,6,0],[j*51,18,0],6,4,engine);
      k.tube(11,15,30,rose,{at:[j*43,8,0],rot:[0,0,j*.3],n:7});
      k.tube(8,6,13,lamp,{at:[j*49,-8,0],glow:1.73});
    }
  });
  body.add(s.glow('#ff363a',64,.64,0,0,31));
  return body;
}

export function sign(s:FilmSet,title:string,detail:string,width:number,height:number,at:V3) {
  const canvas=typeof document==='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas');
  canvas.width=768;canvas.height=224;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#17162c';c.fillRect(0,0,768,224);
  c.fillStyle='#ba592c';c.fillRect(0,0,16,224);
  c.fillStyle='#f0b45f';c.fillRect(24,0,6,224);
  c.fillRect(60,160,680,2);
  c.font='600 123px "Barlow Condensed",sans-serif';c.fillStyle='#ffdf9d';
  c.fillText(title,56,136,670);
  c.font='500 33px sans-serif';c.fillStyle='#efe5bf';c.fillText(detail,60,206,658);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map}));
  s.own(m.geometry,map);
  return s.add(m,...at);
}
