import type { Glove } from './fitting.ts';

const {sin,PI}=Math;
export const offset=5.89,pad=3.4;
// Local flexion at the knuckle and the two joints of each finger.
// Fitted against a 2.045 radius grip on the actual skinned surface.
const gripPose=[
  [.767,.607,.436],[.85,.683,.508],[.778,.598,.576],[.527,.476,.349],
] as const;
export function hold(g:Glove,amount:number,approach:number){
  const loosen=1-amount;
  for(const [i,[a,b,c]] of gripPose.entries()){
    g.flex(i,(i-1.42)*.082*loosen,
      (.081+.041*i)*loosen+a*amount,
      (.144+.048*i)*loosen+b*amount,
      (.076+.026*i)*loosen+c*amount);
  }
  g.oppose(.238+.644*approach,.087-.603*approach-.77*sin(PI*approach),.014+.18*approach,.291+1.182*approach);
  g.hand.userData.holding=amount>.998;
}

export function fold(g:Glove,open:number) {
  const fist=[
    [1.144,1.539,.967],[1.19,1.556,1.02],[1.228,1.548,.957],[1.283,1.426,.929],
  ] as const;
  for(const [i,[a,b,c]] of fist.entries()){
    g.flex(i,(i-1.42)*(.012+.101*open),a-(.909-.06*i)*open,b-1.11*open,c-.793*open,.014*(i-1.23));
  }
  g.oppose(.9391-.812*open,-.0586+.19*open,.1887-.1627*open,1.0193-.754*open);
}
