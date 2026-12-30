/** The child at the window has sent two pages. Keep the handwriting
 * on the ruled sheet and the crayon marks on their own piece of paper. */
import * as THREE from 'three';
import { dice } from './toon.ts';
import { ease } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';

const {cos,sin,PI}=Math;
type Pen=CanvasRenderingContext2D;
type Point=[number,number];
const red='#d92337',honey='#fa9416',ochre='#f6bb26',blue='#315579',dark='#3d2236';

function crayon(c:Pen,rnd:()=>number){
  const line=(color:string,w:number,points:Point[],fill='')=>{
    c.lineJoin='round';c.lineCap='round';
    c.save();
    c.strokeStyle=color;
    c.lineWidth=w;
    c.beginPath();
    for (const [x,y] of points)c.lineTo(x,y);
    if(fill){c.fillStyle=fill;c.fill();c.closePath();}
    c.stroke();
    c.globalAlpha=.65;
    c.lineWidth=.45*w;
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x+w*(rnd()-.42),y+w*(rnd()-.5));
    c.stroke();
    c.restore();
  };
  function round(cx:number,cy:number,rx:number,ry:number):Point[]{
    return Array.from({length:39},(_,i)=>{
      const r=i*PI/19;
      return [cx+rx*cos(r)+4.8*rnd(),cy+ry*sin(r)+4.8*rnd()];
    });
  }
  const star=(cx:number,cy:number,r:number,color:string,width:number)=>{
    for(let j=0;j<3;j++){
      const x=cos(j*PI/3)*r,y=sin(j*PI/3)*r;
      line(color,width,[[cx-x,cy-y],[cx,cy],[cx+x,cy+y]]);
    }
  };
  return {line,round,star};
}

function picture(c:Pen,d:()=>number) {
  const {line,round,star}=crayon(c,d);
  for(let i=0;i<22;i++){
    const y=51+i*11;
    line(i%4?'#84c6d9':'#78b8d9',12,[[45+34*d(),y],[311,y+23*d()-15],[521,y+13*d()],[993-49*d(),y-21*d()]]);
  }
  for(let i=0;i<21;i++){
    const a=i*2*PI/21;
    const r=142+34*d();
    line(i%3?honey:ochre,12+6*d(),[[802+107*cos(a),191+97*sin(a)],[802+r*cos(a),191+.847*r*sin(a)]]);
  }
  line(honey,13,round(801,183,113,95),ochre);
  line('#ffda47',9,round(803,184,94,72));
  line('#fff09f',7,[[779,143],[821,137],[866,166]]);
  // Her ship has Orihime's big drive ring. The pencil trail curls
  // back to the sleeves in the drawing.
  line('#fff7df',19,[[66,261],[177,207],[258,202],[401,158]]);
  c.save();c.translate(423,148);c.rotate(-.21);
  line(red,7,[[-99,-5],[-171,-48],[-148,10],[-183,56],[-76,32]],honey);
  line(blue,7,[[-89,25],[-107,88],[4,36]],'#57869c');
  line(blue,7,[[-85,-7],[-118,-75],[-2,-37]],'#57869c');
  line(blue,10,[[-121,-22],[-7,-46],[97,-31],[191,10],[61,43],[-112,29]],'#f9f4d6');
  for(let i=0;i<4;i++)line(blue,5,round(-27+i*33,1,6,7),'#41a4c0');
  line(honey,14,round(-84,4,32,105));
  line(red,5,[[102,-22],[190,10],[104,33]],red);
  c.restore();

  const grass='#419976';
  for(let i=0;i<15;i++) {
    const y=689+i*13;
    line(i%3?'#85b68a':grass,17,[[41+12*d(),y],[392,y-26],[654,y+28],[974+11*d(),y-3]]);
  }
  for(let i=0;i<16;i++) {
    const x=87+55*i+26*d(),y=674+119*d();
    line(grass,7,[[x,y+44],[x-7,y+7]]);
    star(x-7,y,21,i%3?'#fff6cf':'#ef6a5f',11);
    line(ochre,7,round(x-8,y,2,3),ochre);
  }
  line(dark,6,[[329,366],[391,299],[477,283],[527,312],[559,352],[637,382],[704,319],[819,364]]);
  for(const dir of [1,-1]){
    c.save();
    c.translate(dir===1?289:716,501);
    c.scale(dir,1);c.rotate(.18+dir*.13);
    line('#9b293d',9,[[-93,-84],[-101,33],[-78,108],[-19,142],[64,137],[102,86],[109,32],
      [149,12],[167,-39],[151,-64],[118,-65],[97,-39],[82,-96]],red);
    line('#9b293d',9,[[-104,-79],[-95,-137],[71,-145],[91,-79]],'#df384b');
    line(ochre,13,[[-101,-119],[-28,-111],[85,-122]]);
    for(let i=0;i<4;i++){
      const x=d()*133-71;
      line('#eb4b55',5,[[x,-64],[x-3,62],[x+17,97]]);
    }
    star(1,15,61,'#ffe1a0',18);
    c.restore();
  }
  for(const [x,y] of [[123,351],[841,320],[537,545],[442,639],[72,525],[915,466]] as Point[])star(x,y,26,ochre,9);
}

function note(c:Pen,d:()=>number){
  const {line,star}=crayon(c,d);
  for(let i=0;i<10;i++){
    c.fillStyle='#a7b8bc';
    c.fillRect(28,148+107*i,968,1.94);
  }
  c.fillStyle='#dd8a73';c.fillRect(82,0,2.41,c.canvas.height);
  line('#eca430',6,[[697,89],[726,145],[801,140],[741,184],[758,247],[692,207],[642,259],[656,191],[599,161],[665,144],[697,89]],'#ffce49');
  star(864,148,32,red,7);
  star(821,277,29,blue,7);
  const text=['Dear Mr Arden,','','We’ve been back at school','for a month.','I lost my mittens on the','very first day.','','Please don’t tell my mum.','She still hasn’t noticed.'];
  c.font="bold 58px 'Segoe Print','Comic Sans MS','Chalkboard SE',cursive";
  c.lineJoin='round';
  c.fillStyle=blue;
  for(const [i,row] of text.entries()){
    c.save();
    c.translate(114+13*d(),139+107*i+4*d());
    c.rotate((d()-.52)*.033);
    c.scale(Math.min(1,842/Math.max(1,c.measureText(row).width+13)),1);
    for(const letter of row){
      c.save();
      c.translate(0,5*d()-3);c.rotate((d()-.5)*.069);
      c.fillText(letter,0,0);
      c.restore();
      c.translate(c.measureText(letter).width+d()*.64,0);
    }
    c.restore();
  }
  line(red,5,[[123,919],[226,915],[331,921]]);
  for(let j=0;j<3;j++){
    const points:Point[]=[];
    for(let i=0;i<57;i++)points.push([324+i*6.9,1068+19*j+12*cos(i*.41+1.31*j)]);
    line(j===1?blue:'#3e96a0',6,points);
  }
}

function art(s:FilmSet,drawing:boolean) {
  if(typeof document==='undefined')return new THREE.Texture();
  const cv=document.createElement('canvas');
  cv.width=1024;
  cv.height=drawing?948:1216;
  const d=dice(493),c=cv.getContext('2d')!;
  c.fillStyle=drawing?'#ffedcf':'#fff6dc';
  c.fillRect(0,0,cv.width,cv.height);
  if(drawing)picture(c,d);else note(c,d);
  // Broken wax grain and one old fold. Neither moves when the corner flaps.
  for(let i=0;i<(drawing?35553:10642);i++){
    c.fillStyle=d()>.37?'#fff3d743':'#99613a23';
    c.fillRect(d()*1024,d()*cv.height,1+8*d(),1.88*d()+1);
  }
  const half=cv.height*.5;
  c.fillStyle='#d9995a43';c.fillRect(0,half-6,1024,6);
  c.fillStyle='#ffffef81';c.fillRect(0,half,1024,5);
  const map=new THREE.CanvasTexture(cv);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=8;
  s.own(map);
  return map;
}

export function page(s:FilmSet,drawing=false){
  const width=drawing?18:21,height=drawing?16.66:25;
  const root=s.add(new THREE.Group());
  root.name=drawing?'A pair of mittens':'Letter from the school';
  const geo=new THREE.PlaneGeometry(width,height,18,28);
  s.own(geo);
  const paper=new THREE.Mesh(geo,new THREE.MeshToonMaterial({map:art(s,drawing),color:'#fff6ee'}));
  const back=new THREE.Mesh(geo,new THREE.MeshToonMaterial({color:drawing?'#e7ba91':'#f9dfb0',side:THREE.BackSide}));
  root.add(paper,back);
  const xyz=geo.getAttribute('position');
  function flutter(t:number,gust:number,free:number){
    for(let i=0;i<xyz.count;i++){
      const x=xyz.getX(i),y=xyz.getY(i);
      const loose=ease(y,.29,height*.51);
      const air=sin(y*.221-t*3.8+x*.139)+.51*cos(5.14*t-.52*y-.164*x);
      const sway=.52*gust*air;
      const bend=drawing?free*sway*.36-.28:Math.abs(x)*.023+sway;
      xyz.setZ(i,bend*loose);
    }
    xyz.needsUpdate=true;
    geo.computeVertexNormals();
  }
  return {root,flutter,width,height};
}
