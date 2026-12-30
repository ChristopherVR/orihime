import * as THREE from 'three';
import { NOISE } from './heavens.ts';
import { dice } from './toon.ts';

const { abs, sin, cos, PI, hypot } = Math;
const ease = THREE.MathUtils.smoothstep;

// The lee side of each dune is steep. Flatten only where the landing party
// stands. Its feet and the shadow catcher stay in contact throughout the shot.
function dune(x: number, z: number) {
  const r = hypot(x, z);
  const amount = ease(r, 164, 918);
  const a = x * 0.008 + sin(z * 0.0031);
  const theta = z * 0.02 + 1.04 * sin(a) + 0.48 * sin(0.013 * x + 0.004 * z);
  const high = sin(theta + 0.48 * sin(theta + 1.4)) * 0.69 + 0.22 * cos(0.0123 * z + 0.66 * sin(a * 2.4)) + 0.29 * sin(0.004 * x + 0.001 * z);
  return (high * 32 + 11) * amount * (1 + 1.8 * ease(r, 1107, 4329));
}

export function sand(time: { value: number }) {
  const across = 254,
    down = 183;
  const bed = new THREE.PlaneGeometry(1, 1, across, down);
  const p = bed.getAttribute('position');
  for (let i = 0; i <= across; i++) {
    const v = (i / across) * 2 - 1;
    const x = 905 * v + 5220 * v ** 3;
    for (let j = 0; j <= down; j++) {
      const u = 1 - j / down;
      const z = 630 - 1180 * u - 7400 * u ** 3;
      p.setXYZ(j * (across + 1) + i, x, dune(x, z), z);
    }
  }
  bed.computeVertexNormals();
  const surface = new THREE.Mesh(
    bed,
    new THREE.ShaderMaterial({
      uniforms: { time },
      vertexShader: `varying vec3 p,n;varying float distanceToEye;void main(){
      p=position;n=normal;
      vec4 q=modelViewMatrix*vec4(position,1.);
      distanceToEye=length(q.xyz);
      gl_Position=projectionMatrix*q;
    }`,
      fragmentShader: `uniform float time;varying vec3 p,n;varying float distanceToEye;
      ${NOISE}
      void main(){
        vec3 N=normalize(n);
        float light=dot(N,normalize(vec3(.26,.1,-1.)));
        float hue=fbm(p*vec3(.003,.01,.011));
        float wind=fbm(p*vec3(.013,.042,.062)+vec3(.04*time,0.,0.));
        float lines=noise(p*vec3(.023,.52,.12)+hue);
        float pools=step(.47,.48*hue+.25*wind+.27*lines);
        vec3 shade=mix(vec3(.109,.046,.248),vec3(.477,.147,.285),smoothstep(.26,.73,hue));
        vec3 sky=mix(vec3(.89,.316,.304),vec3(1.23,.716,.534),smoothstep(.42,.623,wind));
        vec3 c=mix(shade,sky,smoothstep(-.15,.199,light));
        float rim=step(.32,light)*.39+smoothstep(.4,.795,light)*.56;
        c+=rim*vec3(.849,.476,.21);
        c*=.75+.21*wind+.082*pools+.22*lines;
        float star=hash3(floor(p*1.65));
        float near=1.-smoothstep(1.7,6.4,length(fwidth(p)));
        c+=vec3(1.43,.75,.31)*step(.976,star)*near*max(0.,sin(time*3.2+star*731.));
        gl_FragColor=vec4(mix(c,vec3(.945,.322,.245),smoothstep(862.,6660.,distanceToEye)*.83),1.);
      }`,
    }),
  );
  surface.name = 'Kharis • windward dunes';
  return surface;
}

/** Split hexagonal shafts, crowned by a pair of slanted facets. Keep the
 * sunlit cleft in the middle free for the three people framed against it. */
export function forest(time: { value: number }) {
  const pos: number[] = [],
    ref: number[] = [],
    ids: number[] = [],
    d = dice(403);
  for (let j = 0; j < 122; j++) {
    const z = -416 - d() ** 1.75 * 4630;
    const side = j % 2 ? 1 : -1;
    const x = side * (334 + (d() * 0.71 + 0.23) * abs(z) + d() * 670);
    const size = 0.5 + d() * 0.98 + 0.56 * ease(-z, 1270, 4230);
    for (let i = 0; i < 10; i++) {
      const h = (i === 0 ? 584 : 91 + d() ** 1.6 * 350) * size;
      const r = (12 + d() * 37) * size;
      const a = 2 * PI * d(),
        lean = (d() - 0.45) * 0.49;
      const u = x + sin(a) * r * 2.65;
      const v = z + cos(a) * r * 2.65;
      const y = dune(u, v) - 82;
      const tint = d();
      for (let k = 0; k < 4; k++) {
        for (let l = 0; l < 6; l++) {
          const turn = a + (PI / 3) * l;
          const s = r * [1, 0.89, 0.56, 0.012][k]!;
          const rise = h * [0, 0.61, 0.89, 1][k]! + sin(turn + 0.49) * s * 1.14;
          const n = pos.length / 3;
          pos.push(u + sin(turn) * s + lean * rise, y + rise, v + cos(turn) * s + rise * sin(a) * 0.12);
          ref.push(k / 3, tint);
          if (!k) continue;
          const next = l === 5 ? n - 5 : n + 1;
          ids.push(n, next, n - 6, next, next - 6, n - 6);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('refs', new THREE.Float32BufferAttribute(ref, 2));
  g.setIndex(ids);
  const crystal = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { time },
      side: THREE.DoubleSide,
      vertexShader: `varying vec3 p;varying vec2 attr;attribute vec2 refs;varying float t;
      void main(){
        p=position; attr=refs;
        vec4 q=modelViewMatrix*vec4(position,1.);
        t=length(q.xyz);
        gl_Position=projectionMatrix*q;
      }`,
      fragmentShader: `varying vec3 p; varying vec2 attr; varying float t;uniform float time;
      ${NOISE}
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        float d=dot(n,normalize(vec3(-sign(p.x),.56,-.3)));
        float slice=fbm(p*vec3(.13,.01,.17));
        float beam=smoothstep(.42,.79,d)*(.41+slice)*.82;
        float glint=pow(abs(sin(n.x*45.+.27*time+attr.y*11.)),36.)*attr.x;
        vec3 deep=mix(vec3(.019,.076,.267),vec3(.431,.079,.31),attr.y);
        vec3 c=mix(deep,vec3(.068,.773,.76),slice*.44+step(.24,d)*.43);
        c+=vec3(.94,.607,.327)*(beam+.71*glint+.42*attr.x);
        c=mix(vec3(.8,.295,.36),c,smoothstep(.07,.26,attr.x));
        c=mix(c,vec3(.748,.328,.433),smoothstep(520.,6100.,t));
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  );
  crystal.name = 'Kharis • prismatic forest';
  return crystal;
}
