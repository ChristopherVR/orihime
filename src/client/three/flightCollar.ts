import * as THREE from 'three';
import { WASH, type Kit, type V3 } from './toon.ts';

const { PI, cos, sin }=Math;
const DEG=PI/180, TURN=PI*2;

function fleece(k:Kit, s:number, at:(x:number,y:number,z:number)=>V3, rot:V3) {
  const g=new THREE.SphereGeometry(1,31,21);
  const radius=(x:number,y:number,z:number)=>{
    const angle=Math.atan2(z,x);
    const crown=Math.sqrt(Math.max(.0001,1-y*y));
    return 1+.067*sin(7*angle+2*s*y)*crown+.025*sin(17*angle-1.3*y)*crown+.044*sin(x*6+z*8+3*y);
  };
  const point=(x:number,y:number,z:number,d=0):V3=>{
    const r=radius(x,y,z)+d;
    return [3.07*x*r, 2.41*y*r, 2.7*z*r];
  };
  const shade:number[]=[];
  const a=g.getAttribute('position');
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    const light=y+.09*x+.17*cos(19*z-6*y+3*x)+.081*sin(34*z+2*x);
    shade.push(light<-.36?.36:light<-.23?.58:light<.67?.978:1.107);
    a.setXYZ(i,...point(x,y,z));
  }
  g.computeVertexNormals();
  k.add(g,'#e8c49b',{at:at(.75,-.23,3.13),rot,gloss:WASH,
    tint:Float32Array.from(g.index!.array,i=>shade[i]!)});
  // Accents across the division between the golden tips and the soft
  // umber undercoat. Stagger and tilt the ends to follow the wool.
  for(let i=0;i<19;i++){
    const t=i*TURN/19, tilt=.147*sin(i*3.8), off=.19*sin(7.74*i);
    const p=(a:number,h:number,d:number):V3=>{
      const y=h+off, r=Math.sqrt(1-y*y), u=a+t;
      const [x,v,z]=point(cos(u)*r,y,sin(u)*r*s,d);
      return at(.75+x,-.23+v,3.13+z*s);
    };
    k.lock([p(-tilt,.17,-.1),p(-tilt*.37,-.14,-.015),p(tilt*.22,-.26,.01),p(tilt,-.52,.019)],.27+.124*cos(1.7*i),
      i%3?'#e6c098':'#f2cfa5',{n:6,tip:.004,bare:true,gloss:WASH});
    if (i%2) k.lock([p(-.08,-.68,-.102),p(.017,-.42,-.01),p(.11,-.21,.057)],.18,'#98735e',
      {n:5,tip:.004,bare:true,gloss:WASH});
  }
  g.dispose();
}

/** Juno's headset rests inside a sheepskin flight collar. */
export function flightCollar(k: Kit) {
  const sections = 112, ring = 19;
  const at = (u:number, a:number, extra=0):V3 => {
    const b = (31 + 298*u) * DEG;
    const front = Math.max(cos(b),0);
    const tuft = .1*sin(111*u + 1.8*sin(17*u+a) + a) + .17*cos(146*u + a*3) + .094*sin(a*5-u*31);
    const taper = Math.sqrt(Math.max(.001,1-Math.max(0,1-Math.min(u,1-u)*18)**2));
    const r = taper * (2.12 + .45*front + tuft) + extra;
    const depth = r * cos(a);
    return [cos(b)*(10.69+depth), 34.89-cos(b)*1.76+r*sin(a)*.927, sin(b)*(9.68+depth)];
  };
  const pos: number[] = [], idx: number[] = [], shade: number[] = [];
  for(let i=0;i<=sections;i++) for(let j=0;j<ring;j++) {
    const u=i/sections, a=j/ring*TURN;
    pos.push(...at(u,a));
    const light = sin(a)+.19*sin(83*u+a);
    shade.push(light<-.4 ? .34 : light<-.24 ? .63 : light<.77 ? 1 : 1.13);
    if (i<sections) {
      const p=i*ring+j,q=i*ring+((j+1)%ring);
      idx.push(p,q,p+ring, q,q+ring,p+ring);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx);
  g.computeVertexNormals();
  k.add(g,'#e1c29f',{gloss:WASH,tint:Float32Array.from(idx,i=>shade[i]!)});
  for(let i=0;i<59;i++){
    const u=(1.3+i+.29*sin(11*i))/61;
    const start=.41+.29*sin(i*5.3);
    const end=.22+.33*Math.abs(cos(i*7.2));
    k.lock([at(u-.005,start,-.36),at(u,start*.37,.12),at(u+.006,-.13,.17),at(u+.009,-end,.15)],.42+.18*sin(i*2.67),
      i%4 ? '#e7cba9' : '#dec3a1',{bare:true,n:5,tip:.016,gloss:WASH});
    if (u<.26 || u>.74) k.lock([at(u-.01,.36,-.16),at(u,.24,.05),at(u+.007,.17,.127),at(u+.011,.04,.24)],.24,
      '#edd0a9',{bare:true,n:4,tip:.046,gloss:WASH});
  }
  for (const s of [-1, 1]) {
    // The cushions face the neck. The hinge and metal rim turn with
    // the ear cup, whose back nestles in the sheepskin collar.
    const rot:V3=[s*.321,s*.17,.34];
    const angle=new THREE.Euler(...rot);
    const at=(x:number,y:number,z:number):V3=>new THREE.Vector3(x,y,s*z).applyEuler(angle)
      .add(new THREE.Vector3(7.21,34.74,s*3.10)).toArray();
    const bridge = new THREE.CatmullRomCurve3([at(0,1.74,.6), at(-1.46,2.16,1.12),
      [3.41,37.56,s*5.63],[.45,37.84,s*6.26],[-4.41,37.63,s*5.1],[-5.87,37.56,0]]
      .map(p=>new THREE.Vector3(p[0],p[1],p[2])));
    k.add(new THREE.TubeGeometry(bridge,26,.8,9),'#212033',{gloss:.26});
    k.ball(2.51,3.19,1.54,'#201c29',{at:at(0,0,0),rot,n:21,gloss:WASH});
    k.ball(2.11,2.84,.95,'#443944',{at:at(0,0,-.82),rot,n:18,gloss:WASH});
    const hoop = (radius:number,z:number,w:number,color:string,gloss=WASH) => {
      const curve = new THREE.CatmullRomCurve3(Array.from({length:20},(_,i) => {
        const a=i*TURN/20;
        return new THREE.Vector3(...at(radius*cos(a),1.3*radius*sin(a),z));
      }),true);
      k.add(new THREE.TubeGeometry(curve,32,w,6,true),color,{bare:true,gloss});
    };
    hoop(2.42,.68,.29,'#56494c');
    hoop(2.42,.58,.136,'#aa9390');
    hoop(2.48,.39,.088,'#ddceb3',.53);
    hoop(2.37,-.55,.19,'#443b49');
    hoop(1.76,-1.21,.44,'#201926');
    hoop(1.61,-1.51,.11,'#372833');
    fleece(k,s,at,rot);
    k.box(.62,1.57,.91,'#cbbba2',{at:at(2.54,-.76,.48),rot,r:.141,bare:true,gloss:.59});
    k.box(.74,.42,.87,'#706a6f',{at:at(2.54,-1.21,.51),rot,r:.11,bare:true});
  }
}
