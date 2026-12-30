/** Winter at the ground station. A live sweep of the antenna catches
 * light from above the fjord. The curtain of light undulates in depth. */
import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import { lamp as practical } from './scenery.ts';
import { storm } from './station.ts';
import { dice, type Kit, type V3 } from './toon.ts';
import { at, brass, bronze, digit, ease, front, frontOf, ink, lamp, navy, pulse, vec } from './lastWatch.ts';

const {PI,sin,cos}=Math;
const iron='#2d364d', ice='#b5c4eb', dark='#182037', wood='#532d2b';
const sill=88.1;

function polarNight(s:FilmSet) {
  const dome=new THREE.SphereGeometry(1300,58,32);
  s.own(dome);
  const sky=s.add(new THREE.Mesh(dome,new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;
      float hash(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*vec3(.11369,.13787,.11831));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec3 n=normalize(v);
        float t=smoothstep(-.04,.215,n.y);
        vec3 sky=mix(vec3(.085,.138,.321),vec3(.004,.008,.032),t);
        vec2 p=vec2(atan(n.x,-n.z),n.y)*148.;
        vec2 id=floor(p);
        float r=hash(id);
        vec2 at=vec2(hash(id+.1),hash(id+.23));
        float spark=exp(-dot(fract(p)-at,fract(p)-at)*220.);
        sky+=vec3(.6,.81,1.)*spark*smoothstep(.71,.985,r)*t;
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  })),0,93,0);
  sky.renderOrder=-500;

  // Vertical filaments share a lower edge, but spill green light up to
  // different heights. Coherent movement follows the folds of the curtain.
  const time={value:0};
  for(let j=0;j<2;j++){
    const ribbon=new THREE.PlaneGeometry(1,1,253,13);
    s.own(ribbon);
    const material=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{time,phase:{value:j}},
      vertexShader:`varying vec2 r; uniform float time; uniform float phase;
        void main(){
          vec2 q=uv;
          float v=uv.x*8.+time*.041 - phase*.62;
          float d=sin(v*3.+.58*sin(v*5.3+time*.36))+1.15*sin(v*1.39);
          float h=sin(v*6.+time*.6)+.39*sin(v*15.-time);
          vec3 a=vec3((q.x-.5)*590.-38.,152.+d*7.+h*1.04+phase*23.,-335.+48.*sin(2.2*v)-phase*53.);
          a+=q.y*vec3(27.,60.+17.*d,-9.);
          r=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(a,1.);
        }`,
      fragmentShader:`varying vec2 r; uniform float time; uniform float phase;
        void main(){
          float u=r.x*83.;
          float ripple=sin(u*4.63+time*1.34)+sin(u*10.44-time*.64)+.55*sin(u*19.3+time*.26);
          float sheet=.6+.33*sin(u*.83+time*.42)+.064*ripple;
          float opacity=smoothstep(.001,.079,r.y)*(1.-smoothstep(.03,.74+.081*ripple,r.y));
          opacity*=exp(-3.5*r.y)*(.87-.53*phase)*sheet;
          vec3 h=mix(vec3(.04,.87,.51),vec3(.035,.09,.69),smoothstep(.02,.67,r.y));
          gl_FragColor=vec4(h,opacity);
          #include <colorspace_fragment>
        }`
    });
    const band=s.add(new THREE.Mesh(ribbon,material));
    band.name='Northern lights';
    band.frustumCulled=false;
    band.renderOrder=-4;
  }
  s.tick(({t})=>{time.value=t;});
}

function fjord(k:Kit) {
  const n=dice(384);
  k.box(982,43,532,iron,{at:[0,24,-272],glow:.51});
  for(let j=0;j<2;j++){
    for(let i=0;i<39;i++){
      const x=i*13-254,z=-436+j*90;
      const h=46+15*n()+10*sin(i*.29)+6*cos(i*.73);
      const colour=j?'#424d71':'#5d6786';
      k.ball(26+n()*19,h,26,colour,{at:[x,42,z],bare:true,glow:.86,n:9});
    }
  }
  for(let j=0;j<3;j++){
    for(let i=0;i<35;i++){
      const x=-183+i*6.23+2*n(),z=-318+j*51+16*n();
      const w=4+n()*6,h=36+(.63+.51*sin(i*1.12+1))*34*n()-j*5;
      k.box(w,h,9,j===2?'#283655':'#374668',{at:[x,41+h/2,z],glow:.84});
      k.box(w+.46,.81,9.45,'#8491b4',{at:[x,41+h,z],glow:.66});
      if(n()<.24)k.limb([x,41+h,z],[x,41+h+n()*12,z],.34,.12,iron);
      for(let m=0;m<h*.16;m++) {
        if(n()<.21)continue;
        k.box(.7+n()*1.84,.54,.47,n()>.34?'#ffb360':'#7ecae8',{at:[x+w*(n()-.5)*.73,43+m*4.71,z+4.61],glow:1.43});
      }
    }
  }
  for(let j=0;j<18;j++){
    const z=-191+7*j,x=-133+n()*146;
    k.box(7+n()*57,.31,1.28,j%3?'#617199':'#95a5c9',{at:[x,45.7,z],glow:.41});
  }
  for(let j=0;j<14;j++){
    const z=-68-39*n(),x=-125+j*13,h=7+n()*22;
    k.box(19,h,26,iron,{at:[x,40+h/2,z]});
    k.box(21,3,30,dark,{at:[x,40+h,z],r:.76});
    k.box(21,2,30,ice,{at:[x,42+h,z],r:.98});
    for(let i=0;i<6;i++)k.box(1.6,2,.43,i%4?lamp:ink,{at:[x-7.5+i*3,35+h,z+13],glow:i%4?.66:.06});
  }
  k.tube(19,21,18,iron,{at:[-43,64,-113],n:38});
  k.ball(19.6,12,19.6,ice,{at:[-43,73,-113],n:24});
  k.torus(19,.67,dark,{at:[-43,74,-113],rot:front,n:44});
  k.torus(15.14,.16,dark,{at:[-43,80.62,-113],rot:front,n:32});
  k.tube(.33,.27,4.27,iron,{at:[-43,86.21,-113],n:7});
  k.ball(.44,.46,.44,'#ff6143',{at:[-43,88.51,-113],n:7,glow:1.12});
  for(let i=-7;i<=7;i++){
    const u=i*.162;
    k.box(1.6,1.03,.68,lamp,{at:[-43+19.67*sin(u),69,-113+19.67*cos(u)],rot:[0,u,0],glow:1.25});
  }
}

function antenna(s:FilmSet,x:number,y:number,z:number,scale:number){
  s.make('Ground station / azimuth',k=>{
    k.box(34,48,24,dark,{at:[0,-44,0],r:2.61});
    k.box(35,2.7,25,ice,{at:[0,-20,0],r:1.16});
    k.tube(9,12,2.1,iron,{at:[0,-17.91,0]});
    for(const side of [-1,1]){
      const a=side*6;
      for(let i=0;i<4;i++)k.box(2.24,1.26,.47,lamp,{at:[side*(1.61+3.53*i),-26,12],glow:1});
      for(const d of [-1,1]){
        k.limb([a,-18,d*7],[a*.5,0,0],.96,1.3,iron);
        k.limb([a,-18,d*5],[-a*.51,0,0],.52,.47,iron);
        k.limb([a,-12,d*5],[a,-12,-d*4],.47,.44,iron);
        k.limb([a,-8,d*3],[a,-8,-d*3],.41,.41,dark);
      }
    }
  },x,y,z,0,scale);
  const bowl=s.make('Earth receiver / dish',k=>{
    k.lathe([[0,-2],[4,-1.61],[9,-.5],[13,1.29],[17,3.67],[17.2,4.13],[16.86,4.49],[12,1.85],[8,.284],[4,-.48],[0,-.91]],'#677899',{n:36});
    k.torus(17.04,.36,ice,{at:[0,4.04,0],rot:front});
    k.tube(2.45,3.17,2.58,dark,{at:[0,-2.46,0]});
    k.tube(1.41,1.81,3.16,iron,{at:[0,12.37,0]});
    k.ball(.61,.61,.61,'#ef5132',{at:[0,14.24,0],n:8,glow:1.76});
    for(let i=0;i<12;i++){
      const a=PI*i/6,r=cos(a),v=sin(a);
      k.lock([[1.24*r,-2,1.24*v],[9*r,-1.76,9*v],[17*r,3.67,17*v]],.34,dark,{bare:true,n:9});
      if(i%3===0)k.limb([16.18*r,3.71,16.18*v],[0,13.4,0],.19,.137,dark,{n:7});
    }
  },x,y,z,0,scale);
  s.tick(({t})=> {
    const find=ease(t,.46,4.49);
    bowl.rotation.set(.16*sin(x),-.23+.33*find,.43+.318*find,'YZX');
  });
}

function architecture(k:Kit) {
  const wall='#39405a', seal='#161531';
  k.box(72,12,25,wall,{at:[0,-6.41,0],r:1.51});
  k.box(73,1.58,26,navy,{at:[0,-.69,0],r:.66});
  k.box(71.8,.461,21,bronze,{at:[0,-.07,-1.71],r:.21});
  k.box(68,.53,12,brass,{at:[0,-1.57,6.68]});
  for(let i=0;i<16;i++) k.box(.32,.31,25,wood,{at:[-30+4.4*i,.021,-1.71]});
  for(const side of [-1,1]){
    k.box(13,142,21.83,wall,{at:[side*35,11,-1],r:1.24});
    k.box(6,125,13.11,seal,{at:[side*28.5,12,0],r:1.23});
    k.box(3,124,5,bronze,{at:[side*26.69,11,3.14],r:.36});
    k.box(.78,123,2,brass,{at:[side*25.46,11,5.18]});
    k.box(.39,122,2,brass,{at:[side*27.7,11,5.18]});
    k.box(1.51,114,1.56,iron,{at:[side*37,11,10.38]});
    for(let j=-1;j<7;j++){
      k.tube(.93,.94,.86,'#646781',{at:[side*31.63,3.14+j*9,10.12],rot:front,n:7});
      k.box(.81,.191,.31,dark,{at:[side*31.63,3.14+j*9,10.67],rot:[0,0,.7]});
    }
  }
  k.box(75,16,28,wall,{at:[0,54,-1],r:1.21});
  k.box(59,2.56,12,bronze,{at:[0,45,0],r:.62});
  k.box(54,.57,13.3,brass,{at:[0,43.97,0]});
  k.box(104,135,96,navy,{at:[0,19,-94],r:1.56});
  for(let j=-6;j<=6;j++){
    const x=j*7.75;
    k.box(7.57,83,2,wood,{at:[x,19,-45.58],r:.46});
  }
  for(let j=-1;j<2;j++){
    const y=10.51+j*14;
    k.box(88,1.21,12,bronze,{at:[0,y,-38],r:.33});
    k.box(88,.39,1,brass,{at:[0,y-.17,-31.83]});
    for(let i=0;i<12;i++){
      const h=7.4+4.4*Math.abs(sin(i*1.4+j*.6)), x=12+i*2.41;
      k.box(2.36,h,6.53,i%2?bronze:navy,{at:[x,y+.58+h*.5,-37],r:.26});
      for (const v of [2,2.44,h-.34])k.box(2.36,.171,.54,brass,{at:[x,y+v,-33.58]});
    }
  }
  k.lock([[-23,0,-22],[-21,31,-26],[0,51,-28],[18,44,-28],[26,27,-25]],1.37,bronze,{n:38});
  k.lock([[-22,0,-20],[-20,31,-24],[0,51,-26],[18,44,-26],[26,27,-23]],.34,brass,{n:38});
  frost(k);
}

/** Continuous ridges build up along a ledge, thinning towards the lip.
 * A short secondary ripple breaks the edge without breaking the snowcap. */
function bank(k:Kit, start:V3, length:number, radius:number, rise=.0) {
  const rings=126,n=19;
  const pos:number[]=[],index:number[]=[],shade:number[]=[];
  for(let i=0;i<=rings;i++){
    const u=i/rings, x=length*u;
    const swell=1+.14*sin(.83*x)+.12*cos(1.77*x)+.036*sin(3.91*x)+rise*(2*u-1)**6;
    const snow=radius*swell*Math.sqrt(ease(Math.min(u,1-u),-.001,.04));
    for(let j=0;j<n;j++){
      const a=j*2*PI/n;
      const h=.1*sin(6*a+x*.82)+.06*cos(x*4.33-5*a);
      const soft=cos(a)+h;
      const y=snow*soft;
      const z=1.61*snow*sin(a)*(1+.036*sin(4*a+x));
      pos.push(start[0]+x,start[1]+y,start[2]+z);
      const v=soft+.13*sin(x*2.62-a*3);
      shade.push(v<-.36?.23:v<.167?.34:v<.48?.58:v<.74?.87:1.25);
      if(i<rings){
        const a=i*n+j,b=i*n+(j+1)%n;
        index.push(a,b,a+n, b,b+n,a+n);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  k.add(geo,ice,{bare:true,glow:.94,tint:Float32Array.from(index,i=>shade[i]!)});
  geo.dispose();
}

function frost(k:Kit) {
  bank(k,[-41,.14,11.78],81,1.02,1.58);
  bank(k,[-42.1,45.21,11.63],82,1.23,.46);
  const n=dice(87);
  // Each drip is joined to the metal lip. Icicles grow down from its edge.
  for(let i=0;i<29;i++){
    const x=-38+n()*74,y=i<21?-.3:45.16;
    const h=1.76+4.57*n();
    k.tube(.021,.209+n()*.42,h,'#a0b4de',{at:[x,y-h*.5,12.99],n:7,bare:true});
    k.limb([x-.09,y,13.25],[x-.09,y-.73*h,13.16],.071,.021,'#e5edff',{bare:true,n:5});
  }
  for(const y of [0,8,42]){
    k.box(13.47,1.37,5.46,iron,{at:[-35.7,y,8.76],r:.51});
    bank(k,[-42.4,y+.66,10.51],13.45,1.06);
    for(let i=0;i<7;i++){
      const x=-42+11*n(), h=n()*4.4;
      k.tube(.023,.33,1+h,ice,{at:[x,y-h*.5,11.76],n:6,bare:true});
    }
  }
  // A little ice creeps in across the corners of the window.
  for(const [x,y,side,up] of [[-25,.98,1,1],[-25,44,1,-1],[25,44,-1,-1],[25,.98,-1,1]] as const){
    for(let i=0;i<51;i++){
      const u=n(),span=(.64+5.6*n())*(1-u);
      const a:V3=[x+u*6*side,y+.06*up,6.36], b:V3=[x,y+u*9*up,6.36];
      for(const source of [a,b]){
        const dx=(.52+.4*n())*span*side,dy=(.61+.64*n())*span*up;
        const p:V3=[source[0]+dx*.52,source[1]+dy*.44,6.37];
        const q:V3=[source[0]+dx,source[1]+dy,6.4];
        k.limb(source,p,.224,.11,'#97a0c6',{bare:true,n:4});
        k.limb(p,q,.114,.018,'#b5bbdd',{bare:true,n:4});
        if(i%3) k.limb(p,[p[0]+dx*.61,p[1]+dy*.09,6.42],.071,.012,'#d3d5ea',{bare:true,n:3});
      }
    }
  }
}

/** Two depths of flurries. Limited to the cold side of the window plane. */
function snow(s:FilmSet){
  const n=dice(1962), count=3401, a=new Float32Array(count*3);
  for(let i=0;i<a.length;i++)a[i]=n();
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(a,3));
  s.own(g);
  const clock={value:0};
  const snowMesh=s.add(new THREE.Points(g,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock},
    vertexShader:`uniform float clock;varying float strength;
      void main(){
        vec3 a=position;
        float t=clock*(1.+.28*a.z);
        float x=mod(a.x*174.-7.81*t+.65*sin(t*2.+a.y*78.),174.)-92.;
        float y=mod(a.y*96.-t*(12.+2.3*sin(a.z*74.)),96.)+56.;
        float z=a.z*148.-61.+3.*sin(t*.37+a.x*31.);
        vec4 view=modelViewMatrix*vec4(x,y,z,1.);
        float outside=smoothstep(.38*x+8.,.38*x+17.,z);
        float size=.38+.62*fract(a.y*242.);
        strength=(x< -7.?1.:outside)*smoothstep(0.,.9,size)*1.04;
        gl_PointSize=clamp(size*1050./-view.z,2.,21.);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying float strength;
      void main(){
        vec2 p=gl_PointCoord-.5;
        p.x+=.51*p.y;
        float core=1.-smoothstep(.047,.36,length(p*vec2(1.74,.83)));
        float haze=.26*(1.-smoothstep(.1,.47,length(p)));
        gl_FragColor=vec4(.68,.81,1.,strength*(.84*core+haze));
        #include <colorspace_fragment>
      }`,
  })));
  snowMesh.name='Windblown snow';
  snowMesh.frustumCulled=false;
  snowMesh.renderOrder=7;
  s.tick(({t})=>{clock.value=t;});
}

function resting(k:Kit) {
  const hand='#70412e',knuckle='#a86343';
  k.limb([0,0,0],[4.72,-.41,1.54],2.47,2.37,hand);
  k.ball(3.68,2.16,3.31,hand,{at:[4.06,-.45,1.21],rot:[-.16,.091,0],n:16});
  for(let i=0;i<4;i++){
    const z=3.96-i*1.71,x=6.48+i*.29;
    digit(k,[[4.42,-.18,z],[x,.64,z+.11],[x+1.73,-.46,z+.29],[x+2.11,-1.61,z+.42]],.91-.054*i,hand);
    k.lock([[4.29,1.26,z],[x,1.36,z+.241],[x+1.27,.61,z+.37]],.077,knuckle,{bare:true,tip:.09});
  }
  digit(k,[[1.31,-.14,3.16],[3.02,-.96,5.13],[5.46,-1.28,5.67],[6.11,-1.53,5.23]],1.08,hand);
}

export function earthlight(s:FilmSet) {
  s.gate=16/9;
  s.light('#c2ceff',1.41,'#91b4ec','#533d56',1.07,[-.66,.74,.57],
    {rim:'#b6d1fe',shade:'#1f1b47',warm:'#f5af74',reach:455});
  s.lights.sun.castShadow=false;
  s.para=.57;
  polarNight(s);
  s.make('Earth / winter fjord',fjord,0,8,-31);
  antenna(s,-55.4,97,-89,.79);
  antenna(s,-18,97,-165,.42);
  const house=s.make('Observatory',architecture,27,sill,10,-.381);
  const lantern=s.make('storm-light',storm,-15.84,7.94,3.21,.34,.47);
  house.add(lantern);
  const flame=at(lantern,0,-.81,6.9);
  const ember=s.glow('#ff912e',28,.61,flame.x,flame.y,flame.z,.043);
  s.glow('#ffc455',11,.42,flame.x,flame.y,flame.z+1.72,.079);
  practical(s,'#ffae54',38,61,flame.x,flame.y+2,flame.z,0);
  practical(s,'#ff982f',28,46,22,119,-6,0);
  const man=s.actor('adeyemi',34.76,-3.86,frontOf-.69,'idle');
  s.reactions.push([man, 'warm']);
  const wrist=s.make('At the sill',resting,-7.71,2.9,-.36,-.19);
  house.add(wrist);
  snow(s);
  s.tick(({t})=>{
    const follow=ease(t,.96,4.52), blink=pulse(t,1.64,.167)>.49||pulse(t,5.97,.147)>.456;
    man.leanTowards(-.012*follow,.056-.109*follow,0);
    man.holdDirection(-.213-.159*follow,-.187+.449*follow+.014*sin(t*1.94),-.047+.066*follow);
    man.glance(-.52+.38*follow,-.163+.51*ease(t,.67,.99)-.19*follow);
    man.speak(t>5.97?'warm':'calm',0,blink);
    wrist.position.x=-7.61+.67*ease(t,.74,2.13);
    man.reachFrom('R',at(wrist,.25,0,0),vec(11,86,-2));
    ember.material.opacity=.54+.04*sin(t*7.29)+.028*cos(t*12.64);
  });
  s.cam([-32,102,163],[-9,98,144],[-5.43,104.1,0],[4,104.83,0],25.56);
}
