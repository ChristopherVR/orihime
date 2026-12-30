import type { Kit } from './toon.ts';

/** Eleven across the middle row. The Penelope is the single central plaque. */
export const names = [
  'Antares','Nightingale','Wake','Cassini','Acacia','Twilight','Swift','Amaranth','Falcon','Kōri',
  'Polaris','Kepler','Clio','Arcturus','Tern','Penelope','Magpie','Arrow','Swallow','Horizon','Freesia',
  'Boreas','Delphi','Perigee','Resolute','Comet','Pioneer','Aurora','Aster','Meridian','Solace',
] as const;
export function plaque(i:number): [number,number] {
  if (i<10) return [(i-4.5)*39.2,36];
  if (i<21) return [(i-15)*36,0];
  return [(i-25.5)*39.2,-36];
}

export function nameplate(k: Kit, x: number, y:number, z:number, ship:string) {
  const own = ship==='Penelope';
  k.box(32,13,2.6,own ? '#96552d' : '#7b4123',{at:[x,y,z],r:1.04,gloss:.64});
  k.box(31,11.8,1,own ? '#ffd589' : '#ce914b',{at:[x,y,z+1.4],r:.45,gloss:.7,bare:true});
  k.box(28,9.4,.46,'#382637',{at:[x,y,z+1.98],r:.32,bare:true});
  k.box(27.4,8.8,.33,own ? '#ffe2a4' : '#ecc180',{at:[x,y,z+2.24],r:.24,bare:true});
  for (const s of [-1,1]) k.ball(.63,.63,.63,'#fee6a2',{at:[x+s*14.7,y,z+2],bare:true,gloss:1,n:6});
}
export function vigil(k:Kit,x=0,y=0,z=0) {
  k.box(8.7,2.38,8,'#713e28',{at:[x,y-5,z-1],r:.68});
  k.lathe([[4,0],[3.6,1.7],[2.5,2.4],[0,2.5]],'#edab53',{at:[x,y-4.4,z],n:12,gloss:.83});
  k.ball(2.03,3.2,2.03,'#ffaf42',{at:[x,y,z],glow:1.66,n:9,bare:true});
  k.ball(1.13,2.39,1.13,'#fff2bd',{at:[x,y-.42,z+1.08],glow:3.9,n:9,bare:true});
}
