/** Pause only the simulation on one tick of each attack. Keep the ordinary renderer,
 * camera, touch controls, HUD and network snapshot reader running in Chrome. */
import { continueVoyage } from './depart.ts';
import { strict as assert } from 'node:assert';
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import pkg from '../package.json' with { type: 'json' };

const errors: string[] = [];
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  for (const touch of process.argv.includes('touch') ? [true] : [false, true]) {
    const page = await browser.newPage({ hasTouch: touch, isMobile: touch, viewport: touch ? { width: 390, height: 844 } : { width: 1600, height: 900 } });
    page.setDefaultTimeout(24000);
    page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('orihime:voyage', JSON.stringify({ done: ['saturn', 'mars', 'harbor', 'moon'] })));
    await page.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
    await continueVoyage(page, touch);
    await page.waitForFunction(() => (window as any).orihime.view()?.stage === 'orihime');
    await page.evaluate(() => {
      const s = (window as any).orihime.session();
      const send = s.link.tick;
      s.link.tick = () => { s.debugWorld.tick++; send(true); };
    });
    const setup = async (id: string, move: string, state: string, t: number, cue: string) => {
      const kind = await page.evaluate(async ({ id, move, state, t }) => {
        const { loadStage, spawnEnemy } = await import('/src/sim/world.ts' as string);
        const { STAGES } = await import('/src/sim/stages.ts' as string);
        const { isBoss } = await import('/src/sim/data.ts' as string);
        const w = (window as any).orihime.session().debugWorld;
        loadStage(w, id);
        const stage = STAGES[id];
        const i = stage.rooms.length - 1;
        const bosses = stage.rooms[i].waves[0].filter((o: any) => isBoss(o.k));
        const space = stage.mode === 'space';
        const a = stage.rooms[i].area;
        w.scene = null;
        w.active = i;
        w.done = (1 << i) - 1;
        w.enemies = [];
        w.events = [];
        w.sortie.signals = 2;
        const p = w.players[0];
        Object.assign(p, { x: space ? a.x0 + 650 : a.x, y: space ? -100 : a.y + (id === 'mars' ? 90 : 45), meter: 63, dx: space ? 1 : 0, dy: space ? 0 : -1 });
        for (const [j, o] of bosses.entries()) {
          const e = spawnEnemy(w, o.k, space ? p.x + 635 : o.x, space ? 80 : o.y, i);
          const d = Math.hypot(p.x - e.x, p.y - e.y);
          Object.assign(e, { move: j ? 'lunge' : move, state, t, phase: state === 'plead' ? 3 : 2, stun: 185,
            hp: Math.round(e.maxHp * (state === 'plead' ? .08 : j ? .21 : .42)), poise: e.maxPoise * .68,
            target: p.id, tx: p.x - 22, ty: p.y, z: state === 'active' && move === 'stomp' ? 92 : 0,
            dx: (p.x - e.x) / d, dy: (p.y - e.y) / d });
        }
        return bosses[0].k;
      }, { id, move, state, t });
      await page.locator(`.enemy-bar[data-foe="${kind}"][data-cue="${cue}"]`).first().waitFor();
      await page.waitForTimeout(650);
    };
    const shot = async (label: string, width?: number, height?: number) => {
      if (width && height) await page.setViewportSize({ width, height });
      await page.waitForTimeout(380);
      const issues = await page.evaluate(() => {
        const issues: string[] = [];
        const boxes = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].filter(a => a.offsetWidth > 0);
        for (const a of boxes('.enemy-bar,.enemy-name b,.enemy-call,.enemy-crest,.enemy-percent')) {
          if (getComputedStyle(a).overflowX !== 'visible' && a.scrollWidth > a.clientWidth + 1) issues.push('clips ' + a.className + ' ' + a.textContent);
          const q = a.getBoundingClientRect();
          if (q.left < 0 || q.right > innerWidth || q.top < 0) issues.push(a.className + ' outside');
          for (const other of boxes('.plate,.touch button,.corner,.radio.on,.card.on,.wing-meter,.conditions,.inflight')) {
            if (getComputedStyle(other).visibility === 'hidden') continue;
            const b = other.getBoundingClientRect();
            if (Math.min(q.right, b.right) - Math.max(q.left, b.left) > 2 && Math.min(q.bottom, b.bottom) - Math.max(q.top, b.top) > 2)
              issues.push(a.className + ' over ' + other.className);
          }
        }
        const touch = boxes('.touch button');
        touch.forEach((a, i) => {
          const q = a.getBoundingClientRect();
          for (const b of touch.slice(0, i)) {
            if (!b.matches('.bagkey,.menukey') && !a.matches('.bagkey,.menukey')) continue;
            const z = b.getBoundingClientRect();
            if (Math.min(q.right, z.right) - Math.max(q.left, z.left) > 2 && Math.min(q.bottom, z.bottom) - Math.max(q.top, z.top) > 2)
              issues.push(a.className + ' over ' + b.className);
          }
        });
        return issues;
      });
      if (issues.length) errors.push(label + ' ' + issues.join(', '));
      await page.screenshot({ path: join(import.meta.dirname, `../shots/attack-${label}.png`) });
      console.log(label, ...issues);
    };
    await setup('mars', 'cut', 'windup', 21, 'dodge');
    assert.equal(await page.locator('.enemy-bar').count(), 2);
    assert.equal(await page.locator('.enemy-bar').last().getAttribute('data-cue'), 'parry');
    if (!touch) {
      await shot('dual');
      await shot('laptop', 1240, 710);
      await page.setViewportSize({ width: 1600, height: 900 });
      await setup('harbor', 'stomp', 'active', 36, 'dodge');
      await shot('stomp');
      await setup('moon', 'ram', 'windup', 33, 'dodge');
      await shot('ram');
      await setup('nightforge', 'finish', 'windup', 34, 'parry');
      await shot('parry');
      await setup('nightforge', 'finish', 'stagger', 81, 'critical');
      await shot('critical');
      await setup('choir', '', 'plead', 145, 'hold');
      await shot('choir');
    } else {
      await shot('up');
      await shot('mini', 320, 578);
      await shot('side', 844, 390);
      await setup('nightforge', 'finish', 'stagger', 85, 'critical');
      await shot('side-break');
      await shot('short', 568, 320);
      await shot('mini-break', 320, 568);
      await shot('phone-break', 390, 844);
      await setup('moon', 'torpedoes', 'windup', 20, 'dodge');
      await shot('phone');
      await shot('tablet', 810, 1080);
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
