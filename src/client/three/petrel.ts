import { petrel as piece } from './models.ts';
import { type Kit, part, Skin } from './toon.ts';


export function capsule(k: Kit) {
  for (const name of ['ceramic','safety','seals','aluminium','glazing','reflection','gilt','diodes','locator']) {
    const { color, geometry } = piece(name);
    const gloss = name === 'aluminium' || name === 'gilt' ? .67 : name === 'glazing' ? .59 : .19;
    const glow = name === 'diodes' || name === 'locator' ? 2.3 : name === 'reflection' ? 1.17 : undefined;
    k.add(geometry, '#' + color.getHexString(), {
      gloss, glow,
      paint(c,p) {
        if (name === 'glazing') c.multiplyScalar(.35+Math.max(0,p.y)*.056);
        else c.multiplyScalar(.81+Math.min(1,Math.max(0,(p.y+35)/60))*.25);
      },
    });
  }
}

export function petrel() {
  const skin = new Skin(0,true);
  const root = part(skin,'petrel', capsule);
  root.name = 'Petrel';
  return {root, dispose: () => skin.dispose()};
}
