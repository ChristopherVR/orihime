/** His blue duffle from the race. X runs up the placket, Z across the
 * shoulders. One cuff slips out between the hem and the lining. */
import * as THREE from 'three';
import { ease, pulse } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import type { Kit, V3 } from './toon.ts';

const {sin,cos,PI,abs}=Math;
const wool='#1a5986',rib='#1d466d',sea='#3483a8',ink='#091939',thread='#ffc36d';
const skew=(x:number)=>.41*sin(x*.49)+.047*x;
function folded(k:Kit){
  // The front and lining turn back at different angles.
  k.loft([[-13,6.67,-1.91,-1.74],[-12.44,9.82,-3.21,-.49,2.1],[-8.72,11.54,-3.84,.13,2.6],
    [-4.3,12.9,-3.7,.9,3],[-.31,12.28,-3.81,1.17,3.3],[5.87,12.7,-3.24,.91,2.3],[9.13,8,-1.87,.46]],rib);
  k.loft([[-13.07,8.71,-1.72,-1.68],[-12.84,10.32,-1.73,.11,4],
    [-5.72,13.06,-1.74,1.23,5],[7.85,12.28,-1.16,1.02,4],[9,9,-.36,.7]],ink);
  const layer:Parameters<Kit['loft']>[0]=[[-13.85,8.71,-.21,-.19],[-13.55,11.13,-1.13,1.78,2.7],
    [-12.39,12.97,-1.26,2.84,3.5]];
  for(let x=-11;x<=8;x++)
    layer.push([x,12.75+.51*sin(1.6+x*.5),-1.3+.89*sin(x*.41),3.78-.015*x*x+.1*cos(x*.65),4.81]);
  layer.push([9.76,11.04,.09,2.86],[10.84,7.3,1.62,2.04]);
  k.loft(layer,wool,{n:48,paint:(c,p)=>{
    const light=.67+.35*pulse(p.x,-7.7,3.37)+.08*cos(p.z*1.68+p.x*.4);
    c.multiplyScalar(light*(.61+.56*ease(p.y,.21,2.95)));
  }});
  // A soft roll around the open hood and a flash of the lining.
  k.loft([[5.84,4.74,3.14,3.37],[7.78,7.78,2.17,4.61,2.6],
    [9.03,9.63,2.37,5.33],[11.62,8.35,1.1,5.14],[13.64,5.76,2.58,3.61]],rib);
  k.ball(3.28,.49,5.42,ink,{at:[9.91,5.01,.17]});
  for(const d of [-1,1]){
    k.lock([[11,4.37,7.13*d],[8.87,5.49,7.55*d],[7.42,5.53,4.3*d],[6.27,4.83,2*d],[5.12,3.68,.52*d]],.76,sea);
    k.lock([[10,5.35,6.38*d],[8,5.81,5.38*d],[6.51,5.19,2.44*d]],.206,thread,{bare:true,n:8});
    // Creases climbing in from the corner and a narrow welt pocket.
    const z=10.63*d;
    k.lock([[-12.69,2.02,z],[-11.09,2.25,z*.91],[-8.21,2.84,z*.84],[-5.54,3.24,z*.77]],.41,sea,{n:12});
    k.lock([[-12.17,1.91,z*1.06],[-9.11,2.49,z*.97],[-7.49,2.98,z*.84]],.217,ink,{n:10,bare:true});
    k.lock([[-8.65,2.79,z*.61],[-7.08,3.12,z*.75],[-4.59,3.47,z*.938]],.316,rib);
    k.lock([[-8.54,2.9,z*.6],[-7.01,3.19,z*.71],[-4.66,3.52,z*.936]],.163,sea,{bare:true});
  }
  for(let j=-9;j<=9;j++)
    k.limb([-13.77,1.21,j],[-13.81,1.17,j+.51],.072,.07,'#6295b6',{n:5,bare:true});
  k.lock([[-13.82,1.15,0],[-12.01,2.83,0],[-7.83,2.96,0],[-4.33,3.63,0],[0,3.96,0],[6.1,3.56,0]],.19,ink,{n:24});
  for(let i=0;i<3;i++){
    const x=4.26-6.38*i,y=3.78-.015*x*x;
    for(const d of [-1,1]){
      k.box(2.04,.49,2.44,'#482539',{at:[x,y,d*4.05],rot:[0,.037,-.031*x],r:.238});
      k.lock([[x-.13,y+.28,d*4.09],[x-.43,y+.53,d*2.28],[x,y+.62,.14]],.157,'#ce8647',{n:12});
      k.lock([[x+.12,y+.3,d*4.09],[x+.45,y+.42,d*2.14],[x+.16,y+.55,.19]],.132,thread,{n:12});
    }
    k.limb([x-1.44,y+.67,.39],[x+1.11,y+.65,-.18],.5,.418,'#ffd697',{n:10});
    k.limb([x-.42,y+.68,.13],[x-.08,y+.67,.073],.518,.5,'#70422b',{n:10,bare:true});
  }
}

function sleeve(k:Kit){
  // A broad concertina at the elbow. The empty cuff collapses into an oval.
  k.loft([[-7.33,2,-1.09,.47],[-6.64,3.21,-1.92,1.76,2],[-5.67,4.05,-1.93,2.04],
    [-2.6,4.17,-2.43,2.6],[3,3.1,-1,1]],rib);
  const rows=[[-4.7,.3,-.61,2.81,1.67],[-6.22,-1.21,-.46,4.19,2.17],[-7.07,-2.54,-.16,3.81,2.49],
    [-7.22,-3.58,-.53,4.21,2.8],[-7.47,-5.7,-.96,3.67,1.93],[-7.72,-6.45,-1.21,3.86,1.82],
    [-8.27,-10.53,-1.93,3.67,1.57],[-8.36,-10.81,-1.99,3.42,1.51],[-8.36,-10.81,-1.99,2.89,1.04],
    [-8.14,-8.23,-1.68,2.46,.77]] as const;
  const point=(i:number,a:number,extra=0):V3=>{
    const [x,y,z,w,h]=rows[i]!;
    return [x+(h+extra)*cos(a)+.39*sin(a),y+.38*sin(a)-.42*cos(a),z+(w+extra)*sin(a)];
  };
  for(let r=0;r<rows.length-1;r++){
    const p:number[]=[],q:number[]=[];
    for(let j=0;j<24;j++){
      const a=j*PI/12;
      p.push(...point(r,a),...point(r+1,a));
      const b=j*2,n=(b+2)%48;
      q.push(b,n,b+1,b+1,n,n+1);
      if(r===5) k.limb(point(r,a,.04),point(r+1,a,.04),.068,.073,'#5383a1',{bare:true,n:5});
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setIndex(q);
    g.computeVertexNormals();
    k.add(g,r>=7?ink:r===5?rib:r===4||r===6?thread:wool,{bare:r===5});
  }
  k.lock([[-9,.96,-.17],[-9.47,-1.67,-1.94],[-9.49,-3.72,-3.17]],.207,sea);
  k.lock([[-8.67,-2.32,1.85],[-9.73,-3.18,.31],[-9.93,-3.62,-1.11]],.321,sea);
}

function drape(at:THREE.Vector3,x:number,y:number,z:number) {
  const loop=ease(-x,6.42,14);
  const side=ease(abs(z),8.88,13.4);
  const crease=.27*sin(.58*z+.14*x)+.28*sin(x*.31+.43*z);
  const drop=loop*(2.46+.93*sin(z*.61)) + side*(.97+.38*cos(x*.55));
  return at.set(x+loop*(.98*cos(.49*z)-.11*z)+.29*side,
    y+crease*ease(-x,3.5,8.63)-drop,z+skew(x)*(.27+.73*loop));
}

/** Two small compression shapes and a hanging hem. Touch a private copy
 * of each mesh so a replay cannot deform the cached wardrobe. */
export function duffle(s:FilmSet){
  const coat=s.make('His folded coat',folded);
  const weights:number[][]=[];
  for(const obj of coat.children){
    const mesh=obj as THREE.Mesh;
    const geo=mesh.geometry=mesh.geometry.clone();
    s.own(geo);
    const p=geo.getAttribute('position');
    const n=geo.getAttribute('normal') ?? geo.getAttribute('onorm');
    const v=new THREE.Vector3(),dx=v.clone(),dz=v.clone(),normal=v.clone();
    const ds=.001;
    const layer=()=>new THREE.BufferAttribute(new Float32Array(3*p.count),3);
    const poses=[layer(),layer(),layer()];
    const colour=geo.getAttribute('color');
    const shadows=geo.hasAttribute('normal')?[layer(),layer(),layer()]:null;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      const loop=ease(-x,6.42,14);
      const side=ease(abs(z),8.88,13.4);
      drape(v,x,y,z);
      drape(dx,x+ds,y,z).sub(v).divideScalar(ds);
      drape(dz,x,y,z+ds).sub(v).divideScalar(ds);
      // The y derivative stays (0,1,0), so the other two columns
      // give the normal transform at the fold.
      const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
      const det=dx.x*dz.z-dx.z*dz.x;
      normal.set(nx*dz.z-ny*(dx.y*dz.z-dz.y*dx.z)-nz*dx.z,
        det*ny,nz*dx.x-ny*(dx.x*dz.y-dx.y*dz.x)-nx*dz.x).normalize();
      n.setXYZ(i,normal.x,normal.y,normal.z);
      p.setXYZ(i,v.x,v.y,v.z);
      const weight=ease(y,-.58,2.79)*pulse(x,1.33,6.44);
      poses[0]!.setXYZ(i,0,-.41*weight*pulse(z,-7.3,3.47),0);
      poses[1]!.setXYZ(i,0,-.5*weight*pulse(z,7.41,3.46),0);
      poses[2]!.setXYZ(i,.57*loop,-1.56*loop-.68*side,.26*loop);
      if (shadows) {
        const shade=-.79*ease(y,1.5,3.4)*pulse(x,.34,5.13)*pulse(abs(z),8.19,3.49);
        shadows[z<0?0:1]!.setXYZ(i,colour.getX(i)*shade,colour.getY(i)*shade,colour.getZ(i)*shade);
      }
    }
    geo.morphTargetsRelative=true;
    geo.morphAttributes.position=poses;
    if(shadows)geo.morphAttributes.color=shadows;
    geo.computeBoundingSphere();
    mesh.updateMorphTargets();
    weights.push(mesh.morphTargetInfluences!);
  }
  const cuff=s.make('Loose sleeve',sleeve);
  coat.add(cuff);
  return {coat,pose(t:number,carry:number,settle:number,fold:number,take:number){
    for(const w of weights){
      w[0]=fold;
      w[1]=take;
      w[2]=carry;
    }
    const swing=Math.sin(2.95*(t-55.34))*pulse(t,56.22,1.67);
    cuff.position.set(-9.63,-2.85-1.23*carry,-6.01-.69*carry);
    cuff.rotation.set(-.1+.24*swing-.19*settle,.14-.18*swing,-.23+.12*carry-.153*settle+.11*swing);
  }};
}
