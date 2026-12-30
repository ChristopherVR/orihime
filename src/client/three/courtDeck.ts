/** The two leaves carry their section of the inlaid compass. At rest
 * the floor is continuous with the seal in the playable duel. */
import * as THREE from 'three';
import { courtSeal } from '../art/inlay.ts';
import { PIER } from '../../story/nightforge.ts';
import { ease, ink, brass } from './lastWatch.ts';
import type { FilmSet } from './stages.ts';
import type { Kit } from './toon.ts';

const radius=620, halfWidth=40, depth=60, back=-46;
const far=back-depth/2, near=back+depth/2;

export function courtDeck(s:FilmSet,shaft:boolean) {
  const map=courtSeal();
  const seal=new THREE.MeshToonMaterial({map,emissive:shaft?'#362336':'#825860',emissiveMap:map});
  function floor(geometry:THREE.BufferGeometry) {
    s.own(geometry);
    const pos=geometry.getAttribute('position'), uv=geometry.getAttribute('uv');
    for(let i=0;i<pos.count;i++)
      uv.setXY(i,.5+pos.getX(i)/(2*radius),.5-pos.getZ(i)/(2*radius));
    const panel=s.add(new THREE.Mesh(geometry,seal));
    panel.receiveShadow=true;
    return panel;
  }
  if(!shaft){
    floor(new THREE.CircleGeometry(radius,144).rotateX(-Math.PI/2));
    return;
  }
  const edge=new THREE.Shape();
  edge.absarc(0,0,radius,0,2*Math.PI,true);
  const hole=new THREE.Path();
  hole.moveTo(-halfWidth,-near);
  hole.lineTo(halfWidth,-near);
  hole.lineTo(halfWidth,-far);
  hole.lineTo(-halfWidth,-far);
  hole.closePath();
  edge.holes.push(hole);
  floor(new THREE.ShapeGeometry(edge,72).rotateX(-Math.PI/2));
  const lights=s.make('Lift guides',k=>{
    // Recessed heating conduits throw light into the well as it opens.
    for(let i=-4;i<=4;i++){
      k.box(3.7,42,1.8,brass,{at:[8*i,-24,far+.94],r:.27});
      k.box(1.6,39,1,'#ff803b',{at:[8*i,-24,far+1.97],glow:1.68});
    }
    for(const d of [-1,1]){
      k.box(2,133,depth,ink,{at:[d*(halfWidth+1),-67,back],r:0});
      k.box(halfWidth*2,133,2,ink,{at:[0,-67,back+d*(depth/2+1)],r:0});
      for(const z of [back-21,back+21]){
        k.box(2.4,126,3.7,brass,{at:[d*(halfWidth-1),-64,z]});
        k.box(2.8,124,1.2,'#ff7b47',{at:[d*(halfWidth-1),-64,z],r:0,glow:1.47});
      }
    }
  });
  const glow=s.glow('#fe732e',103,0,0,4,back);
  s.tick(({t})=>{
    lights.visible=t>=PIER.unseal;
    glow.visible=lights.visible&&t<PIER.raised;
    glow.material.opacity=.42*(ease(t,PIER.unseal,PIER.hoist)-ease(t,PIER.hoist+.14,PIER.raised));
  });
  for(const d of [-1,1]){
    const shutter=floor(new THREE.PlaneGeometry(halfWidth,depth).rotateX(-Math.PI/2)
      .translate(d*halfWidth/2,0,back));
    shutter.name=d<0?'West shutter':'East shutter';
    s.tick(({t})=>{
      const q=ease(t,PIER.unseal+.085,PIER.hoist);
      shutter.position.set(d*halfWidth*q,-.92*ease(t,PIER.unseal,PIER.unseal+.107),0);
      shutter.visible=q<1;
    });
  }
}

/** Bolted service plate on top of the lift. */
export function plinth(k:Kit) {
  k.box(halfWidth*2-5.6,4.7,depth-1,ink,{at:[0,-2.43,back],r:.51});
  for(const side of [-1,1]){
    k.box(2,2,depth-2,brass,{at:[side*(halfWidth-4),-1.01,back]});
    for(const z of [near-5,far+5]) k.tube(2.11,2.34,1.2,brass,{at:[side*(halfWidth-8),.1,z],n:6});
  }
}
