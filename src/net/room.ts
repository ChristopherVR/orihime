import { clamp } from '../sim/math.ts';
import { TICK_RATE, type Campaign, type PlayerInput, type Profile, type World } from '../sim/types.ts';
import { act, addPlayer, createWorld, parkPlayer, removePlayer, returnPlayer, stepWorld } from '../sim/world.ts';
import type { ClientMsg, ServerMsg, Snapshot } from './protocol.ts';

/** Snapshots per second = 60 / SNAP_EVERY online. Loopback sends every tick. */
export const SNAP_EVERY = 3;
/** Ticks the client renders remote things in the past. */
export const INTERP_TICKS = 7;
/** Most ticks of dodge forgiveness a slow connection can earn. */
const MAX_GRACE = 14;
const MAX_QUEUE = 24;
/** How long a dropped player's place is kept: enough to restart a router or a browser. */
export const HOLD_SECONDS = 120;

interface Seat {
  queue: PlayerInput[];
  /** Input allowance: refills one per tick, so sending faster never means moving faster. */
  credit: number;
  starved: number;
}

interface Peer {
  host: boolean;
  send: (m: ServerMsg) => void;
  pids: number[];
  /** Claims these players back after a drop. Empty: they are gone as soon as the connection is. */
  token: string;
}

export interface Connection {
  receive: (m: ClientMsg) => void;
  /** The connection is gone, on purpose or not. */
  leave: () => void;
}

export function snapshot(w: World): Snapshot {
  return {
    sortie: w.sortie,
    tick: w.tick, stage: w.stage, done: w.done, open: w.open, broken: w.broken, active: w.active, campaign: w.campaign,
    players: w.players,
    enemies: w.enemies.map(({ mem: _mem, ...e }) => ({ ...e, x: round(e.x), y: round(e.y), z: round(e.z), vx: round(e.vx), vy: round(e.vy) })),
    shots: w.shots.map((b) => ({ ...b, x: round(b.x), y: round(b.y), vx: round(b.vx), vy: round(b.vy), hit: [] })),
    hazards: w.hazards.map((h) => ({ ...h, x: round(h.x), y: round(h.y), struck: [] })),
    pickups: w.pickups, rocks: w.rocks, chests: w.chests, lamp: w.lamp, wave: w.wave, alarm: w.alarm, siege: w.siege, recovery: w.recovery, helm: w.helm, scene: w.scene, complete: w.complete, wipe: w.wipe,
    events: w.events,
  };
}
const round = (v: number) => Math.round(v * 10) / 10;

const newSeat = (): Seat => ({ queue: [], credit: 0, starved: 0 });

/** One party's game. Knows nothing about sockets or browsers. */
export class Room {
  readonly code: string;
  readonly world: World;
  private readonly snapEvery: number;
  private readonly seats = new Map<number, Seat>();
  private readonly peers = new Set<Peer>();
  private opened = false;
  /** Dropped players by token, and the ticks left to claim them. */
  private readonly held = new Map<string, { pids: number[]; ticks: number; host: boolean }>();

  constructor(code: string, seed: number, campaign: Campaign, snapEvery = SNAP_EVERY) {
    this.code = code;
    this.world = createWorld(seed, campaign);
    this.snapEvery = snapEvery;
  }

  /** Nobody is here and nobody can come back. */
  get empty(): boolean {
    return this.peers.size === 0 && this.held.size === 0;
  }

  /** Nobody is here, but somebody still might come back. */
  get deserted(): boolean {
    return this.peers.size === 0 && this.held.size > 0;
  }

  get playerCount(): number {
    return this.world.players.length + this.world.away.length;
  }

  /** Attach a connection. One connection can hold several couch players. A `token` lets them come back after a drop. */
  join(send: Peer['send'], profiles: Profile[], token = ''): Connection {
    const peer: Peer = { send, pids: [], token, host: !this.opened };
    this.opened = true;
    for (const p of profiles) this.seat(peer, p);
    return this.attach(peer);
  }

  /** Give a returning connection its players back. Null if they are not kept here. */
  resume(send: Peer['send'], token: string): Connection | null {
    if (!token) return null;
    // The player often notices a dead connection before the server does, so the new one takes over.
    const old = [...this.peers].find((p) => p.token === token);
    if (old) {
      this.detach(old);
      old.send({ t: 'replaced' });
    }
    const held = this.held.get(token);
    if (!held) return null;
    this.held.delete(token);
    for (const pid of held.pids) {
      this.seats.set(pid, newSeat());
      returnPlayer(this.world, pid);
    }
    return this.attach({ send, pids: held.pids, token, host: held.host });
  }

  private attach(peer: Peer): Connection {
    this.peers.add(peer);
    peer.send({ t: 'welcome', room: this.code, pids: [...peer.pids], token: peer.token, host: peer.host });
    return { receive: (m) => this.receive(peer, m), leave: () => this.detach(peer) };
  }

  private detach(peer: Peer): void {
    if (!this.peers.delete(peer)) return;
    if (!peer.token || !peer.pids.length) {
      for (const pid of [...peer.pids]) this.unseat(peer, pid);
      return;
    }
    for (const pid of peer.pids) {
      this.seats.delete(pid);
      parkPlayer(this.world, pid);
    }
    this.held.set(peer.token, { pids: peer.pids, ticks: HOLD_SECONDS * TICK_RATE, host: peer.host });
  }

  private expire(): void {
    for (const [token, h] of this.held) {
      if (--h.ticks > 0) continue;
      this.held.delete(token);
      for (const pid of h.pids) removePlayer(this.world, pid);
    }
  }

  private seat(peer: Peer, profile: Profile): number | null {
    const p = addPlayer(this.world, profile);
    if (!p) return null;
    peer.pids.push(p.id);
    this.seats.set(p.id, newSeat());
    return p.id;
  }

  private unseat(peer: Peer, pid: number): void {
    peer.pids = peer.pids.filter((id) => id !== pid);
    this.seats.delete(pid);
    removePlayer(this.world, pid);
  }

  private receive(peer: Peer, m: ClientMsg): void {
    // A connection that was taken over may still have messages on the way.
    if (!this.peers.has(peer)) return;
    switch (m.t) {
      case 'in': {
        const seat = peer.pids.includes(m.pid) ? this.seats.get(m.pid) : undefined;
        if (!seat) return;
        seat.queue.push(m.i);
        if (seat.queue.length > MAX_QUEUE) seat.queue.shift();
        break;
      }
      case 'act': {
        if (!peer.pids.includes(m.pid)) return;
        if (!peer.host && (m.act.a === 'again' || m.act.a === 'difficulty')) {
          return peer.send({ t: 'no', pid: m.pid, msg: 'Only the host can change the voyage settings.' });
        }
        const why = act(this.world, m.pid, m.act);
        if (why) peer.send({ t: 'no', pid: m.pid, msg: why });
        break;
      }
      case 'add': {
        const pid = this.seat(peer, m.profile);
        peer.send(pid === null ? { t: 'error', msg: 'The party is full.' } : { t: 'added', pid });
        break;
      }
      case 'drop':
        if (peer.pids.length > 1 && peer.pids.includes(m.pid)) this.unseat(peer, m.pid);
        break;
      case 'ping': {
        peer.send({ t: 'pong', c: m.c });
        const lag = m.rtt < 5 ? 0 : (m.rtt / 1000) * TICK_RATE + INTERP_TICKS;
        for (const p of this.world.players) if (peer.pids.includes(p.id)) p.grace = Math.round(clamp(lag, 0, MAX_GRACE));
        break;
      }
      case 'bye':
        peer.token = '';
        this.detach(peer);
        break;
      case 'hello':
        break;
    }
  }

  tick(advance = stepWorld): void {
    this.expire();
    // With everyone gone the game waits, rather than letting the ship be lost with nobody aboard.
    if (!this.peers.size) return;
    const inputs = new Map<number, PlayerInput[]>();
    for (const p of this.world.players) {
      const seat = this.seats.get(p.id)!;
      seat.credit = Math.min(seat.credit + 1, 10);
      const take: PlayerInput[] = [];
      // Drain at most two per tick so a burst after a hiccup catches up smoothly.
      while (take.length < 2 && seat.credit >= 1 && seat.queue.length > (take.length ? 2 : 0)) {
        take.push(seat.queue.shift()!);
        seat.credit--;
      }
      if (take.length) seat.starved = 0;
      else if (++seat.starved > 20) {
        // Connection stalled: stand still rather than freeze mid-swing forever.
        take.push({ seq: p.lastSeq, mx: 0, my: 0, ax: 0, ay: 0, buttons: 0 });
      }
      inputs.set(p.id, take);
    }
    advance(this.world, inputs);
    this.flushBags();
    if (this.world.tick % this.snapEvery !== 0) return;
    this.publish();
  }

  /** Tell everyone how things stand without moving time on: for a paused couch game. */
  sync(): void {
    this.flushBags();
    this.publish();
  }

  private flushBags(): void {
    for (const pid of this.world.dirty) {
      const bag = this.world.bags.get(pid);
      for (const peer of this.peers) if (bag && peer.pids.includes(pid)) peer.send({ t: 'bag', pid, bag });
    }
    this.world.dirty.clear();
  }
  private publish(): void {
    const msg: ServerMsg = { t: 'snap', s: snapshot(this.world) };
    for (const peer of this.peers) peer.send(msg);
    this.world.events = [];
  }
}
