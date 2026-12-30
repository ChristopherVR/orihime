/** Vane's shore before the crossing, Earth just before dawn and the sea
 * where Kaito reads the letter. The returning objects are the pier and sea. */
import * as THREE from 'three';

import { NIGHT, PIER } from '../../story/nightforge.ts';
import { flock } from './firstLight.ts';
import { tideAtDusk } from './pacific.ts';
import { onePlace } from './onePlace.ts';
import { NOISE } from './heavens.ts';
import { iceCoast, skyOver } from './horizon.ts';
import { at, ease, flex, focus, vec } from './lastWatch.ts';
import type { FigureLook } from './people.ts';
import { godrays, sheet } from './scenery.ts';
import type { FilmSet } from './stages.ts';
import { dice, type Kit, type V3 } from './toon.ts';
import { city, icefield } from './vistas.ts';

const {cos,sin,PI}=Math;
const ink='#282235', gold='#e4a353', cord='#c69260', oak='#78473e', snow='#d1dfef';
const bellX=42, bellY=117, bellZ=-26;
const top:V3=[PI/2,0,0];

function casting(k:Kit) {
  const brass='#ba7436';
  // Both surfaces, returning under the rolled sound bow at the lip.
  k.lathe([[0,-1],[6,-1],[9,-2.3],[11,-5],[12.6,-9],[13.61,-13],[14.4,-18],
    [16,-22],[18.41,-26.36],[21.8,-29.8],[23.2,-30.6],[23.2,-32],[22.5,-32.8],
    [20.6,-33.1],[18.29,-31],[16.33,-28.53],[14,-24.4],[11,-16],[9.32,-10],[8,-6],[0,-5.16]],
    brass,{n:54,gloss:.94,paint:(c,p)=>{
      const a=Math.atan2(p.z,p.x);
      const wear=sin(a*25+p.y*.8)*sin(51*a+p.y*.79)*sin(p.y*7.11-13*a);
      if (p.y>-30.1 && p.length()<Math.hypot(p.y,12)) c.multiplyScalar(.61);
      if (wear>.51 || wear>.13 && Math.cos(8*a+p.y*.074)>.87)c.lerp(new THREE.Color('#3b745c'),.69);
    }});
  for(const [r,y,w,c] of [[22.59,-32.39,.76,gold],[21,-29.3,.58,ink],[20.16,-28.33,.4,gold],
    [17.7,-24.52,.38,'#824433'],[15.8,-21.02,.45,gold],[13.11,-11.09,.57,gold],[12.54,-8.16,.6,ink]] as const) {
    k.torus(r,w,c,{at:[0,y,0],rot:top,gloss:.74,n:56});
  }
  for(let i=0;i<12;i++) {
    const a=i*PI/6;
    const ray=(r:number,y:number):V3=>[r*sin(a),y,r*cos(a)];
    k.ball(.68,.68,.68,ink,{at:ray(14.44,-17.1),n:7,bare:true});
    k.limb(ray(13.93,-14),ray(14.31,-16.58),.37,.69,gold,{bare:true,n:6});
    k.limb(ray(14.31,-16.58),ray(15.64,-20.57),.69,.08,gold,{bare:true,n:6});
    k.torus(3.21,.63,gold,{at:ray(4.53,.39),rot:[0,a,0],n:12,bare:true});
  }
  // Maker's mark on the front, inlaid rather than a screen decal.
  k.tube(4.94,4.51,1.13,ink,{at:[0,-16.05,14.41],rot:[1.82,0,0],n:8});
  k.torus(3.76,.53,gold,{at:[0,-16.05,15.07],rot:[.24,0,0],n:24});
  k.box(3.09,3.09,1.49,gold,{at:[0,-16.1,15.26],rot:[.23,0,PI/4],r:.1});
  k.torus(5,1.71,'#875434',{at:[0,4,0],n:22});
}

export function hanging(s:FilmSet,earth:boolean) {
  const frame=s.make(earth?'Snowbound bell tower':'Ferry gallows',k=>{
    const stripe=earth?'#ce4935':'#712547';
    k.box(15,201,14,oak,{at:[97,84,bellZ],r:.6});
    k.box(119,13,16,oak,{at:[54,150,bellZ],r:.6});
    k.limb([97,91,bellZ],[57,146,bellZ],6.13,4.87,oak,{n:5});
    k.limb([97,125,bellZ],[97,4,bellZ-67],4.5,7.1,oak,{n:6});
    for(const y of [3,17,106,147,177]) k.tube(13,11,9,ink,{at:[97,y,bellZ],n:8});
    for(const i of [0,1]) {
      const x=5+i*63;
      k.box(11,13.5,16.6,stripe,{at:[x,150,bellZ],r:.22});
      for(const d of [-1,1]) k.box(1.27,14,17,gold,{at:[x+5.88*d,150,bellZ],r:0});
      k.ball(1.71,1.71,1.71,gold,{at:[x,150,bellZ+8.24],n:7});
    }
    for(let i=0;i<6;i++){
      k.torus(11.26,1.45,cord,{at:[97,126+i*2.8,bellZ],rot:top,n:10});
      k.torus(10,1.28,cord,{at:[bellX-5+i*2,150,bellZ],rot:[0,PI/2,0],n:12});
    }
    for(const d of [-1,1]) {
      k.limb([bellX,130,bellZ],[bellX+4*d,146,bellZ],1.51,1.91,ink,{n:8});
      k.torus(5.6,1.34,ink,{at:[bellX+d*1.62,128,bellZ],rot:[0,PI/2,0],n:19});
    }
    if(earth) {
      k.box(122,3.5,18,snow,{at:[53,158,bellZ],r:1.71});
      k.ball(14,6,15,snow,{at:[97,184,bellZ]});
      k.ball(26,7,26,snow,{at:[95,2,bellZ]});
      for(let j=0;j<9;j++) {
        const h=6+11*(j%4)+5*sin(j*8);
        k.tube(.08,1.31,h,'#bddcfc',{at:[70+j*4.21,145-.5*h,bellZ+8],n:5,bare:true});
      }
    }
  });
  const bell=s.make('Ferry bell',casting,bellX,bellY,bellZ);
  const clapper=s.make('Clapper',k=>{
    k.limb([0,-2,0],[0,-29,0],1.59,1.29,ink);
    k.ball(4.53,5.21,4.53,'#544044',{at:[0,-28,0],n:12});
    k.torus(2.17,.89,gold,{at:[0,-34,0],n:14});
  },bellX,bellY,bellZ);
  return {frame,bell,clapper};
}

export function pier(s:FilmSet,earth:boolean,long=false) {
  const grain=dice(923);
  const stage=s.make(earth?'Frozen pier':long?'Childhood pier':'Pier',k=>{
    const wood=earth?['#797084','#465376','#786a72']:['#754449','#924c47','#673944'];
    for(let i=0;i<(earth?21:long?107:65);i++){
      const z=-116+i*19;
      k.box(237-3*grain(),7.7,18.86,wood[i%3]!,{at:[0,-3.83,z],r:.165});
      for(const side of [-1,1]) {
        for(const x of [75,91])k.tube(1,1,.2,ink,{at:[side*x,.1,z],n:5,bare:true});
        for(let j=0;j<4;j++){
          const len=4+37*grain();
          k.box(len,.08,.22+grain()*.71,earth?'#b8c7df':'#d88a62',{at:[side*(94*grain()),.078,z+16*grain()-8],r:0,bare:true});
        }
        if(earth && (i%4||side===-1)){
          k.ball(18+grain()*31,2+5*grain(),16+grain()*9,snow,{at:[side*99,0,z],n:9,bare:true});
        }
      }
    }
    for(let side of [-1,1]) for(let i=0;i<(earth?4:long?17:10);i++){
      const x=104*side,z=i*120-117;
      const short=!earth;
      const y=short?16:52;
      k.tube(9.4,7.7,122+y,oak,{at:[x,.5*y-61,z],n:9});
      k.tube(8.3,8.6,4.3,ink,{at:[x,y,z],n:9});
      for(const h of [9,12,15])k.tube(8.76,8.69,2.96,cord,{at:[x,y-h,z],n:9,bare:true});
      if (earth) k.ball(11,5.1,10,snow,{at:[x,y+2,z],n:8});
      if(!short && i>0) {
        for (let u=0;u<1;u+=.125) {
          const p=(a:number):V3=>[x,y-11-60*a*(1-a),z-120*a];
          k.limb(p(u),p(u+.125),1.51,1.51,cord,{bare:true,n:6});
        }
      }
    }
  });
  const loop=s.make('Painter coil',k=>{
    for(let i=0;i<8;i++)k.torus(11+.56*i,1.05,cord,{at:[sin(i*3),i*.9,cos(i*3)],rot:top,n:26});
  },-76,1,-31);
  return [stage,loop];
}

export function soundings(s:FilmSet,land:'home'|'winter'|'quay') {
  const old=land!=='winter',earth=land==='quay';
  if(old) {
    s.light('#ffdba4',earth?2.04:1.74,earth?'#dfc4c5':'#c18ad8',earth?'#4d8b94':'#774263',earth?1.16:.91,[.56,.35,-.86],{rim:'#ffc57c',shade:earth?'#35294a':'#342256',warm:'#ea7d53',reach:1030});
    const dome=s.add(new THREE.Group());
    skyOver(s,dome,'dusk');
    if(earth){
      // The Pall is gone. Leave the same patch of sky for the open sun.
      const sun=new THREE.Mesh(new THREE.SphereGeometry(592,64,36),
        new THREE.ShaderMaterial({
          vertexShader:`varying vec3 point;
            void main(){
              point=position/592.;
              gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
          fragmentShader:`varying vec3 point;
            void main(){
              gl_FragColor=vec4(mix(vec3(1.4,.26,.059),vec3(2.,1.66,.67),smoothstep(-.93,1.,point.y)),1.);
            }`,
        }));
      s.own(sun.geometry);
      sun.position.set(-1350,631,-7530);
      dome.add(sun);
      const haze=s.glow('#ffbb6a',3870,.76,-1168,552,-6526);
      dome.add(haze);
      tideAtDusk(s,-61);
      flock(s,27.86,7);
    }else homeStar(s,dome);
    s.scene.fog=new THREE.FogExp2(earth?'#ca9175':'#994759',.00028);
    if(earth){
      s.scene.fog=new THREE.FogExp2('#bd6b60',.000199);
      return;
    }
    const water=s.add(new THREE.Mesh(new THREE.PlaneGeometry(13500,12600).rotateX(-PI/2),new THREE.ShaderMaterial({
      uniforms:{time:{value:0}},
      vertexShader:`
        varying vec2 uvSea;
        void main(){
          uvSea=position.xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 uvSea;
        uniform float time;
        ${NOISE}
        void main(){
          vec2 p=uvSea*vec2(.018,.142);
          float wave=noise(vec3(p*.107,time*.26));
          p.y+=.58*sin(p.x*1.1+sin(.128*p.y)+time*.62)+1.64*wave;
          float glint=noise(vec3(p.x+time*.31,p.y-time*.89,time*.6));
          float horizon=smoothstep(89.,4876.,length(uvSea));
          float rim=exp(-pow(abs((p.x-.016*p.y)*.42),1.4));
          float band=.23+.66*wave+.067*sin(p.y+time);
          vec3 c=mix(vec3(.02,.014,.104),vec3(.21,.074,.151),band);
          c+=vec3(.65,.146,.032)*(.21*rim+(.23+.96*rim)*edge(.68,.74*glint+.26*band));
          c+=vec3(.46,.145,.05)*edge(.89,glint);
          gl_FragColor=vec4(mix(c,vec3(.54,.17,.15),horizon),1.);
        }`,
    })),-60,-61,0);
    s.own(water.geometry);
    s.tick(({t})=>{water.material.uniforms.time!.value=t;});
    s.make('Wind towers',k=>{
      const rand=dice(71);
      for(let i=0;i<31;i++){
        const sign=i%2?1:-1;
        const x=sign*(1562+rand()*2131),h=109+rand()*676,z=-2790+rand()*3450;
        k.tube(92,47,h,ink,{at:[x,h*.5-63,z],n:7});
        k.tube(91,41,h*.42,'#441e3e',{at:[x,h*.21-62,z],n:8});
        for(const side of [-1,1]){
          k.limb([x+137*side,-64,z],[x+42*side,h-94,z],24,9,ink,{n:5});
          k.limb([x+41*side,h*.41,z],[x+19*side,h+27,z],8,2,gold,{n:5});
        }
        k.tube(112,95,7,ink,{at:[x,h-81,z],n:12});
        k.tube(51,51,h*.33,'#3b223e',{at:[x,h*.61,z],n:9});
        k.torus(64,5,gold,{at:[x,h-116,z],n:16});
        k.limb([x,h-104,z],[x,h+123,z],14,3,ink,{n:6});
        for(let i=0;i<4;i++)k.tube(44-i*4,44-i*4,3,gold,{at:[x,h-111+i*19,z],n:9,glow:.71});
      }
    });
    s.drift(163,[1260,400,1230],3.16,'#ffbf6f',[-25,-17,22],173);
  } else {
    s.light('#91b1e5',1.04,'#afbaff','#5f5193',1.18,[.52,.49,-.53],
      {rim:'#84bcff',shade:'#243467',warm:'#a0aeec',reach:363});
    iceCoast(s,'blackout');
    s.scene.fog = new THREE.Fog('#566598',816,5491);
    sheet(s,icefield(),9900,9400,[0,-41,-2300],[-PI/2,0,0],{lit:true,repeat:[11,11],tint:'#69769e'});
    city(s,{x:[-2300,2300],z:[-3400,-1100],n:54,seed:44,lit:.05,channel:true,lean:.03,k:.95,y:-41});
    s.drift(428,[729,338,611],3.7,'#f5f7ff',[17,-34,0],141);
    godrays(s,[560,330,-2600],3900,'#fed799',.07,5,.1);
  }
}

export function lanyard(s:FilmSet) {
  const line=flex(s,1.22,cord);
  const knot=s.make('Bell rope stopper',k=>{
    k.ball(3.99,4.63,3.73,cord,{n:8});
    for(const y of [-2,0,2]) k.torus(3.74,.81,cord,{at:[0,y,0],rot:top,n:9});
    k.tube(3.11,1.41,6,cord,{at:[0,-6,0],n:8});
  });
  return {line,knot};
}

function waiting(s:FilmSet,earth:boolean) {
  const {bell,clapper,frame}=hanging(s,earth);
  const {line,knot}=lanyard(s);
  s.tick(({t})=>{
    const chime=earth?0:Math.max(0,t-(NIGHT.win-PIER.memoryIn)+.66);
    bell.rotation.z=.011*sin(t*1.18+.26)+.092*sin(chime*5.21)*Math.exp(-.82*chime);
    clapper.rotation.z=.08*sin(1.07*t)+.27*sin(chime*6.48)*Math.exp(-1.3*chime);
    const top=at(clapper,0,-36,0);
    knot.position.copy(top).add(vec(5.3*sin(t*1.29),-51,2.75*cos(1.2*t)));
    line.pose(top,knot.position,51.7,2*sin(1.17*t+.1));
    knot.rotation.z=.29*sin(t*1.19+.21);
  });
  return [frame,bell,clapper,line.line,knot];
}

/** The first image is the dead star she describes. Pull back through
 * the memory to find the same sea while the star was still alight. */
function homeStar(s:FilmSet,dome:THREE.Group){
  const where:V3=[-1053,1094,-7530];
  const disc=new THREE.Mesh(new THREE.SphereGeometry(879,80,48),new THREE.ShaderMaterial({
    uniforms:{time:{value:0},light:{value:0}},
    vertexShader:`varying vec3 p,n,v;
      void main(){
        p=normalize(position);
        n=normalMatrix*normal;
        vec4 q=modelViewMatrix*vec4(position,1.);
        v=-q.xyz;
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader:`varying vec3 p,n,v;
      uniform float time,light;
      ${NOISE}
      void main(){
        float a=clamp(dot(normalize(n),normalize(v)),0.,1.);
        float k=fbm(p*4.9-vec3(.017*time,0.,.008*time));
        float j=fbm(p*vec3(11.,23.,13.)+1.9*k+time*.021);
        float edgeLight=1.-a;
        float arc=pow(edgeLight,4.42);
        vec3 c=vec3(.012,.005,.023)+vec3(.103,.016,.025)*k;
        c+=vec3(2.1,.69,.134)*arc*(.91+.75*j);
        float hot=smoothstep(-.03,.22,1.07*light-.68*a-.16*j);
        vec3 fire=mix(vec3(.91,.089,.017),vec3(1.35,.74,.22),.71*a+.39*j);
        fire+=vec3(.4,.23,.121)*edge(.67,k*.51+j*.59);
        gl_FragColor=vec4(mix(c,fire,hot),1.);
      }`,
  }));
  disc.position.set(...where);
  s.own(disc.geometry);
  dome.add(disc);
  const flares=[s.glow('#ffae62',4810,.5,-878,913,-6280),s.glow('#ffc976',1660,.78,-846,512,-6104)];
  dome.add(...flares);
  s.tick(({t})=>{
    const light=ease(t,1.37,4.05);
    disc.material.uniforms.time!.value=t;
    disc.material.uniforms.light!.value=light;
    disc.rotation.y=t*.014;
    for(const [i,l] of flares.entries())l.material.opacity=(.09+light*(.434+i*.13))*(1+.09*sin(t*1.51));
  });
}

export const young=(sister:boolean):FigureLook=>({
  outfit:'duffle',arm:'none',walking:true,soft:true,size:sister?.688:.832,scarf:sister?'#f8ab56':'#e43725',
  look:{skin:'#d3cdab',hair:sister?'#852138':'#5c162a',eyes:'#edb333',age:.01,
    style:sister?'crop':'swept',coat:sister?'#88224b':'#124772',trim:'#ffb354',face:{jaw:sister?.32:.68,eyes:sister?.94:.63,tilt:.13}},
});

export function siblings(s:FilmSet,seated=false) {
  const child=young(true);
  child.look.sculpt='sister';
  const sister=s.extra(child,-23,2,PI/2,seated?'sit':'idle');
  const blue=young(false);
  blue.look.sculpt='brother';
  blue.look.skin='#d8b298';
  if(seated){
    blue.outfit='jersey';
    blue.look={...blue.look,coat:'#af815b',trim:'#dfb86d'};
  }
  const boy=s.extra(blue,18,-7,PI/2,seated?'sit':'idle');
  for (const kid of [sister,boy]){
    const girl=kid===sister;
    kid.root.name=girl?'Vane at nine':'Her brother';
    kid.restMood=seated?'sad':'warm';
    const head=kid.root.getObjectByName('Head joint')!;
    head.scale.multiplyScalar(girl?1.242:1.12);
    s.reactions.push([kid,'sad'],[kid,'warm'],[kid,'shock'],[kid,'calm']);
  }
  return {sister,boy};
}

export function harborWatch(s:FilmSet) {
  soundings(s,'home');
  const deck=pier(s,false,true);
  const hardware=waiting(s,false);
  const {sister,boy}=siblings(s);
  const tie=onePlace(s,sister,boy);
  focus(s,sister.root,boy.root,...deck,...hardware,...tie.props);
  s.insert!.aperture=.14;
  s.lights.reach(356);
  s.tick(({t})=>tie.pose(t));
}

export function frostBell(s:FilmSet) {
  soundings(s,'winter');
  pier(s,true);
  const hardware=waiting(s,true);
  focus(s,...hardware);
  s.cam([71,93,108],[60,72,169],[39,94,bellZ],[24,87,-42],36.2);
  const shine=s.glow('#ffb854',1024,.52,-289,176,-1025);
  const ray=s.glow('#ffcd74',157,.06,33,95,7);
  ray.material.rotation=.293;
  ray.scale.set(213,14,1);
  // Project the very first band of sun onto the actual teeth, rim
  // and striking pin. The snow keeps its blue until the light reaches it.
  const split={value:148};
  let casting:THREE.MeshToonMaterial|undefined;
  hardware[1]!.traverse(o=>{
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial) casting=o.material;
  });
  if(casting){
    const paint=casting.onBeforeCompile.bind(casting);
    casting.customProgramCacheKey=()=>'first-gleam';
    casting.onBeforeCompile=(shader,renderer)=>{
      paint(shader,renderer);
      shader.uniforms.solarEdge=split;
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float level;')
        .replace('#include <project_vertex>',`#include <project_vertex>
          vec4 home=modelMatrix*vec4(transformed,1.);
          level=home.y-.29*(home.x-42.)+.074*(home.z+26.);`);
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float solarEdge; varying float level;')
        .replace('#include <opaque_fragment>',`float sun=level-solarEdge;
          float strip=smoothstep(-1.7,.87,sun);
          float hot=strip*(1.-smoothstep(9.,19.,sun));
          vec3 c=vec3(.61,.219,.023)+diffuseColor.rgb*vec3(.96,1.,.59);
          outgoingLight*=mix(vec3(.42,.63,1.04),vec3(1.41,1.14,.68),strip);
          outgoingLight+=c*(.32*strip+hot*(.61+.45*normal.x));
          #include <opaque_fragment>`);
    };
  }
  s.tick(({t})=>{
    const k=ease(t,.02,1.54);
    split.value=131-75*k;
    ray.position.y=split.value+3.9;
    ray.material.opacity=.34*k;
    shine.material.opacity=.078+1.16*k;
    s.lights.sun.color.set('#93aaff').lerp(new THREE.Color('#ffcc82'),k);
    s.lights.sun.intensity=1.04+1.76*k;
  });
}
