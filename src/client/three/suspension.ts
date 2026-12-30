/** Two links between the hip axle, knee and tread hub. The castings
 * already have a bend in mesh space, so subtract that at each joint. */
const { PI, sin, cos, hypot, min, max, atan2, acos } = Math;
const thigh = hypot(20,34), shin = hypot(22,38);
const hipBias = atan2(20,34), shinBias = atan2(-22,38);
const stance = .54;
export const stride = 121;
export const treadBase = 6.25;

export function suspension(phase:number, speed:number, jump:number, limp:boolean) {
  const go = limp ? 0 : min(1, speed/145);
  const air = sin(PI*jump);
  const travel = go * (1-air);
  const lift = 70*air;
  const height = 78 - (limp ? 26 : 0) + lift - (3.5 + 2.46*cos(phase*4*PI))*travel;
  return { travel, air, lift, height };
}

export function tread(phase:number, spring:ReturnType<typeof suspension>) {
  const { travel, air, lift, height } = spring;
  const u = (phase%1-stance)/(1-stance);
  // Match the ground speed under load. The recovery arc begins and ends
  // with that same velocity, with no corner in the motion at touchdown.
  const rebound = u<=0 ? 0 : u-sin(2*PI*u)/(2*PI);
  const swing = u<=0 ? 0 : sin(PI*u)**2;
  const step = (stance*.5-phase%1+rebound)*stride*travel;
  const x = -2 + step - 7*air;
  const y = treadBase + 16*swing*travel + lift + 23*air;
  const down = height-y;
  const bend = acos(max(-1,min(1,(x*x+down*down-thigh*thigh-shin*shin)/(2*thigh*shin))));
  const upper = atan2(x,down) + atan2(shin*sin(bend),thigh+shin*cos(bend));
  const hip = upper - hipBias;
  const knee = -bend + hipBias - shinBias;
  const ankle = -hip-knee + .23*sin((u-.5)*PI)*swing*travel - .13*air;
  return { hip,knee,ankle,x,y };
}
