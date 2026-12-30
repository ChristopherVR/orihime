/** The pilot beside the move name is a second live camera. Both passes
 * stay in the main WebGL context, including on adaptive resolution. */
import * as THREE from 'three';
import type { HeroId } from '../../sim/types.ts';
import { person, type Figure3 } from './people.ts';
import { Lights, type Screen } from './screen.ts';
import { rimLight } from './toon.ts';
import { touchy } from '../touch.ts';

const { smoothstep: ease } = THREE.MathUtils;
const { sin, PI } = Math;

interface Subject {
  actor: Figure3;
  id: HeroId;
  helmet: boolean;
  scene: THREE.Scene;
}
const key = (id: HeroId, helmet: boolean) => id + (helmet ? '/wing' : '');
const direction = {
  kaito: [.487, .119, -.039],
  mira:  [.423, .091, -.036],
  juno:  [.537, .079, -.042],
  reyes: [.568, .038, -.031],
} as const;

// Keep the speed lines outside the eyes. Render after the world effects
// so motion reconstruction and bloom leave the ink and the letters sharp.
const strokes = `
  varying vec2 coords;
  uniform sampler2D pilot;
  uniform float time;
  uniform vec3 team;
  uniform float opacity;

  void main(){
    vec2 uv = coords;
    float edge = uv.x - .08*uv.y;
    if(edge < 0.) discard;
    vec4 face = texture2D(pilot, uv);
    vec3 navy = vec3(.003,.008,.027);
    vec3 light = mix(vec3(.37,.77,1.),team,.53);
    vec3 field = mix(vec3(.008,.021,.104),team,.57*smoothstep(.0,.42,uv.x));
    vec3 rgb = face.rgb + field*(1.-face.a);
    float sides = max(1.-smoothstep(.01,.24,edge),smoothstep(.48,.646,uv.x));
    rgb = mix(rgb,navy,.926*sides);
    float y = uv.y+uv.x*.23;
    float row = floor(y*44.);
    float grain = fract(sin(row*47.83)*197.471);
    float streak = fract(uv.x*(1.36+grain)+grain*6.+time*(1.4+grain*.86));
    float v = fract(y*44.)-.5;
    float body = smoothstep(0.,.8,streak)*(1.-smoothstep(.84,1.,streak));
    float line = 1.-smoothstep(.0,.037+.31*body*grain,abs(v));
    float clear = 1.-smoothstep(.38,.61,uv.x)+.35*smoothstep(.81,1.,uv.x);
    rgb += light*sides*body*line*(.065+clear*.72)*(.43+grain);
    rgb += mix(light,team,.62)*.091*smoothstep(.78,1.,uv.x);
    float level = abs(uv.x-.152*uv.y-time*1.974+.347);
    float flare = max(0.,1.-level*19.5) + .36*max(0.,1.-abs(level-.067)*151.);
    rgb += vec3(.158,.183,.223)*flare*(1.-smoothstep(.46,.63,uv.x));
    gl_FragColor = vec4(rgb,opacity);
    #include <colorspace_fragment>
  }`;

export class Strike {
  private readonly cache = new Map<string, Subject>();
  private readonly screen: Screen;
  private readonly camera = new THREE.PerspectiveCamera(2, 4, 5, 380);
  private readonly overlay = new THREE.Scene();
  private readonly box = new THREE.Vector4();
  private readonly team = new THREE.Color();
  private readonly time = { value: 0 };
  private readonly opacity = { value: 1 };
  private readonly previousLight = new THREE.Color();
  private readonly previousClear = new THREE.Color();
  private readonly center = new THREE.Vector3();
  private readonly target: THREE.WebGLRenderTarget;

  constructor(screen: Screen) {
    this.screen = screen;
    const height = touchy ? 170 : 282;
    this.target = new THREE.WebGLRenderTarget(height * 4, height, {
      samples: Math.min(screen.gl.capabilities.maxSamples, touchy ? 0 : 2),
    });
    const brush = new THREE.ShaderMaterial({
      uniforms: {
        pilot: { value: this.target.texture }, box: { value: this.box },
        team: { value: this.team }, time: this.time, opacity: this.opacity,
      },
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `uniform vec4 box; varying vec2 coords;
        void main() {
          coords = uv;
          gl_Position = vec4((box.xy + uv * box.zw) * 2. - 1., 0., 1.);
        }`,
      fragmentShader: strokes,
    });
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), brush);
    frame.frustumCulled = false;
    this.overlay.add(frame);
  }

  has(id: HeroId, helmet: boolean): boolean {
    return this.cache.has(key(id, helmet));
  }

  prepare(id: HeroId, helmet: boolean): Subject {
    const tag = key(id, helmet);
    const held = this.cache.get(tag);
    if (held) return held;
    const actor = person(id, helmet ? { outfit: 'void', helmet: true } : {});
    const scene = new THREE.Scene();
    const lamp = new Lights(240);
    lamp.set('#ffe0ac', 2.21, '#b1cdfb', '#aa7099', 1.35, [.64,.47,.92]);
    lamp.aim(0, 0);
    lamp.sun.castShadow = false;
    actor.root.rotation.y = -PI / 2;
    actor.restMood = 'stern';
    actor.speak('stern', 0, false);
    actor.prepareFace(this.screen.gl);
    scene.add(lamp.root, actor.root);
    const subject = { actor, scene, id, helmet };
    this.cache.set(tag, subject);
    // The panel uses the display color space. Link that variant too.
    const gl = this.screen.gl, previous = gl.getRenderTarget();
    if (this.cache.size === 1) {
      gl.setRenderTarget(null);
      gl.compile(this.overlay, this.camera);
      gl.setRenderTarget(previous);
      gl.initRenderTarget(this.target);
    }
    void this.screen.compile(scene, this.camera, false);
    return subject;
  }

  draw(subject: Subject, color: string, t: number, still: boolean, area: DOMRect, slide: number, scale: number, alpha: number): void {
    const { actor, scene, id, helmet } = subject;
    const { camera, center, screen: { gl } } = this;
    const [angle, bank, pitch] = direction[id];
    const beat = still ? .425 : t;
    const focus = ease(beat, .045, .382), release = ease(beat, .427, .93);
    const kick = sin(PI * ease(beat, .238, .557));
    actor.play('idle', 0, beat * 1.6, 1 / 60, 0);
    actor.faceDirection(
      angle + .248 * (1 - focus) - .117 * release,
      pitch - .077 * (1 - focus) + .042 * kick,
      bank + .069 * (1 - focus) - .066 * release,
    );
    actor.glance(-.36 + .69 * ease(beat, .128, .238) - .11 * release, .08 + .152 * kick);
    actor.speak('stern', 0, false);
    actor.eyes(center);
    const x = center.x + (helmet ? 11.36 : 9.72) - .84*release;
    const y = center.y + (helmet ? 1.21 : .286) + .22 * (1 - focus);
    camera.position.set(x - .87, y - 17, 300);
    camera.lookAt(x, y, 0);
    camera.fov = (helmet ? 2.424 : 2.106) - .304 * focus - .06 * release;
    camera.updateProjectionMatrix();
    this.box.set((area.x + slide) / innerWidth, 1 - (area.y + area.height * (.5 + .5 * scale)) / innerHeight,
      area.width / innerWidth, area.height * scale / innerHeight);
    this.opacity.value = alpha;
    this.team.set(color);
    this.time.value = beat;
    this.previousLight.copy(rimLight.value);
    const clear = gl.getClearColor(this.previousClear), opacity = gl.getClearAlpha();
    const auto = gl.autoClear, old = gl.getRenderTarget();
    try {
      rimLight.value.set('#84c8ff').multiplyScalar(1.48 + .94 * kick);
      gl.setRenderTarget(this.target);
      gl.setClearColor(0, 0);
      gl.autoClear = true;
      gl.render(scene, camera);
      gl.setRenderTarget(null);
      gl.autoClear = false;
      gl.render(this.overlay, camera);
    } finally {
      gl.autoClear = auto;
      gl.setClearColor(clear, opacity);
      rimLight.value.copy(this.previousLight);
      gl.setRenderTarget(old);
    }
  }
}
