import tracks from '../story/visemes.json' with {type:'json'};

/** Ink drawings by index. The last three positions keep a rounded vowel or
 * a consonant distinct from a smile even on loud speech. */
export const SHAPES = 6;
export type Mouth = 0 | 1 | 2 | 3 | 4 | 5;
export const widthFromLevel=(v:number):Mouth=>v>.63?2:v>.26?1:0;

/** A clip may be silent, a test take or not recorded yet. Voices are keyed
 * relative to the audio playhead. A seek can land in the middle of a vowel. */
export function lipAt(clip:string,time:number):Mouth | undefined {
  const list=(tracks as Record<string,number[]>)[clip];
  if(!Array.isArray(list)) return undefined;
  if(time<0 || !Number.isFinite(time))return 0;
  // Mouth anticipates the sound by one animation frame.
  const cs=Math.floor((time+1/30)*100);
  let a=0,b=list.length;
  while(a<b) {
    const mid=(a+b)>>>1;
    if(Math.floor(list[mid]!/10)<=cs)a=mid+1;
    else b=mid;
  }
  return a ? list[a-1]!%10 as Mouth : 0;
}

/** Jaw opens less on rounded vowels and hardly at all on sibilants. */
const jaw=[0,.53,.94,.65,.37,.18] as const;
export function jawAt(shape:Mouth|undefined,level:number) {
  if(shape==null) return level;
  return jaw[shape]*(.82+.18*level);
}
