import { terminal, TRANSFER_TICKS, reliefCells } from '../sim/relief.ts';
import { SIGNALS, WINCH, onAir, rescuedCount } from '../sim/rescue.ts';
import { TICK_RATE, type Player } from '../sim/types.ts';
import { STAGES } from '../sim/stages.ts';
import { el, glyph } from './dom.ts';
import type { View } from './session.ts';
import { video } from './video.ts';

type Project = (x:number, y:number, height?:number) => { x:number; y:number; seen:boolean };
const put = (node: HTMLElement, text: string) => { if (node.textContent !== text) node.textContent = text; };
const life = () => glyph('M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20 M12 7v10M7 12h10');

function tag() {
  const label = el('b'), clock = el('span'), arrow = el('i');
  const root = el('div', 'life-sign', '', life(), label, clock, arrow);
  root.hidden = true;
  return { root, label, clock, arrow };
}

/** A marker follows the capsule until it crosses the safe frame. From
 * there the arrow uses world directions, even if it goes behind the lens. */
export class Signals {
  readonly tally = el('div', 'lifeboats', '', life(), el('span'));
  private readonly marks = [tag(), tag()];
  private readonly port = tag();
  constructor(host: HTMLElement) {
    this.port.root.classList.add('transfer-station');
    this.port.root.firstElementChild!.replaceWith(glyph('M13 2L5 14H11L10 22L19 10H13Z'));
    host.append(this.port.root,...this.marks.map(t => t.root));
    this.tally.hidden = true;
  }

  update(view:View, me:Player | undefined, project:Project, touch:boolean) {
    const { stage, sortie } = view;
    const { signals, calls } = sortie;
    const hidden = !me || stage === 'orihime' || view.wipe > 0;
    this.tally.hidden = hidden || !calls.some(c => c.left !== undefined);
    if (!this.tally.hidden) {
      const count = rescuedCount(signals);
      this.tally.classList.toggle('saved',count===2);
      put(this.tally.lastElementChild as HTMLElement, count + '/2 rescued');
    }
    const w = innerWidth, h = innerHeight;
    const compact = w < 650 || h < 550;
    const space = STAGES[stage].mode==='space';
    const cx = w/2, cy = h/2;
    const insetX = Math.min(cx-21, compact ? 69 : 108);
    const insetY = Math.min(cy-23, compact ? 83 : 144);
    const bottom = touch ? Math.min(h*.63, h-insetY) : h-insetY;
    const port=terminal(view);
    this.port.root.hidden=true;
    if(port&&!hidden){
      const at=project(port.x,port.y,138);
      if(at.seen&&at.x>22&&at.x<w-22&&at.y>47&&at.y<bottom+40){
        const tag=this.port;
        const n=sortie.transfer?.ticks??0;
        tag.root.hidden=false;
        const margin=Math.min(w*.33,113);
        const x=Math.round(Math.max(margin,Math.min(w-margin,at.x)));
        tag.root.style.transform=`translate(${x}px,${Math.round(at.y)}px) translate(-50%,-50%)`;
        tag.root.style.setProperty('--progress',String(n/TRANSFER_TICKS));
        put(tag.label,port.kind==='tug'?'Launch tug':'District heat');
        const cells=reliefCells(view.campaign);
        put(tag.clock,n?Math.round(100*n/TRANSFER_TICKS)+'%':port.kind==='tug'?'+1 cell':cells+(cells===1?' cell':' cells'));
      }
    }
    let previous: [number,number] | null = null;
    for (const [i,mark] of this.marks.entries()) {
      const s = stage === 'orihime' ? null : SIGNALS[stage][i];
      const state = calls[i]!;
      if (hidden || !s || !onAir(state,s)) {
        mark.root.hidden = true;
        continue;
      }
      const target = project(s.x,s.y,space ? 142 : 144);
      const dx = s.x - me.x, dy = (s.y - me.y)*.79;
      let x = target.x, y = target.y-10;
      const off = !target.seen || x<insetX || x>w-insetX || y<insetY || y>bottom;
      mark.root.hidden = off && !video.compass && !state.progress;
      if (off) {
        const factor = Math.min((cx-insetX)/Math.abs(dx || .001), (dy<0 ? cy-insetY : bottom-cy)/Math.abs(dy || .001));
        x = cx+dx*factor;
        y = cy+dy*factor;
        mark.arrow.style.rotate = Math.atan2(dy,dx)+'rad';
      }
      if (previous && Math.abs(x-previous[0])<(compact?125:184) && Math.abs(y-previous[1])<44) {
        y = previous[1]+(previous[1]<cy ? 46 : -46);
      }
      previous = [x,y];
      mark.root.classList.toggle('offscreen', off);
      mark.root.classList.toggle('pulling', !!state.progress);
      mark.root.classList.toggle('urgent', state.left!<=8*TICK_RATE && !state.progress);
      mark.root.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
      mark.root.style.setProperty('--progress',String(state.progress/WINCH));
      put(mark.label, state.progress ? 'Winching' : compact ? 'SOS' : s.name);
      put(mark.clock, state.progress ? Math.floor(100*state.progress/WINCH)+'%' : Math.ceil(state.left!/TICK_RATE)+'s');
    }
  }
}
