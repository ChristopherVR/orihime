import * as THREE from 'three';
import tones from './pigments.json' with {type:'json'};

/** Head, shut lids, six independent lip drawings, eye masks and irises. */
export const FACE_ROWS=28+10+8*2+6+6;
export type Dye = keyof typeof tones;
// Each palette runs from the contact ink to the lightest sweep on the crown.
// The editable Blender files use the same swatches to paint their grooms.
const ink = new Map<Dye,THREE.Color[]>();
export function inks(id:Dye) {
  if (!ink.has(id)) ink.set(id,tones[id].map(c=>new THREE.Color(c)));
  return ink.get(id)!;
}

/** Fine pigment at the display scale. Avoid blue noise in dim shadows. */
export const TOOTH = /* glsl */ `
  float tooth() {
    vec2 p=floor(gl_FragCoord.xy);
    return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;
  }
  vec3 paper(vec3 c) {
    return c + (min(c,vec3(.63))*.099+vec3(.00117))*tooth();
  }
`;

/** Three inks for a uniform. Dark folds are painted on the cloth in
 * Blender. A single hard light crosses those planes, with highlights
 * confined to the hardware and an accent at the windward contour. */
export const COSTUME = /* glsl */ `
  vec3 paintCostume(vec3 pigment,vec3 lighting,vec3 n,vec3 eye,vec3 key,float gloss) {
    float edge=1.-max(0.,dot(n,eye));
    float width=min(.084,.24*fwidth(n.x)+.24*fwidth(n.y))+.001;
    float bright=dot(n,normalize(key+vec3(.13,.01,.32)));
    float shadow=1.-smoothstep(.065-width,.065+width,bright);
    vec3 bounce=clamp(lighting/max(pigment,vec3(.019)),vec3(.07),vec3(1.82));
    float ivory=smoothstep(.39,.58,pigment.b)*smoothstep(.35,.67,pigment.r)
      * (1.-smoothstep(-.055,.002,pigment.b-pigment.g));
    float metal=smoothstep(.32,.74,gloss)*(1.-step(1.5,gloss));
    vec3 paint=mix(pigment,vec3(.835,.598,.421),ivory*.61);
    vec3 fold=paint*mix(vec3(.29,.17,.245),vec3(.28,.27,.36),ivory);
    vec3 value=mix(paint,fold,shadow);
    value*=mix(vec3(1.),bounce,.16+.13*(1.-shadow));
    float glint=dot(normalize(eye+key),n);
    float cut=smoothstep(.968-width*.18,.976+width*.18,glint);
    float amber=smoothstep(.25,.72,pigment.r)*smoothstep(.05,.27,pigment.g-pigment.b);
    float raised=smoothstep(.28,.77,n.y);
    value+=metal*mix(vec3(.112,.128,.17),vec3(.318,.18,.066),amber)*raised;
    value*=1.-.22*amber*(1.-raised);
    value+=metal*cut*mix(vec3(.476,.55,.61),vec3(.89,.78,.43),amber);
    float frost=smoothstep(.64,.72,edge)*smoothstep(.36,.79,abs(n.x))*smoothstep(-.46,.24,n.y);
    float ink=smoothstep(.71,.81,edge)*(1.-frost)*.77;
    value=mix(value,vec3(.009,.003,.006),ink);
    value+=frost*uRim*vec3(.22,.63,.87);
    if (gloss<-.5) {
      value=pigment*(.87+.13*bounce);
      value+=uRim*frost*vec3(.053,.135,.19);
    }
    return paper(value);
  }
`;

export const HAIR_PAINT = /* glsl */ `
  uniform vec3 uInk[5];
  uniform float uBeard;

  // Regard the head as a single light receiver. The twist of a lock
  // determines the path of the brush, never a row of shiny tubes.
  vec3 paintHair(vec3 p, vec3 head, vec3 n, vec3 eye) {
    vec3 pigment = vFiber;
    float seed = pigment.g;
    float lock = step(.19,pigment.b);
    float curl = step(.49,pigment.b)-step(.62,pigment.b);
    float braid = step(.62,pigment.b)-step(.73,pigment.b);
    float fine = step(.73,pigment.b);
    vec2 path = vPath;
    float t = path.y;
    float u = path.x;
    float grow = smoothstep(.04,.36,t)*(1.-smoothstep(.84,.99,t));
    float ridge = abs(u-.5)*2.;
    float width = min(.15,fwidth(u));
    float crown = smoothstep(-3.,13.,p.y);
    float plane = .55*head.z+.66*head.y-.125*head.x;
    float dry = min(1.,width*5.);
    float shoulder = (1.-softStep(.71, ridge-.11*sin(t*5. + seed*18.))) * grow;
    float paint = softStep(.398,plane + .27*(pigment.r-.61)-.08*ridge+.051*shoulder);
    float laid = softStep(.38,pigment.r)*lock;
    float shade = softStep(.378, n.y*.49+.3*n.z+.54*head.y+.2*head.z-.19*head.x);
    float flow = u+.11*sin(t*3.8+seed*4.)+.14*t;
    float seam = (1.-softStep(.024,abs(flow-(.28+.4*seed)))) * grow;
    float strand = softStep(.77,ridge+(seed-.5)*.143);
    float edge = 1.-max(0.,dot(n,eye));
    float beard=uBeard*step(1.9,p.x)*(1.-smoothstep(-3.36,-1.72,p.y));
    float body = (.32+.68*laid)*(.41+.59*crown);
    vec3 result=mix(uInk[0],uInk[1],(.63+.37*paint)*(.62+.38*body));
    float base=mix(.05,.93,paint)*(.24+.76*shade)*body;
    result=mix(result,uInk[2],base);
    float facet = softStep(.62,plane*.57+.31*shoulder+.14*shade+.1*seed);
    result=mix(result,uInk[3],facet*paint*body*(.21+.34*seed));
    result=mix(result,uInk[0],min(.97,(1.-laid)*.21+strand*.73*lock+.55*seam*lock));
    // Long, diagonally broken specular shapes. The thinner brush runs
    // alongside the main stroke before tapering out at both ends.
    float slope = p.y*.088+p.z*.013+.029*head.x+.133*(u-.5);
    float cut = abs(fract(flow*3.74+seed*3.81)-.5);
    float bristle = abs(fract(u*9.31+seed*4.14+t*.71)-.5);
    float band = abs(slope-1.099+.113*(seed-.43));
    float broad = 1.-softStep(.135,band+.117*cut+.04*bristle+.092*strand);
    float ribbon = 1.-softStep(.267,band+.75*abs(flow-.31-.33*seed)+.18*bristle);
    float light = max(broad*.92,ribbon*.42)*laid*shade*(.42+.58*seed);
    float dash = 1.-softStep(.041,abs(flow-.46-.16*seed)+.142*abs(t-.48));
    light += .078*dash*crown*body*(1.-strand);
    // Juno's tight coils take little comma-shaped glints instead of
    // the larger reflection spanning the brushed hair on the officers.
    float inkWell = softStep(.19, n.z+.21*n.y);
    float sweep = abs(flow-.51-.14*sin(t*3.6+seed*9.7));
    float lip = (1.-softStep(.203,sweep+.314*abs(t-.36)+.19*cut))*softStep(.28,n.y);
    float fleck = (1.-softStep(.201,abs(t-.34-.15*seed)+.43*sweep+.121*bristle))*softStep(.21,n.y);
    result=mix(result,mix(uInk[0],uInk[2],(.26+.74*shade)*inkWell*body),curl);
    light=mix(light,(.16*lip+.46*fleck)*body*inkWell,curl);
    // Catch a warm stroke on each crossover in the Dutch braid.
    float crossing = abs(t-.43-.113*(u-.32)-.064*(seed-.3));
    float plait = softStep(.33,n.y+.31*n.z+.43*head.y+.26*(.6-ridge)-.41*crossing);
    float raised = (1.-softStep(.44,ridge+.22*bristle+.38*crossing));
    vec3 copper = mix(uInk[1],uInk[2],.2+.58*plait+.2*raised);
    copper=mix(copper,uInk[3],plait*max(.17,raised)*.59);
    copper=mix(copper,uInk[0],min(.78,.52*strand+.36*seam));
    result=mix(result,copper,braid);
    light=mix(light,(1.-softStep(.119,crossing+.067*cut+.053*bristle))*(.13+.49*raised)*plait,braid);
    // Keep a white or silver beard out of the deep shadow used for a nape.
    float silver=softStep(.41,n.y*.42+.48*head.z+n.x*.12+.34*pigment.r);
    vec3 whiskers=mix(uInk[1],uInk[2],silver*(.37+.43*laid+.2*seed));
    float silverTip=1.-softStep(.23,abs(flow-.5)+.49*abs(t-.26)+.21*cut);
    whiskers=mix(whiskers,uInk[3],silverTip*.77*laid);
    whiskers=mix(whiskers,uInk[0],min(.85,.37*seam+.61*strand+.26*(1.-laid)));
    result=mix(result,whiskers,beard);
    light*=.39+.61*softStep(.33,abs(seed-.38)+.34*t+.13*head.x);
    result=mix(result,uInk[4],light*(1.-.49*dry)*smoothstep(-.19,.32,head.z));
    // Broken brush marks follow the lock. The length changes with the
    // seed, so these read as separate, tapered pen strokes in close-up.
    float point=abs(t-.46-.23*(seed-.5));
    float scratch=abs(u-(.32+.27*seed)+.037*sin(6.*t+seed*2.));
    float brush=1.-softStep(.027,scratch+.076*point+.118*point*point);
    float cusp = abs(u-(.21+.58*seed)-.16*t*(1.-t));
    float pull=1.-softStep(.02,cusp+.041*abs(t-.28));
    float strokeInk=lock*(1.-curl)*grow*(1.-dry);
    result=mix(result,uInk[0],pull*strokeInk*.39);
    result=mix(result,uInk[4],brush*strokeInk*laid*(.09+.22*shade)*step(.23,seed));
    // Copper catches a return along the free ends, while the inset at
    // the ear and the recessed side of the braid stay in the shadow ink.
    float red=step(.28,uInk[2].r)*(1.-step(.16,uInk[2].g));
    float warmEdge=softStep(.36,.56*head.x+.14*n.x+.37*head.z+.21*seed+.19*grow);
    float copperTip=red*lock*max(warmEdge,.52*smoothstep(-.42,.77,head.x))*(1.-.73*strand)*(.54+.46*laid);
    result=mix(result,uInk[3],copperTip*(.17+.21*max(0.,-head.y)));
    result=mix(result,uInk[4],red*braid*(.068+.11*seed)*raised*plait);
    // Bright backlit tips gather into one broken wedge on the windward
    // silhouette. Interior hairs never acquire a cyan outline.
    float outside=1.-smoothstep(.066,.525,dot(head,eye));
    float side=smoothstep(.168,.62,-head.x+.37*head.y);
    float wind = side*outside*smoothstep(-17.,-1.,p.y);
    float rim=softStep(.66,edge*.74-n.x*.46+.23*n.y);
    float blade=1.-softStep(.084,abs(flow-.51)+.15*abs(t-.41));
    float stroke = max(softStep(.61,ridge),blade*.77);
    float arc=1.-softStep(.17,abs(u-.43-.23*sin(t*3.7))+.26*abs(t-.537));
    float wick=step(.35,seed)*max(.25,fine+.72*arc+.57*stroke);
    float glow=wind*mix(.022,1.,rim)*(.108+.86*stroke+.83*fine)*(1.-curl*.157);
    glow+=wind*wick*(.33+.22*curl)*softStep(.07,n.y-n.x*.53);
    // On a large sweep, paint a tapered mass of blue across the planes
    // facing the window. A thin dark line remains under each overhang.
    float slip = abs(u-(.38+.28*t+.118*sin(5.43*t+seed*6.)));
    float ribbonTip = max(.0,1.-softStep(.24,slip+.38*abs(t-.48)+.27*cut));
    float fang = softStep(.31,n.y*.64-.85*n.x+.17*head.y-.25*strand+.31*ribbonTip);
    float rake = max(fang,softStep(.74,t+seed*.22)*(.23+blade*.65));
    float sweepBlue = smoothstep(.1,.63,wind)*rake*(.56+.44*laid)*(.31+.74*stroke+.32*grow);
    float accent=outside*max(0.,head.x)*rim*.053;
    vec3 sky=mix(uRim*vec3(.32,.80,1.24), vec3(1.46,.589,.089),uDawn);
    vec3 bounce=mix(uRim*vec3(.25,.84,1.28),vec3(.79,.177,.038),uDawn);
    result+=sky*(glow*(.69+.37*seed)+wind*fine*.46+accent);
    result+=bounce*sweepBlue*(.494-.27*curl);
    // Low sun through the loose tips behind the bare ear.
    float tipLight = smoothstep(6.,24.,-p.x)*smoothstep(6.,15.,-p.z)*step(.115,pigment.b);
    result+=uDawn*tipLight*vec3(.57,.033,.048)*(.073+.65*shoulder+.42*blade+.79*fine);
    // The long train of the Weaver takes up the blue of the signal.
    float train=smoothstep(22.,52.,-p.y)*smoothstep(.48,.73,uInk[2].b);
    result=mix(result,result*vec3(.32,.57,1.06)+vec3(.015,.063,.146),train);
    return result;
  }
`;
