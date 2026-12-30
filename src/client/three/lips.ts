import type { Mouth } from '../visemes.ts';
import { tinge, warm } from './toon.ts';
import type { Feel, HeadLook } from './heads.ts';

type Pen=CanvasRenderingContext2D;
// Half width and distance between the lips in head coordinates.
const positions: readonly (readonly [number,number])[]=[
  [3.88,0], [3.59,1.04], [3.23,2.28], [2.63,1.97], [1.76,1.34], [3.5,.42]
];

/** A single line of action runs through the two corners of the mouth.
 * Keep the upper lip and philtrum in place as the lower jaw opens. Paint
 * the crease beneath it as a separate, tapered stroke at its actual depth. */
export function lips(c:Pen, l:HeadLook, soft:boolean, feel:Feel, shape:Mouth, smile:number, aperture:number) {
  const captain=l.style==='bun', pilot=l.gear==='harness';
  const paint=soft && !captain, round=shape===3 || shape===4;
  const warmVoice=feel==='warm', loud=feel==='shout';
  const [half,gap]=positions[shape]!;
  const lift=warmVoice ? (captain?.71:.96)
    : feel==='calm' ? Math.min(.71,smile*(pilot?1.51:1.23))
    : feel==='sad' ? -.43 : loud?-.34 : feel==='stern' ? (captain?.037:-.148) : -.141;
  const w=half*(pilot || l.gear==='satchel' ? 1.073 : captain?.985:1)*(round?1:shape===0?1:warmVoice?1.062:1);
  const h=gap*aperture*(warmVoice&&shape===2?1.44:captain?.95:1);
  const y=pilot ? 9.15 : captain ? 9.38 : 9.52;
  const high=y-(shape===0 ? 0: round?.16*h : .114*h);
  const corner=round ? high+.409*h : y-lift*(shape?.58:1)+(shape===0?0:.183*h);
  const left=corner+.075, right=corner-(pilot?.13:.043);
  const red=pilot?'#903b42':'#d85b56';
  const stroke=pilot?'#291023':captain?'#2a1016':'#30111c';
  const fill=(color:string,d:()=>void,alpha=1)=>{
    c.save(); c.fillStyle=color; c.globalAlpha=alpha; c.beginPath(); d(); c.fill(); c.restore();
  };
  const line=(color:string,width:number,d:()=>void)=>{
    c.beginPath(); d(); c.lineWidth=width; c.strokeStyle=color; c.stroke();
  };
  const top=()=>{
    c.moveTo(-w,left);
    if(round) {
      c.bezierCurveTo(-w,high+.086*h,-.61*w,high,0,high);
      c.bezierCurveTo(.66*w,high,1.01*w,high+.081*h,w,right);
      return;
    }
    c.bezierCurveTo(-.64*w,high-.03,-.33*w,high-.068,-.09*w,high-.03);
    c.bezierCurveTo(.12*w,high+.006,.47*w,high-.11,w,right);
  };
  const bottom=()=>{
    const low=high+h;
    if(round){
      c.bezierCurveTo(.99*w,high+.755*h,.66*w,low,0,low);
      c.bezierCurveTo(-.69*w,low,-w,high+.71*h,-w,left);
      return;
    }
    c.bezierCurveTo(.71*w,low-.024*h,.43*w,low,.04*w,low);
    c.bezierCurveTo(-.46*w,low,-.73*w,low-.037*h,-w,left);
  };
  const seam=()=>{top();bottom();};
  c.save();
  c.lineCap=c.lineJoin='round';
  if(paint){
    // Rouge ends just inside the corners, leaving the ink continuous.
    fill(tinge(red,-.23),()=>{
      top();
      c.quadraticCurveTo(.57*w,high-.34,.14*w,high-.46);
      c.quadraticCurveTo(-.28*w,high-.74,-w,left);
    });
    fill(red,()=>{
      top();
      c.bezierCurveTo(.54*w,high+h+1.23,-.48*w,high+h+1.24,-w,left);
    },.84);
  } else if (!round) {
    fill(tinge(warm(l.skin,.46),-.17),()=>{
      top(); c.quadraticCurveTo(.14*w,high-.47,-w,left);
    },captain?.44:.49);
  }
  if(shape!==0){
    fill('#4b1521',seam);
    c.save();
    c.beginPath(); seam(); c.clip();
    // Teeth follow the maxilla. The tongue only rises into the opening
    // on vowels, keeping an F or S distinct from a small open mouth.
    const teeth=shape===5 ? .68*h : Math.min(.59,h*(round?.152:.362));
    fill('#fff0d9',()=>{
      c.moveTo(-w,high-1.36); c.lineTo(w,high-1.36);
      c.lineTo(w*.88,right+.031);
      c.bezierCurveTo(w*.57,high+teeth*.94,w*.27,high+teeth,0,high+teeth);
      c.bezierCurveTo(-w*.33,high+teeth,-w*.56,high+teeth,-w*.91,left+.018);
    });
    if(shape!==5)fill('#b14d52',()=>{
      c.moveTo(-w*.84,high+h*1.14);
      c.quadraticCurveTo(w*.23,high+h*.27,w*.79,high+h*1.04);
      c.lineTo(0,high+h*1.43);
    });
    if(loud && shape===2)fill('#f1d3cb',()=>{
      c.moveTo(-.7*w,high+h);
      c.quadraticCurveTo(w*.07,high+.815*h,.72*w,high+h);
      c.lineTo(0,high+h*1.29);
    });
    c.restore();
    line(stroke,shape===5?.119:.15,seam);
  } else if(warmVoice && (pilot || l.gear==='tools')) {
    fill('#ffe7d7',()=>{
      top(); c.quadraticCurveTo(0,high+1.36,-w,left);
    });
  }
  // A tapered pen stroke avoids the beads a round cap leaves at either end.
  if(!round) fill(stroke,()=>{
    top();
    c.bezierCurveTo(.62*w,high-.16,.07*w,high-.24,-.13*w,high-.207);
    c.bezierCurveTo(-.48*w,high-.22,-.83*w,left-.21,-w-.07,left-.026);
  });
  line(stroke,shape===5?.101:captain?.131:.142,top);
  if(shape===0 || shape===1 || shape===5) for(const s of [-1,1]){
    const z=s===1?right:left;
    fill(stroke,()=>{
      c.moveTo(s*(w-.47),z+.028);
      c.quadraticCurveTo(s*(w+.04),z-.266,s*(w+.18),z-.1);
      c.quadraticCurveTo(s*w,z+.083,s*(w-.47),z+.028);
    });
  }
  if(soft && h<1.24)line('#ffe7c8',.093,()=>{
    c.moveTo(-.89,high+h+.53);c.lineTo(-.27,high+h+.567);
  });
  const under=high+h+(captain?1.41:paint?1.84:1.52);
  const width=(captain?1.57:1.79)*(round?.78:1);
  fill(tinge(warm(l.skin,.28),captain?-.25:-.303),()=>{
    c.moveTo(-width,under+.117);
    c.quadraticCurveTo(.1,under+.05,width,under-.1);
    c.bezierCurveTo(.825*width,under+.286,.27*width,under+(captain?.772:.957),-width,under+.117);
  },captain?.84:1);
  c.restore();
}
