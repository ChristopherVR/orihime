import type { Ctx } from './ink.ts';
import type { Theme } from '../../sim/stages.ts';

const urls = import.meta.glob<string>('./{orihime,dawn,saturn,melas,frost,luna,jove,shoal,kharis,choir,rim,comet,forge,box,penelope}.webp', { eager: true, import: 'default', query: '?url' });
export const settings: Partial<Record<Theme, string>> = {
  rings: 'saturn', mars: 'melas', ice: 'frost',
  luna: 'luna', storm: 'jove', reef: 'shoal', glass: 'kharis',
  nebula: 'choir', rim: 'rim', comet: 'comet',
  forge: 'forge', box: 'box', derelict: 'penelope',
};
const art = new Map<string, HTMLImageElement>();

/** Journal illustration for the current leg of the voyage. */
export function locationArt(theme: Theme): string {
  return urls[`./${settings[theme] ?? 'orihime'}.webp`]!;
}

// Only the small radio portrait illustrations are needed up front. Journal
// art loads when a chapter is selected. The live scenes never depend on it.
export const paintings = Promise.all(['dawn','saturn','jove','shoal','rim','choir'].map(async (name) => {
  const url = urls[`./${name}.webp`];
  if (!url) return;
  const plate = new Image();
  plate.src = url;
  try {
    await plate.decode();
    art.set(name, plate);
  } catch {
    // A missing painting must never prevent a mission from starting.
  }
}));

interface Framing {
  scale?: number;
  x?: number;
  y?: number;
  mirror?: boolean;
  exposure?: number;
}

/** Recompose the distant painted plane. Do all blocking, camera work, weather
 * and moving objects on the actual set in front of it. */
export function panorama(c: Ctx, w: number, h: number, name: string, frame: Framing = {}): boolean {
  const plate = art.get(name);
  if (!plate) return false;
  const { scale = 1, x = .5, y = .5, mirror = false, exposure = 1 } = frame;
  const dw = Math.max(w, h * plate.width / plate.height) * scale;
  const dh = dw * plate.height / plate.width;
  c.save();
  if (mirror) {
    c.translate(w, 0);
    c.scale(-1, 1);
  }
  c.drawImage(plate, (w - dw) * x, (h - dh) * y, dw, dh);
  if (exposure < 1) {
    c.globalAlpha = 1 - exposure;
    c.fillStyle = '#06102a';
    c.fillRect(0, 0, w, h);
  }
  c.restore();
  return true;
}
