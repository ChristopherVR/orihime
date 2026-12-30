/** Distance to each vertical edge of the playable area on a pitched camera.
 * Ground behind the focus compresses in perspective. A character in front
 * of it approaches the lens, so the near limit is considerably shorter.
 * Reserve the boss readout above and a clear strip below the player's feet. */
export function groundFrame(pitch:number,fov:number) {
  const tilt=Math.sin(pitch), rise=Math.cos(pitch);
  const cone=2*Math.tan(fov*Math.PI/360);
  const top=.344, bottom=.332;
  const denominator=Math.max(.025,tilt-top*cone*rise);
  const near=bottom/(tilt+bottom*cone*rise);
  const far=top/denominator;
  const head=(rise+top*cone*tilt)/denominator;
  return {
    size:(span:number,tall:number)=>(span+head*tall)/(near+far),
    constrain:(z:number,h:number,back:number,front:number,tall:number)=>{
      const low=front-near*h, high=back+far*h-head*tall;
      return low>high ? (low+high)/2 : Math.max(low,Math.min(high,z));
    },
  };
}

type GroundPoint = {x:number;y:number};

/** The tall grilles only span the back of the court. Check both sides
 * of the two actors, including the swing of the lens on the way in.
 * Prefer to keep Vane on the left as in the next shot. */
export function courtAngle(v:GroundPoint,p:GroundPoint,room:GroundPoint & {r:number}) {
  const dx=p.x-v.x,dz=p.y-v.y,length=Math.hypot(dx,dz);
  if(length<1)return null;
  const mx=(p.x+v.x)/2-room.x,mz=(p.y+v.y)/2-room.y;
  let best=Infinity,angle:number|null=null;
  for(const side of [1,-1])for(const inset of [.39,.14,-.06,.61,-.42]){
    const centre=Math.atan2(-dz*side,dx*side);
    const turn=centre+side*inset;
    const yaw=Math.atan2(Math.sin(turn),Math.cos(turn));
    if(Math.abs(yaw)>2.33)continue;
    // The player's guard is on the near side of a reverse. A flatter
    // angle keeps it separate from the basket of Vane's long blade.
    const offset=side>0?.39:-.06;
    let penalty=Math.abs(offset-inset)+Math.abs(yaw)*.135+(side<0?.28:0);
    if(penalty>=best)continue;
    let clear=true;
    for(let i=0;i<=12;i++){
      const a=yaw*i/12;
      const reach=254+.82*Math.abs(dx*Math.sin(a)+dz*Math.cos(a));
      const x=mx+Math.sin(a)*reach,z=mz+Math.cos(a)*reach;
      if(Math.hypot(x,z)>room.r-24){
        if(z<-88){clear=false;break;}
        // The last spindle at either side is wider than the grille.
        if(z<192)penalty+=.065;
      }
    }
    if(clear && penalty<best){best=penalty;angle=yaw;}
  }
  // At a crowded edge, retain the normal gameplay view.
  return angle;
}
