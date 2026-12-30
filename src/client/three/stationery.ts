/** The passenger register exchanged on Mars. */
import * as THREE from 'three';
import { dice } from './toon.ts';
import { ease, vec } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';

const names='Aya Niko Ori Mei Mara Sami Jun Elli Kiran Amal Ida Zed Ines Luca Alia Jin Misha Su Min Asha Yori Ken Leo Tika Rei Ro Aki Iori Mir Sol Nita Sana Esme Teo Lio Hugo Kit Pia Arin Noor Alek Sam Ed Ada Fia Joa Elio Remy Elka Omi Amari Poe Lin Kay Carlo Pari Nell Taye Kai Oona Emil Elan Alba Xiu Kofi Ley Anya Riki Sena Kitara Ali Nooré Haru Cy Quin Mina Rory Jae Alya Tae Lux Din Iris Adae Paz Ilya Éva Renée Jude'.split(' ');

function ink(s:FilmSet,side:'slip'|'address'){
  const cv=document.createElement('canvas');
  cv.width=832;cv.height=1088;
  const c=cv.getContext('2d')!,rnd=dice(68);
  c.fillStyle='#fbe6c2';c.fillRect(0,0,832,1088);
  for(let i=0;i<9210;i++){
    c.fillStyle=rnd()>.52?'#da81581f':'#fffde634';
    c.fillRect(rnd()*832,rnd()*1088,1+rnd()*7,1+rnd()*1.4);
  }
  const gold='#a04a26',ink='#39334b';
  c.strokeStyle='#b7794d';c.lineWidth=3;
  c.strokeRect(33,33,766,1022);
  c.fillStyle=gold;
  c.font='bold 26px sans-serif';
  c.fillText('MELAS    /    EAST RELAY',66,90);
  c.textAlign='right';c.fillText(side==='slip'?'LIST     2  /  2':'PLATFORM    06',765,90);
  c.textAlign='left';
  c.fillRect(65,112,702,3);
  const write=(text:string,x:number,y:number,size:number,color:string,angle:number)=>{
    c.save();c.translate(x,y);c.rotate(angle);
    c.font=`italic ${size}px 'Segoe Script','Comic Sans MS',Georgia,serif`;
    c.fillStyle=color;
    c.fillText(text,0,0,Math.min(740,784-x));
    c.restore();
  };
  if(side==='slip'){
    c.fillStyle=ink;c.font='bold 47px Georgia,serif';c.fillText('PASSENGER REGISTER',64,187,692);
    c.font='bold 29px sans-serif';c.fillStyle=gold;
    c.fillText('NO.',76,249);c.fillText('NAME',207,249);c.fillText('GATE',624,249);
    for(let i=0;i<13;i++){
      const y=309+i*56;
      c.fillStyle='#c89d7a';c.fillRect(64,y+7,702,2);
      c.fillStyle=ink;c.fillText('0'+(i+77),81,y);c.fillText('A6',639,y);
      if(i<12)write(names[i+76]!,217,y,43,ink,-rnd()*.047);
    }
    c.translate(609,485);c.rotate(-.28);c.strokeStyle='#a13125';c.lineWidth=9;
    c.strokeRect(-161,-56,312,106);
    c.font='bold 51px sans-serif';c.fillStyle='#ae3826';c.fillText('WAIT LIST',-137,16,270);
  }else{
    c.fillStyle='#64273f';
    c.font='bold 73px Georgia,serif';
    c.fillText('MELAS  •  SCHOOL',70,461,687);
    c.fillRect(72,514,676,3);
    write('Tessaly Vane',133,670,76,ink,-.08);
  }
  const map=new THREE.CanvasTexture(cv);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  s.own(map);
  return map;
}

// The last name is a single continuous path in the register's own
// coordinates. Both the ink and the brass nib follow its arc length.
function lastName(s:FilmSet) {
  const line=[
    [215,951],[232,944],[255,944],[239,944],[236,956],[233,968],[228,979],
    [221,982],[216,977],[223,970],[236,967],[247,958],[250,965],[249,978],
    [256,979],[266,959],[263,978],[269,977],[277,963],[285,959],[289,964],
    [282,977],[275,979],[276,968],[285,960],[290,961],[296,944],[298,937],
    [295,941],[290,961],[289,975],[295,979],[305,971],[313,961],[309,958],
    [303,964],[304,975],[311,979],[324,972],
  ] as const;
  const point=new THREE.CatmullRomCurve3(line.map(([x,y])=>vec((x/832-.5)*22,(.5-y/1088)*29,.018)));
  const curve=point.getSpacedPoints(169);
  const ribbons=new THREE.BufferGeometry();
  const pairs:number[]=[],tris:number[]=[];
  for(const [j,p] of curve.entries()){
    const d=point.getTangentAt(j/(curve.length-1));
    const r=.042+.018*d.y+.009*Math.sin(.34*j);
    const i=j*2;
    for(const edge of [-1,1])pairs.push(p.x-edge*r*d.y,p.y+edge*r*d.x,p.z);
    if(j>0)tris.push(i-2,i-1,i,i-1,i,i+1);
  }
  ribbons.setAttribute('position',new THREE.Float32BufferAttribute(pairs,3));
  ribbons.setIndex(tris);
  s.own(ribbons);
  const ink=new THREE.Mesh(ribbons,new THREE.MeshBasicMaterial({color:'#352a3e',side:THREE.DoubleSide}));
  ink.name='Jude';
  return {ink,write(t:number){
    const k=ease(t,9.11,14.46);
    const step=(curve.length-1)*k;
    const i=Math.floor(step);
    ribbons.setDrawRange(0,i*6);
    return curve[i]!.clone().lerp(curve[Math.ceil(step)]!,step-i);
  }};
}

export function paper(s:FilmSet) {
  const root=s.add(new THREE.Group());
  root.name='Names 77 to 89';
  const geo=new THREE.PlaneGeometry(22,29,18,36);
  s.own(geo);
  const a=new THREE.Mesh(geo,new THREE.MeshToonMaterial({map:ink(s,'slip')}));
  const verso=ink(s,'address');
  verso.repeat.x=-1;verso.offset.x=1;
  const b=new THREE.Mesh(geo,new THREE.MeshToonMaterial({map:verso,side:THREE.BackSide}));
  const name=lastName(s);
  root.add(a,b,name.ink);
  const xyz=geo.getAttribute('position');
  const flat=xyz.clone();
  const flutter=(t:number,force=1,fold=0)=>{
    const angle=fold*(Math.PI-.013);
    const rise=Math.sin(angle),across=Math.cos(angle);
    for(let i=0;i<xyz.count;i++){
      const x=flat.getX(i),y=flat.getY(i);
      const edge=ease(y,3.3,14.5);
      const gust=1.21*Math.sin(.17*y-3.2*t+x*.07)+.55*Math.cos(4*t-.39*y-.17*x);
      const air=force*edge*gust*(1-fold);
      const curl=Math.max(0,y);
      xyz.setY(i,y+curl*(across-1)-air*rise);
      xyz.setZ(i,curl*rise+air*across);
    }
    xyz.needsUpdate=true;
    geo.computeVertexNormals();
  };
  return {root,flutter,write:name.write};
}
