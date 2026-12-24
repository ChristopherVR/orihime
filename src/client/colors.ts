/** One colour per seat, used for scarves, rings, nameplates and fighters alike. */
export const SLOT_COLORS = ['#ff5a4a', '#ffb02e', '#2ac0d8', '#9a7aff'] as const;
export const slotColor = (slot: number): string => SLOT_COLORS[slot] ?? SLOT_COLORS[0];
export const RARITY_COLORS = ['#c8d0e4', '#7dffae', '#6aa4ff', '#ffb03a', '#e58aff'] as const;
/** Magenta always means "you can parry this". */
export const PARRY = '#ff4aa8';
export const DANGER = '#ff5a2e';
