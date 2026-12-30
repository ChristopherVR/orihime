import { elapsed, onAir, ORDERS, SIGNALS } from '../sim/rescue.ts';
import { recovered } from '../sim/support.ts';
import { STAGES } from '../sim/stages.ts';
import { TICK_RATE, type Player } from '../sim/types.ts';
import { envOf, inside, type Shape } from '../sim/zone.ts';
import { slotColor } from './colors.ts';
import { decks, DeckRoute, distance, objective, type Point } from './course.ts';
import { button, el, glyph } from './dom.ts';
import type { Session, View } from './session.ts';

const GOLD = '#ffce77', LIGHT = '#81edff';
const ROUTE = 'M19 3L3 10l7 3 3 7 7-17z';
const TOWER = 'M4 18a10 10 0 0 1 0-12M7 15a5 5 0 0 1 0-6m13-3a10 10 0 0 1 0 12m-3-3a5 5 0 0 0 0-6M12 10a2 2 0 1 1-.01 0M12 14v7';
const FRAMES = [[50, 18], [50, 36], [15, 43], [85, 43], [27, 61], [73, 61], [19, 85], [50, 92], [81, 85]] as const;

export function rating(stars: number) {
  const star = el('span', 'sortie-rating', '', ...[1,2,3].map(i =>
    el('i', i <= stars ? 'won' : '', '', glyph('M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z'))));
  star.setAttribute('aria-label', stars+' of 3 stars');
  return star;
}

/** The floor on the map is the very same union the collision test uses.
 * Chart space is fixed, so the deck labels and tap targets scale independently. */
function draw(c: CanvasRenderingContext2D, view: View, pid: number, route?: DeckRoute) {
  const { stage, floor, solid } = envOf(view);
  const hub = stage.mode === 'hub';
  const [w,h] = [840, hub ? 660 : 446];
  const points = floor.flatMap(s => s.kind === 'rect' ? [[s.x0,s.y0],[s.x1,s.y1]] : [[s.x-s.r,s.y-s.r],[s.x+s.r,s.y+s.r]]);
  const xx = points.map(p => p[0]!), yy = points.map(p => p[1]!);
  const [x0,x1,y0,y1] = [Math.min(...xx), Math.max(...xx), Math.min(...yy), Math.max(...yy)];
  const k = Math.min((w - 100)/(x1-x0), (h - 66)/(y1-y0));
  const x = (a: number) => w/2 + (a-(x0+x1)/2)*k;
  const y = (a: number) => h/2 + (a-(y0+y1)/2)*k;
  const plot = (p: Point) => [x(p.x),y(p.y)] as const;
  const visible = (p: Point) => floor.some(f => inside(f,p.x,p.y,0));
  c.setTransform(2,0,0,2,0,0);
  c.clearRect(0,0,w,h);
  c.lineJoin = 'round';
  const path = (areas: Shape[]) => {
    const path = new Path2D();
    for (const s of areas) {
      if (s.kind === 'rect') path.rect(x(s.x0),y(s.y0),(s.x1-s.x0)*k,(s.y1-s.y0)*k);
      else { path.moveTo(x(s.x+s.r),y(s.y)); path.arc(...plot(s),s.r*k,0,Math.PI*2); }
    }
    return path;
  };
  const boundary = path(floor);
  const fade = c.createLinearGradient(0,0,w,h);
  fade.addColorStop(0,'#294f75');
  fade.addColorStop(.6,'#183654');
  fade.addColorStop(1,'#284764');
  c.shadowColor = '#48b3ff59';
  c.shadowBlur = 22;
  c.lineWidth = 4;
  c.strokeStyle = '#68b7e2';
  c.stroke(boundary);
  c.shadowBlur = 0;
  c.fillStyle = fade;
  c.fill(boundary);
  c.save();
  c.clip(boundary);
  c.fillStyle = '#749bc936';
  for (let i = 0; i < w; i+=17) c.fillRect(i,0,1,h);
  for (let i = 0; i < h; i+=17) c.fillRect(0,i,w,1);
  const room = stage.rooms[view.active];
  if (room) {
    const area = path([room.area]);
    c.fillStyle = '#f6996426';
    c.fill(area);
    c.setLineDash([6,5]);
    c.strokeStyle = GOLD;
    c.stroke(area);
    c.setLineDash([]);
  }
  function dot(p: Point, r: number, color: string, stroke = '#071833', width = 2) {
    c.beginPath();
    c.arc(...plot(p),r,0,Math.PI*2);
    c.fillStyle = color;
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.fill(); c.stroke();
  }
  for (const s of solid) dot(s,s.r*k,'#091d35af','#7fbcdd47',1);
  c.restore();
  const actor = view.players.find(p => p.id === pid);
  if (hub && route && actor) {
    c.beginPath();
    c.moveTo(...plot(actor));
    for (const p of route.path(actor)) c.lineTo(...plot(p));
    c.strokeStyle = LIGHT;
    c.lineWidth = 4;
    c.setLineDash([9,6]);
    c.stroke();
    c.setLineDash([]);
    dot(route.pin,10,'#12cde9',LIGHT);
  }
  if (view.stage !== 'orihime') {
    for (const e of view.enemies) {
      if (e.hp <= 0 || e.state === 'dead' || !visible(e)) continue;
      const [x,y] = plot(e);
      c.beginPath();
      c.moveTo(x,y-8); c.lineTo(x+8,y+6); c.lineTo(x-8,y+6); c.closePath();
      c.fillStyle = '#ff836c'; c.strokeStyle='#230f19'; c.lineWidth=2;
      c.fill(); c.stroke();
    }
    for (const [i,b] of stage.chests.entries()) {
      if (!visible(b) || (view.chests & (1 << i))) continue;
      c.fillStyle = GOLD;
      c.fillRect(x(b.x)-5,y(b.y)-5,10,10);
    }
    const target = objective(view);
    if (!room && target && visible(target)) {
      c.save();
      c.translate(...plot(target)); c.rotate(Math.PI/4);
      c.fillStyle = GOLD; c.fillRect(-9,-9,18,18);
      c.strokeStyle = GOLD; c.strokeRect(-13,-13,26,26);
      c.restore();
    }
    for (const [i,s] of SIGNALS[view.stage].entries()) {
      if (!onAir(view.sortie.calls[i]!,s)) continue;
      dot(s,21,'#17ffff23',LIGHT,3);
      dot(s,13,LIGHT);
      c.fillStyle = '#062748';
      c.fillRect(x(s.x)-7,y(s.y)-2,14,4);
      c.fillRect(x(s.x)-2,y(s.y)-7,4,14);
    }
  }
  for (const p of view.players) {
    if (p.id === pid) dot(p,19,'#ffffff25','#fff3da',2);
    dot(p,10,slotColor(p.slot),'#fff3da',3);
  }
}

/** The tactical display remains live in online play, without rebuilding
 * the focused menu or announcing changes to screen readers every tick. */
export class Survey {
  readonly root = el('section','survey');
  private readonly canvas = el('canvas');
  private readonly clock = el('strong');
  private readonly goal = el('b');
  private readonly count = el('span');
  private readonly calls = [el('span'),el('span')];
  private readonly pid: number;
  private readonly session: Session;
  private last = -1;
  private preview?: DeckRoute;
  constructor(view: View, p: Player, session: Session, resume: () => void) {
    this.pid = p.id;
    this.session = session;
    const hub = view.stage === 'orihime';
    this.root.classList.toggle('aboard',hub);
    const paper = el('div','survey-plot','',this.canvas);
    this.canvas.width = 1680;
    this.canvas.height = hub ? 1320 : 892;
    this.canvas.setAttribute('aria-hidden','true');
    const caption = el('div','survey-name','',glyph(ROUTE),el('span','',hub ? 'Deck plan' : 'Tactical map'),this.clock);
    this.root.append(caption,paper);
    const summary = el('div','survey-goal','',this.goal,this.count);
    const order = view.campaign.order;
    if (view.stage === 'orihime') {
      const route = session.route;
      this.clock.textContent = 'Voyage ' + (view.campaign.loop + 1);
      this.goal.textContent = route ? route.pin.what : 'Select a room to set a route';
      this.count.textContent = recovered(view.campaign.records)+' rescued';
      const reset = () => {
        this.goal.textContent = route ? route.pin.what : 'Select a room to set a route';
        this.preview = undefined;
        this.last = -1;
      };
      for (const [i,d] of decks(view).entries()) {
        const set = !!route && distance(route.pin,d.to) < 1;
        const b = button(d.label,'deck-pin',() => {
          session.route = set ? undefined : new DeckRoute({ ...d.to, pid: p.id });
          resume();
        });
        b.dataset.k = 'deck-' + i;
        b.setAttribute('aria-pressed',String(set));
        b.title = set ? 'Remove route' : 'Guide me to '+d.to.what;
        b.style.left = FRAMES[i]![0]+'%';
        b.style.top = FRAMES[i]![1]+'%';
        b.onpointerenter = b.onfocus = () => {
          this.goal.textContent = set ? 'Remove route' : d.to.what;
          this.preview = new DeckRoute({ ...d.to, pid: p.id });
          this.last = -1;
        };
        b.onpointerleave = b.onblur = reset;
        paper.append(b);
      }
      this.root.append(summary);
    } else {
      const legend = el('div','survey-key','',...['You','Enemy','Salvage','SOS'].map(label => el('span','',label)));
      const signals = el('div','survey-calls','',...SIGNALS[view.stage].map((s,i) =>
        el('div','','',glyph(TOWER),el('b','',s.name),this.calls[i]!)));
      this.root.append(legend,summary);
      if (session.chapter!=='duel') this.root.append(signals);
    }
    if (order) {
      const detail = ORDERS[order];
      this.root.append(el('p','survey-order','',el('b','',detail.name),el('span','',detail.effect)));
    }
    this.update(view);
  }

  update(v: View) {
    const now = performance.now();
    if (this.last >= 0 && (!this.session.online || now-this.last < 100)) return;
    this.last = now;
    draw(this.canvas.getContext('2d')!,v,this.pid,this.preview ?? this.session.route);
    if (v.stage === 'orihime') return;
    const run = v.sortie;
    this.clock.textContent = elapsed(run.ticks);
    this.goal.textContent = objective(v)?.what ?? STAGES[v.stage].style;
    this.count.textContent = '+' + (run.earned[this.pid]?.scrap ?? 0) + ' scrap';
    for (const [i,s] of SIGNALS[v.stage].entries()) {
      const status = this.calls[i]!, call = run.calls[i]!;
      const saved = run.signals & (1 << i);
      const live = onAir(call,s);
      const state = saved ? 'aboard' : live ? 'broadcast' : call.left === 0 ? 'lost' : 'waiting';
      status.textContent = saved ? 'Aboard' : live ? Math.ceil(call.left! / TICK_RATE)+' s left' : call.left === 0 ? 'Lost' : 'Standby';
      status.parentElement!.className = state;
    }
  }
}
