import * as THREE from 'three';
import type { HeroId, ShipPart } from '../../sim/types.ts';
import { SHIP_PARTS } from '../../sim/items.ts';
import { el } from '../dom.ts';
import { calm } from '../presentation.ts';
import { portraitSky } from './portraitSky.ts';
import { Lights, type Screen } from './screen.ts';
import { orihime, type CraftState } from './ships.ts';
import { skiff, strider } from './rides.ts';
import { interceptor } from './kite.ts';
import { rimLight } from './toon.ts';

const fittings: Record<ShipPart, [x:number, y:number, z:number, yaw:number, pitch:number]> = {
  hull: [15, -5, 16, -.19, .14],
  guns: [44, 20, 0, .28, .38],
  missiles: [-28, 26, 6, -.3, .46],
  engine: [-124, 3, 0, -.67, .18],
  cannon: [107, 4, 0, .54, .13],
};

/** Attach a drag to one real model. A detached control takes its listeners
 * with it when the owner swaps to a different panel. */
export function turntable(node: HTMLElement, turn: (yaw:number, pitch:number)=>void) {
  let pointer = -1;
  let x = 0, y = 0;
  node.onpointerdown = e => {
    if (!e.isPrimary || e.button) return;
    node.setPointerCapture(pointer = e.pointerId);
    x = e.clientX;
    y = e.clientY;
  };
  node.onpointermove = e => {
    if (e.pointerId !== pointer) return;
    const k = Math.PI / Math.max(240,node.clientWidth*.73);
    turn((x-e.clientX)*k,(e.clientY-y)*k*.5);
    x = e.clientX;
    y = e.clientY;
  };
  node.onlostpointercapture = () => { pointer = -1; };
}

/** The projection follows real hardpoints while the player inspects a part.
 * Reuse the running game's renderer and the moving ship, down to the gun lifts. */
export class Drydock {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(14,1,1,3500);
  private readonly subject: {
    root: THREE.Group;
    pose: (t:number,state:CraftState)=>void;
    dispose: ()=>void;
  };
  readonly model: 'orihime' | 'kite' | 'gold' | 'strider' | 'skiff';
  private readonly backdrop = portraitSky(this.scene);
  private readonly lights = new Lights(340);
  private readonly at = new THREE.Vector3(19,12,0);
  private readonly socket = new THREE.Vector3();
  private readonly cursor = el('div','yard-mark','',el('i'),el('span'));
  readonly area = el('div','yard-view','',this.cursor);
  private time = 0;
  private yaw = .18;
  private pitch = .26;
  private angle = .34;
  private elevation = .32;
  private part: ShipPart | null = null;
  constructor(model:Drydock['model']='orihime',hero:HeroId='kaito',color='#c72f34') {
    this.model=model;
    if (model==='orihime') {
      const ship=orihime();
      this.subject={root:ship.root,pose:ship.pose,dispose:()=>ship.skin.dispose()};
    } else if (model==='skiff' || model==='strider') {
      const walker = model==='strider';
      const ride = (walker ? strider : skiff)(hero, color);
      let last = 0;
      this.subject={root:ride.root,pose:t=>{
        ride.pose(t,Math.min(.05, t-last),{speed:walker?0:.46,leap:0,fire:0,limp:false,lean:0,aim:0});
        last = t;
      },dispose:ride.drop};
      this.pitch = walker ? .13 : .33;
      this.yaw = this.angle = walker ? 1 : .68;
      this.at.set(0, walker ? 86 : 63, 0);
    } else {
      const kite=interceptor(model==='gold');
      this.subject={root:kite.root,pose:t=>kite.set(t,.37),dispose:kite.dispose};
      this.pitch=.72;
      this.yaw=.78;
      this.at.set(-6,1,0);
    }
    this.lights.set('#ffdfc0',2.34,'#a6d2ff','#a76e76',1.32,[.65,.68,.76]);
    this.lights.aim(0,0);
    this.lights.sun.castShadow = false;
    this.scene.add(this.subject.root,this.lights.root);
    this.backdrop.nebula.material.uniforms.band!.value.set('#9377cc');
    this.cursor.hidden = true;
    turntable(this.area, (dx,dy) => this.turn(dx,dy));
  }

  turn(dx:number,dy:number) {
    this.yaw += dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch+dy,-.6,1.12);
  }
  inspect(part:ShipPart) {
    if (this.part === part) return;
    this.part = part;
    this.cursor.hidden = false;
    this.cursor.lastElementChild!.textContent = SHIP_PARTS[part].name;
    this.yaw = fittings[part][3];
    this.pitch = fittings[part][4];
    this.angle -= Math.round((this.angle-this.yaw) / (Math.PI*2)) * Math.PI*2;
  }
  draw(screen: Screen,dt: number) {
    const box = this.area.getBoundingClientRect();
    const { width, height } = box;
    if (!height || !width) return false;
    this.time += dt;
    const t = calm ? 1 : this.time;
    const k = calm ? 1 : 1-Math.exp(-dt*5.5);
    this.angle += (this.yaw-this.angle)*k;
    this.elevation += (this.pitch-this.elevation)*k;
    const { camera, subject, part } = this;
    subject.pose(t,{
      thrust: part === 'engine' ? .87 : .29,
      power: part === 'cannon' ? .55 : .04,
      aim: part === 'guns' ? .38+.10*Math.sin(t*.82) : .07,
      lift: part === 'guns' ? .22 : .05,
      limp:false, loom:.19,
    });
    subject.root.rotation.z = .075 + .009*Math.sin(.83*t);
    subject.root.position.y = 1.4*Math.sin(.69*t);
    const w = innerWidth,h = innerHeight;
    const span = this.model==='orihime' ? Math.max(150*h/height,362*h/width)
      : this.model==='strider' ? Math.max(217*h/height,205*h/width)
      : this.model==='skiff' ? Math.max(180*h/height,224*h/width)
      : Math.max(111*h/height,128*h/width);
    camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(span/1450));
    camera.position.setFromSphericalCoords(725,Math.PI/2-this.elevation,this.angle).add(this.at);
    camera.lookAt(this.at);
    camera.setViewOffset(w,h,(w-width)/2-box.left,(h-height)/2-box.top,w,h);
    camera.updateMatrixWorld();
    this.backdrop.sky.position.copy(camera.position);
    this.backdrop.sky.quaternion.copy(camera.quaternion);
    this.backdrop.sky.rotateY(this.angle*.043);
    this.backdrop.nebula.material.uniforms.shift!.value=t*.018+this.angle*.15;
    if (part) {
      const [x,y,z] = fittings[part];
      const pin = subject.root.localToWorld(this.socket.set(x,y,z)).project(camera);
      const left = w*(pin.x*.5+.5) - box.left, top = h*(.5-pin.y*.5)-box.top;
      this.cursor.style.transform = `translate(${left}px,${top}px)`;
      this.cursor.classList.toggle('starboard',left>width*.62);
      this.cursor.classList.toggle('below',top<height*.51);
    }
    rimLight.value.set('#80d7ff').multiplyScalar(.96);
    screen.plain();
    screen.glow(.58);
    const u=screen.finish.uniforms;
    u.uGrade!.value=.095;
    u.uSun!.value.set('#ffd297');
    u.uShade!.value.set('#26234e');
    u.uBlack!.value=u.uFade!.value=u.uPunch!.value=0;
    screen.render(this.scene,camera,t);
    return true;
  }
  dispose() {
    this.subject.dispose();
    this.backdrop.dispose();
    this.lights.sun.dispose();
    this.scene.clear();
  }
}
