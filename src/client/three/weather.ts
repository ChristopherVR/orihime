import * as THREE from 'three';
import { FIELD } from './heavens.ts';
import type { DeepSpace } from './orbit.ts';
import { dice } from './toon.ts';
import { touchy } from '../video.ts';

type Weather = 'storm' | 'nebula' | 'reef' | 'forge' | 'box';
let turbulence: THREE.Data3DTexture | undefined;

/** The only lookup for the gas volumes is a repeatable cube of uncorrelated
 * noise. A ray integrates emission and absorption at successive depths. */
function lattice() {
  if (turbulence) return turbulence;
  const d = dice(382);
  const values = new Uint8Array(64 ** 3);
  for (let i = 0; i < values.length; i++) values[i] = Math.floor(d() * 256);
  const v = new THREE.Data3DTexture(values, 64, 64, 64);
  v.format = THREE.RedFormat;
  v.wrapS = v.wrapT = v.wrapR = THREE.RepeatWrapping;
  v.magFilter = v.minFilter = THREE.LinearFilter;
  v.needsUpdate = true;
  turbulence = v;
  return v;
}

const BILLOWS = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D field;
  uniform float time;
  varying vec3 entry, origin;
  float noise3(vec3 p){return texture(field,p*(1./64.)).r;}
  float eddy(vec3 p){
    return .49*noise3(p)+.273*noise3(2.12*p-7.)+.143*noise3(4.36*p+14.5)+.068*noise3(9.42*p)+.026*noise3(17.31*p);
  }
  vec4 pigment(vec3 p, float f, float w);
  void main(){
    vec3 rd=entry-origin;
    if(rd.z>=-.0001)discard;
    rd/=-rd.z;
    vec3 center=origin+rd*origin.z;
    vec3 col=vec3(0.);
    float remaining=1.;
    vec3 drift=vec3(time*.043,0.,time*.021);
    for(int i=0;i<LAYERS;i++){
      float k=(float(i)+.5)/float(LAYERS);
      vec3 p=center+rd*((k-.5)*.324);
      vec3 q=p*vec3(6.9,8.2,5.1)+drift;
      float curl=eddy(q+3.16)-.5;
      float f=eddy(q*3.6+vec3(curl*1.8,curl*3.,time*.015))-.5;
      float w=eddy(q*11.3-curl*6.+f*1.9)-.5;
      vec4 v=pigment(p,curl*.84+f*.48+w*.23,w);
      float a=clamp(v.a*(.55+.45*sin(k*3.14159))*9./float(LAYERS),0.,.98);
      col+=v.rgb*a*remaining;
      remaining*=1.-a;
    }
    gl_FragColor=vec4(col,1.-remaining);
  }
`;

// Locations are expressed in frame heights about the view axis at the middle
// of the rail. They live in world space once placed.
const COLOR: Record<Weather, string> = {
  nebula: /* glsl */ `
    vec4 pigment(vec3 p,float f,float w) {
      vec2 q=p.xy+vec2(0.,-.31*p.x);
      float cut=abs(q.y+.081*sin(q.x*5.5)+.051*cos(10.*q.x))- .411 +.048*cos(q.x*3.86-3.2);
      cut=max(cut,-.348-p.y-.19*sin(q.x*3.8+1.2));
      float left=.21-length((p.xy-vec2(-.743,.021))*vec2(.89,1.24));
      float right=.18-length((p.xy-vec2(.81,.147))*vec2(.91,1.46));
      float gap=max(cut,max(left,right));
      float dist=gap+.28*f+.077*sin(17.*p.z+.64*sin(11.*p.x))+w*.027;
      float fire=.82*exp(-length((p.xy-vec2(-.65,.39))*vec2(1.,1.2))*3.9)
        +exp(-length(p.xy-vec2(.86,.39))*6.)
        +.58*exp(-length(p.xy-vec2(.59,-.25))*5.);
      vec3 red=mix(vec3(.30,.044,.224),vec3(1.86,.338,.103),fire);
      vec3 hue=mix(red,vec3(.074,.427,1.),exp(-length((p.xy-vec2(.508,-.047))*vec2(1.,1.58))*6.7));
      float glow=exp(-abs(dist)*18.);
      float trim=exp(-abs(dist-.01)*84.);
      float weight=smoothstep(-.18,.046,dist);
      vec3 deep=mix(vec3(.002,.003,.019),vec3(.069,.017,.126),.36+f);
      vec3 c=mix(deep,hue,.62*glow)+hue*trim*(1.41+fire*5.);
      c+=vec3(1.32,.55,.19)*fire*fire*glow;
      c+=vec3(.7,.56,.22)*fire*fire*trim*2.;
      c*=max(.09,.75+.96*w+.63*f+.62*p.z);
      float arc=abs(q.y-.316*sin(p.x*2.84+3.36*p.z)-.046*f);
      float lace=exp(-arc*195.)*smoothstep(.28,.61,abs(p.x));
      c+=vec3(.99,.144,.611)*lace;
      return vec4(c,.031*glow+.48*weight+.18*lace);
    }`,
  reef: /* glsl */ `
    vec4 pigment(vec3 p,float f,float w) {
      vec2 q=p.xy;
      float h=q.y-.39*q.x-.042*sin(q.x*5.8);
      float lower=.13*sin(q.x*3.2-.9)-.398-q.y;
      float bend=.02*sin(q.x*12.+9.*p.z)+f*.212;
      float banks=max(h-.42,lower)+bend;
      float vein=.012-abs(h+.233+.16*q.x*q.x+bend);
      float gap=max(banks,vein-.035+.264*f);
      float glow=exp(-abs(gap)*21.);
      float trim=exp(-abs(gap)*189.);
      float cloud=smoothstep(-.026,.14,gap);
      float kick=smoothstep(.15,.54,abs(q.x));
      float a=.18*glow+.25*cloud+.17*trim;
      vec3 c=vec3(.001,.048,.062)+vec3(.023,.179,.088)*glow;
      c+=mix(vec3(.073,.86,.63),vec3(.67,1.48,.48),smoothstep(-.44,.0,q.y))*trim*kick;
      c*=.28+.53*kick+f*.61+w;
      vec2 v=vec2(.646,.35)-q;
      float sun=exp(-length(v)*7.);
      float shafts=smoothstep(.3,.86,noise3(vec3(24.*atan(v.x,v.y),1.,time*.078)))*exp(-abs(v.x-.92*v.y)*13.);
      c+=vec3(.072,.43,.168)*(sun+shafts*.24);
      c+=vec3(.044,.108,.066)*exp(-length((q-vec2(.1,-.34))*vec2(1.1,3.7))*2.8);
      return vec4(c,a+.078*max(shafts,sun)+.022);
    }`,
  storm: /* glsl */ `
    vec4 pigment(vec3 p,float f,float w) {
      float low=-.613-p.y-.74*p.x+.082*cos(p.x*12.+2.);
      low=max(low,.254-length((p.xy-vec2(-.82,.001))*vec2(1.35,1.37)));
      float k=low+f*.238-.068*sin(p.z*25.);
      vec3 ink=mix(vec3(.007,.003,.016),vec3(.089,.031,.04),smoothstep(.079,.361,f));
      float edge=exp(-abs(k)*31.);
      ink+=vec3(.96,.327,.101)*edge*(.49+w)*smoothstep(-.061,.109,-p.z);
      vec2 at=p.xy-vec2(-.687,-.025);
      float strike=pow(max(0.,sin(time*1.87)),36.)+.49*pow(max(0.,sin(time*1.87+.35)),61.);
      float bolt=exp(-abs(at.x-.74*at.y+.188*f-.038*sin(at.y*68.))*429.);
      ink+=vec3(.19,.92,1.28)*strike*exp(-length(at)*14.)*(.51+5.*bolt);
      return vec4(ink,smoothstep(-.082,.054,k)*.53);
    }`,
  forge: /* glsl */ `
    vec4 pigment(vec3 p,float f,float w) {
      float h=p.y-.235-.11*sin(p.x*5.3-.1*time)+f*.19+.15*p.z;
      float heat=exp(-abs(h)*17.);
      vec3 c=mix(vec3(.027,.004,.081),vec3(.81,.139,.047),heat);
      return vec4(c*(.62+.66*w),.19*heat+.31*smoothstep(-.12,.17,h));
    }`,
  box: /* glsl */ `
    vec4 pigment(vec3 p,float f,float w) {
      float dist=.28+.19*sin(p.x*2.1)-p.y+.24*f-.36*p.z;
      float edge=exp(-abs(dist)*21.);
      vec3 c=mix(vec3(.138,.014,.042),vec3(.754,.21,.095),.47+.9*f+.69*w);
      return vec4(c+vec3(.63,.14,.056)*edge,.052+.34*smoothstep(-.09,.16,dist));
    }`,
};

export function gas(sky: DeepSpace, type: Weather) {
  const g = new THREE.BoxGeometry(4.5, 2.8, 0.52);
  const m = new THREE.ShaderMaterial({
    uniforms: { time: sky.time, field: { value: lattice() } },
    defines: { LAYERS: touchy ? 5 : 10 },
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    vertexShader: `varying vec3 entry,origin;
      void main(){
        entry=position;
        origin=-(modelViewMatrix[3].xyz*mat3(modelViewMatrix))/dot(modelViewMatrix[0].xyz,modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w*DEPTH;
      }`.replace('DEPTH', type === 'storm' ? '.999749' : '.999979'),
    fragmentShader: BILLOWS + COLOR[type],
  });
  const mass = new THREE.Mesh(g, m);
  mass.name = type + ' • interstellar gas';
  mass.renderOrder = type === 'storm' ? -174 : -235;
  mass.frustumCulled = false;
  mass.position.z = -8660;
  sky.root.add(mass);
  sky.animate((_, fov) => mass.scale.setScalar(17320 * Math.tan((fov * Math.PI) / 360)));
}

/** Layers of broken hexagonal ice. The nearer faces separate from their
 * blue shadows as the camera passes between the two shelves. */
export function vault(sky: DeepSpace) {
  const pos: number[] = [],
    tri: number[] = [],
    profile: number[] = [],
    d = dice(660);
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 4; layer++) {
      for (let j = 0; j <= 115; j++) {
        const x = (j / 115 - 0.5) * 3.02;
        const edge = Math.abs(x);
        const shelf = 0.603 - 0.63 * Math.max(0, edge - 0.15) ** 1.28;
        const y = side * (shelf + layer * 0.072 + 0.077 * Math.sin(x * 11 + layer * 1.1) + 0.055 * (d() - 0.5));
        const z = -0.45 + layer * 0.242 + 0.15 * (d() - 0.5);
        const width = 0.032 + d() ** 2 * 0.116;
        const drop = 0.052 + d() ** 2 * 0.33;
        const tilt = (d() - 0.64) * 0.049;
        const skew = 0.052 * (d() - 0.5);
        const phase = d();
        for (let k = 0; k < 4; k++) {
          const w = width * [1, 0.91, 0.58, 0.038][k]!;
          for (let i = 0; i < 6; i++) {
            const a = ((i + phase) * Math.PI) / 3;
            const row = [0.496, 0.014, -0.32 * drop, -drop][k]!;
            const n = pos.length / 3;
            pos.push(x + w * Math.cos(a) + k * tilt, y + side * (row + skew * Math.cos(a)), z + 0.72 * w * Math.sin(a) + 0.05 * k);
            profile.push(k / 3, phase);
            if (k > 0) {
              const next = i === 5 ? n - 5 : n + 1;
              tri.push(n, n - 6, next, next, n - 6, next - 6);
            }
          }
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('layer', new THREE.Float32BufferAttribute(profile, 2));
  g.setIndex(tri);
  const ice = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { time: sky.time },
      vertexShader: `attribute vec2 layer; varying vec2 q; varying vec3 p;
    void main(){
      p=position;q=layer;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position.z=gl_Position.w*(.99981-.00011*p.z);
    }`,
      fragmentShader: `varying vec2 q;varying vec3 p;uniform float time;
      ${FIELD}
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        float frost=fbm(p*vec3(173.,17.,121.));
        float split=fbm(p*vec3(138.,58.,177.)+.31*frost);
        vec3 star=vec3(-.631,.46,.125);
        float sun=dot(n,normalize(star-p));
        float glint=smoothstep(.43,.83,sun+.34*(frost-.5));
        float lit=.5+q.y*.23+frost*.53;
        float rim=pow(q.x,4.)+exp(-abs(q.x-.33)*74.);
        float w=length(star-p);
        vec3 base=mix(vec3(.001,.004,.043),vec3(.02,.152,.357),smoothstep(-.51,.74,sun));
        base*=lit*(.23+1.29*split*frost);
        base+=vec3(.061,.298,.478)*(rim+max(0.,frost-.55)*1.4);
        base+=vec3(1.52,.771,.238)*exp(-2.185*w)*(glint+.68*rim);
        base=mix(base,vec3(.013,.088,.22),.55*smoothstep(.31,1.,.57-p.z));
        gl_FragColor=vec4(base,1.);
      }`,
    }),
  );
  ice.frustumCulled = false;
  ice.position.z = -7730;
  ice.name = 'Vault • calving ice';
  sky.root.add(ice);
  sky.animate((_, fov) => ice.scale.setScalar(15460 * Math.tan((fov * Math.PI) / 360)));
}

/** Fine streams of ionised matter carried along the magnetic field. Each
 * streamline bends above or below its neighbours and slips through the gas. */
export function filaments(sky: DeepSpace, green: boolean) {
  const d = dice(green ? 72 : 102);
  const pos: number[] = [],
    coords: number[] = [],
    index: number[] = [];
  const steps = 176;
  for (let i = 0; i < 72; i++) {
    const offset = (d() - 0.5) * 0.104;
    const width = (0.00081 + d() ** 4 * 0.016) * (green ? 0.57 : 1);
    const high = i % 2 === 0;
    const shift = d();
    for (let j = 0; j <= steps; j++) {
      const u = j / steps;
      const x = u * 2.44 - 1.22;
      const wavy = 0.038 * Math.sin(5 * x + 6 * offset) + 0.014 * Math.cos(17 * x + offset * 26) + 0.007 * Math.sin(25 * x + offset * 31);
      const h = high ? 0.364 + 0.261 * x + 0.057 * Math.cos(x * 7.2) : -0.436 + 0.054 * Math.sin(7.5 * x) - 0.141 * x;
      const depth = -0.18 + shift * 0.31 + 0.057 * Math.cos(x * 5 + offset * 19);
      const y = h + wavy + offset * (0.65 + 0.57 * Math.cos(x * 6));
      const id = pos.length / 3;
      pos.push(x, y - width, depth, x, y + width, depth);
      coords.push(u, 0, shift, u, 1, shift);
      if (j) index.push(id - 2, id - 1, id, id, id - 1, id + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('stream', new THREE.Float32BufferAttribute(coords, 3));
  geo.setIndex(index);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    uniforms: {
      time: sky.time,
      glow: { value: new THREE.Color(green ? '#93ffd3' : '#ff86bb') },
      hot: { value: new THREE.Color(green ? '#ccff87' : '#ffbe7f') },
    },
    vertexShader: `attribute vec3 stream;varying vec3 v;uniform float time;
      void main(){v=stream;vec3 p=position;
        p.y+=.009*sin(14.*p.x-time*.53+stream.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_Position.z=.999905*gl_Position.w;
      }`,
    fragmentShader: `varying vec3 v;uniform float time;uniform vec3 hot,glow;
      void main(){
        float beam=pow(abs(sin(v.x*8.-time*.039+v.z)),4.);
        float fade=smoothstep(.017,.254,abs(v.x-.5));
        float w=1.-abs(v.y*2.-1.);
        vec3 c=mix(glow,hot,beam*.63);
        gl_FragColor=vec4(c,fade*w*w*(.028+.15*beam));
      }`,
  });
  const threads = new THREE.Mesh(geo, mat);
  threads.frustumCulled = false;
  threads.renderOrder = -198;
  threads.position.z = -9150;
  sky.root.add(threads);
  sky.animate((_, fov) => threads.scale.setScalar(18300 * Math.tan((fov * Math.PI) / 360)));
}
