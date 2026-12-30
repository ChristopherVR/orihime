/** Run the real campaign without screenshots, DevTools tracing or frame generation.
 * Set WIDTH, HEIGHT and SCALE to compare display modes. Writes one row per camera. */
import { chromium } from 'playwright-core';
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import pkg from '../package.json' with { type: 'json' };
import { SCENES } from '../src/story/scenes.ts';
import { edit } from '../src/story/edit.ts';

const width = Number(process.env.WIDTH ?? 1920);
const height = Number(process.env.HEIGHT ?? 1080);
const scale = process.env.SCALE ?? 'native';
const duration = edit('saturn').total;
// Keep the graphics backend and hardware availability the same as a normal launch.
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width, height } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 240));
  if (m.text().startsWith('Playback')) console.log(m.text());
});
const processors = cpus().length;
const cdp = await browser.newBrowserCDPSession();
const sample = async () => {
  const list = await cdp.send('SystemInfo.getProcessInfo');
  const now = cpus().reduce((sum, { times: t }) => [sum[0]! + t.idle, sum[1]! + t.user + t.nice + t.sys + t.idle + t.irq], [0, 0]);
  return { time: Date.now(), cpu: now, processes: list.processInfo };
};
type Frame = {
  t: number;
  view: number;
  shot: number;
  wall: number;
  raf: number;
  script: number;
  render: number;
  gpuMs: number;
  dispose: number;
  calls: number;
  triangles: number;
  w: number;
  h: number;
  textures: number;
};
type Trace = { frames: Frame[]; origin: number; started: number; loaded: number; long: number[][]; gpu: string };
let reading: ReturnType<typeof setInterval> | undefined;
try {
  await page.addInitScript(
    (mode) => localStorage.setItem('orihime:display', JSON.stringify({ performance: 'detailed', scaling: mode, generation: false })),
    scale,
  );
  await page.goto(process.env.SILK_URL ?? 'http://localhost:' + pkg.config.webPort);
  await page.waitForSelector('.deck .sail');
  await page.evaluate((measureGpu) => {
    const w = window as any;
    const c = w.orihime.cinema,
      s = c.screen,
      r = s.gl,
      gl = r.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const log: Trace = (w.profile = {
      frames: [],
      origin: performance.timeOrigin,
      loaded: 0,
      started: 0,
      long: [],
      gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
    });
    const clock = { script: 0, render: 0, dispose: 0 };
    // A CPU timer around WebGL counts command submission. Only a GPU query
    // can measure drawing. Sample asynchronously and discard disjoint periods.
    const timerExt = measureGpu ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null;
    const queries: { query: WebGLQuery; index: number }[] = [];
    function gpuSample() {
      if (!timerExt || !log.started || queries.length >= 4 || log.frames.length % 8) return;
      const query = gl.createQuery();
      if (!query) return;
      gl.beginQuery(timerExt.TIME_ELAPSED_EXT, query);
      queries.push({ query, index: log.frames.length });
      return true;
    }
    function collectGpu() {
      const first = queries[0];
      if (!first || !gl.getQueryParameter(first.query, gl.QUERY_RESULT_AVAILABLE)) return;
      if (gl.getParameter(timerExt.GPU_DISJOINT_EXT)) {
        for (const { query } of queries.splice(0)) gl.deleteQuery(query);
        return;
      }
      const frame = log.frames[first.index];
      if (frame) frame.gpuMs = gl.getQueryParameter(first.query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(first.query);
      queries.shift();
    }
    const timer = (obj: any, method: string, key: keyof typeof clock) => {
      const saved = obj[method].bind(obj);
      obj[method] = (...args: unknown[]) => {
        const gpu = key === 'render' && gpuSample();
        const a = performance.now();
        const result = saved(...args);
        clock[key] += performance.now() - a;
        if (gpu) gl.endQuery(timerExt.TIME_ELAPSED_EXT);
        return result;
      };
    };
    timer(c, 'update', 'script');
    timer(c, 'release', 'dispose');
    timer(s, 'render', 'render');
    r.info.autoReset = false;
    if (PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')) {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (log.started && e.startTime >= log.started) log.long.push([c.t, e.duration]);
      }).observe({ type: 'long-animation-frame' });
    }
    let last = 0,
      prev = 0,
      next = 30;
    const tick = (stamp: number) => {
      const now = performance.now();
      if (c.playing === 'saturn') {
        if (!log.loaded) log.loaded = now;
        if (c.t > 0) {
          if (!log.started) log.started = now;
          log.frames.push({
            t: c.t,
            view: c.view,
            shot: c.built,
            wall: last ? now - last : 0,
            raf: prev ? stamp - prev : 0,
            ...clock,
            gpuMs: -1,
            calls: r.info.render.calls,
            triangles: r.info.render.triangles,
            w: s.target.width,
            h: s.target.height,
            textures: r.info.memory.textures,
          });
          if (c.t >= next) {
            console.log('Playback ' + next + ' s, ' + log.frames.length + ' frames at ' + s.target.width + ' × ' + s.target.height);
            next += 30;
          }
          last = now;
          prev = stamp;
        }
      } else if (log.started) {
        w.finished = true;
        return;
      }
      if (timerExt) collectGpu();
      r.info.reset();
      clock.script = clock.render = clock.dispose = 0;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, process.env.GPU_TIME === '1');
  const loads = [await sample()];
  // SystemInfo may answer slowly if the machine is already under load. Do
  // not queue probes and then compare two samples taken a few ms apart.
  let busy = false;
  reading = setInterval(() => {
    if (busy) return;
    busy = true;
    void sample()
      .then((x) => loads.push(x))
      .catch(() => {})
      .finally(() => (busy = false));
  }, 1000);
  await page.getByRole('button', { name: 'New voyage', exact: true }).click();
  await page.getByRole('button', { name: 'Begin voyage', exact: true }).click();
  await page.waitForFunction(() => (window as any).finished, null, { timeout: (duration + 100) * 1000, polling: 540 });
  clearInterval(reading);
  loads.push(await sample());
  loads.sort((a, b) => a.time - b.time);
  const trace: Trace = await page.evaluate(() => (window as any).profile);
  if (process.env.TRACE_FILE) writeFileSync(process.env.TRACE_FILE, JSON.stringify({ trace, loads }));
  const first = loads[0]!,
    end = loads.at(-1)!;
  const use = 100 * (1 - (end.cpu[0]! - first.cpu[0]!) / (end.cpu[1]! - first.cpu[1]!));
  let cost = 0;
  const windows: { from: number; to: number; system: number; browser: number }[] = [];
  for (let i = 1; i < loads.length; i++) {
    const a = loads[i - 1]!,
      b = loads[i]!;
    let seconds = 0;
    for (const p of b.processes) {
      const earlier = a.processes.find((q) => q.id === p.id);
      if (earlier) seconds += Math.max(0, p.cpuTime - earlier.cpuTime);
    }
    cost += seconds;
    const delta = b.cpu[1]! - a.cpu[1]!;
    if (b.time - a.time >= 250 && delta > 0)
      windows.push({
        from: a.time,
        to: b.time,
        system: 100 * (1 - (b.cpu[0]! - a.cpu[0]!) / delta),
        browser: (seconds * 1e5) / ((b.time - a.time) * processors),
      });
  }
  console.log(trace.gpu, 'preparation', ((trace.started - trace.loaded) / 1000).toFixed(2), 'seconds');
  console.log(
    'System busy',
    use.toFixed(1) + '%, isolated browser family',
    ((cost * 1e5) / ((end.time - first.time) * processors)).toFixed(2) + '% of ' + processors + ' logical processors',
  );
  const frames = trace.frames;
  // Preparation decodes the score and compiles every set. Mixing those
  // seconds into the film's CPU use conceals the difference at first light.
  const playFrom = trace.origin + trace.started;
  const playTo = playFrom + frames.reduce((sum, f) => sum + f.wall, 0);
  const loadFrom = trace.origin + trace.loaded;
  function cpuWindow(label: string, from: number, to: number) {
    const complete = windows.filter((s) => s.from >= from && s.to <= to);
    const ms = complete.reduce((sum, s) => sum + (s.to - s.from), 0);
    if (!ms) return;
    const mean = (key: 'browser' | 'system') => complete.reduce((sum, s) => sum + (s.to - s.from) * s[key], 0) / ms;
    const peak = Math.max(...complete.map((s) => s.browser));
    console.log(
      label,
      'CPU over',
      (ms / 1000).toFixed(1),
      's of complete samples · system',
      mean('system').toFixed(1) + '%, game browser',
      mean('browser').toFixed(2) + '%, peak',
      peak.toFixed(2) + '%',
    );
  }
  cpuWindow('Preparation', loadFrom, playFrom);
  cpuWindow('Playback', playFrom, playTo);
  const pct = (a: number[], p: number) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * p)]!;
  // A late first frame is part of that shot. Only the very first frame of
  // the entire film lacks an interval from a preceding frame.
  const rate = (a: Frame[]) => {
    const count = a.length - Number(a[0] === frames[0]);
    const elapsed = a.reduce((sum, f) => sum + f.wall, 0);
    return elapsed ? ((count * 1000) / elapsed).toFixed(2) : '–';
  };
  function stats(a: Frame[], label: string) {
    const row = (k: keyof Frame, p = 0.95) =>
      pct(
        a.map((f) => f[k]),
        p,
      ).toFixed(2);
    const gpu = a.map((f) => f.gpuMs).filter((ms) => ms >= 0);
    return {
      label,
      fps: rate(a),
      wall95: row('wall'),
      wall99: row('wall', 0.99),
      max: row('wall', 1),
      over25: a.filter((f) => f.wall > 25).length,
      rafSkips: a.filter((f) => f.raf > 25).length,
      JS95: row('script'),
      JSMax: row('script', 1),
      release: row('dispose', 1),
      submit95: row('render'),
      ...(process.env.GPU_TIME === '1' ? { gpu95: gpu.length ? pct(gpu, 0.95).toFixed(2) : 'unavailable' } : {}),
      calls: Math.round(+row('calls')),
      triK: Math.round(+row('triangles') / 1000),
    };
  }
  console.table(
    [...new Set(frames.map((a) => a.view))]
      .map((view) => {
        const a = frames.filter((f) => f.view === view);
        return stats(a, view + ' ' + SCENES.saturn.shots[a[0]!.shot]!.art);
      })
      .concat(stats(frames, 'total')),
  );
  const sizes = [...new Set(frames.map((a) => a.w + 'x' + a.h))];
  const normal: number[] = [];
  const byLoad = ['< 90%', '90 – < 99%', '99 – 100%'].map((system) => ({
    system, elapsed: 0, count: 0, over25: 0, over50: 0, peakBrowser: 0,
  }));
  let stamp = playFrom;
  const samples = frames.map((f, i) => {
    stamp += f.wall;
    const cpu = windows.find((x) => x.from <= stamp && stamp <= x.to);
    if (i && cpu) {
      const bucket = byLoad[cpu.system < 90 ? 0 : cpu.system < 99 ? 1 : 2]!;
      bucket.count++;
      bucket.elapsed += f.wall;
      bucket.over25 += Number(f.wall > 25);
      bucket.over50 += Number(f.wall > 50);
      bucket.peakBrowser = Math.max(bucket.peakBrowser, cpu.browser);
    }
    if (i && Math.abs(f.raf - 1000 / 60) < 1.0) normal.push((f.t - frames[i - 1]!.t) * 1000);
    return {
      t: +f.t.toFixed(3),
      ms: +f.wall.toFixed(2),
      raf: +f.raf.toFixed(2),
      JS: +f.script.toFixed(2),
      submit: +f.render.toFixed(2),
      system: cpu?.system.toFixed(1),
      browser: cpu?.browser.toFixed(1),
    };
  });
  if (normal.length)
    console.log(
      'Animation steps on 60 Hz refreshes (ms)',
      [0.1, 0.5, 0.95, 0.99].map((p) => +pct(normal, p).toFixed(3)),
      'outside ±1.8 ms',
      normal.filter((dt) => Math.abs(dt - 1000 / 60) > 1.8).length,
      'of',
      normal.length,
    );
  console.log('Slowest intervals with CPU usage (% of machine, sampled about once per second)');
  console.table(samples.sort((a, b) => b.ms - a.ms).slice(0, 6));
  console.log('Frame intervals grouped by system CPU use at the end of each interval');
  console.table(
    byLoad.filter((s) => s.count).map((s) => ({
      system: s.system,
      seconds: (s.elapsed / 1000).toFixed(1),
      fps: (s.count * 1000 / s.elapsed).toFixed(2),
      over25: s.over25,
      over50: s.over50,
      browserPeak: s.peakBrowser.toFixed(2) + '%',
    })),
  );
  console.log(
    'Draw sizes',
    sizes,
    'frames',
    frames.length,
    'long frames',
    trace.long.length,
    'max textures',
    pct(
      frames.map((f) => f.textures),
      1,
    ),
  );
  assert.deepEqual(errors, []);
  if (scale === 'native' || scale === 'adaptive') assert.deepEqual(sizes, [width + 'x' + height]);
  assert.ok(frames.at(-1)!.t > duration - 0.25);
} finally {
  clearInterval(reading);
  await browser.close();
}
