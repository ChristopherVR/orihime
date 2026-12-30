/** A channel in the ice. The deck is our reference frame. Both the
 * ice sheet and the people left on it recede by the distance sailed. */
import * as THREE from 'three';
import { NIGHT } from '../../story/nightforge.ts';
import { breakwater } from './breakwater.ts';
import { NOISE } from './heavens.ts';
import { ease, pulse } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import { dice } from './toon.ts';
const {PI,cos,sin}=Math;

export function blackTide(s:FilmSet) {
  const sky=s.add(new THREE.Mesh(new THREE.SphereGeometry(15500,54,28),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{time:{value:0}},
    vertexShader:`varying vec3 view;void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      view=p.xyz-cameraPosition;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
    fragmentShader:`
      varying vec3 view;
      uniform float time;
      ${NOISE}
      void main(){
        vec3 dir=normalize(view);
        float dusk=exp(-abs(dir.y)*5.77);
        float clouds=fbm(dir*vec3(2.4,10.3,4.6)+vec3(.021*time,0.,.1));
        vec3 c=mix(vec3(.006,.005,.031),vec3(.043,.072,.17),dusk);
        c+=vec3(.012,.008,.035)*smoothstep(.34,.71,clouds);
        vec3 axis=normalize(vec3(-.19,.292,1.));
        float radius=length(dir-axis)*4.41;
        c+=vec3(.167,.031,.019)*exp(-abs(radius-1.)*3.);
        float shred=fbm(dir*24.+time*.018);
        float ring=radius+.067*(shred-.5);
        float pulse=pow(max(0.,cos(29.*atan(dir.y-axis.y,dir.x-axis.x)+3.*shred)),8.);
        if(radius<1.){
          c=vec3(.007,.005,.024)+vec3(.083,.011,.024)*clouds;
          float crack=abs(shred+.37*clouds-.77);
          c+=vec3(.31,.035,.008)*(1.-smoothstep(.002,.014,crack))*pow(radius,3.);
        }
        c+=vec3(1.,.12,.029)*(.58+.27*pulse)*exp(-abs(1.-ring)*43.);
        c+=vec3(.93,.17,.031)*exp(-abs(1.-radius)*155.);
        float mist=smoothstep(.31,.79,clouds)*exp(-abs(dir.y-.12)*3.1);
        c=mix(c,vec3(.046,.059,.127),mist*.761);
        gl_FragColor=vec4(c,1.);
      }`,
  })));
  s.own(sky.geometry);
  sky.renderOrder=-100;
  const shore=s.add(new THREE.Group());
  shore.name='Black ice';
  const shelf=breakwater(s,shore);
  const bay=s.add(new THREE.Mesh(new THREE.PlaneGeometry(17300,18100).rotateX(-PI/2),new THREE.ShaderMaterial({
    uniforms:{time:{value:0},drift:{value:0}},
    vertexShader:`varying vec2 q;
      void main(){
        q=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float time,drift;
      varying vec2 q;
      ${NOISE}
      void main(){
        vec2 p=q-vec2(0.,drift);
        float ice=fbm(vec3(p*.003,.207));
        float channel=smoothstep(229.,419.,abs(p.x)+ice*112.);
        float fracture=abs(.491-ice);
        float wave=noise(vec3(p*vec2(.033,.169)+time*.43,time*.21));
        float source=abs(q.x+.154*q.y-21.*wave);
        float band=exp(-.0019*source);
        vec3 c=mix(vec3(.001,.003,.014),vec3(.023,.041,.094),wave*.53+.2*ice);
        c+=vec3(.28,.09,.061)*band*edge(.54,wave);
        float foam=abs(abs(q.x)-min(183.+max(0.,q.y-106.)*.28,54.+(q.y+510.)*.74));
        float wake=smoothstep(-612.,-316.,q.y)*exp(-max(0.,q.y-117.)*.0015);
        c+=vec3(.47,.74,.95)*exp(-.019*foam)*edge(.37,wave)*wake;
        vec3 frozen=mix(vec3(.009,.014,.041),vec3(.044,.063,.13),ice);
        frozen+=vec3(.105,.16,.24)*exp(-98.*fracture)+.017*ice*wave;
        c=mix(c,frozen,channel);
        gl_FragColor=vec4(mix(c,vec3(.028,.051,.117),smoothstep(431.,6177.,length(q))),1.);
      }`,
  })),0,-60,0);
  s.own(bay.geometry);
  const iceSide='#0a0d29',edge='#243054',top='#414f76';
  const rand=dice(435);
  const ice=s.make('Split ice sheet',k=>{
    for(const side of [-1,1]){
      for(let i=0;i<44;i++){
        const z=432-i*132-64*rand(),x=side*(322+rand()*147);
        const wide=74+126*rand(),height=6+rand()*8;
        const yaw=rand()*PI;
        k.tube(wide,wide*.94,15+height,iceSide,{at:[x,-67+height*.5,z],rot:[0,yaw,0],n:7});
        k.tube(wide*.94,wide*.87,4.5,edge,{at:[x,-58+height,z],rot:[0,yaw,0],n:7,bare:true});
        k.tube(wide*.87,wide*.86,1.4,top,{at:[x,-55.5+height,z],rot:[0,yaw,0],n:7,bare:true});
        for(let j=0;j<5;j++){
          const a=x-side*(127+57*rand()),h=4+19*rand(),b=z+155*rand()-72;
          k.box(32+41*rand(),h,33+37*rand(),j%2?top:edge,{at:[a,-56+h*.21,b],rot:[.7*rand(),rand(),.32-.64*rand()],r:0});
        }
      }
    }
    for(let j=0;j<93;j++){
      const x=rand()*1187-593,z=191+rand()*62;
      if(Math.abs(x)<173)continue;
      k.box(25+67*rand(),7+6*rand(),17+52*rand(),j%2?top:edge,{at:[x,-51,z],rot:[.68*rand(),rand(),.21],r:.5});
    }
    for(let j=0;j<29;j++){
      const x=-319+rand()*638,z=-545-Math.pow(rand(),2)*181;
      k.box(76+83*rand(),13+18*rand(),59+102*rand(),j%2?top:edge,{at:[x,-58,z],rot:[.43*rand(),rand(),.16],r:.5});
    }
  });
  shore.add(ice);
  const town=s.make('Waterfront at the end of winter',k=>{
    const dark='#151937',charcoal='#1b1832',frost='#657b9b';
    k.box(9940,275,3391,dark,{at:[38,-160,2499],r:0});
    for(let n=0;n<139;n++){
      const x=rand()*10846-5218,z=1018+rand()*1763;
      const alley=ease(Math.abs(x+.19*z),233,1443);
      const h=73+alley*(505*rand()+(z-1021)*.348),w=142+219*rand();
      k.box(w,h,w,n%2?dark:charcoal,{at:[x,.5*h-47,z],r:1});
      k.tube(w*.84,w*.12,w*.68,dark,{at:[x,h-51+w*.34,z],n:4,rot:[0,PI/4,0]});
      k.box(w+12,6,w+12,frost,{at:[x,h-47,z]});
      const tall=n%11===0&&alley>.43;
      if (tall||rand()>.59){
        k.limb([x,0,z],[x,h+(tall?759:211),z],tall?44:9,3,dark);
        for(let i=0;i<3;i++)k.tube(w*.37,w*.21,21,dark,{at:[x,h+127+i*67,z],n:7});
      }
      for(let i=-1;i<=1;i++){
        const lit=rand()>.91;
        const u=x+i*w*.25;
        k.box(w*.119,24,6,lit?'#ffc36a':'#221c26',{at:[u,h-117,z-.503*w],glow:lit?1.34:0,r:0});
      }
    }
    for(const side of [-1,1])for(let i=0;i<5;i++){
      const x=side*(426+i*319),z=420+i*124;
      const h=536+106*sin(i*4);
      k.tube(38,14,h,dark,{at:[x,h*.5-50,z],n:10});
      k.limb([x,h-91,z],[x+side*263,h+26,z],11,6,frost);
      k.limb([x,h-161,z],[x+side*168,h-26,z],11,7,dark);
      k.limb([x+side*233,h+14,z],[x+side*233,69,z],2,2,edge);
      k.box(53,42,57,charcoal,{at:[x,205,z]});
      k.tube(6,6,12,'#fb603e',{at:[x,h-47,z],glow:2});
    }
  });
  shore.add(town);
  const pieces=Array.from({length:52},(_,i)=>{
    const root=s.make('Ice in the wash '+i%8,k=>{
      k.tube(23,21,11,edge,{n:5});
      k.tube(21,19,6,top,{at:[0,8,0],n:5});
      k.tube(16,15,3,'#bac8d8',{at:[1,12,1],n:6});
    });
    return {root,x:(rand()-.5)*379,z:-559-113*rand(),r:rand()*6.18};
  });
  s.drift(3211,[1794,671,1640],3.58,'#e3f7ff',[-72,-58,7],153);
  s.drift(617,[592,298,716],1.68,'#fff6de',[-44,-51,16],94);
  s.scene.fog=new THREE.FogExp2('#20284f',.00056);
  return {shore,pose(t:number,drift:number) {
    sky.material.uniforms.time!.value=t;
    bay.material.uniforms.time!.value=t;
    bay.material.uniforms.drift!.value=drift;
    shore.position.z=drift;
    shelf(t+NIGHT.ice,drift);
    for(const [i,{root,x,z,r}] of pieces.entries()){
      const wake=ease(drift,0,430);
      const jostle=pulse(t,3.8+i*.054,.5);
      root.position.set(x+Math.sign(x)*wake*(79+101*cos(r)**2),-56+4*sin(t*1.71+r)+11*jostle,z+drift+9*cos(t+r)+19*jostle);
      root.rotation.set(.21*sin(t+r)+.86*jostle,r+.02*t+1.51*wake,.17*cos(r+t)-.37*wake);
      root.visible=drift<2201;
    }
  }};
}
