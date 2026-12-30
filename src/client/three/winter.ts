import * as THREE from 'three';
import { batchParts } from './batches.ts';
import { walkTogether } from './family.ts';
import { Tracks, groundWalkers } from './footprints.ts';
import { cable, haze, lamp, many, paint, shaft, sheet } from './scenery.ts';
import type { FilmSet } from './stages.ts';
import { Structure } from './structure.ts';
import { dice, type Kit, type V3 } from './toon.ts';
import { traveller } from './travellers.ts';

const { PI, sin, cos } = Math;
const steel = '#445479', iron = '#202b46', zinc = '#8a99b7', copper = '#b55f37', ice = '#c4d7ec';
const amber = '#ffbc65', light = '#ffde96';
const air = { haze: '#7385b3', start: 400, end: 3150, light: [.55, .32, -.54] as V3 };

/** A cut into the sea wall with a working pedestrian tunnel and a separate
 * service entrance. The queue continues behind the front portal. */
function districtGate(s: FilmSet, b: Structure) {
  const p = dice(31);
  for (const [x, w] of [[-215, 48], [-59, 76]] as const) {
    for (const side of [-1, 1]) {
      const edge = x + side*w;
      b.box(edge + side*8, 50,-1039,16,116,297,steel);
      b.beam([edge,54,-891],[edge - side*20,86,-891],24,21,iron);
      b.box(edge,31,-887,14,70,24,iron);
      b.box(edge + side*6,32,-874,5,73,7,zinc);
      b.box(edge + side*4,5,-873,23,20,27,steel);
      b.box(edge,36,-874,4,37,2,amber,2.3);
      b.beam([edge,57,-878],[edge - side*18,84,-878],4,4,amber,2.3);
      for (let i=0;i<7;i++){
        const z = -916-i*39;
        b.box(edge-side*2,40,z,5,88,6,iron);
        b.box(edge-side*4,43,z,2.1,55,4,light,2.57);
        b.beam([edge-side*4,61,z],[edge-side*27,89,z],7,8,zinc);
        b.box(edge-side*2,9,z,5,14,40,copper);
        b.box(edge-side*4,12,z,3,1,38,light,2.21);
      }
    }
    b.box(x,95,-1038,2*w+9,19,310,iron);
    b.box(x,88,-879,w*2-28,11,21,steel);
    b.box(x,84,-867,w*2-37,3,4,light,2.2);
    b.box(x,46,-1192,2*w,106,4,copper,1.4);
    for (let j=0;j<9;j++) b.box(x,84,-903-j*34,w*1.3,3,4,light,1.4);
    for (let j=0;j<8;j++) b.box(x+w*(j/4-.86),37,-1187,3,74,3,light,2.11);
    s.glow(amber,171,.17,x,24,-910,.05);
    lamp(s,'#ffad54',145,171,x,58,-865);
  }
  for (const x of [-283,-151,36]){
    b.box(x,49,-968,28,120,177,steel);
    b.box(x,49,-876,16,117,11,iron);
    b.box(x,75,-866,21,6,14,zinc);
    b.box(x,80,-866,16,5,9,ice);
    for(let j=0;j<6;j++) b.box(x,16+j*8,-869,11,3,6,j%2 ? iron : copper);
    b.pipe([x-8,94,-865],[x-8,6,-865],1.71,copper);
    b.pipe([x+8,94,-865],[x+8,6,-865],1.71,zinc);
    b.box(x,66,-864,18,9,8,iron);
    b.box(x,65,-859,13,4,2,light,3);
    s.glow(light,87,.6,x,65,-855);
  }
  b.box(-121,116,-957,419,37,148,steel);
  for (const y of [101,134]) b.box(-121,y,-889,427,5,42,iron);
  b.box(-121,139,-946,437,8,162,ice);
  for (let j=0;j<52;j++){
    const x = -315+j*7.7;
    b.box(x,118,-882,2,32,3,iron);
    const d = p()**3*24;
    b.beam([x,141,-865],[x+1.3,137-d,-866],1+p()*3,1.7,ice);
  }
  const sign = paint('Evacuation intake',1536,208,(c,w,h)=>{
    c.fillStyle='#101b32';
    c.fillRect(0,0,w,h);
    c.fillStyle='#ffc66b';
    c.fillRect(4,3,w-8,6);
    c.fillRect(4,h-9,w-8,6);
    c.font='bold 158px "Barlow Condensed", sans-serif';
    c.textAlign='center';
    c.fillText('DISTRICT 6',w/2,161,1048);
    for (const x of [106,w-106]) for (const dy of [0,54]) {
      c.beginPath();
      c.moveTo(x-59,33+dy);
      c.lineTo(x,67+dy);
      c.lineTo(x+59,33+dy);
      c.lineTo(x+59,71+dy);
      c.lineTo(x,106+dy);
      c.lineTo(x-59,71+dy);
      c.fill();
    }
  });
  b.box(-84,118,-861,250,39,16,iron);
  sheet(s,sign,242,33,[-84,118,-852], [0,0,0],{k:1.32,fog:false});
  for(const x of [-267,-223,55]){
    b.box(x,117,-871,37,28,19,iron);
    for (let j=0;j<4;j++) b.box(x,108+6*j,-860,33,3,4,steel);
  }
  for (const x of [-297,50]){
    b.pipe([x,139,-930],[x,253,-930],2.15,steel);
    for (const dir of [-1,1]) {
      b.beam([x,226,-930],[x+dir*43,141,-902],1.24,1.24,iron);
      b.beam([x,173,-930],[x+dir*11,197,-930],1.5,1.5,zinc);
      b.pipe([x+dir*11,194,-930],[x+dir*11,233,-930],1.6,copper);
    }
    for (let j=0;j<6;j++) b.box(x,177+6*j,-930,22-2*j,1.8,1.8,zinc);
    b.box(x,254,-930,4,5,4,'#ff4632',3.1);
    const signal = s.flare('#ff4332',46,x,255,-926);
    s.tick(({t})=>signal(Math.max(0,cos(t*3.2))**22));
    b.box(x,146,-888,44,16,14,iron);
    for (const dx of [-10,10]) b.box(x+dx,146,-878,15,10,4,light,2.5);
    shaft(s,[x,146,-875],[x-60,2,-601],8,92,light,.21);
    s.glow(light,164,.47,x,146,-866);
  }
  s.make('Wall cables',k=>{
    for (const sag of [25,43]) cable(k,[-297,234,-930],[50,234,-930],sag,1.14,iron);
    for (const side of [-1,1]) {
      const x = side===1 ? 50 : -297;
      for(const sag of [42,69]) cable(k,[x,196,-930],[x+side*541,107,-1008],sag,1.75,iron);
    }
  });
}

/** The sea has frozen around the quay. Broad wind-carved drifts, exposed
 * seawall piers and rooftop works break up the rows of apartment blocks. */
function shoreline(s: FilmSet, b: Structure) {
  const p=dice(614);
  for (const side of [-1,1]) {
    const x0 = side===1 ? 73 : -319;
    const bank = new THREE.PlaneGeometry(1120,573,126,47).rotateX(-PI/2);
    const pos = bank.getAttribute('position');
    for (let i=0;i<pos.count;i++) {
      const x=pos.getX(i), z=pos.getZ(i);
      const d=side*x+560;
      const ledge = Math.min(1,Math.max(0,(d+32)/113));
      const snow = Math.exp(-((z-35 - 16*sin(x/65))**2)/17253);
      const ridges = 13*sin((x-z)*.043)+9*cos(z*.067+x*.01)+7*sin((x+.37*z)*.076)+2.1*sin(z*.27-x*.32);
      const height = -14 + snow*(148 + 33*sin(x/111+side)+ridges)*(.39+.61*ledge);
      pos.setY(i,height);
    }
    bank.computeVertexNormals();
    const drift=s.add(new THREE.Mesh(bank,new THREE.MeshStandardMaterial({color:ice,roughness:.61})),x0+560*side,0,-981);
    drift.receiveShadow = true;
    s.own(bank);
    for (let i=0;i<14;i++){
      const x = x0+side*(62+i*85);
      const h = 147+p()*26;
      b.box(x,h*.5,-1035,82,h,167,steel);
      b.box(x,h,-1032,86,12,183,iron);
      b.box(x,h+8,-1038,86,6,188,ice);
      b.box(x,h+20,-993,6,24,6,zinc);
      b.box(x,h+26,-993,87,3,3,iron);
      for(let j=0;j<6;j++) b.box(x-34+j*13,h-24,-949,5,37,11,iron);
    }
  }
  // A broken overhead freight crane, with cables hanging above the ice.
  for (const x of [-541, 481]) {
    for (const dir of [-1,1]) {
      b.beam([x+73*dir,41,-957],[x+30*dir,293,-957],11,11,copper);
      b.box(x,237,-954,106,12,17,iron);
      b.beam([x,410,-949],[x+dir*199,285,-946],3.7,3.7,iron);
      b.beam([x+dir*30,289,-947],[x,410,-947],7,6,steel);
    }
    b.box(x+51,280,-951,538,9,27,copper);
    b.box(x+51,303,-951,538,6,24,copper);
    b.box(x+51,308,-951,539,4,24,ice);
    for(let i=0;i<25;i++) b.beam([x-209+21*i,i%2 ? 281 : 304,-939],[x-188+21*i,i%2 ? 304 : 281,-939],3,3,copper);
    b.box(x-43,261,-948,43,29,26,zinc);
    b.box(x-41,264,-934,35,12,1,iron);
    for(const offset of [-5,5]) b.pipe([x+119+offset,277,-950],[x+119+offset,171,-950],1.06,iron);
    b.box(x+119,171,-953,28,11,17,copper);
  }
}

function crawler(k: Kit, bus: boolean) {
  const hull = bus ? '#b86735' : '#41637e';
  k.box(72,18,30,iron,{ at:[0,17,0], r:3 });
  k.box(72,15,32,hull,{at:[0,25,0],r:3});
  k.box(24,21,31,hull,{at:[22,36,0],r:5});
  k.box(24.5,12,32,'#182944',{at:[22,38,0],r:4});
  k.box(26,3,34,ice,{at:[21,46,0],r:1.3});
  k.box(43,26,32,bus?steel:iron,{at:[-13,37,0],r:2});
  k.box(45,4,34,ice,{at:[-13,51,0],r:1});
  k.box(18,6,21,steel,{at:[-19,54,0],r:1});
  k.box(20,2,23,ice,{at:[-19,57,0],r:.6});
  k.box(4,8,35,steel,{at:[-36,16,0],r:.8});
  k.box(2,6,9,'#ded9bd',{at:[-38,21,0]});
  for (let i=0;i<5;i++) k.box(15,2,1,iron,{at:[-18.5,54,-8+i*4],r:0});
  for (const side of [-1,1]) {
    const z=side*15;
    k.box(74,15,8,'#12192d',{at:[0,7.6,z],r:6});
    k.box(71,2,9,zinc,{at:[0,16,z],r:.72});
    for(let j=0;j<6;j++) {
      k.tube(5.3,5.3,1.4,steel,{at:[-28+j*11,7,z+side*4],n:10,rot:[PI/2,0,0]});
      k.tube(2,2,2.1,copper,{at:[-28+j*11,7,z+side*4],n:8,rot:[PI/2,0,0]});
    }
    for(let j=0;j<13;j++) k.box(2.1,15.4,6.7,iron,{at:[-30+j*5,7.8,z],r:.36,bare:true});
    for(let j=0;j<4;j++){
      const x=-28+j*10;
      k.box(8,8,1.6,bus?'#ffbf75':steel,{at:[x,39,side*16],glow:bus?.8:0,r:.45});
      k.box(1.4,19,2,'#697997',{at:[x-4,35,side*16],r:.2});
    }
    k.box(42,1.7,1.5,ice,{at:[-13,26,side*16],r:0});
    k.box(2,12,2,iron,{at:[22,38,side*16],r:0});
    k.limb([-31,45,z],[-31,63,z],.44,.3,iron,{n:5});
    for (const d of [0,2.9]) k.box(3.2,3.3,2.7,'#fe5539',{at:[-36.2,23,side*(12-d)],glow:2.7,r:.4});
    k.box(2,15,12,iron,{at:[-34.9,36,side*7],r:1});
    k.box(2.2,9,9,bus?'#ffc884':zinc,{at:[-35.2,37,side*7],r:.6,glow:bus?1.2:0});
    k.box(2,5,5,light,{at:[36,24,side*11],glow:2.4});
  }
  k.tube(2.3,2.7,3,amber,{at:[13,49,0],glow:2});
}

function convoy(s: FilmSet, b: Structure) {
  const road = (z: number) => -215 - Math.max(0,z+890)**2*.000198;
  const beamMap = paint('Truck beams', 128, 64, (c, w, h) => {
    const q = c.createLinearGradient(0,0,w,0);
    q.addColorStop(0, 'rgba(255,255,255,.76)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = q;
    c.beginPath();
    c.moveTo(0,h*.4); c.lineTo(w,0); c.lineTo(w,h); c.lineTo(0,h*.6);
    c.fill();
  });
  const vehicles: THREE.Group[]=[];
  for (let i=0;i<8;i++){
    const bus = i % 3 !== 1;
    const vehicle = s.make(bus?'Track bus':'Supply crawler',k=>crawler(k,bus));
    vehicles.push(vehicle);
    const shine = sheet(s,beamMap,135,103,[0,2,0],[-PI/2,0,0],{tint:'#ffcc8a',k:.82,add:true,fog:false});
    const beacon = s.flare('#ffa335',30,13,50,0,vehicle);
    s.tick(({t})=>{
      const z=111-i*141-t*20.4;
      const x=road(z), turn=Math.atan2(1,road(z-1)-x);
      vehicle.position.set(x,0,z);
      vehicle.rotation.y=turn;
      shine.position.set(x+cos(turn)*99,1.25,z-sin(turn)*99);
      shine.rotation.z=turn;
      beacon(.03+.76*Math.max(0,cos(7.6*t+i*.7))**8);
    });
  }
  batchParts(s,vehicles);
  for(let i=0;i<88;i++){
    const z=412-i*15;
    for (const offset of [-15,15]) {
      b.beam([road(z)+offset,.12,z],[road(z-15)+offset,.12,z-15],7.5,.23,'#475578');
      b.beam([road(z)+offset+4,.17,z],[road(z-15)+offset+4,.17,z-15],1.3,.3,ice);
      for(let j=0;j<4;j++){
        const end=z-j*3.75;
        b.box(road(end)+offset,.28,end,7.7,.13,2.3,'#7282a4',1,Math.atan2(road(end-1)-road(end),1));
      }
    }
  }
}

/** A line of storm markers, with a flexible guide rope on the footpath. */
/** Ploughed snow on both sides of the lane, thinner at the fence.
 * The larger ridges are continuous, with individual shards of sea ice
 * breaking the silhouette in the low tracking shot. */
function snowbank(s:FilmSet) {
  const p=dice(378), pos:number[]=[], idx:number[]=[], colors:number[]=[];
  const frost = new THREE.Color(), high = new THREE.Color('#e5eef8'), low = new THREE.Color('#91afd2');
  for (const side of [-1,1]) {
    const start=pos.length/3;
    const n=16, along=242;
    for(let i=0;i<=along;i++) for(let j=0;j<=n;j++){
      const z=-912+i*4.72, d=j/n;
      const ridge=.67+.24*cos(z*.043+side)+.19*sin(z*.122)+.1*sin(j*.97+z*.26);
      const h=-1.37+Math.pow(sin(PI*d),1.42)*ridge*(6.84+2.36*p())-.34*p();
      const x=-58+side*(80.96+47*d+2.52*cos(.063*z)+1.26*sin(.14*z+d*6.5));
      pos.push(x,h,z);
      frost.copy(low).lerp(high,Math.min(1,.23+.13*h+.16*p()));
      colors.push(frost.r,frost.g,frost.b);
      const a=start+i*(n+1)+j,b=a+n+1;
      if(i<along&&j<n) {
        if(side>0)idx.push(a,b,a+1,b,b+1,a+1);
        else idx.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const drifts = s.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({roughness:.88,vertexColors:true})));
  drifts.receiveShadow=true;
  s.own(g);
  s.make('Broken sea ice',k=>{
    const crystal = new THREE.DodecahedronGeometry(1,0);
    for (const side of [-1,1]) for(let j=0;j<157;j++){
      const size=1.74+p()**3*15, dir=side*(89+size+46*p());
      k.add(crystal, j%3===0 ? '#c7def2':'#a5bad6', {
        at:[-58+dir,.5+p()*.81,136-6.41*j],s:[size,.24*size,size*.71],
        rot:[(p()-.5)*.83,p()*PI,side*p()*.52],bare:true,gloss:.21,
      });
    }
  });
}

function footpath(s: FilmSet,b: Structure) {
  snowbank(s);
  const markers:{p:V3;r:V3}[]=[];
  for (const side of [-1,1]) {
    for (let j=0;j<10;j++){
      const z=192-j*114+(side===1?18:0);
      const x=-58+side*82;
      markers.push({p:[x,0,z],r:[0,0,0]});
      if(j>0) {
        const sag:V3[] = [];
        for (let h=0;h<5;h++) sag.push([x,16-4.9*sin(PI*h/4),z+28.5*h]);
        b.bend(sag,.61,'#414260');
      }
      s.glow(light,43,.56,x,32,z);
      if(j>=4 && j<9) {
        const glint = s.glow(light,39,.18,x,.7,z);
        glint.scale.set(23,6,1);
      }
    }
  }
  many(s,'Evacuation posts',k=>{
    k.tube(3.2,5,5,iron,{at:[0,2.5,0],n:10});
    k.tube(2.1,2.6,29,steel,{at:[0,17,0],n:10});
    for(const y of [7,13,23]) k.tube(2.6,2.75,2.7,copper,{at:[0,y,0],n:10});
    k.tube(3.1,3.3,4,iron,{at:[0,27,0],n:12});
    k.tube(2.4,2.4,7,light,{at:[0,32,0],n:12,glow:2.74});
    k.tube(2.7,3.4,2,iron,{at:[0,36,0],n:10});
    k.ball(3.5,1.7,3.45,ice,{at:[-.4,37.1,0],n:9});
    k.torus(2.3,.59,iron,{at:[0,16,0]});
  },markers,false);
}

function queue(s: FilmSet) {
  const snow = new Tracks();
  walkTogether(s,-53,-285,.367,16.6,snow);
  const crowd: THREE.Group[] = [];
  // Leave space ahead of the family in the last tracking shot. Lane partners
  // share a pace but keep their own gait and luggage.
  const lanes = [
    [-115, -90, 17, [0,5,4,1,3,0,4,2]],
    [-92, -117, 17, [2,-1,-1,3,0,2,1,3]],
    [-60, -154, 16.6, [4,-1,-1,5,1,2,4,0]],
    [-35, -149, 16.6, [1,-1,-1,0,4,3,1,5]],
    [-8, -85, 18.2, [3,4,1,2,5,1,0,4]],
  ] as const;
  for (const [x,z,speed,lane] of lanes) lane.forEach((index,i)=>{
    if(index<0)return;
    crowd.push(traveller(s,{
      x:x+sin(i*2+x)*2.1, z:z-94*i+cos(i*1.6+x)*12, vx:0, vz:-speed,
      index, size:index===5?.24:.352+.016*cos(i+x), baggage:index!==5 && i%3!==1,
      close:i>0 && i<4, snow,
    }));
  });
  batchParts(s,crowd);
  snow.build(s);
  groundWalkers(s);
}

export function evacuation(s:FilmSet) {
  const b = new Structure();
  districtGate(s,b);
  shoreline(s,b);
  convoy(s,b);
  footpath(s,b);
  b.build(s,'Coastal intake',air);
  lamp(s,'#f9b87d',65,162,1,52,-365);
  lamp(s,'#a1c9ff',56,184,-112,56,-229);
  queue(s);
  haze(s,'#ecaf9f',.24,[[-300,110,-960,2200,340],[700,90,-1300,2400,420],[0,180,-2300,4200,620]]);
  haze(s,'#99bcf6',.23,[[106,16,-205,420,46],[-181,14,-401,470,31],[122,18,-536,530,63],[-82,22,-672,508,58]]);
  s.drift(2410,[1530,715,2510],2.95,'#daeaff',[89,-65,26],82);
  s.drift(1480,[772,316,1520],1.19,'#ffffff',[64,-56,5],90);
  s.drift(2411,[436,177,1317],1.43,'#c5d7f7',[55,-41,7],68);
  s.tick(({t})=>{
    if(t<2.55) s.cam([-469,151,592],[-86,101,107],[76,107,-776],[17,86,-814],39);
    else s.cam([-111,19,-134],[-79,25,-286],[-6,24,-581],[-34,26,-634],39);
  });
}
