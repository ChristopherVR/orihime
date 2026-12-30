/** The same boarding sabre and the same approach to the hilt on Mars
 * and Pluto. On Mars Kaito takes his hand away. On Pluto he leaves it. */
import { Euler, Quaternion } from 'three';
import { forge } from './armoury.ts';
import { fitting } from './fitting.ts';
import { basis, closeHand, offset, pad } from './propGrip.ts';
import { at, brass, ease, ink } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import type { FilmSet } from './stages.ts';

const {PI,sin,cos}=Math;
const frame=(q:Quaternion)=>new Euler().setFromQuaternion(q,'YZX');

export function ardenSteel(s:FilmSet,f:Figure3){
  const blade=s.make('Arden family sword',k=>forge(k,'sabre','#8fdcff'));
  const sheath=s.make('Blue scabbard',k=>{
    const band='#bc4a38';
    k.loft([[11,2.99,-3.5,3.6],[14,3.03,-3.43,3.69],
      [27,2.92,-3.21,3.93],[47,2.89,-2.49,4.55],[55,2.78,-1.87,5.37],
      [66,1.16,3.46,7.79],[69,.18,6.7,7.61]],ink,{n:12});
    for(const x of [11.83,14.14,27.46,48.52,55.17,61.62]){
      const y=x<22?0:x<31?.35:x<51?1.14:x<59?1.81:3.94;
      k.tube(3.71,3.71,x<15?1.54:1.22,x===14.14?band:brass,
        {at:[x,y,0],rot:[0,0,-PI/2],n:12,s:[1,1,.84]});
    }
    for(const d of [-1,1]){
      k.limb([14,0,d*2.94],[53,1.55,d*2.79],.28,.34,brass,{n:6});
      k.limb([53,1.55,d*2.79],[64,4.8,d*1.61],.33,.26,brass,{n:6});
    }
    k.limb([62,3.89,0],[68.33,7.49,0],2.46,.79,brass,{n:8});
    k.torus(2.57,.59,brass,{at:[21,3.71,0],n:14});
  });
  const g=fitting(s,f,'R','flight','#f6eee1','Arden sword hand');
  const other=fitting(s,f,'L','flight','#f6eee1','Arden free hand');
  const h=g.hand;
  return {props:[blade,sheath,h,other.hand],
    pose(t:number,amount:number,step:number,urge:number,tight:number){
      const body=f.root;
      const breath=sin(2.27*t);
      const pitch=-.371+.018*breath+.082*step+.049*tight;
      const stance=new Quaternion().setFromEuler(new Euler(-PI/2+.056,PI-.39,pitch,'YZX'));
      const lower=at(body,17.41+.66*step,66.31+.237*breath+.571*step+.89*tight,-9.34);
      sheath.position.copy(lower);
      sheath.quaternion.copy(body.quaternion).multiply(stance);
      blade.position.copy(lower);
      blade.quaternion.copy(sheath.quaternion);

      const approach=ease(amount,0,.76);
      const contact=ease(amount,.63,.982);
      const close=ease(amount,.71,1);
      const free=1-approach;
      const pos=at(body,7.63-4*step+.58*sin(2.03*t),60.41+.41*breath+1.31*step,21.41);
      const socket=at(blade,0,offset+4.38*(1-contact),pad+5.73*(1-contact));
      pos.lerp(socket,approach);
      pos.y+=6.37*sin(PI*approach);
      pos.z+=1.32*sin(PI*approach);
      const orientation=body.quaternion.clone().multiply(new Quaternion().setFromEuler(new Euler(1.11,-.17,-1.27,'YZX')));
      orientation.slerp(blade.quaternion.clone().multiply(basis),approach);
      const q=frame(orientation);
      g.wrist(pos,q.y,q.z,q.x,[.14,61,37]);
      closeHand(g,close,ease(amount,.628,1),free);
      h.userData.holding=amount>=1;

      // An open palm towards Vane, then the hand falls back to the belt.
      const pass=at(body,9.14+4.13*step+23.1*urge,60.51+.56*breath+2.41*step+22.31*urge,
        -23.87+2.14*step+.77*cos(1.86*t));
      other.place(pass,body.rotation.y+.089+.043*step,-1.263+.318*step+1.304*urge,
        .31-.187*urge,.24+.42*urge,[-9,59,-32],-.86-1.67*urge);
    }};
}
