/** As the stern clears the ice, a pressure crack runs under the snow
 * behind the boys. The glare on the wet crust follows the departing
 * deck lamp. Everything else on shore is pinned to the same ice frame. */
import * as THREE from 'three';
import { NIGHT } from '../../story/nightforge.ts';
import { NOISE } from './heavens.ts';
import { ease, pulse } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import { dice } from './toon.ts';

const strait=/*glsl*/`
  varying vec2 q;
  uniform float age;
  uniform float light;
  uniform float drift;
  ${NOISE}
  float ridge(float u){
    // Fold on three scales. Keep a sharp crest at the stresses.
    float r=abs(fract(.0124*u+.46)-.5);
    return 39.*r+15.*abs(fract(.042*u+.146)-.5)+5.*abs(fract(.106*u)-.5);
  }
  float opening(vec2 p){
    float s=p.x;
    float rip=age*1.09-.004*(s+132.);
    float gap=13.6*smoothstep(.0,1.66,rip);
    float where=p.y-277.+ridge(s)+s*.031;
    float branch=abs(p.x-14.+ridge(p.y*1.216)-.53*(p.y-258.));
    float left=abs(p.x+96.-ridge(p.y*1.78)*.69+.31*(p.y-230.));
    float spur=min(branch-2.96*smoothstep(.34,1.11,rip)+max(0.,236.-p.y),
      left-2.1*smoothstep(.53,1.41,rip)+max(0.,p.y-278.));
    return min(abs(where)-gap,max(spur,abs(where)-63.))+
      1.26*noise(vec3(p*.491,0.))+14.*(1.-smoothstep(-.1,.061,rip));
  }
  void main(){
    vec2 p=q;
    float cracks=opening(p);
    float dust=fbm(vec3(p*.024,3.46));
    float scuff=fbm(vec3(p*vec2(.078,.16),29.));
    float hair=abs(.456-dust);
    float iceNoise=abs(.501-scuff);
    float vein=(1.-edge(.019,hair))*.69+(1.-edge(.013,iceNoise))*.11;
    float grit=edge(.629,scuff);
    float salt=edge(.385,dust)+edge(.56,dust);
    float fall=1.-smoothstep(66.,337.,distance(p,vec2(45.,186.)));
    vec3 blue=mix(vec3(.009,.017,.046),vec3(.042,.072,.146),fall);
    vec3 c=blue*(.6+.27*salt+.41*grit)+vec3(.058,.103,.205)*vein;
    float rim=1.-edge(3.73+1.14*scuff,cracks);
    c+=vec3(.066,.14,.26)*(rim+exp(-.2*abs(cracks)));
    // Broken, light-catching shelves inside the pressure ridge.
    vec3 cut=vec3(.002,.004,.017)+vec3(.006,.024,.05)*scuff;
    cut+=edge(-2.7+1.83*scuff,cracks)*vec3(.063,.131,.187)*(.71+.56*salt);
    cut+=vec3(.163,.24,.41)*smoothstep(.57,.711,scuff)*(.31+grit);
    c=mix(cut,c,edge(.21,cracks));
    float beam=(p.x-54.+(p.y+drift-278.)*.24);
    float strip=smoothstep(.0,1.,light);
    float gleam=exp(-.018*abs(beam))*(.55+.45*scuff);
    c+=vec3(.171,.133,.11)*gleam*strip*(.16+fall+.31*vein+.436*rim);
    float shine=exp(-.048*abs(p.y-203.));
    c+=vec3(.17,.31,.56)*shine*(.44+1.61*dust);
    float far=smoothstep(331.,903.,p.y);
    gl_FragColor=vec4(mix(c,vec3(.015,.022,.062),far),1.);
  }`;

export function breakwater(s:FilmSet,shore:THREE.Group){
  const shelf=s.add(new THREE.Mesh(new THREE.PlaneGeometry(1366,714,1,1).rotateX(-Math.PI/2),new THREE.ShaderMaterial({
    uniforms:{age:{value:0},light:{value:0},drift:{value:0}},
    vertexShader:`varying vec2 q;
      void main(){
        q=position.xz+vec2(0.,558.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:strait,
  })),0,-47.59,558);
  s.own(shelf.geometry);
  shelf.name='Stress line';
  shore.add(shelf);
  const ground=s.make('Floes against the pilings',k=>{
    const rand=dice(266);
    const blue='#27345a',stone='#11112b',glint='#484f72';
    k.box(1366,38,713,stone,{at:[0,-67,558],r:.1});
    for(let j=0;j<169;j++){
      const x=(rand()-.5)*1257,z=394+rand()*444;
      const w=12+rand()*93,high=4+rand()*Math.min(125,.128*(z-274));
      const pitch=.46*(rand()-.5),yaw=rand()*3.14,bank=.37*(rand()-.5);
      k.tube(w,w*.956,high,j%5!==0?stone:blue,{at:[x,-48+high*.21,z],n:6,rot:[pitch,yaw,bank]});
      if(rand()>.29)k.tube(w*.96,w*.92,2+4*rand(),j%5?blue:glint,
        {at:[x-high*.52*Math.sin(bank),-48+high*.69,z+high*.46*Math.sin(pitch)],n:6,rot:[pitch,yaw,bank],bare:true});
    }
    for(let i=0;i<178;i++){
      const x=rand()*402-201,z=203+rand()*179;
      if(z<306&&Math.abs(x)<139)continue;
      const tall=rand()*9;
      k.box(2+rand()*23,tall,6+rand()*18,i%4?blue:glint,{at:[x,-47+tall*.19,z],rot:[.32*rand(),rand()*3.142,.19*rand()],r:0});
    }
    for(const sign of [-1,1]){
      const x=sign*297;
      for(let j=0;j<3;j++){
        const u=x+j*sign*146,z=306+j*44;
        k.limb([u,-56,z],[u+3,149+7*j,z],8.4,5.7,stone);
        for(const y of [16,122,134])k.limb([u+3,y,z],[u+3,y+3,z],7,7,blue);
        k.limb([u-22,140,z],[u+33,140,z],4.6,5.2,stone);
        for(const y of [52,56,58.5]){
          k.lock([[u,y,z],[u+sign*61,y-16,z+17],[u+sign*146,y,z+44]],.82,stone,{n:16});
        }
      }
    }
  });
  shore.add(ground);

  // Outlying buildings are already dark. What is left of the street
  // lighting goes out in sequence instead of dimming the whole image.
  const row=Array.from({length:5},(_,i)=>{
    const x=i*107-225,z=444+53*Math.sin(i*3.7);
    const pylon=s.make('The service quay',k=>{
      k.limb([0,-48,0],[1,45,0],3.6,1.83,'#0f172e');
      k.tube(5.67,1.59,6.5,'#1c233f',{at:[1,45.62,0]});
      k.limb([-26,-48,0],[1,8,0],2.3,2.4,'#1c233f');
    },x,0,z);
    const lamp=s.make('Remaining quay lamps',k=>k.tube(3.3,3.3,6.6,'#ffa548',{glow:2.14,n:9}),x+1,39.33,z);
    const cone=s.glow('#f96925',110,.52,x+1,37.1,z-3);
    shore.add(pylon,lamp,cone);
    return {lamp,cone};
  });
  return (absolute:number,distance:number)=>{
    const drain=absolute-(NIGHT.push+1.62);
    const u=shelf.material.uniforms;
    u.age!.value=drain;
    u.light!.value=1-ease(drain,.4,2.46);
    u.drift!.value=distance;
    row.forEach(({lamp,cone},i)=>{
      const t=drain-.217*i;
      lamp.visible=cone.visible=t<1.12;
      cone.material.opacity=.763-.48*pulse(t,.84,.076)-.18*Math.cos(3.23*absolute+i);
    });
  };
}
