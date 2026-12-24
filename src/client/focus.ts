/** Directional focus, so every menu works from a gamepad or the arrow keys. */
type Dir = 'up' | 'down' | 'left' | 'right';

const options = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter((e) => e.offsetParent !== null);

export function focusFirst(root: HTMLElement): void {
  (root.querySelector<HTMLElement>('[data-first]:not(:disabled)') ?? options(root)[0])?.focus({ focusVisible: true });
}

export function moveFocus(root: HTMLElement, dir: Dir): void {
  const all = options(root);
  const from = document.activeElement as HTMLElement | null;
  if (!from || !all.includes(from)) return focusFirst(root);
  if (from instanceof HTMLInputElement && from.type === 'range' && (dir === 'left' || dir === 'right')) {
    from.value = String(Number(from.value) + (dir === 'right' ? 5 : -5));
    from.dispatchEvent(new Event('input', { bubbles: true }));
    return;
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
