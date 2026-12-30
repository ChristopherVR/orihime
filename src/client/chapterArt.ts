/** Animation cels for the chapter cover. Work in the illustrator's coordinates.
 * The collar stays put. Two strips of different lengths share the same gust. */
import { el } from './dom.ts';
import { calm } from './presentation.ts';

type Pen=CanvasRenderingContext2D;
const { PI,sin,cos,pow,abs }=Math;
const tau=PI*2, W=1672,H=941;
const cache=new WeakMap<HTMLElement,ReturnType<typeof canvasLayer>>();

function light(g:Pen,x:number,y:number,r:number,c:string,alpha:number,flat=1){
  g.save();
  g.translate(x,y);
  g.scale(1,flat);
  const glow=g.createRadialGradient(0,0,0,0,0,r);
  glow.addColorStop(0,`rgba(${c},${alpha})`);
  glow.addColorStop(.34,`rgba(${c},${alpha*.39})`);
  glow.addColorStop(1,`rgba(${c},0)`);
  g.fillStyle=glow;
  g.fillRect(-r,-r,2*r,2*r);
  g.restore();
}

function cloudBand() {
  // A small part of the planet becomes visible through the flying ends.
  const layer=el('canvas');
  layer.width=580;layer.height=310;
  const g=layer.getContext('2d')!;
  g.setTransform(2,0,0,2,-2610,-1040);
  const band=g.createLinearGradient(1444,519,1500,670);
  band.addColorStop(0,'#6f4150');
  band.addColorStop(.3,'#774550');
  band.addColorStop(.58,'#8a4d50');
  band.addColorStop(.73,'#9d594f');
  band.addColorStop(1,'#da7149');
  g.fillStyle=band;
  g.fillRect(1305,520,290,155);
  light(g,1358,558,121,'212,97,65',.54);
  light(g,1581,594,102,'211,99,57',.43);
  let z=22;
  const rnd=()=>{z=48271*z%2147483647;return z/2147483647;};
  for(let i=0;i<3200;i++){
    const x=1305+292*rnd(),y=522+155*rnd();
    const w=rnd()**3*5+.34;
    g.fillStyle=i%3?'#542e460c':'#ffb57217';
    g.beginPath();g.ellipse(x,y,w,rnd()*1.3+.11,-.47,0,tau);g.fill();
  }
  for(let i=0;i<18;i++){
    const x=1341+215*rnd(),y=565+94*rnd();
    for(let j=0;j<16;j++){
      const d=rnd()*31;
      g.fillStyle='#ffac5430';
      g.beginPath();g.ellipse(x+d,y-.51*d+sin(d*.3)*1.22+6*rnd(),rnd()*4,.73,-.57,0,tau);g.fill();
    }
  }
  // Keep the original coat edge and radio mast in front of the sky.
  const mask=el('canvas');
  mask.width=580;mask.height=310;
  const m=mask.getContext('2d')!;
  m.setTransform(2,0,0,2,-2610,-1040);
  const edge=new Path2D('M1324 572 Q1358 563 1379 574 C1439 536 1507 537 1539 565 Q1545 572 1545 584 Q1547 603 1564 620 Q1575 625 1582 643 Q1549 618 1513 605 Q1477 587 1462 590 Q1454 598 1449 608 Q1472 612 1480 629 Q1488 646 1499 657 Q1477 643 1449 628 Q1437 619 1415 636 C1395 644 1391 615 1374 610 L1343 603 L1325 594 Z');
  m.fill(edge);
  m.lineWidth=7;m.lineJoin='round';m.stroke(edge);
  g.globalCompositeOperation='destination-in';
  g.resetTransform();
  g.filter='blur(5px)';
  g.drawImage(mask,0,0);
  return layer;
}

/** Draw alternate sides of the red silk. The arc length of each strip
 * stays fixed as the wave travels from knot to tip. A turnover exposes
 * the dark lining, with a narrow warm edge along the upper fold. */
function silk(g:Pen,t:number,front:boolean){
  const N=80;
  const flap=sin(t*1.73)+.31*sin(t*3.48+1.14);
  const phase=3.48*t+(front?.22:1.36)+.53*sin(t*.79);
  const length=front?305:225;
  const roll:number[]=[],xs:number[]=[],ys:number[]=[],ws:number[]=[],tilt:number[]=[];
  let x=1282,y=570;
  for(let i=0;i<=N;i++){
    const u=i/N;
    const amplitude=.012+u*.4;
    const sway=.51*sin(u*8.41-phase)+.181*sin(13.9*u-phase*1.33)+.206*flap;
    const a=(front?.067:.32)+.26*Math.exp(-u*6)+amplitude*sway*2.7+.289*cos(u*6.21)*sin(phase*.77)*u;
    if(i){x+=cos(a)*length/N;y+=sin(a)*length/N;}
    const w=(front?21.4:14.2)*(.44+.76*sin(PI*pow(u,1.46)))*(1-pow(u,5));
    const twist=sin(6.8*u-phase*.81+(front?.49:.96));
    roll.push(twist);xs.push(x);ys.push(y);ws.push(w*(.76+.24*abs(twist))*Math.min(1,u*10+.013));
    tilt.push(-.46*sin(a)+.217*twist);
  }
  type Profile=number|((i:number)=>number);
  function ribbon(top:Profile,low:Profile,color:string,edge?:string){
    g.beginPath();
    const pass=(i:number,k:Profile)=>{
      const d=ws[i]!*(typeof k==='number'?k:k(i));
      g.lineTo(xs[i]!+d*tilt[i]!,ys[i]!+d);
    };
    for(let i=0;i<=N;i++)pass(i,top);
    for(let i=N;i>=0;i--)pass(i,low);
    g.closePath();
    g.fillStyle=color;g.fill();
    if(edge){g.strokeStyle=edge;g.lineWidth=1.69;g.lineJoin='round';g.stroke();}
  }
  ribbon(-1,1,front?'#4b0b20':'#370c1c','#200815');
  g.save();
  g.clip();
  const bright=(i:number)=>roll[i]!*.94+.24*cos(8*i/N+phase);
  const lip=(i:number)=>sin(i*9/N-phase*.72);
  ribbon(-1,i=>.12+.81*bright(i),front?'#7a1423':'#541022');
  ribbon(-1,i=>-.72+.96*bright(i)+.4*lip(i),front?'#b51f29':'#871222');
  ribbon(i=>.35+.76*bright(i),1,front?'#310b1c':'#290e1c');
  ribbon(i=>.44+.74*bright(i),i=>.5+.74*bright(i),front?'#400c1d':'#350b1e');
  ribbon(-1,i=>-.981+.35*Math.max(0,bright(i)),front?'#ef482d':'#a72b26');
  ribbon(-1,i=>-.99+.095*Math.max(0,bright(i)),front?'#ff9a46':'#ed562f');
  g.restore();
}

function solar(g:Pen,t:number){
  const x0=1015,y0=688;
  // A trapped star, seen between the stationary ribs of the forge.
  g.save();
  g.translate(x0,y0);
  g.globalCompositeOperation='lighter';
  const heat=.67+.2*sin(t*2.31)+.11*sin(t*6)+.026*sin(28*t);
  light(g,0,0,145,'255,99,22',heat*.36);
  light(g,0,0,277,'255,178,52',.04+.062*heat,.046);
  for(let i=0;i<48;i++){
    const a=i*tau/48+t*.32;
    const impulse=sin(2.54*t+i*8.51);
    const r=48+19*sin(i*3.9)+14*impulse;
    g.beginPath();g.moveTo(18*cos(a),18*sin(a));
    g.quadraticCurveTo(42*cos(a+.13),42*sin(a+.13),r*cos(a+.09),r*sin(a+.09));
    g.strokeStyle=`rgba(255,176,64,${.36+.25*impulse})`;
    g.lineWidth=1.7+sin(79*i);g.stroke();
  }
  // Two elliptical races sit inside the heavy stationary ribs. Only the
  // near half eclipses the star. The opposite half catches the backlight.
  for(let side=0;side<2;side++){
    const spin=t*.328+.52;
    const b=spin+((sin(spin)>0)!==Boolean(side)?PI:0);
    g.globalCompositeOperation=side?'source-over':'lighter';
    const sheen=g.createLinearGradient(-68,-144,42,140);
    sheen.addColorStop(0,side?'#b95b26':'#e989315e');
    sheen.addColorStop(.36,side?'#ffb441':'#ffda7287');
    sheen.addColorStop(.57,side?'#ffe494':'#ffba4e7d');
    sheen.addColorStop(1,side?'#80351c':'#e8872c63');
    g.beginPath();
    for(let i=0;i<=90;i++){
      const a=i*PI/90;
      const offset=sin(a)*cos(b);
      const z=sin(a)*sin(b);
      const k=143/(1-.126*z);
      g.lineTo((offset+.127*cos(a))*k,(cos(a)-offset*.11)*k);
    }
    g.lineWidth=side?5.45:2.85;
    g.strokeStyle=side?'#501822a3':'#ffad3723';
    g.stroke();
    g.strokeStyle=sheen;
    g.lineWidth=side?3.5:1.33;
    g.stroke();
    if(sin(b)>0){
      g.strokeStyle='#ffca63';
      g.setLineDash([1,14]);g.lineDashOffset=11*t;
      g.lineWidth=6.3;g.stroke();g.setLineDash([]);
    }
  }
  g.globalCompositeOperation='lighter';
  const theta=t*.47;
  for(let j=0;j<6;j++){
    const a=theta+j*tau/6;
    const r=16+sin(a*4+t*.77)*4;
    g.beginPath();g.arc(0,0,r,a,a+.6);
    g.strokeStyle='#ffe082c3';g.lineWidth=2.3;g.stroke();
  }
  // Attached light markers projected from a tilted, turning armillary.
  for(let i=0;i<94;i++){
    const a=i*tau/94+.37*t;
    const turn=.33*t;
    const x=158*cos(a),y=156*sin(a),z=cos(a)*39;
    const px=x*cos(turn)+z*sin(turn);
    const depth=z*cos(turn)-x*sin(turn);
    const X=px+y*.124, Y=y-px*.063;
    if(depth<0 && (abs(X+109)<13||abs(X-51)<11|| (X<0&&abs(Y+.29*X)<20)))continue;
    const strong=i%12===0;
    const k=strong?1.5:depth<0?.45:.91;
    g.fillStyle=depth<0?'#ffa35268':'#ffc265b4';
    g.beginPath();g.arc(X,Y,k,0,tau);g.fill();
    if(strong)light(g,X,Y,9,'255,125,24',depth<0?.31:.82);
  }
  g.restore();
}

function canvasLayer(root:HTMLElement) {
  const layer=el('div','chapter-motion');
  const canvas=el('canvas');
  canvas.width=1440;canvas.height=708;
  layer.setAttribute('aria-hidden','true');
  layer.append(canvas);
  root.prepend(layer);
  const g=canvas.getContext('2d')!;
  const band=cloudBand();
  let prev=0,width=0,height=0;
  return (now:number)=>{
    const w=root.clientWidth,h=root.clientHeight;
    if(calm){layer.hidden=true;return;}
    layer.hidden=false;
    if(width!==w||height!==h){
      width=w;height=h;
      const style=getComputedStyle(root);
      const size=style.backgroundSize.split(',')[1]!.trim();
      const x=parseFloat(style.backgroundPositionX.split(',')[1]!)/100;
      const y=parseFloat(style.backgroundPositionY.split(',')[1]!)/100;
      const scale=size==='cover'?Math.max(w/W,h/H):parseFloat(size.split(' ')[1]!)/H;
      canvas.style.width=960*scale+'px';
      canvas.style.height=472*scale+'px';
      canvas.style.top=((h-scale*H)*y+389*scale)+'px';
      canvas.style.left=((w-scale*W)*x+712*scale)+'px';
    }
    if(now-prev<1000/44)return;
    prev=now;
    const t=now*.001;
    g.setTransform(1.5,0,0,1.5,-712*1.5,-389*1.5);
    g.clearRect(712,389,960,472);
    g.drawImage(band,1305,520,290,155);
    silk(g,t,false);silk(g,t,true);
    solar(g,t);
    g.save();
    g.globalCompositeOperation='lighter';
    for(let i=0;i<59;i++){
      const u=(i*1.618+t*(.062+.017*(i%5)))%1;
      const X=716+(i*157)%608+u*382+17*sin(i*2.741+u*5);
      const Y=790-363*u-.5*(i*27%177)+28*sin(4*u+i);
      const k=sin(u*PI)*(.54+.44*sin(3*t+i*.52));
      g.fillStyle=`rgba(255,167,55,${k})`;
      g.beginPath();g.ellipse(X,Y,2.28,.83,-.64,0,tau);g.fill();
      if(i%3===1)light(g,X,Y,7,'255,61,11',.6*k);
    }
    g.restore();
  };
}

export function animateChapter(menu:HTMLElement,now:number) {
  const root=menu.querySelector<HTMLElement>('.nightforge, .title-forge');
  if(!root || (!cache.has(root)&&calm))return;
  if(!cache.has(root))cache.set(root,canvasLayer(root));
  cache.get(root)!(now);
}
