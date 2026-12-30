/** The Orihime is filmed looking across the deck (+x is the bow).
 * In the walkable cutaway the bow is up. Register both at Mira's door. */
export const BRIDGE = {
  hatch: { x: -330, z: 150 },
  chair: { x: -238, z: 46, yaw: -.3 },
  upper: 26,
  lip: -114,
  platform: { port: -110, starboard: 230, tread: 24 },
  rail: { x: -124, start: -100, end: 106 },
  pilot: { x: 78, z: 66, yaw: -.28 },
  engineer: { x: -22, z: -46, yaw: -.42 },
  navigator: { x: 260, z: 150 },
} as const;

export function onDeck({ x, z }: { x: number; z: number }) {
  return { x: z - BRIDGE.hatch.z, y: -540 - (x - BRIDGE.hatch.x) };
}

export const COMMAND = onDeck(BRIDGE.chair);
export const NAVIGATION = onDeck(BRIDGE.navigator);
export const HATCH = onDeck(BRIDGE.hatch);
export const STEPS = onDeck({ x: BRIDGE.lip, z: BRIDGE.hatch.z });
export const BALUSTRADE = onDeck({ x: BRIDGE.rail.x, z: BRIDGE.rail.start });
export const RAIL_END = onDeck({ x: BRIDGE.rail.x, z: BRIDGE.rail.end });

/** Space for four abreast in the cutaway. The relay is pulled outboard
 * to keep the lane from the doors to Navigation clear of its switch. */
export const RELAY = { x: 114, y: onDeck({x:0,z:155}).y };
export const PLOT = { x: 254, y: -950 };

export function consoleMarks(post: typeof BRIDGE.pilot | typeof BRIDGE.engineer) {
  const seat = onDeck(post);
  return [seat, { x: seat.x - Math.sin(post.yaw)*51, y: seat.y - Math.cos(post.yaw)*51 }];
}
