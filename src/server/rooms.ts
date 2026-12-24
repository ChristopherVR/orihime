import type { Room } from '../net/room.ts';

/** Whether one more game fits. Games people are in come before games they might come back to. */
export function makeSpace(rooms: Map<string, Room>, max: number): boolean {
  if (rooms.size < max) return true;
  for (const [code, room] of rooms) if (room.empty || room.deserted) return rooms.delete(code);
  return false;
}

/** Move every game on one tick and clear away the ones nobody can return to. */
export function tickRooms(rooms: Map<string, Room>): void {
  for (const [code, room] of rooms) {
    room.tick();
    if (room.empty) rooms.delete(code);
  }
}
