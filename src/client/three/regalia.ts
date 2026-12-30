/** The three vanes of the Regency. Repeat the shape of the shoulder
 * guards in a mitred placket, then suspend a sunstone over the joint. */
import { wardenClasp, wardenTunic } from './vaneCoat.ts';
import type { HeadLook } from './heads.ts';
import type { Form } from './sculpt.ts';
import { tinge, type Kit, type V3 } from './toon.ts';

const { PI, sin, cos } = Math;
const gold = '#f5bf65';
const iron = '#c3cbda';
export const court = (l: HeadLook) => l.sculpt === 'vael' || l.sculpt === 'tessaly' || l.sculpt === 'corvane';

function stone(k: Kit, x:number, y:number, z:number, size:number, c:string, h:string) {
  for (const [out,s,color] of [[0,1.21,'#261731'],[.23,1,c],[.46,.74,'#3a1024'],[.57,.58,h]] as const) {
    const w = size*s;
    k.slab([[0,1.42*w],[-w,0],[0,-1.61*w],[w,0]],.38*size,color,
      { rot:[0,PI/2,0], at:[x+out*size,y,z], gloss:.59, bevel:w*.09, bare:!!out });
  }
  k.ball(.27*size,.16*size,.089*size,'#ffe7b4',{at:[x+size*.76,y+size*.19,z+.13*size],bare:true,glow:1.43,n:6});
}

export function clasp(k:Kit, l:HeadLook) {
  if(l.sculpt==='tessaly')return wardenClasp(k);
  stone(k,9.97,4.84,0,2.17,l.sculpt==='corvane'?iron:gold,'#e54530');
}

export function cuirass(k: Kit, f: Form, l: HeadLook) {
  if(l.sculpt==='tessaly')return wardenTunic(k,f);
  const general = l.sculpt === 'corvane';
  const regent = l.sculpt === 'vael';
  const metal = general ? iron : gold;
  const enamel = regent ? '#7a192f' : general ? '#344746' : '#681d46';
  const liner = general ? '#192132' : '#2a112b';
  for (const s of [-1,1]) {
    const angle = (h:number) => s*(.221 + .381*h + .184*sin(h*PI));
    const panel = (u:number,v:number):[number,number] =>
      [6+v*27.38-u*2.17, angle(v)*(1.4-.92*u)];
    k.add(f.shell(panel,{out:2.71,nu:7,nv:15,thick:1.52}),enamel);
    k.add(f.seam(v=>panel(0,v),.17,2.76,18),metal,{gloss:.64});
    k.add(f.seam(v=>panel(.94,v),.35,2.76,18),metal,{gloss:.64});
    k.add(f.seam(v=>panel(.81,v),.14,2.78,18),liner,{bare:true});
    for(let i=0;i<3;i++) {
      const origin=general ? 7 : 14;
      const y=origin+i*(general?7:4.21);
      const ridge=(u:number):[number,number] =>
        [y+u*(general ? 3.6 : 6)+1.11*u*u,s*u*(general?1.32:.75+i*.18)];
      k.add(f.shell((u,v)=>{
        const [a,b]=ridge(u);
        return [a+(general?2.77:.77)*(1-u*.71)*v,b];
      },{out:3.28,thick:.91,nu:13,nv:3}),general ? (i===2 ? '#707387':'#465764') : metal,{gloss:.47});
      k.add(f.seam(ridge,.14,3.37,15),tinge(metal,general?.13:-.27),{bare:true});
    }
    if (regent) for(let i=0;i<3;i++){
      // A pair of chains between the pin and epaulette.
      const path=(t:number):[number,number]=>[27.21+5.12*t-(5.62+i*1.7)*sin(t*PI),s*(.13+t*1.14)];
      k.add(f.seam(path,i===0?.14:.113,4.07,26),i===1?liner:gold,{gloss:.58});
      if(i!==0)continue;
      for(let j=0;j<=7;j++){
        const [y,a]=path(j/7);
        k.ball(.19,.22,.22,metal,{at:f.at(y,a,4.13).toArray() as V3,gloss:.77,bare:true,n:6});
      }
    }
  }
  for (const [a,tone] of [[.31,liner],[.11,metal]] as const)
    k.add(f.shell((u,v)=>[2.31+v*29.13,(u-.5)*a],{out:3.61,thick:.91,nu:6,nv:14}),tone,{gloss:.31});
  const jewel = general ? '#65ac92' : regent ? '#ff5529' : '#e73471';
  for (const [y,width] of [[26.27,2.48],[13.6,1.12]] as const) {
    stone(k,f.at(y,0,3.82).x,y,0,width,metal,jewel);
  }
}

export function courtFan(k:Kit, fan:Form, upper:(a:number)=>number, l:HeadLook) {
  const regent = l.sculpt==='vael';
  const shade = tinge(l.coat,-.31);
  for(const s of [-1,1]) for(let i=0;i<6;i++){
    const a=(87+16.6*i)*PI/180;
    const seam=(v:number):[number,number] => [33.8+(upper(a)-34.11)*v,s*(a+.12*v-.14)];
    for(const relief of [-1.52,.11]) {
      k.add(fan.seam(seam,.129,relief,11),regent ? gold : l.trim, {gloss:.4,bare:true});
      k.add(fan.seam(t=>{const [y,b]=seam(t);return [y,b+s*.026];},.093,relief,11),shade,{bare:true});
    }
  }
  for (const over of [-1.57,.093]) k.add(fan.seam(t=>{
    const b=(78+204*t)*PI/180;
    return [upper(b)-2.14-.6*cos(12*b),b];
  },.188,over,55),regent?gold:l.trim,{bare:true});
}

/** A double braid of bullion hangs from the left shoulder. */
export function braid(k:Kit, f:Form, l:HeadLook) {
  const command=l.extra==='beard';
  for(let i=0;i<3;i++) {
    const path=(t:number):[number,number] => [29.2+3.4*t-(6.33+i*1.94)*sin(t*PI),.42+t*(command?.92:1.05)];
    k.add(f.seam(path,i===0?.27:.19,3.12,22),i===1?'#a96628':gold,{gloss:.55});
    if(i===0)k.add(f.seam(t=>{
      const [y,a]=path(t);
      return [y+.21*sin(t*104),a];
    },.093,3.32,49),'#fff0bb',{bare:true});
  }
  for(const [h,b] of [[29.25,.4],[31.37,1.39]] as const)
    k.ball(.98,.95,1.04,gold,{at:f.at(h,b,3.21).toArray(),gloss:.75});
}
