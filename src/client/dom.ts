import { ACTS, type Act } from '../story/acts.ts';

/** Names come from other players, so text only ever goes in through textContent. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', ...kids: Node[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  e.append(...kids);
  return e;
}
export function button(text: string, cls: string, run: () => void): HTMLButtonElement {
  const b = el('button', `btn ${cls}`.trim(), text);
  b.type = 'button';
  b.onclick = run;
  return b;
}

/** The title screen and the bookends of the voyage share the act lettering. */
export function masthead(act: Act = ACTS[0]): HTMLElement {
  return el('header', 'masthead', '', el('small', '', 'The voyage of the'), el('h1', '', 'Orihime'), el('em', '', act.label, el('i'), el('span', '', act.title)));
}

function svg(tag: string, set: Record<string, string>): SVGElement {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(set)) e.setAttribute(k, v);
  return e;
}

export function glyph(d: string): SVGElement {
  const e = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'glyph' });
  e.append(svg('path', { d }));
  return e;
}
