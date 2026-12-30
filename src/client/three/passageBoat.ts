/** A shallow-draft island ferry. The open aft deck, last row and
 * narrow aisle are continuous with the stern seen from the ice. */
import * as THREE from 'three';
import { NOISE } from './heavens.ts';
import { brass, ink, lamp } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import { dice, shade, type Kit, type V3 } from './toon.ts';

const {PI,cos,sin}=Math;
const steel='#203751', iron='#0f1223', rail='#62879c', paint='#7f3540', wood='#834638';
const snow='#91abc7',glass='#efaa56';
export const SEAT=28.6;
export function hull(k:Kit) {
  // Kit sections run along x. A quarter-turn lays them down the keel.
  const turn:V3=[0,PI/2,0];
  const keel:[number,number,number,number,number][]=[
    [-194,153,-89,-4,3],[-175,177,-96,-4,4],[-135,186,-111,-4,4],
    [47,189,-113,-4,4],[270,184,-107,-4,4],[368,159,-94,-3,3],
    [485,109,-85,9,3],[537,53,-64,19,3],[566,6,-45,27,4],
  ];
  k.loft(keel,iron,{rot:turn,n:28});
  k.loft(keel.map(([x,w,,y,a])=>[x,w+3,-57,y+1,a]),steel,{rot:turn,n:32});
  k.loft(keel.map(([x,w,,y,a])=>[x,w+5,-19,y+3.9,a]),paint,{rot:turn,n:32});
  k.box(342,6,450,wood,{at:[0,-3,-39],r:.3});
  k.box(321,16,211,steel,{at:[0,3,-354],r:.3});
  for(let j=-9;j<=9;j++){
    const x=17.91*j;
    k.box(17.76,.31,440,j%2?wood:'#6c4641',{at:[x,0,-37],r:.14});
    for(let i=0;i<9;i++){
      const z=177*sin(2.37*i+j*.891)-26;
      k.box(.25,.18,43+19*sin(i+j),'#be7657',{at:[x+6*sin(i*4),.13,z],r:0,bare:true});
    }
  }
  for(const side of [-1,1]){
    const x=178*side;
    // Passenger rail, the two freeing ports and their golden waterline.
    for(const y of [-21,-42]) k.limb([side*184,y,155],[side*188,y,-272],5,5,y<-25?rail:brass);
    k.box(13,42,457,steel,{at:[x,18,-38],r:2});
    k.box(15,6,449,rail,{at:[x,38,-38],r:.71});
    k.box(8,3,438,snow,{at:[x,41,-38],r:1.3});
    for(let i=0;i<10;i++) {
      const z=178-48*i;
      k.limb([x,0,z],[x,64,z],4.46,2.2,iron,{n:9});
      k.tube(3.17,3.27,9,brass,{at:[x,54,z],n:7});
    }
    for(const y of [49,63])k.limb([x,y,181],[x,y,-256],2.32,2.32,rail,{n:10});
    for(const z of [-174,-53,106]){
      k.torus(21,4.76,paint,{at:[side*190,1,z],rot:[0,PI/2,0],n:24});
      for(let j=0;j<4;j++)k.torus(21,4.86,snow,{at:[side*190,1,z],rot:[0,PI/2,j*PI/2],arc:.37,n:12,bare:true});
    }
    // Bollards clear of the pushing crew.
    for(const z of [-297,148]){
      k.box(46,8,39,iron,{at:[side*140,3,z],r:1});
      k.tube(12,9,31,steel,{at:[side*140,20,z],n:9});
      k.tube(13,13,6,brass,{at:[side*140,38,z],n:11});
      for(let i=0;i<5;i++)k.torus(12+i*.83,1.42,'#967354',{at:[side*140,29-i*4,z],rot:[PI/2,0,0],n:13});
    }
    for(let i=0;i<4;i++){
      const x=side*(168-i*33),z=-310-i*64;
      k.limb([x,1,z],[x,74,z],5.26,3.44,steel);
      k.limb([x,4,z],[x-26*side,6,z-62],10,8,iron);
      for(const y of [47,71])k.limb([x,y,z],[x-33*side,y+2,z-66],2.86,2.14,rail);
    }
  }
  k.box(329,63,13,steel,{at:[0,-26,188],r:6});
  k.box(311,9,6,brass,{at:[0,-11,194],r:1});
  k.box(321,21,14,paint,{at:[0,11,181],r:1});
  for(const x of [-133,-94,-44,0,44,94,133]) {
    k.box(9,71,12,iron,{at:[x,-17,193],r:1});
    k.tube(2.74,2.74,9,rail,{at:[x,7,197],rot:[PI/2,0,0],n:7});
    k.tube(2.74,2.74,9,rail,{at:[x,-31,197],rot:[PI/2,0,0],n:7});
  }
  k.limb([-159,16,194],[159,16,194],4.42,4.42,snow);
  // Enclosed wheelhouse with rows of lit, divided windows.
  for(let i=0;i<2;i++){
    const w=301-87*i,h=48+109*i;
    k.box(w,89,132,steel,{at:[0,h,-245],r:7});
    k.box(w+28,11,156,iron,{at:[0,h+49,-245],r:2});
    k.box(w+23,4,151,snow,{at:[0,h+56,-245],r:1});
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        k.box(4,33,21,glass,{at:[side*w*.5,h+11,-291+j*30],glow:1.4,r:1.41});
        k.box(7,2,26,ink,{at:[side*w*.5,h+13,-291+j*30],r:.3});
      }
      for(let j=-3;j<=3;j++){
        if(i===0&&j===0)continue;
        const x=j*w*.129;
        k.box(w*.1,39,5,glass,{at:[x,h+8,-245+66*side],r:1.61,glow:1.57});
        k.box(w*.12,2,7,ink,{at:[x,h+16,-245+66*side],r:0});
        k.box(2,41,8,ink,{at:[x,h+8,-245+66*side],r:0});
      }
    }
  }
  k.box(46,82,4,iron,{at:[0,41,-177]});
  k.box(35,52,5,lamp,{at:[0,44,-176],glow:1.1});
  k.tube(28,24,189,iron,{at:[71,168,-308]});
  k.tube(29,27,51,paint,{at:[71,223,-308]});
  k.tube(28,28,11,brass,{at:[71,236,-308]});
  k.limb([0,0,145],[0,368,145],8.23,4.53,iron);
  k.limb([-95,301,145],[95,301,145],4.2,3.9,rail);
  for(let j=0;j<4;j++)k.tube(9.3,9.3,6.3,brass,{at:[0,261+j*29,145]});
  k.tube(10,11,23,lamp,{at:[0,362,145],glow:2});
  k.tube(12,5,9,iron,{at:[0,378,145]});
  for(let j=0;j<16;j++) {
    const p=(i:number):V3=>[0,359-i*8.3-48*sin(PI*i/16),145-i*26.3];
    k.limb(p(j),p(j+1),1.31,1.31,ink,{n:6,bare:true});
    if(j%2)k.ball(3,4,3,lamp,{at:p(j),glow:1.63,n:7});
  }
  for(const side of [-1,1]){
    k.limb([0,361,145],[side*162,22,174],1.56,1.56,ink);
    k.limb([side*114,167,-252],[0,58,-533],1.42,1.42,ink);
  }
}

export function bench(k:Kit) {
  for(const side of [-1,1]){
    const z=42*side;
    k.limb([-16,1,z],[-11,SEAT-1,z],3.29,2.89,steel);
    k.limb([14,1,z],[11,SEAT-1,z],3.29,2.89,steel);
    k.box(34,6,6,ink,{at:[0,SEAT-5,z],r:1});
    k.limb([13,11,z],[24,69,z],3.18,2.71,ink);
  }
  const grain=dice(611);
  for(let j=0;j<4;j++){
    const x=-14+9.36*j;
    k.box(9.21,3.4,109,j%2?'#804132':'#a75434',{at:[x,SEAT-1.7,0],r:.49});
    for(let i=0;i<35;i++){
      const d=1.6+9.44*grain();
      k.box(.12+.28*grain(),.056,d,i%3?'#c87c42':'#69322f',{at:[x+7.9*(grain()-.5),SEAT,92*grain()-46],r:0,bare:true});
    }
    for(const side of [-1,1])k.tube(.82,.91,.21,brass,{at:[x,SEAT,42*side],n:8});
  }
  for(let i=0;i<3;i++){
    const x=16.3+1.76*i;
    k.box(4,10.52,109,wood,{at:[x,42+11.23*i,0],rot:[0,0,-.146],r:.71});
    k.box(2,1,107,'#dfab69',{at:[x-1.42,46+11.23*i,0],rot:[0,0,-.146],r:.42});
    for(const side of [-1,1])k.tube(1.1,1.1,1.4,brass,{at:[x-2,42+11.23*i,42*side],rot:[0,0,-PI/2],n:8});
  }
  k.box(7,2.14,110,snow,{at:[20.34,70.4,0],r:1});
}

/** Passengers behind the principals. Hoods and scarves put the back
 * rows into silhouette. Scale, turn, coat, age and breathing vary. */
function passenger(k:Kit,i:number){
  const clothes=['#321e39','#323046','#294257','#624036','#713843','#40365c'];
  const colour=clothes[i%6]!,edging=shade(colour,.2),foot='#1b1528',skin=i%2?'#a3786a':'#cb9671';
  k.loft([[-11,6,-4,26],[-8,12,-5,35],[5,14,-6,35],[11,9,-5,24]],colour);
  k.ball(11,11.9,12,colour,{at:[1,42.5,0],n:13});
  k.ball(7.91,9.8,8.3,skin,{at:[6.3,43,0],n:12});
  k.ball(9.8,8.3,10,foot,{at:[3.7,47,0],n:9});
  k.lock([[7.9,54,0],[14,51,3],[13.2,46,4],[11,43,7]],2.9,foot,{n:8});
  const scarf=[paint,rail,'#d67837','#6d2431'][i%4]!;
  k.ball(14,8.25,12,scarf,{at:[2.1,37,0],n:12});
  k.torus(10,3.11,shade(scarf,-.22),{at:[2.1,36.8,0],rot:[PI/2,0,-.26],n:13});
  for(const side of [-1,1]){
    const z=side*6;
    k.limb([12.9,45.9,z*.52],[13.67,45.7,z*.95],.22,.36,ink,{n:6});
    k.limb([0,3,z],[24,0,z],6.22,4.2,ink,{n:8});
    k.limb([21,1,z],[24,-24,z],5.8,3.54,foot,{n:8});
    k.box(16,6.8,7.6,foot,{at:[28,-24,z],r:1.5});
    k.limb([0,28,z*1.76],[6,9,z*2.29],6,5,colour,{n:8});
    k.limb([6,9,z*2.29],[18,11,z*.74],5.34,4,colour,{n:8});
    k.limb([14.7,10,z*1.21],[17,11,z*.84],4.88,4.32,edging,{n:8});
    k.ball(5,3.33,3.3,foot,{at:[18,12,z*.49],n:8});
  }
  k.limb([0,24,13],[0,24,-13],6.42,6.29,colour,{n:10});
}

export function occupants(s:FilmSet) {
  const all=s.add(new THREE.Group());
  const crowd:THREE.Group[]=[];
  const rand=dice(411);
  for (const [row,x] of [136,-136,-45,2].entries())for(let i=0;i<2;i++){
    const z=i*113-100;
    const dir=row%2===0?1:-1,turn=dir===1?0:PI;
    const seat=s.make('Passenger bench',bench,x,0,z,turn);
    all.add(seat);
    if(row===0&&i===1)continue;
    for(let j=-1;j<=1;j++){
      const v=.77+.21*rand(),id=Math.floor(rand()*11);
      const o=s.make('Behind the rail '+id,k=>passenger(k,id),x,SEAT+4.73*v,z+36*j,PI+turn+.22*(rand()-.5),v);
      all.add(o);crowd.push(o);
    }
  }
  return {all,pose(t:number,k:number) {
    for(const [i,o] of crowd.entries()){
      o.rotation.z=.021*cos(2.63*t+i)-.049*sin(i*5.21)-k*.107;
      o.rotation.x=.034*cos(2.31*t+i);
    }
  }};
}

/** The top of the seat seen from inches away. Salt feathers in from
 * the board edges. The very same worn planks reappear on the other
 * side of the passage, warmed by the Pacific sun. */
export function planks(s:FilmSet,winter:boolean){
  const m=new THREE.MeshToonMaterial({color:'#c67c56'});
  m.customProgramCacheKey=()=>winter?'winter boards':'summer boards';
  m.onBeforeCompile=program=>{
    program.vertexShader=program.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec2 vTimber;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvTimber=position.xz;');
    program.fragmentShader=program.fragmentShader
      .replace('#include <common>',`#include <common>
        ${NOISE}
        varying vec2 vTimber;
      `).replace('#include <color_fragment>',`
        vec2 q=vTimber;
        float plank=floor((q.x+18.68)/9.36);
        float id=hash1(plank+13.);
        q.x-=9.36*plank-14.;
        float side=abs(q.x);
        float worn=smoothstep(3.8,4.71,side);
        float small=fbm(vec3(1.47*q.x,.29*q.y,id*24.));
        float wide=fbm(vec3(.31*q.x,.053*q.y,id*18.+.13));
        float salt=fbm(vec3(.43*q,id*6.7));
        float pin=length(vec2(q.x,abs(q.y)-42.));
        float scar=length(vec2(q.x-2.4+id*5.7,.253*(q.y+13.-id*47.)));
        float spot=exp(-scar*1.75)*sin(scar*36.);
        float veins=q.x+1.26*wide-.64+.07*small+.135*spot;
        float fibre=noise(vec3(25.*veins,.25*q.y,id*31.));
        float dark=noise(vec3(5.6*veins,.079*q.y,id*21.));
        float scratch=abs(fract(veins*2.76)-.5);
        float light=(1.-edge(.044,scratch))*smoothstep(.571,.773,small);
        float hue=.51*wide+.38*small+.11*fibre;
        float grain=.21+.31*dark+.156*edge(.511,hue)+.324*hue+.112*fibre+.33*spot;
        vec3 stain=mix(vec3(.122,.026,.019),vec3(.463,.186,.091),id);
        vec3 paint=(stain+.23*vec3(.143,.087,.061)*dark)*grain;
        paint+=vec3(.139,.073,.065)*light;
        float frost=worn*.83+.85*small+.63*salt+smoothstep(1.,7.,q.x)*.27;
        ${winter?`
          paint=mix(paint,paint.bgr*vec3(.72,1.063,.71),.376+.28*wide);
          paint+=vec3(.047,.075,.18)*(.63*edge(1.48,frost)+.42*smoothstep(1.01,1.54,frost));
          paint+=vec3(.16,.36,.61)*edge(1.81,frost+fibre*.23);
        `:''}
        float gap=4.456+small*.134;
        paint*=1.-.68*edge(gap-.24,side);
        paint*=1.-.74*edge(gap,side);
        paint*=1.-.37*(1.-smoothstep(.5,1.42,pin));
        paint+=vec3(.15,.12,.09)*(1.-edge(.162,abs(side-4.18)))*step(.58,small);
        diffuseColor.rgb=paint;
      `);
  };
  const g=new THREE.PlaneGeometry(36.69,108.14).rotateX(-PI/2);
  s.own(g);
  const mesh=new THREE.Mesh(g,m);
  mesh.name='Seat boards';
  mesh.receiveShadow=true;
  return mesh;
}
