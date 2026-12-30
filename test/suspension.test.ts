import { expect, it } from 'vitest';
import { stride, suspension, tread, treadBase } from '../src/client/three/suspension.ts';

it('keeps loaded treads level and stationary in world space',()=>{
  let previous:number|undefined;
  for(let i=0;i<=240;i++) {
    const phase=i/240;
    const spring=suspension(phase,235,0,false);
    const feet=[tread(phase,spring),tread(phase+.5,spring)];
    expect(Math.min(...feet.map(f=>f.y))).toBeCloseTo(treadBase,5);
    for(const f of feet) {
      if(f.y===treadBase) expect(f.hip+f.knee+f.ankle).toBeCloseTo(0,6);
    }
    const support=feet[0]!;
    if(phase<.54) {
      const x=support.x+stride*phase;
      if(previous!==undefined) expect(x).toBeCloseTo(previous,6);
      previous=x;
    }
  }
});

it('both castings stay connected to the commanded contact through jump and collapse',()=>{
  for(const jump of [0,.2,.5,.83,1]) for(const speed of [0,67,235,560]) {
    for(let i=0;i<=144;i++){
      const phase=i/144;
      const spring=suspension(phase,speed,jump,i===144 && !jump);
      const {hip,knee,x,y}=tread(phase,spring);
      const h=hip+knee;
      const {sin,cos}=Math;
      expect(20*cos(hip)+34*sin(hip)-22*cos(h)+38*sin(h)).toBeCloseTo(x,5);
      expect(spring.height + 20*sin(hip)-34*cos(hip)-22*sin(h)-38*cos(h)).toBeCloseTo(y,5);
    }
  }
});
