import * as THREE from 'three';
import { colorBuffer, colorPass } from './fsr.ts';

/** Symmetric block matching. A vector is the distance, in display pixels, from the
 * midpoint back to the first image and forward to the second. Coarse matches are
 * refined at a second scale. This is a WebGL effect, independent of the vendor SDKs. */
const motion = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tDiffuse, previous, seed;
  uniform vec2 pixel;
  uniform float level;
  uniform bool refine;

  vec3 diff(vec2 at,vec2 move) {
    return abs(textureLod(previous,at-move,level).rgb-textureLod(tDiffuse,at+move,level).rgb);
  }
  float error(vec2 pixels) {
    vec2 v=pixels*pixel;
    vec2 x=vec2(pixel.x,0.)*exp2(level), y=vec2(0.,pixel.y)*exp2(level);
    vec3 cost=2.*diff(vUv,v) + diff(vUv-x,v) + diff(vUv+x,v) + diff(vUv-y,v) + diff(vUv+y,v);
    return dot(cost,vec3(.28,.52,.2))/6.;
  }
  void main(){
    vec2 best=vec2(0.);
    float base=error(best),cost=base;
    if(refine) {
      vec2 suggested=round(texture2D(seed,vUv).rg*255.-128.)*.5;
      float f=error(suggested);
      if(f<cost){cost=f;best=suggested;}
    }
    float stepSize=refine?2.:16.;
    for(int n=0;n<3;n++){
      vec2 origin=best;
      for(int i=0;i<9;i++){
        if(i==4) continue;
        vec2 v=origin+vec2(i%3-1,i/3-1)*stepSize;
        float f=error(v)+.00018*length(v);
        if(f<cost){cost=f;best=v;}
      }
      stepSize*=.5;
    }
    gl_FragColor=vec4((best*2.+128.)/255.,min(cost*4.,1.),min(base*4.,1.));
  }
`;

const resolve = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tDiffuse, previous, flow;
  uniform vec2 pixel;
  void main(){
    vec4 match=texture2D(flow,vUv);
    vec2 v=(match.rg*255.-128.)*.5*pixel;
    vec3 earlier=textureLod(previous,vUv-v,0.).rgb;
    vec3 later=textureLod(tDiffuse,vUv+v,0.).rgb;
    vec3 current=textureLod(tDiffuse,vUv,0.).rgb;
    // Keep the real frame at newly uncovered edges, fast flashes, and poor matches.
    float disagreement=dot(abs(earlier-later),vec3(.28,.52,.2));
    float reject=smoothstep(.085,.31,disagreement+match.b*.13);
    float edge=min(min(vUv.x,1.-vUv.x)-abs(v.x),min(vUv.y,1.-vUv.y)-abs(v.y));
    gl_FragColor=vec4(mix(current,(earlier+later)*.5,(1.-reject)*smoothstep(.0,.005,edge)),1.);
  }
`;

function history() {
  const frame = colorBuffer();
  frame.texture.generateMipmaps = true;
  frame.texture.minFilter = THREE.LinearMipmapLinearFilter;
  return frame;
}

export class Interpolator {
  private front = history();
  private other = history();
  private coarse = colorBuffer();
  private fine = colorBuffer();
  private flow = colorPass(motion, {
    previous: { value: null },
    seed: { value: null },
    level: { value: 3 },
    refine: { value: false },
    pixel: { value: new THREE.Vector2() },
  });
  private middle = colorPass(resolve, { previous: { value: null }, flow: { value: null }, pixel: { value: new THREE.Vector2() } });
  private copy = colorPass('varying vec2 vUv;uniform sampler2D tDiffuse; void main(){gl_FragColor=texture2D(tDiffuse,vUv);}');

  private scene?: THREE.Scene;
  private camera?: THREE.Camera;
  private eye = new THREE.Vector3();
  private gaze = new THREE.Quaternion();
  private time = 0;
  private fov = 0;
  private queued = false;
  private pair = false;

  reset() {
    this.scene = undefined;
    this.camera = undefined;
    this.queued = this.pair = false;
  }
  release() {
    this.reset();
    for (const b of [this.front, this.other, this.coarse, this.fine]) b.dispose();
  }
  private show(gl: THREE.WebGLRenderer) {
    this.copy.renderToScreen = true;
    this.copy.render(gl, this.other, this.front, 0, false);
  }

  /** Returns null when a real frame is already queued for this refresh. Never
   * reuse history across cuts, camera resets, menu transitions or stalls. */
  begin(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number) {
    const dt = time - this.time;
    const { width, height } = gl.domElement;
    this.pair =
      scene === this.scene &&
      camera === this.camera &&
      dt > 0 &&
      dt < 0.116 &&
      Math.abs(this.fov - camera.fov) < 3.5 &&
      Math.abs(camera.quaternion.dot(this.gaze)) > 0.996 &&
      camera.position.distanceTo(this.eye) < Math.max(50, camera.position.length() * 0.17) &&
      this.front.width === width &&
      this.front.height === height;
    if (this.pair && this.queued) {
      this.queued = false;
      this.show(gl);
      return null;
    }
    this.scene = scene;
    this.camera = camera;
    this.gaze.copy(camera.quaternion);
    this.eye.copy(camera.position);
    this.fov = camera.fov;
    this.time = time;
    [this.other, this.front] = [this.front, this.other];
    this.front.setSize(width, height);
    return this.front;
  }

  /** Generate a midpoint now and present the second real frame on the next refresh. */
  present(gl: THREE.WebGLRenderer): boolean {
    this.queued = this.pair;
    if (!this.pair) {
      this.show(gl);
      return false;
    }
    const { width: w, height: h } = this.front;
    this.coarse.setSize(Math.ceil(w / 8), Math.ceil(h / 8));
    this.fine.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    for (const pass of [this.flow, this.middle]) {
      pass.uniforms.previous!.value = this.other.texture;
      pass.uniforms.pixel!.value.set(1 / w, 1 / h);
    }
    const u = this.flow.uniforms;
    u.level!.value = 3;
    u.refine!.value = false;
    u.seed!.value = this.other.texture;
    this.flow.render(gl, this.coarse, this.front, 0, false);
    u.level!.value = 1;
    u.refine!.value = true;
    u.seed!.value = this.coarse.texture;
    this.flow.render(gl, this.fine, this.front, 0, false);
    this.middle.uniforms.flow!.value = this.fine.texture;
    this.middle.renderToScreen = true;
    this.middle.render(gl, this.coarse, this.front, 0, false);
    return true;
  }
}
