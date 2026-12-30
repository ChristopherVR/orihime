# Orihime character workshop

Start with [the four officers](../models/Orihime.blend) or [the seven supporting characters](../models/Bridge.blend) in Blender 5.3. Each person has a collection, a deforming armature, an action, an individual camera and a set of packed face paintings. Select an armature, enter Pose Mode and select **Head**. The pose bone's custom properties **Blink**, **Jaw**, **Round** and **Smile** drive the expression and painted features. Duplicate the action before editing the performance. Play frames 1–145 at 24 fps or scrub to frame 68 for the salute. Use Cycles rendered view for the ink and tonal bands.

The browser is the visual target. Start `pnpm dev:up` and open the [comparison viewer](http://localhost:5173/crew.html?id=kaito&view=portrait). Drag through profile, extreme low angle and rear view. Home returns to the reference camera. The left pane shows [the project painting](../src/client/art/officers.webp). The right pane draws the same articulated actor, shader and cloth used by the game. In voyage setup, **Inspect** also previews poses, combat and equipment without changing the save.

## What the reference determined

| Officer | Check first | Check in motion |
| --- | --- | --- |
| Kaito Arden | Direction of the long central forelock, angle of the amber eyes, open scarf and asymmetrical red front | Stray locks clear the brow and the scarf meets the high collar as the head turns |
| Mira Solheim | Freckles, eye line, copper crown braid, paired curved lenses and amber V at the throat | The rear plait bends at five joints. Look for penetration at the strap, collar and goggles |
| Juno Okafor | Outer arc and broken edge of the curls, lower lids, earpiece, cream lining and headphones | Check the silhouette with a dark backing and a cold rim, then look across both shoulders |
| Dr. Tomas Reyes | Width of jaw, crest and temples, bridge of the wire frames, plum stock and harness | Check that both pupils remain visible through the lenses during speech and a full blink |

A single three-quarter portrait leaves the back, profile, hands, boots and much of the field kit unspecified. Those shapes were designed for a readable silhouette in motion. The game uses hand-directed clumps with view-dependent highlights, painted strokes over sculpted geometry and a separate dark contour. Each officer has a second, cropped fringe inside the flight helmet. The visor camera uses that geometry for the flying close-ups. The brow, blink, speaking shape and jaw can change on the same frame. Inspect a held vowel from the side to distinguish surface motion from the painted mouth.

## Editing and rebuilding

The [Blender source scripts](../tools/blender) own the reusable game meshes. `forms.py` authors in game axes (+X forward, +Y up, +Z right), writes Blender vertices in (x, −z, y), then exports selected parts in glTF Y-up. The runtime attaches these local shapes to named body pivots. The two assembled casts are editable snapshots of those dressed actors, in metres. Their custom armatures and expression drivers reproduce the game pose. A .blend edit does not automatically update the TypeScript rig or exported parts. Save hand edits under a separate name before rebuilding.

| Source | Output | In play |
| --- | --- | --- |
| `officers.py`, `company.py`, `warden.py`, `faces.py`, `groom.py` | `officers` and `company` | Face lofts, ears, expression targets, layered locks and Vane’s two wind poses |
| `kin.py` | [kin.blend](../models/kin.blend) | Young Vane and her brother, with their own head proportions, hair and expression keys |
| `hands.py` | [hands.blend](../models/hands.blend) | Continuous glove mesh with a 17-bone armature, blended finger weights and a keyed grip |
| `uniforms.py`, `tailoring.py`, `armour.py`, `regalia.py` | `uniforms` | Articulated sleeves, gauntlets, gloves, trousers, shoes, armour and ceremonial plates |
| `petrel.py`, `kite.py` | `petrel` and `kite` | Escape capsule, rescue wing, ejection shot and hangar |
| `rides.py`, `engineering.py`, `strider.py`, `skimmer.py` | [rides.blend](../models/rides.blend) | Articulated Strider with rotary guns, knee bearings, treads and a skiff with a split prow and standing deck |
| `regency.py` | [regency.blend](../models/regency.blend) | Four helmet crests, articulated enamel armor, longarm, pike, tower shield, dagger and twin falchions |
| `armoury.py` | [armoury.blend](../models/armoury.blend) | Officer weapons and upgrade details. The game fits blades, pikes, mauls and claws to hand guides |
| `singer.py` | [singer.blend](../models/singer.blend) | The Choir, with a jointed spine, ventral lights, fins, jaw and gills |
| `foundry.py` | [foundry.blend](../models/foundry.blend) | The Nightforge dueling court, rotating loom and north gate |
| [Three.js rig](../src/client/three/people.ts), [wardrobe](../src/client/three/wardrobe.ts), [tailoring](../src/client/three/tailor.ts) | Dressed body per outfit | Pivot-local sleeves and limbs, foot planting, braid, capes and live gear |
| [Head paint](../src/client/three/heads.ts), [face and hair materials](../src/client/three/officers.ts), [portrait camera](../src/client/three/studio.ts) | Painted expressions and cel lighting | The facial atlas and lip motion use the active voice. The camera is calibrated separately for each officer |
| [Capture](../scripts/rig.ts), `rig.py`, `ink.py` | `Orihime.blend`, `Bridge.blend` | Full posed cast for further work in Blender |

For each reusable part the builder writes `models/<name>.blend` and `src/client/art/<name>.glb`. In the rigged casts each joint-local piece follows a single bone. The shirt, boots and gauntlets are fitted around these pivots. The game's procedural cloth, lighting, materials and combat controllers run in Three.js. The Blender actions contain a sampled salute and facial performance. They cover a different range of motion from the in-game combat set.

### Cast review

The four dressed officer snapshots contain 145,466 triangles for Kaito, 141,360 for Mira, 201,846 for Juno and 143,392 for Reyes. Mira has 21 bones including the plait. The other ten people have 16 each. Check the close-up cameras before judging the eye contours. The Blender stills use Cycles and the game shades the drawings in WebGL, so lighting and edges will differ. [Diction](../scripts/diction.ts) checks the six mouth shapes across eleven heads and six expressions, including the line that runs beside Captain Maro’s mouth. [Acting](../scripts/acting.ts) checks painted dialogue cels separately.

[Live cast](../scripts/liveCast.ts) follows the cameras and actors through the films. The two pilots’ controls, Vane’s brake, the pressure wheel, the ferry rail and the loom lever all have hand targets.

### Nightforge close-ups

Compare [Vane’s portrait](../src/client/art/painted/tessaly.webp) with [her live model](http://localhost:5173/crew.html?id=vane). For the [Nightforge painting](../src/client/art/painted/nightforge.webp), open [Cover](http://localhost:5173/crew.html?id=vane&view=cover). Alternate **Portrait** and **Title art** while holding the same camera angle. The [comparison camera](../src/client/commandPortrait.ts) directs her gaze down the quay for **Cover** and toward the sun for **First light**. Both poses use the same head as the film. Check the brow, nose, jaw and ear against the painting before adjusting the sculpt. Select **Sword** or **Parry** to orbit the two grips.

Her heavy fringe crosses the far brow. Keep both gold irises readable and the near ear clear. The `Lift` and `Wake` keys on `tessaly_hair` are neutral in the earlier shots. [High water](../src/client/three/highWater.ts) blends them as the forge opens. Check that the lower curls clear the gold rim as she raises her head. [The face shader](../src/client/three/officers.ts) ties the tear to the moving cheek and shades the far eye under the brow.

The [hand rig](../src/client/three/fitting.ts) fits the same mesh to either wrist. The loose gauge of the child’s knitted glove and the adult officers’ fitted gloves have different paint and scale. Review the editable *Regulator | Closing the hand* action in Blender. The game poses each joint in [gestures](../src/client/three/gestures.ts). Run `node scripts/hands.ts` to check the skinned fingertips and palms through the seat, valve, sword, handoff, signal and letter shots. Small tolerances accommodate glove compression.

Use [the empty seat](http://localhost:5173/?chapter=nightforge&shot=glove), [the handoff](http://localhost:5173/?chapter=nightforge&shot=hands), [the wheel](http://localhost:5173/?chapter=nightforge&shot=face) and [first light](http://localhost:5173/?chapter=nightforge&shot=tear) to check the live cameras. Keys 1–4 jump between those marks. Comma and period step one frame at 60 fps. Compare the near eye, chin contour and hairline between 3 and 4, then press P to judge the transition in motion. `node scripts/closeups.ts` checks the held poses, frame stepping and score on resume. Add `--touch` for phone controls.

Run `node scripts/frames.ts crossing forgeOut 57.32 71.34 123.98 124.86 125.64 161.16 163.76 170.22 204.31 238.55 241.44 331.6` to see those poses in context. The first argument is a filename prefix. The following argument selects the film and the remaining numbers are seconds in that film.

Follow [the timing marks](../src/story/nightforge.ts) when reviewing the move from the floor to the mains. At `PIER.stand`, Vane bears weight on her forward heel before bringing her trailing foot under her. The brass shutter opens as she looks down. The wheel must clear the deck before her glove closes around it. Watch the gap between the gold hem and her heel as the mantle falls. At `PIER.lift` and `PIER.hold`, check the curve of her palm under Kaito’s fingers from both sides. Keep the body and glove checks in `scripts/hands.ts` and `scripts/landing.ts` in sync with any change in the timing or geometry.

### Vehicles and delivery

[Vehicle poses](../src/client/three/rides.ts) attach each pilot to the same yoke that drives their wrist targets. The Strider's leg castings use the named pivots in [suspension.ts](../src/client/three/suspension.ts). The upper link runs from the hip axle to the knee at (20, −34, 0). The lower ends at the ankle at (−22, −38, 0) relative to the knee. The tread hub sits 6.25 units above the floor. Recheck the stance and exhaust positions after any pivot edit. The skiff's deck is 11.2 units above the hull origin. The Blender file contains linked copies of the port assemblies. Each side reuses the exported starboard meshes in the game.

[Regency armor](../src/client/three/guard.ts) uses the same shoulder, elbow, hip, knee and ankle locations as the officers. Change the right limb in the authoring file to update both sides. The crest, visor and breastplate identify the order while moving. The rifle muzzle sits at (49, 1, 0) in wrist space. The cut in First Contact hits the falchion at (41, −9.6, 0). Run `node scripts/shots.ts arrival` and `pnpm continuity` after moving either feature.

The face shader draws the pupils behind a second mask of the eyelids. This keeps the lashes and their shadows stationary as someone looks around. Run `node scripts/gallery.ts 'gaze&fov=3.35'` to compare both gaze limits, a neutral look and a blink. In a shot, aim the head first with `lookAtPoint` or `faceDirection`, then use `glance` to redirect just the eyes.

Release builds run [pack.ts](../scripts/pack.ts) over the mesh libraries. The packer verifies the compressed vertex and index data before gzip. [The loader](../src/client/three/models.ts) accepts both development GLBs and compressed release files. Run `node scripts/machines.ts` to exercise all eight pilot and vehicle combinations and capture front, profile, overhead and aft views under the game lights.

### Commands

Use Blender 5.3, Node 24 or later, pnpm and Chrome. The build runs Blender in a fresh background process with factory settings. It leaves open Blender documents alone. `BLENDER` can specify the executable. `SILK_URL` selects another local development build. From the repository root, after `pnpm install` and `pnpm dev:up`, use these commands individually.

```powershell
# Reopen both saved casts and compare them to fresh browser captures
node scripts/blender.ts check

# Regenerate selected source meshes, then reassemble the officers
node scripts/blender.ts parts officers uniforms rides regency armoury singer foundry
node scripts/blender.ts cast Orihime

# Rebuild Vane, the ferry children, the articulated hands and the supporting cast
node scripts/blender.ts parts company kin hands
node scripts/blender.ts cast Bridge

# Regenerate all mesh libraries, both casts and the film archive art
node scripts/blender.ts all
```

`check` never saves a .blend. `parts`, `cast` and `all` overwrite generated files. `cast Bridge` selects the supporting actors. `CAST_CLOSE=1` renders each individual close-up during the checks. `CAST_SCALE` sets the review render percentage, and `CAST_SAMPLES` sets the Cycles sample count. Intermediate meshes, pivots and masks go in `tools/.cache/rig`. Inspection renders go in `shots`.

### What to verify

1. Each part export is parsed and reimported into an empty Blender scene. The build checks unique parts, colour and UV channels where needed, neutral morph weights, shape names, triangle counts, spans and displacement. The number of vertices can grow at UV seams.
2. The browser capture samples the actual jaw, projects the original pivots into Blender space and bakes 145 poses. `check_cast.py` reopens the file, checks its rig links and five packed paintings per actor, then compares joint positions and expression curves at seven frames. A joint deviation above 3 mm stops the build.
3. Run `node scripts/officers.ts review`, `node scripts/roster.ts Juno`, `node scripts/fitting.ts` and `node scripts/dialogue.ts`. Review the dark side as well as the key light. Look at the neck, temples, glasses, cuff, braid and soles when the arm crosses the body. A transform check alone cannot catch all mesh intersections.
4. After a wardrobe, camera or face change, run `node scripts/stills.ts` for the film archive. `pnpm continuity` checks staged shots. `node scripts/opening.ts` exercises the full opening, recorded lines, settings, cancellation and handoff to live control.

## Review of the linked tools

The [original post](https://x.com/cryptowluha/status/2136937897651773559) links 20 projects. The most useful part for these particular illustrations was the workflow in [Blender Skills](https://github.com/EL4CTEO/blender-skills). The build uses Blender's Python API and the project's existing Three.js renderer. No external character, motion library or background service is required. The following are the decisions for this production.

| Reviewed guidance | Application to Orihime |
| --- | --- |
| [Core](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-core/SKILL.md), [hard surfaces](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-hardsurface-modeling/SKILL.md) | Build the capsule and fighter with named shells, transparent-looking painted glass, separate rims and readable engine mouths. Run builds in isolation. |
| [Stylized shading](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-stylized-npr/SKILL.md), [grooming](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-hair-grooming/SKILL.md) | Control the contour first. Layer the clumps, paint the highlights along the strands and test in hard backlight. Juno gets a separate response to rim light on the curls. |
| [Rigging](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-character-rigging/SKILL.md), [clothing](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-clothing/SKILL.md), [facial controls](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-facial-shapekeys/SKILL.md) | Preserve the live skeleton even across sleeve and boot changes. Test jaw travel directly on the delivered mesh and bind the blink separately from the lips. |
| [Animation](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-animation/SKILL.md), [framing](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-camera-framing/SKILL.md) | Sample joint motion in the loaded model. Use an individual camera per face and account for the area reserved for text in both screen orientations. |
| [Game budgets](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-game-optimization/SKILL.md), [delivery](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-export-pipelines/SKILL.md), [asset QA](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-asset-qa/SKILL.md) | Reuse material batches and expression sheets. Verify the imported mesh data and a dressed performance in the target renderer. The detailed curls still cost more triangles than the other hairstyles. |

### Where the other 19 fit

- **Authoring.** [Blender MCP](https://github.com/ahujasid/mcp-for-blender) can connect an interactive session. A background command here gives repeatable builds without a running add-on. [Open 3D Skills](https://github.com/Moh4696/open-3d-skills) is relevant to browser presentations. The existing gameplay, input layer and post-processing already provide the interactive view.
- **Environments.** [Infinigen](https://github.com/princeton-vl/infinigen), [Blosm](https://github.com/vvoovv/blosm), [Three Geospatial](https://github.com/takram-design-engineering/three-geospatial) and [HunyuanWorld](https://github.com/Tencent-Hunyuan/HunyuanWorld-1.0) are candidates for future terrain and city studies. The ship interiors must align with authored navigation, stations, rooms and staging marks. Preserve that layout.
- **Rendering.** [Filament](https://github.com/google/filament), [MoonRay](https://github.com/OpenMoonRay/openmoonray) and [Babylon.js](https://github.com/BabylonJS/Babylon.js) would introduce another renderer or engine. [Spark](https://github.com/sparkjsdev/spark) could display scanned locations. The art here calls for joint-local geometry, ink contours and moving cel shadows under the same camera as combat.
- **Surface work.** [Dream Textures](https://github.com/carson-katri/dream-textures) and [Poly Haven](https://github.com/Poly-Haven/polyhavenassets) could inform material studies. Officer colours and brushwork come from the roster painting. [MeshLab](https://github.com/cnr-isti-vclab/meshlab) is useful when diagnosing an imported mesh. The current pipeline can diagnose and repair the source patterns in Blender.
- **Reconstruction.** [TripoSG](https://github.com/VAST-AI-Research/TripoSG), [TRELLIS.2](https://github.com/microsoft/TRELLIS.2), [VGGT](https://github.com/facebookresearch/vggt) and [Depth Anything 3](https://github.com/ByteDance-Seed/Depth-Anything-3) are candidates for rough shape or spatial reference. One painted view per person gives no reliable evidence for the back of a braid, helmet clearance or mouth deformation. Those require art direction and rotation checks.
- **Motion.** [Kimodo](https://github.com/nv-tlabs/kimodo) and [Mesh2Motion](https://github.com/Mesh2Motion/mesh2motion-app) could help block out new moves. Retargeting would need checks against the existing hit windows, grip positions, weapon reach and planted feet. The delivered movement and salute use the game's own poses.
