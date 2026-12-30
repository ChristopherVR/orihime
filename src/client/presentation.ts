import { button, el } from './dom.ts';
import { loadText, saveText } from './save.ts';
import { onVideoChange, video } from './video.ts';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const level = loadText('film-subtitles');
export let subtitles = level === 'Large' || level === 'Off' ? level : 'Standard';
let motion = loadText('film-motion');
export let calm = motion ? motion === 'Reduced' : reduced.matches;
function applyMotion(value: boolean): void {
  calm = value;
  document.documentElement.dataset.motion = calm ? 'reduced' : 'full';
}
applyMotion(calm);
reduced.addEventListener('change', () => { if (!motion) applyMotion(reduced.matches); });
document.documentElement.dataset.subtitles = subtitles;
const backdrop=()=>{document.documentElement.dataset.captions=video.captions;};
backdrop();
onVideoChange(backdrop);

function setSubtitles(value: string): void {
  document.documentElement.dataset.subtitles = subtitles = value;
  saveText('film-subtitles', value);
}

export function cycleSubtitles(): void {
  setSubtitles(subtitles === 'Standard' ? 'Large' : subtitles === 'Large' ? 'Off' : 'Standard');
}

export function resetFilm():void {
  setSubtitles('Standard');
  saveText('film-motion',motion='');
  applyMotion(reduced.matches);
}

/** Per-device presentation options. Never change the running time of a shared cinema. */
export function filmOptions(): HTMLElement {
  const row = (name: string, choices: string[], value: string, choose: (v: string) => void) => {
    const group = el('div', 'preference', '', el('span', '', name));
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', name);
    for (const choice of choices) {
      const b = button(choice, '', () => {
        choose(choice);
        for (const item of group.querySelectorAll('button')) item.setAttribute('aria-pressed', String(item === b));
      });
      b.dataset.k = 'film-' + choice;
      b.setAttribute('aria-pressed', String(value === choice));
      group.append(b);
    }
    return group;
  };
  return el('div', 'film-options', '',
    row('Film subtitles', ['Off', 'Standard', 'Large'], subtitles, setSubtitles),
    row('Camera effects', ['Full', 'Reduced'], calm ? 'Reduced' : 'Full', (v) => {
      motion = v;
      applyMotion(v === 'Reduced');
      saveText('film-motion', v);
    }));
}
