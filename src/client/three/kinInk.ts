/** The last summer on Pluto. The two faces share Vane's gold irises.
 * Light through the clouds catches in the same part of both eyes. */
import type { Feel } from './heads.ts';
import type { Kit } from './toon.ts';
import { oval, paint, pen, throughLids, type Pen, type Strip } from './vaneInk.ts';

const ink='#28121f';
const marks:Record<Feel,readonly [number,number,number,number]>={
  sad:[-4.54,-3.13,.92,1.01],
  shock:[-4.24,-4.32,1.19,.855],
  warm:[-3.86,-3.25,.91,1.04],
  stern:[-2.12,-4.12,.827,1.0],
  calm:[-3.37,-3.72,.992,1.017],
  shout:[-2.11,-4.07,1.08,.93],
};

function honey(c:Pen,s:number,r:number){
  c.save();
  c.fillStyle='#fff7e5';
  c.fillRect(-4.96,-3.2,9.92,6.57);
  c.translate(-.362,.117);
  c.scale(r,r);
  const g=c.createLinearGradient(0,-1.63,0,1.58);
  for(const [x,m] of [[0,'#41162a'],[.41,'#ab4414'],[.63,'#f7a51b'],[.8,'#ffdb4b'],[1,'#fff6a2']] as const)g.addColorStop(x,m);
  oval(c,ink,0,0,1.673,1.796);
  c.fillStyle=g;
  c.beginPath();
  c.ellipse(0,0,1.46,1.62,0,0,6.284);
  c.fill();
  for(let i=0;i<11;i++){
    const a=i*.284;
    pen(c,`M${1.12*Math.cos(a)} ${1.17*Math.sin(a)} L${1.38*Math.cos(a)} ${1.56*Math.sin(a)}`,i%2?'#d38421':'#fffac0',.07);
  }
  oval(c,'#341426',0,-.29,.681,1.19);
  paint(c,'M0 -1.38 Q.58 .12 0 1.19 Q-.57 .13 0 -1.38','#150f21');
  oval(c,'#fff',-.729*s,-.491,.424,.374);
  oval(c,'#fffbed',.538*s,.574,.191,.175);
  oval(c,'#fff9c8',.85*s,.44,.088,.085);
  c.restore();
}

function eye(c:Pen,s:number,girl:boolean,feel:Feel,blink:boolean,strip?:Strip){
  const [root,end,wide,r]=marks[feel];
  const inner=root+s*(feel==='sad'?.18:.058)+(girl?0:.55);
  const arc=end+.12*s-(girl?0:.33);
  c.save();
  c.translate(5.38*s,girl?.13:-.2);
  c.scale(s,1);
  paint(c,`M-3.73 ${inner} Q-.65 ${arc-1.05} 3.81 ${arc+.35} Q.1 ${arc-.52} -3.66 ${inner+(girl?.454:.717)} Z`,'#601e2c');
  pen(c,`M-3.22 ${inner+.18} Q-2.12 ${inner+.041} -.71 ${.33*inner+.67*arc-.31}`,'#652030',.102);
  c.rotate(girl?-.061:-.107);
  if(blink) {
    if(feel==='warm')paint(c,'M-3.47 .58 Q-.18 -2.6 3.55 .1 Q.56 -1.34 -3.47 .58',ink);
    else paint(c,'M-3.52 .46 Q-.12 2.27 4.13 .2 L3.41 .89 Q.4 2.91 -3.52 .46',ink);
    c.restore();
    return;
  }
  const h=wide*(girl?1:.815),high=-1.99*h,low=1.84*h;
  const lid=`M-3.56 .43 C-2.52 ${high-.19} 1.31 ${high-.58} 3.37 -.396`;
  const floor=`C3.12 ${low-.12} .83 ${low+.46} -1.54 ${low-.16} Q-3.04 ${low-.57} -3.56 .43`;
  c.save();
  throughLids(c,new Path2D(lid+' '+floor),strip,q=>honey(q,s,r*(girl?1:.895)));
  paint(c,`M-3.96 -3.03 H4.39 L3.7 .31 Q.38 ${high-.1} -3.81 1.19 Z`,'#35203d',.286);
  if(feel==='sad'||feel==='shock')pen(c,`M-1.83 ${low-.32} Q-.54 ${low+.191} .97 ${low-.05}`,'#ffffff',.14);
  c.restore();
  paint(c,`M-3.72 .91 C-2.92 ${high-.96} 1.09 ${high-1.34} 3.48 -.99 Q4.24 -.86 4.47 -1.27 L3.46 .71 L3.22 .18 C2.63 ${high-.31} -1.9 ${high-.72} -3.72 .91`,ink);
  pen(c,`M-2.72 ${high+.88} C-1.28 ${high-1.22} 1.04 ${high-.67} 2.71 ${high+.33}`,'#623325',.116);
  pen(c,`M3.5 -.25 Q2.99 ${low-.087} .94 ${low+.12}`,ink,.123);
  pen(c,`M-.82 ${low+.12} Q-1.57 ${low-.02} -2.28 ${low-.39}`,'#996039',.106);
  if(girl) {
    paint(c,`M.66 ${high+.08} q1.02 .06 1.57 -.85 l-.51 1.25 Z M1.96 ${high+.47} q1.13 .12 1.78 -.68 l-.77 1.31 Z`,ink);
    for(let i=0;i<3;i++)pen(c,`M${i*.45+1.52} ${low-.093-.097*i*i} l.32 .25`,'#583027',.093);
  }
  c.restore();
}

export function siblingFace(c:Pen,feel:Feel,blink:boolean,girl:boolean,strip?:Strip){
  c.save();
  c.lineCap=c.lineJoin='round';
  paint(c,'M-14 -12 H14 V6 L11 -.11 L9 -6 L8 -4.6 L6 -7 L6 -4.2 L3 -6.3 L.65 -1.27 L1 -7.62 L-2 -1.48 L-2 -5.82 L-4 -4 L-8 -6.42 L-11 1.74 L-14 6 Z','#6e3040',.19);
  if(girl)paint(c,'M.81 -12 L2.6 -12 L1.99 -5.39 Z M3.06 -12 L5.22 -12 L3.95 -5.72 Z','#686831',.79);
  for(const s of [-1,1]){
    const g=c.createRadialGradient(s*7,3.63,.14,s*7,3.63,4.43);
    g.addColorStop(0,'#ed584455');g.addColorStop(.73,'#df5a5222');g.addColorStop(1,'#df5a5200');
    c.fillStyle=g;c.fillRect(s*7-4.5,-.91,9,9.12);
    eye(c,s,girl,feel,blink,strip);
    for(const [x,y,a] of [[4.19,3.11,.122],[6.6,3.54,.174],[5.96,4.32,.094],[8.21,3.1,.136],[7.65,3.89,.113],[2.74,3.97,.119]] as const){
      c.globalAlpha=girl?.48:.686;
      oval(c,'#a05237',s*x,y-.225*s*Math.sin(x*2),a,a*.927);
    }
    c.globalAlpha=1;
  }
  if(!girl)c.translate(0,.33);
  paint(c,'M-.11 2.17 L-.89 4.81 L.92 5.17 L.14 5.92 L-1.23 4.98 Z','#953f28',.38);
  paint(c,'M-1.05 4.88 Q-.33 4.63 1.14 5.31 L.36 5.77 Q-.46 5.51 -1.05 4.88','#502825',.76);
  oval(c,'#fff7c8',-.43,4.53,.315,.16);
  c.restore();
}

export function ties(k:Kit){
  for(const s of [-1,1]) {
    for(let i=0;i<3;i++)k.torus(3.36,.624,i===1?'#f9b143':'#b45236',
      {at:[-7.87-i*.52,8.94-i*.17,s*(15.4+i*.51)],rot:[.38*s,-.83*s,.16],n:22});
    k.ball(1.82,1.83,.92,'#75202b',{at:[-6.11,9.1,s*18.85],n:10});
    k.torus(1.39,.43,'#e99d34',{at:[-5.97,9.31,s*19.41],n:16});
    k.ball(.85,.79,.52,'#ffdf86',{at:[-5.84,9.46,s*19.63],n:8,gloss:.38});
  }
}
