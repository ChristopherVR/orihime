/** Browser acceptance test for the animated title, film audio and real-time campaign handoff. */
import { strict as assert } from 'node:assert';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { edit } from '../src/story/edit.ts';
import pkg from '../package.json' with { type: 'json' };

const out = join(import.meta.dirname, '../shots');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'no-preference' });
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(error.stack ?? error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text().slice(0, 200)); });
page.on('response', (r) => { if (r.status() >= 400) errors.push(r.url() + ' ' + r.status()); });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const snap = async (name: string) => {
  if (!process.env.NO_STILLS) await page.screenshot({ path: join(out, 'opening-' + name + '.png') });
};
const wait = (seconds: number) => page.waitForFunction((t) => (window as any).orihime.cinema.t >= t, seconds);
try {
  // Observe actual browser playback starts, including cached takes. Never read or modify a real player profile.
  await page.addInitScript(() => {
    const w = window as any;
    w.starts = [];
    const nodes = new WeakMap<AudioBufferSourceNode, { stopped?: number }>();
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop = function (...args) {
      const entry = nodes.get(this);
      if (entry) entry.stopped = Math.max(args[0] ?? 0, this.context.currentTime);
      return stop.apply(this, args);
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      const now = this.context.currentTime;
      const when = Math.max(now, args[0] ?? 0);
      const offset = args[1] ?? 0;
      const entry = { t: w.orihime?.cinema.t, duration: this.buffer?.duration, offset, at: when - offset, lead: when - now, stopped: undefined };
      w.starts.push(entry);
      nodes.set(this, entry);
      if (w.probe && this.buffer && Math.abs(this.buffer.duration - w.probe) < .035 && when > now + .1) {
        const analyser = this.context.createAnalyser();
        this.connect(analyser);
        w.probe = null;
        w.narration = { analyser, when };
      }
      return start.apply(this, args);
    };
  });
  await page.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
  await page.waitForSelector('.deck .sail');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  const signature = () => page.evaluate(() => {
    const g = document.querySelector<HTMLCanvasElement>('.key-art')!.getContext('2d')!;
    const pixels = g.getImageData(775, 410, 125, 46).data;
    return pixels.reduce((total, v) => total + v, 0);
  });
  const first = await signature();
  await page.waitForTimeout(640);
  assert.notEqual(await signature(), first, 'flagship must move between frames');
  await button('Settings').click();
  await page.getByRole('tab',{name:'Accessibility'}).click();
  await button('Reduced').click();
  await button('Large').click();
  await button('Back').click();
  await page.waitForTimeout(140);
  const still = await signature();
  await page.waitForTimeout(570);
  assert.equal(await signature(), still, 'reduced motion freezes the title');
  // Exercise a cold start after an interrupted transfer. Failures here
  // must not leave the narration playing for three minutes on its own.
  await page.evaluate(() => {
    const original = window.fetch;
    let attempt = 0;
    window.fetch = async (input, options) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes('/music/overture.ogg')) {
        if (++attempt === 1) throw new TypeError('Connection interrupted');
        if (attempt === 2) return new Response('OggS', { headers: { 'content-length': '8192' } });
        if (attempt === 3) return new Response(null, { status: 204 });
        window.fetch = original;
      }
      return original.call(window, input, options);
    };
  });
  const timing = edit('saturn');
  await page.evaluate((len) => { (window as any).probe = len; }, timing.cues[0]!.len);
  await button('Film archive').click();
  await page.locator('.play-reel').click();
  await wait(1.15);
  // Withhold picture updates across the first word. Check the actual
  // voice waveform independently of the browser's speaker volume.
  const uninterrupted = await page.evaluate(async () => {
    const { narration, orihime: { cinema } } = window as any;
    if (!narration || narration.analyser.context.currentTime >= narration.when) return false;
    const update = cinema.update;
    cinema.update = () => {};
    const samples = new Float32Array(2048);
    const begin = performance.now();
    try {
      while (performance.now() - begin < 4000) {
        await new Promise((go) => setTimeout(go, 25));
        narration.analyser.getFloatTimeDomainData(samples);
        if (samples.some((n) => Math.abs(n) > .02)) return true;
      }
      return false;
    } finally {
      cinema.update = update;
    }
  });
  assert.ok(uninterrupted, 'narrator starts even when the picture stalls across the first word');
  await wait(2.9);
  assert.ok(await page.evaluate((total) => (window as any).starts.some((s: { duration: number }) => Math.abs(s.duration - total) < .1),timing.total),
    'the orchestra recovers during preload');
  await snap('large');
  const subtitle = page.locator('.cinema .subtitle');
  assert.ok(await subtitle.isVisible(), 'subtitles appear during narration');
  const large = await subtitle.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  await page.keyboard.press('Escape');
  await button('Back').click();
  await button('New voyage').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('orihime:voyage')), null, 'replay never starts a campaign');
  await button('Settings').click();
  await page.getByRole('tab',{name:'Accessibility'}).click();
  await button('Full').click();
  await button('Off').click();
  await button('Back').click();
  await button('Film archive').click();
  await page.locator('.play-reel').click();
  await wait(2.5);
  assert.equal(await subtitle.isVisible(), false, 'subtitles may be disabled');
  await wait(timing.cues[1]!.from - 1.25);
  await button('Skip film').click();
  const cancelled = await page.evaluate(({times,total}) => {
    const starts = (window as any).starts as { duration: number; stopped?: number; at: number }[];
    const epoch = starts.findLast((s) => Math.abs(s.duration - total) < .1)!.at;
    return times.every((time) => starts.some((s) => Math.abs(s.at - epoch - time) < .035 && s.stopped !== undefined && s.stopped < s.at));
  }, { times:[timing.starts[1]!, timing.cues[1]!.from],total:timing.total });
  assert.ok(cancelled, 'queued telemetry and narration are cancelled before they can play in the menu');
  await button('Back').click();
  await button('Settings').click();
  await page.getByRole('tab',{name:'Accessibility'}).click();
  await button('Standard').click();
  await button('Back').click();
  await button('New voyage').click();
  await page.evaluate(() => { (window as any).starts = []; });
  await button('Begin voyage').click();
  await page.waitForFunction(() => (window as any).orihime.view()?.scene?.id === 'saturn');
  const begin = Date.now();
  await wait(0.1);
  console.log('Film ready in', Date.now() - begin, 'ms');
  const started = Date.now();
  console.log(await page.evaluate(() => {
    const w = window as any;
    const film = w.orihime.cinema;
    const gl = film.screen.gl.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    // Effects outside the bridge have their own shader variants in the
    // portrait lens. Linking those on the first flash stalls Maro's line.
    w.bridgeLinks = 0;
    const link = gl.linkProgram.bind(gl);
    gl.linkProgram = (program: WebGLProgram) => {
      if (film.set?.portraitRoom && film.scene?.shots[film.built]?.art === 'magpie') w.bridgeLinks++;
      link(program);
    };
    const frames: number[][] = w.framesDrawn = [];
    const ports: Set<unknown> = w.firedPorts = new Set();
    const incoming: Set<unknown> = w.counterfire = new Set();
    const shots: Set<unknown> = w.mounts = new Set();
    const walk = w.walk = { earthIce: 0, shelter: 0, backwards: 0, slips: 0 };
    const planted = new WeakMap<object, [number, number, number]>();
    w.longTasks = [];
    if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
      const observer = new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) w.longTasks.push({ t: film.t, ms: entry.duration, shot: film.built });
      });
      observer.observe({ type: 'longtask' });
    }
    w.misaligned = 0;
    const show = film.show.bind(film);
    film.show = (...args: unknown[]) => {
      show(...args);
      frames.push([performance.now(), film.t, film.built, film.poseTime]);
      // The captain gives the order on the bridge. Fire passing outside those
      // windows belongs to that reverse angle, even during the gunnery cue.
      const view = film.views[film.view];
      const shot = film.scene.shots[film.built];
      const art: string | undefined = view.outro ?? (view.face ? shot.reverse ?? 'closeup' : shot.art);
      if (art === 'earthIce' || art === 'shelter') {
        let count = 0;
        for (const person of film.set.scene.children) {
          if (person.name !== 'pedestrian') continue;
          count++;
          const [x, z] = person.userData.velocity;
          const m = person.matrixWorld.elements;
          if (x * m[0] + z * m[2] < .999 * Math.hypot(x, z) * person.scale.x) walk.backwards++;
          for (const foot of person.children) {
            if (foot.name !== 'walking boot') continue;
            const b = foot.matrixWorld.elements;
            if (b[13] > 4.50001 * person.scale.y) {
              planted.delete(foot);
              continue;
            }
            const was = planted.get(foot);
            if (was && film.t - was[0] < .1 && Math.hypot(b[12] - was[1], b[14] - was[2]) > .001) walk.slips++;
            planted.set(foot, [film.t, b[12], b[14]]);
          }
        }
        walk[art] = Math.max(walk[art], count);
      }
      if (art !== 'gunnery' && art !== 'pursuit') return;
      const barrelLength = art === 'gunnery' ? 28.8 : 20.5;
      film.set.scene.traverseVisible((o: any) => {
        if (o.name !== 'salvo') return;
        const beam = o.children[0];
        if (!beam.visible) return;
        // Incoming fire in the pursuit crosses the frame from out of shot.
        // It has a world-space origin, with no aircraft or barrel above it.
        if (o.parent.parent === film.set.scene) {
          incoming.add(o);
          return;
        }
        shots.add(o);
        const barrel = o.parent.parent;
        ports.add(barrel);
        const b = barrel.matrixWorld.elements, r = beam.children[0].matrixWorld.elements;
        const origin = Math.hypot(...[0, 1, 2].map((i) => b[i + 12] + barrelLength * b[i] - r[i + 12]));
        const axis = (v: number[]) => Math.hypot(v[0]!, v[1]!, v[2]!);
        const direction = Math.hypot(...[0, 1, 2].map((i) => b[i] / axis(b) - r[i] / axis(r)));
        if (!(origin < .0001 && direction < .0001)) w.misaligned++;
      });
    };
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  }));
  for (const seconds of [1.5, 2.9, 8.3, 15.3, 21.8, 29.4, 34, 38.7, 41.6, 44.8, 55, 62.8, 69.3, 72.9, 80.9,
    86.6, 90.4, 93.7, 98.4, 103.1, 108.9, 113.9, 118.8, 124, 129, 134, 138.8, 143, 146.5, 148.5, 153,
    155.1, 158, 162.6, 164.85, 167.7, 172.4, 176.5, 182.6, 183.84]) {
    await wait(seconds);
    if (seconds === 2.9) assert.ok((await subtitle.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))) < large);
    await snap('shot-' + seconds);
    const cut = await page.evaluate(() => {
      const c = (window as any).orihime.cinema;
      return [c.t.toFixed(2), c.view, c.views[c.view]?.face?.who ?? c.scene.shots[c.built]?.art];
    });
    console.log('Cut', cut.join(' '));
  }
  await page.waitForFunction(() => {
    const o = (window as any).orihime;
    return o.view()?.stage === 'saturn' && !o.view().scene && !o.cinema.playing;
  });
  const duration = (Date.now() - started) / 1000;
  const { frames, ports, misaligned, incoming, salvos, walk } = await page.evaluate(() => {
    const w = window as any;
    return { frames: w.framesDrawn as [number, number, number, number][], ports: w.firedPorts.size, misaligned: w.misaligned,
      incoming: w.counterfire.size, salvos: w.mounts.size, walk: w.walk };
  });
  const gaps = frames.slice(1).map(([ms, t, shot], i) => ({ ms: ms - frames[i]![0], t, shot })).sort((a, b) => a.ms - b.ms);
  const elapsed = frames.at(-1)![0] - frames[0]![0];
  const changes = frames.slice(1).filter((f, i) => f[3] !== frames[i]![3]).length;
  const detail = await page.evaluate(() => {
    const w = window as any;
    const screen = w.orihime.cinema.screen;
    return { quality: screen.quality, ratio: screen.gl.getPixelRatio(), bridgeLinks: w.bridgeLinks, longTasks: w.longTasks.slice(0, 8) };
  });
  console.log('Playback', { ...detail, over25ms: gaps.filter((g) => g.ms > 25).length });
  assert.equal(detail.bridgeLinks, 0, 'bridge close-ups play without linking shaders on demand');
  console.log('Animation', { fps: Math.round(10000 * changes / elapsed) / 10, frames: frames.length, poses: changes,
    p95ms: gaps[Math.floor(gaps.length * .95)]!.ms.toFixed(1), slowest: gaps.slice(-4), ports, incoming, salvos, misaligned });
  assert.equal(incoming, 4, 'four incoming enemy shots cross the pursuit');
  assert.equal(salvos, 13, 'five pairs of fighter shots and one triple salvo');
  assert.equal(ports, 5, 'both wing cannons and all three forward barrels fire');
  assert.equal(misaligned, 0, 'laser origins and directions match the model on every firing frame');
  console.log('Evacuation', walk);
  assert.ok(walk.earthIce >= 34 && walk.shelter >= 17);
  assert.equal(walk.backwards, 0, 'evacuees face the direction of travel');
  assert.equal(walk.slips, 0, 'feet stay planted between steps');
  assert.ok(changes > frames.length * .96, 'camera and actors advance together at native refresh rate');
  console.log('Film duration', duration);
  assert.ok(Math.abs(duration - timing.total) < 1.7, 'film follows the audio clock to the end');
  await page.waitForTimeout(1900);
  await snap('playable');
  const starts = await page.evaluate(() => (window as any).starts) as { t: number; duration: number; offset: number; at: number; lead: number }[];
  assert.ok(starts.some((s) => s.t >= timing.total - .15 && Math.abs(s.duration - 94) < .1 && s.offset < .2), 'playable score enters from its downbeat');
  const score = starts.filter((s) => Math.abs(s.duration - timing.total) < .25);
  assert.equal(score.length, 1, 'one synchronized overture');
  let minLead = Infinity, worst = 0;
  for (const c of timing.cues) {
    const at = score[0]!.at + c.from;
    const match = starts.find((v) => Math.abs(v.at - at) < .035 && Math.abs(v.duration - c.len) < .035);
    assert.ok(match, 'recorded line missing or out of sync at ' + c.clip);
    assert.equal(match.offset, 0, 'missing syllable at the start of ' + c.clip);
    minLead = Math.min(minLead, match.lead);
    worst = Math.max(worst, Math.abs(match.at - at));
  }
  console.log('Voice sync', { minLead, worst });
  assert.ok(minLead > 0, 'speech scheduled before the first syllable');
  assert.equal(await page.locator('.plate').count(), 1);
  assert.ok(await page.locator('.task.on').isVisible());
  assert.deepEqual(errors, []);
  console.log('PASS', timing.cues.length, 'voice clips, film, accessible menu, save isolation and playable Saturn.');
} finally {
  if (errors.length) console.error(errors.join('\n'));
  await browser.close();
}
