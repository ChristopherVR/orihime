import { codesOf, label, type Device, type ActionId } from './bindings.ts';
import { symbols } from './actions.ts';

type Vector = SVGElement;
const svg = (parent:Vector | null, name:string, attrs:Record<string,string|number>={})=>{
  const e = document.createElementNS('http://www.w3.org/2000/svg',name);
  for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,String(v));
  parent?.append(e);
  return e;
};
const outline = (g:Vector,d:string,cls='case')=>svg(g,'path',{d,class:cls});
const rect = (g:Vector,x:number,y:number,width:number,height:number,rx=3)=>svg(g,'rect',{x,y,width,height,rx});
const ring = (g:Vector,cx:number,cy:number,r:number)=>svg(g,'circle',{cx,cy,r});
function caption(g:Vector,x:number,y:number,text:string,size=14) {
  svg(g,'text',{x,y,'font-size':size}).textContent=text;
}

/** Illustrated control surfaces. The cap comes from the physical code while
 * the lettering follows the same keyboard layout as the HUD. */
export function controller(device:Device, action:ActionId, active:string):Vector {
  const frame = svg(null,'svg',{'aria-hidden':'true',class:'control-drawing'});
  const pad = device.startsWith('pad');
  const highlights = new Set(device==='touch' ? [action] : codesOf(device,action));
  const shown = new Set<string>();
  const group = (code:string)=>{
    shown.add(code);
    return svg(frame,'g',{class:code===active ? 'primary' : highlights.has(code) ? 'alternate' : 'control', 'data-code':code});
  };
  const cap = (code:string,name:string,x:number,y:number,w=23,h=22)=>{
    const g=group(code);
    rect(g,x,y,w,h);
    caption(g,x+w/2,y+h/2,name,name.length>3 ? 11 : 14);
  };
  if (device==='touch') {
    frame.setAttribute('viewBox','0 0 310 150');
    rect(frame,3,3,304,144,18).setAttribute('class','case');
    rect(frame,8,8,294,134,14).setAttribute('class','glass');
    const moving = group('up');
    ring(moving,62,98,31);
    ring(moving,72,91,13);
    outline(moving,'M61 73l12 -4 -4 11M61 83l12 -14','direction');
    outline(frame,'M26 22h74M26 27h48M26 32h64','direction');
    const controls = [
      ['attack',267,112,18,symbols.sword],['shoot',280,76,13,symbols.shoot],['heavy',246,78,14,symbols.breaker],
      ['special',247,45,14,symbols.attack],['dodge',228,117,15,symbols.dodge],['parry',193,118,13,symbols.parry],
      ['thread',208,51,12,symbols.thread],['heal',208,84,12,symbols.heal],['interact',282,41,13,symbols.use],
    ] as const;
    for (const [code,x,y,rad,d] of controls) {
      const g=group(code);
      ring(g,x,y,rad);
      const icon=svg(g,'g',{ transform:`translate(${x} ${y}) scale(${rad/17}) translate(-12 -12)` });
      outline(icon,d,'control-symbol');
    }
    cap('bag','Gear',214,13,32,16);
    cap('menu','Menu',249,13,33,16);
    return frame;
  }
  if (pad) {
    frame.setAttribute('viewBox','0 0 384 171');
    const key=(n:number)=>device+':'+n;
    for (const i of [0,1]) {
      const x=i?251:88;
      cap(key(6+i),i?'RT':'LT',x,1,45,25);
      cap(key(4+i),i?'RB':'LB',x-6,29,57,19);
    }
    outline(frame,'M84 42Q63 50 53 106Q44 153 68 165Q86 174 111 137L129 114H255L273 137Q298 174 316 165Q340 153 331 106Q321 50 300 42L278 39L239 42H145L106 39Z');
    outline(frame,'M59 113Q70 139 97 127L118 115M325 113Q314 139 287 127L266 115M152 55h80','direction');
    cap(key(8),'◁',157,63,26,17);
    cap(key(9),'▷',201,63,26,17);
    for (const [i,x,y] of [[10,108,78],[11,232,104]] as const) {
      const g=group(key(i));
      ring(g,x,y,23);ring(g,x,y,17);
      caption(g,x,y,i===10?'L':'R',15);
    }
    ring(frame,276,77,34).setAttribute('class','glass');
    for (const [i,x,y] of [[0,276,97],[1,296,77],[2,256,77],[3,276,57]] as const) {
      const g = group(key(i));
      ring(g,x,y,11.6);
      caption(g,x,y,label(key(i)),15);
    }
    for (const [i,x,y,d] of [[12,150,89,'↑'],[13,150,121,'↓'],[14,134,105,'←'],[15,166,105,'→']] as const) {
      cap(key(i),d,x-7,y-7,14,14);
    }
    // The centre of the d-pad is a single fulcrum.
    rect(frame,144,99,12,12,1).setAttribute('class','glass');
  } else {
    const numberPad = active.startsWith('Numpad') || active.startsWith('Arrow');
    if (numberPad) {
      frame.setAttribute('viewBox','0 0 322 143');
      rect(frame,33,1,225,141,7).setAttribute('class','case');
      const arrows=['Up','Left','Down','Right'];
      arrows.forEach((a,i)=>cap('Arrow'+a,label('Arrow'+a),45+(i ? i-1 : 1)*26,i ? 112 : 86));
      const num=(code:string,name:string,x:number,y:number,w=1,h=1)=>cap('Numpad'+code,name,145+x*26,8+y*26,w*26-3,h*26-3);
      num('Lock','Num',0,0); num('Divide','/',1,0); num('Multiply','×',2,0); num('Subtract','−',3,0);
      for (let i=0;i<9;i++) num(String(i+1),String(i+1),i%3,3-Math.floor(i/3));
      num('Add','+',3,1,1,2);num('Enter','↵',3,3,1,2);
      num('0','0',0,4,2);num('Decimal','.',2,4);
    } else {
      frame.setAttribute('viewBox','0 0 494 148');
      rect(frame,2,5,391,138,8).setAttribute('class','case');
      const entry=(code:string,x:number,y:number,w=1,name=label(code))=>cap(code,name,11+x*25,13+y*25,w*25-3);
      const row=(letters:string,x:number,y:number)=>[...letters].forEach((letter,i)=>entry('Key'+letter,x+i,y));
      entry('Backquote',0,0);
      for (let i=1;i<=10;i++) entry('Digit'+(i%10),i,0);
      entry('Minus',11,0); entry('Equal',12,0); entry('Backspace',13,0,2,'⌫');
      entry('Tab',0,1,1.5);row('QWERTYUIOP',1.5,1);
      entry('BracketLeft',11.5,1);entry('BracketRight',12.5,1);entry('Backslash',13.5,1,1.5);
      entry('CapsLock',0,2,1.75,'Caps'); row('ASDFGHJKL',1.75,2);
      entry('Semicolon',10.75,2);entry('Quote',11.75,2);entry('Enter',12.75,2,2.25,'↵');
      entry('ShiftLeft',0,3,2.25);row('ZXCVBNM',2.25,3);
      entry('Comma',9.25,3);entry('Period',10.25,3);entry('Slash',11.25,3);
      entry('ShiftRight',12.25,3,2.75,'Shift');
      entry('ControlLeft',0,4,1.25,'Ctrl');entry('MetaLeft',1.25,4,1.25,'◇');entry('AltLeft',2.5,4,1.25,'Alt');
      entry('Space',3.75,4,6.25,'Space'); entry('AltRight',10,4,1.25,'Alt');
      entry('MetaRight',11.25,4,1.25,'◇');entry('ContextMenu',12.5,4,1.25,'▤');entry('ControlRight',13.75,4,1.25,'Ctrl');
      outline(frame,'M411 58Q411 13 449 13Q487 13 487 58V96Q487 136 449 136Q411 136 411 96Z');
      outline(group('Mouse0'),'M415 60Q415 18 447 17V33Q439 35 439 46V60Z','button-cap');
      outline(group('Mouse2'),'M483 60Q483 18 451 17V33Q459 35 459 46V60Z','button-cap');
      rect(group('Mouse1'),443,37,12,23,6);
      rect(group('Mouse3'),407,71,7,15); rect(group('Mouse4'),407,90,7,15);
      outline(frame,'M449 82l3 8 6 3-6 3-3 8-3-8-6-3 6-3Z','direction');
    }
  }
  // Non-standard keys, including function keys, may sit outside the drawing.
  if (!shown.has(active)) {
    frame.setAttribute('viewBox','0 0 392 141');
    frame.replaceChildren();
    cap(active,label(active),94,22,204,97);
  }
  return frame;
}
