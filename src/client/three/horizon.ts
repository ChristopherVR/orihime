import * as THREE from 'three';
import type { FilmSet } from './stages.ts';
import { PALL, occludedSun } from './weaving.ts';
import { coastRanges } from './ranges.ts';
import { NOISE, Sun } from './heavens.ts';

export type Weather = 'sunrise' | 'snow' | 'ice' | 'mars' | 'mercury' | 'dusk' | 'thaw' | 'glass';
interface Air {
  weather: Weather;
  dark: { value: number };
  time: { value: number };
}
const SKY = /* glsl */ `
  uniform float time, winter, eclipse, mars, airless, morning, late, remote, glass, noon;
  varying vec3 ray;
  ${NOISE}
  ${PALL}
  void main(){
    vec3 d=normalize(ray);
    float y=max(.0,d.y);
    float dawn=mix(1.,smoothstep(-1.,9.,time),morning);
    vec3 sunDir=normalize(vec3(mix(.076,-.24,mars),mix(.013,.078,dawn)+.136*mars,-1.));
    if (noon>.5) sunDir=normalize(vec3(.034,.109,-1.));
    float radius=length(d-sunDir);
    float rise=1.-exp(-y*17.);
    float coast=max(noon,morning);
    vec3 bright=mix(vec3(.958,.445,.296),vec3(.038,.214,.618),rise);
    bright=mix(bright,vec3(.018,.08,.34),smoothstep(.06,.44,y));
    bright=mix(bright,mix(vec3(1.13,.572,.328),vec3(.018,.204,.65),1.-exp(-y*20.)),coast);
    vec3 dim=mix(vec3(.62,.24,.19),vec3(.041,.036,.14),1.-exp(-y*10.));
    bright=mix(bright,dim,late);
    bright=mix(bright,mix(vec3(1.36,.38,.123),vec3(.037,.022,.075),1.-exp(-y*8.)),mars);
    float night=max(winter,eclipse);
    vec3 dark=mix(vec3(.037,.092,.202),vec3(.0006,.002,.017),1.-exp(-16.*y));
    dark*=mix(.38,1.,winter);
    bright=mix(bright,mix(vec3(1.12,.594,.484),vec3(.109,.097,.53),1.-exp(-6.*y)),glass);
    vec3 light=bright+vec3(1.,.45,.23)*(.0018/(.008+radius*radius)+.56*exp(-radius*31.))*(1.-remote);
    light+=vec3(2.,1.57,.85)*(1.-smoothstep(.013,.014,radius))*(1.-remote);
    vec3 sky=mix(light,dark,night);
    if(airless>.5){
      vec3 p=vec3(d.x,d.y-.42*d.x,d.z)*vec3(9.,37.,8.);
      float galaxy=fbm(p);
      float halo=exp(-abs(d.y-.137-d.x*.42-.061*galaxy)*32.);
      float dust=fbm(3.21*p+2.*galaxy);
      sky=vec3(.0003,.0008,.006)+halo*mix(vec3(.031,.043,.15),vec3(.092,.047,.15),galaxy)*galaxy*dust*dust*4.;
      sky+=vec3(.034,.013,.009)*exp(-abs(d.y+.105+d.x*.045)*44.);
    }
    if (night+airless+late>.025){
      vec2 skyUV=d.xy*213.;
      float star=hash3(vec3(floor(skyUV),17.));
      float glint=pow(max(0.,1.-length(fract(skyUV)-.5)*2.),6.);
      sky+=glint*step(.984,star)*min(night+late+airless,1.)*vec3(.51,.63,.97);
    }
    if(airless<.5){
      float a=max(.012,d.y+.092);
      vec2 p=vec2(d.x,d.z)/a;
      vec2 uv=p*vec2(2.7,.86)+vec2(.044*time,-.016*time);
      float w=fbm(vec3(uv*.49,1.3));
      float rolls=fbm(vec3(uv*.92,8.3+w+.023*time));
      float ridges=fbm(vec3(uv*2.+.38*w,5.18));
      float vapor=.39*w+.41*rolls+.2*ridges;
      float detail=fbm(vec3(uv*4.8+rolls*3.,2.+w*.3));
      float u=vapor+.24*(detail-.5)-smoothstep(.058,.232,y)*.102+.022*winter;
      if(coast>.5){
        // Low banks beyond the mountains, high scud pulled seaward by the wind.
        vec2 slope=d.xy/max(.32,-d.z);
        vec2 bank=slope*vec2(9.,14.)+vec2(time*.021,1.6);
        float head=fbm(vec3(bank,5.7+.022*time));
        float cotton=fbm(vec3(bank*3.1+head*1.8,8.));
        float fringe=fbm(vec3(bank*9.3+cotton,6.2));
        float cloudTop=.048+.073*smoothstep(.109,.31,abs(slope.x-.087));
        float mass=.58*head+.29*cotton+.13*fringe;
        float lower=mass-1.94*abs(cloudTop-slope.y)-.11*exp(-radius*10.);
        u=max(lower+.054,u-.039);
        w=mix(w,.21+cotton*.69,step(u-.055,lower));
        ridges=mix(ridges,fringe,step(u-.055,lower));
        detail=mix(detail,cotton,step(u-.055,lower));
      }
      float mask=smoothstep(.524,.544,u)*smoothstep(.0,.034,d.y+.006);
      float fringe=smoothstep(.511,.552,u)*(1.-smoothstep(.556,.59,u));
      float strand=fbm(vec3(p*vec2(.63,3.5)+coast*vec2(.058*time,.39*p.x+.6*detail),3.7+rolls*1.6));
      float streak=smoothstep(.56-.061*coast,.77,strand)*smoothstep(.035,.2,y);
      sky+=mix(vec3(.37,.24,.19),vec3(.019,.038,.055),night)*streak;
      vec3 cloud=mix(vec3(.235,.224,.398),vec3(.877,.597,.507),smoothstep(.37,.65,w*.32+ridges*.4+detail*.28));
      cloud=mix(cloud,mix(vec3(.254,.208,.439),vec3(1.04,.567,.389),smoothstep(.419,.664,w*.27+ridges*.34+detail*.39)),coast);
      cloud+=vec3(.593,.312,.134)*fringe;
      cloud=mix(cloud,vec3(.41,.054,.04)+fringe*vec3(.85,.28,.105),mars*.87);
      cloud=mix(cloud,vec3(.085,.084,.189)+cloud*vec3(.29,.28,.396),late);
      cloud=mix(cloud,vec3(.016,.045,.116)*(ridges+w)+fringe*vec3(.028,.052,.09),night);
      sky=mix(sky,cloud,mask*(.65+.34*rise));
      if(winter>.0){
        float wave=.099+.035*sin(12.*d.x+time*.19)+.023*sin(d.x*31.-time*.21);
        float strip=exp(-abs(y-wave)*58.)*.32+exp(-abs(y-wave-.05)*17.)*.26;
        float curtain=noise(vec3(d.x*165.,d.y*3.,time*.23));
        sky+=winter*(1.-.82*mask)*vec3(.015,.41,.63)*strip*(.45+curtain);
      }
    }
    if(noon>.5) {
      // Back at the quay, see the same two systems of ribbons cross the photosphere.
      vec3 right=normalize(cross(sunDir,vec3(0.,1.,0.)));
      vec2 disc=vec2(dot(d,right),dot(d,cross(right,sunDir)))/.048;
      float r=length(disc);
      float pass=smoothstep(.26,4.05,time);
      float corona=exp(-abs(1.-r)*6.);
      float dusk=smoothstep(.56,1.,pass);
      sky+=vec3(1.25,.45,.19)*corona*(.52-.32*dusk);
      if (r<1.1 && dot(d,sunDir)>0.) {
        vec2 p=mat2(.94275,.33348,-.33348,.94275)*disc;
        float z=sqrt(max(0.,1.-r*r));
        vec4 textile=spunPall(normalize(vec3(p,z)),mix(-1.71,2.54,pass),z,.63);
        float sealed=smoothstep(.78,.983,pass);
        float spark=exp(-length(p-vec2(.81,.48))*10.)*sin(3.14159*smoothstep(.76,1.,pass));
        vec3 fire=mix(vec3(2.84,1.03,.16),vec3(2.98,2.26,1.14),z)*(1.-.64*smoothstep(.02,.68,pass));
        vec3 shroud=textile.rgb*mix(.81,.36,sealed)+vec3(.009,.003,.016);
        vec3 face=mix(fire,shroud,mix(textile.a,1.,sealed))+vec3(3.37,1.68,.52)*spark;
        face+=vec3(1.18,.32,.05)*smoothstep(.905,1.,r);
        sky=mix(sky,face,1.-smoothstep(.974,1.018,r));
      }
    }
    if(mars>.5) {
      vec3 axis=normalize(vec3(.461,.048,-1.));
      float a=length(d-axis);
      float h=max(0.,d.y-.062*d.x);
      float t=1.-exp(-h*12.);
      sky=mix(vec3(1.19,.292,.109),vec3(.016,.006,.047),t);
      vec3 p=vec3(d.x-.007*time,d.y-d.x*.271+.067*d.x*d.x,d.z)*vec3(3.6,29.,6.);
      float veil=fbm(p*.89);
      float cotton=fbm(p*3.21+veil*2.5);
      float wisp=smoothstep(.581,.74,.64*veil+.39*cotton);
      sky+=vec3(.77,.122,.068)*wisp*(1.-smoothstep(.035,.48,y));
      sky+=vec3(1.1,.73,.268)*(.29*exp(-5.*a)+.95*exp(-21.*a));
      sky+=vec3(1.,.48,.152)*(.27*exp(-8.*y));
    }
    gl_FragColor=vec4(sky,1.);
  }`;

/** A sky at optical infinity. The view turns within it. The weather field
 * moves in the wind independently of the motion of the lens. */
export function skyOver(s: FilmSet | null, parent: THREE.Group, weather: Weather, dark = { value: 0 }, morning = false): Air {
  const time = { value: 0 };
  const geo = new THREE.SphereGeometry(1, 32, 24);
  s?.own(geo);
  const dome = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        time,
        eclipse: dark,
        winter: { value: +(weather === 'snow') },
        mars: { value: +(weather === 'mars') },
        remote: { value: +['ice', 'dusk', 'thaw', 'glass'].includes(weather) },
        glass: { value: +(weather === 'glass') },
        airless: { value: +(weather === 'mercury') },
        morning: { value: +morning },
        noon: { value: +(weather === 'sunrise' && !morning) },
        late: { value: weather === 'ice' ? 0.76 : +(weather === 'dusk') },
      },
      vertexShader: `varying vec3 ray; void main(){
      ray=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*mat3(modelMatrix)*position,1.);
      gl_Position=p.xyww;
    }`,
      fragmentShader: SKY,
    }),
  );
  dome.name = 'atmosphere';
  dome.frustumCulled = false;
  dome.renderOrder = 20;
  parent.add(dome);
  s?.tick(({ t }) => {
    time.value = t;
  });
  return { time, dark, weather };
}

const { sin, cos, max, abs } = Math;
export function rough(x: number, z: number) {
  const a = sin(x * 1.28 + z * 2.3) + sin(z * 0.58 - x * 2.19);
  const b = sin(x * 3.7 + z * 3.17 + 0.76 * sin(z * 2.57)) + cos(z * 4.7 + x * 5.5);
  const c = sin(x * 9.68 - z * 8.6 + a) + cos(x * 11.71 + z * 10.57 + b);
  return (a + b * 0.46 + c * 0.23 + sin(x * 21.3 - z * 17.2 + c) * 0.236) * 0.317;
}
export interface Ridge {
  center: number;
  depth: number;
  width: number;
  rise: number;
  base: number;
  seed: number;
  pass?: number;
  valley?: number;
  steep?: number;
  snow?: number;
  color: string;
  light: string;
  mist: string;
  fog: number;
}

/** Successive mountain ranges, with a pass cut down to the water's edge or
 * the canyon floor. The slopes are actual terrain with lit facets. */
export function ridge(s: FilmSet | null, parent: THREE.Group, air: Air, r: Ridge) {
  const nx = 230,
    nz = 42;
  const geo = new THREE.PlaneGeometry(r.width, r.depth, nx, nz).rotateX(-Math.PI / 2);
  const p = geo.getAttribute('position');
  const pass = r.pass ?? 0.05;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r.width,
      z = p.getZ(i) / r.depth;
    const u = x * 13 + r.seed,
      v = z * 2.1;
    const q = rough(u, v);
    const fold = rough(u * 2.4 + q * 0.8, v * 1.6 + u * 0.49);
    const valley = abs(x - pass + 0.016 * sin(z * 4 + r.seed));
    const close = valley - (r.valley ?? 0.053);
    const opening = r.valley === 0 ? 1 : THREE.MathUtils.smoothstep(close, 0, r.steep ?? 0.136);
    const edge = 1 - THREE.MathUtils.smoothstep(abs(z + 0.1 + 0.05 * q), 0.02, 0.51);
    const height = edge * (0.42 + 0.42 * q + 0.16 * fold + 0.11 * sin(16 * x + r.seed * 4));
    const h = max(0, height) * (0.07 + 0.93 * opening);
    p.setY(i, r.base + r.rise * h - 22);
  }
  geo.computeVertexNormals();
  s?.own(geo);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      stone: { value: new THREE.Color(r.color) },
      sun: { value: new THREE.Color(r.light) },
      haze: { value: new THREE.Color(r.mist) },
      mist: { value: r.fog },
      night: air.dark,
      snow: { value: r.snow ?? 0 },
    },
    vertexShader: `varying vec3 vN,vP;void main(){vN=normal;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 vN,vP;uniform vec3 stone,sun,haze;uniform float mist,night,snow;
      void main(){
        vec3 n=normalize(vN);
        float d=dot(n,normalize(vec3(.81,.408,-.35)));
        float streak=sin(vP.y*.146+vP.x*.009+sin(vP.z*.047))*.045;
        float crags=sin(vP.x*.094+vP.z*.017+vP.y*.04)*.048+sin(vP.x*.28-vP.y*.09)*.033;
        d+=crags;
        float k=smoothstep(.13,.23,d)*.44+smoothstep(.48,.6,d)*.5;
        vec3 c=mix(stone,sun,k);
        c=mix(c,vec3(.42,.64,.96)*(.41+.52*k),snow*smoothstep(.53,.89,n.y));
        c=mix(c*(.82+streak+crags),haze,mist);
        gl_FragColor=vec4(mix(c,c*vec3(.035,.068,.17),night),1.);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.z = r.center;
  parent.add(m);
}

/** The solar observatory overlooks the terraced floor of an impact basin.
 * Near and far crater walls move at different speeds as the dish slews. */
export function mercury(s: FilmSet) {
  const land = s.add(new THREE.Group());
  const sky = skyOver(s, land, 'mercury');
  for (const [i, center] of [-7500, -4200, -2100, -1190].entries()) {
    ridge(s, land, sky, {
      center,
      width: 17700,
      depth: [4300, 3100, 2000, 1680][i]!,
      rise: [746, 522, 417, 420][i]!,
      base: [-1190, -784, -537, -352][i]!,
      seed: 17 + i * 5,
      valley: i < 2 ? 0 : 0.047,
      pass: 0.031,
      steep: 0.083,
      color: '#131027',
      light: i === 0 ? '#ffca85' : '#cf7148',
      mist: '#784042',
      fog: 0.096 - 0.02 * i,
    });
  }
  const geo = new THREE.PlaneGeometry(10800, 7750, 293, 168).rotateX(-Math.PI / 2).translate(0, 0, -3860);
  const vertex = geo.getAttribute('position');
  const craters = [
    [-712, -2460, 806],
    [733, -2540, 688],
    [-76, -1328, 417],
    [1190, -3902, 965],
    [-1210, -5240, 979],
  ] as const;
  for (let i = 0; i < vertex.count; i++) {
    const x = vertex.getX(i),
      z = vertex.getZ(i);
    const r = rough(x * 0.003, z * 0.004) + 0.33 * rough(x * 0.018, z * 0.016);
    let y = -155 + 0.133 * z + 33 * r + 31 * sin(x * 0.002 - z * 0.002);
    for (const [cx, cz, size] of craters) {
      const d = Math.hypot(x - cx, z - cz) / size + 0.03 * r;
      y += size * (0.123 * Math.exp(-(((d - 1) * 10) ** 2)) - 0.146 * (1 - THREE.MathUtils.smoothstep(d, 0.62, 0.98)));
    }
    vertex.setY(i, y);
  }
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 p,n,eye;void main(){p=position;n=normal;eye=-(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p,n,eye;
    ${NOISE}
    void main(){
      float v=dot(normalize(n),normalize(vec3(-.92,.1,-.23)));
      float dust=fbm(p*.053);
      float grain=noise(p*.23);
      float g=v+.31*(dust-.53)+.21*(grain-.5);
      vec3 col=mix(vec3(.005,.006,.021),vec3(.172,.059,.045),smoothstep(.09,.26,g));
      col+=vec3(.82,.262,.079)*smoothstep(.38,.65,g);
      col*=.62+.63*dust;
      gl_FragColor=vec4(col,1.);
    }`,
  });
  land.add(new THREE.Mesh(geo, mat));
  s?.own(geo);
}

/** The snow line and the fabric above the city change across the voyage. */
export function iceCoast(s: FilmSet, season: 'blackout' | 'dusk' | 'raid' | 'launch' | 'thaw') {
  const thaw = season === 'thaw';
  const cold = season === 'blackout' || season === 'raid';
  const land = s.add(new THREE.Group(), 0, 0, 0, season === 'blackout' ? -0.265 : 0);
  const air = skyOver(s, land, thaw ? 'thaw' : cold ? 'snow' : 'ice');
  coastRanges(s, land, -310, air.dark, !thaw, !cold);
  if (season === 'raid' || season === 'dusk') return;
  if (!thaw) {
    const launch = season === 'launch';
    occludedSun(s, land, 390, launch ? [-4810, 1850, -8100] : [2510, 1400, -8100]);
    return;
  }
  const radius = 814,
    x = 2150,
    y = 930;
  const sun = new Sun(radius, { pole: [-0.81, 0.42, 0.34], reach: 3.4 });
  sun.root.traverse((o) => {
    if (o instanceof THREE.Mesh) s.own(o.geometry);
  });
  sun.root.position.set(x, y, -8100);
  land.add(sun.root);
  s.tick(({ t, k }) => {
    sun.root.rotation.z = 0.09 + t * 0.012;
    sun.set(t, 1.21 * (1 - k), 1.24);
  });
  {
    // The hem unravels in the solar wind. Individual strands detach and
    // stream out with the expanding corona as the city lights return.
    const geo = new THREE.PlaneGeometry(1, 1, 42, 1);
    const mat = new THREE.ShaderMaterial({
      uniforms: { time: air.time },
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      forceSinglePass: true,
      vertexShader: `uniform float time; varying float alpha;
        void main(){
          vec3 p=position;
          float seed=instanceMatrix[3].y*.081;
          float k=uv.x;
          p.y+=k*(.074*sin(k*11.+seed+time*1.35)+.092*sin(k*6.-time*2.5));
          p.x-=k*.13*sin(seed+time*.95);
          alpha=.75*(1.-k);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
        }`,
      fragmentShader: `varying float alpha;void main(){gl_FragColor=vec4(.12,.021,.036,alpha);}`,
    });
    const threads = new THREE.InstancedMesh(geo, mat, 74);
    const transform = new THREE.Object3D();
    for (let i = 0; i < 74; i++) {
      const a = ((i * 2.401) % 2.82) + 0.17,
        length = 610 + (i % 15) * 129;
      transform.position.set(x - sin(a) * radius * 0.78 - length * 0.44, y + cos(a) * radius + length * 0.15, -8110 + i * 2);
      transform.rotation.z = Math.PI - 0.35 + 0.21 * cos(i * 4.16);
      transform.scale.set(length, 7 + 4 * sin(i * 2.85), 1);
      transform.updateMatrix();
      threads.setMatrixAt(i, transform.matrix);
    }
    land.add(threads);
    s.own(geo, mat, threads);
  }
}

/** Stacked escarpments along the Melas crash corridor. Each row records
 * how far the cliff recedes and how high up the current terrace it lies. */
export function canyon(side: number, reverse = false) {
  const profile = [
    [0, 0],
    [0.14, 0.025],
    [0.32, 0.081],
    [0.56, 0.14],
    [0.68, 0.21],
    [0.77, 0.28],
    [0.82, 0.39],
    [0.846, 0.46],
    [0.86, 0.53],
    [0.877, 0.81],
    [0.893, 0.92],
    [0.91, 0.985],
    [0.92, 1],
    [1, 1],
  ] as const;
  const apron = reverse ? 92 : 0;
  const slices = 468 + apron;
  const rows = profile.length * 5;
  const geo = new THREE.PlaneGeometry(1, 1, slices, rows - 1);
  const vertices = geo.getAttribute('position');
  const strata = new THREE.BufferAttribute(new Float32Array(vertices.count), 1);
  const widths = [270, 340, 420, 640, 1040],
    heights = [121, 168, 246, 367, 462];
  for (let i = 0; i <= slices; i++) {
    const f = (i - apron) / 468,
      depth = f < 0 ? -260 - 4610 * (1 - i / apron) ** 1.55 : -260 + 11300 * f ** 1.79;
    const forward = Math.max(0, depth);
    const gap = (side > 0 ? 296 : 340) + forward * 0.039 + Math.max(0, -260 - depth) * 0.68;
    const bend = 0.252 * forward - 63 + 145 * sin(forward * 0.0011);
    const wall = rough(depth * 0.00236, side * 1.65);
    let width = gap + wall * 83,
      base = -15;
    for (let j = 0; j < 5; j++) {
      const erode = rough(depth * 0.00231 + side * 4, j * 6.23);
      const rib = rough(depth * 0.0134, j * 0.39 + side * 5.43);
      const shelf = widths[j]! * (1 + 0.12 * erode + 0.11 * wall);
      const lift = THREE.MathUtils.smoothstep(depth, 270, 2210);
      const h = heights[j]! * (0.48 + 0.55 * lift + 0.13 * erode + 0.067 * wall + 0.022 * rib);
      for (let l = 0; l < profile.length; l++) {
        const [w, k] = profile[l]!;
        const raw = rough(depth * 0.0175, 1.5 * k + j * 4);
        const edge = (erode * 64 + 54 * rib + 25 * raw) * (0.32 + 0.68 * Math.sin(w * 2.85));
        const x = bend + side * (width + shelf * w + edge);
        const y = base + h * k + 6.5 * raw + 2 * rib;
        const z = -depth + raw * 5.8;
        const id = (slices + 1) * (j * profile.length + l) + i;
        vertices.setXYZ(id, x, y, z);
        strata.setX(id, k);
      }
      base += h;
      width += shelf;
    }
  }
  geo.setAttribute('heightInBed', strata);
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `attribute float heightInBed; varying float h; varying vec3 p,n,eye;
      void main(){
        h=heightInBed;p=position;n=normal;eye=-(modelViewMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec3 p,n,eye; varying float h;
      ${NOISE}
      void main(){
        vec3 face=normalize(cross(dFdx(p),dFdy(p)));
        vec3 smoothN=normalize(n);
        smoothN*=sign(dot(smoothN,face));
        vec3 N=normalize(mix(face,smoothN,.46));
        vec3 light=normalize(vec3(.672,.218,-.75));
        float d=dot(N,light);
        float t=length(eye);
        float rock=fbm(p*vec3(.026,.019,.027));
        float crack=fbm(p*vec3(.079,.006,.078));
        float grain=noise(p*.176+crack);
        float bed=p.y*.096+.47*rock+.27*grain;
        float stripe=noise(vec3(bed,.1,.7));
        float seam=step(.89,fract(bed*.69))*smoothstep(.09,.21,h);
        float lit=d+.42*(rock-.5)+.32*(crack-.5);
        float cap=smoothstep(.897,.973,h);
        float k=.33*smoothstep(.04,.12,lit)+.48*smoothstep(.33,.49,lit);
        vec3 base=mix(vec3(.021,.003,.014),vec3(.317,.032,.011),k);
        base*=.65+rock*.59+stripe*.37;
        base*=1.-seam*.29;
        base+=vec3(.52,.098,.026)*cap*smoothstep(-.13,.63,lit+crack*.53);
        base+=vec3(1.16,.46,.076)*cap*smoothstep(.57,.93,lit);
        base+=vec3(.19,.036,.018)*exp(-h*7.);
        base*=.65+.31*grain+.34*smoothstep(.32,.52,crack);
        float fog=1.-exp(-t*.000225);
        vec3 haze=mix(vec3(.329,.048,.041),vec3(1.25,.344,.108),smoothstep(820.,10800.,t));
        float dust=.38*exp(-h*16.)+.21*exp(-abs(p.y)*.01);
        gl_FragColor=vec4(mix(base,haze,clamp(fog+dust*fog,0.,1.)),1.);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Melas canyon wall';
  return mesh;
}

/** Wind scour and low broken dunes. Keep a smooth apron around the capsule. */
export function dryWash(x: number, z: number) {
  const d = Math.hypot(x, z);
  const far = THREE.MathUtils.smoothstep(d, 320, 6800);
  return (
    THREE.MathUtils.smoothstep(d, 134, 355) *
    (rough(x / 268, z / 98) * (4 + 26 * far) + rough(x / 658, z / 320) * (4 + 75 * far) + rough(x / 65, z / 24) * 1.12 + 40 * far)
  );
}

export function valley(reverse = false) {
  const cols = 188,
    rows = 162 + (reverse ? 65 : 0);
  const geo = new THREE.PlaneGeometry(1, 1, cols, rows);
  const p = geo.getAttribute('position');
  for (let i = 0; i <= rows; i++) {
    const v = i / 162;
    const z = 690 + 1460 * (v - 1) + (v > 1 ? 88000 * (v - 1) ** 3 : -10800 * (1 - v) ** 4);
    for (let j = 0; j <= cols; j++) {
      const u = (j / cols) * 2 - 1;
      const x = -(z < 0 ? z : 0) * 0.23 + u * (695 + 0.142 * abs(z) + u ** 4 * 2660);
      p.setXYZ(i * (cols + 1) + j, x, dryWash(x, z), z);
    }
  }
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 p,n,eye;
      void main(){
        p=position;n=normal;eye=-(modelViewMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec3 p,n,eye;
      ${NOISE}
      void main(){
        float t=length(eye);
        float ripple=fbm(p*vec3(.006,.003,.034));
        float beds=fbm(p*vec3(.014,.04,.027)+ripple*1.75);
        float coarse=fbm(p*vec3(.082,.06,.138));
        float grain=noise(p*.74);
        float thin=noise(p*vec3(.042,.3,.91)+ripple*2.4);
        float detail=1.-smoothstep(.42,3.3,length(fwidth(p)));
        float flecks=detail*step(.69,grain*.51+.49*thin);
        float sand=.4*ripple+.47*beds+.13*coarse;
        float exposure=.58*smoothstep(.28,.73,sand)+.28*step(.545,sand)+.14*coarse;
        float wash=smoothstep(.24,.53,ripple+.09*coarse);
        vec3 c=mix(vec3(.033,.004,.014),vec3(.195,.027,.022),exposure*wash);
        c+=vec3(.087,.012,.005)*(flecks*.67+.37*thin*detail);
        c*=.67+.59*coarse+.4*(grain-.5)*detail;
        float slope=dot(normalize(n),normalize(vec3(.672,.218,-.75)));
        c*=.46+.84*smoothstep(.04,.38,slope);
        c+=vec3(.48,.085,.018)*smoothstep(.32,.69,slope)*wash;
        c*=1.-.58*smoothstep(195.,505.,abs(p.x+min(0.,p.z)*.23)+ripple*85.);
        float f=1.-exp(-t*.000312);
        vec3 haze=mix(vec3(.363,.057,.039),vec3(1.24,.354,.104),smoothstep(1100.,9000.,t));
        gl_FragColor=vec4(mix(c,haze,f*(.91+.16*ripple)),1.);
      }`,
  });
  return new THREE.Mesh(geo, mat);
}

export function melas(s: FilmSet, reverse = false) {
  const ground = s.add(new THREE.Group());
  skyOver(s, ground, 'mars');
  const bed = valley(reverse);
  ground.add(bed);
  s.own(bed.geometry);
  const contact = new THREE.Mesh(
    bed.geometry,
    new THREE.ShadowMaterial({ color: '#17091e', opacity: 0.66, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  );
  contact.receiveShadow = true;
  ground.add(contact);
  for (const side of [-1, 1]) {
    const wall = canyon(side, reverse && side < 0);
    ground.add(wall);
    s.own(wall.geometry);
  }
}
