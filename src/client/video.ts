import { loadDisplay, saveDisplay } from './save.ts';

/** Local preferences belong to this screen. They must never travel with the co-op campaign. */
export const modes = {
  scaling: ['adaptive', 'native', 'custom', 'fsr'],
  fsr: ['ultra', 'quality', 'balanced', 'performance'],
  limit: [0, 30, 45, 60, 75, 90, 120, 144, 165, 240],
  generation: [false, true],
  performance: ['off', 'fps', 'detailed'],
  samples: [0, 2, 4],
  shadows: [0, 512, 1024, 2048, 4096],
  softness: ['sharp', 'soft', 'wide'],
  trace: ['off', 'contact', 'reflections'],
  vignette: [false, true],
  fringe: [false, true],
  hints: [false, true],
  cutins: [false, true],
  compass: [false, true],
  names: [false, true],
  damage: [false, true],
  captions: ['plain', 'dark', 'solid'],
  flash: ['full', 'low'],
  color: ['original', 'protan', 'deutan', 'tritan'],
} as const;
export const bounds = {
  scale: [50, 100],
  sharpness: [0, 100],
  bloom: [0, 150],
  grain: [0, 150],
  brightness: [70, 130],
  shake: [0, 100],
} as const;
export type Video = { [K in keyof typeof modes]: (typeof modes)[K][number] } & Record<keyof typeof bounds, number>;
export const defaults: Readonly<Video> = {
  scaling: 'adaptive',
  fsr: 'quality',
  scale: 85,
  sharpness: 65,
  generation: false,
  limit: 0,
  performance: 'off',
  samples: 4,
  shadows: 2048,
  softness: 'soft',
  trace: 'off',
  bloom: 100,
  grain: 100,
  vignette: true,
  fringe: true,
  brightness: 100,
  hints: true,
  cutins: true,
  compass: true,
  names: true,
  damage: true,
  captions: 'plain',
  flash: 'full',
  color: 'original',
  shake: 100,
};

export const presets = {
  Low: { samples: 0, shadows: 0, softness: 'sharp', trace: 'off', bloom: 0 },
  Medium: { samples: 2, shadows: 1024, softness: 'sharp', trace: 'off', bloom: 65 },
  High: { samples: 4, shadows: 2048, softness: 'soft', trace: 'off', bloom: 100 },
  Ultra: { samples: 4, shadows: 4096, softness: 'soft', trace: 'reflections', bloom: 100 },
} as const satisfies Record<string, Partial<Video>>;
export type Preset = keyof typeof presets;
type QualityLimits = { samples: readonly number[]; maxShadow: number; hdr: boolean };
type Quality = Pick<Video, keyof typeof presets.High>;

function constrainQuality(preset: Quality, caps: QualityLimits): Quality {
  const { softness, trace } = preset;
  return {
    softness,
    trace,
    samples: modes.samples.findLast((n) => n <= preset.samples && caps.samples.includes(n)) ?? 0,
    shadows: modes.shadows.findLast((n) => n <= preset.shadows && n <= caps.maxShadow) ?? 0,
    bloom: caps.hdr ? preset.bloom : 0,
  };
}

/** Match the selected preset against what this device can actually allocate. */
export function supportedQuality(id: Preset, caps: QualityLimits = displayInfo) {
  return constrainQuality(presets[id], caps);
}
export function qualityPreset(p: Video, caps: QualityLimits = displayInfo): Preset | 'Custom' {
  const effective = constrainQuality(p, caps);
  return (
    (Object.keys(presets) as Preset[]).find((k) =>
      Object.entries(supportedQuality(k, caps)).every(([key, v]) => effective[key as keyof Quality] === v),
    ) ?? 'Custom'
  );
}

export function cleanVideo(raw: unknown): Video {
  const data = { ...defaults };
  if (!raw || typeof raw !== 'object') return data;
  const v = raw as Record<string, unknown>;
  for (const [key, allowed] of Object.entries(modes)) {
    if (allowed.some((choice) => choice === v[key])) Object.assign(data, { [key]: v[key] });
  }
  for (const key of Object.keys(bounds) as (keyof typeof bounds)[]) {
    const n = v[key],
      [min, max] = bounds[key];
    if (typeof n === 'number' && Number.isFinite(n)) data[key] = Math.max(min, Math.min(max, Math.round(n)));
  }
  return data;
}

export const touchy = typeof matchMedia==='function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
export const video = cleanVideo(loadDisplay());
const listeners = new Set<(old: Video) => void>();
export function configure(value: Partial<Video>): void {
  const old = { ...video };
  Object.assign(video, cleanVideo({ ...video, ...value }));
  saveDisplay(video);
  for (const fn of listeners) fn(old);
}
export function onVideoChange(fn: (old: Video) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const fsrRatio = { ultra: 1.3, quality: 1.5, balanced: 1.7, performance: 2 };
export function drawSize(p: Video, w: number, h: number, dpr: number, adaptive: number, limit: number) {
  const ratio = Math.min(dpr, limit / Math.max(1, w, h));
  const width = Math.max(1, Math.floor(w * ratio)),
    height = Math.max(1, Math.floor(h * ratio));
  const auto = adaptive === 2 ? 1 : adaptive === 1 ? Math.min(0.9, 1 / ratio) : Math.min(0.75, 0.8 / ratio);
  const scale = p.scaling === 'adaptive' ? auto : p.scaling === 'custom' ? p.scale / 100 : p.scaling === 'fsr' ? 1 / fsrRatio[p.fsr] : 1;
  return { ratio, width, height, sw: Math.max(1, Math.round(width * scale)), sh: Math.max(1, Math.round(height * scale)) };
}

export const displayInfo = {
  adapter: '',
  width: 0,
  height: 0,
  sw: 0,
  sh: 0,
  maxShadow: 4096,
  samples: [0, 2, 4] as number[],
  hdr: true,
  fps: 0,
  generated: 0,
  rendered: 0,
};

/** Judge sustained frame pressure independently of the measured FPS counter. */
export class AdaptiveResolution {
  private elapsed = 0;
  private frames = 0;
  private intervals = 0;
  private slow = 0;
  private steady = 0;
  private recovery = 12;
  private trial = 0;
  /** 2 = full size, 1 = reduced resolution, 0 = reduced resolution without bloom. */
  quality = 2;

  reset(): void {
    this.quality = 2;
    this.recovery = 12;
    this.trial = 0;
    this.clearWindow();
  }

  clearWindow(): void {
    this.frames = this.intervals = this.elapsed = this.slow = this.steady = 0;
  }

  /** Sample every display opportunity, including those skipped by a manual cap.
   * Returns true only when the renderer needs to reallocate its targets. */
  sample(dt: number, limit: number): boolean {
    if (!(dt > 0 && dt <= 0.25)) return false;
    const goal = Math.min(60, limit || 60);
    this.frames++;
    this.elapsed += dt;
    // Count at most one missed refresh per frame. A scheduler stall or upload
    // can last many refreshes, while a slow renderer repeatedly misses them.
    this.intervals += Math.min(2, dt * goal);
    if (this.elapsed < 1 - 1e-9) return false;
    const rate = this.frames / this.intervals;
    this.slow = rate < 0.9 ? this.slow + 1 : 0;
    this.steady = rate >= 0.98 ? this.steady + 1 : 0;
    this.frames = this.intervals = this.elapsed = 0;

    // Allow a longer recovery if the last increase immediately lost frames.
    if (this.slow >= 2 && this.quality > 0) {
      this.quality--;
      if (this.trial) this.recovery = Math.min(48, this.recovery * 2);
      this.trial = 0;
    } else if (this.steady >= this.recovery && this.quality < 2) {
      this.quality++;
      this.trial = 6;
    } else {
      if (this.trial && --this.trial === 0) this.recovery = 12;
      return false;
    }
    this.clearWindow();
    return true;
  }
}

/** Advance movement on display timestamps. Web Audio reports time in blocks,
 * so using each block as a frame duration makes steady camera pans judder.
 * Correct drift against the score over several frames. A real stall longer
 * than the game's dt clamp needs to seek directly to the audible position. */
export class FilmPosition {
  private playhead = 0;
  private score = 0;
  private last?: number;
  private started = false;
  private waiting = 0;

  constructor(cuedAt?: number) {
    this.last = cuedAt;
  }

  tick(dt: number, audio?: number, opening = false): number {
    const step = Math.max(0, dt);
    // Resume can span several display frames. Give the device time to
    // start before falling back to silent playback if output is blocked.
    this.waiting = opening ? this.waiting + step : 0;
    if (opening && this.waiting <= .4) return this.playhead;
    if (!this.started) {
      this.started = true;
      if (this.last !== undefined && audio !== undefined)
        this.playhead = this.score = Math.max(0, audio - this.last);
      this.last = audio;
      return this.playhead;
    }
    const running = this.last !== undefined && audio !== undefined;
    this.score += running ? Math.max(0, audio - this.last!) : step;
    this.last = audio;
    const error = this.score - (this.playhead + step);
    const correction = Math.min(.03, Math.max(-.03, error * 3.5));
    // Chrome can deliver a stale frame stamp after the tab was starved of
    // CPU time. The sound clock already advanced across that interval. Do
    // not count it again when the next stamp jumps forward a frame later.
    if (error > .06 || (running && step > .045 && error < -.035)) {
      this.playhead = Math.max(this.playhead, this.score);
    } else {
      // Some devices report 'running' before delivering a new buffer.
      // Interpolate between blocks without racing ahead of the actors.
      const advance = step * (1 + correction);
      this.playhead += running ? Math.min(advance, Math.max(0, this.score + .03 - this.playhead)) : advance;
    }
    return this.playhead;
  }
}

/** A fractional deadline avoids turning a 60 Hz cap on a 144 Hz panel into a 48 Hz cap.
 * It only governs presents. Gameplay input, networking and audio always keep ticking. */
export class PresentClock {
  private next = 0;
  private limit = 0;
  reset() {
    this.next = 0;
  }
  due(now: number, limit: number): boolean {
    if (!limit) {
      this.reset();
      return true;
    }
    const period = 1000 / limit;
    if (!this.next || limit !== this.limit || now - this.next > period) {
      this.next = now + period;
      this.limit = limit;
      return true;
    }
    if (now + 0.4 < this.next) return false;
    this.next += period;
    return true;
  }
}
