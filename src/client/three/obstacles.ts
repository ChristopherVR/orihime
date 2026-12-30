import { Vector3, Vector4, type PerspectiveCamera } from 'three';
import type { Player } from '../../sim/types.ts';
import { Skin } from './toon.ts';

/** Open a small sightline through the foreground when a dish, crane or
 * other piece of cover would hide a player. The target and its obstacles
 * are compared in eye space so the opening follows changes in pitch and
 * zoom. Keep solid edges, contact shadows and the rest of the prop intact. */
export class ObstacleSkin extends Skin {
  private readonly crew = Array.from({ length: 4 }, () => new Vector4(0, 0, 0, 0));
  private readonly eye = new Vector3();

  constructor() {
    super();
    for (const m of [this.solid, this.ink, this.light]) {
      const build = m.onBeforeCompile.bind(m);
      const key = m.customProgramCacheKey() + '-sightline';
      m.customProgramCacheKey = () => key;
      m.onBeforeCompile = (s, gl) => {
        build(s, gl);
        s.uniforms.uSight = { value: this.crew };
        s.vertexShader =
          'varying vec3 vProp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvProp = mvPosition.xyz;');
        s.fragmentShader =
          'varying vec3 vProp; uniform vec4 uSight[4];\n' +
          s.fragmentShader.replace(
            '#include <clipping_planes_fragment>',
            /* glsl */ `
            #include <clipping_planes_fragment>
            for (int i = 0; i < 4; i++) {
              vec4 p = uSight[i];
              if (vProp.z > p.z && p.w > 0.) {
                vec2 delta = (vProp.xy * (p.z / vProp.z) - p.xy) * p.w;
                float d = dot(delta, delta);
                if (d < 1.) {
                  // A dotted edge keeps the obstruction readable as cover.
                  float dots = fract(dot(floor(gl_FragCoord.xy), vec2(.5, .375))) + .03;
                  if (dots < .86 * (1. - smoothstep(.28, 1., d))) discard;
                }
              }
            }`,
          );
      };
    }
  }

  track(players: Player[], camera: PerspectiveCamera): void {
    this.crew.forEach((focus, i) => {
      const p = players[i];
      if (!p || p.state === 'dead') {
        focus.w = 0;
        return;
      }
      const tall = p.craft === 'strider';
      const at = this.eye.set(p.x, tall ? 93 : 66, p.y).applyMatrix4(camera.matrixWorldInverse);
      focus.set(at.x, at.y, at.z, 1 / (tall ? 142 : 96));
    });
  }
}
