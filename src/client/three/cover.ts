import * as THREE from 'three';
import type { CastId } from '../../story/cast.ts';
import type { ShotArt, SceneId } from '../../story/scenes.ts';
import { wash } from '../art/sky.ts';
import { blurred, rush } from './cel.ts';
import type { Feel } from './people.ts';
import { stageSet, type FilmSet } from './stages.ts';

/** Where somebody is standing when they speak and the camera is somewhere else. */
const HOME: Partial<Record<CastId, ShotArt>> = { maro: 'bridge', kaito: 'bridge', mira: 'bridge', juno: 'bridge', reyes: 'bridge', pip: 'bridge', elias: 'warBridge', adeyemi: 'council', vael: 'throne', corvane: 'enemyBridge', tessaly: 'forge' };
/** Before the Orihime flies, the same people are aboard the Magpie, whole at first and then in pieces. */
const EARLY: Partial<Record<SceneId, ShotArt>> = { saturn: 'magpie', carrionCome: 'magpie', rearguard: 'magpie', alone: 'magpieAfter', prologue: 'magpieAfter', message: 'magpieAfter', homecoming: 'magpieAfter' };
export function homeOf(who: CastId, scene: SceneId): ShotArt | null {
  const early = EARLY[scene];
  // Out there Juno is in her fighter, with nothing behind her but the dark
  if (early && who === 'juno') return null;
  return early && HOME[who] === 'bridge' ? early : HOME[who] ?? null;
}
export type Framing = 'bust' | 'tight' | 'eyes';
export interface Angle {
  feel: Feel;
  framing: Framing;
  /** Which way they look: 1 is to the right of the picture. Two people talking look at each other. */
  side: 1 | -1;
  /** On a screen, from somewhere else. */
  comm: boolean;
}

/** A face, filmed on the set it belongs to: the place itself, far out of focus, is what stands behind it. */
export function cover(gl: THREE.WebGLRenderer, who: CastId, near: FilmSet | null, a: Angle): FilmSet {
  // Someone heard over a picture of the ship is filmed inside it
  const place = near?.cast.get(who)?.room?.() ?? near;
  const { feel, framing, side } = a;
  const small = who === 'pip';
  const loud = feel === 'shout';
  const there = place?.cast.get(who);
  let behind: THREE.WebGLRenderTarget | null = null;
  const s = stageSet((set) => {
    const mood = place?.mood ?? (['#ffeacc', 1.8, who === 'ilma' ? '#8fe0ff' : '#8fb0ff', '#3a2050', 1.1, [-0.6, 0.6, 0.9], { rim: '#9fd8ff', shade: '#1a2a7a' }] as FilmSet['mood']);
    // The set's own colours, but lit for a face: key from where they look, half the head in shade
    set.light(mood[0], Math.max(1.75, mood[1]), mood[2], mood[3], Math.min(1.05, mood[4]), [side * 0.75, 0.55, 0.8], { ...mood[6], reach: 160 });
    if (loud) set.backdrop((c, w, h) => wash(c, w, h, [set.shade, set.shade]));
    else if (place && who !== 'ilma') {
      const cam = new THREE.PerspectiveCamera(34, 16 / 9, 172, 20000); // starts behind them: nothing in front of a face can smear across the picture
      const root = there?.f?.root;
      const at = root ? root.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 0, -60);
      const turn = root ? root.rotation.y : -Math.PI / 2;
      const ahead = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn));
      const tall = 112 * (root ? root.scale.y : 1);
      // Same side of them as the close-up will be, so the room keeps its shape
      cam.position.copy(at).addScaledVector(ahead, 150).add(new THREE.Vector3(ahead.z * side * 60, tall, -ahead.x * side * 60));
      cam.lookAt(at.x, at.y + tall + 14, at.z);
      if (root) root.visible = false;
      behind = blurred(gl, place.scene, cam);
      if (root) root.visible = true;
      set.backdrop(behind.texture);
    } else set.backdrop((c, w, h) => wash(c, w, h, who === 'ilma' ? ['#0a1c44', '#2a7ab0', '#0a1a3a'] : ['#0f1840', '#34549a', '#141c44']));
    if (loud) {
      const back = rush(set.shade, set.mood[2], set.warm);
      back.scale.set(150, 84, 1);
      set.add(back, 0, 112, -160);
      set.tick((b) => void (back.material.uniforms.uK!.value = b.t));
    }
    set.actor(who, 0, 0, -Math.PI / 2 + side * (framing === 'eyes' ? 0.12 : 0.42), feel === 'stern' && who === 'maro' ? 'command' : 'idle', there?.o ?? (who === 'juno' && !place ? { helmet: true } : {}));
    if (who === 'ilma') { set.glow('#6ad0ff', 420, 0.35, 0, 110, -60, 0.06); set.drift(70, [260, 220, 160], 4, '#bff0ff', [0, 14, 0], 110); }
    else if (feel === 'sad' || feel === 'warm') set.drift(26, [200, 160, 120], 3, set.warm, [3, 5, 0], 110);
    const q = small ? 0.72 : 1;
    // Room to look into: the face sits to one side of the frame, never in the middle of it
    const off = side * (framing === 'bust' ? 11 : framing === 'tight' ? 5 : 0);
    const [fov, y] = framing === 'bust' ? [small ? 15 : 14.5, 111] : framing === 'tight' ? [8.6, 115.5] : [4.8, 114.6];
    set.cam([off - side * 6, (y + (loud ? -16 : 3)) * q, 186], [off - side * 2, (y + (loud ? -14 : 2)) * q, 176], [off, y * q, 0], [off, (y + 0.7) * q, 0], fov);
    set.para = 0.8;
    set.comm = a.comm || there?.comm ? 1 : 0;
    set.snap = loud || feel === 'shock' ? 0.3 : framing === 'eyes' ? 0.16 : 0.035;
    set.roll = loud ? side * 0.13 : feel === 'shock' ? side * -0.07 : 0;
    if (loud) set.jolt(0.02, 0.9);
    if (feel === 'shock') set.rays(0, 0.7, 0.9, 1);
  });
  const free = s.dispose.bind(s);
  s.dispose = () => { free(); behind?.dispose(); };
  return s;
}
