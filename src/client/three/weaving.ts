import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import type { V3 } from './toon.ts';

// A moving band crosses several pixels near the spools, then hundreds of
// threads fit into a pixel at the limb. Average a full period once unresolved.
const filter = /* glsl */ `
  float thread(float x,float w,float width) {
    float f=abs(fract(x)-.5);
    float a=clamp(width*.61,.006,.44);
    float stripe=1.-smoothstep(w-a,w+a,f);
    return mix(stripe,min(1.,w*2.),smoothstep(.38,1.,width));
  }`;

/** Unroll the textile at a constant thread pitch. Scaling the finished mesh
 * squeezed all its moving highlights into the first few pixels of the shot. */
export function fabric() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, paid: { value: 1 } },
    side: THREE.DoubleSide,
    vertexShader: `
      centroid varying vec2 v;
      uniform float time,paid;
      void main(){
        float x=uv.x*paid;
        v=vec2(x,uv.y);
        vec3 p=vec3(1440.*x,83.*x*x,(uv.y-.5)*(78.+140.*x));
        float angle=(.4*sin(x*6.-.17*time)+.2)*smoothstep(0.,.31,x);
        p.y+=p.z*sin(angle)+7.*sin(x*21.-time)*x;
        p.z=p.z*cos(angle)-x*x*670.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      centroid varying vec2 v;
      uniform float time;
      ${filter}
      void main(){
        float crosswise=v.x*32.-time*1.45;
        float lengthwise=v.y*13.;
        float w=fwidth(lengthwise), g=fwidth(crosswise);
        float braid=thread(lengthwise,.067,w);
        float seam=thread(crosswise,.046,g);
        float raised=.5+.5*cos(6.283185*lengthwise);
        float glint=raised*(1.-smoothstep(.22,.9,w));
        float rim=1.-smoothstep(.014,.014+max(.0005,fwidth(v.y)),min(v.y,1.-v.y));
        // The centre of an MSAA pixel can lie well outside a grazing
        // triangle. One extrapolated negative UV overflows HDR bloom.
        float spool=exp(-clamp(v.x,0.,1.)*8.);
        vec3 silk=mix(vec3(.031,.009,.034),vec3(.092,.027,.054),glint*.72+seam*.28);
        silk+=vec3(.16,.062,.019)*(braid+.17*seam);
        silk+=vec3(1.,.39,.11)*((.21+braid+.19*seam)*spool+.67*rim);
        gl_FragColor=vec4(silk,1.);
      }`,
  });
}

const sphere = /* glsl */ `
  varying vec3 vP,vN,vE;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vP=normalize(position);
    vN=normalMatrix*normal;
    vE=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`;
const noise = /* glsl */ `
  float h(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float n(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
  }`;

const starFace = () =>
  new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    vertexShader: sphere,
    fragmentShader: `
    varying vec3 vP,vN,vE; uniform float uT;
    ${noise}
    float fbm(vec2 p){return n(p)*.5+n(p*2.1+7.)*.27+n(p*4.3+3.)*.15+n(p*8.9)*.08;}
    void main(){
      vec3 p=normalize(vP);
      vec2 q=vec2(atan(p.z,p.x)*5.,p.y*7.);
      float w=fbm(q+fbm(q*1.7+uT*.05)*1.8+uT*.03);
      float e=dot(normalize(vN),normalize(vE));
      float a=max(.009,fwidth(w)*.7);
      vec3 c=mix(vec3(.89,.225,.04),vec3(1.02,.49,.1),smoothstep(.42-a,.42+a,w));
      c=mix(c,vec3(1.17,.79,.31),smoothstep(.56-a,.56+a,w));
      c=mix(vec3(1.,.28,.04),c,smoothstep(.02,.36,e));
      gl_FragColor=vec4(c,1.);
    }`,
  });

// The same textile is visible from a second vantage point at the quay.
export const PALL = /* glsl */ `
    ${noise}
    ${filter}
    // Coverage, height, and light at the nose of each shuttle.
    vec3 strand(float a,float b,float count,float reach,float seed) {
      float u=a*count, i=floor(u), w=fwidth(u);
      float end=reach+(h(vec2(i,seed))-.5)*.34+(h(vec2(floor(i/7.),seed+3.))-.5)*.45;
      float dist=end-b;
      float radius=(.36+.068*h(vec2(i,seed+8.)))*(.27+.73*smoothstep(0.,.34,dist));
      float laid=smoothstep(-.012,.003,dist);
      float height=1.-abs(fract(u)-.5)*2.;
      float tip=max(.0,1.-abs(dist)*59.)*smoothstep(.52,.95,height);
      float unresolved=smoothstep(.45,1.13,w);
      float cover=thread(u,radius,w)*laid;
      // Fade the staggered ends into the mean advancing front at oblique angles.
      cover=mix(cover,.79*smoothstep(-.17,.24,reach-b),unresolved);
      return vec3(cover,mix(height,.51,unresolved),tip*(1.-unresolved));
    }
    vec4 spunPall(vec3 p, float progress,float mu,float density){
      vec2 q=vec2(atan(p.x,p.z),asin(clamp(p.y,-1.,1.)));
      float y=q.y+.08*sin(2.*q.x), x=q.x+.09*sin(3.*q.y);
      float sweep=mix(.57,1.,smoothstep(-1.3,-.10,progress));
      vec3 a=strand(y,q.x,34.*density,progress+.12,1.);
      vec3 b=strand(x,-q.y*.6+q.x*sweep,30.*density,progress-.10,5.);
      vec3 fine=strand(y,q.x,170.*density,progress-.25,11.);
      float alt=mod(floor(y*34.*density)+floor(x*30.*density),2.);
      float base=max(a.x,b.x);
      float coverage=max(base,fine.x*.94);
      float top=mix(mix(b.y,a.y,a.x),mix(a.y,b.y,b.x),alt);
      float w=max(fwidth(x*30.*density),fwidth(y*34.*density));
      top=mix(top,.48,smoothstep(.30,.83,w));
      float rim=pow(1.-clamp(mu,0.,1.),5.);
      float fresh=smoothstep(progress-1.1,progress-.2,q.x);
      vec3 c=mix(vec3(.026,.009,.028),vec3(.105,.034,.048),smoothstep(.34,.51,top));
      c=mix(c,vec3(.37,.131,.065),smoothstep(.67,.87,top)*fresh*.63);
      c*=.78+.47*n(q*9.);
      float shuttle=max(a.z,b.z);
      c+=vec3(.93,.3,.08)*rim+vec3(4.,2.14,.69)*shuttle;
      return vec4(c,max(coverage,shuttle));
    }`;

const pallFace = () =>
  new THREE.ShaderMaterial({
    uniforms: { progress: { value: 0 } },
    vertexShader: sphere,
    transparent: true,
    depthWrite: false,
    fragmentShader: `
    uniform float progress; varying vec3 vP,vN,vE;
    ${PALL}
    void main(){
      gl_FragColor=spunPall(normalize(vP),progress,dot(normalize(vN),normalize(vE)),1.);
    }`,
  });

/** The two cameras meet at the same solar rotation, shuttle front and weave density. */
export function wrapSun(s: FilmSet, r: number, center: V3, wide: boolean) {
  const star = s.add(new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), starFace()), ...center);
  const cloth = s.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.07, 128, 96), pallFace()), ...center);
  s.own(star.geometry, cloth.geometry);
  s.tick(({ t, k }) => {
    const age = wide ? t - 7.1 : t;
    star.material.uniforms.uT!.value = age;
    star.rotation.y = age * 0.006;
    cloth.rotation.set(0.12, -0.36 + age * 0.012, -0.34);
    cloth.material.uniforms.progress!.value = wide ? -1.41 + k * 1.31 : -0.1 + k * 1.55;
  });
  return cloth;
}

/** Seen through the city after the last thread has closed the gap. */
export function occludedSun(s: FilmSet, parent: THREE.Group, radius: number, at: V3) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.ShaderMaterial({
      vertexShader: sphere,
      fragmentShader: `varying vec3 vP,vN,vE;
      ${PALL}
      void main(){
        float facing=clamp(dot(normalize(vN),normalize(vE)),0.,1.);
        vec3 dark=spunPall(normalize(vP),3.07,facing,.54).rgb;
        vec3 c=vec3(.009,.003,.016)+dark*.36+vec3(1.14,.41,.06)*pow(1.-facing,6.);
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  );
  s.own(m.geometry);
  m.position.set(...at);
  parent.add(m);
  s.tick(({ t }) => m.rotation.set(0.12, -0.36 + t * 0.007, -0.34));
}
