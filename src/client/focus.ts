/** Directional focus, so every menu works from a gamepad or the arrow keys. */
type Dir = 'up' | 'down' | 'left' | 'right';

const options = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')].filter((e) => e.offsetParent !== null);

const cycles = new WeakMap<HTMLElement,(step:number)=>void>();
export function cycleWithArrows(control:HTMLElement,step:(delta:number)=>void):void {
  cycles.set(control,step);
}

export function focusFirst(root: HTMLElement): void {
  (root.querySelector<HTMLElement>('[data-first]:not(:disabled)') ?? options(root)[0])?.focus({ focusVisible: true });
}

export function moveFocus(root: HTMLElement, dir: Dir): void {
  const all = options(root);
  const from = document.activeElement as HTMLElement | null;
  if (!from || !all.includes(from)) return focusFirst(root);
  const cycle=cycles.get(from);
  if(cycle&&(dir==='left'||dir==='right'))return cycle(dir==='left'?-1:1);
  if (from instanceof HTMLInputElement && from.type === 'range' && (dir === 'left' || dir === 'right')) {
    from.value = String(Number(from.value) + (dir === 'right' ? 5 : -5));
    from.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const settings=from.closest('.preferences');
  if(settings&&(dir==='up'||dir==='down')){
    const current=settings.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')!;
    const rows=all.filter(b=>settings.contains(b)&&!b.matches('[role="tab"]'));
    const target=from.matches('[role="tab"]')?(dir==='up'?root.querySelector<HTMLElement>('button.return,button.close'):rows[0])
      :rows[rows.indexOf(from)+(dir==='up'?-1:1)]??current;
    if(target){
      target.focus({focusVisible:true});
      target.scrollIntoView({block:'nearest',inline:'nearest'});
      return;
    }
  }
  const a = from.getBoundingClientRect();
  const [ax, ay] = [a.x + a.width / 2, a.y + a.height / 2];
  let best: HTMLElement | null = null;
  let score = Infinity;
  for (const e of all) {
    if (e === from) continue;
    const b = e.getBoundingClientRect();
    const [dx, dy] = [b.x + b.width / 2 - ax, b.y + b.height / 2 - ay];
    const [along, across] = dir === 'up' ? [-dy, dx] : dir === 'down' ? [dy, dx] : dir === 'left' ? [-dx, dy] : [dx, dy];
    if (along < 4) continue;
    const s = along + Math.abs(across) * 2.2;
    if (s < score) [best, score] = [e, s];
  }
  best?.focus({ focusVisible: true });
  best?.scrollIntoView({ block: 'nearest' });
}
export const pressFocused = () => (document.activeElement as HTMLElement | null)?.click();
