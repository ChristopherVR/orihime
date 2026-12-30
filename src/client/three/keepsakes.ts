import * as THREE from 'three';
import type { LookId } from '../../story/talks.ts';
import { calm } from '../presentation.ts';
import { stageSet, type FilmSet } from './stages.ts';
import { cosmos } from './orbit.ts';
import { fuselage } from './kite.ts';
import { nameplate, names, plaque, vigil } from './honours.ts';
import { dice, type V3 } from './toon.ts';
import type { Screen } from './screen.ts';

const {PI,cos,sin} = Math;
const gold='#d8994d', black='#17203a', cream='#ffebc7';
type Print = CanvasRenderingContext2D;
/** A decal in the photographed set, with the paper, frame and shadows modelled separately. */
function ink(s: FilmSet, at: V3, w: number, h: number, draw: (c: Print) => void, turn=0) {
  const sheet = document.createElement('canvas');
  const density = Math.min(14,3072/w,2048/h);
  sheet.width = Math.round(w*density);
  sheet.height = Math.round(h*density);
  const c = sheet.getContext('2d')!;
  c.translate(sheet.width/2,sheet.height/2);
  c.scale(sheet.width/w,sheet.height/h);
  c.textAlign='center';
  c.textBaseline='middle';
  c.lineCap=c.lineJoin='round';
  draw(c);
  const print = new THREE.CanvasTexture(sheet);
  print.colorSpace = THREE.SRGBColorSpace;
  print.anisotropy=4;
  const geo = new THREE.PlaneGeometry(w,h);
  const mat = new THREE.MeshBasicMaterial({map:print,transparent:true,depthWrite:false});
  s.own(geo,mat,print);
  const note=s.add(new THREE.Mesh(geo,mat), ...at);
  note.rotation.z=turn;
  return note;
}

function roll(s:FilmSet, moved:boolean) {
  s.make('Gallery • The Saturn line',k=>{
    k.box(650,330,10,'#1e2038',{at:[0,0,-6]});
    k.box(430,155,8,'#613535',{at:[0,0,0],r:5});
    k.box(411,127,6,'#181932',{at:[0,0,1.2],r:4});
    for(const d of [-1,1]){
      k.box(412,3,10,gold,{at:[0,64*d,3],gloss:.86});
      k.box(416,1.3,8,cream,{at:[0,68*d,3],gloss:.9});
      k.box(5,156,10,gold,{at:[d*211,0,3]});
      k.box(20,270,30,'#241936',{at:[237*d,0,0]});
      k.box(2,270,4,'#ffb561',{at:[234*d,0,15],glow:2.1});
    }
    k.box(440,6,42,'#6b3930',{at:[0,-63.4,17],r:1.6});
    k.box(438,1.4,1,gold,{at:[0,-63,38]});
    for (let i=0;i<names.length;i++) {
      const [x,y]=plaque(i);
      nameplate(k,x,y,6,names[i]!);
      if (names[i]!=='Penelope') vigil(k,x,y-12,10);
    }
    // Incense pot and the folded paper birds left on the ledge.
    for (const [x,tint] of [[-126,'#fdb0ac'],[-84,cream],[37,'#e29c76'],[151,'#d8ebec']] as const) {
      k.slab([[-10,2],[-4,5],[2,4],[9,0],[1,1],[-4,0]],2.4,tint,{at:[x,-60,25],bevel:.16});
      k.slab([[-8,10],[1,2],[-4,0]],1.4,tint,{at:[x,-59,26],rot:[.17,-.17,0]});
      k.slab([[-9,6],[5,1],[-2,0]],1.25,cream,{at:[x,-59,24.8],rot:[-.41,.09,0]});
      k.slab([[1,1],[6,10],[9,8],[6.2,8.3],[4,1]],1.4,tint,{at:[x,-59,24.5],bevel:0});
    }
    for (const x of [-153,-34,112,198]) {
      k.lathe([[3,0],[5,5],[3.1,9],[3.7,11],[0,11]],'#427493',{at:[x,-60,17],n:14,gloss:.85});
      for (let i=0;i<3;i++) {
        const end:V3 = [x+(i-1)*4,-42+i*3,16+2*(i%2)];
        k.limb([x,-50,17],end,.36,.22,'#51836a',{n:5,bare:true});
        for(let m=0;m<5;m++) k.ball(1.5,2.2,1.2,i===0?'#ff9394':cream,{at:[end[0]+1.6*cos(1.257*m),end[1]+1.6*sin(1.257*m),end[2]],rot:[0,0,-1.257*m],n:6,bare:true});
        k.ball(1.2,1.2,1.2,gold,{at:[end[0],end[1],end[2]+.94],n:7});
      }
    }
  });
  ink(s,[0,0,8.53],408,106,c=>{
    c.fillStyle='#442436';
    names.forEach((ship,i)=>{
      const [x,y]=plaque(i);
      c.font="600 5px 'Barlow Condensed',sans-serif";
      c.fillText(ship.toUpperCase(),x,-y-.32,25.2);
      c.fillRect(x-6.38,-y+2.7,12.76,.22);
    });
  });
  names.forEach((name,i)=>{
    const [x,y]=plaque(i);
    const special = name==='Penelope';
    const [px,py,pz]: V3 = special && moved ? [-200,-54,25] : [x,y-12,10];
    if(special) s.make('Elias • solitary lamp',k=>vigil(k),px,py,pz,moved?-.62:0);
    s.glow('#ff9940',special?29:22,special ? .46 : .34,px,py,pz+4,3.3+i*.16);
  });
}

function sun(c: Print) {
  c.strokeStyle='#f28538';
  c.fillStyle='#ffbc39';
  c.lineWidth=.81;
  c.beginPath();
  c.arc(0,0,6.4,0,2*PI);
  c.fill(); c.stroke();
  for(let i=0;i<14;i++) {
    const a=i*PI/7;
    c.beginPath();c.moveTo(8*cos(a),8*sin(a));c.lineTo((12+i%3)*cos(a),(12+i%3)*sin(a));c.stroke();
  }
  c.strokeStyle='#82493a';
  c.beginPath(); c.arc(0,0,3.6,.19,PI-.19);c.stroke();
  for(const x of [-2,2]) {c.beginPath(); c.moveTo(x,-2.42);c.lineTo(x+.2,-1.5);c.stroke();}
}

function board(s:FilmSet) {
  s.make('Mess • Cork',k=>{
    k.box(300,180,12,black,{at:[0,0,-7]});
    k.box(142,97,4.5,'#512833',{r:1.5,at:[0,0,-1.6]});
    k.box(136,90,3,'#ad7044',{at:[0,0,.43]});
    for(const d of [-1,1]) {
      k.box(140,2,4.1,gold,{at:[0,45*d,1]});
      k.box(2,90,4.1,gold,{at:[68*d,0,1]});
      k.box(70,.58,2,'#fff2c6',{at:[0,45.1*d,5],glow:2});
    }
    const rnd=dice(179);
    for(let i=0;i<325;i++) k.box(.61,.32,.1,i%3 ? '#9a5536' : '#e6a562',{at:[(rnd()-.5)*133,(rnd()-.5)*88,1.98],bare:true,rot:[0,0,rnd()*PI]});
  });
  const cards: [string, string, number,number,number,number,number,string][] = [
    ['SUNDAY','Choir practice',-40,20,40,26,.052,'#d5e7df'],
    ['LOST','One left glove',-7,17,26,28,-.116,'#fff5cf'],
    ['FOUND','Left glove',25,22,28,26,.073,'#ffc994'],
    ['TAKE ONE','Galley duty',49,-14,23,49,-.061,'#c4dadc'],
    ['MESS • 03','Lemon rice',-43,-17,26,32,-.075,'#ead4aa'],
    ['EARTH','',-13,-12,36,33,.14,'#fff7de'],
    ['','',18,-10,35,39,-.054,'#fff2cc'],
  ];
  cards.forEach(([heading,body,x,y,w,h,a,tint],i)=>{
    const z=2.9+i*.37;
    s.make('Papers • '+i,k=>{
      k.box(w,h,.22,'#673c33',{at:[.8,-.85,-.28],bare:true});
      k.box(w,h,.21,tint,{r:.03,bare:true});
      k.tube(1.1,1.1,1.27,'#303451',{at:[0,h*.5-2.44,.76],rot:[PI/2,0,0],n:9,bare:true});
      k.ball(1.14,1.14,1.14,i%2?'#135981':'#c53125',{at:[0,h*.5-2.44,1.67],gloss:.8,n:9});
    },x,y,z).rotation.z=a;
    ink(s,[x,y,z+.18],w,h,c=>{
      if(!heading) return sun(c);
      c.fillStyle='#3c4e66';
      c.font="600 3.78px 'Barlow Condensed',sans-serif";
      c.fillText(heading,0,-h*.5+6.63,w-4);
      c.fillRect(2-w/2,-h*.5+8.97,w-4,.27);
      if(i===5) {
        c.fillStyle='#587bc0';c.beginPath();c.arc(0,3.6,9.6,0,2*PI);c.fill();
        c.fillStyle='#74baa0';
        for(const [cx,cy,r] of [[-3,0,4],[1,6,2.6],[4,1,3],[-1,3,2.4]] as const) {
          c.beginPath();c.arc(cx,cy,r,0,2*PI);c.fill();
        }
        c.beginPath();c.ellipse(0,4,15,6,-.28,0,2*PI);c.lineWidth=.55;c.strokeStyle='#e89b39';c.stroke();
        return;
      }
      c.font="italic 3.2px Georgia,serif";
      c.fillText(body,0,-h*.5+12.55,w-3);
      if(!i) {
        c.strokeStyle='#bd3737'; c.lineWidth=.74;
        c.beginPath(); c.moveTo(-15,1.5);c.lineTo(14,-1.3);c.stroke();
        c.font="600 4px 'Barlow Condensed',sans-serif"; c.fillStyle='#9c2d31'; c.fillText('CANCELLED',0,7.3);
      } else {
        if(i===2) c.fillText('Different one!',0,4,w-4);
        for(let j=0;j<(h-20)/2.2;j++) c.fillRect(2.5-w/2,-h*.5+19+j*2.2,w-(5+(i+j)%4),.3);
      }
    },a);
  });
  s.glow('#ffdca1',94,.48,7,45,12);
}

function windowSeat(s: FilmSet) {
  cosmos(s,'blue');
  s.make('Observation port',k=>{
    k.torus(73,8,black,{at:[0,0,-5],n:80});
    for(const r of [64.5,71,79]) k.torus(r,r===64.5?1.64:.89,gold,{at:[0,0,-1.4],gloss:.94,n:80});
    for(let i=0;i<40;i++){
      const a=2*PI*i/40;
      k.tube(1,1.9,1.2,'#d5b589',{at:[cos(a)*72,sin(a)*72,3.35],rot:[PI/2,0,0],n:6});
    }
    k.box(220,42,34,black,{at:[0,-56,9]});
    k.box(220,4,41,'#974b33',{at:[0,-35,9]});
    k.box(220,1.4,1,gold,{at:[0,-34,30]});
    // Brass spyglass on the sill.
    for(const x of [-45,-32]) k.limb([x,-33,13],[-38.5,-19,12],.74,1.14,gold);
    k.tube(1.27,1.92,11,gold,{at:[-38.5,-15.5,12],gloss:.78});
    k.ball(3.3,3.3,3.3,gold,{at:[-38,-10.7,12]});
    const at=(t:number):V3=>[-54+35*t,-11.55+10*t,23-23*t];
    k.limb(at(0),at(1),3.34,4.7,'#4c4157');
    for(const t of [.05,.21,.52,.9,1]) k.limb(at(t-.07),at(t),4+t,4+t,gold,{gloss:.95});
    k.limb(at(-.09),at(0),1.96,2.84,'#252235');
    k.limb(at(-.098),at(-.09),1.37,1.37,'#2b9cb6',{gloss:1});
    // The half-finished cup of tea.
    k.lathe([[3,0],[4,1],[4.4,9],[3.8,9.3],[3.5,6],[0,5]],'#69bac2',{at:[28,-33,14],n:30,gloss:1});
    k.tube(3.79,3.85,.6,'#802c18',{at:[28,-25.6,14],n:22});
    k.torus(2.64,.68,'#69bac2',{at:[32.6,-28.3,14],n:18});
    k.torus(4,.3,cream,{at:[28,-23.75,14],rot:[PI/2,0,0],n:24});
  });
  const star=[36,30,-492] as const;
  s.glow('#ffab51',128,.94,...star,1.66);
  s.glow('#fff4a1',24,2.3,...star,.62);
  const glint=s.make('Sol • Far from home',k=>{
    k.ball(1.22,30,.72,cream,{glow:3,bare:true});
    k.ball(51,.92,.63,cream,{glow:3,bare:true});
  },...star);
  s.tick(b=>{glint.rotation.z=.1+.056*sin(b.t);});
}

function fighterBay(s: FilmSet) {
  s.make('Hangar bay • Night watch',k=>{
    k.box(300,240,6,black,{at:[0,0,-76]});
    for(let i=-3;i<=3;i++) {
      k.box(6,194,14,'#32435e',{at:[i*34,0,-68],r:2});
      k.box(1.24,160,.64,'#517096',{at:[i*34,0,-60]});
    }
    for(let i=-2;i<=2;i++) {
      k.box(254,4,25,'#34435a',{at:[0,i*30,-60]});
      k.box(82,.72,4,'#d0edff',{at:[0,i*30-3,-48],glow:1.8});
    }
  });
  const colours=['#54b5c0','#e25d66','#e99e43','#858bd9'] as const;
  const calls=['Chidera','Ngozi','Ifeoma','Amara'];
  for (let i=0;i<4;i++) {
    const [x,y,z]=[-22+i*12,34-i*23.5,-21+i*12];
    s.make('Kite • '+i,k=>{
      fuselage(k,false,false,colours[i]!);
      k.box(23.2,6.38,4.14,'#1e2f4c',{at:[-10.8,1.76,19.84],r:.52});
      k.box(23.07,.62,3.9,colours[i]!,{at:[-10.8,-1.21,20.05],glow:.4});
      k.tube(2.13,2.13,34,'#6c718f',{at:[-12,-3,-18],rot:[PI/2,0,0]});
    },x,y,z);
    s.glow(colours[i]!,33,.42,x-38,y,z+13,2.2);
    ink(s,[x-10.8,y+1.93,z+22.02],23,6,c=>{
      c.fillStyle='#fff4d1';
      c.font="italic 600 4.14px Georgia,serif";
      c.fillText(calls[i]!,0,.08,21);
    });
  }
}

const cards: Record<LookId,[V3,V3,number]> = {
  // Camera, centre of interest, height of the frame in model units.
  wall: [[79,15,188],[0,-4,4],133], board: [[-20,6,163],[0,0,0],104],
  window: [[4,7,173],[0,.5,-2],100], wings: [[17,18,208],[2,2,0],120],
};

export class Keepsake {
  private readonly film: FilmSet;
  private readonly card: [V3,V3,number];
  constructor(kind:LookId,moved:boolean) {
    this.film=stageSet(s=>{
      const warm=kind==='wall'||kind==='board';
      s.light(warm?'#ffdfa9':'#ffefe6',warm?2.14:2.48,warm?'#ffdbc3':'#a6caff','#714877',1.23,
        [-.36,.69,.8],{shade:'#201943',warm:'#ffcc89',reach:316});
      s.lights.sun.castShadow=false;
      if (kind==='board') board(s);
      if (kind==='wall') roll(s,moved);
      if (kind==='window') windowSeat(s);
      if (kind==='wings') fighterBay(s);
      s.drift(65,[208,161,67],1.07,'#f9deb3',[1.8,3,0],4);
      s.para=.21;
    });
    this.card=kind==='wall'&&moved ? [[-91,-9,124],[-191,-40,15],72] : cards[kind];
  }
  draw(screen: Screen, dt: number, t: number, focus: DOMRect) {
    const s=this.film, cam=s.camera, w=innerWidth, h=innerHeight;
    const [eye,at,span]=this.card;
    const time=calm ? 0 : t;
    const k=1-Math.exp(-time*.22);
    const height=span*(1-.067*k)*h/Math.max(1,Math.min(focus.height*.88,focus.width*.756));
    const distance=new THREE.Vector3(...eye).distanceTo(new THREE.Vector3(...at));
    s.cam(eye,[eye[0]+14,eye[1]+5,eye[2]-5],at,at,THREE.MathUtils.radToDeg(2*Math.atan(.5*height/distance)));
    s.pose({t:time,k,speaker:null,mouth:0,blink:false},dt);
    s.frame(k,[0,0,1],screen.aspect,time,calm);
    cam.zoom=1;
    cam.setViewOffset(w,h,(w-focus.width)/2-focus.left,(h-focus.height)/2-focus.top,w,h);
    screen.plain();
    screen.glow(.31);
    s.dress(screen,time,calm?0:Math.max(0,.43-3*time),calm);
    screen.finish.uniforms.uGrade!.value=.126;
    s.render(screen,time,time);
  }
  dispose() {this.film.dispose();}
}
