/** Bake the unlocked film library from the same 3D sets and cameras used in play.
 * With no arguments, update every film. Optional arguments are film ids to re-shoot. */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Cinema } from '../src/client/cinema.ts';
import { PIER } from '../src/story/nightforge.ts';
import { programme } from '../src/story/replay.ts';
import { REELS, type FilmId } from '../src/story/films.ts';
import pkg from '../package.json' with { type: 'json' };

// A master set can return after several cutaways. The optional start
// disambiguates the last return without depending on a shot number.
const takes: Record<FilmId, [art:string, fraction:number, start?:number]> = {
  actTwo: ['earthset', .31], actThree: ['beyondPluto', .31],
  underRed: ['eastLine',.24], passengerList: ['platform',.721], twoKnocks: ['batteryLine',.44], inTow: ['colony',.48],
  saturn: ['saturnLine', .67], carrionCome: ['carrionFire', .49], rearguard: ['closeup', .45],
  alone: ['entry', .62], descent: ['marsDrop', .47], marsContact: ['cockpit', .5], message: ['closeup', .62],
  homecoming: ['shipIce', .62], launch: ['launch', .67], dawn: ['fire', .49], firstJump: ['loom', .5],
  carrionIn: ['mira', .72], carrionOut: ['throne', .58], forgeIn: ['forge', .62], atGate: ['departure', .38], firstCut: ['bladeSalute', .74], forgeOut: ['theOffer', .42, PIER.face],
  reefIn: ['reef', .67], reefOut: ['lastOrders', .924], glassIn: ['desert', .59], glassOut: ['reyes', .49],
  choirIn: ['choir', .62], choirOut: ['answer', .28], choirLost: ['silence', .38], gateIn: ['enemyFleet', .56],
  gateOut: ['corvane', .44], crossing: ['galaxy', .57], afterglow: ['lookout',.45], secretBox: ['box', .65],
  secretPenelope: ['derelict', .5], penelopeLog: ['maro', .425], secretVault: ['vault', .72],
};
const scenes = process.argv.includes('--scenes');
const root = join(import.meta.dirname, '..', 'src/client/art', scenes ? 'programme' : 'films');
mkdirSync(root,{recursive:true});
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11','--ignore-gpu-blocklist'] });
const args = process.argv.slice(2).filter(name => name !== '--scenes');
const files = new Map<string, Buffer>();
try {
  const page = await browser.newPage({ viewport: { width: 1152, height: 648 } });
  await page.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
  await page.waitForSelector('.deck .sail');
  await page.evaluate(async () => {
    await (await import('/src/client/art/panorama.ts' as string)).paintings;
    const {menu, cinema} = (window as any).orihime;
    menu.show(false);
    cinema.update = () => {};
  });
  for(const id of REELS.filter(k => !args.length || args.includes(k))) {
    if (scenes) {
      const marks = programme[id];
      if (!marks) continue;
      const list = await page.evaluate(({id,marks}) => {
        const c: Cinema = (window as any).orihime.cinema;
        c.cuts(id);
        const card = document.createElement('canvas');
        card.width = 960;
        card.height = 420;
        const images = marks.map(([,at]) => {
          c.freeze(at,.079);
          c.freeze(at,.079);
          const image = c['screen'].gl.domElement;
          const h = image.width * card.height / card.width;
          card.getContext('2d')!.drawImage(image,0,(image.height-h)/2,image.width,h,0,0,card.width,card.height);
          return card.toDataURL('image/webp', .86).split(',')[1]!;
        });
        c.stop();
        return images;
      }, {id,marks});
      list.forEach((data,i) => files.set(id+'-'+i, Buffer.from(data,'base64')));
      console.log(id, list.length, 'scenes');
      continue;
    }
    const {still, art, missing} = await page.evaluate(async ({id, shot:[name,fraction,from=0]})=>{
      const c: Cinema = (window as any).orihime.cinema;
      const cuts = c.cuts(id);
      const requested = cuts.find(q => q.at >= from && q.face.split(' ')[0] === name);
      const pick = requested ?? cuts[0]!;
      const t = pick.at + pick.len * fraction;
      c.freeze(t);
      c.freeze(t, .081);
      const image = c['screen'].gl.domElement;
      // Use the whole painting on the sleeve, without the film player's matte.
      const card = document.createElement('canvas');
      card.width = image.width;
      card.height = id === 'afterglow' ? Math.floor(image.width * .411) : image.height;
      const margin = Math.floor((image.height - card.height)/2);
      card.getContext('2d')!.drawImage(image,0,-margin);
      const still = card.toDataURL('image/webp', .88).split(',')[1]!;
      c.stop();
      return {still, art:pick.face, missing: requested ? '' : cuts.map(q => q.face).join(' / ')};
    },{id,shot:takes[id]});
    files.set(id,Buffer.from(still, 'base64'));
    console.log(id, art, missing ? 'choose from '+missing : '');
  }
} finally {
  await browser.close();
}
for(const [id,file] of files) writeFileSync(join(root,id+'.webp'),file);
console.log(files.size,'stills,',Array.from(files.values()).reduce((n,b)=>n+b.length,0),'bytes');
