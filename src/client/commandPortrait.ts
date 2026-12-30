import * as THREE from 'three';
import type { Figure3 } from './three/people.ts';
import type { Lights } from './three/screen.ts';
import { VANE_HILT } from './three/propGrip.ts';
import { saluteSteel } from './three/swordplay.ts';
import { rimLight } from './three/toon.ts';
import warden from './art/painted/tessaly.webp';
import captain from './art/painted/maro.webp';

export const command = {
  maro: {
    art:captain, colour:'#535fca',
    pose:{turn:-1.808, yaw:.689, pitch:.043, roll:.14, glance:.098, offset:-.82},
    chest:{height:7.81, fov:8.15}, face:{height:.79, fov:5.18},
    views:[['portrait','Portrait'],['watch','Close-up'],['coat','Uniform']],
  },
  tessaly: {
    art:warden, colour:'#ba263d',
    pose:{turn:-1.16, yaw:-.816, pitch:.025, roll:.119, glance:.019, offset:-.07},
    chest:{height:8.21, fov:8.28}, face:{height:.98, fov:5.39},
    views:[['portrait','Portrait'],['cover','Cover'],['light','First light'],['duel','Duel'],['grip','Sword'],['parry','Parry']],
  },
} as const;

export function armedView(view:string){
  return view==='duel'||view==='grip'||view==='parry';
}

/** The painted title catches her looking down across the quay. The film
 * catches her lifting her eyes into the sun. Both use the same head. */
const titlePose={
  turn:-1.83, yaw:-.714, pitch:-.108, roll:.214, glance:.32, lower:.002,
  height:3.68, offset:-4.24, fov:4.64,
  travel:.143, along:3.23, night:.38, light:.722, gust:.82,
} as const;

export function illumination(lights:Lights,view:string) {
  if(view==='cover'){
    lights.set('#ffd296',1.97,'#e9b6a5','#923752',.91,[-.8,.27,.07]);
    rimLight.value.set('#ffb543').multiplyScalar(1.72);
  } else if(view==='light'){
    lights.set('#ffe1a5',2.06,'#f3c4a9','#9e454e',1.08,[-.72,.34,.39]);
    rimLight.value.set('#ffbb58').multiplyScalar(1.52);
  } else if(armedView(view)){
    lights.set('#ffe3ac',1.84,'#b7b6ff','#ad3f47',1.17,[.36,.71,.64]);
    rimLight.value.set('#ff9349');
  } else {
    lights.set('#ffe2bf',2.29,'#c3d7ff','#bd849c',1.38,[.68,.51,.85]);
    rimLight.value.set('#78cbff').multiplyScalar(1.28);
  }
  lights.aim(0,0);
}

type Point=readonly [number,number,number];

/** Both officers wear their own coats. The blades use the same two-hand
 * constraint as the salute in the court. */
export function commandPortrait(f:Figure3,id:keyof typeof command,view:string,time:number,dt:number):{eye:Point;at:Point;fov:number}{
  const cover=view==='cover', light=view==='light'||cover, armed=armedView(view);
  const pulse=Math.sin(time*1.8);
  const guard=armed ? saluteSteel(1,0,0,0,0,.014*Math.sin(time*2.42)) : undefined;
  f.wind=light ? .63 : armed ? .46 : .2;
  f.play(armed?'idle':'atEase',0,time,dt,0,'stern',guard);
  const expression = view==='light' ? 'sad' : cover || view==='watch' || armed ? 'stern' : 'calm';
  f.speak(expression,0,time%4.63<.109);
  if(armed||view==='coat'){
    f.root.rotation.y=armed?-2.02:-1.42;
    f.holdDirection(armed?-.12:.11,.014*pulse,0);
    if(view==='grip'||view==='parry'){
      const main=view==='grip';
      // Follow the centre of the hilt as the wrist breathes.
      const grip=(main ? f.tip : f.hand).parent!;
      const {x,y,z}=grip.localToWorld(new THREE.Vector3(VANE_HILT,0,0));
      return {eye:main ? [x-224,y+37,z-32] : [x-61,y+57,z+208],at:[x,y,z],fov:6.75};
    }
    return {eye:[0,96,400],at:[0,armed?78:68,0],fov:armed?28:22.6} as const;
  }
  if(light){
    // Hold the tear on the cheek while the updraft runs through the hair.
    const phase=.5+.33*Math.sin(3.98*time)+.17*Math.cos(5.26*time);
    const gust=.943+.044*Math.sin(2.13*time)+.013*Math.cos(3.33*time);
    if (cover) f.skin.night.value=titlePose.night;
    const air=gust*(cover ? titlePose.gust : 1);
    f.updraft((cover ? titlePose.light : .91)+.06*pulse,air*phase,air*(1-phase));
    f.tear(1,cover ? titlePose.travel : .59,cover ? titlePose.along : 0);
  }
  const pose=cover ? titlePose : command[id].pose;
  const {height,fov}=cover ? titlePose : view==='portrait' ? command[id].chest : command[id].face;
  f.root.rotation.y=pose.turn;
  f.holdDirection(pose.yaw+.016*Math.sin(.83*time),pose.pitch+(view==='light' ? .04 : 0)+.011*pulse,pose.roll);
  f.glance(pose.glance,cover ? titlePose.lower : .005);
  const y=f.eyes(new THREE.Vector3()).y-height;
  return {eye:[pose.offset,y-13,300],at:[pose.offset,y,0],fov};
}
