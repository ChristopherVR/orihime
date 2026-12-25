import { ACT_END, MISSIONS, STAGES, unlocked, type StageId } from '../sim/stages.ts';
import type { Campaign, Player } from '../sim/types.ts';
import { levelOf } from '../sim/items.ts';
import type { Action } from '../sim/world.ts';
import { sfx } from './audio.ts';
import { button, el } from './dom.ts';
import { CALM, berth, reach } from './jump.ts';
import type { View } from './session.ts';
import { scaleOf, type Chart, type Pin, type Scale } from './three/chart.ts';

const SCALE_NAMES: [Scale, string][] = [['sol', 'Solar system'], ['near', 'Near stars'], ['galaxy', 'Galaxy']];
/** What the crew knows about each place, and what to bring. */
const DOSSIER: Record<Exclude<StageId, 'orihime'>, [string, string]> = {
  saturn: ['Where the last fleet drew up across the rings, thirty-one ships strong. Its hulls are still turning there.', 'You fly the old cruiser Magpie. Hold the line for as long as it lasts, then run.'],
  mars: ['A dead relay town on the lip of the great canyon. A capsule from Lys came down underneath it.', 'Ten-tonne strider frames. Cannons and rockets at range, a leap and a stomp up close.'],
  harbor: ['The dock where the Orihime was laid up, under a kilometre of ice.', 'On foot, blade and gun. Watch for the magenta flash and turn it aside.'],
  moon: ['Lunar orbit, and the picket that has kept Earth shut in for three years.', 'Your first command. She turns slowly, so think ahead. A full charge fires the Dawn Cannon.'],
  jupiter: ['The Carrion, the dreadnought that broke the fleet at Saturn, lies up in the storm clouds to feed.', 'Break its turrets one side at a time. The lightning does not care whose ship you are.'],
  nightforge: ['A foundry sunk into the far side of Pluto, where the Regency makes its hunters.', 'Go unseen. Stay out of the cones and the searchlights, and strike from behind.'],
  reef: ['Forty wars drifted into one eddy and never left. Some of the hulls are still warm.', 'Something cloaked is hunting among the wrecks. Watch for the shimmer before it fires.'],
  kharis: ['A desert fused to glass by a sun that flared once. The sand between listens for footsteps.', 'Cross it on skiffs, shooting and ramming, then finish it on foot.'],
  choir: ['A nebula that sings on every channel at once. Ships that sing back do not come out.', 'A living labyrinth. The walls move with the music, and so should you.'],
  gate: ['A needle\'s eye on the edge of the galaxy, wide enough to thread a fleet through. The Noctuary sits in front of it.', 'Flagship against flagship. Keep the cannon for the moment her shields drop.'],
  box: ['A music box somebody carried all the way to Mars. The closer you stand, the larger it gets.', 'On foot, three inches tall. Everything in here is bigger than you.'],
  penelope: ['The escort that held the Carrion off while the Magpie ran. Dragged here, then cut loose in the Great Red Spot.', 'Your lamp is your weapon. Hold it on them, and strike while they cannot move.'],
  vault: ['A hollow comet with the lights left on. The script on the door says to take what you need and leave a light for the next.', 'A salvage run. Fill the holds and leave before the lantern wakes.'],
};
const MARKS: Partial<Record<Pin['id'], string>> = { sol: 'Sol', andromeda: 'Andromeda', pall: 'The Pall' };

export interface Helm { act: (a: Action, sound?: string) => void; close: () => void }

/** The star chart's page: the crew's thread on one side, the place it leads to on the other, and the chart itself between. */
export class StarChart {
  readonly chart: Chart;
  private readonly labels = el('div', 'labels');
  private readonly tags = new Map<Pin['id'], HTMLElement>();
  private readonly spot = new Map<Pin['id'], number>();
  private readonly brief = el('section', 'brief');
  private readonly thread = el('nav', 'thread');
  private readonly scales = el('div', 'scales');
  private readonly glass = el('div', 'glass');
  private lid = 0;
  private view: View | null = null;
  private me: Player | null = null;
  private helm: Helm | null = null;
  course: StageId | null = null;

  constructor(chart: Chart) {
    this.chart = chart;
    chart.calm = CALM;
    this.labels.setAttribute('aria-hidden', 'true');
    this.thread.setAttribute('aria-label', 'Missions');
    this.brief.setAttribute('aria-live', 'polite');
    this.scales.append(...SCALE_NAMES.map(([s, name]) => {
      const b = button(name, 'scale', () => this.show(s));
      b.dataset.k = `scale-${s}`;
      b.dataset.scale = s;
      return b;
    }));
    chart.onScale = () => this.mark();
    this.hands();
    addEventListener('resize', () => this.glass.isConnected && this.frame());
  }

  /** Turn it with a finger or the mouse; pinch or scroll to go closer or further. */
  private hands(): void {
    const at = new Map<number, [number, number]>();
    const g = this.glass;
    const span = () => { const [a, b] = [...at.values()]; return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; };
    g.addEventListener('pointerdown', (e) => { g.setPointerCapture(e.pointerId); at.set(e.pointerId, [e.clientX, e.clientY]); });
    g.addEventListener('pointermove', (e) => {
      const was = at.get(e.pointerId);
      if (!was) return;
      const wide = span();
      at.set(e.pointerId, [e.clientX, e.clientY]);
      if (at.size === 1) this.chart.drag(e.clientX - was[0], e.clientY - was[1]);
      else if (wide) this.chart.zoom(Math.min(1.2, Math.max(0.83, wide / span())));
    });
    for (const k of ['pointerup', 'pointercancel'] as const) g.addEventListener(k, (e) => at.delete(e.pointerId));
    g.addEventListener('wheel', (e) => { e.preventDefault(); this.chart.zoom(Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0016)); }, { passive: false });
  }

  /** Lay the page out for the voyage as it stands. `fresh`: just opened, so start wide and fly in. */
  page(view: View, me: Player, helm: Helm, fresh: boolean): Node[] {
    [this.view, this.me, this.helm] = [view, me, helm];
    const c = view.campaign;
    const from = berth(c);
    this.course ??= MISSIONS.find((id) => unlocked(c, id) && !c.done.includes(id)) ?? null;
    this.list(c, from);
    this.write();
    this.chart.set(c, from, this.course);
    if (fresh) {
      this.chart.reset(scaleOf(from));
      requestAnimationFrame(() => (this.frame(), this.go()));
    }
    this.mark();
    return [this.glass, this.labels, this.thread, this.scales, this.brief];
  }

  private list(c: Campaign, from: StageId): void {
    const rows: Node[] = [];
    const add = (id: StageId) => {
      const s = STAGES[id];
      const [open, done] = [unlocked(c, id), c.done.includes(id)];
      const state = id === from ? 'You are here' : done ? 'Done' : open ? `Level ${s.level}` : '';
      const b = el('button', `leg${done ? ' done' : open ? ' open' : ' locked'}${s.hidden ? ' secret' : ''}${id === from ? ' here' : ''}`, '', el('i'), el('b', '', open || done ? s.title : 'Uncharted'), el('small', '', state));
      b.type = 'button';
      b.dataset.k = `star-${id}`;
      b.dataset.id = id;
      if (id === this.course) b.dataset.first = '';
      b.onclick = (e) => {
        const again = id === this.course;
        this.pick(id);
        // A key or a pad press on the course already plotted goes on to the lever
        if (again && !e.detail) this.brief.querySelector<HTMLElement>('[data-k="go"]:not(:disabled)')?.focus({ focusVisible: true });
      };
      // Walking the list with keys or a pad flies there as you go
      b.onfocus = () => b.matches(':focus-visible') && this.pick(id);
      rows.push(b);
    };
    for (const id of MISSIONS.filter((m) => !STAGES[m].hidden)) {
      add(id);
      const inside = ({ mars: 'box', jupiter: 'penelope', choir: 'vault' } as Partial<Record<StageId, StageId>>)[id];
      if (inside && (c.found.includes(inside) || c.done.includes(inside))) add(inside);
    }
    this.thread.replaceChildren(...rows);
  }

  private pick(id: StageId): void {
    if (id === this.course) {
      if (this.chart.subject !== id) this.go();
      return;
    }
    this.course = id;
    sfx('ui_move', 0.5);
    const c = this.view!.campaign;
    this.write();
    this.chart.set(c, berth(c), id);
    this.frame();
    this.go();
    this.mark();
  }
  private go(): void {
    const c = this.view!.campaign;
    if (this.course) this.chart.focus(this.course, unlocked(c, this.course) || c.done.includes(this.course));
    this.mark();
  }
  private show(s: Scale): void {
    this.chart.overview(s);
    sfx('ui_ok', 0.4);
    this.mark();
  }
  private mark(): void {
    const at = this.course && this.chart.subject ? scaleOf(this.course) : this.chart.goal;
    for (const b of this.scales.querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-current', String(b.dataset.scale === at));
    for (const b of this.thread.querySelectorAll<HTMLElement>('.leg')) {
      const on = b.dataset.id === this.course;
      b.setAttribute('aria-current', String(on));
      if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }

  private write(): void {
    const [view, p, id] = [this.view!, this.me!, this.course];
    const c = view.campaign;
    const hub = STAGES[view.stage].mode === 'hub';
    const from = berth(c);
    const rows: Node[] = [];
    const acts = el('div', 'acts');
    if (id && id !== 'orihime') {
      const s = STAGES[id];
      const known = unlocked(c, id) || c.done.includes(id);
      if (!known) rows.push(el('h2', '', 'Uncharted'), el('p', 'what', 'Nobody has a course for this yet. Finish the mission before it and the navigators will.'));
      else {
        const days = Math.min(STAGES[from].days, s.days);
        const mine = levelOf(p.stats);
        const fact = (name: string, value: string, more = '', cls = '') => el('div', cls, '', el('dt', '', name), el('dd', '', value, ...(more ? [el('small', '', more)] : [])));
        rows.push(
          el('h2', '', s.title), el('p', 'place', s.place), el('p', 'what', DOSSIER[id][0]),
          el('dl', 'facts', '',
            fact('Distance', id === from ? 'Here' : reach(from, id)), fact('Crossing', s.near ? 'Engines' : 'Jump', s.near ? '' : 'three knots'),
            fact('Earth has', `${days} days`, days < STAGES[from].days ? `${STAGES[from].days - days} spent on the way` : 'when you arrive'),
            fact('Threat', `Level ${s.level}`, `you are ${mine}`, mine + 1 < s.level ? 'grim' : '')),
          el('div', 'how', '', el('b', '', s.style.split(':')[0]!), el('p', '', DOSSIER[id][1])),
        );
        const go = button(s.near ? 'Set course' : 'Set course and jump', 'main', () => this.helm!.act({ a: 'travel', to: id }, 'warp'));
        go.disabled = !hub;
        go.dataset.k = 'go';
        acts.append(go);
        if (!hub) acts.append(el('p', 'aside', c.done.includes('harbor') ? 'Courses are set from the ship.' : 'You will have a ship to steer once the Orihime is free of the ice.'));
      }
    }
    if (!hub && c.done.includes('harbor')) {
      const home = button('Return to the ship', '', () => (this.helm!.act({ a: 'home' }), this.helm!.close()));
      home.disabled = view.active >= 0;
      home.dataset.k = 'home';
      acts.append(home);
    }
    if (hub && view.players.length > 1) {
      const wheel = view.players.find((o) => o.id === view.helm);
      const take = button('Take the helm', '', () => this.helm!.act({ a: 'helm' }));
      take.disabled = view.helm === p.id;
      take.dataset.k = 'helm';
      acts.append(el('p', 'aside', `${wheel?.name ?? 'Nobody'} flies the ship in battle. Everyone else launches in a fighter.`), take);
    }
    if (hub && c.done.includes(ACT_END)) {
      const again = button('Sail again, harder', '', () => this.helm!.act({ a: 'again' }, 'levelup'));
      again.dataset.k = 'again';
      acts.append(el('p', 'aside', 'Act One is complete. A new voyage keeps your crew, gear and ship.'), again);
    }
    this.brief.replaceChildren(el('div', 'read', '', ...rows), acts);
    this.brief.scrollTop = 0;
  }

  /** Tell the camera which edges of the screen are covered, so its subject sits in the open part. */
  private frame(): void {
    const [w, h] = [innerWidth, innerHeight];
    const [b, t, s] = [this.brief, this.thread, this.scales].map((e) => e.getBoundingClientRect()) as [DOMRect, DOMRect, DOMRect];
    if (!b.width) return;
    const inset = { left: 0, right: 0, top: 0, bottom: 0 };
    // Each panel takes from whichever edge it is against: beside the chart, or above or below it
    for (const r of [b, t]) {
      if (r.width < w * 0.6) { if (r.left > w / 2) inset.right = Math.max(inset.right, w - r.left); else inset.left = Math.max(inset.left, r.right); }
      else if (r.top > h * 0.25) inset.bottom = Math.max(inset.bottom, h - r.top);
    }
    if (s.top < h / 2) inset.top = s.bottom; else inset.bottom = Math.max(inset.bottom, h - s.top);
    const head = document.querySelector('.panel > header')?.getBoundingClientRect();
    this.lid = head?.bottom ?? 0;
    if (head && head.width > w * 0.6) inset.top = Math.max(inset.top, head.bottom);
    this.chart.inset = inset;
  }

  /** One frame of the chart, and its names on top. */
  draw(dt: number): void {
    this.chart.draw(dt);
    if (!this.view) return;
    const c = this.view.campaign;
    const from = berth(c);
    const placed: [x: number, y: number, wide: number, tall: number, stem: number][] = [];
    const rank = (id: Pin['id']) => (id === this.course ? 0 : id === from ? 1 : !(id in STAGES) ? 4 : !c.done.includes(id as StageId) ? 2 : 3);
    const { left, right, top, bottom } = this.chart.inset;
    for (const pin of [...this.chart.pins].sort((a, b) => rank(a.id) - rank(b.id))) {
      const stage = pin.id in STAGES ? (pin.id as StageId) : null;
      const seen = !stage || !STAGES[stage].hidden || c.found.includes(stage) || c.done.includes(stage);
      let tag = this.tags.get(pin.id);
      const inside = pin.x > left + 20 && pin.x < innerWidth - right - 20 && pin.y - pin.r > top + 30 && pin.y - pin.r < innerHeight - bottom - 6;
      const show = pin.on && seen && inside && pin.id !== this.chart.subject;
      if (!show) { if (tag) tag.hidden = true; continue; }
      if (!tag) {
        tag = el('div', 'tag', '', el('b'), el('small'));
        if (stage) tag.onclick = () => this.pick(stage);
        this.tags.set(pin.id, tag);
        this.labels.append(tag);
      }
      const known = !stage || unlocked(c, stage) || c.done.includes(stage);
      const cls = `tag${stage ? (c.done.includes(stage) ? ' done' : known ? ' open' : ' locked') : ' mark'}${stage === from ? ' here' : ''}${stage && stage === this.course ? ' picked' : ''}`;
      if (tag.className !== cls) tag.className = cls;
      const name = stage ? (known ? STAGES[stage].title : 'Uncharted') : MARKS[pin.id]!;
      const [b, sm] = tag.children as unknown as [HTMLElement, HTMLElement];
      if (b.textContent !== name) b.textContent = name;
      const under = stage === from ? 'The Orihime is here' : '';
      if (sm.textContent !== under) sm.textContent = under;
      tag.hidden = false;
      // Names stand on a stem above their world, or hang under it, or climb. One with no room left stays off.
      const [wide, tall] = [name.length * (innerWidth < 900 ? 7.8 : 9) + 26, under ? 48 : 28];
      // Near an edge the name slides along until it fits
      const mid = Math.max(left + wide / 2 + 6, Math.min(innerWidth - right - wide / 2 - 6, pin.x));
      const [over, below] = [pin.y - pin.r - 14, pin.y + pin.r + 38];
      const spots = [over, below, over - 30, over - 60, over - 90];
      const free = (y: number) => y - tall > Math.max(top, this.lid) && y < innerHeight - bottom - 4 && !placed.some(([x, py, w, h, stem]) =>
        (Math.abs(x - mid) < (w + wide) / 2 && y > py - h && y - tall < py)
        || (Math.abs(x - pin.x) < wide / 2 && y > py && y - tall < stem) || (Math.abs(x - pin.x) < w / 2 && y < py && pin.y - pin.r > py - h));
      const was = this.spot.get(pin.id);
      const at = was !== undefined && free(spots[was]!) ? was : spots.findIndex(free);
      if (at < 0) { tag.hidden = true; continue; }
      this.spot.set(pin.id, at);
      const y = spots[at]!;
      const stem = at === 1 ? 0 : Math.max(6, pin.y - pin.r - y - 2);
      placed.push([mid, y, wide, tall, y + stem]);
      tag.style.transform = `translate(${pin.x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      tag.style.setProperty('--dx', `${(mid - pin.x).toFixed(1)}px`);
      tag.style.setProperty('--stem', `${stem.toFixed(0)}px`);
    }
  }
}
