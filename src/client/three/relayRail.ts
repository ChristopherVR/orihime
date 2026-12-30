/** The steel of the roof carries sound even when both radios go down.
 * Vane demonstrates the all-clear on the handrail. Kaito returns it
 * on the hull of 07. Both use the same closed-hand pose. */
import * as THREE from 'three';
import { SIGNAL } from '../../story/passage.ts';
import { fitting } from './fitting.ts';
import { fold, hold, offset, pad } from './gestures.ts';
import { at, brass, ease, front, ink, navy } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import type { FilmSet } from './stages.ts';

const {PI,sin}=Math;

/** Pick up the sunset along one edge. The two contact shadows follow
 * different hands as she lifts one and keeps the other anchored. */
function soundingBoard(s:FilmSet,bar:THREE.Group,length:number) {
  const surface=new THREE.CylinderGeometry(2.045,2.045,length,32);
  s.own(surface);
  const left={value:1};
  const mark=new THREE.ShaderMaterial({
    uniforms:{left},
    vertexShader:`
      varying vec3 p;
      varying vec3 view;
      varying vec3 norm;
      void main() {
        p=vec3(position.x,-position.z,position.y);
        vec4 v=modelViewMatrix*vec4(position,1.);
        view=-v.xyz;
        norm=normalMatrix*normal;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform float left;
      varying vec3 p;
      varying vec3 view;
      varying vec3 norm;
      void main(){
        float a=clamp(p.y/2.045,-1.,1.);
        float side=1.-abs(dot(normalize(view),normalize(norm)));
        float grain=.036*sin(p.z*11.9+27.*a)*sin(p.z*3.1-a*16.);
        vec3 c=mix(vec3(.144,.039,.019),vec3(.453,.174,.067),smoothstep(-.22,.03,a));
        c=mix(c,vec3(.773,.341,.086),smoothstep(.71,.79,a));
        c+=vec3(.67,.53,.26)*smoothstep(.36,.41,a)*(1.-smoothstep(.5,.54,a));
        c+=vec3(.137,.03,.061)*(1.-smoothstep(-.92,-.68,a));
        c*=1.-.67*smoothstep(.72,.94,side)+grain;
        float pressure=1.-smoothstep(1.95,7.4,abs(p.z-14.5));
        pressure+=left*(1.-smoothstep(2.1,7.,abs(p.z+16.15)));
        c*=mix(vec3(1.),vec3(.25,.154,.41),pressure);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const metal=new THREE.Mesh(surface,mark);
  metal.rotation.x=PI/2;
  bar.add(metal);
  return left;
}

export function relayRail(s:FilmSet,vane:Figure3) {
  const bar=s.make('East line roof rail',g=>{
    for(const d of [-1,1]){
      const z=d*58;
      g.box(5,65,5,ink,{at:[0,-32,z]});
      g.box(12,9,12,brass,{at:[0,-61,z]});
      g.tube(3.42,3.42,7,navy,{at:[0,0,z],rot:front});
      g.tube(2.51,2.51,12,ink,{at:[0,0,d*39],rot:front,n:18});
      for(let i=0;i<4;i++)g.tube(2.59,2.59,1.42,'#cb693c',{at:[0,0,d*(34.7+i*2.83)],rot:front});
      for(const h of [6.6,27.4,53.9,61.8,67.1]){
        const r=h>51?3.62:2.41;
        g.tube(r,r,1.46,brass,{at:[0,0,d*h],rot:front,n:18});
      }
    }
  },54,65,-5,-PI+.27);
  return soundSignal(s,vane,bar,134);
}

export function soundSignal(s:FilmSet,vane:Figure3,bar:THREE.Group,length:number) {
  const left=soundingBoard(s,bar,length);
  const grip=fitting(s,vane,'R','regency','#44203e','Rail support');
  const fist=fitting(s,vane,'L','regency','#44203e','Rail signal');
  const turn=bar.rotation.y;
  return {bar,props:[bar,grip.hand,fist.hand],pose(time:number,first:number|null) {
    grip.wrist(at(bar,-offset,pad,14.5),turn,0,0,[-11,57,27]);
    hold(grip,1,1);
    const firstBeat=first??Infinity;
    const second=firstBeat+SIGNAL.gap;
    const t=Math.min(time-firstBeat,second+.79-time);
    const slip=ease(t,-1.55,-1.05);
    const clear=ease(t,-1.5,-.82);
    const lift=ease(t,-1.14,-.29);
    const hit=(at:number)=>time<=at?ease(time,at-.21,at):1-ease(time,at,at+.31);
    const strike=hit(firstBeat)+hit(second);
    const ready=lift-strike;
    const open=1-ease(t,-1,-.34);
    // Strike with the padded little-finger edge, thumb pointing up.
    // Offsets are measured on the posed surface in the rail's basis.
    const x=-offset+.942*lift-3.7*ready-1.16*sin(PI*clear);
    const y=pad+(7.465-pad)*lift+12.3*ready+6.2*(clear-lift);
    const z=-16.5-.7*lift-.82*ready;
    fist.wrist(at(bar,x,y,z),turn,.51*ready-.35*lift,-1.45*lift,[-13,59,-31]);
    left.value=1-ease(clear,0,.57)+.87*strike*strike;
    if(slip<1)hold(fist,1-slip,1-slip);
    else fold(fist,open);
  }};
}
