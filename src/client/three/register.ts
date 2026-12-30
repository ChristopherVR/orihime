/** The register she risks passing to him on Mars. The tip is the pivot
 * of the moving stylus. The column of ink stays with the paper. */
import * as THREE from 'three';
import { fitting } from './fitting.ts';
import { at, brass, ease, ink, lamp, vec } from './lastWatch.ts';
import { paperGrip, pressPaper } from './paperGrip.ts';
import type { Figure3 } from './people.ts';
import type { FilmSet } from './stages.ts';
import { paper } from './stationery.ts';

const {PI,sin,cos}=Math;
const axis=vec(-.69716,.64472,-.31353).normalize();
const nib=vec(7.58,-3.9054,-2.16003).addScaledVector(axis,-5.14);
const orient=new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),axis);
const along=new THREE.Matrix4().makeBasis(vec(0,1,0),vec(0,0,1),vec(1,0,0));
const draw=new THREE.Quaternion().setFromRotationMatrix(along);

function pen(s:FilmSet,vane:Figure3) {
  const barrel=s.make('Vane stylus',g=>{
    g.tube(.024,.23,1.13,'#352a3e',{at:[0,.565,0],n:9,bare:true});
    g.tube(.21,.54,1.93,brass,{at:[0,2.043,0],n:9});
    g.tube(.56,.56,7.11,ink,{at:[0,6.46,0],n:12});
    g.tube(.57,.52,7.24,'#831e43',{at:[0,13.61,0],n:10});
    g.tube(.82,.67,.84,brass,{at:[0,17.59,0],n:9});
    g.ball(.51,.68,.51,lamp,{at:[0,17.93,0],n:8});
    for(const y of [2.84,3.36,9.27,9.84,15.96,16.51])
      g.tube(.61,.61,.29,brass,{at:[0,y,0],n:12,bare:true});
    g.limb([0,11.74,.74],[0,17.21,.68],.15,.23,brass,{n:6});
  });
  const g=fitting(s,vane,'R','regency','#44203e','Writing hand');
  const fingers=[
    [-.0214,.44206,.91242,.45068],[-.0718,.7825,1.05137,.61603],
    [.021,.927,1.073,.759],[.082,1,1.113,.73],
  ] as const;
  for(const [i,[fan,a,b,c]] of fingers.entries())g.flex(i,fan,a,b,c);
  g.oppose(.94302,-.11944,.02687,.1903);
  return {props:[barrel,g.hand],pose(t:number,list:THREE.Group,p:THREE.Vector3){
    const write=ease(t,7.84,9.11)-ease(t,14.46,15.81);
    const away=1-write;
    const lower=ease(t,15.25,17.18);
    const start=at(vane.root,20-11*lower,72-8.03*lower+.57*cos(t*1.72),23-.82*lower);
    const m=new THREE.Quaternion().setFromEuler(new THREE.Euler(.93,vane.root.rotation.y-.22,-.94-.27*lower,'YZX'));
    const tilt=new THREE.Quaternion().setFromEuler(new THREE.Euler(.885+.016*sin(t*8),.018*cos(t*2.1),-.142+.019*cos(6.1*t),'YZX'));
    const yaw=new THREE.Quaternion().setFromAxisAngle(vec(0,0,1),.894+.06*sin(1.5*t));
    const face=list.quaternion.clone().multiply(yaw).multiply(draw).multiply(tilt);
    const aim=at(list,p.x,p.y,p.z);
    const out=ease(away,.557,1);
    const raise=ease(away,0,.68);
    const retreat=at(list,p.x+19.63*raise,p.y+2.03*raise,p.z+5.25*raise);
    start.lerp(aim.lerp(retreat,raise).sub(nib.clone().applyQuaternion(face)),1-out);
    start.y+=1.23*sin(PI*raise);
    start.addScaledVector(at(list,1,0,0).sub(list.position),4.34*sin(PI*out));
    m.slerp(face,1-out);
    const q=new THREE.Euler().setFromQuaternion(m,'YZX');
    g.wrist(start,q.y,q.z,q.x,[-1,72,52]);
    barrel.position.copy(g.hand.position).add(nib.clone().applyQuaternion(m));
    barrel.quaternion.copy(m).multiply(orient);
  }};
}

export function register(s:FilmSet,k:Figure3,v:Figure3) {
  const list=paper(s),stylus=pen(s,v);
  const give=fitting(s,v,'L','regency','#44203e','Pass the list');
  const take=fitting(s,k,'R','flight','#f6eee1','Keep the list');
  const free=fitting(s,k,'L','flight','#f6eee1','Arden coat');
  return {props:[list.root,give.hand,take.hand,free.hand,...stylus.props],pose(t:number){
    const pass=ease(t,26.93,29.19);
    const catchIt=ease(t,28.11,29.72);
    const offer=ease(t,26.67,28.83);
    const letGo=ease(t,29.77,30.63);
    const back=ease(t,30.48,32.5);
    const ready=ease(t,30.41,32.32);
    const inside=ease(t,34.74,36.63);
    const fold=ease(t,32.78,34.64);
    const drop=ease(t,39.43,40.93);
    const prop=list.root;
    prop.position.set(6.42-5.74*pass-14.85*ready,77.66+5.85*pass-4.12*ready+.46*sin(2.2*t),
      1.16+7*pass+5.44*ready);
    prop.rotation.set(-1.23+.171*pass-.142*ready,-.092+.141*pass+.189*ready,1.413-.574*pass+.101*ready);
    list.flutter(t,.33+.15*pass,fold);
    stylus.pose(t,prop,list.write(t));

    const left=paperGrip(give,prop,29,5.04,PI/2,letGo);
    left.point.lerp(at(v.root,8.47,64.63+.46*sin(t*1.92),-23.18),back);
    left.point.y+=2.07*sin(PI*back);
    left.align.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.18,v.root.rotation.y-.15,-1.22,'YZX')),back);
    pressPaper(give,left,[-7,49,-32],back);

    const right=paperGrip(take,prop,22,5.11,PI,1-catchIt);
    const travel=1-offer;
    right.point.lerp(at(k.root,8.91,60.36+.46*sin(t*1.72),23.79),travel);
    right.point.y+=2.56*sin(PI*travel);
    right.align.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(1.18,k.root.rotation.y-.13,-1.22,'YZX')),travel);
    const chest=at(k.root,16.4-7*drop,85.56-24*drop,2.11+21.47*drop);
    right.point.lerp(chest,inside);
    right.align.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(1.41-.31*drop,k.root.rotation.y+1.13-.97*drop,.43-1.69*drop,'YZX')),inside);
    pressPaper(take,right,[-7,52,36],travel+.87*inside);
    prop.visible=inside<.91;
    const pocket=ease(t,32.44,34.17)-ease(t,36.64,37.87);
    free.place(at(k.root,8.13+13*pocket,60.47+18.71*pocket,-21.71+7*pocket),
      k.root.rotation.y-.13-.36*pocket,-1.31+1.62*pocket,.31+.16*pocket,
      .18+.16*pocket,[-8,56,-29],-1.16);
  }};
}
