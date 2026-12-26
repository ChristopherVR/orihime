/** Everyone who speaks. `look` feeds the models and portraits. */
export interface Look {
  skin: string;
  hair: string;
  style: 'bun' | 'swept' | 'braid' | 'crop' | 'curls' | 'long' | 'bald' | 'helm' | 'robot';
  coat: string;
  trim: string;
  eyes: string;
  age: number;
  extra?: 'beard' | 'patch' | 'scar' | 'glasses' | 'circlet' | 'collar' | 'goggles';
  /** Shape of the face: jaw 0 fine .. 1 heavy, eyes 0 narrow .. 1 wide, tilt lifts the outer corners. */
  face?: { jaw?: number; eyes?: number; tilt?: number };
  /** Something they always carry, so each silhouette is their own. */
  gear?: 'sash' | 'tools' | 'harness' | 'satchel';
  /** Seen only over a transmission. */
  holo?: boolean;
}
export interface CastMember {
  name: string;
  role: string;
  /** What their voice passes through. The voices themselves are described in tools/audio/actors.ts. */
  fx?: 'radio' | 'hall' | 'robot';
  look: Look;
}

export const CAST = {
  narrator: { name: '', role: '', look: { skin: '#000', hair: '#000', style: 'bald', coat: '#000', trim: '#000', eyes: '#000', age: 0 } },
  maro: { name: 'Captain Maro', role: 'Captain', look: { skin: '#d9a987', hair: '#d8d6dc', style: 'bun', coat: '#1f2b4d', trim: '#d9b45a', eyes: '#4a5a6a', age: 0.9, extra: 'scar' } },
  kaito: { name: 'Kaito Arden', role: 'Tactical officer', look: { skin: '#e2b08c', hair: '#3a2430', style: 'swept', coat: '#e9e2d0', trim: '#c23b32', eyes: '#5b3a2a', age: 0.1 } },
  mira: { name: 'Mira Solheim', role: 'Chief engineer', look: { skin: '#eec3a4', hair: '#c9612e', style: 'braid', coat: '#e9e2d0', trim: '#dd9a2b', eyes: '#3c7a5a', age: 0.25, extra: 'goggles' } },
  juno: { name: 'Juno Okafor', role: 'Flight leader', look: { skin: '#7c4a34', hair: '#231a22', style: 'curls', coat: '#e9e2d0', trim: '#2c7f8f', eyes: '#3a241c', age: 0.12 } },
  reyes: { name: 'Dr. Tomas Reyes', role: 'Ship\'s surgeon', look: { skin: '#c08a66', hair: '#2b2a33', style: 'crop', coat: '#e9e2d0', trim: '#6a55a0', eyes: '#4a3526', age: 0.5, extra: 'glasses' } },
  pip: { name: 'PIP-9', role: 'Ship\'s robot', fx: 'robot', look: { skin: '#d8523f', hair: '#d8523f', style: 'robot', coat: '#d8523f', trim: '#f0c65a', eyes: '#8df0d8', age: 0 } },
  adeyemi: { name: 'Director Adeyemi', role: 'Earth Command', fx: 'radio', look: { skin: '#5c3626', hair: '#8d8a8d', style: 'crop', coat: '#4a5240', trim: '#c9b070', eyes: '#2c1c16', age: 0.75, extra: 'beard' } },
  elias: { name: 'Elias', role: 'First officer, Penelope', look: { skin: '#d9a987', hair: '#5a4a44', style: 'crop', coat: '#46526a', trim: '#d4d6da', eyes: '#4a5a6a', age: 0.3 } },
  ilma: { name: 'Ilma of Lys', role: 'Last of the Weavers', fx: 'hall', look: { skin: '#f0d8d2', hair: '#f0dc9a', style: 'long', coat: '#7fb0c8', trim: '#fff0c0', eyes: '#5a78c0', age: 0.05, extra: 'circlet', holo: true } },
  vael: { name: 'Regent Vael', role: 'The Regency', fx: 'hall', look: { skin: '#b9c2a0', hair: '#efe9da', style: 'long', coat: '#5a1830', trim: '#d9b45a', eyes: '#c8a020', age: 0.4, extra: 'collar' } },
  corvane: { name: 'General Corvane', role: 'Commanding, Rim Fleet', look: { skin: '#a9b592', hair: '#4a4038', style: 'swept', coat: '#2f3a32', trim: '#b8b8a8', eyes: '#d0b040', age: 0.65, extra: 'patch' } },
  tessaly: { name: 'Commander Vane', role: 'Warden of the Nightforge', look: { skin: '#bcc9a6', hair: '#7a2038', style: 'crop', coat: '#3a2348', trim: '#c84a6a', eyes: '#e0b830', age: 0.2, extra: 'collar' } },
} satisfies Record<string, CastMember>;

export type CastId = keyof typeof CAST;
export const castOf = (id: CastId): CastMember => CAST[id];
