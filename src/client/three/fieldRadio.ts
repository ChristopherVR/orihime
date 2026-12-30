/** Adeyemi's shore party works off the ship's receiver. */
import { at, brass, digit, ease, front, ink, lamp, navy, pulse, vec } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import type { FilmSet } from './stages.ts';

export function shoreRadio(s:FilmSet,officer:Figure3,answer:boolean) {
  const radio=s.make('Shore radio',k=>{
    const body='#403744',glove='#ded5c6';
    k.box(5.81,12.8,8.38,ink,{r:.82});
    k.box(1.2,10.37,7.86,body,{at:[-2.83,.21,0],r:.38});
    k.box(.61,2.8,5.86,brass,{at:[-3.3,3.48,0],r:.21});
    k.box(.31,2.29,5.11,'#61dacf',{at:[-3.73,3.48,0],r:.17,glow:.63});
    for(let i=0;i<6;i++){
      k.box(.28,.29,4.8,ink,{at:[-3.64,1.17-.76*i,0],r:0});
      k.box(.28,.21,4.8,'#8393a4',{at:[-3.67,1.01-.76*i,0],r:0});
    }
    for(const z of [-2,2]){
      k.tube(1.17,1.09,2,navy,{at:[.56,7,z],n:9});
      k.tube(1.11,1.06,.42,brass,{at:[.56,7.57,z],n:10});
    }
    k.limb([.56,7,-2],[1.02,18,-2],.77,.39,ink,{n:10});
    k.limb([.56,8.57,-2],[.56,9.21,-2],.74,.74,brass,{n:10});
    k.box(1.51,.87,1.11,lamp,{at:[-.33,5.1,4.37],glow:1.4});
    k.tube(1.32,1.27,.83,'#ba4646',{at:[.12,2.74,4.11],rot:front,n:10});
    // The belt clip is on the receiver's outward cheek.
    k.box(4.55,11.55,.46,body,{at:[.07,.03,-4.17],r:.19});
    k.box(2.83,4.37,.54,brass,{at:[.12,2.7,-4.52],r:.28});
    k.box(2.11,3.51,.31,navy,{at:[.12,2.75,-4.69],r:.14});
    k.box(3.64,.83,.96,'#d6a36c',{at:[.12,4.57,-4.71],r:.32});
    k.box(2.83,.62,.69,'#d6a36c',{at:[.12,.69,-4.63],r:.19});
    for(let i=0;i<3;i++)
      k.box(.35,.76+.59*i,.24,'#63f6ec',{at:[-.58+i*.68,2.11+.3*i,-4.87],r:.09,glow:1.3});
    k.limb([-1,-11,-4],[.58,-4.1,-5.86],2.41,2.18,glove);
    k.ball(3.29,3.67,1.84,glove,{at:[1.07,-3.87,-5.28],n:12});
    for(let i=0;i<4;i++) {
      const y=-.13-1.55*i;
      digit(k,[[1.16,y-2,-5.21],[3.37,y,-4.72],[3.86,y+.42,-2.43],[3.84,y+.78,.71-.21*i]],.87,glove);
    }
    digit(k,[[-.62,-5.71,-5.64],[-2.82,-4.13,-5.14],[-4.44,-2.16,-3.78],[-4.39,.56,-2.57]],1.13,glove);
  });
  s.tick(({t})=>{
    const lower=answer?.081*pulse(t,2.71,1.49):ease(t,4.68,6.13)-ease(t,7.21,8.13);
    radio.position.copy(at(officer.root,21+4*lower,101.21-12.36*lower+.66*Math.sin(t*2.39),-12.28));
    radio.rotation.set(.076,officer.root.rotation.y+.32,.094-.224*lower,'YXZ');
    officer.reach('L',at(radio,-1,-11,-4),vec(-.23,-1,-.29));
  });
  return radio;
}
