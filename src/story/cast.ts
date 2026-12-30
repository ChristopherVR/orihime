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
  sculpt?: 'maro' | 'ilma' | 'adeyemi' | 'elias' | 'vael' | 'corvane' | 'tessaly' | 'sister' | 'brother';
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
  maro: { name: 'Captain Maro', role: 'Commanding officer', look: { sculpt: 'maro', face: { jaw: 0.65, eyes: 0.14, tilt: 0.1 }, skin: '#d9a987', hair: '#d8d6dc', style: 'bun', coat: '#1f2b4d', trim: '#d9b45a', eyes: '#4a5a6a', age: 0.9, extra: 'scar' } },
  kaito: { name: 'Kaito Arden', role: 'Tactical officer', look: { face: { jaw: 0.31, eyes: 0.53, tilt: 0.11 }, gear: 'sash', skin: '#dfad85', hair: '#2b1d2b', style: 'swept', coat: '#e9e2d0', trim: '#a71e2a', eyes: '#884b20', age: 0.1 } },
  mira: { name: 'Mira Solheim', role: 'Chief engineer', look: { face: { jaw: 0.29, eyes: 0.66, tilt: 0.09 }, gear: 'tools', skin: '#eec3a4', hair: '#bd4820', style: 'braid', coat: '#e9e2d0', trim: '#dd9a2b', eyes: '#457542', age: 0.25, extra: 'goggles' } },
  juno: { name: 'Juno Okafor', role: 'Flight leader', look: { face: { jaw: 0.48, eyes: 0.82, tilt: 0.24 }, gear: 'harness', skin: '#7c4a34', hair: '#231a22', style: 'curls', coat: '#e9e2d0', trim: '#2c7f8f', eyes: '#603721', age: 0.12 } },
  reyes: { name: 'Dr. Tomas Reyes', role: 'Ship\'s surgeon', look: { face: { jaw: 0.82, eyes: 0.17, tilt: -0.16 }, gear: 'satchel', skin: '#c08a66', hair: '#232338', style: 'crop', coat: '#e9e2d0', trim: '#6a55a0', eyes: '#4a3526', age: 0.5, extra: 'glasses' } },
  pip: { name: 'PIP-9', role: 'Ship\'s robot', fx: 'robot', look: { skin: '#d8523f', hair: '#d8523f', style: 'robot', coat: '#d8523f', trim: '#f0c65a', eyes: '#8df0d8', age: 0 } },
  adeyemi: { name: 'Director Adeyemi', role: 'Earth Command', fx: 'radio', look: { sculpt: 'adeyemi', face: { jaw: 1, eyes: 0.13, tilt: 0.04 }, skin: '#5c3626', hair: '#8d8a8d', style: 'crop', coat: '#4a5240', trim: '#c9b070', eyes: '#2c1c16', age: 0.75, extra: 'beard' } },
  elias: { name: 'Elias', role: 'First officer, Penelope', look: { sculpt: 'elias', face: { jaw: 0.78, eyes: 0.25, tilt: -0.04 }, skin: '#d9a987', hair: '#5a4a44', style: 'crop', coat: '#46526a', trim: '#d4d6da', eyes: '#4a5a6a', age: 0.46 } },
  ilma: { name: 'Ilma of Lys', role: 'Last of the Weavers', fx: 'hall', look: { sculpt: 'ilma', face: { jaw: 0.06, eyes: 0.92, tilt: -0.05 }, skin: '#f9daca', hair: '#e2dffd', style: 'long', coat: '#305694', trim: '#f8c478', eyes: '#3388a7', age: 0.05, extra: 'circlet', holo: true } },
  vael: { name: 'Regent Vael', role: 'The Regency', fx: 'hall', look: { sculpt: 'vael', face: { jaw: 0.13, eyes: 0.2, tilt: 0.6 }, skin: '#b9c2a0', hair: '#efe9da', style: 'long', coat: '#5a1830', trim: '#d9b45a', eyes: '#c8a020', age: 0.4, extra: 'collar' } },
  corvane: { name: 'General Corvane', role: 'Commanding, Rim Fleet', look: { sculpt: 'corvane', face: { jaw: 1, eyes: 0.1, tilt: 0.28 }, skin: '#a9b592', hair: '#4a4038', style: 'swept', coat: '#2f3a32', trim: '#b8b8a8', eyes: '#d0b040', age: 0.65, extra: 'patch' } },
  tessaly: { name: 'Commander Vane', role: 'Warden of the Nightforge', look: { sculpt: 'tessaly', face: { jaw: 0.37, eyes: 0.47, tilt: 0.55 }, skin: '#bcc9a6', hair: '#7a2038', style: 'crop', coat: '#3a2348', trim: '#c84a6a', eyes: '#e0b830', age: 0.2, extra: 'collar' } },
} satisfies Record<string, CastMember>;

export type CastId = keyof typeof CAST;
export const castOf = (id: CastId): CastMember => CAST[id];
