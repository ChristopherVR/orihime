import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/*! AMD FidelityFX Super Resolution 1.0. Copyright (c) 2021 Advanced Micro Devices, Inc.
 * WebGL 2 port of EASU and RCAS. MIT license and attribution in public/credits/amd-fsr.txt.
 * https://github.com/GPUOpen-Effects/FidelityFX-FSR/blob/master/ffx-fsr/ffx_fsr1.h
 * Use 12 clamped RGB fetches in place of per-component textureGather and full precision division.
 * Input is the tone-mapped frame. Text and instruments are composed afterwards at display resolution. */

const vertexShader = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const source = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  vec3 pixel(ivec2 p) {
    return texelFetch(tDiffuse,clamp(p,ivec2(0),textureSize(tDiffuse,0)-1),0).rgb;
  }
`;
const easu =
  source +
  /* glsl */ `
  float luma(vec3 rgb) {return dot(rgb,vec3(.5,1.,.5));}
  // The four closest texels each contribute a local edge direction and reversal test.
  void edge(inout vec2 dir, inout float strength, float weight, vec3 a,vec3 b,vec3 c,vec3 d,vec3 e) {
    vec2 lo=vec2(luma(b),luma(a)), hi=vec2(luma(d),luma(e));
    vec2 delta=hi-lo;
    vec2 rate=abs(delta)/max(max(abs(hi-luma(c)),abs(lo-luma(c))),vec2(.00001));
    rate=min(rate,vec2(1.));
    dir+=delta*weight;
    strength+=dot(rate,rate)*weight;
  }
  // Windowed Lanczos approximation in the rotated, anisotropic filter footprint.
  void tap(inout vec4 sum, vec3 rgb,vec2 xy,mat2 footprint,float lobe) {
    vec2 p=footprint*xy;
    float r2=min(dot(p,p),1./lobe);
    float a=lobe*r2-1., b=.4*r2-1.;
    float weight=(1.5625*b*b-.5625)*a*a;
    sum+=vec4(rgb,1.)*weight;
  }
  void main() {
    vec2 p=vUv*vec2(textureSize(tDiffuse,0))-.5;
    ivec2 o=ivec2(floor(p));
    vec2 f=fract(p);
    //     B C
    //   E F G H
    //   I J K L
    //     N O
    vec3 B=pixel(o+ivec2(0,-1)), C=pixel(o+ivec2(1,-1));
    vec3 E=pixel(o+ivec2(-1,0)), F=pixel(o), G=pixel(o+ivec2(1,0)), H=pixel(o+ivec2(2,0));
    vec3 I=pixel(o+ivec2(-1,1)), J=pixel(o+ivec2(0,1)), K=pixel(o+ivec2(1,1)), L=pixel(o+ivec2(2,1));
    vec3 N=pixel(o+ivec2(0,2)), O=pixel(o+ivec2(1,2));
    float strength=0.;
    vec2 dir=vec2(0.);
    edge(dir,strength,(1.-f.x)*(1.-f.y),B,E,F,G,J);
    edge(dir,strength,    f.x *(1.-f.y),C,F,G,H,K);
    edge(dir,strength,(1.-f.x)*    f.y, F,I,J,K,N);
    edge(dir,strength,    f.x *    f.y, G,J,K,L,O);
    dir=dot(dir,dir)<1./32768.?vec2(1.,0.):normalize(dir);
    strength=.25*strength*strength;
    float stretch=1./max(abs(dir.x),abs(dir.y));
    vec2 scale=mix(vec2(1.),vec2(stretch,.5),strength);
    mat2 footprint=mat2(vec2(dir.x,-dir.y)*scale,dir.yx*scale);
    float lobe=mix(.5,.21,strength);
    vec4 sum=vec4(0.);
    tap(sum,B,vec2(0,-1)-f,footprint,lobe);
    tap(sum,C,vec2(1,-1)-f,footprint,lobe);
    tap(sum,E,vec2(-1,0)-f,footprint,lobe);
    tap(sum,F,-f,footprint,lobe);
    tap(sum,G,vec2(1,0)-f,footprint,lobe);
    tap(sum,H,vec2(2,0)-f,footprint,lobe);
    tap(sum,I,vec2(-1,1)-f,footprint,lobe);
    tap(sum,J,vec2(0,1)-f,footprint,lobe);
    tap(sum,K,vec2(1,1)-f,footprint,lobe);
    tap(sum,L,vec2(2,1)-f,footprint,lobe);
    tap(sum,N,vec2(0,2)-f,footprint,lobe);
    tap(sum,O,vec2(1,2)-f,footprint,lobe);
    vec3 low=min(min(F,G),min(J,K)), high=max(max(F,G),max(J,K));
    gl_FragColor=vec4(clamp(sum.rgb/sum.a,low,high),1.);
  }
`;
const rcas =
  source +
  /* glsl */ `
  uniform float strength;
  void main() {
    ivec2 p=ivec2(gl_FragCoord.xy);
    vec3 north=pixel(p+ivec2(0,1)), south=pixel(p-ivec2(0,1));
    vec3 east=pixel(p+ivec2(1,0)), west=pixel(p-ivec2(1,0)), center=pixel(p);
    vec3 lo=min(min(north,south),min(east,west));
    vec3 hi=max(max(north,south),max(east,west));
    vec3 dark=min(lo,center)/max(4.*hi,vec3(.00001));
    vec3 light=(1.-max(hi,center))/min(4.*lo-4.,vec3(-.00001));
    vec3 limit=max(-dark,light);
    float lobe=clamp(max(limit.r,max(limit.g,limit.b)),-.1875,0.)*strength;
    gl_FragColor=vec4((center+lobe*(north+south+east+west))/(1.+4.*lobe),1.);
  }
`;

export function colorBuffer() {
  return new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
}
export function colorPass(fragmentShader: string, extra: Record<string, THREE.IUniform> = {}) {
  const p = new ShaderPass({ uniforms: { tDiffuse: { value: null }, ...extra }, fragmentShader, vertexShader });
  p.material.depthTest = false;
  p.material.depthWrite = false;
  return p;
}

export class Fsr {
  readonly input = colorBuffer();
  private large = colorBuffer();
  private upscale = colorPass(easu);
  private sharpen = colorPass(rcas, { strength: { value: 1 } });

  draw(gl: THREE.WebGLRenderer, output: THREE.WebGLRenderTarget | null, amount: number) {
    this.large.setSize(gl.domElement.width, gl.domElement.height);
    this.upscale.renderToScreen = !output && !amount;
    this.upscale.render(gl, amount ? this.large : (output ?? this.large), this.input, 0, false);
    if (!amount) return;
    this.sharpen.uniforms.strength!.value = amount / 100;
    this.sharpen.renderToScreen = !output;
    this.sharpen.render(gl, output ?? this.large, this.large, 0, false);
  }
  release() {
    this.large.dispose();
    this.input.dispose();
  }
}
