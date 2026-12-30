/** Vane's character sheet, projected on the live warden sculpt.
 * Coordinates are in head units below the eye line. Open irises have
 * their own strip so she can focus without moving the whole drawing. */
import type { Feel } from './heads.ts';
import type { Mouth } from '../visemes.ts';

export type Pen = CanvasRenderingContext2D;
export type Strip = {ctx:Pen; unit:number};
const ink='#190e18', shadow='#604635';

export function paint(c:Pen,d:string,color:string,amount=1) {
  c.globalAlpha=amount;
  c.fillStyle=color;
  c.fill(new Path2D(d));
  c.globalAlpha=1;
}
export function pen(c:Pen,d:string,color:string,width:number) {
  c.strokeStyle=color;
  c.lineWidth=width;
  c.stroke(new Path2D(d));
}
export function oval(c:Pen,color:string,x:number,y:number,a:number,b:number) {
  c.fillStyle=color;
  c.beginPath();
  c.ellipse(x,y,a,b,0,0,Math.PI*2);
  c.fill();
}

// Brow at bridge and at temple, lid opening, pupil radius.
const acting:Record<Feel,readonly [number,number,number,number]>={
  calm:[-1.42,-3.77,1,1],
  stern:[-1.12,-3.63,.89,1],
  shout:[-.89,-4.05,1.19,.89],
  shock:[-2.55,-4.48,1.52,.79],
  warm:[-1.97,-3.72,.882,1.01],
  sad:[-2.79,-3.13,.91,1.03],
};

function amber(c:Pen,s:number,r:number,glance:number) {
  c.save();
  c.fillStyle='#fff4db';
  c.fillRect(-4.86,-3.2,9.72,6.45);
  c.translate(-.29+glance*s,-.03);
  c.scale(r,r);
  const g=c.createLinearGradient(0,-1,0,1.25);
  for(const [t,color] of [[0,'#702d0a'],[.35,'#e49d0e'],[.7,'#ffdf44'],[1,'#fffabe']] as const)g.addColorStop(t,color);
  oval(c,'#391919',0,0,1.32,1.42);
  c.beginPath();
  c.ellipse(0,0,1.17,1.29,0,0,Math.PI*2);
  c.fillStyle=g;
  c.fill();
  for(let i=0;i<12;i++){
    const a=i*Math.PI/12;
    pen(c,`M ${.81*Math.cos(a)} ${.94*Math.sin(a)} L ${1.1*Math.cos(a)} ${1.21*Math.sin(a)}`,i%2?'#ffeb82':'#d78722',.049);
  }
  paint(c,'M0 -1.11 Q.54 -.16 0 1.14 Q-.55 .06 0 -1.11',ink);
  oval(c,'#fffef7',-.51*s,-.14,.263,.241);
  oval(c,'#fff',.47*s,.42,.138,.113);
  oval(c,'#ffec9d',.83*s,.17,.089,.077);
  c.restore();
}

/** Transfer the visible part of the eye into the mask strip, followed
 * by its uncut iris. The iris can then move underneath the lids. */
export function throughLids(c:Pen,outline:Path2D,strip:Strip|undefined,draw:(q:Pen)=>void) {
  c.clip(outline);
  if(!strip)return draw(c);
  c.clearRect(-5,-3.5,10,7);
  const m=c.getTransform(),q=strip.ctx;
  q.save();
  q.setTransform(m.a,m.b,m.c,m.d,m.e,m.f-8*strip.unit);
  q.fill(outline);
  q.resetTransform();
  q.beginPath();
  q.rect(0,6*strip.unit,q.canvas.width,6*strip.unit);
  q.clip();
  q.setTransform(m.a,m.b,m.c,m.d,m.e,m.f-2*strip.unit);
  draw(q);
  q.restore();
}

function eye(c:Pen,s:number,feel:Feel,shut:boolean,glance:number,strip?:Strip) {
  const [root,end,h,r]=acting[feel];
  c.save();
  c.translate(5.37*s,-.13);
  c.scale(s,1);
  const inner=root+(feel==='sad'?s*.16:s*.045);
  paint(c,`M-3.91 ${inner+.52} Q-3.93 ${inner-.16} -3.74 ${inner-.31} C-2 ${inner-.47} .87 ${end-.52} 3.81 ${end} Q.62 ${end-.09} -2.97 ${inner+.16} L-3.67 ${inner+.33} L-3.51 ${inner+.14} Z`,'#491321');
  pen(c,`M-3.54 ${inner+.41} Q-2.47 ${inner+.21} -1.54 ${inner-.62}`,'#632032',.09);
  paint(c,`M-4.29 ${inner-.19} Q-2.18 ${inner-.34} .42 ${end+.69} Q-2.84 -1.33 -3.26 .58 L-4.17 -.28 Z`,shadow,.26);
  c.rotate(-.191);
  if(shut) {
    paint(c,'M-3.57 .53 Q-.45 2.17 4.74 -.15 L3.15 .88 Q.41 2.83 -3.57 .53',ink);
    pen(c,'M-3.09 -.31 Q-.18 .85 3.12 -.72','#7b5740',.105);
    for(let i=0;i<4;i++){
      const x=1.07+i*.66,y=1.33-.24*i;
      paint(c,`M${x-.21} ${y} q.52 .16 1.33 -.24 q-.38 .5 -1.04 .48`,ink);
    }
    c.restore();
    return;
  }
  const top=-1.13*h, bottom=.96*(.41+.59*h);
  const outline=new Path2D(`M-3.69 .69 C-2.06 ${top-.13} .37 ${top-.1} 3.47 ${-.44*h} Q2.56 ${bottom+.11} .52 ${bottom} Q-1.5 ${bottom-.22} -3.69 .69`);
  c.save();
  throughLids(c,outline,strip,q=>amber(q,s,r,glance));
  paint(c,`M-4 -4 H4 V.15 C2.13 ${top+.51} -.94 ${top+.33} -4 .95 Z`,'#281524',.36);
  if(feel==='sad')paint(c,'M-3 .64 Q-.04 1.42 2.88 .48 Q1.1 .89 -3 .64','#f0fbff',.85);
  c.restore();

  // Ink gathers at the outside corner. The four long lashes fork
  // along the upper curve of the lid.
  paint(c,`M-3.94 1.01 C-2.41 ${top-.67} .37 ${top-.76} 3.37 ${-.44*h-.57} Q4.39 -.97 5.22 -1.73 L3.05 .35 L3.19 ${-.44*h+.09} C.8 ${top+.13} -1.93 ${top-.23} -3.94 1.01`,ink);
  pen(c,`M-2.89 ${top+.25} Q-.66 ${top-1.33} 3.29 ${top-.62}`,'#715039',.104);
  pen(c,`M-1.66 ${top+.03} Q.61 ${top-.96} 3.84 ${top-.02}`,ink,.104);
  for(let i=0;i<4;i++){
    const x=-.61+i*1.076,y=top-.2+i*.047;
    paint(c,`M${x-.24} ${y} q.76 -.16 ${.93+.22*i} ${-1.28+i*.05} q${-.07-i*.24} .79 ${-.411-.21*i} 1.17 Z`,ink);
  }
  paint(c,`M3.59 -.43 Q2.94 ${bottom+.23} -.28 ${bottom+.06} Q2.62 ${bottom-.08} 3.33 -.39`,'#392127');
  pen(c,`M-3.44 .69 Q-2.63 .5 -1.17 ${bottom-.08}`,'#725441',.082);
  pen(c,`M.98 ${bottom+.36} Q2.14 ${bottom+.29} 3.16 .47`,'#9e784e',.073);
  for(let i=0;i<3;i++)pen(c,`M${1.65+.46*i} ${bottom-.08-.085*i*i} l.31 .23`,ink,.084);
  c.restore();
}

export function vaneFace(c:Pen,feel:Feel,shut:boolean,glance:number,eyes?:Strip){
  c.save();
  c.lineCap=c.lineJoin='round';
  paint(c,'M-14 -13 H14 V4 L11 .86 Q10 -8 2 -9.28 L-3 -7.88 L-2.48 -5.4 L-5 -3.17 L-6.4 -4 L-10 .97 L-14 6 Z','#674338',.245);
  paint(c,'M.23 -12 L2.4 -12 L1.73 -4.94 Z M3.02 -12 L5.35 -12 L4.12 -4.85 Z','#56572e',.87);
  for(const s of [-1,1])eye(c,s,feel,shut,glance,eyes);
  // Shape the bridge with a fine edge and a single triangle of shade.
  paint(c,'M-1.71 -.69 Q-.24 -.04 -.53 2.45 L-1.16 4.91 Q-.69 5.91 .93 6.49 L.43 6.85 L-.96 6.29 L-1.57 5.19 Q-.48 2.37 -1.71 -.69','#7b5335',.31);
  pen(c,'M-1.47 -.17 Q-.49 .98 -.93 3.4 M-1.18 4.64 Q-1.39 5.47 .37 6.77','#2f171a',.13);
  paint(c,'M-1.08 5.27 Q-.35 4.92 .41 5.51 L1.83 5.95 L.39 6.95 Q-.53 6.64 -1.08 5.27','#32231d',.65);
  paint(c,'M.65 5.79 Q1.42 5.38 1.97 6.08 Q1.07 5.92 .65 5.79','#311923');
  paint(c,'M-1.32 4.49 L-1.04 4.1 L-.73 4.62 L-.97 4.79 Z','#fff1d0');
  c.restore();
}

const words=[[3.42,0],[3.16,.88],[3.09,1.83],[2.41,1.67],[1.72,1.11],[3.16,.42]] as const;
export function vaneLips(c:Pen,feel:Feel,shape:Mouth){
  const [w,gap]=words[shape];
  const h=gap*(feel==='shout'?1.53:feel==='shock'?1.18:1);
  const round=shape===3||shape===4;
  const y=9.56-h*.107;
  const tilt=feel==='warm'?.018+.119*h:feel==='sad'?.52:feel==='stern'?.34:.26;
  c.save();
  c.translate(0,y);
  c.scale(w/3.32,1);
  c.lineJoin='round';
  const side=(round?.43:.26)*h+tilt;
  const start=`M-3.32 ${side+.04}`;
  const top=round
    ? `${start} C-2.59 -.58 2.83 -.51 3.32 ${side}`
    : `${start} Q-1.64 -.28 -.13 -.06 Q1.35 -.27 3.32 ${side}`;
  const low=`C2.58 ${h+.03} 1.17 ${h+.21} .18 ${h} Q-1.53 ${h+.14} -3.32 ${side+.04}`;
  paint(c,`${top} Q1.27 -1.13 .26 -.69 L-.08 -.57 L-.61 -.78 Q-1.78 -.93 -3.32 ${side+.04}`,'#772631');
  paint(c,`${start} Q-.33 ${h+.62} 3.32 ${side} Q.45 ${h+1.49} -.79 ${h+.96} Q-2.1 ${h+.88} -3.32 ${side+.04}`,'#ae4c40');
  paint(c,`${start} Q-.39 ${h+1.47} 3.32 ${side} ${low}`,'#bf5c45');
  if(gap){
    const seam=new Path2D(top+' '+low);
    c.save();
    c.clip(seam);
    c.fillStyle='#310d1a';
    c.fillRect(-4,-1,8,6);
    if(shape!==4)paint(c,`M-2.77 -.18 H2.64 L2.07 .33 Q-.16 ${shape===5?.64:.51} -2.26 .33 Z`,'#fff1d5');
    if(h>1.24)oval(c,'#a54245',.26,h+.17,1.91,h*.39);
    c.restore();
    pen(c,top+' '+low,'#240b14',.126);
  }else pen(c,top,'#240b14',.199);
  paint(c,`${start} l.78 -.33 l-.62 .59 Z M3.32 ${side} l-.92 -.3 l.71 .62 Z`,ink);
  oval(c,'#ffddab',.28,h+.56,.39,.123);
  oval(c,'#ffcead',.88,h+.54,.094,.078);
  paint(c,`M-1.86 ${h+1.52} Q-.55 ${h+.93} 1.52 ${h+1.47} Q.21 ${h+2.35} -1.86 ${h+1.52}`,'#453525',.82);
  c.restore();
}
