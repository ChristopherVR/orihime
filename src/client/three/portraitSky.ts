import * as THREE from 'three';
import { dice, glowTexture } from './toon.ts';

export const swatches = { kaito:'#cc4256', mira:'#e6ac49', juno:'#37bbcf', reyes:'#9b7ed6' };

export function portraitSky(scene: THREE.Scene) {
  // Two depths of starlight behind the subject. Neither layer contains the portrait.
  const sky = new THREE.Group();
  const rng = dice(17);
  for (const layer of [0,1]) {
    const positions: number[] = [];
    for (let i = 0; i < (layer ? 365 : 1760); i++) {
      positions.push(520 * (rng() - .5), 490 * (rng() - .5), -370 - rng() * 720);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const stars = new THREE.Points(geometry, new THREE.PointsMaterial({
      size: layer ? 11.5 : 6.8, map: glowTexture('dot'), transparent: true, depthWrite:false, blending:THREE.AdditiveBlending,
      color: layer ? '#98dfff' : '#bdd3ff', opacity: layer ? .84 : .45,
    }));
    sky.add(stars);
  }
  scene.add(sky);
  sky.position.y = 98;
  const nebula = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: { band: { value: new THREE.Color() }, shift: { value: 0 } },
    vertexShader: `varying vec2 coord;
      void main(){ coord=position.xy; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader: `
      varying vec2 coord;
      uniform float shift;
      uniform vec3 band;
      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19); return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 q=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
      }
      void main(){
        vec2 p=vec2(coord.x,coord.y-coord.x*.48+.31);
        vec2 q=p*vec2(4.2,10.7)+vec2(shift,1.7);
        float n=0.,w=.62;
        for (int i=0;i<6;i++) {
          n+=w*noise(q); w*=.53; q=mat2(1.85,.97,-.97,1.85)*q+21.7;
        }
        float grit=hash(floor(431.*p));
        float haze=exp(-abs(p.y+.32*n-.19)*5.5)*pow(max(n+grit*.12-.29,0.),2.1);
        vec3 deep=mix(vec3(.001,.002,.009),vec3(.007,.027,.074),n*(1.-.44*length(coord)));
        gl_FragColor=vec4(deep+band*1.23*haze+vec3(.51,.43,.47)*haze*haze,1.);
        #include <colorspace_fragment>
      }`
  }));
  nebula.frustumCulled = false;
  nebula.renderOrder = -10;
  scene.add(nebula);
  return {
    sky, nebula,
    dispose() {
      nebula.geometry.dispose();
      nebula.material.dispose();
      for (const star of sky.children) if (star instanceof THREE.Points) {
        star.geometry.dispose();
        star.material.dispose();
      }
      scene.remove(sky,nebula);
    },
  };
}
