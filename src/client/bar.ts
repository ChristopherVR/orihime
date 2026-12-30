import { el } from './dom.ts';

export function bar(cls: string): { root: HTMLElement; set: (k: number) => void } {
  const ghost = el('i', 'ghost');
  const fill = el('i');
  const root = el('div', `bar ${cls}`, '', ghost, fill);
  let last = '';
  return {
    root,
    set: (k) => {
      const v = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`;
      if (v === last) return;
      last = v;
      fill.style.transform = v;
      ghost.style.transform = v;
    },
  };
}
