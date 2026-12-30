/** Screen-space rays through the current camera's resolved depth buffer.
 * Reconstruct in view space so a metre of hull has the same shape at every FOV.
 * Off-screen or hidden geometry cannot contribute. Misses keep the cel lighting. */
export const traceShader = /* glsl */ `
  uniform int uTrace;
  uniform sampler2D uDepth;
  uniform vec4 uLens;
  uniform vec3 uLightDir,uUp;
  float viewZ(vec2 uv) {
    float d=textureLod(uDepth,uv,0.).x;
    return -uLens.w/(2.*d-1.+uLens.z);
  }
  vec3 pointAt(vec2 uv) {
    float z=viewZ(uv);
    return vec3((1.-2.*uv)*z/uLens.xy,z);
  }
  vec2 projectAt(vec3 v) {
    return .5-.5*v.xy*uLens.xy/v.z;
  }
  // At silhouettes, prefer the neighbour that belongs to this surface.
  vec3 tangentAt(vec2 uv,vec2 d,vec3 p) {
    vec3 a=pointAt(uv+d)-p, b=p-pointAt(uv-d);
    return abs(a.z)<abs(b.z)?a:b;
  }
  float screenHit(vec3 start, vec3 ray, float lengthLimit,int count,out vec2 hit) {
    float bias=max(.00006,-start.z*.00054);
    float last=0.;
    hit=vec2(0.);
    for(int j=1;j<=22;j++) {
      if(j>count)break;
      float t=float(j)/float(count);
      float along=lengthLimit*t*(.27+.73*t);
      vec3 candidate=start+ray*along;
      if(candidate.z>=-.001)break;
      vec2 uv=projectAt(candidate);
      if(min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))<.002)break;
      float gap=viewZ(uv)-candidate.z;
      if(gap>bias && gap<bias*5.+(along-last)*1.48){
        // Refine the first crossing before looking up the reflected colour.
        if(count>12) {
          for(int k=0;k<4;k++) {
            float mid=(last+along)*.5;
            vec3 samplePoint=start+ray*mid;
            vec2 p=projectAt(samplePoint);
            if(viewZ(p)>samplePoint.z) {along=mid;uv=p;}
            else last=mid;
          }
        }
        hit=uv;
        vec2 edge=min(uv,1.-uv);
        return (1.-t*t)*smoothstep(0.,.055,min(edge.x,edge.y));
      }
      last=along;
    }
    return 0.;
  }
  vec3 lighting(vec3 rgb,vec2 at) {
    if(uTrace==0 || textureLod(uDepth,at,0.).x>=.9999999)return rgb;
    vec2 px=1./vec2(textureSize(uDepth,0));
    vec3 p=pointAt(at);
    vec3 x=tangentAt(at,vec2(px.x,0.),p),y=tangentAt(at,vec2(0.,px.y),p);
    vec3 n=normalize(cross(x,y));
    float unit=-p.z*px.y*2./uLens.y;
    if(max(abs(x.z),abs(y.z))>8.*unit || !(n.z>0.))return rgb;
    vec3 origin=p+n*max(-p.z*.0009,unit*.62);
    vec2 hit;
    float sun=dot(n,uLightDir);
    if(sun>.04) {
      float shade=screenHit(origin,uLightDir,-p.z*.071,11,hit);
      rgb*=1.-.4*smoothstep(.04,.48,sun)*shade;
    }
    float top=smoothstep(.68,.97,dot(n,uUp));
    if(uTrace==2 && top>.01){
      vec3 v=normalize(p);
      vec3 bounce=reflect(v,n);
      float amount=screenHit(origin,bounce,-p.z*.33,22,hit);
      float glancing=pow(max(0.,1.+dot(v,n)),3.);
      vec3 reflected=min(textureLod(tDiffuse,hit,0.).rgb,vec3(2.));
      rgb=mix(rgb,reflected,(.12+.33*glancing)*amount*top);
    }
    return rgb;
  }
`;
