import { elapsed, SIGNALS } from '../sim/rescue.ts';
import { rating } from './survey.ts';
import { STAGES, needsJump, nextMission, type StageId } from '../sim/stages.ts';
import type { Player } from '../sim/types.ts';
import { levelOf } from '../sim/items.ts';
import type { Action } from '../sim/world.ts';
import { sfx } from './audio.ts';
import { button, el, glyph } from './dom.ts';
import {
  berth,
  contact,
  daysLeft,
  destination,
  PLACES,
  primary,
  reach,
  REGION,
  requests,
  satellites,
  scaleOf,
  SCALES,
  type Scale,
} from './atlas.ts';
import { calm } from './presentation.ts';
import type { View } from './session.ts';
import { LANDMARKS, areas, type Chart, type Landmark, type Pin } from './three/chart.ts';

/** What the crew knows about each place, and what to bring. */
export const DOSSIER: Record<Exclude<StageId, 'orihime'>, [string, string]> = {
  saturn: [
    'Where the last fleet drew up across the rings, thirty-one ships strong. Its hulls are still turning there.',
    'You fly the old cruiser Magpie. Clear the lane for the courier and outrun the ship pursuing you.',
  ],
  mars: [
    'A dead relay town on the lip of the great canyon. A capsule from Lys came down in the crater north of it.',
    'Pilot a Strider. Hold the crater to recover the capsule, then board the shuttle at the north ridge.',
  ],
  harbor: [
    'Orihime waits beneath the ice. The Regency tracked the shuttle here from Mars.',
    'On foot, blade and gun. Watch for the magenta flash and turn it aside.',
  ],
  moon: [
    'Lunar orbit, and the picket that has kept Earth shut in for three years.',
    'Your first command. She turns slowly, so think ahead. A full charge fires the Dawn Cannon.',
  ],
  jupiter: [
    'The dreadnought that broke the fleet at Saturn is feeding in the storm clouds. We recognise the grapnels in her hull.',
    'Draw lightning onto enemy turrets. Burn clear of the violet ring before it strikes.',
  ],
  nightforge: [
    'A foundry sunk into the far side of Pluto, where the Regency makes its hunters.',
    'Go unseen. Stay out of the cones and the searchlights, and strike from behind.',
  ],
  reef: [
    'Forty wars drifted into one eddy and never left. Some of the hulls are still warm.',
    'Something cloaked is hunting among the wrecks. Watch for the shimmer before it fires.',
  ],
  kharis: [
    'A desert fused to glass by a sun that flared once. The sand between listens for footsteps.',
    'Cross it on skiffs, shooting and ramming, then finish it on foot.',
  ],
  choir: [
    'A nebula that sings on every channel at once. Ships that sing back do not come out.',
    'Weave between the spores. When the song changes, try holding your fire.',
  ],
  gate: [
    "A needle's eye on the edge of the galaxy, wide enough to thread a fleet through. The Noctuary sits in front of it.",
    'Flagship against flagship. Keep the cannon for the moment her shields drop.',
  ],
  box: [
    'A music box somebody carried all the way to Mars. The closer you stand, the larger it gets.',
    'On foot, three inches tall. Everything in here is bigger than you.',
  ],
  penelope: [
    'The escort that held off the dreadnought while the Magpie ran. Dragged here, then cut loose in the Great Red Spot.',
    'Your lamp is your weapon. Hold it on them, and strike while they cannot move.',
  ],
  vault: [
    'A hollow comet with the lights left on. The script on the door says to take what you need and leave a light for the next.',
    'A salvage run. Fill the holds and leave before the lantern wakes.',
  ],
};

export interface Helm {
  act: (a: Action, sound?: string) => void;
  close: () => void;
  back: () => void;
}

const starPath = 'M12 2l2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3L12 2Z';
const locatePath = 'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z';
const backPath = 'M15 5l-7 7 7 7';
const zoomPath = 'M3 12h18M12 3v18';
function control(key: string, name: string, path: string, run: () => void, text = '') {
  const b = el('button', 'map-control', '', glyph(path));
  if (text) b.append(el('span', '', text));
  b.type = 'button';
  b.title = name;
  b.setAttribute('aria-label', name);
  b.dataset.k = key;
  b.onclick = run;
  return b;
}

type Target = Pin['id'];
type Bounds = [left: number, top: number, right: number, bottom: number];
const isStage = (id: Target): id is StageId => id in STAGES;
interface Label {
  button: HTMLButtonElement;
  name: HTMLElement;
  caption: HTMLElement;
  dot: HTMLElement;
  trace: HTMLElement;
  width: number;
  height: number;
  last: number;
}
const regionLore: Partial<Record<Landmark, [string, string]>> = {
  mercury: [
    'Inner orbit · Solar observatory',
    'The night watch recorded seven new stars here. The first sign they were ships was the way they slowed down.',
  ],
  venus: [
    'Inner orbit · Cloud deck',
    'The survey balloons still send us pictures. Above the yellow clouds, each new strand of the Pall casts a line of shadow from pole to pole.',
  ],
  uranus: [
    'Outer orbit · Ice giant',
    'The navigation team checks our heading against the faint rings. From the observation deck they look like a sliver of light standing on end.',
  ],
  neptune: [
    'Outer orbit · Ice giant',
    'The last weather reports from the outer planets are still arriving. A dark storm moves west. The thin band of white clouds beside it is already breaking up.',
  ],
  pall: [
    'Sol · Stellar shroud',
    'The Regency has woven a shell around our sun. The fleet still times its crossings by the last gaps in the weave.',
  ],
  andromeda: [
    'Destination of the expedition',
    'Ilma’s signal came from Lys, two and a half million light years away. The Rimward Gate is our way out of the Milky Way.',
  ],
  triangulum: ['Spiral galaxy · M33', 'A second spiral beyond Andromeda. The navigation team has no safe crossing to its stars.'],
};

/** Spatial navigation for the helm. The journal owns chapter order. */
export class StarChart {
  readonly chart: Chart;
  private readonly shell = el('section', 'atlas');
  private readonly field = el('div', 'atlas-field');
  private readonly labels = el('div', 'atlas-labels');
  private readonly loading = el('div', 'atlas-loading', '', el('i'), el('span', '', 'Locating Orihime'));
  private readonly title = el('h2');
  private readonly subtitle = el('small');
  private readonly legend = el('div', 'atlas-heading', '', this.subtitle, this.title);
  private readonly tools = el('div', 'atlas-tools');
  private readonly gauge = el('div', 'chart-gauge');
  private readonly foot = el('footer', 'atlas-foot');
  private readonly leave = control('exit-chart', 'Close chart', 'M5 5l14 14M19 5 5 19', () => this.helm.back(), 'Exit');
  private readonly wider = control('outward', 'Zoom out', backPath, () => this.step(true), '');
  private readonly frameLabel = el('span');
  private readonly brief = el('aside', 'atlas-brief');
  private readonly tip = el('div', 'atlas-tip');
  private readonly find = el('div', 'atlas-find');
  private readonly tags = new Map<Target, Label>();
  private view!: View;
  private me!: Player;
  private helm!: Helm;
  private selected: Target | null = null;
  private requested: StageId | null = null;
  private from: StageId = 'harbor';
  private next: StageId | undefined;
  private bounds = { x: 0, y: 0, w: 0, h: 0 };
  private reserved?: Bounds[];
  private gestureMoved = false;
  private gamepad = false;
  private readonly pointers = new Map<number, [number, number]>();
  private readonly radar = control('recenter', 'Locate Orihime', locatePath, () => this.locate());
  private readonly objective = control('objective', 'Locate current objective', starPath, () => {
    if (this.next) this.pick(this.next);
  });
  private readonly originName = el('b');
  private readonly objectiveName = el('b');
  private readonly zoomIn = control('zoom-in', 'Zoom in', zoomPath, () => this.step(false));
  private readonly zoomOut = control('zoom-out', 'Zoom out', 'M3 12h18', () => this.step(true));

  constructor(chart: Chart) {
    this.chart = chart;
    chart.calm = calm;
    chart.onScale = (s) => this.show(s);
    chart.onSelect = (id) => this.pick(id);
    this.field.setAttribute('aria-label', 'Star chart');
    this.brief.setAttribute('aria-live', 'polite');
    this.wider.append(this.frameLabel);
    this.legend.append(this.wider);
    this.gauge.setAttribute('aria-hidden', 'true');
    this.gauge.append(
      el('i'),
      ...SCALES.map((s) => {
        const tick = el('i');
        tick.dataset.scale = s;
        return tick;
      }),
    );
    this.tools.append(this.zoomIn, this.gauge, this.zoomOut);
    this.radar.append(el('span', '', '', el('small', '', 'Orihime'), this.originName));
    this.objective.append(el('span', '', '', el('small', '', 'Objective'), this.objectiveName));
    this.foot.append(this.radar, this.tip, this.objective);
    this.loading.setAttribute('role', 'status');
    this.field.append(this.loading, this.labels, this.legend, this.find, this.tools, this.foot, this.leave);
    this.shell.append(this.field, this.brief);
    this.hands();
    addEventListener('resize', () => {
      if (!this.shell.isConnected || !this.shell.offsetWidth) return;
      this.frame();
      this.chart.refit();
    });
  }

  private hands() {
    const field = this.field,
      points = this.pointers;
    const span = () => {
      const [a, b] = [...points.values()];
      return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
    };
    let movement = 0,
      wheelCrossing = -Infinity;
    const zoom = (factor: number, x: number, y: number, over?: Target) => {
      const before = this.chart.goal,
        target = this.selected;
      this.chart.zoom(factor, x, y, over);
      if (before !== this.chart.goal || target !== this.selected) wheelCrossing = performance.now();
    };
    const marker = (e: Event) => (e.target as Element).closest<HTMLElement>('[data-pin]');
    field.addEventListener('contextmenu', (e) => e.preventDefault());
    field.addEventListener('pointerdown', (e) => {
      if (this.gamepad) {
        this.gamepad = false;
        this.mark();
      }
      const b = (e.target as Element).closest('button');
      if (b && !b.dataset.pin) return;
      if (points.size === 0) {
        this.gestureMoved = false;
        movement = 0;
      } else this.gestureMoved = true;
      (b ?? field).setPointerCapture(e.pointerId);
      points.set(e.pointerId, [e.clientX, e.clientY]);
    });
    field.addEventListener('pointermove', (e) => {
      const prev = points.get(e.pointerId);
      if (!prev) {
        if (!points.size && e.pointerType === 'mouse') {
          const over = this.chart.hit(e.clientX, e.clientY, 6);
          field.classList.toggle('over-body', !!over);
          for (const [id, t] of this.tags) t.button.classList.toggle('over-planet', id === over?.id);
        }
        return;
      }
      const before = span(),
        dx = e.clientX - prev[0],
        dy = e.clientY - prev[1];
      movement += Math.hypot(dx, dy);
      points.set(e.pointerId, [e.clientX, e.clientY]);
      if (movement > 5) this.gestureMoved = true;
      if (this.gestureMoved && marker(e) && !field.hasPointerCapture(e.pointerId)) field.setPointerCapture(e.pointerId);
      if (!this.gestureMoved) return;
      const [a, b] = [...points.values()];
      if (a && b) {
        const width = span();
        if (before > 2 && width > 2 && performance.now() - wheelCrossing > 260)
          zoom(Math.min(1.26, Math.max(0.79, before / width)), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      } else this.chart.drag(dx, dy, e.shiftKey || !!(e.buttons & 2));
    });
    field.addEventListener('pointerup', (e) => {
      if (!points.delete(e.pointerId) || marker(e) || this.gestureMoved || e.button !== 0) return;
      const body = this.chart.hit(e.clientX, e.clientY);
      if (body && body.id === this.chart.subject) return;
      if (body) this.pick(body.id);
      else if (this.selected) this.show(this.chart.goal);
    });
    field.addEventListener('pointercancel', (e) => points.delete(e.pointerId));
    field.addEventListener('lostpointercapture', (e) => {
      if (!field.hasPointerCapture(e.pointerId)) points.delete(e.pointerId);
    });
    field.addEventListener(
      'wheel',
      (e) => {
        if (this.gamepad) {
          this.gamepad = false;
          this.mark();
        }
        e.preventDefault();
        const factor = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1;
        const amount = Math.min(290, Math.max(-290, e.deltaY * factor));
        // Ignore inertial ticks from a touchpad while the new sky comes into view.
        if (performance.now() - wheelCrossing < 220) return;
        zoom(Math.exp(amount * 0.00264), e.clientX, e.clientY, marker(e)?.dataset.pin as Target | undefined);
      },
      { passive: false },
    );
  }

  /** Journal links frame a particular contact on the next open. */
  locateNext(id: StageId) {
    this.requested = id;
  }
  page(view: View, me: Player, helm: Helm, fresh: boolean): Node[] {
    this.view = view;
    this.me = me;
    this.helm = helm;
    this.loading.hidden = this.chart.ready;
    if (!this.chart.ready) void this.chart.prepare();
    const c = view.campaign;
    this.next = nextMission(c);
    this.from = view.stage === 'orihime' ? berth(c) : view.stage;
    if (fresh) {
      this.selected = this.requested;
      this.requested = null;
      this.pointers.clear();
      this.gestureMoved = false;
      this.chart.reset(scaleOf(this.from));
      for (const tag of this.tags.values()) tag.button.hidden = true;
    }
    this.plot();
    this.updateBrief();
    this.mark();
    requestAnimationFrame(() => {
      if (!this.shell.isConnected) return;
      this.frame();
      if (fresh) {
        this.chart.reset(scaleOf(this.from));
        if (this.selected) this.inspect(this.selected);
      }
      this.mark();
    });
    return [this.shell];
  }
  private plot() {
    const c = this.view.campaign;
    if (!this.chart.ready) return;
    this.chart.set(c, this.from, this.selected && isStage(this.selected) ? destination(c, this.selected) : null);
  }
  private pick(id: Target) {
    if (!isStage(id) && areas[id]) return this.show(areas[id]!);
    this.selected = id;
    sfx('ui_move', 0.43);
    this.plot();
    this.updateBrief();
    this.frame();
    this.inspect(id);
    this.mark();
    this.brief.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
  }
  private inspect(id: Target) {
    if (!isStage(id)) return this.chart.focus(id);
    const c = this.view.campaign;
    const target = destination(c, id);
    this.chart.focus(target ?? id, !!target || scaleOf(id) === 'sol');
  }
  private show(s: Scale) {
    this.selected = null;
    this.plot();
    this.updateBrief();
    this.frame();
    this.chart.overview(s);
    sfx('ui_ok', 0.35);
    this.mark();
    this.radar.focus({ preventScroll: true });
  }
  private locate() {
    this.pick(this.from);
  }
  /** The right stick moves the camera. The left stays available for focus. */
  stick(x: number, y: number, dt: number) {
    const radius = Math.hypot(x, y);
    if (!dt || !(radius > 0.22)) return;
    if (!this.gamepad) {
      this.gamepad = true;
      this.mark();
    }
    const { w, h } = this.bounds;
    const speed = this.selected ? 426 : Math.min(w, h) * 0.86;
    const delta = (speed * Math.min(dt, 0.05) * ((Math.min(1, radius) - 0.22) / 0.78) ** 1.5) / radius;
    this.chart.drag(-x * delta, -y * delta);
  }
  step(out: boolean) {
    if (!out && this.selected) {
      const { x, y, w, h } = this.bounds;
      this.chart.zoom(0.71, x + w / 2, y + h / 2);
    } else if (!out && this.chart.goal === 'sol') {
      const goal = this.next && scaleOf(this.next) === 'sol' ? this.next : scaleOf(this.from) === 'sol' ? this.from : 'harbor';
      this.pick(goal);
    } else this.chart.level(out);
  }
  back() {
    if (!this.selected) return false;
    this.show(this.chart.goal);
    return true;
  }
  private mark() {
    this.reserved = undefined;
    const s = this.chart.goal;
    this.title.textContent = REGION[s];
    this.subtitle.textContent = {
      sol: 'Planetary system',
      near: 'Stellar neighbourhood',
      galaxy: 'Galactic survey',
      group: 'Intergalactic survey',
    }[s];
    const up = SCALES[SCALES.indexOf(s) + 1];
    this.wider.hidden = !up || !!this.selected;
    this.frameLabel.textContent = up ? REGION[up] : '';
    if (up) {
      this.wider.title = 'Zoom out to ' + REGION[up];
      this.wider.setAttribute('aria-label', this.wider.title);
    }
    this.gauge.querySelectorAll('i').forEach((i) => i.classList.toggle('current', this.selected ? !i.dataset.scale : i.dataset.scale === s));
    this.zoomOut.disabled = !up && !this.selected;
    this.originName.textContent = PLACES[this.from].name;
    this.objective.hidden = !this.next;
    this.objectiveName.textContent = this.next ? PLACES[this.next].name : '';
    const touch = matchMedia('(pointer:coarse)').matches;
    const action = this.selected ? 'Orbit' : 'Pan';
    if (this.gamepad) {
      this.tip.replaceChildren(el('span', '', 'LB / RB   Zoom'), el('span', '', 'Right stick   ' + action));
      return;
    }
    this.tip.replaceChildren(
      el(
        'span',
        '',
        '',
        glyph('M12 3h.02A6 6 0 0 1 18 9v6a6 6 0 0 1-12 0V9a6 6 0 0 1 6-6z M12 6v4'),
        el('b', '', touch ? 'Pinch to zoom' : 'Scroll to zoom'),
      ),
      el(
        'span',
        '',
        '',
        glyph('M3 12h18m-18 0 3-3m-3 3 3 3m15-3-3-3m3 3-3 3M12 3v18m0-18-3 3m3-3 3 3m-3 15-3-3m3 3 3-3'),
        el('b', '', `Drag to ${action.toLowerCase()}`),
      ),
    );
  }
  private updateBrief() {
    const view = this.view,
      c = view.campaign,
      hub = view.stage === 'orihime',
      id = this.selected;
    this.shell.classList.toggle('has-target', !!id);
    this.find.replaceChildren();
    this.brief.hidden = !id;
    this.brief.replaceChildren();
    this.radar.toggleAttribute('data-first', !id);
    if (!id) {
      if (!hub && c.done.includes('harbor')) {
        const home = button('Return to ship', 'map-return', () => {
          this.helm.act({ a: 'home' });
          this.helm.close();
        });
        home.disabled = view.active >= 0;
        home.dataset.k = 'home';
        this.find.append(home);
      }
      if (hub && view.players.length > 1) {
        const wheel = view.players.find((o) => o.id === view.helm);
        const take = button(view.helm === this.me.id ? 'At the helm' : 'Take the helm', 'map-return', () => this.helm.act({ a: 'helm' }));
        take.disabled = view.helm === this.me.id;
        take.title = `${wheel?.name ?? 'Nobody'} flies the ship in fleet battles.`;
        take.dataset.k = 'helm';
        this.find.append(take);
      }
      return;
    }
    const back = control('wide', 'Back to map', 'M14 6l-6 6 6 6', () => this.show(this.chart.goal), 'Map');
    back.classList.add('map-back');
    back.dataset.first = '';
    const content = el('div', 'flight-notes');
    const actions = el('div', 'flight-actions');
    this.brief.append(content, actions);
    const heading = (type: string, title: string, where: string) => {
      content.append(el('div', 'flight-top', '', back, el('small', '', type)), el('h2', '', title), el('p', 'flight-place', where));
    };
    if (!isStage(id)) {
      const data = regionLore[id];
      if (!data) return;
      heading('Observation', LANDMARKS[id].name, data[0]);
      content.append(el('p', '', data[1]));
      actions.append(
        button(id === 'andromeda' ? 'Locate Rimward Gate' : 'Back to chart', '', () =>
          id === 'andromeda' ? this.pick('gate') : this.show(this.chart.goal),
        ),
      );
      return;
    }
    if (id === 'orihime') return;
    const stage = STAGES[id];
    const planet = PLACES[id];
    const access = contact(c, id),
      dest = destination(c, id);
    const optional = stage.hidden;
    const jobs = requests(c, id);
    const name = access === 'signal' ? planet.signal![0] : planet.name;
    const state =
      access === 'locked'
        ? 'Out of range'
        : access === 'signal'
          ? 'Unidentified signal'
          : c.done.includes(id)
            ? 'Visited'
            : optional
              ? 'Side mission'
              : id === this.next
                ? 'Main objective'
                : 'Destination';
    const where = access === 'signal' && dest ? `Source near ${PLACES[dest].name}` : access === 'locked' ? REGION[planet.scale] : stage.title;
    heading(state, name, where);
    if (!dest) {
      const via = stage.needs.find((n) => !c.done.includes(n));
      content.append(
        el(
          'p',
          '',
          via
            ? `The navigators need the charts from ${PLACES[via].name} to plot this crossing.`
            : 'Our instruments cannot resolve a landing here yet.',
        ),
      );
      if (via) actions.append(button(`Locate ${PLACES[via].name}`, '', () => this.pick(via)));
      return;
    }
    const target = STAGES[dest];
    const jump = needsJump(this.from, dest);
    if (access === 'signal') {
      content.append(el('p', '', jobs[0]?.what ?? planet.signal![1]));
      content.append(
        el('p', 'flight-how', `Enter through ${target.title}. Once you’ve found the entrance, you can return directly from the chart.`),
      );
    } else {
      content.append(el('p', '', DOSSIER[id][0]));
      if (jobs.length) content.append(el('p', 'flight-job', '', glyph(starPath), el('span', '', jobs.map((q) => q.name).join(' · '))));
    }
    const field = (name: string, value: string, alert = false) => el('div', alert ? 'grim' : '', '', el('dt', '', name), el('dd', '', value));
    content.append(
      el(
        'dl',
        'flight-data',
        '',
        field('Distance', dest === this.from ? 'Here' : reach(this.from, dest)),
        field('Transit', jump ? 'Jump drive' : 'Engines'),
        field('Earth', `${daysLeft(c, dest)} days left`),
        field('Threat', `Level ${target.level}`, levelOf(this.me.stats) + 1 < target.level),
      ),
    );
    if (access === 'open') {
      const log = c.records[id];
      const rescue = el('section','route-record','',
        el('div','', '', el('b','', log ? 'Best run' : 'Distress calls'),
          ...(log?[rating(log.stars),el('strong','',elapsed(log.ticks))]:[el('small','','Up to +1 core')])),
        el('div','', '', ...SIGNALS[id].map((s,i)=>{
          const saved = !!((log?.signals ?? 0) & (1<<i));
          const tag = el('span',saved?'aboard':'','',glyph(saved?'M4 12l5 5 11-11':'M12 2a10 10 0 1 1-.01 0M12 7v10M7 12h10'),document.createTextNode(s.name));
          tag.setAttribute('aria-label',s.name+(saved?' · Rescued':' · Awaiting rescue'));
          return tag;
        })));
      content.append(rescue,el('p', 'flight-how', DOSSIER[id][1]));
      const parent = primary(id);
      const related = parent ? [parent] : satellites(id);
      for (const k of related) {
        const status = contact(c, k);
        if (status === 'hidden') continue;
        const b = control(
          `related-${k}`,
          `Inspect ${PLACES[k].name}`,
          parent ? locatePath : starPath,
          () => this.pick(k),
          status === 'signal' ? PLACES[k].signal![0] : PLACES[k].name,
        );
        b.classList.add('map-related');
        if (status === 'signal') b.setAttribute('aria-label', PLACES[k].signal![0]);
        content.append(b);
      }
    }
    const title = access === 'signal' ? `Set course for ${PLACES[dest].name}` : jump ? 'Set course and jump' : 'Set course';
    if (hub) {
      const go = button(title, 'main', () => this.helm.act({ a: 'travel', to: dest }, 'warp'));
      delete back.dataset.first;
      go.dataset.first = '';
      go.dataset.k = 'go';
      go.dataset.to = dest;
      actions.append(go);
    } else if (c.done.includes('harbor')) {
      const home = button('Return to ship', '', () => {
        this.helm.act({ a: 'home' });
        this.helm.close();
      });
      home.dataset.k = 'home';
      home.disabled = view.active >= 0;
      actions.append(el('small', '', 'Set a course from the helm aboard Orihime.'), home);
    } else {
      actions.append(el('small', '', 'The helm is available once Orihime is free of the ice.'));
    }
  }

  private frame() {
    const r = this.field.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.reserved = undefined;
    this.bounds = { x: r.left, y: r.top, w: r.width, h: r.height };
    const dock = this.foot.getBoundingClientRect();
    const heading = this.legend.getBoundingClientRect();
    this.chart.inset = {
      left: r.left,
      right: innerWidth - r.right,
      top: r.top + Math.min(heading.height * 0.55, 42),
      bottom: innerHeight - r.bottom + (dock.height ? Math.min(r.height * 0.15, Math.max(0, r.bottom - dock.top - 8)) : 0),
    };
    for (const t of this.tags.values()) t.width = 0;
  }

  private create(id: Target): Label {
    const name = el('b'),
      caption = el('small'),
      dot = el('i', 'map-dot'),
      trace = el('i', 'map-leader');
    const b = el('button', 'map-pin', '', dot, trace, name, caption);
    b.type = 'button';
    b.dataset.pin = id;
    b.dataset.k = isStage(id) ? `star-${id}` : `mark-${id}`;
    b.onclick = (e) => {
      if (!e.detail || !this.gestureMoved) this.pick(id);
    };
    this.labels.append(b);
    const tag = { button: b, name, caption, dot, trace, width: 0, height: 0, last: -1 };
    this.tags.set(id, tag);
    return tag;
  }
  private label(p: Pin): Label {
    const id = p.id;
    const tag = this.tags.get(id) ?? this.create(id);
    const c = this.view.campaign;
    let title: string,
      caption = '',
      label: string,
      status = '';
    if (isStage(id)) {
      const info = PLACES[id],
        a = contact(c, id);
      const extra = STAGES[id].hidden;
      title = a === 'signal' ? info.signal![0] : info.name;
      status = a === 'signal' || extra ? 'side' : a === 'locked' ? 'locked' : id === this.from ? 'here' : id === this.next ? 'goal' : 'visited';
      caption =
        a === 'signal'
          ? 'Signal'
          : id === this.from
            ? 'Orihime'
            : id === this.next
              ? 'Objective'
              : extra
                ? c.done.includes(id)
                  ? 'Visited'
                  : 'Side mission'
                : requests(c, id).length
                  ? 'Crew request'
                  : '';
      label = [title, ...(a === 'open' ? [STAGES[id].title] : []), caption].filter(Boolean).join(', ');
    } else {
      const below = areas[id];
      title = LANDMARKS[id].name;
      status = below ? 'region' : 'landmark';
      if (below) caption = 'Explore';
      if (id === 'andromeda') caption = 'Lys';
      label = title + (below ? ' · Zoom in' : ' · Inspect');
    }
    const button = tag.button;
    if (button.getAttribute('aria-label') !== label || button.dataset.state !== status) {
      tag.name.textContent = title;
      tag.caption.textContent = caption;
      button.setAttribute('aria-label', label);
      button.dataset.state = status;
      tag.width = 0;
    }
    button.hidden = false;
    if (!tag.width) {
      tag.width = button.offsetWidth;
      tag.height = button.offsetHeight;
      tag.last = -1;
    }
    return tag;
  }
  /** Place labels around projected bodies, retaining their last free
   * position as the view moves. Leaders end at the actual projected limb. */
  draw(dt: number) {
    if (!this.view || !this.chart.ready) return;
    if (!this.loading.hidden) {
      this.loading.hidden = true;
      this.plot();
      this.frame();
      if (this.selected) this.inspect(this.selected);
    }
    this.chart.draw(dt);
    const { x: x0, y: y0, w, h } = this.bounds;
    if (!w || !h) return;
    const compact = w <= 760 || h <= 520;
    // The space between the two bottom shortcuts is valuable on a phone.
    // Read their actual footprints only when the instruments change.
    if (!this.reserved) {
      this.reserved = [];
      for (const ui of [this.legend, this.tools, this.find, this.leave, this.tip, this.radar, this.objective]) {
        const r = ui.getBoundingClientRect();
        if (r.width && r.height) this.reserved.push([r.left - x0 - 3, r.top - y0 - 3, r.right - x0 + 3, r.bottom - y0 + 3]);
      }
    }
    const placed = [...this.reserved];
    const stage = this.selected && isStage(this.selected) ? this.selected : null;
    const rank = (id: Target) =>
      id === this.next ? 0 : id === this.from ? 1 : !isStage(id) ? (areas[id] ? 2 : id === 'pall' ? 5 : 6) : STAGES[id].hidden ? 4 : 3;
    const visible = new Set<Target>();
    const pins = this.chart.pins.filter((p) => p.on);
    for (const p of pins.sort((a, b) => rank(a.id) - rank(b.id))) {
      const { id } = p;
      if (id === this.chart.subject || id === this.selected) continue;
      if (this.selected && (!stage || !isStage(id) || primary(id) !== stage)) continue;
      const x = p.x - x0,
        y = p.y - y0;
      if (x < 4 || x > w - 4 || y < 4 || y > h - 3) continue;
      const tag = this.label(p);
      const half = tag.width * 0.5,
        tall = tag.height;
      const r = Math.max(8, Math.min(p.r, Math.min(h, w) * 0.29));
      const gap = compact ? 7 : 11,
        dist = r + gap + tall * 0.5;
      const dx = r + gap + half;
      const choices = [
        [0, -dist],
        [0, dist],
        [dx, 0],
        [-dx, 0],
        [dx, -dist],
        [-dx, dist],
        [dx, dist],
        [-dx, -dist],
        [0, -dist - tall - 8],
        [0, dist + tall + 8],
        [dx, -dist - tall],
        [-dx, -dist - tall],
        [dx, dist + tall],
        [-dx, dist + tall],
        [dx + half, 0],
        [-dx - half, 0],
        [dx + half, -dist],
        [-dx - half, -dist],
        [dx + half, dist],
        [-dx - half, dist],
        [dx + half, -dist - tall],
        [-dx - half, -dist - tall],
        [dx + half, dist + tall],
        [-dx - half, dist + tall],
        [0, -dist - 2 * tall - 14],
        [0, dist + 2 * tall + 14],
      ] as const;
      const left = half + 5,
        right = w - half - 5;
      let px = 0,
        py = 0;
      const fit = (i: number) => {
        const [a, b] = choices[i]!;
        px = Math.max(left, Math.min(right, x + a));
        py = y + b;
        const x1 = px - half,
          x2 = px + half,
          y1 = py - tall * 0.5,
          y2 = py + tall * 0.5;
        if (y1 < 5 || y2 > h - 3 || right < left) return false;
        if (placed.some(([l, t, r, b]) => x2 + 3 > l && x1 - 3 < r && y2 + 3 > t && y1 - 3 < b)) return false;
        if (Math.abs(x - px) < half + 6 && Math.abs(y - py) < tall * 0.5 + 5) return false;
        return !pins.some((q) => {
          if (q === p || q.id === this.chart.subject) return false;
          const xGap = Math.max(0, Math.abs(q.x - x0 - px) - half);
          const yGap = Math.max(0, Math.abs(q.y - y0 - py) - tall * 0.5);
          const radius = Math.min(compact ? 30 : 74, q.r * 0.96) + 3;
          return xGap * xGap + yGap * yGap < radius * radius;
        });
      };
      let k = tag.last;
      if (k < 0 || !fit(k)) k = choices.findIndex((_, i) => fit(i));
      if (k < 0) {
        tag.button.hidden = true;
        continue;
      }
      tag.last = k;
      visible.add(id);
      placed.push([px - half, py - tall * 0.5, px + half, py + tall * 0.5]);
      const d = Math.hypot(px - x, py - y);
      const a = Math.atan2(py - y, px - x);
      const radius = Math.min(r, d * 0.77);
      tag.button.style.transform = `translate3d(${(px - half).toFixed(1)}px,${(py - tall * 0.5).toFixed(1)}px,0)`;
      tag.dot.style.transform = `translate(${(x - px).toFixed(1)}px,${(y - py).toFixed(1)}px)`;
      tag.dot.style.width = tag.dot.style.height = (r * 2 + 6).toFixed(1) + 'px';
      tag.trace.style.width = Math.max(0, d - radius).toFixed(1) + 'px';
      tag.trace.style.transform = `rotate(${a + Math.PI}rad)`;
    }
    for (const [id, t] of this.tags) if (!visible.has(id)) t.button.hidden = true;
  }
}
