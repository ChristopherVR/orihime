/** Development reference viewer. Use the actual rig, outfits and cel shaders.
 * The full-resolution painting stays in the neighbouring pane. */
import * as THREE from 'three';
import { baseOf, starterBag } from '../sim/items.ts';
import type { HeroId } from '../sim/types.ts';
import { armedView, command, commandPortrait, illumination } from './commandPortrait.ts';
import { CAST } from '../story/cast.ts';
import { OUTFIT } from './icons.ts';
import { person, type Figure3 } from './three/people.ts';
import { Lights } from './three/screen.ts';
import { officerPortrait } from './three/studio.ts';
import { portraitSky, swatches } from './three/portraitSky.ts';

type Officer=HeroId|keyof typeof command;
function isCommand(who:Officer):who is keyof typeof command {
  return who==='tessaly'||who==='maro';
}
const ids: Officer[] = ['kaito', 'mira', 'juno', 'reyes','maro','tessaly'];
const el = <T extends HTMLElement>(query: string) => document.querySelector<T>(query)!;
const panel = el('#studio');
const canvas = el<HTMLCanvasElement>('canvas');
const compare = el('button#compare');
const rotate = el('button#rotate');
const reset = el('button#home');
const illustration = el('#drawing');
const artSwitcher = el('#art-switch');
const liveShot = el<HTMLAnchorElement>('#live-shot');
const views = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-view]'));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene();
const actor = new THREE.Group();
const lights = new Lights(260);
lights.sun.castShadow = false;
scene.add(actor, lights.root);
const camera = new THREE.PerspectiveCamera(7,1,5,2500);
const params = new URLSearchParams(location.search);
const active = (node: HTMLElement, yes: boolean) => node.setAttribute('aria-pressed', String(yes));
const flightViews=Array.from(views,b=>[b.dataset.view!,b.textContent!] as const);
const maxViews=Math.max(...Object.values(command).map(officer=>officer.views.length));
while(views.length<maxViews){
  const option=document.createElement('button');
  views.at(-1)!.after(option);
  views.push(option);
}
let view=params.get('view')??'portrait';
let titleArt=params.get('art')==='title'||(!params.has('art')&&view==='cover');
const requested=params.get('id');
let id=ids.find(i=>i===(requested==='vane'?'tessaly':requested))??'kaito';
let rig: Figure3;
let yaw = 0, pitch = 0, auto = false, scale = 1;
let angle = 0, lift = 0, time = 1.2, last = 0;
let pending = false;
const { sky, nebula } = portraitSky(scene);

function resetAngle() {
  active(rotate, auto = false);
  yaw = pitch = 0;
  scale = 1;
  requestFrame();
}

function load() {
  if (rig) {
    actor.remove(rig.root);
    rig.dispose();
  }
  const choices=isCommand(id) ? command[id].views : flightViews;
  if(!choices.some(([key])=>key===view))view='portrait';
  views.forEach((button,i)=>{
    const choice=choices[i];
    button.hidden=!choice;
    if(!choice){
      delete button.dataset.view;
      active(button,false);
      return;
    }
    const [key,label]=choice;
    button.dataset.view=key;
    button.textContent=label;
    active(button,key===view);
  });
  illumination(lights,view);
  if(isCommand(id)){
    rig=person(id,armedView(view)?{arm:'twin',cape:'#d8406e'}:{});
  } else if (view === 'kit') {
    const { items, worn } = starterBag(id);
    const item = (i: number) => items.find(v => v.uid === i)!.base;
    rig = person(id, {
      arm: baseOf(item(worn.weapon!)).weapon, gun: baseOf(item(worn.sidearm!)).gun,
      outfit: OUTFIT[item(worn.suit!)] ?? 'uniform', scarf: swatches[id],
    });
  } else rig = person(id, view === 'flight' ? { outfit:'void', helmet:true } : {});
  for (let i=0; i<25; i++) {
    if(isCommand(id))commandPortrait(rig,id,view,time,.05);
    else rig.play('idle',0,time,.05);
  }
  actor.add(rig.root);
  const officer = CAST[id];
  el('#name').textContent = officer.name;
  el('#role').textContent = officer.role;
  updateArt();
  for (const button of document.querySelectorAll<HTMLButtonElement>('nav button')) active(button, button.dataset.id === id);
  nebula.material.uniforms.band!.value.set(isCommand(id)?command[id].colour:swatches[id]);
  resetAngle();
  angle = lift = 0;
}

// Changing the reference must leave the model, pose and orbit untouched.
function updateArt() {
  const vane = id === 'tessaly';
  if (!vane) titleArt = false;
  el('#art-label').hidden = vane;
  artSwitcher.hidden = !vane;
  active(el('[data-art=portrait]'), !titleArt);
  active(el('[data-art=title]'), titleArt);
  const linked = vane && !armedView(view);
  el('#rig-label').hidden = linked;
  liveShot.hidden = !linked;
  if (linked) liveShot.href = '/?chapter=nightforge&shot=' + (view === 'portrait' ? 'face' : 'tear');
  const tab = el('button[data-id="'+id+'"]');
  illustration.setAttribute('aria-label', titleArt ? 'Commander Vane on the Nightforge title screen' : 'Illustration of ' + CAST[id].name);
  illustration.classList.toggle('command',isCommand(id));
  illustration.classList.toggle('detail',view==='light'||view==='watch'||view==='cover');
  illustration.classList.toggle('full',armedView(view)||view==='coat');
  illustration.classList.toggle('key-art',titleArt);
  illustration.style.backgroundImage=isCommand(id)&&!titleArt?tab.style.backgroundImage:'';
  illustration.style.backgroundPosition=titleArt?'':isCommand(id)?'center top':tab.style.backgroundPosition;
  const location = new URL(window.location.href);
  if (titleArt !== (view==='cover')) location.searchParams.set('art',titleArt?'title':'portrait');
  else location.searchParams.delete('art');
  location.searchParams.set('id',id==='tessaly'?'vane':id);
  if (view === 'portrait') location.searchParams.delete('view');
  else location.searchParams.set('view',view);
  if(window.location.href!==location.href) history.replaceState(null,'',location);
}
for(const button of artSwitcher.querySelectorAll('button')) {
  button.onclick = () => {
    titleArt = button.dataset.art === 'title';
    updateArt();
  };
}
ids.forEach((who,i) => {
  const button = document.createElement('button');
  if(isCommand(who)){
    button.className='command';
    button.style.backgroundImage='url("'+command[who].art+'")';
  } else button.style.backgroundPosition = (i%2)*100+'% '+Math.floor(i/2)*100+'%';
  button.dataset.id = who;
  button.title = CAST[who].name;
  button.setAttribute('aria-label', button.title);
  button.onclick = () => { if (id !== who) { id = who; load(); } };
  el('nav').appendChild(button);
});
for (const button of views) {
  button.onclick=()=>{
    if(view===button.dataset.view)return;
    if (view==='cover' || button.dataset.view==='cover') titleArt=button.dataset.view==='cover';
    view=button.dataset.view!;
    load();
  };
}
reset.onclick = resetAngle;
rotate.onclick = () => {
  active(rotate, auto = !auto);
  requestFrame();
};
compare.onclick = () => {
  active(compare,!document.body.classList.toggle('solo'));
  requestFrame();
};
if (window.innerWidth <= 590 && !isCommand(id)) compare.click();
const turn = (dx: number, dy: number) => {
  active(rotate, auto = false);
  yaw += dx;
  pitch = THREE.MathUtils.clamp(pitch + dy,-.55,.55);
  requestFrame();
};
const zoom=(factor:number)=>{
  scale=THREE.MathUtils.clamp(scale*factor,.48,1.94);
  requestFrame();
};
const pointers=new Map<number,THREE.Vector2>();
// The canvas owns panning and pinching. Do not start a page fling that
// can swallow the next tap on an adjacent control.
canvas.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
canvas.onpointerdown=e=>{
  if(e.button!==0||pointers.size===2)return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,new THREE.Vector2(e.clientX,e.clientY));
  turn(0,0);
};
canvas.onpointermove=e=>{
  const point=pointers.get(e.pointerId);
  if(!point)return;
  const [a,b]=pointers.values();
  if(a&&b){
    const before=a.distanceTo(b);
    point.set(e.clientX,e.clientY);
    if(before>8)zoom(a.distanceTo(b)/before);
  } else {
    const k=4.7/panel.clientHeight;
    turn((e.clientX-point.x)*k,(e.clientY-point.y)*k*.62);
    point.set(e.clientX,e.clientY);
  }
};
canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId)};
canvas.onkeydown = e => {
  if (e.key === 'ArrowLeft') turn(-.23,0);
  else if (e.key === 'ArrowRight') turn(.23,0);
  else if (e.key === 'ArrowUp') turn(0,-.078);
  else if (e.key === 'ArrowDown') turn(0,.078);
  else if (e.key === '+' || e.key === '=') zoom(1.15);
  else if (e.key === '-' || e.key === '_') zoom(1/1.15);
  else if (e.key === 'Home') resetAngle();
  else return;
  e.preventDefault();
};
canvas.onwheel = e => {
  if (e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  zoom(Math.exp(-e.deltaY*.0011));
};

function requestFrame() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(frame);
}
motion.addEventListener('change', requestFrame);
new ResizeObserver(requestFrame).observe(panel);

const pivot = new THREE.Vector3();
const orbit = new THREE.Euler(0,0,0,'YXZ');
const size = new THREE.Vector2();
function frame(now:number) {
  pending = false;
  // Changing the WebGL drawing buffer clears it. Resize at the start of a
  // draw so switching to comparison mode never presents an empty panel.
  const w = panel.clientWidth, h = panel.clientHeight;
  if (!w || !h) return;
  // Resolve the fine linework and glints above display resolution when
  // the panel is small. Cap the drawing buffer on high-DPI screens.
  const ratio = Math.min(2.5, Math.max(1.68, window.devicePixelRatio), 1760 / Math.max(w,h));
  renderer.getSize(size);
  if (size.x !== w || size.y !== h || renderer.getPixelRatio() !== ratio) {
    renderer.setDrawingBufferSize(w, h, ratio);
    camera.aspect = w / h;
  }
  const dt = Math.min(.05,(now-last)*.001);
  last = now;
  // A redraw after zooming must not advance the cloth or weapon trails
  // when reduced motion has frozen the pose.
  const poseDt=motion.matches ? 0 : dt;
  time+=poseDt;
  if (auto) yaw+=.53*dt;
  const k = motion.matches || pointers.size ? 1 : 1-Math.exp(-dt*13);
  angle += (yaw-angle)*k;
  lift += (pitch-lift)*k;
  if(isCommand(id)){
    const shot=commandPortrait(rig,id,view,time,poseDt);
    camera.position.set(...shot.eye);
    pivot.set(...shot.at);
    camera.fov=shot.fov;
  } else {
    rig.play('idle',0,time,poseDt);
    rig.setMood(time % 4.63 < .118 ? 'shut' : 'open',view === 'portrait');
    if (view === 'kit') {
      rig.root.rotation.y=-1.09;
      rig.faceDirection(.072,0,0);
      camera.position.set(0,92,400);
      pivot.set(0,68,0);
      camera.fov = 27;
    } else {
      const shot = officerPortrait(rig,id,time);
      camera.position.set(...shot.eye);
      pivot.set(...shot.at);
      camera.fov=shot.fov * (view==='flight' ? 1.37 : 1);
    }
  }
  orbit.set(-lift,-angle,0);
  camera.position.sub(pivot).applyEuler(orbit).add(pivot);
  camera.lookAt(pivot);
  camera.zoom=scale;
  camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
  sky.quaternion.copy(camera.quaternion);
  sky.rotateY(.017*Math.sin(angle));
  nebula.material.uniforms.shift!.value=.21*Math.sin(angle)+time*.032;
  renderer.render(scene,camera);
  if (!motion.matches || auto) requestFrame();
}
load();
