import { DIFFICULTIES } from '../sim/difficulty.ts';
import { mix, mixes, setMix, setVolumes, soundCheck, volumes } from './audio.ts';
import { button, el, glyph } from './dom.ts';
import { cycleWithArrows } from './focus.ts';
import { filmOptions, resetFilm } from './presentation.ts';
import { sampleViewport } from './three/preview.ts';
import { toggleFullscreen } from './touch.ts';
import {
  bounds,
  configure,
  defaults,
  displayInfo,
  modes,
  presets,
  qualityPreset,
  supportedQuality,
  video,
  type Preset,
  type Video,
} from './video.ts';

const tabs = ['Gameplay', 'Display', 'Graphics', 'Audio', 'Accessibility'] as const;
type Page = (typeof tabs)[number];
type Subpage = 'controls' | 'difficulty';
const symbols = [
  'M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M11 12h2',
  'M3 4h18v13H3zM12 17v4m-5 0h10',
  'M12 2l10 5.5v10L12 23 2 17.5v-10zM2 7.5L12 13 22 7.5M12 13v10',
  'M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4',
  'M10 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0M3 8l9 2 9-2m-9 2v4m-5 8 5-8 5 8',
];
const back = 'M15 6l-6 6 6 6',
  next = 'M9 6l6 6-6 6';
const onOff = (v: boolean) => (v ? 'On' : 'Off');
const scaled = { adaptive: 'Auto', native: 'Native', custom: 'Manual', fsr: 'AMD FSR 1' };
const fsrName = { ultra: 'Ultra quality', quality: 'Quality', balanced: 'Balanced', performance: 'Performance' };
const qualityNames = Object.keys(presets) as Preset[];
const caps = displayInfo;
const valuesFor: { [K in keyof typeof modes]: readonly Video[K][] } = modes;
let uid = 0;

export function switchTab(root: HTMLElement, step: number) {
  const group = root.querySelector('.settings-tabs');
  if (!group) return;
  const items = [...group.querySelectorAll('button')];
  const index = items.findIndex((b) => b.getAttribute('aria-selected') === 'true');
  const target = items[(index + step + items.length) % items.length]!;
  target.click();
  target.focus({ focusVisible: true });
  target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

export function settingsPage(difficulty: number, open: (page: Subpage) => void) {
  const root = el('div', 'preferences');
  const nav = el('nav', 'settings-tabs');
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', 'Settings');
  const rows = el('section', 'settings-list');
  rows.id = 'preferences-' + ++uid;
  rows.setAttribute('role', 'tabpanel');
  const canvas = el('canvas');
  canvas.width = 800;
  canvas.height = 450;
  canvas.setAttribute('aria-hidden', 'true');
  const resolution = el('span', 'resolution');
  const detach = sampleViewport(canvas, resolution);
  const title = el('h3'),
    help = el('p');
  help.id = rows.id + '-help';
  const information = el('div', 'setting-help', '', title, help);
  const image = el('div', 'settings-view', '', canvas, el('div', 'readings', '', resolution));
  const specs = el('div', 'adapter', '', glyph(symbols[1]!), el('span', '', caps.adapter || 'WebGL 2'));
  const aside = el('aside', 'setting-detail', '', image, information, specs);
  const reset = button('Restore defaults', 'restore', resetPage);
  reset.dataset.k = 'reset-page';
  const footer = el('footer', 'settings-footer', '', el('span', '', 'Changes save automatically on this device.'), reset);
  root.append(nav, el('div', 'settings-content', '', rows, aside), footer);
  let tab: Page = 'Gameplay';
  let stopTest: (() => void) | undefined;
  const refreshers: (() => void)[] = [];
  function describe(label: string, detail: string) {
    title.textContent = label;
    help.textContent = detail;
  }
  function explain(row: HTMLElement, label: string, detail: string) {
    const show = () => {
      if (!rows.contains(row)) return;
      for (const existing of rows.querySelectorAll('.highlight')) existing.classList.remove('highlight');
      row.classList.add('highlight');
      describe(label, detail);
    };
    row.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'touch') show();
    });
    row.addEventListener('focusin', show);
    row.addEventListener('click', show);
    row.addEventListener('describe', show);
    for (const item of row.matches('button') ? [row] : row.querySelectorAll<HTMLElement>('input,button'))
      item.setAttribute('aria-describedby', help.id);
    return row;
  }
  function update() {
    for (const draw of refreshers) draw();
  }
  function revise(v: Partial<Video>) {
    configure(v);
    update();
  }
  function group(name: string) {
    rows.append(el('h4', 'setting-group', name));
  }
  function value<T extends string | number | boolean>(
    key: string,
    name: string,
    detail: string,
    values: readonly T[],
    get: () => T,
    change: (v: T) => void,
    label: (value: T) => string = String,
    enabled = () => true,
  ) {
    const field = el('span', 'option-value');
    const arrow = el('span', 'prev', '', glyph(back));
    const controls = el('span', 'stepper', '', arrow, field, el('span', 'next', '', glyph(next)));
    const b = el('button', 'option', '', el('span', 'option-title', name), controls);
    b.type = 'button';
    b.dataset.k = key;
    b.setAttribute('aria-label', name);
    const step = (n: number) => {
      const current = values.indexOf(get());
      const index = current < 0 ? (n > 0 ? 0 : values.length - 1) : (current + n + values.length) % values.length;
      change(values[index]!);
      if (key === 'scaling') {
        render();
        rows.querySelector<HTMLElement>('[data-k="scaling"]')?.focus({ focusVisible: true });
        return;
      }
      update();
    };
    b.onclick = (e) => step(e.target instanceof Node && arrow.contains(e.target) ? -1 : 1);
    cycleWithArrows(b, step);
    refreshers.push(() => {
      b.disabled = !enabled();
      field.textContent = label(get());
      b.setAttribute('aria-description', field.textContent + '. ' + detail);
    });
    rows.append(explain(b, name, detail));
  }
  function choose<K extends keyof typeof modes>(
    key: K,
    name: string,
    detail: string,
    label: (v: Video[K]) => string,
    enabled?: () => boolean,
    allowed: readonly Video[K][] = valuesFor[key],
  ) {
    value(
      key,
      name,
      detail,
      allowed,
      () => video[key],
      (v) => revise({ [key]: v }),
      label,
      enabled,
    );
  }
  function slider(
    key: string,
    name: string,
    detail: string,
    range: readonly [number, number],
    get: () => number,
    change: (n: number) => void,
    enabled = () => true,
  ) {
    const bar = el('input');
    Object.assign(bar, { type: 'range', min: String(range[0]), max: String(range[1]) });
    bar.dataset.k = key;
    bar.setAttribute('aria-label', name);
    const current = el('output');
    const row = el('label', 'option', '', el('span', 'option-title', name), el('span', 'setting-slider', '', bar, current));
    bar.oninput = () => {
      change(bar.valueAsNumber);
      update();
    };
    refreshers.push(() => {
      bar.disabled = !enabled();
      bar.valueAsNumber = get();
      current.textContent = bar.value + '%';
      bar.setAttribute('aria-valuetext', current.textContent);
      bar.style.setProperty('--v', ((bar.valueAsNumber - range[0]) * 100) / (range[1] - range[0]) + '%');
    });
    rows.append(explain(row, name, detail));
  }
  function amount(key: keyof typeof bounds, label: string, detail: string, enabled?: () => boolean) {
    slider(
      key,
      label,
      detail,
      bounds[key],
      () => video[key],
      (n) => revise({ [key]: n }),
      enabled,
    );
  }
  function action(key: string, name: string, detail: string, hint: string, choose: () => void) {
    const b = button('', 'option option-link', choose);
    b.dataset.k = key;
    b.setAttribute('aria-label', name);
    b.append(el('span', 'option-title', name), el('span', 'option-destination', hint, glyph(next)));
    rows.append(explain(b, name, detail));
    return b;
  }
  function gameplay() {
    group('Voyage');
    action(
      'open-difficulty',
      'Difficulty',
      'Choose the challenge for the crew. Aboard Orihime, changes apply to everyone on this voyage.',
      DIFFICULTIES[difficulty]!.name,
      () => open('difficulty'),
    );
    action('open-controls', 'Controls', 'Rebind keys and gamepad buttons, or check the touch controls for each role.', 'View bindings', () =>
      open('controls'),
    );
    group('Instruments');
    choose('hints', 'Control hints', 'Show assigned keys, move names and reminders during a mission. Cooldowns stay visible.', onOff);
    choose('compass', 'Objective marker', 'Point towards an objective beyond the edge of the screen. The current order stays visible.', onOff);
    choose('damage', 'Damage numbers', 'Show the amount of damage dealt and received above the action.', onOff);
    choose('names', 'Crew nameplates', 'Show names and health above other players. Rescue prompts always stay visible.', onOff);
    choose('cutins', 'Battle close-ups', 'Move closer for specials, the Dawn Cannon and Vane’s surrender.', onOff);
  }
  function display() {
    group('Screen');
    if (document.fullscreenEnabled) {
      const full = action(
        'fullscreen',
        'Full screen',
        'Switch between the browser window and full screen. Escape can also leave full screen.',
        document.fullscreenElement ? 'Leave' : 'Enter',
        async () => {
          await toggleFullscreen();
          full.querySelector('.option-destination')!.firstChild!.textContent = document.fullscreenElement ? 'Leave' : 'Enter';
        },
      );
    }
    choose(
      'limit',
      'Frame rate limit',
      'Limit how often the game presents an image. Your display and browser set the upper limit. Game logic still updates at 60 Hz.',
      (v) => (v ? v + ' FPS' : 'Display refresh'),
    );
    choose(
      'performance',
      'Performance counter',
      'Detailed shows the presentation rate, rendered and generated frames per second, and internal resolution during play.',
      (v) => ({ off: 'Off', fps: 'FPS', detailed: 'Detailed' })[v],
    );
    amount('brightness', 'Brightness', 'Adjust the game image without changing the brightness of menus and subtitles.');
    group('Resolution');
    choose(
      'scaling',
      'Upscaling',
      'Auto adjusts resolution during gameplay and keeps films at full resolution. Native always uses the display grid. Manual sets a fixed scale. AMD FSR 1 reconstructs edges at the output resolution.',
      (v) => scaled[v],
    );
    if (video.scaling === 'custom')
      amount('scale', 'Render scale', 'Lower the internal width and height together. Text stays at full resolution.');
    if (video.scaling === 'fsr') {
      choose(
        'fsr',
        'FSR quality',
        'Ultra quality renders at 77%, Quality at 67%, Balanced at 59% and Performance at 50% of the output dimensions.',
        (v) => fsrName[v],
      );
      amount('sharpness', 'FSR sharpness', 'Adjust contrast-adaptive sharpening after upscaling. Set it to zero to skip sharpening.');
    }
    const unavailable = el(
      'div',
      'option unsupported',
      '',
      el('span', 'option-title', 'NVIDIA DLSS'),
      el('span', 'option-destination', 'Unavailable in WebGL'),
    );
    unavailable.setAttribute('aria-disabled', 'true');
    rows.append(
      explain(unavailable, 'NVIDIA DLSS', 'DLSS needs a native graphics API. WebGL cannot access the NVIDIA SDK, including on RTX cards.'),
    );
    choose(
      'generation',
      'Frame generation',
      '2× alternates rendered frames with GPU motion estimates. It saves 3D work and adds one frame of delay. Fast movement can cause artifacts. The preview and menus use real frames.',
      (v) => (v ? '2× interpolation' : 'Off'),
    );
  }
  function graphics() {
    group('Rendering');
    value<Preset | 'Custom'>(
      'preset',
      'Quality preset',
      'Adjust anti-aliasing, shadow maps, ray tracing and bloom together. Your frame limit and resolution stay as chosen.',
      qualityNames,
      () => qualityPreset(video),
      (v) => {
        if (v !== 'Custom') revise(supportedQuality(v));
      },
    );
    choose(
      'samples',
      'Anti-aliasing',
      'Multisampling smooths the edges of ships and characters. More samples use more GPU memory.',
      (v) => (v && caps.samples.includes(v) ? v + '× MSAA' : 'Off'),
      () => caps.samples.length > 1,
      modes.samples.filter((n) => caps.samples.includes(n)),
    );
    choose(
      'shadows',
      'Shadow resolution',
      'Increase shadow map size for clearer rigging and fine silhouettes. High resolutions use more video memory.',
      (v) => (v ? Math.min(v, caps.maxShadow) + ' × ' + Math.min(v, caps.maxShadow) : 'Off'),
      undefined,
      modes.shadows.filter((n) => n <= caps.maxShadow),
    );
    choose(
      'softness',
      'Shadow edges',
      'Choose crisp or softened edges on cast shadows.',
      (v) => ({ sharp: 'Crisp', soft: 'Soft', wide: 'Diffuse' })[v],
      () => !!video.shadows,
    );
    choose(
      'trace',
      'Ray tracing',
      'Screen-space rays add contact shadows. The higher mode also traces reflections on upward-facing surfaces. Only geometry visible to the camera can contribute.',
      (v) => ({ off: 'Off', contact: 'Contact shadows', reflections: 'Shadows + reflections' })[v],
    );
    group('Lens');
    amount('bloom', 'Bloom', 'Change the glow around bright engines, weapons and stars. At zero the bloom pass is skipped.', () => caps.hdr);
    amount('grain', 'Film grain', 'Add a fine moving texture to the picture. Set to zero for a clean image.');
    choose('vignette', 'Vignette', 'Darken the outer edges of the frame to bring focus to the centre.', onOff);
    choose('fringe', 'Chromatic aberration', 'Separate colours slightly at the edges of the lens and during impacts.', onOff);
  }
  function audio() {
    group('Levels');
    for (const [key, name, detail] of [
      ['master', 'Master', 'Adjust the combined output of the entire game.'],
      ['music', 'Music', 'Set the level of the score, including the orchestra under dialogue.'],
      ['effects', 'Effects', 'Adjust engines, weapons, impacts and background sounds.'],
      ['voice', 'Voices', 'Adjust narration, radio calls and character dialogue.'],
    ] as const)
      slider(
        'vol-' + key,
        name,
        detail,
        [0, 100],
        () => Math.round(volumes[key] * 100),
        (n) => setVolumes({ [key]: n / 100 }),
      );
    value(
      'mix',
      'Music during speech',
      'Cinematic holds the score under narration. Dialogue lowers the music further. Even keeps the same music level throughout.',
      mixes,
      () => mix,
      setMix,
    );
    group('Sound check');
    for (const voice of [true, false])
      action(
        voice ? 'voice-test' : 'fx-test',
        voice ? 'Test voice' : 'Test weapons',
        'Play a short sample from the game at the current volume.',
        'Play',
        () => {
          stopTest?.();
          stopTest = soundCheck(voice);
        },
      );
  }
  function accessibility() {
    group('Cinematics');
    const film = filmOptions();
    for (const [i, row] of [...film.children].entries()) {
      const line = row as HTMLElement;
      const label = line.firstElementChild!.textContent!;
      explain(
        line,
        label,
        i === 0
          ? 'Choose subtitle size or hide subtitles during films.'
          : 'Reduced motion steadies the camera, removes impact flashes and freezes the animated title.',
      );
    }
    rows.append(film);
    choose(
      'captions',
      'Subtitle background',
      'Increase contrast between dialogue and the scene behind it.',
      (v) => ({ plain: 'Default', dark: 'Dark', solid: 'Opaque' })[v],
    );
    group('Comfort');
    amount('shake', 'Camera shake', 'Set the intensity of camera jolts from impacts. Reduced motion also turns shake off.');
    choose(
      'flash',
      'Impact flashes',
      'Reduced removes the single-frame ink flashes from cinematics and softens hit flashes on characters. Other lighting effects remain.',
      (v) => (v === 'full' ? 'Normal' : 'Low'),
    );
    choose(
      'color',
      'Colour separation',
      'Shift colour contrast into other channels to make objects easier to distinguish. Applies to the rendered world.',
      (v) => ({ original: 'Original', protan: 'Red contrast', deutan: 'Green contrast', tritan: 'Blue contrast' })[v],
    );
  }
  function resetPage() {
    const fields: Record<Page, (keyof Video)[]> = {
      Gameplay: ['hints', 'compass', 'damage', 'names', 'cutins'],
      Display: ['limit', 'generation', 'brightness', 'performance', 'scaling', 'scale', 'fsr', 'sharpness'],
      Graphics: ['samples', 'shadows', 'softness', 'trace', 'bloom', 'grain', 'vignette', 'fringe'],
      Audio: [],
      Accessibility: ['captions', 'shake', 'flash', 'color'],
    };
    if (tab === 'Audio') {
      setVolumes({ master: 0.8, music: 0.6, effects: 0.8, voice: 1 });
      setMix('Cinematic');
    }
    if (tab === 'Accessibility') resetFilm();
    configure(Object.fromEntries(fields[tab].map((k) => [k, defaults[k]])));
    render();
    tabsUI[tabs.indexOf(tab)]!.focus({ focusVisible: true });
  }
  function render() {
    stopTest?.();
    stopTest = undefined;
    rows.replaceChildren();
    rows.scrollTop = 0;
    refreshers.length = 0;
    const index = tabs.indexOf(tab);
    for (const [i, b] of tabsUI.entries()) {
      b.setAttribute('aria-selected', String(index === i));
      b.tabIndex = i === index ? 0 : -1;
      if (i === index) b.dataset.first = '';
      else delete b.dataset.first;
    }
    root.dataset.tab = tab;
    rows.setAttribute('aria-labelledby', tabsUI[index]!.id);
    reset.textContent = tab === 'Gameplay' ? 'Restore HUD defaults' : 'Reset ' + tab.toLowerCase();
    reset.dataset.k = 'reset-' + tab;
    ({ Gameplay: gameplay, Display: display, Graphics: graphics, Audio: audio, Accessibility: accessibility })[tab]();
    update();
    rows.querySelector('.option,.preference')?.dispatchEvent(new Event('describe'));
  }
  const tabsUI = tabs.map((name, i) => {
    const b = button('', 'settings-tab', () => {
      if (tab !== name) {
        tab = name;
        render();
      }
    });
    b.append(glyph(symbols[i]!), el('span', '', name));
    b.dataset.k = 'tab-' + name;
    b.id = rows.id + '-' + name;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', rows.id);
    cycleWithArrows(b, (step) => switchTab(root, step));
    nav.append(b);
    return b;
  });
  render();
  return Object.assign(root, {
    dispose() {
      stopTest?.();
      stopTest = undefined;
      detach();
    },
  });
}
