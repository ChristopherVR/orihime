import * as THREE from 'three';
import type { Theme } from '../../sim/stages.ts';
import { touchy } from '../video.ts';
import { spiral } from './chart.ts';
import { sand, forest } from './kharis.ts';
import { canyon, ridge, skyOver, valley } from './horizon.ts';
import { breach, harbor, musicBox, smelter } from './frontier.ts';
import { DeepSpace, RANGE, cosmos, releaseScenery, type Colourway } from './orbit.ts';
import { home, world } from './planets.ts';
import type { FilmSet } from './stages.ts';
import { glowSprite } from './toon.ts';
import { gas, vault, filaments } from './weather.ts';

const palettes: Record<Theme, Colourway | null> = {
  ship: 'blue',
  rings: 'navy',
  storm: 'red',
  luna: 'navy',
  nebula: 'navy',
  reef: 'navy',
  comet: 'blue',
  rim: 'navy',
  ice: null,
  mars: null,
  glass: null,
  forge: 'fire',
  box: 'red',
  derelict: 'blue',
};
const { tan, PI, sin } = Math;
const aperture = (fov: number) => 2 * tan((fov * PI) / 360);

/** A pair of real spiral arms. Stars, ionized gas and intervening dust lie at
 * different depths. Project their apparent diameters with the lens in use. */
export function milkyWay(sky: DeepSpace, x = 0.56, y = 0.48, r = 0.69, angle = 0.35, inc = 0.28, homeward = false) {
  const pivot = new THREE.Group(),
    disk = spiral(1000, (touchy ? 10600 : 32500) * (homeward ? 1.5 : 1), 7, 1.07);
  const px = { value: 1 };
  const field = new THREE.Group();
  field.add(pivot);
  const edgeOn = inc < 0.12;
  disk.traverse((p) => {
    p.renderOrder -= 210;
    if (p instanceof THREE.Points) {
      p.material.uniforms.uPx = px;
      const attr = p.geometry.getAttribute('aColor');
      const star = p.renderOrder === -208;
      const dark = p.renderOrder === -207;
      if (homeward) {
        // From beyond the Gate the whole disc fits in the window.
        // Resolve the dust lanes into narrow bands and knots of hot gas.
        const size = p.geometry.getAttribute('aSize'), pos = p.geometry.getAttribute('position');
        for (let i = 0; i < attr.count; i++) {
          const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z) / 1000;
          const a = Math.log(Math.max(.064, r)) * .86 + 1.71;
          const gas = .72 + .36 * sin(56 * r + sin(x / 16) + sin(z / 21));
          if (r > .11) {
            const b = THREE.MathUtils.smoothstep(r, .11, .29);
            const rotation = a * b;
            pos.setX(i, x * Math.cos(rotation) - z * sin(rotation));
            pos.setZ(i, z * Math.cos(rotation) + x * sin(rotation));
            attr.setX(i, attr.getX(i) * (1 + b * .44));
            attr.setY(i, attr.getY(i) * (1 - b * .15));
            attr.setZ(i, attr.getZ(i) * (1 + b * .49));
          }
          size.setX(i, size.getX(i) * (dark ? .58 : star ? .77 : .65));
          attr.setW(i, attr.getW(i) * (star ? 1.18 : dark ? .51 : 1.65 * gas));
        }
        return;
      }
      for (let i = 0; i < attr.count; i++) {
        const c = edgeOn ? (star ? 0.43 : dark ? 0.33 : 1.21) : 0.79;
        attr.setW(i, attr.getW(i) * c);
      }
    }
    if (p instanceof THREE.Sprite) {
      p.material.fog = false;
      p.material.opacity = edgeOn ? 0.24 : homeward ? .51 : 0.74;
      if (edgeOn) p.scale.multiplyScalar(0.39);
    }
  });
  pivot.add(disk);
  pivot.rotation.set(inc, 0, angle, 'ZXY');
  sky.root.add(field);
  sky.animate((t, fov) => {
    const d = 5400,
      h = d * aperture(fov);
    field.scale.set(h * r * 0.001, h * r * 0.001, h * r * 0.00017);
    field.position.set((h * (x - 0.5) * 16) / 9, h * (0.5 - y), -d);
    disk.rotation.y = 0.62 + t * 0.012;
    px.value = (edgeOn ? 0.395 : 0.79) * d * r;
  });
}

/** A local light can be occulted by the rim of a planet. */
function glint(sky: DeepSpace, x: number, y: number, color: string, scale: number) {
  const lamp = new THREE.Group();
  for (const [r, f] of [
    [0.59, 0.39],
    [0.22, 0.98],
    [0.036, 2.6],
  ] as const) {
    const dot = glowSprite(color, scale * r, f);
    dot.material.fog = false;
    dot.renderOrder = -152;
    lamp.add(dot);
  }
  // Lens spikes aligned to the same point light, narrow enough to keep
  // the horizon readable below the combat indicators.
  for (let i = 0; i < 5; i++) {
    const spike = glowSprite(color, 1, i === 0 ? 1.22 : 0.56);
    spike.scale.set((i === 0 ? 0.42 : 0.215) * scale, 0.0062 * scale, 1);
    spike.material.rotation = (i * Math.PI) / 5;
    spike.material.fog = false;
    spike.renderOrder = -151;
    lamp.add(spike);
  }
  sky.root.add(lamp);
  sky.animate((t, fov) => {
    const h = aperture(fov) * RANGE;
    lamp.position.set((((x - 0.5) * 16) / 9) * h, (0.5 - y) * h, -RANGE);
    lamp.scale.setScalar(h * (1 + sin(t * 2) * 0.053));
  });
}

function region(sky: DeepSpace, theme: Theme) {
  switch (theme) {
    case 'rings':
      sky.saturn({ x: 0.698, y: 0.375, r: 0.36, tilt: -0.34, open: 0.086, dim: 0.66, full: 0.135 });
      break;
    case 'luna':
      home(sky, { x: 0.769, y: 0.271, r: 0.133, tilt: 0.37 }, 0.8);
      world(sky, 'moon', { x: -0.055, y: 3.216, r: 2.75, light: -1.88, full: -0.54, dim: 0.7 });
      glint(sky, 0.137, 0.638, '#ffad5b', 0.84);
      break;
    case 'storm':
      world(sky, 'jupiter', { x: 0.734, y: 3.105, r: 3.15, tilt: -0.11, light: -1.98, full: 0.27, dim: 0.64 });
      gas(sky, 'storm');
      break;
    case 'nebula':
      gas(sky, 'nebula');
      filaments(sky, false);
      break;
    case 'reef':
      gas(sky, 'reef');
      filaments(sky, true);
      glint(sky, 0.862, 0.154, '#8effba', 0.67);
      break;
    case 'comet':
      vault(sky);
      glint(sky, 0.155, 0.077, '#ffb347', 1.28);
      break;
    case 'rim':
      milkyWay(sky, 0.204, 0.781, 1.55, 0.38, 0.056);
      milkyWay(sky, 0.292, 0.459, 0.035, 0.28, 0.17);
      break;
    case 'forge':
      gas(sky, 'forge');
      break;
    case 'derelict':
      world(sky, 'jupiter', { x: 0.87, y: 0.91, r: 0.74, tilt: -0.16, dim: 0.54 });
      break;
    case 'box':
      gas(sky, 'box');
      break;
  }
}

/** Shared by jump arrivals, scripted scenes and the interactive camera. */
export function expanse(s: FilmSet, theme: Theme) {
  const sky = cosmos(s, palettes[theme]);
  region(sky, theme);
  return sky;
}

/** Flight and surface locations. Relief remains upright as the tactical
 * camera pitches up or the party spreads out. */
export class Surroundings {
  private readonly sky: DeepSpace;
  private readonly ground: boolean;
  private readonly horizon = new THREE.Group();
  private readonly outskirts = new THREE.Group();
  readonly theme: Theme;
  constructor(parent: THREE.Group, theme: Theme) {
    this.theme = theme;
    this.sky = new DeepSpace(palettes[theme]);
    this.ground = palettes[theme] === null;
    const root = this.horizon,
      town = this.outskirts;
    parent.add(this.sky.root, root, town);
    if (theme === 'forge') {
      town.position.set(0, -194, -5040);
      smelter(town, this.sky.time);
      world(this.sky, 'moon', { x: 0.163, y: 0.083, r: 0.045, light: -1.3, full: -0.27, dim: 0.67 });
    } else if (theme === 'box') {
      town.position.set(0, -147, -3468);
      this.sky.animate(musicBox(town));
    } else if (theme === 'derelict') {
      town.position.set(-629, -152, -4193);
      breach(town);
    } else if (theme === 'ice') {
      town.position.set(0, -246, -6940);
      harbor(town);
    } else if (theme === 'glass') {
      this.sky.saturn({ x: 0.83, y: 0.425, r: 0.101, tilt: -0.32, open: 0.105, dim: 0.71 });
      world(this.sky, 'kharis', { x: 0.219, y: 0.449, r: 0.021, dim: 0.88 });
    }
    if (!this.ground) {
      region(this.sky, theme);
      return;
    }
    if (theme !== 'ice' && theme !== 'glass' && theme !== 'mars') return;
    const air = skyOver(null, root, theme);
    this.sky.animate((t) => {
      air.time.value = t;
    });
    if (theme === 'mars') {
      // The raised combat camera can see the southern ends of both walls.
      // Wrap their aprons out towards the sides of the playable valley.
      root.add(canyon(-1, true), canyon(1, true), valley());
      return;
    }
    if (theme === 'glass') root.add(forest(air.time), sand(air.time));
    const winter = theme === 'ice';
    for (let i = 0; i < 3; i++) {
      ridge(null, root, air, {
        center: -6000 + 2070 * i,
        depth: 3110,
        width: 21000,
        rise: 2170 - 360 * i,
        base: -286,
        seed: 6 + i * 4,
        valley: 0.017,
        pass: i * 0.032 - 0.016,
        color: winter ? '#273261' : '#92387a',
        light: winter ? '#acc6ff' : '#fcaf80',
        snow: winter ? 0.74 : 0,
        mist: winter ? '#94adf8' : '#ffc2ab',
        fog: 0.67 - 0.211 * i,
      });
    }
  }
  update(t: number, cam: THREE.PerspectiveCamera, cx: number, cz: number) {
    const root = this.sky.root;
    root.position.copy(cam.position);
    if (this.ground) {
      const mars = this.theme === 'mars';
      this.horizon.position.set(cx * 0.26, -91, mars ? -3610 : this.theme === 'ice' ? -5240 : -3020);
      root.translateX(-cx * 0.173);
    } else {
      root.rotation.x =
        this.theme === 'ship' ? -0.87 : this.theme === 'forge' || this.theme === 'box' || this.theme === 'derelict' ? -0.39 : -0.77;
      root.translateX(-cx * (this.theme === 'storm' ? 0.112 : 0.19));
      root.translateY(cz * 0.167);
    }
    this.sky.update(t, cam.fov);
  }
  dispose() {
    this.sky.dispose();
    releaseScenery(this.horizon);
    releaseScenery(this.outskirts);
  }
}
