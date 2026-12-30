import type { Player } from '../sim/types.ts';
import { iconFor, moveName, reading, type Move } from './actions.ts';
import { bindingsVersion, keyFor, type Device } from './bindings.ts';
import { el, glyph } from './dom.ts';
import { video } from './video.ts';

function instrument(p: Player, move: Move, device: Device, shared: boolean) {
  const label = moveName(p, move).toLowerCase();
  const printed = keyFor(device, move);
  const key = shared ? printed.replace('Left click','LMB').replace('Right click','RMB').replace('Middle click','MMB').replace('D-pad ','') : printed;
  const binding = el('kbd',key.length > 7 ? 'long' : '', key);
  const number = el('strong'), tag = el('small'), line = el('i');
  const tile = el('div', 'move '+move, '',
    el('div','dial','',glyph(iconFor(p,move)),number,tag,line),
    binding,el('span','',label));
  tile.ariaLabel = label+' '+printed;
  let last = -1;
  return {
    tile,
    update(actor: Player) {
      const { mode, fill, value, tag:note } = reading(actor, move);
      if (tile.dataset.mode !== mode) tile.dataset.mode = mode;
      if (number.textContent !== (value ?? '')) number.textContent = value ?? '';
      if (tag.textContent !== (note ?? '')) tag.textContent = note ?? '';
      if (fill !== last) {
        line.style.transform = 'scaleX('+Math.min(1,Math.max(0,fill)).toFixed(3)+')';
        last = fill;
      }
    },
  };
}

/** Lives with the pilot's plate, even when seats change. Local co-op puts a
 * smaller row over each portrait. Touch reads the same values on its controls. */
export class ControlsDisplay {
  readonly root = el('div','inflight');
  private instruments: ReturnType<typeof instrument>[] = [];
  private kind = '';

  update(p: Player, device: Device, hub: boolean, group: boolean, shared: boolean) {
    const hidden = hub || device === 'touch' || p.state === 'down' || p.state === 'dead';
    if (this.root.hidden !== hidden) this.root.hidden = hidden;
    if (hidden) return;
    const id = [device,p.hero,p.craft,p.d.cannon,group,shared,bindingsVersion(),video.hints].join(':');
    if (id !== this.kind) {
      this.kind = id;
      const moves: Move[] = ['attack'];
      if (p.craft === 'foot') moves.push('shoot');
      moves.push('heavy','dodge','parry');
      if (group) moves.push('thread');
      moves.push('heal','special');
      this.root.className = 'inflight' + (shared ? ' mini' : '') + (video.hints ? ' labelled' : '');
      this.instruments = moves.map(move=>instrument(p,move,device,shared));
      this.root.replaceChildren(...this.instruments.map(i=>i.tile));
    }
    for (const i of this.instruments) i.update(p);
  }
}
