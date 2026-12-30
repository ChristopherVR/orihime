import { calm } from '../presentation.ts';
import { displayInfo } from '../video.ts';
import { saturn } from './orbit.ts';
import type { Screen } from './screen.ts';
import { orihime } from './ships.ts';
import { FilmSet } from './stages.ts';

let hangar: FilmSet | undefined;
let view: HTMLCanvasElement | undefined;
let readout: HTMLElement | undefined;
let last = 0;

/** The title has no running world, so bring up an inspection camera on Orihime.
 * Once aboard, sample the actual stage. Both go through the main renderer. */
function flypast() {
  const set = new FilmSet();
  set.light('#fff0c9', 2.48, '#96aefa', '#4b2a42', 1.1, [0.69, 0.75, 0.7], { rim: '#ffc676', shade: '#121144', warm: '#ffcc74', reach: 200 });
  saturn(set, { x: 0.72, y: 0.55, r: 0.58, tilt: -0.23, open: 0.21, light: -0.76, full: 0.12 });
  const hull = set.craft(orihime(), 0, 0, 0, -0.52, 1, ({ t }) => ({ power: 0.32, thrust: 0.53, aim: 0.12 * Math.sin(t * 0.31), lift: 0.07 }));
  set.tick(({ t }) =>
    hull.rotation.set(-0.11 + 0.075 * Math.cos(t * 0.55), -0.43 + 0.23 * Math.sin(t * 0.35), 0.161 + 0.031 * Math.cos(t * 0.4)),
  );
  set.cam([84, 88, 352], [80, 62, 377], [16, 9, 1], [16, 9, 1], 32);
  return set;
}

export function sampleViewport(canvas: HTMLCanvasElement, size: HTMLElement) {
  view = canvas;
  readout = size;
  last = 0;
  return () => {
    if (view !== canvas) return;
    view = undefined;
    readout = undefined;
  };
}

export function drawPreview(screen: Screen, now: number, title: boolean) {
  if (!view?.isConnected || !readout) return;
  const { width, height, sw, sh } = displayInfo;
  const description = sw === width && sh === height ? width + ' × ' + height : sw + ' × ' + sh + ' → ' + width + ' × ' + height;
  if (readout.textContent !== description) readout.textContent = description;
  if (!view.offsetWidth || now - last < 15) return;
  const elapsed = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (title) {
    const set = (hangar ??= flypast());
    const t = calm ? 2 : now * 0.001;
    const k = 0.5 + 0.5 * Math.cos(t * 0.312);
    set.pose({ t, k, speaker: null, mouth: 0, blink: false }, elapsed);
    set.frame(k, [0, 0, 1], screen.aspect, t, calm);
    set.dress(screen, t, 0, calm);
    screen.plain();
    screen.glow(1);
    screen.render(set.scene, set.camera, t);
  }
  const surface = screen.gl.domElement;
  const w = surface.width,
    h = surface.height;
  const cropW = Math.min(w, (h * 16) / 9),
    cropH = (cropW * 9) / 16;
  view.getContext('2d', { alpha: false })?.drawImage(surface, (w - cropW) / 2, (h - cropH) / 2, cropW, cropH, 0, 0, view.width, view.height);
}
