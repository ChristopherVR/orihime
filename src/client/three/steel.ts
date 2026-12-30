/** Contact motion for the swords exported in regency.glb. Y is up
 * on the quay. Art on the blade lies in the local XY plane. */
import { MathUtils, Vector3, type Group } from 'three';
import { PARRY_LANDS } from '../../sim/enemies/moves.ts';
import { PIER } from '../../story/nightforge.ts';

const ease=MathUtils.smoothstep;
const {cos,sin,atan2,PI}=Math;
const floor=.12;

// Outermost vertices of the opal, bevel and tip on the convex hull of
// the Blender model. As the blade rocks from the very tip to the bevel,
// the corresponding surface point becomes the new instantaneous pivot.
export const steel={
  Drawn:[[8.8476,4.515],[77.0395,.91],[78,.69]],
  Parrying:[[8.8476,4.515],[63.0569,.91],[64,.69]],
} as const;
type Blade=keyof typeof steel;
export function settle(blade:Blade) {
  const [gem,bevel]=steel[blade];
  return atan2(gem[1]-bevel[1],bevel[0]-gem[0]);
}
export function clearance(blade:Blade,angle:number) {
  const c=cos(angle),s=sin(angle);
  let h=0;
  for(const [x,z] of steel[blade])h=Math.max(h,x*s+z*c);
  return floor+h;
}
const still=settle('Drawn');
export const yaw=-.151;
const grip=.627;
const duration=PIER.steel-PIER.loose;

export function fallAngle(time:number){
  const {steel:hit,loose}=PIER;
  if(time<loose)return grip+.017*(1-ease(time,0,loose));
  if(time<hit){
    // A weighted hilt accelerates toward the floor about its planted point.
    const u=(time-loose)/duration;
    return grip-(grip-still)*u*u*(.944+.056*u);
  }
  const rebound=Math.min(1,(time-hit)/.169);
  return still+.029*4*rebound*(1-rebound);
}

export function swordPose(o:Group,t:number) {
  const angle=fallAngle(t);
  const slide=2.9*(1-(1-Math.min(1,Math.max(0,t-PIER.steel)/.37))**2);
  const [,bevel,tip]=steel.Drawn;
  const tilt=atan2(bevel[1]-tip[1],tip[0]-bevel[0]);
  const x=(p:typeof bevel|typeof tip,theta:number)=>p[0]*cos(theta)-p[1]*sin(theta);
  const forward=angle>tilt?x(tip,angle):x(tip,tilt)+x(bevel,angle)-x(bevel,tilt);
  o.rotation.set(-PI/2,yaw,-angle,'YZX');
  o.position.set(39.7-(forward+slide)*cos(yaw),clearance('Drawn',angle),45+(forward+slide)*sin(yaw));
}

/** The playable surrender and the cut to the court meet on this pose.
 * The game uses Vane's own axes irrespective of where the fight ended. */
export const COURT={x:-46,yaw:-.23} as const;
const up=new Vector3(0,1,0);
const flat=settle('Parrying');
export const slip=.092;
const impact=PARRY_LANDS/60;

export function parryPose(o:Group,k:number){
  const u=MathUtils.clamp((k-slip)/(impact-slip),0,1);
  const slide=ease(k,impact,impact+.211);
  const bounce=Math.min(1,Math.max(0,(k-impact)/.14));
  const r=4*bounce*(1-bounce);
  const angle=flat+.36*(1-u)+.023*r;
  // The pommel descends faster than the point. A low bounce, then
  // friction brings the guard and the bevel to rest together.
  const height=clearance('Parrying',flat);
  const y=Math.max(clearance('Parrying',angle),height+(65.9-height)*(1-u*u)+2.31*r);
  o.position.set(13-15.36*u-2.21*slide,y,-28-5.45*u-1.21*slide);
  o.rotation.set(-PI/2,1.38+1.09*u+.15*slide,-angle,'YZX');
}

export function onCourt(o:Group){
  parryPose(o,1);
  o.position.applyAxisAngle(up,COURT.yaw);
  o.position.x+=COURT.x;
  o.rotation.y+=COURT.yaw;
}

export function plantPose(o:Group,k:number){
  swordPose(o,0);
  o.position.x-=COURT.x;
  o.position.applyAxisAngle(up,-COURT.yaw);
  const lower=ease(k,.09,.68);
  const angle=MathUtils.lerp(.865,-o.rotation.z,lower);
  o.rotation.set(-PI/2,MathUtils.lerp(-.26,yaw-COURT.yaw,lower),-angle,'YZX');
  o.position.lerp(new Vector3(15,71.8,34.7),1-lower);
}
