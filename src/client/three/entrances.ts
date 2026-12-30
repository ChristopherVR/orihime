/** Two departures. The aperture at Orihime's bow frames Earth. Later it is
 * the empty aperture of the forge that frames the departing ship. */
import * as THREE from 'three';
import { ENTRANCES } from '../../story/entrances.ts';
import { SIGNAL } from '../../story/passage.ts';
import { calm } from '../presentation.ts';
import { video } from '../video.ts';
import { interceptor } from './kite.ts';
import { ease, pulse } from './lastWatch.ts';
import { cosmos, type DeepSpace } from './orbit.ts';
import { home, world } from './planets.ts';
import { orihime } from './ships.ts';
import type { FilmSet } from './stages.ts';
import { dice, type V3 } from './toon.ts';
import { milkyWay } from './universe.ts';

const {sin,cos,PI} = Math;

function light(s:FilmSet, cold=false) {
  s.gate = 16/9;
  s.para = .26;
  s.light(cold ? '#b6dfff' : '#ffe4af', cold ? 1.67 : 2.28,
    cold ? '#737ac6' : '#889fed', cold ? '#632641' : '#754464', 1.18,
    cold ? [.72,.42,-.53] : [.62,.46,-.63],
    { rim:cold ? '#ace5ff' : '#ffedd4', shade:'#141336', warm:cold ? '#83a3ff' : '#ff9639', reach:1480 });
}

/** A distant source in the same projection as the planets. Keep the
 * anisotropic bloom behind the ship and its wing, even on a narrow lens. */
function star(sky:DeepSpace, x:number, y:number, rise:number, gold:boolean) {
  const intensity = new THREE.Uniform(0);
  let altitude = 0;
  const star = new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    uniforms:{intensity, amber:{value:gold ? 1 : 0}},
    vertexShader:`varying vec2 p;
      void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      uniform float intensity,amber;
      void main(){
        float k=intensity;
        float r=length(p);
        float shrink=.32+.68*k;
        float a=atan(p.y,p.x);
        float rays=.52+.22*cos(11.*a)+.092*sin(a*29.)+.12*sin(a*51.+1.);
        float veil=(.28+.65*rays)*exp(-r*23./shrink);
        float disc=1.-smoothstep(.006*shrink,.009*shrink,r);
        float glint=exp(-abs(p.y)*580./shrink-abs(p.x)*12.);
        float vertical=exp(-abs(p.x)*670./shrink-abs(p.y)*42.);
        vec3 haze=mix(vec3(.09,.26,.97),vec3(1.,.19,.035),amber);
        vec3 beam=mix(vec3(.39,.81,1.),vec3(1.,.72,.26),amber);
        vec3 c=haze*veil*1.7 + beam*(1.6*glint+.61*vertical+exp(-52.*r/shrink));
        c+=vec3(2.7*disc+exp(-170.*r/shrink));
        gl_FragColor=vec4(c*k*(1.-smoothstep(.35,.49,r)),1.);
      }`,
    blending:THREE.AdditiveBlending, depthWrite:false, transparent:true,
  }));
  star.name = gold ? 'Earthlight over the lunar rim' : 'Last point of light';
  star.renderOrder=-90;
  sky.root.add(star);
  sky.animate((_,fov)=>{
    const depth=4100, height=2*depth*Math.tan(fov*PI/360);
    star.scale.setScalar(height*(gold ? 1.82 : 1.17));
    star.position.set((x-.5)*height*16/9,(.5-y+rise*altitude)*height,-depth);
  });
  return (value:number, height=0)=>{
    intensity.value=value*(video.flash==='low'||calm ? .72 : 1);
    altitude=height;
  };
}

/** Look straight through the threading eye, then let the bow slide past
 * the camera until the bridge, main battery and spinning loom come into view. */
function lunarEye(s:FilmSet) {
  light(s);
  const sky=cosmos(s,'navy');
  home(sky,{x:.5,y:.5,r:.108,tilt:.38},.82);
  world(sky,'moon',{x:-.08,y:2.4,r:1.77,light:-1.13,full:-.42,dim:.46});
  const hull=s.craft(orihime(),0,0,0,0,1,({t})=>({thrust:.14+.74*ease(t,1,4.8),loomAngle:.22*t}));
  const edge=s.flare('#ffe39b',18,149,6,1,hull);
  s.tick(({t,k})=>{
    // The camera is mounted to the same vessel, so subtract its free bob.
    hull.position.y=-sin(t*1.1)*2.5;
    const shift=calm ? .02 : k*k*(1.35-.35*k);
    const x=106-154*shift,y=4.35+51*shift;
    const eye:V3=[x-44*shift,y,83+154*shift];
    s.cam(eye,eye,[x,4.35+13*shift,0],undefined,31);
    edge(.64*pulse(t,2.62,.49));
  });
  s.drift(126,[550,260,452],1.13,'#dcf5ff',[-8,2,0]);
}

function earthset(s:FilmSet) {
  light(s);
  const sky=cosmos(s,'navy');
  home(sky,{x:.165,y:.49,r:.18,tilt:.32},.81);
  world(sky,'moon',{x:.91,y:2.48,r:1.87,light:-1.9,full:-1.8,dim:.62});
  const sun=star(sky,.742,.712,.054,true);
  const score=ENTRANCES.actTwo;
  const ship=s.craft(orihime(),0,0,0,.38,1.26,({t})=>({thrust:.56+.44*ease(t,0,3.1),loomAngle:.22*(t+score.cut)}));
  const wing=[-1,1].map(side=>{
    const bird=interceptor();
    s.own(bird);
    const body=s.add(bird.root,0,0,0,0,side<0 ? .45 : .37);
    return {bird,body,side};
  });
  s.tick(({t,k})=>{
    const beat=t+score.cut-score.accent;
    const climb=ease(t,0,7.8);
    ship.position.set(-154+19*t,-71-25*climb+1.8*t,108-24*t);
    ship.rotation.set(.14-.21*climb,.33+.19*climb,.11+.048*climb,'YZX');
    for(const {bird,body,side} of wing) {
      const u=t-(side<0 ? .18 : .89);
      const bank=ease(u,-1,3.8);
      body.position.set(-242+u*31+bank*146,-83+side*63+22*bank+3*u,397-155*bank-30*u+side*85);
      body.rotation.set(side*(.76-.69*bank),.55-.11*bank,.18-.096*bank,'YZX');
      bird.set(t,.8);
    }
    const open=ease(beat,-2.2,.1);
    sun(.008+.81*open+.34*pulse(beat,0,.47),ease(beat,-3.8,2.65));
    s.lights.sun.intensity=1.3+.96*open;
    s.rim='#ffe2a0';
    const z=calm ? 642 : 598+50*ease(t,0,6.1)+52*k;
    const eye:V3=[-63+37*k,32-14*k,z];
    s.cam(eye,eye,[-42+37*k,-14,0],undefined,35);
  });
  s.drift(251,[1800,940,1250],3.64,'#b8e0ff',[-63,1,13]);
}

/** The core has disappeared. Short cinders and two short reflections
 * remain on a broken section of the cage, in time with the last signal. */
function lastEmber(s:FilmSet) {
  light(s,true);
  const sky=cosmos(s,'violet');
  world(sky,'forge',{x:.27,y:1.44,r:1.01,light:-1.32,full:-.16,dim:.5});
  const debris=s.make('Fractured retaining ring',k=>{
    const random=dice(842);
    for(let i=0;i<64;i++){
      if ((i>3&&i<12)||(i>28&&i<32)||(i>47&&i<56))continue;
      const a=i*PI/32, d=.092;
      for(const radius of [199,222]){
        const pt=(p:number,z:number):V3=>[cos(p)*radius,sin(p)*radius,z];
        k.limb(pt(a,0),pt(a+d,0),radius===199?9:14,radius===199?9:14,'#443a57',{n:6});
        k.limb(pt(a,9),pt(a+d,9),1.31,.98,i%4===1?'#602434':'#ff9947',{n:6,glow:i%4===1?0:1.87});
      }
      if(i%2===0){
        k.box(49,9,36,'#504656',{at:[211*cos(a),211*sin(a),0],rot:[0,0,a],r:1.3});
        const length=18+random()*56;
        k.limb([192*cos(a),192*sin(a),0],[(192-length)*cos(a),(192-length)*sin(a),-8],3.5,1.1,'#33293e');
      }
    }
    for(let i=0;i<165;i++) {
      const a=random()*2*PI,d=160+random()*156;
      const m=random()**3*10+1;
      k.box(m*.75,m*.38,m*1.42,i%5?'#382e44':'#ffa456',{
        at:[cos(a)*d,sin(a)*d,random()*186-93],rot:[a*3,d,2*a],r:.15,bare:true,glow:i%5?0:1.69});
    }
  });
  const ship=s.craft(orihime(),0,0,0,.9,.81,({t})=>({thrust:.72,loomAngle:.22*t}));
  const answer=s.flare('#ff9c5d',82,196,60,16,debris);
  const glow=s.glow('#ff6821',652,.39,-185,-118,-36);
  s.tick(({t,k})=>{
    debris.rotation.set(.09+.06*k,-.67+.13*k,-.38+.19*k);
    debris.position.set(31-58*k,8-35*k,0);
    ship.position.set(-92+31*t,-16+10*t,-583-51*t);
    ship.rotation.z=.17;
    const rap=pulse(t,SIGNAL.ember,.154)+.78*pulse(t,SIGNAL.ember+SIGNAL.gap,.192);
    answer(.12+(calm || video.flash==='low' ? .21 : .69)*rap);
    glow.material.opacity=.3*(1-k);
  });
  s.drift(321,[762,478,708],2.5,'#ff9c50',[11,7,-5]);
  s.cam([-71,-19,751],[87,34,457],[7,-17,0],[-22,26,0],33);
}

function beyondPluto(s:FilmSet) {
  light(s,true);
  const sky=cosmos(s,'navy');
  milkyWay(sky,.641,.595,1.34,.317,.154);
  const sun=star(sky,.76,.524,0,false);
  const marker=ENTRANCES.actThree;
  const ship=s.craft(orihime(),0,0,0,1.02,1.31,({t})=>({thrust:.71+.21*ease(t,0,5),loomAngle:.22*(t+marker.cut)}));
  const tail=s.glow('#52abff',191,.22,0,0,0);
  s.tick(({t,k})=>{
    const beat=t+marker.cut-marker.accent;
    const open=ease(beat,-4.75,.3);
    const lift=calm ? .85 : ease(t,0,7);
    ship.position.set(-54+19*t,-22-92*lift+2*t,69-43*t-386*k*k);
    ship.rotation.set(-.2+.19*lift,.67+.57*lift,.095+.042*lift,'YZX');
    ship.localToWorld(tail.position.set(-131,2.6,0));
    tail.material.opacity=.12+.13*open+.094*sin(t*2);
    sun(.17+.64*open+.34*pulse(beat,0,.52));
    const eye:V3=[-90+49*lift,51+58*lift,449+182*lift];
    s.cam(eye,eye,[-26+42*lift,18,0],undefined,36);
  });
  s.drift(716,[1850,1030,2240],3.8,'#9cdfff',[-54,4,103]);
}

export const departures = {lunarEye, earthset, lastEmber, beyondPluto};
