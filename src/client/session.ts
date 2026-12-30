import { startChapter, type ChapterStart } from './chapter.ts';
import type { Trial } from '../sim/drills.ts';
import { HOLD_SECONDS, INTERP_TICKS, Room } from '../net/room.ts';
import { PROTOCOL, type ClientMsg, type ServerMsg, type Snapshot } from '../net/protocol.ts';
import { angleDiff, clamp, lerp } from '../sim/math.ts';
import { stepPlayer } from '../sim/player.ts';
import type { Bag } from '../sim/items.ts';
import type { Campaign, GameEvent, Player, PlayerInput, Profile, World } from '../sim/types.ts';
import type { Action } from '../sim/world.ts';
import { envOf } from '../sim/zone.ts';
import type { Device } from './input.ts';
import type { DeckRoute } from './course.ts';
import { forgetPlace, keepPlace, loadPlace } from './save.ts';

/** Static editions run the simulation in this tab. Vite can omit the WebSocket client. */
export const LOCAL_ONLY = import.meta.env.MODE === 'phone' || import.meta.env.MODE === 'artifact';

/** Snapshots come twenty times a second, so this long without a word means the connection is dead. */
const SILENCE_MS = 8000;

/** One player sitting at this machine. Runs ahead of the server; corrected by snapshots. */
export interface Local {
  pid: number;
  device: Device;
  seq: number;
  unacked: PlayerInput[];
  now: Player | null;
  /** Position last tick, for sub-tick smoothing. */
  px: number;
  py: number;
  /** Leftover prediction error, bled off over a few frames. */
  ex: number;
  ey: number;
}

interface Link {
  send: (m: ClientMsg) => void;
  close: () => void;
  /** Loopback only: advance the in-page server. */
  tick?: (frozen: boolean) => void;
}

export interface SessionEvents {
  onReady: (room: string) => void;
  onClosed: (why: string) => void;
  onNotice: (msg: string) => void;
  onBag: (pid: number) => void;
}

/** What to draw this frame. */
export type View = Omit<Snapshot, 'events'> & { events: GameEvent[] };

export class Session {
  readonly online: boolean;
  readonly trial?: Trial;
  readonly chapter?: ChapterStart;
  /** Navigation belongs to the local screen, never another network peer. */
  route?: DeckRoute;
  room = '';
  rtt = 0;
  /** The connection dropped and we are trying to get back in. */
  lost = false;
  /** This player opened the game, so its story is theirs. */
  host: boolean;
  readonly locals: Local[] = [];
  /** What each player at this machine carries. */
  readonly bags = new Map<number, Bag>();
  /** Loopback only: the live world, for debugging and screenshots. */
  debugWorld: World | null = null;
  /** Loopback only: the world stands still, but menus still work. */
  frozen = false;
  private link: Link;
  private snaps: Snapshot[] = [];
  private playTick = 0;
  private readonly delay: number;
  private readonly devices: Device[];
  /** Who was playing on what before the page was reloaded. */
  private readonly kept: Device[];
  private readonly on: SessionEvents;
  /** Claims our players back after a drop. */
  private token = '';
  /** Our vote to end the current cinematic, in case it is lost with the connection. */
  private readonly ready = new Map<number, Extract<Action, { a: 'ready' }>>();

  constructor(mode: { online: false; trial?: Trial; chapter?: ChapterStart } | { online: true; code: string }, players: { profile: Profile; device: Device }[], campaign: Campaign, on: SessionEvents) {
    this.online = mode.online;
    if (!mode.online) {
      this.trial = mode.trial;
      this.chapter = mode.chapter;
    }
    this.delay = mode.online ? INTERP_TICKS : 1;
    this.on = on;
    this.devices = players.map((p) => p.device);
    const profiles = players.map((p) => p.profile);
    // Reloading the page counts as a drop too: pick up the place this tab had.
    const place = mode.online && mode.code ? loadPlace(mode.code) : null;
    this.token = place?.token ?? '';
    this.host = !mode.online;
    this.kept = place?.devices ?? [];
    this.link = mode.online ? this.dial(mode.code, profiles, campaign) : this.loopback(profiles, campaign);
  }

  /** Couch play is the online game with the server living in this tab. */
  private loopback(profiles: Profile[], campaign: Campaign): Link {
    const room = new Room('', this.trial ? 7017 : (Math.random() * 2 ** 31) | 0, campaign, 1);
    if (this.chapter) startChapter(room.world,this.chapter);
    this.debugWorld = room.world;
    // Clone right away, as a socket would: the room keeps mutating its own objects.
    const seat = room.join((m) => {
      const copy = structuredClone(m);
      queueMicrotask(() => this.receive(copy));
    }, profiles);
    this.trial?.begin(room.world);
    return { send: (m) => seat.receive(m), close: () => seat.leave(), tick: (frozen) => (frozen ? room.sync() : room.tick(this.trial?.tick)) };
  }

  private dial(code: string, players: Profile[], campaign: Campaign): Link {
    if (LOCAL_ONLY) throw new Error('Online co-op requires the game server.');
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
    let ws: WebSocket;
    let heard = 0;
    let lostAt = 0;
    let tries = 0;
    let retry = 0;

    const abandon = () => {
      ws.onopen = ws.onmessage = ws.onclose = null;
      ws.close();
    };
    const finish = (why: string) => {
      clearInterval(pinger);
      this.on.onClosed(why);
    };
    const dropped = () => {
      if (!this.lost) [this.lost, lostAt, tries] = [true, performance.now(), 0];
      if (performance.now() - lostAt > HOLD_SECONDS * 1000) return finish('The connection was lost.');
      retry = window.setTimeout(connect, Math.min(3000, 500 * 2 ** tries++));
    };
    const connect = () => {
      retry = 0;
      heard = performance.now();
      let why = this.room ? '' : 'Could not reach the server.';
      ws = new WebSocket(url);
      ws.onopen = () => {
        if (!this.room) why = 'The connection was lost.';
        // Mid-game, only the players kept for us will do: the profiles we started with are out of date.
        const room = this.room || code;
        ws.send(JSON.stringify({
          t: 'hello', v: PROTOCOL, room, token: this.token, players: this.room ? [] : players,
          ...(!room && { campaign }),
        } satisfies ClientMsg));
        ping();
      };
      ws.onmessage = (e) => {
        heard = performance.now();
        const m = JSON.parse(String(e.data)) as ServerMsg;
        if (m.t === 'replaced') {
          abandon();
          return finish('This game is open in another window.');
        }
        // Turned away: the server closes the connection next.
        if (m.t === 'error' && (!this.room || this.lost)) why = m.msg;
        else this.receive(m);
        if (m.t === 'welcome') why = '';
      };
      // Without a reason to stop, it was an accident: try to get back in.
      ws.onclose = () => (why ? finish(why) : dropped());
    };
    const ping = () => this.send({ t: 'ping', c: Math.round(performance.now()), rtt: this.rtt });
    const pinger = window.setInterval(() => {
      if (retry || !this.room) return;
      if (performance.now() - heard < SILENCE_MS) return ping();
      // A dead network can take minutes to close a socket by itself.
      abandon();
      dropped();
    }, 1000);
    connect();
    return {
      send: (m) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m)),
      close: () => {
        clearInterval(pinger);
        clearTimeout(retry);
        if (ws.readyState === ws.OPEN) {
          this.send({ t: 'bye' });
          forgetPlace();
        }
        abandon();
      },
    };
  }

  private send(m: ClientMsg): void {
    this.link.send(m);
  }

  act(pid: number, act: Action): void {
    if (act.a === 'ready') this.ready.set(pid, act);
    this.send({ t: 'act', pid, act });
  }

  close(): void {
    this.link.close();
  }

  addLocal(profile: Profile, device: Device): void {
    this.devices.push(device);
    this.send({ t: 'add', profile });
  }

  get usedDevices(): Device[] {
    return this.devices;
  }

  private seat(pid: number): void {
    const device = this.devices[this.locals.length] ?? 'keys';
    this.locals.push({ pid, device, seq: 0, unacked: [], now: null, px: 0, py: 0, ex: 0, ey: 0 });
  }

  private welcome(m: Extract<ServerMsg, { t: 'welcome' }>): void {
    const first = !this.lost;
    if (first && m.token && m.token === this.token) this.devices.splice(0, Infinity, ...this.kept);
    [this.room, this.token, this.lost, this.host] = [m.room, m.token, false, m.host];
    for (const pid of m.pids) if (!this.locals.some((l) => l.pid === pid)) this.seat(pid);
    // Somebody may have been joining on this screen just as the connection went.
    this.devices.splice(0, Infinity, ...this.locals.map((l) => l.device));
    this.keep();
    if (first) return this.on.onReady(m.room);
    // Whatever we predicted since the drop never happened.
    for (const l of this.locals) {
      Object.assign(l, { unacked: [], now: null, ex: 0, ey: 0 });
      const pending = this.ready.get(l.pid);
      if (pending) this.act(l.pid, pending);
    }
  }

  private keep(): void {
    if (this.token) keepPlace({ room: this.room, token: this.token, devices: this.devices });
  }

  private receive(m: ServerMsg): void {
    switch (m.t) {
      case 'welcome':
        this.welcome(m);
        break;
      case 'added':
        this.seat(m.pid);
        this.keep();
        break;
      case 'pong': {
        const sample = performance.now() - m.c;
        this.rtt = this.rtt ? lerp(this.rtt, sample, 0.25) : sample;
        break;
      }
      case 'error':
        if (this.devices.length > this.locals.length) this.devices.pop();
        this.on.onNotice(m.msg);
        break;
      case 'bag':
        this.bags.set(m.pid, m.bag);
        this.on.onBag(m.pid);
        break;
      case 'no':
        this.on.onNotice(m.msg);
        break;
      case 'snap':
        for (const [pid, act] of this.ready) if (act.scene !== m.s.scene?.id) this.ready.delete(pid);
        this.snaps.push(m.s);
        if (this.snaps.length > 40) this.snaps.shift();
        this.reconcile(m.s);
        break;
    }
  }

  /** Rewind to the server's word, then replay the inputs it has not seen yet. */
  private reconcile(s: Snapshot): void {
    const env = envOf(s);
    for (const l of this.locals) {
      const truth = s.players.find((p) => p.id === l.pid);
      if (!truth) continue;
      const p = structuredClone(truth);
      l.unacked = l.unacked.filter((i) => i.seq > p.lastSeq);
      for (const i of l.unacked) stepPlayer(p, i, env);
      if (l.now) {
        const ex = l.now.x - p.x;
        const ey = l.now.y - p.y;
        // Small slips are smoothed; big ones are teleports (respawn) and should cut.
        if (Math.hypot(ex, ey) < 140) {
          l.ex += ex;
          l.ey += ey;
          l.px -= ex;
          l.py -= ey;
        } else {
          l.ex = l.ey = 0;
          l.px = p.x;
          l.py = p.y;
        }
      } else {
        l.px = p.x;
        l.py = p.y;
      }
      l.now = p;
    }
  }

  /** One fixed 60 Hz step. */
  step(sample: (l: Local) => Omit<PlayerInput, 'seq'>): void {
    const latest = this.snaps.at(-1);
    // The world holds its breath during a cinematic, so there is nothing to predict.
    if (latest?.scene?.passage && !this.frozen && !this.lost) {
      // Movement on the train and in formation belongs to the scene. Keep
      // the regular player and its prediction queue parked in the room.
      for (const l of this.locals) this.send({ t:'in', pid:l.pid, i:{seq:++l.seq,...sample(l)} });
    } else if (latest && !latest.scene && !this.frozen && !this.lost) {
      const env = envOf(latest);
      for (const l of this.locals) {
        if (!l.now) continue;
        const i: PlayerInput = { seq: ++l.seq, ...sample(l) };
        this.send({ t: 'in', pid: l.pid, i });
        l.unacked.push(i);
        if (l.unacked.length > 120) l.unacked.shift();
        l.px = l.now.x;
        l.py = l.now.y;
        stepPlayer(l.now, i, env);
        l.ex *= 0.85;
        l.ey *= 0.85;
      }
    }
    this.link.tick?.(this.frozen);
    if (!this.frozen) this.playTick++;
  }

  /** Build the frame: locals from prediction, everything else slightly in the past. */
  view(alpha: number): View | null {
    const latest = this.snaps.at(-1);
    if (!latest) return null;
    const goal = latest.tick - this.delay;
    const off = goal - this.playTick;
    this.playTick += Math.abs(off) > 30 ? off : off * 0.06;
    const at = Math.min(this.playTick + alpha, latest.tick);

    // Events fire when the playhead passes the snapshot that carried them.
    const events: GameEvent[] = [];
    while (this.snaps.length > 1 && this.snaps[1]!.tick <= at) events.push(...this.take(this.snaps.shift()!));
    if (this.snaps[0]!.tick <= at) events.push(...this.take(this.snaps[0]!));

    const a = this.snaps[0]!;
    const b = this.snaps[1] ?? a;
    const k = b === a ? 0 : clamp((at - a.tick) / (b.tick - a.tick), 0, 1);
    const ahead = Math.max(0, at - a.tick);
    const mix = <T extends { id: number; x: number; y: number }>(from: T[], to: T[], extra?: (o: T, n: T) => Partial<T>): T[] => {
      const next = new Map(to.map((o) => [o.id, o]));
      return from.map((o) => {
        const n = next.get(o.id);
        if (!n || Math.hypot(n.x - o.x, n.y - o.y) > 200) return o;
        return { ...o, x: lerp(o.x, n.x, k), y: lerp(o.y, n.y, k), ...extra?.(o, n) };
      });
    };

    // A pass crosses most of the screen in a second. Move it on the
    // same sub-tick playhead as its target, without modifying snapshots.
    let sortie = a.sortie;
    if (a.stage === b.stage && a.sortie.flybys && k > 0) {
      for (const p of a.players) {
        const previous = a.sortie.support[p.id];
        const flight = previous?.flight, after = b.sortie.support[p.id]?.flight;
        if (!flight || !after || flight.target !== after.target) continue;
        if (sortie === a.sortie) sortie = { ...a.sortie, support: { ...a.sortie.support } };
        sortie.support[p.id] = { ...previous, flight: { ...flight, age: lerp(flight.age, after.age, k),
          x: lerp(flight.x, after.x, k), y: lerp(flight.y, after.y, k) } };
      }
    }
    let scene = a.scene;
    const before = scene?.passage, after = b.scene?.passage;
    if (scene && before && after && k && before.kind === after.kind && before.restarts === after.restarts) {
      scene = {...scene, passage:{...before,
        vaneX:lerp(before.vaneX,after.vaneX,k), vaneY:lerp(before.vaneY,after.vaneY,k),
        vaneRun:lerp(before.vaneRun,after.vaneRun,k),
        crew:mix(before.crew,after.crew,(o,n)=>({stride:lerp(o.stride,n.stride,k)})),
        enemies:mix(before.enemies,after.enemies),
      }};
    }
    return {
      ...a, sortie, scene,
      players: mix(a.players, b.players, (o, n) => ({ t: o.state === n.state ? o.t + ahead : o.t })).map((p) => {
        const l = this.locals.find((q) => q.pid === p.id);
        if (!l?.now) return p;
        return { ...l.now, x: lerp(l.px, l.now.x, alpha) + l.ex, y: lerp(l.py, l.now.y, alpha) + l.ey };
      }),
      enemies: mix(a.enemies, b.enemies, (o, n) => {
        const ang = Math.atan2(o.dy, o.dx);
        const turn = ang + angleDiff(ang, Math.atan2(n.dy, n.dx)) * k;
        return { t: o.state === n.state ? o.t + ahead : o.t, z: lerp(o.z, n.z, k),
          tx: lerp(o.tx, n.tx, k), ty: lerp(o.ty, n.ty, k), dx: Math.cos(turn), dy: Math.sin(turn) };
      }),
      shots: mix(a.shots, b.shots),
      hazards: mix(a.hazards, b.hazards, (o, n) => ({ r: lerp(o.r, n.r, k), a: o.a + angleDiff(o.a, n.a) * k, delay: Math.max(0, o.delay - ahead) })),
      events,
    };
  }

  private take(s: Snapshot): GameEvent[] {
    const e = s.events;
    s.events = [];
    return e;
  }
}
