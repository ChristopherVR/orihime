/** Exercise the actual browser shaders, independent of a desktop's saved game. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import type { BatchedMesh, Mesh } from 'three';
import pkg from '../package.json' with { type: 'json' };

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error' || /INVALID_|WebGL warning|GL_INVALID|FRAMEBUFFER_INCOMPLETE|shader error/i.test(m.text()))
    errors.push(m.text().slice(-1400));
});
try {
  await page.goto(process.env.SILK_URL ?? 'http://localhost:' + pkg.config.webPort);
  await page.waitForSelector('.deck .sail');
  const result = await page.evaluate(async () => {
    const source = '/src/client/';
    // A long-running dev server may serve a versioned URL after an edit.
    // Drive the same settings object as the renderer, even after hot reload.
    const { video, configure, displayInfo, defaults, presets }: typeof import('../src/client/video.ts') = (window as any).orihime.graphics;
    const { buildSet }: typeof import('../src/client/three/stages.ts') = await import(source + 'three/stages.ts');
    const screen: import('../src/client/three/screen.ts').Screen = (window as any).orihime.cinema.screen;
    const gl = screen.gl.getContext();
    const s = buildSet('ferry', undefined);
    const second = buildSet('noon', undefined);
    screen.beginFrame(0, false, false);
    // Freeze cloth, steam and crowds. Only the camera moves between reference samples.
    for (const set of [s, second]) set.pose({ t: 4, k: 0.4, mouth: 0, blink: false, speaker: null }, 1 / 60);
    function draw(t: number, set = s) {
      set.frame(t / 10, [(t - 4) * 0.15, 0, 1], screen.aspect, t);
      set.dress(screen, t, 0, false);
      screen.render(set.scene, set.camera, t);
      const bytes = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      if (gl.getError() !== gl.NO_ERROR) throw Error('GL error after ' + JSON.stringify(video));
      return bytes;
    }
    function diff(a: Uint8Array, b: Uint8Array) {
      let sum = 0;
      for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!);
      return sum / (a.length * 0.75);
    }
    const info = { ...displayInfo };
    configure({ ...defaults, grain: 0, scaling: 'native' });
    draw(4);
    const a = draw(4);
    const same = diff(a, draw(4));
    configure({ trace: 'contact' });
    const contact = draw(4);
    configure({ trace: 'reflections' });
    const reflect = draw(4);
    configure({ scaling: 'fsr', fsr: 'quality', sharpness: 0 });
    const up = draw(4),
      output = [displayInfo.sw, displayInfo.sh];
    configure({ sharpness: 100 });
    const sharp = draw(4);
    const shadow: number[] = [];
    for (const mode of [presets.Low, presets.Medium, presets.Ultra, presets.High]) {
      configure(mode);
      draw(4);
      shadow.push(s.lights.sun.shadow.map?.width ?? 0);
    }
    configure({ scaling: 'native' });
    const restore = diff(a, draw(4));
    const raw1 = draw(3.06),
      raw2 = draw(3.12),
      cut = draw(3.14, second);
    configure({ generation: true });
    screen.beginFrame(1, true, true);
    const first = draw(3.06);
    const generated = draw(3.12);
    const real = draw(3.13);
    const afterCut = draw(3.14, second);
    const blend = raw1.map((x, i) => (x + raw2[i]!) / 2);
    const motion = {
      start: diff(first, raw1),
      from: diff(generated, raw1),
      to: diff(generated, raw2),
      vsBlend: diff(generated, blend),
      reused: diff(real, raw2),
      cut: diff(cut, afterCut),
    };
    configure({ ...presets.Ultra, scaling: 'fsr', fsr: 'performance' });
    for (let i = 0; i < 7; i++) draw(3.2 + i / 60, second);
    screen.beginFrame(1002, true, true);
    const counts = [displayInfo.fps, displayInfo.rendered, displayInfo.generated];
    configure(defaults);
    s.dispose();
    second.dispose();
    // Redraw the same pose with the original rigs. This catches a shifted turret, stale
    // world transform or lost outline without depending on a specific GPU's rasterization.
    screen.beginFrame(1003, false, false);
    const fleet = [];
    const stats = screen.gl.info;
    const was = stats.autoReset;
    stats.autoReset = false;
    for (const [art, t] of [
      ['ferry', 5.8],
      ['earthIce', 3.6],
      ['shelter', 3.5],
      ['saturnLine', 3.7],
      ['picket', 4.3],
      ['broadside', 1.84],
    ] as const) {
      const set = buildSet(art, undefined);
      set.pose({ t, k: t / 10, mouth: 0, blink: false, speaker: null }, 1 / 60);
      const batches = set.scene.children.filter((o) => o.name === 'Repeated parts') as Mesh[];
      const parts = new Set(batches.map((o) => o.geometry));
      stats.reset();
      const combined = draw(t, set);
      const calls = stats.render.calls;
      // Reassemble the clinic and market customers from the original joints.
      // The reflective floor sees their bodies but skips fine ink strokes.
      if (art === 'shelter') {
        const costumes = set.scene.children.filter((o) => (o as BatchedMesh).isBatchedMesh);
        if (costumes.length !== 2) throw Error('Missing clothing or ink batch');
        for (const m of costumes) m.visible = false;
        for (const { f } of set.people) f.costumeParts((m) => {
          if (m.layers.mask === 0) m.layers.set(m.material === f.skin.ink ? 1 : 0);
        });
      }
      set.scene.traverse((o) => {
        const m = o as Mesh;
        if (m.isMesh && !m.visible && parts.has(m.geometry)) m.visible = true;
      });
      for (const batch of batches) batch.visible = false;
      stats.reset();
      const original = draw(t, set);
      fleet.push({ art, calls, original: stats.render.calls, change: diff(combined, original) });
      set.dispose();
    }
    stats.autoReset = was;
    // Drive display opportunities without spending a minute waiting on wall time.
    const auto: number[] = [];
    function runAt(hz: number, seconds: number) {
      for (let i = 0; i < hz * seconds; i++) screen.watch(1 / hz);
      auto.push(displayInfo.sw);
    }
    runAt(25, 1);
    runAt(25, 1);
    runAt(25, 2);
    runAt(60, 12);
    runAt(25, 2);
    runAt(60, 12);
    runAt(60, 12);
    runAt(60, 12);
    configure({ scaling: 'custom', scale: 75 });
    runAt(25, 6);
    runAt(60, 60);
    configure({ scaling: 'adaptive', limit: 30 });
    runAt(30, 6);
    configure(defaults);
    // A pair of long scheduling gaps per second shouldn't blur an otherwise
    // smooth scene. The real FPS counter must still include those gaps.
    for (let second = 0; second < 4; second++) {
      for (let i = 0; i < 50; i++) screen.watch(i === 12 || i === 37 ? 0.1 : 1 / 60);
    }
    const afterHitches = displayInfo.sw;
    // Enter the film while the preceding fight is at its lowest resolution.
    // The whole rehearsal and playback stay native, even at a sustained 25 Hz.
    runAt(25, 4);
    screen.beginFrame(2000, false, false, true);
    auto.push(displayInfo.sw);
    screen.beginFrame(3000, true, true, true);
    runAt(25, 185);
    screen.beginFrame(188000, true, true, false);
    auto.push(displayInfo.sw);
    runAt(60, 12);
    configure({ scaling: 'custom', scale: 75 });
    screen.beginFrame(200000, true, true, true);
    runAt(25, 6);
    screen.beginFrame(206000, false, false);
    configure(defaults);
    return {
      afterHitches,
      info,
      fleet,
      auto,
      same,
      contact: diff(a, contact),
      bounce: diff(contact, reflect),
      fsr: diff(up, reflect),
      rcas: diff(up, sharp),
      output,
      shadow,
      restore,
      motion,
      counts,
    };
  });
  console.log(result);
  assert.deepEqual(errors, []);
  assert.equal(result.afterHitches, 1280, 'Short processing stalls should preserve detail');
  assert.deepEqual(result.auto, [1280, 1152, 960, 1152, 960, 960, 1152, 1280, 960, 960, 1280, 960, 1280, 1280, 960, 1152, 960]);
  for (const shot of result.fleet) {
    assert.ok(shot.calls < shot.original, shot.art + ' should submit fewer draws');
    assert.ok(shot.change < 0.1, shot.art + ' should preserve the original models');
  }
  assert.ok(result.contact > 0.001 && result.bounce > 0.0001, 'Both lighting modes must change visible geometry');
  assert.ok(result.same < 0.001 && result.restore < 0.001);
  assert.ok(result.fsr > 0.01 && result.rcas > 0.01);
  assert.deepEqual(result.output, [853, 480]);
  assert.deepEqual(result.shadow, [0, 1024, result.info.maxShadow, 2048]);
  const m = result.motion;
  assert.ok(m.start < 0.001 && m.cut < 0.001 && m.reused < 0.001, 'No history across cuts');
  assert.ok(m.from > 0.1 && m.to > 0.1 && m.vsBlend > 0.01, 'Actual flow compensation, distinct from either source and a crossfade');
  assert.ok(result.counts[0]! > result.counts[1]! && result.counts[2]! > 0);
  assert.equal(result.counts[0], result.counts[1]! + result.counts[2]!, 'Count queued frames on presentation');

  // A near-edge-on ribbon used to put a single infinite value into the
  // HDR target. The bloom pass spread it over much of the finished shot.
  // Regress the four failing frames at 1080p. RIBBONS=1 scans every frame.
  const scan = process.env.RIBBONS === '1';
  for (const width of scan ? [1920, 2560, 3840] : [1920]) {
    const height = (width * 9) / 16;
    await page.setViewportSize({ width, height });
    const check = await page.evaluate((scan) => {
      const { cinema, menu }: { cinema: import('../src/client/cinema.ts').Cinema; menu: import('../src/client/menu.ts').Menu } = (window as any)
        .orihime;
      const screen = cinema['screen'];
      menu.show(false);
      cinema.update = () => {};
      cinema.play('saturn');
      screen.beginFrame(performance.now(), true, false, true);
      screen.resize();
      const source = screen.gl.domElement;
      const sample = document.createElement('canvas');
      sample.width = 240;
      sample.height = 135;
      const ctx = sample.getContext('2d', { willReadFrequently: true })!;
      const brightness = (frame: number) => {
        cinema.freeze(frame / 60, 0);
        ctx.drawImage(source, 0, 0, sample.width, sample.height);
        const data = ctx.getImageData(0, 0, sample.width, sample.height).data;
        let sum = 0;
        for (let j = 0; j < data.length; j += 4) sum += data[j]! + data[j + 1]! + data[j + 2]!;
        return sum / (data.length * 0.75);
      };
      let worst = 0,
        peak = 0,
        count = 0;
      for (const [first, end] of scan ? [[2940, 3444] as const] : [3034, 3084, 3178, 3318].map((f) => [f - 1, f + 2] as const)) {
        let previous = brightness(first);
        count++;
        for (let n = first + 1; n < end; n++) {
          const next = brightness(n);
          if (next < 5) throw Error('Empty ribbon frame ' + n);
          const delta = Math.abs(next - previous);
          if (delta > peak) {
            peak = delta;
            worst = n;
          }
          previous = next;
          count++;
        }
      }
      cinema.stop();
      return { size: [source.width, source.height], count, peak, worst };
    }, scan);
    console.log('Ribbons', check);
    assert.deepEqual(check.size, [width, height]);
    assert.ok(check.peak < 4, 'Unexpected flash near ribbon frame ' + check.worst);
  }
  assert.deepEqual(errors, []);
} finally {
  if (errors.length) console.error(errors.slice(0, 3));
  await browser.close();
}
