import * as THREE from 'three';
import { FIRE, type Card } from './cel.ts';
import { glowTexture, Skin } from './toon.ts';
import type { FilmSet } from './stages.ts';

/** Keep independent poses and submit repeated parts together. Only use for
 * continuously visible rigs with matching surface and lighting parameters.
 * Dynamic facial overlays and the ships' billboards stay on their parents. */
export function batchParts(s: FilmSet, rigs: THREE.Group[]): void {
  type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial | THREE.MeshToonMaterial>;
  const groups = new Map<string, Part[]>();
  for (const rig of rigs)
    rig.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.visible || o instanceof THREE.InstancedMesh) return;
      const m = o.material;
      if (!(m instanceof THREE.MeshBasicMaterial || m instanceof THREE.MeshToonMaterial)) return;
      if (m.transparent && m.polygonOffset) return;
      // The two crossed flame cards have the same geometry as their white cores.
      const key = [o.geometry.id, m.type, m.side, m.map?.id, ...m.color.toArray()].join('/');
      const group = groups.get(key) ?? [];
      group.push(o);
      groups.set(key, group);
    });
  const draws: { batch: THREE.InstancedMesh; parts: Part[] }[] = [];
  for (const parts of groups.values()) {
    if (parts.length < 2) continue;
    const first = parts[0]!;
    const batch = new THREE.InstancedMesh(first.geometry, first.material, parts.length);
    batch.name = 'Repeated parts';
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
    for (const part of parts) part.visible = false;
    s.scene.add(batch);
    s.own(batch);
    draws.push({ batch, parts });
  }
  // Run after every rig has reached its mark for this frame. Sprites stay on their rigs.
  s.tick(() => {
    for (const rig of rigs) rig.updateMatrixWorld();
    for (const { batch, parts } of draws) {
      parts.forEach((part, i) => batch.setMatrixAt(i, part.matrixWorld));
      batch.instanceMatrix.needsUpdate = true;
    }
  });
}

/** Unlike the repeated walkers, the foreground cast have individual cuts,
 * colours and proportions. Send their rigid clothing in two multi-draws.
 * Leave faces, cloth, swaying hair and the tablet on their own materials.
 * Only use in wide shots where each person is lit the same throughout. */
export function batchCostumes(s: FilmSet): void {
  const shade: THREE.Mesh[] = [], ink: THREE.Mesh[] = [];
  for (const { f } of s.people) {
    f.costumeParts((m) => {
      if (m.material === f.skin.solid) shade.push(m);
      if (m.material === f.skin.ink) ink.push(m);
    });
  }
  const skin = new Skin(0, true);
  const pack = (parts: THREE.Mesh[], material: THREE.Material, solid: boolean) => {
    const geometries = new Set(parts.map((m) => m.geometry));
    let vertices = 0;
    for (const g of geometries) vertices += g.getAttribute('position').count;
    const indexed=[...geometries].some(g=>g.index);
    let elements=0;
    if(indexed)for(const g of geometries)elements+=g.index?.count??g.getAttribute('position').count;
    const batch = new THREE.BatchedMesh(parts.length, vertices, elements, material);
    batch.castShadow = batch.receiveShadow = solid;
    batch.frustumCulled = false; // cull transformed parts within the batch
    batch.sortObjects = false;
    const ids = new Map<THREE.BufferGeometry, number>();
    for (const g of geometries) {
      // The batch needs one common layout. A coat may already be in
      // use on deck while a second coat arrived from the worker.
      if(indexed&&!g.index){
        const copy=new THREE.BufferGeometry();
        for(const [name,a] of Object.entries(g.attributes))copy.setAttribute(name,a);
        const index=new Uint32Array(g.getAttribute('position').count);
        for(let i=0;i<index.length;i++)index[i]=i;
        copy.setIndex(new THREE.BufferAttribute(index,1));
        ids.set(g,batch.addGeometry(copy));
      }else ids.set(g,batch.addGeometry(g));
    }
    for (const m of parts) {
      batch.addInstance(ids.get(m.geometry)!);
      // Retain these meshes for the continuity checks at the original joints.
      m.layers.disableAll();
    }
    s.scene.add(batch);
    s.own(batch);
    return () => {
      for (let i = 0; i < parts.length; i++) {
        const m = parts[i]!;
        let visible = true;
        for (let p: THREE.Object3D | null = m; p; p = p.parent) if (!p.visible) { visible = false; break; }
        batch.setVisibleAt(i, visible);
        if (visible) batch.setMatrixAt(i, m.matrixWorld);
      }
    };
  };
  const surface = pack(shade, skin.solid, true), lines = pack(ink, skin.ink, false);
  s.own(skin);
  s.tick(() => {
    for (const { f } of s.people) f.root.updateMatrixWorld();
    surface();
    lines();
  });
}

/** Flashes and smoke in the same layer of a fleet engagement. Keep the
 * original trajectories. Pack just the live ones after positioning the camera. */
export function batchImpacts(s: FilmSet, fire: Card[], muzzles: THREE.Group[]): () => void {
  type Item = { source: THREE.Sprite | Card; kind: number; depth: number };
  const items: Item[] = fire.map(source => ({ source, kind: 0, depth: 0 }));
  const maps = [glowTexture('dot'), glowTexture('streak'), glowTexture('ring')];
  const lights = (root: THREE.Object3D): Item[] => {
    const group: Item[] = [];
    for (const source of root.children) {
      if (!(source instanceof THREE.Sprite) || source.renderOrder !== 0) continue;
      const m = source.material;
      if (m.blending !== THREE.AdditiveBlending || m.rotation || !m.map || !m.depthTest) continue;
      const i = maps.indexOf(m.map);
      if (i !== -1) group.push({ source, kind: i + 1, depth: 0 });
    }
    return group;
  };
  items.push(...lights(s.scene));
  // Every flare on a bore is centred at its tip. The mount compensates for
  // hull scale. Sample one world position for its three layers while firing.
  const ports = muzzles.map(mount => ({ mount, layers: lights(mount) }));
  const fixed = items.length;
  for (const { layers } of ports) items.push(...layers);
  for (const { source } of items) {
    source.removeFromParent();
    s.own(source.material);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
  g.setIndex([0,1,2,0,2,3]);
  g.boundingSphere = new THREE.Sphere();
  const data = new THREE.InstancedInterleavedBuffer(new Float32Array(items.length * 12), 12);
  data.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('centre', new THREE.InterleavedBufferAttribute(data, 3, 0));
  g.setAttribute('extent', new THREE.InterleavedBufferAttribute(data, 2, 3));
  g.setAttribute('style', new THREE.InterleavedBufferAttribute(data, 3, 5));
  g.setAttribute('tint', new THREE.InterleavedBufferAttribute(data, 4, 8));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      dotMap: { value: maps[0] }, streakMap: { value: maps[1] }, ringMap: { value: maps[2] },
    },
    defines: { IMPACTS: 1 },
    transparent: true, premultipliedAlpha: true, depthWrite: false, fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 centre, style;
      attribute vec2 extent;
      attribute vec4 tint;
      flat varying float kind, uK, uSeed;
      flat varying vec4 light;
      varying vec2 vP;
      varying float vDepth;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(centre, 1.);
        vDepth = -mvPosition.z / max(.001, extent.x);
        vP = position.xy;
        mvPosition.xy += vP * extent;
        kind = style.x; uK = style.y; uSeed = style.z;
        light = tint;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: FIRE,
  });
  const batch = s.add(new THREE.Mesh(g, material));
  batch.frustumCulled = false;
  batch.name = 'Fleet impacts';
  s.own(g);

  const live: Item[] = [];
  const forward = new THREE.Vector3();
  const order = (a: Item, b: Item) => b.depth - a.depth || a.source.id - b.source.id;
  return () => {
    s.camera.getWorldDirection(forward);
    live.length = 0;
    for (let n = 0; n < fixed; n++) {
      const item = items[n]!;
      if (!item.source.visible) continue;
      item.depth = forward.dot(item.source.position);
      live.push(item);
    }
    for (const { mount, layers } of ports) if (mount.visible) {
      mount.updateWorldMatrix(true, false);
      for (const item of layers) if (item.source.visible) {
        item.source.position.setFromMatrixPosition(mount.matrixWorld);
        item.depth = forward.dot(item.source.position);
        live.push(item);
      }
    }
    g.instanceCount = live.length;
    if (!live.length) return;
    live.sort(order);
    g.boundingSphere!.center.copy(live[live.length >> 1]!.source.position);
    const a = data.array;
    let i = 0;
    for (const { source, kind } of live) {
      source.position.toArray(a, i);
      a[i+5] = kind;
      if (source instanceof THREE.Sprite) {
        a[i+3] = source.scale.x * .5;
        a[i+4] = source.scale.y * .5;
        source.material.color.toArray(a, i+8);
        a[i+11] = source.material.opacity;
      } else {
        const u = source.material.uniforms;
        a[i+3] = a[i+4] = u.uSize!.value;
        a[i+6] = u.uK!.value;
        a[i+7] = u.uSeed!.value;
      }
      i += 12;
    }
    data.needsUpdate = true;
  };
}

/** One static instance per spark. The film clock drives all the trajectories
 * in a single draw, including invisible intervals and timeline seeks. */
export class Sparks {
  private readonly origin: number[] = [];
  private readonly motion: number[] = [];
  burst(x: number, y: number, z: number, size: number, at: number, d: () => number): void {
    for (let i = 0; i < 14; i++) {
      this.origin.push(x, y, z, at);
      const dx = d() - 0.5,
        dy = d() - 0.5,
        dz = d() - 0.5,
        k = 0.6 + d();
      this.motion.push(dx * 5 * size * k, dy * 5 * size * k, dz * 4 * size, size * 0.1);
    }
  }
  install(s: FilmSet): void {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute('origin', new THREE.InstancedBufferAttribute(new Float32Array(this.origin), 4));
    g.setAttribute('motion', new THREE.InstancedBufferAttribute(new Float32Array(this.motion), 4));
    g.instanceCount = this.origin.length / 4;
    const time = { value: 0 };
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        time,
        disc: { value: glowTexture('dot') },
        tint: { value: new THREE.Color('#ffd890').multiplyScalar(2) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: true,
      vertexShader: `
        #include <fog_pars_vertex>
        attribute vec4 origin, motion;
        uniform float time;
        varying vec2 vUV;
        void main() {
          float u=time-origin.w;
          vUV=position.xy+.5;
          vec4 mvPosition=modelViewMatrix*vec4(origin.xyz+motion.xyz*u,1.);
          mvPosition.xy+=position.xy*(motion.w*(1.1-u)+.001);
          gl_Position=u>0. && u<1.1 ? projectionMatrix*mvPosition : vec4(2.,2.,2.,1.);
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        uniform sampler2D disc;
        uniform vec3 tint;
        varying vec2 vUV;
        void main() {
          gl_FragColor=texture2D(disc,vUV)*vec4(tint,1.);
          #include <fog_fragment>
        }`,
    });
    const sparks = s.add(new THREE.Mesh(g, material));
    sparks.frustumCulled = false;
    sparks.name = 'Ejecta';
    s.own(g);
    s.tick(({ t }) => void (time.value = t));
  }
}
