import * as THREE from 'three';
import type { Mouth } from '../visemes.ts';
import { FACE_ROWS, HAIR_PAINT, inks, TOOTH, type Dye } from './illustration.ts';
import { company, kin, officers } from './models.ts';
import { cel, rimLight, type Skin } from './toon.ts';
import type { HeadLook, Mood } from './heads.ts';

const names = { sash: 'kaito', tools: 'mira', harness: 'juno', satchel: 'reyes' } as const;

// Keep the two surfaces of the hairline together in the wind. The crown
// stays put. Only the tips and unbound wisps lift off the shoulders.
const wind = (warden:boolean)=> /* glsl */ `
  uniform vec2 uSway;
  vec3 breeze(vec3 p, vec2 path, vec3 ink) {
    float tip = smoothstep(.28, 1., path.y) * smoothstep(.1, .35, ink.b);
    float k = tip * (.19 + .67 * smoothstep(-3., 15., -p.y));
    ${warden?`
    // Vane's part runs *across* her forehead. Lift and slide it along
    // the skin instead of blowing it back through the face. Locks off
    // the temple stream over the ear. The free nape can travel further.
    float face=smoothstep(5.,14.,p.x)*(1.-smoothstep(9.,16.,abs(p.z)));
    float lift=abs(uSway.x);
    float gust=lift/(5.+lift);
    float sweep=uSway.y/(1.+abs(uSway.y)*.42);
    float side=smoothstep(3.,14.,abs(p.z)) * sign(p.z);
    vec3 loose=vec3(-uSway.x/(1.+lift*.103), 3.74*gust, sweep+side*3.87*gust);
    vec3 fringe=vec3(.81*gust,2.1*gust,.61*sweep+2.73*gust*smoothstep(.18,6.8,p.z));
    return k * mix(loose,fringe,face);
    `:`return k * vec3(-uSway.x, abs(uSway.x)*.34, uSway.y*(1.+.28*sin(p.x*.48+p.y*.22)));`}
  }
`;
const CURVE = /* glsl */ `
  varying vec3 vAt;
  varying vec3 vContour;
  varying vec2 vPath;
  varying vec3 vFiber;
`;
const BASE = /* glsl */ `
  ${TOOTH}
  uniform vec4 uAct;
  uniform vec2 uGaze;
  uniform vec3 uTear;
  uniform float uNight;
  uniform float uDawn;
  vec3 winter(vec3 paint,vec3 n){
    // Keep a little daylight in the eyes as the lamp swings past.
    float far=dot(n,normalize(vec3(.81,.34,.16)));
    float edge=smoothstep(.28,.41,far);
    float fall=smoothstep(-7.,2.,vAt.y-vAt.z*.31-.26*vAt.x);
    float shadow=.58+.32*fall-.51*edge;
    vec3 cold=paint*mix(vec3(.67,.716,.93),vec3(.093,.174,.451),shadow);
    return mix(paint,cold+.035*vec3(.082,.176,.674),uNight);
  }
  uniform vec3 uFlash;
  uniform vec3 uRim;
  float softStep(float center, float at) {
    float d = min(.06, fwidth(at)*.68) + .003;
    return smoothstep(center-d, center+d, at);
  }
`;
// Face UVs travel with the skin, including the squint and jaw shapes.
// The meniscus collects under the lower lash before the droplet runs.
const TEAR=/* glsl */ `
  if (uTear.x>.001 && front>.01 && p.x>2. && p.y>-.6) {
    float amount=uTear.x;
    float height=1.28+12.45*uTear.y;
    // At the outer corner the lower lash curves upwards. Attach the head
    // of the trail there before letting gravity draw it down the cheek.
    float path=5.95+.49*sin((p.y-.7)*.38)-.151*p.y+uTear.z;
    float rim=abs(p.y-.83+.223*(p.x-5.4)+.098*(p.x-5.4)*(p.x-5.4));
    float lip=(1.-softStep(.135,rim))*(1.-smoothstep(1.,2.08,abs(p.x-5.57-uTear.z*.65)));
    // A bead leaving the outer lash follows the steeper side of the cheek.
    float outer=smoothstep(.5,3.,uTear.z);
    float drop=p.y-height;
    float taper=1.42+outer*(.64+.83*smoothstep(0.,.64,-drop));
    vec2 bead=vec2((p.x-path)*taper,drop);
    float r=length(bead);
    float aa=clamp(fwidth(r)*.67,.012,.19);
    float cap=(.665-.061*outer)*amount;
    float lens=1.-smoothstep(cap-aa,cap+aa,r);
    float tail=smoothstep(.72,1.49,p.y+.48*uTear.z)*(1.-smoothstep(height-.16,height+.21,p.y));
    float trace=(1.-softStep(.154,abs(p.x-path)))*tail;
    float ray=(1.-softStep(.066,abs(p.x-path+.105)))*tail;
    float glint=1.-softStep(.167,length(bead-vec2(-.193,-.19)));
    float high=1.-softStep(.094,abs(r-.47));
    glint+=outer*(1.-softStep(.141,length(bead-vec2(.056,.186))));
    vec3 ice=paint*vec3(.62,.81,.99)+vec3(.035,.045,.13);
    vec3 ember=paint*vec3(.81,.38,.16)+vec3(.341,.083,.019);
    paint=mix(paint,mix(ice,ember,uDawn),amount*front*max(trace*.39,lens));
    paint+=mix(vec3(.77,1.,1.13),vec3(1.92,.63,.084),uDawn)*front*amount*(.36*lip+(.157+.09*cos(p.y*1.43))*ray+1.06*lens*glint+
      .69*high*lens*smoothstep(-.13,.36,bead.y));
  }
`;

const porcelain = (warden:boolean, child:boolean)=>/* glsl */ `
  vec3 eye = normalize(vViewPosition);
  float edge = 1. - saturate(dot(normal, eye));
  vec3 paint = diffuseColor.rgb;
  // Leave the plane through the eyes bright. Concentrate shadows on
  // the far side of the bridge, under the chin and beneath the fringe.
  float plane = smoothstep(1., 10., vAt.x);
  vec2 center = vec2(abs(vAt.z)-7.,vAt.y+3.82);
  float cheek = exp(-dot(center, center*vec2(.1,.24)));
  float jaw = softStep(.01, -12.7 - vAt.y - (vAt.x-5.)*.86 - normal.y*1.15);
  float hair = smoothstep(3., 10., vAt.y);
  float contour = 1.-softStep(1.17, vAt.x - vAt.y*.18);
  float shadow = max(contour*.21, jaw*${child?'.52':'.915'});
  paint *= mix(vec3(1.),vec3(.44,.29,.32),shadow);
  paint *= vec3(.99,.941,.922) * (1.+cheek*.087-hair*.18);
  paint *= mix(vec3(1.),vec3(1.069,.946,.908),cheek);
  // Warm bounce on the cheek, narrow cool return under the far ear.
  paint *= mix(vec3(.86,.73,.74), vec3(1.), .52+.48*softStep(-.38,normal.x+normal.z*.53));
  paint += vec3(.007,.011,.019) * smoothstep(-3.,-1.,-abs(vAt.y+9.))*(1.-plane);
  float ear = vFiber.b;
  vec3 fold = mix(vec3(.397,.206,.216), vec3(1.), smoothstep(.41,.9,vFiber.r));
  fold *= mix(vec3(1.),vec3(.31,.16,.17),softStep(.301,vFiber.g));
  paint = mix(paint,diffuseColor.rgb*fold,ear);
  float dusk = 1.-softStep(.22, dot(normal, normalize(vec3(.8,.43,.37))));
  float temple = softStep(.62,-normal.x)*smoothstep(4.,11.,-vAt.z);
  paint *= 1.-min(1., dusk * temple)*vec3(.34,.51,.42);
  float nose = smoothstep(1.,5.,-vAt.y) * (1.-smoothstep(5.5,7.3,-vAt.y));
  float under = nose * (1.-softStep(.08,normal.y+.33)) * smoothstep(13.1,15.7,vAt.x);
  paint *= 1.-under*${child?'vec3(.11,.22,.19)':'vec3(.23,.43,.41)'};
  vec3 reflected = clamp(outgoingLight/max(diffuseColor.rgb,vec3(.015)),vec3(.08),vec3(1.56));
  vec3 lit = mix(vec3(1.), reflected, .32 - plane*.18);
  vec2 coord = vMapUv;
  float around = smoothstep(0.,3.,-vAt.y) * (1.-smoothstep(7.,8.,-vAt.y));
  coord.x += around*exp(-.034*vAt.z*vAt.z)*(.012+vAt.z*.003);
  // UV origins match expressionSheet. Derivatives from the uncut face
  // keep the seam between inserts out of the mip chain at oblique angles.
  vec2 p = (vec2(coord.x,1.-coord.y) - vec2(.5,.4)) * 28.;
  vec2 uv = vec2(p.x+14.,clamp(p.y+11.2,.25,27.72));
  vec2 delta = vec2(1./28.,-1./${FACE_ROWS}.);
  vec2 dx = dFdx(p)*delta, dy = dFdy(p)*delta;
  if (uAct.x>.5 && p.y > -5.55 && p.y < 3.5) uv.y = p.y + 34.;
  vec4 stroke = textureGrad(map, vec2(0.,1.) + uv*delta, dx, dy);
  float front = smoothstep(3.,7.,vAt.x)*(1.-ear);
  if (uAct.x<.5 && p.y>-2.72 && p.y<2.35 && abs(p.x)<10.) {
    vec2 eye = p + vec2(14.,57.2);
    float mask = textureGrad(map,vec2(0.,1.)+eye*delta,dx,dy).a;
    vec2 path = eye + vec2(-uGaze.x,6.+uGaze.y);
    path.y = clamp(path.y,60.28,65.7);
    vec4 pupil = textureGrad(map,vec2(0.,1.)+path*delta,dx,dy);
    paint = mix(paint,pupil.rgb,pupil.a*front*mask);
  }
  paint = mix(paint, stroke.rgb, stroke.a*front);
  if (abs(p.x)<4.63 && p.y>7.58 && p.y<15.42) {
    vec2 tile = vec2(mod(uAct.w,3.)+.5,floor(uAct.w/3.));
    vec2 mouth = vec2(p.x,p.y+30.5)+tile*vec2(28./3.,8.);
    vec4 lip = textureGrad(map,vec2(0.,1.)+mouth*delta,dx,dy);
    paint = mix(paint,lip.rgb,lip.a*front);
  }
  // At a grazing angle the painted lip seam becomes subpixel. Give its
  // near corner the minimum width of a pen nib so a closed mouth stays legible.
  float profile=1.-smoothstep(.1,.45,abs(normalize(vContour).z));
  float seal=1.-softStep(.126+profile*.061,abs(p.y-9.554+.085*abs(p.x)));
  float corner=smoothstep(.36,1.74,abs(p.x))*(1.-smoothstep(1.72,3.21,abs(p.x)));
  ${child?'':'if(uAct.y<=0.)paint=mix(paint,vec3(.045,.006,.008),profile*seal*corner*front*.78);'}
  ${warden?TEAR:''}
  // Ink gathers under the chin and on the underside of the ear. A little
  // cool light from the starfield returns on the far contour.
  float lower = softStep(.21, -normal.y)*smoothstep(3.,9.,-vAt.y);
  float jawline=smoothstep(5.,11.,-vAt.y)*softStep(.61, edge-.14*normal.y);
  float strokeEdge = max(softStep(.57, edge)*max(lower,ear*.64),jawline*${child?'.35':'1.'});
  float highlight = softStep(.874,edge) * smoothstep(.37,.86,abs(normal.x)) * smoothstep(-.62,-.12,normal.y);
  float tint = .955 + .047*dot(normal,normalize(vec3(.27,.23,1.)));
  paint *= (1. - .74*strokeEdge - .115*ear);
  vec3 cheekLight = uRim * highlight*.26;
  if (uDawn>0.) {
    // The light comes from the left edge of frame. Keep a sharp strip of
    // reflected gold on the jaw and a cooler, unlit temple on the near side.
    float stripe = softStep(.672,edge-.127*normal.x)*smoothstep(.31,.77,-normal.x);
    float beam = smoothstep(.29,.86,edge)*max(0.,-normal.x);
    float brow=smoothstep(1.13,2.73,abs(p.y+.29))+.036;
    cheekLight = mix(cheekLight,vec3(1.,.501,.089)*(.73*stripe+.24*beam)*brow,uDawn);
    paint *= mix(vec3(1.),vec3(1.09,.847,.674),uDawn);
  }
  outgoingLight = paper(winter(paint * lit * tint,normal)) + uFlash + cheekLight;
  #include <opaque_fragment>
`;

const BRUSH = /* glsl */ `
  vec3 dye = paintHair(vAt, normalize(vContour), normal, normalize(vViewPosition));
  float exposure = dot(outgoingLight/max(diffuseColor.rgb,vec3(.012)),vec3(.24,.65,.11));
  outgoingLight = paper(winter(dye*(.76+clamp(exposure,.12,1.2)*.18),normal)) + uFlash;
  #include <opaque_fragment>
`;
function surface(skin: Skin, color: THREE.Color, map: THREE.Texture | null, act: THREE.Vector4, gaze: THREE.Vector2, tear:THREE.Vector3, dawn:{value:number}, id: Dye) {
  const hair = !map;
  const palette = hair ? inks(id) : undefined;
  const mat = new THREE.MeshToonMaterial({ color, gradientMap: cel, vertexColors: true, map });
  const child=id==='sister'||id==='brother';
  const warden=id==='tessaly'||child;
  mat.customProgramCacheKey = () => hair ? warden ? 'warden-hair' : 'brush-hair' : child?'child':warden?'warden':'complexion';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uDawn:dawn, uNight:skin.night, uAct: { value: act }, uTear:{value:tear}, uGaze: { value: gaze }, uInk: {value: palette}, uBeard:{value:Number(id==='adeyemi')}, uFlash: skin.flash, uRim: rimLight, uSway: skin.sway });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + CURVE + wind(warden))
      .replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
        vAt = transformed;
        vContour = normalMatrix * (transformed - vec3(-2.,1.,0.));
        vPath=uv;
        vFiber=color.rgb;
        ${hair ? 'transformed+=breeze(position,uv,color.rgb);' : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + CURVE + BASE + (palette ? HAIR_PAINT : ''))
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', '')
      .replace('#include <opaque_fragment>', hair ? BRUSH : porcelain(warden,child));
  };
  return mat;
}

function outline(skin: Skin, hair: boolean, warden:boolean) {
  const ink = new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: hair ? '#100d1b' : '#391b21' });
  ink.customProgramCacheKey = () => hair ? warden ? 'warden-ink' : 'strand-ink' : 'chin-ink';
  ink.onBeforeCompile = (s) => {
    s.uniforms.uSway = skin.sway;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + wind(warden) + (hair ? 'attribute vec4 color;\n' : ''))
      .replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
        ${hair ? 'transformed += breeze(position,uv,color.rgb);' : ''}
        transformed += normal * ${hair ? 'mix(.061, .023,step(.74,color.b))' : '.129'};`);
  };
  return ink;
}

/** One instance per actor. Buffer geometry is shared, expressions are not. */
export function officerHead(parent: THREE.Group, skin: Skin, sculpt: NonNullable<HeadLook['gear'] | HeadLook['sculpt']>, map: THREE.Texture, helmet: boolean) {
  const playable = Object.hasOwn(names,sculpt);
  const id = Object.hasOwn(names,sculpt) ? names[sculpt as keyof typeof names] : sculpt as NonNullable<HeadLook['sculpt']>;
  const family = id==='sister'||id==='brother';
  const piece = playable ? officers : family ? kin : company;
  const act = new THREE.Vector4();
  const gaze = new THREE.Vector2(),tear=new THREE.Vector3(),dawn={value:0};
  function place(hair: boolean) {
    const name = id + (!hair ? '_face' : helmet ? '_fringe' : '_hair');
    const { geometry, color, targets } = piece(name);
    const model = new THREE.Mesh(geometry, surface(skin, color, hair ? null : map, act, gaze, tear, dawn, id));
    model.name = name;
    model.castShadow = true;
    const ink = new THREE.Mesh(geometry, outline(skin, hair, family||id==='tessaly'));
    // Three reassigns numeric names when a new mesh shares this geometry.
    // Preserve the authored channels, with independent weights per actor.
    if (targets) ink.morphTargetDictionary = model.morphTargetDictionary = targets;
    ink.name = name + '_line';
    ink.morphTargetInfluences = model.morphTargetInfluences;
    skin.layers.push(model.material, ink.material);
    parent.add(model, ink);
    return model;
  }
  const face = place(false);
  const hair = playable || !helmet ? place(true) : undefined;
  const gust = hair?.morphTargetDictionary;
  if (hair && id==='tessaly' && (gust?.Lift===undefined || gust.Wake===undefined)) {
    throw new Error('Vane lost the two updraft poses');
  }
  const index = face.morphTargetDictionary!;
  const weights = face.morphTargetInfluences!;
  for (const channel of ['Jaw','Round','Smile','Squint']) {
    if (index[channel] === undefined) throw new Error(id+' lost facial target '+channel);
  }
  return {
    face: face.material, gaze,tear,
    updraft(light:number, lift:number, wake:number) {
      dawn.value=light;
      if(hair && gust && id==='tessaly'){
        hair.morphTargetInfluences![gust.Lift!]=lift;
        hair.morphTargetInfluences![gust.Wake!]=wake;
      }
    },
    pose(mood: Mood, level?: number, blink = false, lip?: Mouth) {
      const talk = mood.endsWith('talk');
      const round = mood.endsWith('oh');
      const open = level ?? (talk ? .87 : round ? .46 : 0);
      const shut = blink || mood.endsWith('shut');
      act.set(Number(shut), talk || round ? open : 0, Number(round), lip ?? (round ? 3 : talk ? 2 : 0));
      weights[index.Jaw!] = Math.min(1, open) * (mood.startsWith('shout') ? 1 : .75);
      weights[index.Round!] = round ? (lip===4 ? .49 : .157+open*.237) : 0;
      weights[index.Smile!] = mood.startsWith('warm') ? id==='tessaly' ? .087 : .47 : 0;
      weights[index.Squint!] = shut ? .81 : mood.startsWith('stern') ? .29 : 0;
    },
  };
}
