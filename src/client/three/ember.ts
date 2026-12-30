/** The object the picket cast loose. These engines are fixed to the
 * stone and survive the first contact with the beam. */
import { SUN } from '../../story/luna.ts';
import { at, ease, flex, pulse, vec } from './lastWatch.ts';
import { cosmos } from './orbit.ts';
import { home, world } from './planets.ts';
import { orihime, rock, VESSELS } from './ships.ts';
import type { FilmSet } from './stages.ts';
import { dice, type Kit, type V3 } from './toon.ts';
import { expanse } from './universe.ts';

const {PI,sin,cos,max}=Math;
const axis:V3=[0,0,PI/2];
const steel='#5a5a74',black='#211d32',trim='#ac6e53',fire='#ff8540',red='#82373c';
const fins=6;

function lamp(k:Kit) {
  for(const [x,len,a,b,c] of [[-114,82,32,49,steel],[-169,55,41,42,red],
    [-202,12,46,46,trim],[-222,38,48,35,black],[-245,15,51,48,trim],
    [-255,11,52,52,steel],[-262,9,48,41,black]] as const)
    k.tube(a,b,len,c,{at:[x,0,0],rot:axis,n:18});
  k.tube(42,39,2,fire,{at:[-267,0,0],rot:axis,n:24,glow:2.4,bare:true});
  k.tube(26,26,3,'#ffeb8b',{at:[-269,0,0],rot:axis,n:18,glow:2.9,bare:true});
  for(let i=0;i<12;i++) {
    const a=i*PI/6;
    k.limb([-211,41*cos(a),41*sin(a)],[-167,31*cos(a),31*sin(a)],3.5,5.2,steel,{n:5});
    k.box(35,6,5,black,{at:[-233,43*cos(a),43*sin(a)],rot:[a,0,0]});
    k.box(28,3.5,3,fire,{at:[-177,42*cos(a),42*sin(a)],rot:[a,0,0],glow:1.2,bare:true});
  }
  for(const side of [-1,1]){
    k.limb([-193,0,side*27],[-110,0,side*119],13,7,red,{n:6});
    k.limb([-226,0,side*23],[-166,0,side*102],8,6,steel,{n:5});
    k.limb([-185,0,side*78],[15,-79,side*54],7,16,steel,{n:5});
  }
}

export function mountain(s:FilmSet,x:number,y:number,z:number) {
  const obj=s.add(rock(6,230),x,y,z);
  obj.name='The mountain';
  for(let i=0;i<fins;i++){
    const a=(i+.5)*2*PI/fins;
    const engine=s.make('Ramscoop',lamp,-2,166*cos(a),166*sin(a));
    engine.rotation.x=a;
    obj.add(engine);
    engine.name='Engine '+i;
    const burn=s.flare('#ff6e35',172,-272,0,0,engine);
    const plume=s.glow('#ffc148',1,.92,-314,0,0);
    engine.add(plume);
    s.tick(({t})=>{
      const k=.75+.064*sin(83*t+i)+.1*sin(14*t-i);
      burn(k);
      plume.scale.set(398*k,112*k,1);
    });
  }
  const cage=s.make('Cradle',k=>{
    for(let i=0;i<fins;i++){
      const a=(i+.5)*2*PI/fins;
      k.limb([-157,178*cos(a),178*sin(a)],[59,222*cos(a),222*sin(a)],13,6,trim,{n:5});
      k.limb([59,222*cos(a),222*sin(a)],[162,134*cos(a),134*sin(a)],6,11,steel,{n:6});
      k.limb([139,143*cos(a),143*sin(a)],[209,80*cos(a),80*sin(a)],16,8,red,{n:6});
    }
    k.torus(175,10,steel,{at:[-138,0,0],rot:[0,PI/2,0],n:36});
    k.torus(179,2,trim,{at:[-131,0,0],rot:[0,PI/2,0],n:36});
    for(const y of [-79,79]){
      k.limb([112,y,64],[191,y,142],18,17,black,{n:8});
      k.torus(12,4,trim,{at:[200,y,140],n:16});
    }
  });
  obj.add(cage);
  return obj;
}

function rim(s:FilmSet){
  s.gate=16/9;
  s.light('#ffe5ce',2.32,'#98a9fc','#372454',1.33,[-.46,.74,.65],
    {rim:'#8aacf3',shade:'#121543',warm:'#ff9538',reach:2140});
  s.para=.3;
}

export function breakaway(s:FilmSet) {
  rim(s);
  expanse(s,'luna');
  s.drift(451,[2800,1160,1530],3.55,'#96cdff',[-36,4,-2]);
  const stone=mountain(s,-226,0,0);
  const picket=s.craft(VESSELS.picket!(),622,0,0,.02,1.64,{thrust:.48,limp:true});
  const lines=([-1,1] as const).map(sign=>({
    sign, time:sign===1?SUN.cut:SUN.cut+.86,
    base:flex(s,4.47,trim), top:flex(s,4.43,steel)
  }));
  s.tick(({t})=>{
    const free=ease(t,3.49,9.7);
    picket.position.set(622+19*t+184*free,-331*free,-411*free);
    picket.rotation.z=-1.55*free;
    picket.rotation.x=free*2.93;
    stone.position.set(-226+19*t+44*free,28*free,-6*free);
    stone.rotation.x=.043*t+.3*free;
    stone.rotation.z=.021*t;
    for(const l of lines){
      const d=t-l.time;
      const pull=ease(d,0,.47);
      const end=at(stone,202,l.sign*79,140);
      const winch=at(picket,-105,l.sign*12,18);
      const joint=end.clone().lerp(winch,.59);
      joint.y-=4+1.2*sin(t*7.3);
      const snap=58*Math.exp(-max(0,d)*2.65)*sin(max(0,d)*24);
      const left=joint.clone().lerp(end,pull*.64).add(vec(0,l.sign*(snap+pull*78),-32*pull));
      const right=joint.clone().lerp(winch,pull*.68).add(vec(0,-l.sign*(snap+pull*91),52*pull));
      const sweep=l.sign*pull*(15+18*cos(d*5));
      l.base.pose(end,left,241,sweep);
      l.top.pose(winch,right,166,-sweep);
    }
    const wide=ease(t,3.61,10.76);
    const p=ease(t,0,3.81);
    if(t<3.71){
      const eye:V3=[-114+184*p,99-58*p,742-177*p];
      s.cam(eye,eye,[129+64*p,6,90],undefined,29);
    }else{
      const eye:V3=[-641-151*wide,179-212*wide,1471+128*wide];
      s.cam(eye,eye,[165-65*wide,-12,0],undefined,32.74);
    }
  });
  s.blast(292,32,91,27,SUN.cut).blast(316,-33,93,29,SUN.cut+.86);
  s.jolt(SUN.cut,.47).jolt(SUN.cut+.86,.29);
}

export function ashFall(s:FilmSet){
  rim(s);
  const sky=cosmos(s,'navy');
  home(sky,{x:.67,y:.44,r:.315,tilt:.41,light:-2.33},.81);
  world(sky,'moon',{x:-.01,y:2.9,r:2.27,light:-1.88,full:-.67,dim:.42});
  const dist=dice(122);
  const wake=s.make('Cooling fragments',k=>{
    for(let i=0;i<349;i++){
      const x=dist()*2120-1060,y=(dist()-.5)*742+104*sin(x*.00456);
      const z=dist()*1882-1595,size=.37+dist()**5*10;
      const hot=i%4===0;
      k.limb([x,y,z],[x+.75*size,y-1.23*size,z-size],size,.42*size,
        hot?'#ff9854':i%2?'#433548':'#695568',{n:5,glow:hot?2:0,bare:true});
    }
  });
  const bit=s.make('Ramscoop',lamp,244,219,-53,0,.63);
  bit.rotation.y=-.81;
  const h=s.craft(orihime(),-143,-61,-787,.45,1.29,b=>({thrust:.093+.033*sin(b.t),power:0}));
  s.tick(({t})=>{
    bit.position.set(-423-t*19,12+20*t,t*13-106);
    bit.rotation.x=.87+t*.19;
    bit.rotation.z=.64-t*.15;
    wake.position.set(6*t,3*t,11*t);
    h.position.x=-396+17*t;
    h.rotation.z=.16-.044*pulse(t,2.73,2);
  });
  s.cam([-55,18,660],[56,64,811],[-4,62,12],[41,39,-21],33.41);
}
