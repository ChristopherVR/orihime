/** Everyone who speaks. `voice` settings feed tools/audio/voices.py; `look` feeds client/art/portrait.ts. */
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
export interface Voice {
  id: string;
  speed: number;
  /** Semitones. */
  pitch?: number;
  fx?: 'radio' | 'hall' | 'robot';
}
export interface CastMember {
  name: string;
  role: string;
  voice: Voice;
  look: Look;
}

export const CAST = {
  narrator: { name: '', role: '', voice: { id: 'bm_daniel', speed: 0.92 }, look: { skin: '#000', hair: '#000', style: 'bald', coat: '#000', trim: '#000', eyes: '#000', age: 0 } },
  maro: { name: 'Captain Maro', role: 'Commanding, ISV Orihime', voice: { id: 'bf_isabella', speed: 0.88, pitch: -1.5 }, look: { skin: '#d9a987', hair: '#d8d6dc', style: 'bun', coat: '#1f2b4d', trim: '#d9b45a', eyes: '#4a5a6a', age: 0.9, extra: 'scar', face: { jaw: 0.35, eyes: 0.3, tilt: 0.3 } } },
  kaito: { name: 'Kaito Arden', role: 'Tactical officer', voice: { id: 'am_michael', speed: 1.04 }, look: { skin: '#e2b08c', hair: '#3a2430', style: 'swept', coat: '#e9e2d0', trim: '#c23b32', eyes: '#5b3a2a', age: 0.1, face: { jaw: 0.45, eyes: 0.5, tilt: 0.35 }, gear: 'sash' } },
  mira: { name: 'Mira Solheim', role: 'Chief engineer', voice: { id: 'af_bella', speed: 1.02 }, look: { skin: '#eec3a4', hair: '#c9612e', style: 'braid', coat: '#e9e2d0', trim: '#dd9a2b', eyes: '#3c7a5a', age: 0.25, extra: 'goggles', face: { jaw: 0.1, eyes: 0.9, tilt: 0 }, gear: 'tools' } },
  juno: { name: 'Juno Okafor', role: 'Flight leader', voice: { id: 'af_nova', speed: 1.08 }, look: { skin: '#7c4a34', hair: '#231a22', style: 'curls', coat: '#e9e2d0', trim: '#2c7f8f', eyes: '#3a241c', age: 0.12, face: { jaw: 0.15, eyes: 0.8, tilt: 0.45 }, gear: 'harness' } },
  reyes: { name: 'Dr. Tomas Reyes', role: 'Ship\'s surgeon', voice: { id: 'am_eric', speed: 0.96 }, look: { skin: '#c08a66', hair: '#2b2a33', style: 'crop', coat: '#e9e2d0', trim: '#6a55a0', eyes: '#4a3526', age: 0.5, extra: 'glasses', face: { jaw: 0.65, eyes: 0.35, tilt: 0 }, gear: 'satchel' } },
  pip: { name: 'PIP-9', role: 'Ship\'s robot', voice: { id: 'am_puck', speed: 1.1, pitch: 4, fx: 'robot' }, look: { skin: '#d8523f', hair: '#d8523f', style: 'robot', coat: '#d8523f', trim: '#f0c65a', eyes: '#8df0d8', age: 0 } },
  adeyemi: { name: 'Director Adeyemi', role: 'Earth Command', voice: { id: 'am_onyx', speed: 0.94, fx: 'radio' }, look: { skin: '#5c3626', hair: '#8d8a8d', style: 'crop', coat: '#4a5240', trim: '#c9b070', eyes: '#2c1c16', age: 0.75, extra: 'beard', face: { jaw: 0.9, eyes: 0.25, tilt: 0 } } },
  ilma: { name: 'Ilma of Lys', role: 'Last of the Weavers', voice: { id: 'bf_lily', speed: 0.86, fx: 'hall' }, look: { skin: '#f0d8d2', hair: '#f0dc9a', style: 'long', coat: '#7fb0c8', trim: '#fff0c0', eyes: '#5a78c0', age: 0.05, extra: 'circlet', holo: true, face: { jaw: 0, eyes: 1, tilt: 0.2 } } },
  vael: { name: 'Regent Vael', role: 'The Regency', voice: { id: 'bm_george', speed: 0.86, pitch: -2, fx: 'hall' }, look: { skin: '#b9c2a0', hair: '#efe9da', style: 'long', coat: '#5a1830', trim: '#d9b45a', eyes: '#c8a020', age: 0.4, extra: 'collar', face: { jaw: 0.4, eyes: 0.2, tilt: 0.8 } } },
  corvane: { name: 'General Corvane', role: 'Commanding, Rim Fleet', voice: { id: 'bm_lewis', speed: 0.92 }, look: { skin: '#a9b592', hair: '#4a4038', style: 'swept', coat: '#2f3a32', trim: '#b8b8a8', eyes: '#d0b040', age: 0.65, extra: 'patch', face: { jaw: 0.85, eyes: 0.15, tilt: 0.4 } } },
  tessaly: { name: 'Commander Vane', role: 'Warden of the Nightforge', voice: { id: 'bf_alice', speed: 1 }, look: { skin: '#bcc9a6', hair: '#7a2038', style: 'crop', coat: '#3a2348', trim: '#c84a6a', eyes: '#e0b830', age: 0.2, extra: 'collar', face: { jaw: 0.2, eyes: 0.6, tilt: 0.8 } } },
} satisfies Record<string, CastMember>;

export type CastId = keyof typeof CAST;
export const castOf = (id: CastId): CastMember => CAST[id];
