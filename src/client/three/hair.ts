import * as THREE from 'three';
import { HAIR, Kit, type V3, tinge, dice } from './toon.ts';

const { PI, sin, cos, max, min, abs } = Math;

/** Model the taper and the ink strokes together. The highlights sit on a
 * facet of the lock and deform with it, even in silhouette or in a turn. */
export function lock(k: Kit, points: V3[], width: number, deep: number, base: string, id: number): void {
  const curve = new THREE.CatmullRomCurve3(points.map((v) => new THREE.Vector3(...v)));
  const sections = width < .72 ? 10 : min(20, 4 + points.length * 2);
  const pos: number[] = [], normal: number[] = [], index: number[] = [], tint: number[] = [];
  const root = new THREE.Vector3(-1.6, 1.4, 0);
  const lateral = new THREE.Vector3(), out = new THREE.Vector3();
  const p = new THREE.Vector3(), v = new THREE.Vector3(), side = new THREE.Vector3(), u = new THREE.Vector3();
  const section = [[-1, 0, .31], [-.73, .51, .59], [-.23, .92, 1.35], [.17, 1, 1.03], [.68, .6, .74], [1, 0, .27], [.1, -.63, .36]] as const;
  const n = section.length, glints = width > 1.28 && id % 4 !== 2;
  const stride = n + (glints ? 4 : 0);
  const sample = (x: number, height: number, light: number, back = false) => {
    u.copy(p).addScaledVector(lateral, x).addScaledVector(out, height);
    pos.push(u.x, u.y, u.z);
    u.copy(out).normalize().multiplyScalar(back ? -1 : 1).addScaledVector(side, x * .91).normalize();
    normal.push(u.x, u.y, u.z);
    tint.push(light);
  };
  for (let i = 0; i <= sections; i++) {
    const t = i / sections;
    curve.getPoint(t, p);
    curve.getTangent(t, v);
    u.subVectors(p, root);
    u.addScaledVector(v, -u.dot(v)).normalize();
    lateral.crossVectors(v, u).normalize();
    // Carry the same edge through the inflection of a curl.
    if (i && lateral.dot(side) < 0) lateral.negate();
    side.copy(lateral);
    // Keep a broad underside almost to the tip. A linear taper separates
    // parallel locks at the nape into a fringe of disconnected needles.
    const w = .012 + width * (.69 + .31 * min(1, t * 3.7)) * (1 - t ** 3.52) ** 1.172;
    out.crossVectors(side, v).multiplyScalar(deep * w);
    lateral.multiplyScalar(w);
    const lift = .64 + .37 * sin(t * PI);
    for (const [x, height, light] of section) sample(x, height, light * lift, height < 0);
    if (glints) {
      // Two tapered marks, a sharp reflected band and a dark split down
      // the outer third. Keep them on the same side of the surface.
      const streak = .21 * max(0, 1 - abs(4.25 * (t - .43 - .08 * sin(id)))) ** 1.42;
      const line = .051 * sin(t * PI);
      const edge = .43 + .13 * t;
      const shine = 2.51 + 3.87 * abs(sin(id * 7.4));
      for (const z of [-1, 1]) {
        const x = -.4 + z * streak;
        sample(x, .51 + (x + .73) * .82 + .054, shine);
      }
      for (const z of [-1, 1]) {
        const x = edge + z * line;
        sample(x, 1 - (x - .17) * .4 / .51 + .06, .21);
      }
    }
    if (i === sections) continue;
    const a = i * stride;
    const quad = (j: number, end: number) => index.push(a+j, a+end, a+j+stride, a+end, a+end+stride, a+j+stride);
    for (let j = 0; j < n; j++) quad(j, (j + 1) % n);
    if (glints) { quad(n, n + 1); quad(n + 2, n + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  k.add(g, base, { gloss: HAIR, bare: width < .83, tint: Float32Array.from(index, (i) => tint[i]!) });
}

/** Hand-placed wisps and a few loose ends around a parting. */
export function wisp(k: Kit, points: V3[], w: number, base: string, tint = 0): void {
  k.lock(points, w, tinge(base, tint), { n: 16, tip: .009, gloss: HAIR, bare: true });
}

/** Mira plaits two sections from her temples into the articulated tail.
 * Leave a few flyaways below the band. */
export function plaits(k: Kit, hair: string): void {
  let id = 0;
  const lay = (w: number, tint: number, ...points: V3[]) =>
    lock(k, points, w, .48, tinge(hair, tint), id++);
  for (const s of [-1,1]) {
    for (let i = 0; i < 7; i++) {
      const a = i*.243;
      const z = (x:number)=>s*sin(a+.1)*x;
      lay(3.88, .1*sin(i*5.36), [11,11.38,z(5)], [7.14,6.6+cos(a)*11.42,z(13.6)], [-3,5.23+cos(a)*14.66,z(15.41)], [-14,2.3+cos(a)*11.62,z(11.88)], [-18,-.28,z(4.2)]);
    }
    k.ball(8.5,7.33,5.9,tinge(hair,-.05),{at:[-10.02,1.14,s*7.4],gloss:HAIR,bare:true,n:13});
    // Interleaving lobes, tapered back into the scalp.
    const braid = (t: number, lift: number, offset: number): V3 => {
      const a = .78 + t * 2.26;
      return [-1.6+(15.2+lift)*cos(a), 12.8 - t * 14.2 + offset, s*(12.65+lift)*sin(a)];
    };
    for(let i=0;i<9;i++) {
      const t = i*.105;
      const side = i%2?-1:1;
      lay(2.31+i*.057,.124*sin(i*2.41),
        braid(t-.049,.6,side*2.37),braid(t,1.48,side*2.46),
        braid(t+.08,2.81,side*.74),braid(t+.13,2.66,-side*1.78),braid(t+.21,.73,-side*2.6));
      wisp(k,[braid(t,2.01,side*2.56), braid(t+.09,3.76,side*.66),braid(t+.14,3.09,-side*1.61),braid(t+.19,1,-side*3.17)],.17,hair,.34);
    }
    lay(2.93,.07,[10,14.76,s*3.4],[13.33,12.78,s*7.23],[10.6,7,s*12.47],[6.27,3.13,s*13.37],[4.3,-1.11,s*12.73]);
    lay(.88,.16,[10.12,14.14,s*5.3],[14.12,11.64,s*8.45],[11.74,4.08,s*10.45],
      [8.4,-1.12,s*13.29],[6.63,-3.69,s*14.34],[5.97,-7.87,s*15.09],[6.64,-10.63,s*15.83]);
    wisp(k,[[10.81,10.7,s*10.9],[11.25,4.91,s*12.85],[8.82,.13,s*14.49],[6.79,-3.17,s*15.73],[6.62,-7.42,s*15.2],[7.57,-10.25,s*14.06],[7.68,-13.3,s*14.21]],.231,hair,.18);
    lay(.97,.33,[9,13,s*6.2],[13.9,10.38,s*8.97],[13.26,6.42,s*10.81],[12.14,2.96,s*11.32],[13.6,-2.4,s*10.64],[12.82,-5.21,s*10.42]);
    lay(1.39,.08,[10,12.62,s*5.94],[12,9,s*11.1],[8.28,7.23,s*12.06],[6.57,6.6,s*14.44],[2.34,5.72,s*16.05]);
    wisp(k,[[6.78,11.18,s*11], [7.61,6.81,s*14.12], [5.3,1.8,s*14.24],[2.69,-3.82,s*14.21],[2.31,-8.36,s*14.98],[4.05,-10.34,s*14.84]],.18,hair,.12);
    wisp(k,[[10.34,12.8,s*7.93], [14.26,9.76,s*9.24], [14.45,4,s*10.71], [12.31,-1.72,s*10.51]],.14,hair,.24);
    lay(1.12,.21,[8.4,12.74,s*11.58],[10.88,8.66,s*13.87],[10.62,5.8,s*14.51],[7.43,1.14,s*14.04],[6.87,-2.36,s*14.03]);
    lay(2.6,.02,[4.46,10.1,s*11.22],[4.86,6.35,s*13.39],[.24,3.64,s*13.42],[-3.01,.77,s*12.91],[-5.94,-3.61,s*11.58]);
    lay(1.86,.08,[2.62,8.44,s*11.8],[1.21,5.85,s*13.96],[-1.42,3.29,s*14.47],[-4.47,2.71,s*14.43],[-5.61,1.39,s*13.44]);
    lay(1.74,.15,[6.39,11.13,s*13.14],[3.21,10.42,s*15.56],[-.78,7.67,s*16.49],[-5.74,5.93,s*16.33],[-9.22,5.88,s*15.14]);
    lay(1.82,.04,[1.41,11.27,s*13.69],[-5.13,8.24,s*16.36],[-7.76,4.81,s*16.79],[-10.29,2.84,s*16.02],[-14.71,4.23,s*14.48]);
    wisp(k,[[4.2,7.4,s*14.27], [-.42,8.68,s*16.6], [-4,5.71,s*17.86], [-6.28,1.73,s*18.7],[-8.41,.34,s*17.31]],.27,hair,.02);
    wisp(k,[[1.53,8.86,s*15.29],[-6.2,6.47,s*17.38],[-10.6,7.16,s*17.54],[-14.18,9.44,s*15.32]],.22,hair,.22);
    wisp(k,[[.34,7.77,s*15.21],[-7.1,5.68,s*18.21],[-12.6,6.09,s*18.27],[-16.24,7.41,s*17.4]],.19,hair,.26);
    wisp(k,[[-.28,5.33,s*15.8],[-7.15,3.42,s*16.63],[-11.2,-.56,s*16.79],[-11.06,-3.71,s*16.63]],.17,hair,.15);
  }
  for (const s of [-1,1]) {
    lay(2.41,.18,[-3.85,5.2,s*14.83],[-6.31,1.15,s*15.26],[-9.91,-.93,s*13.66],[-14.33,-1.49,s*11.73],[-18.47,1.32,s*7.33]);
    lay(2.23,.21,[-4.38,2.72,s*13.58],[-6.42,-.89,s*14.12],[-8.24,-3.33,s*11.8],[-13.94,-4.55,s*9.03],[-18.04,.63,s*4.43]);
    lay(2.11,.04,[-2.86,.49,s*12.21],[-5.1,-1.41,s*12.21],[-7.18,-4.47,s*10.69],[-11.14,-5.29,s*7.86],[-16.87,-.47,s*3.3]);
    wisp(k,[[-2.94,2.76,s*14.46],[-5.76,-1.41,s*15.21],[-9.82,-4.05,s*13.08],[-13.28,-5.29,s*10.41],[-17.09,-2.16,s*6.54]],.24,hair,.29);
    wisp(k,[[8.06,11.71,s*11.63],[8.28,8.19,s*13.52],[7.76,4.93,s*14.83],[5.02,-.83,s*16.92],
      [4.67,-3.98,s*16.13],[3.37,-8.39,s*16.9],[4.55,-12.63,s*17.11],[6.08,-15.4,s*16.42]],.32,hair,.15);
    wisp(k,[[12.58,11.07,s*10.79],[13.26,8.2,s*12.59],[11.17,3.67,s*14.02],[7.04,-.61,s*14.49],
      [4.19,-3.21,s*16.53],[3.14,-6.7,s*17.21],[4.28,-10.5,s*16.78]],.19,hair,.27);
  }
  lay(2.41,.14,[10.34,14,-1.31],[14.44,12.16,1.84],[15.11,9.21,4.66],[14.53,6.2,6.41],[12.68,3.96,9.16]);
  lay(1.74,.16,[11.27,13.89,-1.74],[15.49,11.19,-1.55],[16.46,7.89,.42],[15.84,3.73,1.31],[15.69,1.05,.78]);
  lay(1.04,.12,[9.77,14.75,-3.74],[14.88,11.16,-3.59],[16.27,7.81,-2.67],[15.36,4.6,-3.61],[15.24,3.31,-5.77]);
  lay(1.78,.26,[9.81,13.32,-4.8],[14.02,10.52,-5.22],[14.67,7.72,-6.68],[13.42,4.26,-9.43]);
  lay(.78,.23,[11.77,13.18,.56],[15.14,11.31,2.4],[15.76,9,3.94],[14.31,6.69,5.83],[14.36,4.2,5.7]);
  lay(1.23,.24,[12.58,10.81,-7.51],[14.67,9.69,-10.54],[13.94,6.92,-13.24],[9.62,2.1,-14.69],[8.88,-.36,-15.09],[10.73,-2.87,-15.71]);
  wisp(k,[[12.58,10.91,-6.84],[15.13,9.74,-10.98],[14.17,6.78,-13.91],[10.19,2.06,-15.35],[9.59,-.44,-15.27],[11.45,-3.1,-14.36]],.19,hair,.33);
}

/** A crown of overlapping curls. Orient each spiral in the tangent plane
 * of the head, then turn the tip back into the curl. */
export function coils(k: Kit, color: string): void {
  const rng = dice(843);
  const curl = (center: THREE.Vector3, radius: number, turn: number, lift: number) => {
    const outward = center.clone().sub(new THREE.Vector3(-6.42,4.5,0)).normalize();
    const along = outward.clone().cross(new THREE.Vector3(0,1,0)).normalize();
    const up = along.clone().cross(outward);
    const wind = rng()>.5 ? 1 : -1;
    const path: V3[] = [], edge: V3[] = [], accent: V3[] = [];
    const loops = 6.97 + rng()*1.23;
    const tint = rng()*.39+.013;
    for (let i=0;i<=11;i++) {
      const t=i/11, a=turn + t*wind*loops, r=radius*(1.16-.78*t*t);
      const p=center.clone().addScaledVector(along,cos(a)*r).addScaledVector(up,sin(a)*r*.88)
        .addScaledVector(outward,radius*lift*(sin(t*2.34)*1.411-.492));
      path.push(p.toArray());
      if(i>=4 && i<=9) accent.push(p.clone().addScaledVector(outward,radius*.92*(1-t)**.67).toArray());
      if(i>=2 && i<=10) {
        const w=r + radius*.53*(1-t);
        edge.push(center.clone().addScaledVector(along,cos(a)*w).addScaledVector(up,sin(a)*w*.88)
          .addScaledVector(outward,radius*lift*(sin(t*2.34)*1.24-.21)).toArray());
      }
    }
    k.lock(path, radius*.92, tinge(color,tint), { n:16, tip:.097, gloss:HAIR });
    k.lock(edge, radius*.092, tinge(color,-.39), {n:10,tip:.018,bare:true});
    if(rng()>.32) k.lock(accent,radius*.135,tinge(color,.99),{n:7,tip:.022,bare:true});
  };
  for (const [h,r,n] of [[16,.39,9],[12.7,.7,17],[8.4,.93,22],[4.7,1,25],[.45,.99,24],[-3.92,.94,22],[-7.61,.81,18],[-10.13,.64,13]] as const) {
    const phase = rng()*.81;
    for(let i=0;i<n;i++) {
      const a = i*2*PI/n+phase;
      const x = cos(a), y = 5.69+h+(rng()-.5)*2.41;
      if(x>.3 && y<8 || x>.51 && y<11 || x>-.032 && y<2 || x>-.27 && y<-2.14) continue;
      const center = new THREE.Vector3(-6.84+x*r*21.91, y-1.24, sin(a)*r*23.14);
      const rad=1.98+rng()*.91;
      k.ball(rad*1.32,rad*1.36,rad*1.34, tinge(color,-.074),{at:center.toArray(),n:9,bare:true});
      curl(center, rad, rng()*PI*2, 1.39);
    }
  }
  // Small curls at the hairline soften the break between hair and face.
  for(const [x,y,z,r] of [[14.15,11.5,3.85,2.27],[14.7,12.2,-1,2.36],[13.51,10.45,-5.55,2.67],
    [10.6,9.67,8.8,2.12],[8.56,8,11.42,2.44],[6.44,5.23,12.38,2.17],[8.9,5.17,-11.99,2.59],
    [5.71,3.12,-14.06,2.19],[7.86,8,-13.88,2.67],[4.18,1.48,12.76,1.5],
    [11.7,8.9,4.66,2.77],[14.64,8.33,4.37,1.26],[14.94,8.31,1.43,1.52],[14.13,7.81,3.28,1.04],
    [10.51,9.33,-10.3,2.54],[7.47,5.73,-14.73,2.34],[6.64,3.7,-14.92,2.23]] as const) curl(new THREE.Vector3(x,y,z),r*.87,2.6,1.14);
  for(const s of [-1,1]){
    for(const [x,y,z,r] of [[-1.8,7.8,18.7,2.77],[-1.6,3.7,17.81,2.32],[-5.42,-1.1,19.8,2.5],[-7.48,-4.2,16.67,2.6],[-8.13,-6.53,13.72,2.19],
      [-3.41,-1.86,17.57,2.72],[-5.17,-4.69,18.18,2.34],[-7.44,-6.11,17.62,2.17],[-8.17,-7.27,15.47,1.71]] as const) {
      curl(new THREE.Vector3(x,y,z*s),r,1.88,1.72);
    }
    wisp(k, [[9,9.4,s*13.4],[5.36,10.36,s*16.86],[.6,12.86,s*19.38],[-2,9.21,s*22.61],[2.1,7.1,s*21.47]],.34,color,.24);
    wisp(k, [[-11,3.7,s*17.81],[-7,3,s*21.37],[-6.31,-1,s*22.74],[-11,-1.65,s*21.69],[-13,1.37,s*19.73]],.38,color,.22);
  }
}

/** One link of the swinging braid. Two bundles hook around a darker core
 * and disappear into the next link, even when the chain flexes. */
export function braidLink(k: Kit, hair: string, i: number): void {
  const r = 4.74 - i*.34;
  if (i===6) {
    for(let n=0;n<9;n++) {
      const a=n*PI*2/9, x=cos(a), z=sin(a);
      k.lock([[x,1,z],[x*1.76,-4,z*1.71],[x*2.76,-7.55,z*2.71],[x*3.25+.43,-10.74,z*3.2-.33],[x*2.98+2.59,-13.94-sin(n*3.76)*2.48,z*3.46-.71]],1.68,tinge(hair,sin(a)*.19),{n:13,tip:.009});
    }
    k.tube(2.46,2.82,2.4,'#3e2522',{n:16});
    k.torus(2.61,.39,'#eeb451',{rot:[PI/2,0,0],n:16,gloss:.71});
    return;
  }
  k.tube(r*.69,(r-.39)*.69,8.44,tinge(hair,-.26),{at:[0,-4,0],n:10,bare:true});
  for(const s of [-1,1]) {
    const y = s*.81;
    const lobe: V3[] = [[s*.14*r, y+.81, -s*.35*r], [s*r*.77,-1.77+y,s*r*.12],
      [s*r*.56,-4.71+y,s*r*.71],[-s*r*.29,-7.21+y,s*.52*r],[-s*.57*r,-9.66+y,-s*r*.09]];
    k.lock(lobe,r*.74,tinge(hair,s*.076),{n:12,flat:.96,tip:.56,gloss:HAIR});
    for (const offset of [-.28, .18]) {
      const strand = lobe.map(([x,h,z],j): V3 => [
        x + s*r*(j < 3 ? .63 : .295), h + offset*r, z + s*r*(j < 2 ? .36 : .51),
      ]);
      k.lock(strand,r*.105,tinge(hair,offset*1.18),{n:12,tip:.046,bare:true});
    }
    const stroke = lobe.map(([x,h,z],j): V3 => [x + s*r*(j < 3 ? .43 : .01), h, z + s*r*(j < 2 ? .15 : .21)]);
    k.lock(stroke,r*.147,tinge(hair,.32),{n:13,bare:true,tip:.22});
  }
}
