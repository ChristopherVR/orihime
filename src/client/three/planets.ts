import * as THREE from 'three';
import { Earth, NOISE } from './heavens.ts';
import { WORLD_VERTEX, type DeepSpace, type Orbit } from './orbit.ts';

export type Globe = keyof typeof materials;

const ROCK = /* glsl */ `
  // Each crater has a floor, a bright far wall and a raised lip.
  vec2 bowl(vec3 q, float scale) {
    vec3 grid=floor(q*scale), delta=fract(q*scale)-.5;
    float seed=hash3(grid);
    float r=length(delta)/(.18+.29*seed);
    float base=smoothstep(.56,.97,r)-1.;
    float rim=1.-smoothstep(0.,.16,abs(r-.93));
    float sun=dot(delta,light);
    return step(.33,seed)*vec2(base*.19+rim*.48, sun*(rim+.83*base));
  }
  vec3 surface(vec3 p, float day, float eye){
    float height=fbm(p*6.);
    float m=fbm(p*27.+height*4.);
    float grit=fbm(p*139.+m);
    vec2 h=bowl(p,5.)+bowl(p,19.)*.64+bowl(p,58.)*.42;
    float v=clamp(height*.61+.41*m+.42*(grit-.46)+h.x*.42-h.y*1.1,0.,1.);
    vec3 c=mix(vec3(.014,.022,.058),vec3(.141,.147,.226),smoothstep(.16,.55,v));
    c=mix(c,vec3(.51,.52,.69),smoothstep(.51,.86,v));
    #ifdef BAKED
      c=vec3(dot(c,vec3(.51,.32,.17)))*vec3(1.28,.99,.80);
    #endif
    return c*(.57+.54*edge(.48,v)+.45*edge(.685,v));
  }`;

export const RUST = /* glsl */ `
  vec3 surface(vec3 p, float day, float eye) {
    float t=time*.024;
    float dune=fbm(p*5.+2.6);
    vec3 cliff=p*23.+dune*4.;
    float w=fbm(cliff);
    float ripple=fbm(cliff*5.+w);
    float dust=fbm(p*vec3(12.,65.,14.)+w*.72+vec3(t,.0,.0));
    float hill=clamp(.68*dune+.35*w+.32*(ripple-.38),0.,1.);
    vec3 c=mix(vec3(.081,.011,.027),vec3(.66,.072,.021),smoothstep(.12,.62,hill));
    c=mix(c,vec3(.97,.26,.066),smoothstep(.53,.96,hill));
    // The trough runs back into a network of eroded tributaries.
    float floorY=.759+.083*cos(p.x*4.8)+.016*sin(p.x*19.);
    float f=p.y-floorY+.034*(w-.5)+.018*(ripple-.52);
    float gorge=abs(f)-.019*(1.-smoothstep(.05,.43,abs(p.x)))*(.35+w);
    float scar=abs(sin(78.*p.x+19.*f+4.*w))-1.3*pow(clamp(1.-abs(f)*14.,.0,1.),4.);
    float depth=(1.-smoothstep(-.001,.006,gorge))*.88+.48*(1.-smoothstep(-.02,.2,scar));
    c=mix(c,vec3(.048,.003,.011),min(1.,depth)*(1.-smoothstep(.32,.55,abs(p.x))));
    c=mix(c,vec3(1.02,.72,.54),smoothstep(.946,.975,abs(p.y)+.033*(w-.5)));
    vec3 vapor=mix(vec3(.153,.033,.066),vec3(1.18,.524,.225),smoothstep(.49,.75,ripple*.4+dust*.6));
    float cover=smoothstep(.573,.745,dust+.31*(w-.5));
    return mix(c,vapor,cover);
  }`;

const STORM = /* glsl */ `
  vec3 surface(vec3 p,float day,float eye){
    // The Great Red Spot folds the belts into itself. Use the local
    // latitude for the flow, with grain stretched in the same direction.
    vec2 q=(p.xy-mix(vec2(.05,-.21),vec2(.134,.704),nearby))*mix(vec2(4.3,7.5),vec2(10.7,16.4),nearby);
    q.y-=q.x*.112;
    float r=length(q);
    float t=time*.039;
    float twist=5.7*exp(-r*.94)+.11*t;
    vec2 a=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*q;
    vec3 vortex=vec3(a*vec2(2.2,4.7),time*.017);
    float turn=fbm(vortex);
    float fine=fbm(vortex*5.3+turn*.72);
    float boundary=r+.21*(turn-.5);
    vec3 wind=p;
    float drag=.44+.63*sin(wind.y*37.);
    wind.x+=.081*sin(t*drag+.19)+.062*sin(wind.y*28.+t);
    float flow=fbm(wind*vec3(10.,23.,16.)+5.);
    wind.y+=.034*(flow-.46);
    wind.y-=mix(.072,.038,nearby)*q.y*exp(-boundary*boundary*.43);
    float billow=fbm(wind*vec3(37.,143.,66.)+flow*.67+3.);
    float cloud=fbm(wind*vec3(146.,460.,133.)+billow*1.85);
    float y=wind.y*76.+.27*billow+.234*cloud+.29*flow;
    float w=noise(vec3(1.85*y,1.,.2));
    float k=.29+.39*(billow-.5)+.42*(cloud-.5)+.648*w+.21*sin(y*1.015+flow);
    vec3 c=mix(vec3(.012,.006,.028),vec3(.201,.036,.018),smoothstep(.3,.73,k));
    c=mix(c,vec3(.743,.348,.177),smoothstep(.661,1.12,k));
    float sweep=sin(atan(a.y,a.x)*2.);
    float swirl=boundary*16.+turn*4.+t+3.7*sweep+1.18*(fine-.5);
    vec3 spot=mix(vec3(.044,.003,.018),vec3(.68,.082,.032),.16+.2*sin(swirl)+.25*turn+.328*fine);
    spot*=.38+.78*smoothstep(.09,.67,r);
    spot+=vec3(.69,.19,.065)*smoothstep(.72,1.11,boundary)*(.46+.145*sin(2.*swirl)+.5*(fine-.5));
    c=mix(spot,c,max(smoothstep(.8,1.44,boundary+fine*.094),smoothstep(.0,.32,-p.z)));
    float gold=exp(-eye*9.)*(.56+step(.51,flow)*.56);
    c+=gold*vec3(.7,.148,.012);
    c*=.68+.44*cloud+.26*billow;
    return max(c,vec3(0.));
  }`;

const CRYSTAL = /* glsl */ `
  vec3 surface(vec3 p,float day,float eye){
    float f=fbm(p*6.71);
    float w=fbm(p*18.+f*2.17);
    float wisp=fbm(p*vec3(3.6,35.7,8.2)+vec3(time*.037,0.,2.9*w));
    float bright=step(.47,f*.86+w*.24);
    vec3 ink=mix(vec3(.028,.11,.362),vec3(.69,.258,.348),bright);
    ink*=.54+1.1*w;
    return mix(ink,vec3(1.07,.81,.59),smoothstep(.48,.77,wisp+.18*f));
  }`;

const LAVA = /* glsl */ `
  vec3 surface(vec3 p,float day,float eye){
    float hill=fbm(p*6.);
    float r=fbm(p*19.+hill*2.);
    float q=abs(fbm(p*48.+hill*5.+r*2.)-.54);
    float seams=pow(max(0.,1.-q*4.),5.)*smoothstep(.43,.81,r);
    float heat=seams*(.74+.29*sin(44.*hill+time));
    return vec3(.069,.058,.125)*hill+vec3(4.12,.58,.041)*heat;
  }`;

// Survey worlds keep their own cloud flow, palette and atmospheric limb.
// Turbulence is evaluated on the sphere so the backs of the planets have
// no texture seam when the player rotates the survey camera.
const CLOUDS = /* glsl */ `
  vec3 surface(vec3 p,float day,float eye){
    float phase=time*.015;
    float shear=sin(p.y*4.24+.18)+phase;
    vec2 whorl=mat2(cos(shear),-sin(shear),sin(shear),cos(shear))*p.xz;
    vec3 q=vec3(whorl.x,p.y,whorl.y);
    float f=fbm(q*4.9);
    float m=fbm(q*11.+2.*f+vec3(phase,.0,.0));
    float thread=fbm(q*vec3(40.,130.,40.)+3.4*m);
    float wave=mix(f,m,.45)+.31*(thread-.45)+.04*sin(q.y*38.+f*24.);
    vec3 color=mix(vec3(.233,.041,.012),vec3(.855,.368,.072),smoothstep(.22,.51,wave));
    return mix(color,vec3(1.21,.936,.57),smoothstep(.5,.78,wave));
  }`;

const ICE = /* glsl */ `
  vec3 surface(vec3 p,float day,float eye) {
    float phase=time*.034;
    float band=p.y+.003*sin(p.x*13.+phase);
    float shear=sin(band*20.)*.065+.09*phase;
    p.xz=mat2(cos(shear),sin(shear),-sin(shear),cos(shear))*p.xz;
    vec2 q=(p.xy-vec2(.13,-.36))*vec2(6.,12.);
    float storm=length(q);
    float vortex=exp(-storm*storm*.55)*smoothstep(.05,.5,p.z);
    band-=vortex*q.y*.032;
    vec3 flow=vec3(p.x,band,p.z);
    float w=fbm(flow*vec3(9.,58.,9.)+.012*phase);
    float g=fbm(flow*vec3(24.,168.,24.)+.43*w);
    float f=fbm(flow*vec3(7.,19.,7.)+.27*w);
    float mist=.55*f+.30*w+.15*g;
    float limb=smoothstep(.53,1.,abs(p.y));
    float frost=smoothstep(.627,.82, mist+.26*(g-.5));
    #ifdef SIDEWAYS
      vec3 color=mix(vec3(.046,.334,.464),vec3(.247,.71,.762),.5*mist+.28*cos(5.*band)+.17);
      color+=vec3(.09,.17,.145)*limb+.12*(g-.5);
      return mix(color,vec3(.65,.912,.959),frost*.74);
    #else
      vec3 color=mix(vec3(.007,.04,.18),vec3(.037,.243,.924),clamp(mist*.9+.24*sin(band*11.)+.23*limb,.0,1.));
      color*=1.-.86*vortex;
      float trail=smoothstep(.68,1.2,storm)*(1.-smoothstep(1.28,2.75,storm))*smoothstep(.1,.5,p.z);
      return mix(color,vec3(.62,.84,1.23),max(frost,.83*trail*smoothstep(.51,.64,w)));
    #endif
  }`;

const materials = {
  mercury: { shader: '#define BAKED\n' + ROCK, rim: '#ffbd83', air: '#44291a' },
  venus: { shader: CLOUDS, rim: '#ffe3a2', air: '#ffb34e' },
  uranus: { shader: '#define SIDEWAYS\n' + ICE, rim: '#9df9ff', air: '#81d6e8' },
  neptune: { shader: ICE, rim: '#a5d9ff', air: '#4299ff' },
  moon: { shader: ROCK, rim: '#ffb478', air: '#ff9a4d' },
  mars: { shader: RUST, rim: '#ff762e', air: '#ff683c' },
  jupiter: { shader: STORM, rim: '#ffaf6e', air: '#ff6535' },
  kharis: { shader: CRYSTAL, rim: '#ffa3cb', air: '#7fbfff' },
  forge: { shader: LAVA, rim: '#ff5c2c', air: '#e54451' },
};

const BODY = /* glsl */ `
  varying vec3 vP,vN,vEye;
  uniform vec3 light,rim;
  uniform float time,dim,hot,nearby;
  ${NOISE}
  vec3 surface(vec3 p,float day,float eye);
  void main(){
    vec3 n=normalize(vP);
    float view=clamp(dot(normalize(vN),normalize(vEye)),0.,1.);
    float t=time*.0085*(1.-nearby);
    float d=dot(n,light);
    float day=smoothstep(-.072,.75,d);
    vec3 p=n;
    p.xz=mat2(cos(t),-sin(t),sin(t),cos(t))*n.xz;
    vec3 c=surface(p,day,view);
    vec3 night=vec3(.0009,.002,.015)+c*(vec3(.071,.127,.25)+.47*hot);
    vec3 morning=mix(vec3(.9,.32,.22),vec3(1.,.96,1.),smoothstep(.12,.88,day));
    vec3 ink=mix(night,c*morning,day);
    float edge=pow(1.-view,7.);
    ink+=rim*day*edge*(1.26+.39*day)+vec3(.46,.49,.66)*pow(1.-view,18.)*day;
    ink+=vec3(.013,.046,.191)*edge*.29;
    ink=mix(ink,(ink+rim*vec3(.87,.24,.054)*smoothstep(.57,.64,fbm(n*64.))*exp(-view*8.))*vec3(.89,.81,.88),nearby);
    gl_FragColor=vec4(ink*dim,1.);
  }`;
const AIR = /* glsl */ `
  varying vec3 vP,vN,vEye;
  uniform float dim;
  uniform vec3 light,air;
  void main(){
    float sun=smoothstep(-.2,1.,dot(normalize(vP),light));
    float strength=abs(dot(normalize(vN),normalize(vEye)));
    float h=abs(strength-.342);
    vec3 ink=air*sun*sun*(.126*exp(-h*7.)+.56*exp(-48.*h));
    gl_FragColor=vec4(dim*ink*smoothstep(.0,.116,strength),1.);
  }`;

export function planet(type: Globe, time: THREE.Uniform<number>, o: Orbit) {
  const { shader, rim, air } = materials[type];
  const angle = o.light ?? -2.17;
  const light = new THREE.Vector3(Math.cos(angle), -Math.sin(angle), o.full ?? 0.13).normalize();
  const uniforms = {
    time,
    nearby: { value: +(type === 'jupiter' && o.r > 1) },
    dim: { value: o.dim ?? 1 },
    rim: { value: new THREE.Color(rim) },
    air: { value: new THREE.Color(air) },
    light: { value: light },
    hot: { value: +(type === 'forge') },
  };
  const group = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1, 128, 88),
    new THREE.ShaderMaterial({
      vertexShader: WORLD_VERTEX,
      fragmentShader: BODY + '\n' + shader,
      uniforms,
    }),
  );
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(1.064, 96, 60),
    new THREE.ShaderMaterial({
      vertexShader: WORLD_VERTEX,
      fragmentShader: AIR,
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      transparent: true,
      blending: THREE.AdditiveBlending,
    }),
  );
  group.name = type;
  sphere.name = 'terrain';
  sphere.frustumCulled = shell.frustumCulled = false;
  shell.renderOrder = -200;
  group.add(sphere, shell);
  return group;
}

export function world(sky: DeepSpace, type: Globe, o: Orbit) {
  return sky.body(planet(type, sky.time, o), { open: 0, tilt: 0, ...o });
}

export function home(sky: DeepSpace, o: Orbit, ice = 0.76) {
  const planet = new Earth(1, [-0.83, 0.62, 0.15]);
  planet.root.name = 'Earth';
  planet.root.traverse((m) => {
    if (m instanceof THREE.Mesh) {
      m.frustumCulled = false;
      m.material.vertexShader = WORLD_VERTEX;
      m.renderOrder = m.material.transparent ? -200 : 0;
    }
  });
  sky.animate((t) => planet.set(t, ice, 0.34));
  return sky.body(planet.root, { open: 0, tilt: 0.19, ...o });
}
