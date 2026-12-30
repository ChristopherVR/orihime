/** Physical inserts for the last calls from Orihime. The faces of the radio
 * and the ink on the log are drawn on high resolution textures before shooting. */
import * as THREE from 'three';
import { SIGNALS, type Mission, type RecordBook } from '../../sim/rescue.ts';
import { ALL_CREWS } from '../../sim/support.ts';
import type { FilmSet } from './stages.ts';
import { dice, type Kit, type V3 } from './toon.ts';
import { lamp } from './modules.ts';

const { PI, sin, cos } = Math;
const navy = '#2d3750', ink = '#17172e', brass = '#d39751', amber = '#ffd685', copper = '#8a4831';
const front:V3 = [PI/2,0,0];
type Paper = CanvasRenderingContext2D;

export function canvas(s: FilmSet, w: number, h: number, scale: number, z: number, paint: (c: Paper)=>void) {
  const card = document.createElement('canvas');
  card.width = w;
  card.height = h;
  paint(card.getContext('2d')!);
  const map = new THREE.CanvasTexture(card);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const shape = new THREE.PlaneGeometry(w*scale,h*scale);
  s.own(shape, map);
  const surface = new THREE.MeshBasicMaterial({ map, transparent:true, depthWrite:false });
  return s.add(new THREE.Mesh(shape,surface),0,0,z);
}

function paper(c: Paper, a: string, b: string, c2: string, seed: number) {
  const {width:w, height:h} = c.canvas, n = dice(seed);
  const pool = c.createRadialGradient(w*.41,h*.36,8,w*.43,h*.42,w*.69);
  pool.addColorStop(0,a);
  pool.addColorStop(.63,b);
  pool.addColorStop(1,c2);
  c.fillStyle=pool;
  c.fillRect(0,0,w,h);
  // Short fibres and a dark edge under the lip of the casing.
  for(let i=0;i<10300;i++) {
    c.fillStyle = n()>.5 ? '#fffae025' : '#7f432519';
    c.fillRect(n()*w,n()*h,n()*6+1,n()*2+.3);
  }
  const edge = c.createLinearGradient(0,0,0,h);
  for(const [stop,color] of [[0,'#220d18a6'],[.065,'#320d1a14'],[.36,'#532b2200'],[.87,'#34152a00'],[1,'#2a102248']] as const) edge.addColorStop(stop,color);
  c.fillStyle=edge;
  c.fillRect(0,0,w,h);
}

function star(c: Paper, x: number, y: number, r: number, colour: string) {
  c.beginPath();
  for (let i=0;i<8;i++) {
    const d = i%2===0 ? r : r*.26;
    c.lineTo(x+cos(i*PI/4)*d,y+sin(i*PI/4)*d);
  }
  c.fillStyle=colour;
  c.fill();
}

export function radioFace(c: Paper) {
  paper(c,'#ffebac','#ffad52','#a14d34',33);
  c.save();
  c.translate(630,769);
  c.strokeStyle='#5a2518';
  c.lineWidth=7;
  c.beginPath();
  c.arc(0,0,619,-2.46,-.97);
  c.stroke();
  c.textAlign='center';
  for (let i=-18;i<=18;i++) {
    c.save();
    c.rotate(.051*i);
    c.fillStyle=i>10?'#9b281a':'#481a1d';
    const main = i%3===0;
    c.fillRect(-3,-618,main?8:4,main?52:25);
    if(main) {
      c.font='bold 37px Georgia';
      c.fillText(String(60+i*2),0,-638);
    }
    c.restore();
  }
  c.fillStyle='#5a2518';
  c.font='600 48px "Barlow Condensed", sans-serif';
  c.letterSpacing='15px';
  c.fillText('EARTH',0,-388);
  c.font='36px "Barlow Condensed", sans-serif';
  c.letterSpacing='6px';
  c.fillText('DEEP SPACE  •  RX',0,-324);
  for (const sign of [-1,1]) {
    c.fillRect(sign*287-92,-409,184,3);
    star(c,sign*161,-408,18,'#5a2518');
  }
  c.restore();
  c.fillStyle='#ffe3a832';
  c.transform(1,0,-.54,1,0,0);
  for(const [x,w] of [[255,76],[350,15],[1173,230]] as const) c.fillRect(x,0,w,720);
}

export function receiver(k:Kit) {
  k.box(944,471,125,navy,{at:[0,0,-80],r:19});
  k.box(911,448,16,'#46455a',{at:[0,0,-15],r:7, gloss:.53});
  k.box(544,289,40,ink,{at:[0,0,-8],r:12});
  k.box(526,270,26,brass,{at:[0,0,5],r:8, gloss:.75});
  k.box(507,248,10,ink,{at:[0,0,17],r:3});
  for(const sign of [-1,1]) {
    for (let i=0;i<13;i++) k.box(14,9,19,ink,{at:[(288+i*10)*sign,-108,0]});
    for (let i=0;i<4;i++) k.box(556,10,13,ink,{at:[0,sign*(158+i*21),-3],r:3});
    for (let j=0;j<2;j++) {
      const at: V3 = [sign*348,76-j*136,0];
      const r=58-j*12;
      for (const [radius,depth,colour,offset] of [[r+7,11,ink,6],[r,14,brass,15],[r-7,39,ink,35],[r-11,9,navy,57],[r-18,7,'#544552',63]] as const) {
        k.tube(radius,radius,depth,colour,{at:[at[0],at[1],offset],rot:front,n:36,gloss:.46});
      }
      for (let i=0;i<24;i++) {
        const a = i*PI/12;
        k.box(4,6,26,'#474963',{at:[at[0]+sin(a)*(r-7),at[1]+cos(a)*(r-7),36],rot:[0,0,-a],bare:true});
      }
      const angle=sign*(.85-j*1.46);
      k.box(4,24,2,amber,{at:[at[0]+sin(angle)*(r-20),at[1]+cos(angle)*(r-20),68],rot:[0,0,-angle],glow:.93});
    }
    for (const y of [-124,124]) {
      k.tube(7,7,7,copper,{at:[sign*252,y,21],rot:front,n:16});
      k.box(8,1,1,ink,{at:[sign*252,y,25],rot:[0,0,.7]});
    }
  }
}

export function receiverLamp(s: FilmSet) {
  s.gate=16/9;
  s.light('#ffd48e',1.71,'#8d83b4','#773e31',1.31,[-.73,.43,.56],{rim:'#ffe79d',shade:'#231443',warm:'#ffd481'});
  s.make('radio-set',receiver);
  canvas(s,1260,586,.39,23,radioFace);
  const meter=s.make('receiver-pin',k=>{
    k.box(3,234,4,'#75241a',{at:[0,116,0]});
    k.box(.83,229,1,'#f2372b',{at:[1,114,2.4],glow:.6});
    k.tube(55,60,21,ink,{rot:front,n:38});
    k.tube(43,45,8,brass,{rot:front,n:38,at:[0,0,11]});
  },0,-136,29);
  const l=s.glow('#ffaf3a',525,.2,0,15,28);
  s.tick(({t})=>{
    const live=THREE.MathUtils.smootherstep(t,1.62,2.08);
    meter.rotation.z=.87 - live*(1.08+.12*sin(3*t)+.051*sin(12*t)+.034*cos(22*t))
      - .22*live*sin((t-1.8)*9.5)*Math.exp(-Math.max(0,t-2)*1.92);
    l.material.opacity=.07+.18*live;
  });
  s.roll = -.036;
  s.drift(81,[930,510,260],3.7,'#e28f57',[9,12,4]);
  s.cam([-269,68,861], [123,-8,690], [-34,9,24], [45,0,28],32);
}

export function storm(k:Kit) {
  lamp(k,'#f6cb7c',.66);
  for(const side of [-1,1]) {
    k.limb([-7.5*side,-7.38,6.75],[7.5*side,7.38,6.75],.24,.24,copper,{n:8});
    for (const y of [-7.44,7.44]) k.ball(.88,.88,.8,brass,{at:[7.5*side,y,6.88],n:9});
    for (const y of [-13.27,11.71]) k.torus(10.2,.24,'#e5aa63',{rot:front,at:[0,y,0]});
  }
  for(let i=0;i<24;i++) {
    const a=i*PI/12;
    k.box(.95,1.42,.47,ink,{at:[sin(a)*10.56,-12.67,cos(a)*10.56],rot:[0,a,0]});
  }
  k.torus(11.21,.41,brass,{rot:front,at:[0,-14.64,0]});
  k.torus(5.2,.47,amber,{rot:front,at:[0,16.72,0]});
  k.ball(2.5,4.55,2.3,'#fff9a9',{at:[0,-1,5.64],n:13,glow:1.29});
}

export function windowLamp(s: FilmSet) {
  s.gate=16/9;
  s.light('#ffc16e',1.32,'#8d9bef','#603456',.98,[.47,.7,.51], {rim:'#ffd584',shade:'#28225c',warm:'#ffc373'});
  s.scene.background=new THREE.Color('#152140');
  // The same storm lantern that can be fitted in the workshop.
  s.make('storm-light', storm,25,1,0,.14,6.35);
  s.make('ledge',k=>{
    k.box(1450,151,307,'#39293a',{at:[0,-176,0]});
    k.box(1450,12,322,'#967066',{at:[0,-101,0]});
    k.box(1450,8,325,brass,{at:[0,-120,0]});
    for (let i=0;i<5;i++) {
      const x=-584+i*308;
      k.box(26,763,37,navy,{at:[x,148,-185]});
      k.box(5,773,6,'#be844f',{at:[x+11,148,-165]});
    }
    for (const x of [-381,318]) {
      k.box(98,814,176,ink,{at:[x,205,-24],r:28});
      k.box(23,812,12,copper,{at:[x+15,205,64]});
      k.box(16,810,17,brass,{at:[x-29,205,68]});
    }
    const n=dice(73);
    for(let i=0;i<53;i++) {
      const x = n()*1110-545;
      const z=100+n()*48;
      k.ball(29+n()*49,5+Math.abs(x)*.063,35+n()*27,'#a7afdc',{at:[x,-92,z],n:9,bare:true});
    }
  });
  const diceRoll = dice(202);
  for(let i=0;i<46;i++) {
    const x=diceRoll()*1250-625;
    const y=diceRoll()*126-32;
    const spot=s.glow(i%4?'#ffbc76':'#70c1ff',20+diceRoll()*49,.33,x,y,-389,.076);
    spot.material.depthTest=true;
  }
  s.glow('#ff9532',421,.26,24,3,63,.085);
  s.glow('#ffc244',184,.29,25,-24,60,.114);
  s.drift(1383,[1320,810,871],6,'#a1c8ff',[-51,-78,18]);
  s.drift(173,[1530,751,1110],12,'#98a4ce',[-67,-96,0]);
  s.cam([-228,-8,666],[55,67,752],[16,15,0],[-29,29,0],33);
}

export function roster(book:RecordBook) {
  return (Object.keys(SIGNALS) as Mission[]).flatMap(id=>
    SIGNALS[id].filter((_,slot)=>(book[id]?.signals??0)&(1<<slot)).map(entry=>entry.name));
}

function roll(c:Paper, list:string[]) {
  paper(c, '#fff5d5','#dfb983','#aa7043',42);
  const crimson = '#8c2e27', blue = '#283250';
  c.strokeStyle = '#ad7348';
  c.lineWidth=3;
  c.strokeRect(32,28,1536,645);
  c.lineWidth=1;
  c.strokeRect(40,36,1520,629);
  for(const x of [36,1564]) for(const y of [32,669]) star(c,x,y,22,crimson);
  c.strokeStyle = '#ae785475';
  for (let i=0;i<9;i++) {
    const y=185+51*i;
    c.beginPath();
    c.moveTo(475,y); c.lineTo(1505,y);
    c.stroke();
  }
  c.strokeStyle = '#a35733';
  for (const x of [437,442]) c.strokeRect(x,66,1,566);
  c.fillStyle=blue;
  c.textAlign='center';
  c.font='500 52px Cinzel, Georgia, serif';
  c.fillText('Orihime',243,134);
  c.font='600 27px "Barlow Condensed", sans-serif';
  c.letterSpacing='7px';
  c.fillText('SHIP’S LOG',246,176);
  c.fillRect(103,205,282,2);
  star(c,244,206,22,blue);
  c.font='italic 157px Georgia, serif';
  c.letterSpacing='-8px';
  c.fillText(String(list.length).padStart(2,'0'),235,369);
  c.letterSpacing='2px';
  c.font='600 40px "Barlow Condensed", sans-serif';
  c.fillText(list.length===1?'CREW RESCUED':'CREWS RESCUED',243,427,325);
  c.fillStyle=crimson;
  c.save();
  c.translate(243,541);
  c.rotate(-.11);
  c.strokeStyle=crimson;
  c.lineWidth=5;
  c.strokeRect(-132,-43,264,86);
  c.lineWidth=2;
  c.strokeRect(-126,-37,252,74);
  c.font='600 37px "Barlow Condensed", sans-serif';
  c.fillText(list.length===ALL_CREWS?'ALL ABOARD':'DAY  301',0,13);
  c.restore();
  c.fillStyle=blue;
  c.textAlign='left';
  c.letterSpacing='4px';
  c.font='600 33px "Barlow Condensed",sans-serif';
  c.fillText('RESCUE WING',491,98);
  c.textAlign='right';
  c.font='italic 33px Georgia, serif';
  c.letterSpacing='1px';
  c.fillText('The Rim',1487,99);
  c.textAlign='left';
  const n=dice(71);
  const rows=Math.ceil(list.length/3);
  if(list.length===0) {
    c.font='italic 44px Georgia, serif';
    c.fillText('Leave the receiver on.',516,274);
    c.fillText('Somebody may yet call.',516,377);
  }
  list.forEach((name,i)=>{
    const row=i%rows;
    const x=502+Math.floor(i/rows)*348, y=176+row*51;
    c.save();
    c.translate(x,y+n()*3);
    c.rotate(-n()*.018);
    star(c,6,-12,11,crimson);
    c.font='italic 41px Georgia, serif';
    c.fillStyle=blue;
    c.fillText(name,32,0,275);
    c.restore();
  });
  c.fillStyle=crimson;
  c.letterSpacing='0px';
  c.textAlign='right';
  c.font='italic 39px Georgia, serif';
  c.fillText('Capt. Maro',1479,641);
}

export function ledger(s: FilmSet) {
  s.gate=16/9;
  s.light('#ffd39e',1.6,'#b99787','#994c3e',.86,[-.56,.64,.53],{rim:'#ffc56b',shade:'#5b3441'});
  s.para=.18;
  const list=roster(s.records??{});
  s.make('voyage-ledger',k=>{
    k.box(1590,1200,26,'#442032',{at:[0,0,-20]});
    for(let i=0;i<12;i++) k.box(1550,91,20,'#623238',{at:[0,i*94-568,-10],r:4});
    k.box(761,367,17,ink,{at:[0,0,4],r:5});
    k.box(750,351,6,brass,{at:[0,0,14],r:3});
    k.box(740,345,10,'#583237',{at:[0,0,19],r:2});
    for(let j=0;j<6;j++) {
      k.box(706,313,2,j%2?'#ddb87b':'#b26e43',{at:[-j*.38,j*.49,23+j*2]});
    }
    for(const sign of [-1,1]) {
      k.box(9,326,4,brass,{at:[sign*360,0,25]});
      for(let i=0;i<5;i++) {
        k.tube(5,6,5,brass,{at:[sign*359,i*73-146,29],rot:front});
      }
    }
  });
  canvas(s,1600,700,.439,36,c=>roll(c,list)).name='Crews • '+list.join(', ');
  const pen=s.make('maro-pen',k=>{
    k.lathe([[0,-116],[7,-91],[6,-88],[6,-76],[10,-74],[10,35],[13,39],[13,95],[9,103],[0,104]],ink,{n:24});
    k.lathe([[0,-116.5],[6,-101],[8,-91],[7,-89]],brass,{n:19});
    for(const y of [-76,34,47,80,97]) k.tube(13.3,13.3,3,brass,{at:[0,y,0]});
    k.box(5,71,3,brass,{at:[0,64,14]});
  },399,-46,30);
  pen.rotation.z=-.31;
  s.make('ink-well', k=>{
    k.tube(49,49,51,navy,{rot:front});
    k.tube(51,51,7,brass,{rot:front,at:[0,0,26]});
    k.tube(41,41,6,ink,{rot:front,at:[0,0,31]});
    k.torus(32,6,brass,{at:[0,0,36]});
    k.tube(22,22,5,ink,{rot:front,at:[0,0,34]});
  },-437,104,19);
  s.drift(43,[1162,566,690],4,'#c29b71',[-1,7,1]);
  s.glow('#e98b37',445,.17,-434,136,89,.05);
  s.roll=-.035;
  s.cam([86,-151,924],[-64,-72,886],[0,0,29],[0,0,29],32);
}

export function endTitle(s: FilmSet) {
  const lettering=canvas(s,1800,310,.315,120,c=>{
    c.fillStyle='#ffe5af';
    c.shadowColor='#0e1135';
    c.shadowBlur=15;
    c.textAlign='center';
    c.letterSpacing='9px';
    c.font='500 76px Cinzel, Georgia, serif';
    c.fillText('Three Hundred and One Days',900,139,1730);
    c.letterSpacing='20px';
    c.font='500 36px "Barlow Condensed",sans-serif';
    c.fillText('END OF ACT ONE',910,260);
    for(const sign of [-1,1]) {
      c.fillRect(900+sign*636-135,246,270,2);
      star(c,900+sign*343,247,14,'#ffd593');
    }
  });
  lettering.position.y=-51;
  lettering.renderOrder=36;
  lettering.material.depthTest=false;
  s.tick(({t})=>{ lettering.material.opacity=THREE.MathUtils.smootherstep(t,1.28,3.61); });
}
