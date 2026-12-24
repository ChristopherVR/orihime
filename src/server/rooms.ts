import { randomInt } from 'node:crypto';
import { Room } from '../net/room.ts';
import type { Campaign } from '../sim/types.ts';

/** Every game on this server. */
export class Rooms {
  private readonly rooms = new Map<string, Room>();
  private readonly max: number;

  constructor(max: number) {
    this.max = max;
  }

  get size(): number {
    return this.rooms.size;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  /** Null if the server is full. */
  open(campaign: Campaign): Room | null {
    if (this.rooms.size >= this.max) {
      // Games people are in come before games they might come back to.
      const spare = [...this.rooms.values()].find((r) => r.empty || r.deserted);
      if (!spare) return null;
      this.rooms.delete(spare.code);
    }
    // No vowels: codes stay pronounceable-ish and never spell anything.
    const letters = 'BCDFGHJKLMNPQRSTVWXZ';
    let code: string;
    do code = Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join('');
    while (this.rooms.has(code));
    const room = new Room(code, randomInt(2 ** 31), campaign);
    this.rooms.set(code, room);
    return room;
  }

  /** Move every game on one tick and clear away the ones nobody can return to. */
  tick(): void {
    for (const [code, room] of this.rooms) {
      room.tick();
      if (room.empty) this.rooms.delete(code);
    }
  }
}
