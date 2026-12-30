export type Ink = CanvasRenderingContext2D;
export type Box = [left:number, top:number, width:number, height:number];
import type { Mouth } from './visemes.ts';
export type { Mouth };
export interface Art {
  file: string;
  /** Atlas bounds and feature paths use original art coordinates. The
   * square radio crop is local to the individual portrait. */
  frame?: Box;
  bust: Box;
  features: Box;
  draw: (c:Ink, shut:boolean, mouth:Mouth)=>void;
}

// Dialogue cels use independent ink drawings of the lids, vowels and teeth.
// Coordinates stay in the original artist's register, including the slope of
// each eye and the different angles at the two corners of a mouth.
export function fill(c:Ink,color:string,d:string) {
  c.fillStyle=color;
  c.fill(new Path2D(d));
}
export function line(c:Ink,color:string,width:number,d:string) {
  c.strokeStyle=color;
  c.lineCap='round';
  c.lineWidth=width;
  c.stroke(new Path2D(d));
}

/** Additional drawings for O, OO and consonants. The corner of the
 * mouth determines the axis. The gloss and chin shadow follow the lip.
 * The artist supplies the position and pigments for each individual cel. */
export function diction(c:Ink,pose:Mouth,x:number,y:number,width:number,angle:number,shade:string,upper?:string,lower?:string) {
  if(pose<3) return false;
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(width/80,width/80);
  const ink='#290e16', tooth='#fae1cb';
  if(pose===5) {
    if(upper)fill(c,upper,'M-38 3Q-30 -4 -7 -7Q1 -11 12 -8Q29 -7 38 3L26 7L-25 6Z');
    if(lower)fill(c,lower,'M-38 3Q-7 -5 38 3Q18 15 11 15Q-13 13 -38 3');
    const rim='M-38 3Q-5 -10 37 2Q26 5 20 7Q-9 3 -38 3';
    fill(c,'#411723',rim);
    fill(c,tooth,'M-27 2Q0 -7 33 2L23 4L-5 2Z');
    line(c,ink,2.38,rim);
    fill(c,shade,'M-11 17Q3 15 26 17L15 22L3 21Z');
  } else if(pose===3) {
    if(upper)fill(c,upper,'M-22 5Q-6 -10 8 -8Q19 -13 27 4L23 14L-11 14Z');
    if(lower)fill(c,lower,'M-21 3L28 6Q18 41 -6 27Z');
    const rim='M-19 4Q-7 -4 10 -3Q21 -2 25 4Q23 19 9 22Q-6 22 -19 4';
    fill(c,'#410f1e',rim);
    fill(c,tooth,'M-13 3Q7 -6 22 4L18 7Q4 2 -10 7Z');
    fill(c,'#9d3940','M-8 16Q0 8 19 16Q8 25 -8 16Z');
    line(c,ink,2.61,rim);
    if(lower)line(c,'#ffc598',1.8,'M4 25L10 25');
    fill(c,shade,'M-7 29L24 26L16 33L4 34Z');
  } else {
    if(upper)fill(c,upper,'M-17 6Q-5 -7 6 -6Q17 -10 23 4L15 10L-9 10Z');
    if(lower)fill(c,lower,'M-13 4Q11 9 21 3Q17 31 -6 19Z');
    fill(c,'#3a1020','M-10 4Q6 -5 16 2L19 5Q16 15 8 15Q-2 15 -10 4');
    line(c,ink,2.57,'M-13 4Q5 -6 15 1L21 5Q18 7 15 12');
    fill(c,'#a64344','M1 12Q6 7 13 13L8 15Z');
    if(lower)line(c,'#ffd2ae',1.5,'M4 17L11 17');
    fill(c,shade,'M-5 23L22 21L16 27L6 28Z');
  }
  c.restore();
  return true;
}

/** The captain's mouth sits high at the right corner. Draw on the axis
 * of the resting lip, with a fixed upper edge across the speaking poses.
 * Each of her three cels has its own pitch, tension and jaw clearance. */
export function captainLip(c: Ink, pose: Mouth, view: 'bridge' | 'command' | 'log') {
  if (!pose) return;
  const [x,y,tilt,half,arch,gap,shadow] = ({
    bridge: [553,422.8,-.193,59,3.1,28,'#804330'],
    command: [344,406,-.172,46,12.3,39,'#844330'],
    log: [1248,489,-.052,39.3,2.86,14.3,'#894831'],
  } as const)[view];
  c.save();
  c.translate(x,y);
  c.rotate(tilt);
  const round = pose===3 || pose===4;
  const w = half * [0,.94,.84,.56,.34,.976][pose]!;
  const h = gap * [0,.471,1,.87,.546,.241][pose]!;
  const a = round ? h*.467 : arch + h*.186;
  const top = -h * (round ? .077 : .043);
  const low = h + (round ? 0 : arch*.93);
  const ink = '#260f14';
  const shade = (color:string, path:()=>void)=>{
    c.beginPath();
    path();
    c.fillStyle=color;
    c.fill();
  };
  const rim=()=>{
    c.moveTo(-w,a+.52);
    if (round) {
      c.bezierCurveTo(-w,top+.31,-w*.51,top,0,top);
      c.bezierCurveTo(w*.52,top,w,top,w,a);
      c.bezierCurveTo(w,low*.77,w*.65,low,0,low);
      c.bezierCurveTo(-w*.66,low,-w,low*.8,-w,a+.52);
    } else {
      c.bezierCurveTo(-w*.55,top+.16,-w*.45,top,0,top);
      c.bezierCurveTo(w*.39,top,w*.68,top+.12,w,a);
      c.bezierCurveTo(w*.631,low,w*.382,low,w*.064,low);
      c.bezierCurveTo(-w*.356,low,-w*.557,low-.61,-w,a+.52);
    }
    c.closePath();
  };
  shade('#41131b',rim);
  c.save();
  c.clip();
  const teeth = pose===4 ? 0 : Math.min(half*.17,h*.338);
  if (teeth>0) shade('#ffe5cc',()=>{
    c.moveTo(-.93*w,a);
    c.quadraticCurveTo(0,-h,.96*w,a-.4);
    c.lineTo(.76*w,teeth+.46*a);
    c.quadraticCurveTo(0,teeth-.42*a,-.8*w,teeth+.58*a);
  });
  if(pose!==1 && pose!==5)shade('#a14947',()=>{
    c.moveTo(-.71*w,low-.28);
    c.quadraticCurveTo(.09*w,low-.655*h,.81*w,low-.3);
    c.lineTo(0,low+3);
  });
  c.restore();
  c.lineWidth=Math.max(2,half*.056);
  c.strokeStyle=ink;
  c.lineJoin='round';
  c.beginPath();
  rim();
  c.stroke();
  if(!round) {
    c.fillStyle=ink;
    for(const side of [-1,1]) {
      c.beginPath();
      c.ellipse(side*w,a+(side<0?.52:0),.048*half,.037*half,0,0,Math.PI*2);
      c.fill();
    }
  }
  const under = low + (view==='command'?5:view==='log'?8:11);
  const center = view==='command' ? -4.1 : 8.3;
  const span = half*(round?.29:.398);
  shade(shadow,()=>{
    c.moveTo(center-span,under);
    c.quadraticCurveTo(center,under-1.14,center+span,under-.97);
    c.quadraticCurveTo(center+span*.16,under+half*.28,center-span,under);
  });
  c.restore();
}
