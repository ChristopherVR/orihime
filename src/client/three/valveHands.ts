/** The two handles are parallel to Z. Curl around the *outside* of
 * each crank, then cup the other glove from the side to take over. */
import type { Vector3 } from 'three';
import { PIER } from '../../story/nightforge.ts';
import { fitting } from './fitting.ts';
import { hold, offset, pad } from './gestures.ts';
import { at, ease, pulse, vec } from './lastWatch.ts';
import type { Figure3 } from './people.ts';
import type { FilmSet } from './stages.ts';

const {PI,sin,cos}=Math;
// Keys relative to Kaito's moving wrist, from first contact through
// the turn of the palm. Each row is wrist X/Y/Z, roll/yaw/pitch, four
// thumb controls and the flexion of the three finger joints plus spread.
const support=[
  [-14.26,3.078,5,1.013,.094,-.125,1.007,.238,.261,.863,.04,.247,.159,.018],
  [-14.53,2.583,5.246,1.216,.034,-.149,.945,.226,.144,.822,.108,.262,.154,.02],
  [-15.15,1.241,4.986,1.589,.015,-.173,.788,.083,.091,.657,.116,.231,.133,.015],
  [-16.21,-.731,4.75,2.152,.042,-.083,.779,.06,.187,.643,.145,.162,.103,.015],
  [-15.48,-1.594,4.19,2.324,-.023,-.004,.779,.05,.239,.651,.222,.217,.117,.015],
] as const;
function cradle(lift:number) {
  const phases=[0,.155,.435,.841,1] as const;
  const j=phases.findLastIndex(u=>u<lift);
  const i=Math.max(j,0);
  const amount=(lift-phases[i]!)/(phases[i+1]!-phases[i]!);
  return support[i]!.map((a,k)=>a+amount*(support[i+1]![k]!-a));
}

export function valveHands(s:FilmSet,vane:Figure3,kaito:Figure3) {
  const his=fitting(s,kaito,'L','flight','#f6eee1','Arden at valve');
  const far=fitting(s,vane,'L','regency','#44203e','Vane at valve');
  const near=fitting(s,vane,'R','regency','#44203e','Vane second hand');
  return {
    props:[his.hand,far.hand,near.hand],
    pose(t:number,left:Vector3,right:Vector3){
      const up=ease(t,PIER.stand,PIER.raised);
      const first=ease(t,125.23,128.55);
      const meets=ease(t,126.62,129.09);
      const advance=ease(t,157.87,PIER.lift);
      const lift=ease(t,PIER.lift+.34,163.91),slip=ease(t,PIER.hold,171.03);
      const away=ease(t,170.03,173.64),alone=ease(t,168.46,171.96);
      const run=t>=186.83;
      far.hand.visible=t>=PIER.memoryIn;
      if(far.hand.visible){
        const show=ease(t,123.36,124.02)-ease(t,124.36,125.53);
        const free=at(vane.root,28-13*up+9.5*show,51+7*up+5*show,-15.6-6*show);
        const high=left.clone().add(vec(-offset,pad,0));
        free.lerp(high,first);
        free.y+=19.4*sin(PI*first)+6.15*first*(1-ease(t,127.79,128.61));
        far.wrist(free,.36*show,-.86*(1-first)+.55*show,0,[-8,61,-28]);
        hold(far,.32*(1-first)-.24*show+ease(t,128.04,128.62),ease(t,127.79,128.61));
      }
      // Kaito's thumb comes free first. They keep contact for a breath
      // after his hand has cleared the handle.
      const grip=right.clone().add(vec(offset,pad,0));
      const hesitate=pulse(t,165.51,1.43);
      const uncurl=ease(t,PIER.lift+.16,162.76);
      const offer=lift*(1-slip);
      const lower=ease(t,164.38,167.59)*(1-ease(t,170.18,171.6));
      const open=grip.clone().add(vec(1.7*lift+9.79*slip,7.43*lift-1.29*hesitate-4.6*slip-3.16*lower+1.94*pulse(t,169.58,.46),1.6*lift+3.18*lower));
      const turn=ease(t,184.41,186.78);
      his.hand.visible=!run;
      if(!run){
        const start=at(kaito.root,7.71+sin(t*2.44),57.7+cos(t*2.47),-21.6);
        const pass=at(kaito.root,12.08-4.41*turn,56.7+3.11*turn,-21.8);
        const pos=start.lerp(open,meets).lerp(pass,away);
        pos.y+=13.87*sin(PI*meets)+1.42*sin(PI*away)+7.63*meets*(1-ease(t,128.34,129.17));
        const closed=.31*(1-meets)+ease(t,128.61,129.185)-.897*uncurl+.163*away;
        his.wrist(pos,PI-.34*(1-meets)+(.2-1.59*turn)*away,
          -1.23*(1-meets)-away*1.13-.31*slip*(1-away)+.18*offer,
          .41*(1-meets)+.31*away+.176*offer,[-11,57,-32]);
        hold(his,closed,ease(t,128.42,129.19)-ease(t,161.26,163.42));
      }
      near.hand.visible=t>=PIER.memoryIn;
      if(near.hand.visible){
        const start=at(vane.root,7+2.23*up,34.68+24.2*up+sin(t*2.83),22.5);
        // Her thumb travels over the back of his hand. The fingers
        // support the outside of his wrist while he opens the fist.
        const p=cradle(lift);
        const support=open.clone().add(vec(p[0]!-19.89*slip,p[1]!-.46*slip,p[2]!+4.6*sin(PI*slip)));
        const seat=right.clone().add(vec(-offset,pad,0));
        const reach=start.lerp(support,advance).lerp(seat,alone);
        reach.y+=17.8*sin(PI*advance)+2.94*sin(PI*alone)+4.33*ease(t,169.3,170.7)*(1-ease(t,171.08,172.24))+1.41*pulse(t,171.58,.173);
        reach.z+=6.63*sin(PI*advance)+.29*pulse(t,162.42,.463)+.335*pulse(t,163,.261)+.141*pulse(t,163.67,.146);
        reach.y+=.243*pulse(t,160.84,.141)+ .127*pulse(t,161.8,.3)+.227*pulse(t,162.411,.126);
        const point=ease(t,158.36,160.87);
        const returnGrip=ease(t,168.93,171.28);
        const engage=point*(1-returnGrip);
        near.wrist(reach,-.43*(1-advance)+p[4]!*engage-.184*sin(PI*alone),
          -1.26*(1-advance)+p[5]!*engage-.097*sin(PI*alone),
          .436*(1-point)+p[3]!*engage,[-13,66,31]);
        if(returnGrip===1)hold(near,ease(t,171.54,172.19),ease(t,171.29,172.22));
        else {
          const free=1-engage;
          for(let i=0;i<4;i++)near.flex(i,(i-1.5)*(.064*free+p[13]!*engage),
            .138*free+p[10]!*engage*[1.18,.97,.91,.99][i]!,
            .248*free+p[11]!*engage*[1.05,.99,.85,.91][i]!,
            .158*free+p[12]!*engage*[.99,1.05,.91,.91][i]!);
          near.oppose(.238*free+p[6]!*engage,.087*free+p[7]!*engage,
            .014*free+p[8]!*engage,.291*free+p[9]!*engage);
        }
        near.hand.userData.touch=t>=PIER.lift && t<=PIER.hold;
        his.shade(near.tips);
        if(!run) near.shade(his.tips);
      }
    },
  };
}
