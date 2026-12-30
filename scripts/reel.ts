/** Render the title or a film, one frame at a time. Requires the dev server,
 * Chrome and FFmpeg. Examples: node scripts/reel.ts title opening
 *                         node scripts/reel.ts opening 40 8
 * Set REEL_ACT=2 or 3 to print a later title with its own animation and theme.
 *                         node scripts/reel.ts rearguard alone
 * The output in shots/ uses the same cameras, animation, mix and cue sheet as play.
 */
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { appendFileSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright-core';
import type { Cinema } from '../src/client/cinema.ts';
import type { Menu } from '../src/client/menu.ts';
import { ACTS } from '../src/story/acts.ts';
import { SIGNALS, type RecordBook } from '../src/sim/rescue.ts';
import { SCENES, sceneOf, type SceneId } from '../src/story/scenes.ts';
import pkg from '../package.json' with { type: 'json' };

const root = join(import.meta.dirname, '..');
const dir = join(root, 'shots');
// A named cut can be rendered while another copy is open in a player.
const cut = process.env.REEL_TAG ?? '';
if (cut && !/^[a-zA-Z\d_-]+$/.test(cut)) throw new Error('Use letters, numbers, underscores or hyphens for REEL_TAG');
const url = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const act = Number(process.env.REEL_ACT ?? 1);
if (!Number.isInteger(act) || act < 1 || act > ACTS.length) throw new Error('Choose REEL_ACT=1, 2 or 3');
const rate = 48000;
const fps = 60;
import { chapterTrack } from './chapters.ts';
import { encoder } from './encoder.ts';
console.log(`Rendering 1080p at ${fps} fps with ${encoder[1]}`);
const args = process.argv.slice(2);
const names: ('title' | SceneId)[] = [];
const seconds: number[] = [];
for (const arg of args) {
  if (arg === 'title') names.push(arg);
  else if (arg === 'opening') names.push('saturn');
  else if (Object.hasOwn(SCENES, arg)) names.push(arg as SceneId);
  else seconds.push(Number(arg));
}
if (!names.length) names.push('title', 'saturn');
const [start = 0, duration = Infinity] = seconds;
// Optional review print showing a completed rescue log. Never reads or changes a player's save.
const log:RecordBook | undefined = process.env.REEL_RESCUES === 'all'
  ? Object.fromEntries(Object.keys(SIGNALS).map(id=>[id,{stars:3,signals:3,ticks:12000,clears:1}])) : undefined;
if (seconds.length > 2 || !Number.isFinite(start) || start < 0 || !(duration > 0))
  throw new Error('Usage: node scripts/reel.ts [title | opening | scene IDs] [start seconds] [length seconds]');
mkdirSync(dir, { recursive: true });

type Capture = Window & {
  orihime: { cinema: Cinema; menu: Menu };
  soundChunk: (b64: string) => Promise<void>;
  drawAt: (t: number) => void;
};

async function record(browser: Browser, name: 'title' | SceneId) {
  const title = name === 'title';
  const id = title ? 'saturn' : name;
  const track = title ? ACTS[act - 1]!.theme : sceneOf(id).music;
  const label = title ? (act === 1 ? 'Title' : 'Title-Act'+act) : id === 'saturn' ? 'Opening' : id[0]!.toUpperCase() + id.slice(1);
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'no-preference', deviceScaleFactor: 1 });
  const file = join(dir, `Orihime-${label}${cut ? '-' + cut : ''}${start || Number.isFinite(duration) ? '-' + start + 's' : ''}`);
  const pcm = file + '.f32le';
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (title && act > 1) {
    // Capture from a private save at the exact handoff from Luna or Nightforge.
    const done = ACTS.slice(0, act - 1).flatMap(a => [...a.missions]);
    await page.addInitScript(stops => localStorage.setItem('orihime:voyage',
      JSON.stringify({done:stops, difficulty:1})), done);
  }
  await page.goto(url);
  await page.waitForSelector('.deck .sail');
  await page.addStyleTag({ content: '.cinema .skip{display:none!important} .cinema::before,.cinema::after{transition:none}' });
  writeFileSync(pcm, '');
  await page.exposeFunction('soundChunk', (b64: string) => appendFileSync(pcm, Buffer.from(b64, 'base64')));
  const length = await page.evaluate(async ({ title, id, track, rate, log }) => {
    const win = window as unknown as Capture;
    const { cinema, menu } = win.orihime;
    const { edit } = await import('/src/story/edit.ts' as string) as typeof import('../src/story/edit.ts');
    const { mixer, volumes, envelope, dialogueLevel } = await import('/src/client/audio.ts' as string) as typeof import('../src/client/audio.ts');
    const { paintings } = await import('/src/client/art/panorama.ts' as string);
    await Promise.all([paintings, document.fonts.ready]);
    const { cues, effects, total } = edit(id);
    const length = title ? 15 : total;
    const audio = new OfflineAudioContext(2, rate * length, rate);
    const { bus, duck } = mixer(audio);
    for (const key of Object.keys(bus) as (keyof typeof bus)[]) bus[key].gain.value = volumes[key] ** 1.5;
    const cache = new Map<string, Promise<AudioBuffer>>();
    function load(path: string) {
      if (!cache.has(path)) cache.set(path, fetch('/audio/' + path + '.ogg').then(async (r) => {
        if (!r.ok) throw new Error(path);
        try { return await audio.decodeAudioData(await r.arrayBuffer()); }
        catch (e) { throw new Error(`Could not decode ${path} (${r.headers.get('content-type')}): ${e}`); }
      }));
      return cache.get(path)!;
    }
    const { sceneOf } = await import('/src/story/scenes.ts' as string) as typeof import('../src/story/scenes.ts');
    const scored = title || !!sceneOf(id).duration;
    const score = new AudioBufferSourceNode(audio, { buffer: await load('music/' + track), loop: !scored });
    const level = new GainNode(audio, { gain: 0 });
    score.connect(level).connect(bus.music);
    level.gain.setTargetAtTime(1, 0, title ? .16 : .035);
    score.start();
    if (title) {
      const draw = menu.animate.bind(menu);
      menu.animate = () => {};
      const at = performance.now() + 1000;
      win.drawAt = (t) => draw(at + 1000 * t);
    } else {
      // CDP adds wall-clock delays which have no relationship to GPU load.
      // Don't let them dial down the render resolution mid-take.
      cinema['screen'].watch = () => {};
      const voices = await Promise.all(cues.map((c) => load('voice/' + c.clip)));
      for (const [i, cue] of cues.entries()) {
        const take = new AudioBufferSourceNode(audio, { buffer: voices[i]! });
        take.connect(bus.voice);
        take.start(cue.from);
        duck.gain.setTargetAtTime(dialogueLevel(scored), cue.from, .1);
        duck.gain.setTargetAtTime(1, cue.from + take.buffer!.duration, .3);
      }
      await Promise.all(effects.map(async (cue) => {
        const src = new AudioBufferSourceNode(audio, { buffer: await load('sfx/' + cue.name) });
        src.connect(new GainNode(audio, { gain: cue.level })).connect(new StereoPannerNode(audio, { pan: cue.pan })).connect(bus.effects);
        src.start(cue.from);
      }));
      menu.show(false);
      cinema.update = () => {};
      cinema.play(id,undefined,'replay',log,log?4:0);
      win.drawAt = (t) => {
        const i = cues.findIndex((c) => t >= c.from && t < c.from + c.len);
        cinema.freeze(t, i >= 0 ? envelope(voices[i]!, t - cues[i]!.from) : 0, true);
      };
    }
    const mixed = await audio.startRendering();
    const l = mixed.getChannelData(0), r = mixed.getChannelData(1);
    for (let i = 0; i < mixed.length; i += 65536) {
      const count = Math.min(65536, mixed.length - i);
      const samples = new Float32Array(count * 2);
      for (let j = 0; j < count; j++) {
        samples[j * 2] = l[i + j]!;
        samples[j * 2 + 1] = r[i + j]!;
      }
      const bytes = new Uint8Array(samples.buffer);
      let data = '';
      for (let j = 0; j < bytes.length; j += 8192) data += String.fromCharCode(...bytes.subarray(j, j + 8192));
      await win.soundChunk(btoa(data));
    }
    return length;
  }, { title, id, track, rate, log });
  const count = Math.round(Math.min(duration, length - start) * fps);
  if (count <= 0) throw new Error('Choose a start inside the film.');
  const fade = Math.min(title ? 1.2 : .32, count / fps / 2);
  if (process.env.REEL_MIX === '1') {
    const mix = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '2',
      '-ss', String(start), '-i', pcm, '-t', String(count / fps), '-c:a', 'pcm_s24le', file + '-Mix.wav'],
      { windowsHide: true, stdio: 'inherit' });
    if (mix.status !== 0) throw new Error('Could not save the mix');
    await page.close();
    rmSync(pcm);
    return;
  }
  const capture = await page.context().newCDPSession(page);
  const staging = file + '.render.mp4';
  const metadata = file + '.chapters.txt';
  const chapters = chapterTrack(name,start,count/fps);
  if (chapters) writeFileSync(metadata,chapters);
  const video = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
    '-f', 'f32le', '-ar', String(rate), '-ac', '2', '-ss', String(start), '-i', pcm,
    ...(chapters ? ['-f','ffmetadata','-i',metadata,'-map_metadata','2','-map_chapters','2'] : []),
    '-t', String(count / fps), '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    ...encoder, '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
    '-c:a', 'aac', '-b:a', '256k', '-af', `afade=t=out:st=${count / fps - fade}:d=${fade}`, '-movflags', '+faststart', staging,
  ], { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] });
  const closed = once(video, 'close');
  try {
    for (let i = 0; i < count; i++) {
      await page.evaluate((t) => (window as unknown as Capture).drawAt(t), start + i / fps);
      const still = await capture.send('Page.captureScreenshot', {
        format: 'jpeg', quality: 96, fromSurface: true, captureBeyondViewport: false, optimizeForSpeed: true,
      });
      const image = Buffer.from(still.data, 'base64');
      if (errors.length) throw new Error(errors.join('\n'));
      if (video.exitCode !== null) throw new Error('Encoder stopped.');
      if (!video.stdin.write(image)) await once(video.stdin, 'drain');
      if (i % (fps * 5) === 0) console.log(file, i, '/', count);
    }
  } finally {
    video.stdin.end();
    const [code] = await closed;
    rmSync(pcm);
    if (chapters) rmSync(metadata);
    await page.close();
    if (code !== 0) throw new Error('FFmpeg exited with ' + code);
  }
  renameSync(staging, file + '.mp4');
  console.log(`Saved ${file}.mp4`);
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  for (const name of names) await record(browser, name);
} finally {
  await browser.close();
}
