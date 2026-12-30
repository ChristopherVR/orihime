import { describe, expect, test } from 'vitest';
import {
  AdaptiveResolution,
  cleanVideo,
  defaults,
  drawSize,
  FilmPosition,
  modes,
  presets,
  PresentClock,
  qualityPreset,
  supportedQuality,
} from '../src/client/video.ts';

test('a smooth pan advances on every display refresh and stays in step with buffered audio', () => {
  const movie = new FilmPosition();
  const dt = 1 / 60;
  let previous = movie.tick(dt, 7);
  let worst = 0;
  for (let i=1; i<=10800; i++) {
    // An audio clock with 10 ms buffers and 0.15% sustained clock drift.
    const audio = Math.floor(i*dt*100.15)/100;
    const moment = movie.tick(dt, 7+audio);
    worst = Math.max(worst, Math.abs(moment-previous-dt));
    previous = moment;
  }
  expect(worst).toBeLessThan(.00051);
  expect(previous).toBeCloseTo(180*1.0015,1);
  const after = movie.tick(.1,7+180*1.0015+.45);
  expect(after).toBeCloseTo(180*1.0015+.45,3);
  expect(movie.tick(dt)).toBeCloseTo(after+dt,3);
  expect(movie.tick(dt,521)).toBeCloseTo(after+2*dt,3);
});

test('a late callback and its delayed display timestamp count one interruption', () => {
  const film = new FilmPosition();
  film.tick(0, 30);
  const caught = film.tick(1 / 60, 30.322);
  const next = film.tick(.1, 30.325);
  expect(caught).toBeCloseTo(.322);
  expect(next).toBeGreaterThanOrEqual(caught);
  expect(next).toBeCloseTo(.325);
  expect(film.tick(1 / 60, 30.341)).toBeCloseTo(.342);
  const silent = new FilmPosition();
  expect(silent.tick(.1)).toBe(0);
  expect(silent.tick(.1)).toBe(.1);
});

test('resuming a held close-up waits for audio and uses its original cue time', () => {
  const film = new FilmPosition(7);
  for (let i=0; i<14; i++) expect(film.tick(1/60, undefined, true)).toBe(0);
  // The audio thread can advance before we get the first display tick.
  expect(film.tick(.1, 7.115)).toBeCloseTo(.115);
  const before = film.tick(1/60, 7.132);
  for (let i=0; i<12; i++) expect(film.tick(1/60, undefined, true)).toBe(before);
  expect(film.tick(1/60, 7.15)).toBeCloseTo(.15);
  for (let i=0; i<13; i++) expect(film.tick(1/60, 7.15)).toBeLessThan(.19);
  expect(film.tick(.1, 7.38)).toBeCloseTo(.38);
});

test('a permanently unavailable output cannot trap players on the opening frame', () => {
  const film = new FilmPosition(0);
  for (let i=0; i<60; i++) film.tick(1/60, undefined, true);
  expect(film.tick(1/60, undefined, true)).toBeGreaterThan(.5);
});

describe('display settings', () => {
  test('invalid or older device settings are safe and do not change the defaults', () => {
    expect(cleanVideo(null)).toEqual(defaults);
    expect(cleanVideo({ samples: 12, shadows: 65536, trace: 'path', limit: '60', fringe: 0, scale: Infinity, unknown: 1 })).toEqual(defaults);
    expect(cleanVideo({ scale: 1, bloom: 700, grain: -2, brightness: 99.9, damage: false })).toEqual({
      ...defaults,
      scale: 50,
      bloom: 150,
      grain: 0,
      brightness: 100,
      damage: false,
    });
    expect(cleanVideo({})).toEqual(defaults);
  });
  test('a quality choice respects the display settings and tracks later edits', () => {
    const p = cleanVideo({ scaling: 'fsr', fsr: 'performance', limit: 90, ...presets.Ultra });
    expect(qualityPreset(p)).toBe('Ultra');
    expect(p.scaling).toBe('fsr');
    expect(p.limit).toBe(90);
    expect(qualityPreset({ ...p, bloom: 42 })).toBe('Custom');
    expect(qualityPreset({ ...p, ...presets.Low })).toBe('Low');
  });
  test('limited GPU modes keep the preset name and a compatible sample count', () => {
    const restricted = { samples: [0, 4], maxShadow: 2048, hdr: false };
    const medium = supportedQuality('Medium', restricted);
    expect(medium).toMatchObject({ samples: 0, bloom: 0, shadows: 1024 });
    expect(qualityPreset({ ...defaults, ...medium }, restricted)).toBe('Medium');
    const ultra = supportedQuality('Ultra', restricted);
    expect(ultra).toMatchObject({ samples: 4, bloom: 0, shadows: 2048 });
    expect(qualityPreset({ ...defaults, ...ultra }, restricted)).toBe('Ultra');
    expect(qualityPreset({ ...defaults, ...ultra, softness: 'wide' }, restricted)).toBe('Custom');
  });
  test('resolution management preserves output size and the FSR input ratio', () => {
    expect(
      modes.fsr.map((fsr) => {
        const { sw, sh, width, height } = drawSize({ ...defaults, scaling: 'fsr', fsr }, 1280, 720, 1.5, 0, 4096);
        expect([width, height]).toEqual([1920, 1080]);
        return [sw, sh];
      }),
    ).toEqual([
      [1477, 831],
      [1280, 720],
      [1129, 635],
      [960, 540],
    ]);
    expect(drawSize({ ...defaults, scaling: 'native' }, 10000, 5000, 2, 0, 8192)).toMatchObject({
      width: 8192,
      sw: 8192,
      height: 4096,
      sh: 4096,
    });
    expect(drawSize({ ...defaults, scaling: 'custom', scale: 70 }, 1920, 1080, 1, 2, 4096)).toMatchObject({ width: 1920, sw: 1344, sh: 756 });
    expect(drawSize(defaults, 1920, 1080, 1, 0, 4096)).toMatchObject({ width: 1920, sw: 1440, sh: 810 });
  });
  test('isolated pauses do not cost image detail, sustained missed refreshes do', () => {
    const scale = new AdaptiveResolution();
    const changes: number[] = [];
    function sample(dt: number) {
      if (scale.sample(dt, 0)) changes.push(scale.quality);
    }
    for (let s = 0; s < 6; s++) {
      sample(0.1);
      for (let i = 0; i < 48; i++) sample(1 / 60);
      sample(0.1);
    }
    expect(changes).toEqual([]);
    // The same 50 frames per second, this time losing every sixth refresh.
    for (let i = 0; i < 200; i++) sample(i % 5 === 0 ? 2 / 60 : 1 / 60);
    expect(changes).toEqual([1, 0]);
    for (let i = 0; i < 60 * 24; i++) sample(1 / 60);
    expect(changes).toEqual([1, 0, 1, 2]);
  });
  test('manual limits and menu breaks cannot combine into a false low-frame-rate window', () => {
    const scale = new AdaptiveResolution();
    for (let i = 0; i < 180; i++) scale.sample(1 / 30, 30);
    for (let i = 0; i < 30; i++) scale.sample(1 / 30, 0);
    scale.clearWindow();
    for (let i = 0; i < 30; i++) scale.sample(1 / 30, 0);
    expect(scale.quality).toBe(2);
    for (let i = 0; i < 30; i++) scale.sample(1 / 30, 0);
    expect(scale.quality).toBe(1);
    scale.reset();
    expect(scale.quality).toBe(2);
  });
  test.each([60, 75, 90, 120, 144, 165, 240])('clock limits on a %d Hz display', (hz) => {
    const clock = new PresentClock();
    for (const limit of modes.limit) {
      clock.reset();
      const total = Array.from({ length: hz * 5 }, (_, n) => clock.due((n * 1000) / hz, limit)).filter(Boolean).length;
      expect(total).toBe(Math.min(limit || hz, hz) * 5);
    }
  });
  test('a delayed frame never creates a backlog on resume', () => {
    const clock = new PresentClock();
    expect([1, 5, 10, 1111, 1114, 1120, 1145].map((t) => clock.due(t, 30))).toEqual([true, false, false, true, false, false, true]);
    expect(clock.due(1147, 60)).toBe(true);
  });
});
