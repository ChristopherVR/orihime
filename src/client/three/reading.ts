import * as THREE from 'three';
import { PIER } from '../../story/nightforge.ts';
import type { Glove } from './fitting.ts';
import { glove, imprint, keepPlace } from './keptPlace.ts';
import { at, ease, pulse, vec } from './lastWatch.ts';
import { SEAT } from './passageBoat.ts';
import type { Figure3 } from './people.ts';
import { page } from './post.ts';
import type { FilmSet } from './stages.ts';
import { paperGrip, pressPaper } from './paperGrip.ts';

const {PI,sin,cos}=Math;
export const turn=PIER.turn-PIER.letter,place=PIER.place-PIER.letter;

function grasp(g:Glove,leaf:ReturnType<typeof page>,side:number,u:number,depth:number,
  release=0,travel=0) {
  const grip=paperGrip(g,leaf.root,leaf.width,u,0,release,depth);
  if(travel>0){
    grip.point.lerp(vec(-14.56,46.06,-13.2),travel);
    grip.point.y+=4.3*sin(PI*travel);
    grip.align.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.048,PI/2,0,'YZX')),travel);
  }
  pressPaper(g,grip,[-3,42,side*29.78],travel);
}

export function correspondence(s:FilmSet,reader:Figure3){
  const letter=page(s),drawing=page(s,true);
  const left=glove(s,reader,'L','#f6eee1','flight'),right=glove(s,reader,'R','#f6eee1','flight');
  const spot=imprint(s);
  const placeHand=place-1.21;
  const from=vec(-14.56,46.06,-13.2);
  const rest=vec(-20.13,SEAT+.041,-4.52);
  const props=[letter.root,drawing.root,left.hand,right.hand,spot];
  return {props,pose(t:number){
    const reading=ease(t,1.11,3.78);
    const slide=ease(t,turn-.75,turn+1.01);
    const returnPage=ease(t,turn+2.12,turn+3.38);
    const open=slide-returnPage;
    const unstack=ease(t,turn+2.51,turn+3.38);
    const roll=pulse(t,turn,.71)-.69*pulse(t,turn+2.82,.5);
    const release=ease(t,turn+3.34,turn+3.91);
    const out=ease(t,turn+3.8,placeHand);
    const lower=ease(t,turn+2.96,place+1.44);
    const gust=.53+.24*sin(t*1.7)+.11*sin(t*3.86+.42)+.31*pulse(t,11.29,.63)+.49*pulse(t,28.6,.9);
    const x=11.74+9.03*open+3.96*lower+.37*sin(1.91*t);
    const y=51.47+9.16*reading-1.91*open-10.89*lower+.361*sin(t*2.79);
    const z=-24.93-5.45*reading+4.02*lower+3.46*open-.74*roll+.41*sin(t);
    letter.root.position.set(x,y,z);
    letter.root.rotation.set(-.881+.281*reading-.47*lower+.057*cos(1.75*t),
      .025-.071*open-.117*lower+.016*cos(t*1.8),-.043-.078*open-.042*lower+.024*sin(2.39*t),'YXZ');
    // Slide the little card behind the letter again, far enough to
    // catch under the other fingertips before the thumb lets go.
    drawing.root.position.copy(at(letter.root,-5.84-open*15.22+unstack*4.11,-1.62+4.76*open+.92*unstack,
      -.088-.76*open+.035*unstack));
    drawing.root.quaternion.copy(letter.root.quaternion);
    drawing.root.rotateZ(.164*open);
    drawing.root.rotateY(-.051*open);
    letter.flutter(t,gust,open);
    drawing.flutter(t,gust,open);
    grasp(right,letter,1,-6.33,.027*unstack);
    if(t<placeHand){
      spot.visible=false;
      grasp(left,drawing,-1,-4.87,0,release,out);
    }else{
      const settle=ease(t,placeHand,place);
      keepPlace(left,from,rest,settle,PI/2+1.026,[-3,42,-29.78+19.78*settle],spot,PI/2);
    }
  }};
}
