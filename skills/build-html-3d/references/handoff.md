# Share one checked scene with a renderer and a GLB writer

[简体中文](handoff-zh-CN.md) · [Other asset exports](assets.md)

Use the optional Node 20+ entry point `scripts/handoff.mjs` in a complete copy of the skill. It has no third-party dependencies. Use trusted design text only. Evaluation runs JavaScript, including the authored checks. Keep generated HTML and its embedded source out of the evaluation path.

## Run the example

The **project checkout** includes the original desktop semaphore and a small external renderer. Review `tests/interchange/handoff/paddle.js` and `fixture.mjs`, then run these commands from the project root with a fresh destination.

```sh
node tests/interchange/handoff/run.mjs proof/paddle
node tests/interchange/handoff/run.mjs --verify proof/paddle
```

Open `proof/paddle/index.html` offline. Compare both times or choose one. The fixed elevation and oblique perspective use 960 × 640 pixels. The stand is turned 14° about Z. Its hinge at [−6, 0, 5.5] cm turns about local Y from −16° to −44°. The striped tip stays attached at [14, 0, 0] in hinge coordinates.

| State | Expected identities |
| --- | --- |
| Default, 9 draws | `stand`, `foot`, `reveal`, `deck`, `bearing-front`, `bearing-back`, `dial-face`, `axle`, `hinge`, `blade`, `pointer`. The bearings share a mesh. |
| `layers: ['dial']`, 16 draws | Adds `graduations` and `tick-0` through `tick-6`. The separate hidden `calibration` stays absent. |
| Finished, 17 draws | Adds `tip` under `hinge` with two material slots. Each pose has 20 source-space nodes including groups, 11 meshes, 644 triangles, 7 materials, 4 images and 2 cameras. |

The directory includes the trusted source copy, `inputs.json` with local details, renderer settings and base64 PNGs, and `evaluated-N.json` before attachment. For N = 0 and 1 seconds, `scene-N.json` is the exact final asset, `scene-N.glb` its portable model and `scene-N.receipt.json` its receipt. The four PNGs feed the standalone page. `consumer.receipt.json` covers the page. `report.json` contains the measurements, tolerances and SHA-256 of every other file. Preserve a trusted copy of the report digest printed by the command.

Move the directory intact. `--verify` reads received source and HTML as data, checks the known fixture inputs, remeasures each GLB, rerenders the pictures with the local example code and compares every file. Use the same toolkit, runtime and zlib for exact reproduction. Other environments can vary in floating-point rounding and PNG encoding.

## Call the public interface

Save this snippet as `sample.mjs` in the project root and run `node sample.mjs`. A standalone skill installation needs only the first import plus your own trusted design, details, maps and renderer.

```js
import { evaluateScene, prepareHandoff, verifyHandoff, createConsumerReceipt,
  verifyConsumerReceipt } from './skills/build-html-3d/scripts/handoff.mjs';
import { source, details, textures, renderInputs, landmarks } from './tests/interchange/handoff/fixture.mjs';
import { render } from './tests/interchange/handoff/render.mjs';

const evaluation = evaluateScene(source, { time: 1, layers: ['dial'] });
const finished = prepareHandoff(evaluation, { details, textures, renderInputs });
const sample = { source, ...finished };
const report = verifyHandoff(sample, { landmarks: landmarks(1) });
const png = render(finished.asset, finished.textures, finished.renderInputs, 'oblique');
const html = '<!doctype html><title>Arm</title><img alt="Raised arm" src="data:image/png;base64,'
  + png.toString('base64') + '">';
const consumer = createConsumerReceipt(html, [sample]);
verifyConsumerReceipt(consumer, html, [sample]);
console.log(report.counts, finished.receipt.glb.sha256, consumer.html.sha256);
```

1. **Evaluate once per state and time.** `evaluateScene(source, options)` runs the initial frame and at most one absolute seek. Defaults are `time: 0` seconds, `layers: []`, `width: 960`, `height: 640`. Nonzero time needs `seekable: true` and a frame callback or live shader. Stateful replay is outside this path. Authored checks run on the selected pose and must be synchronous and observational. `checks.parts` counts all authored draws, including hidden ones. Count selected instances with `asset.nodes.filter(n => n.mesh !== null)`.
2. **Expose only intentional layers.** Declare `s.set({ layers: { dial: ['graduations'] } })` and author that group with `visible: false`. Each root belongs to one layer and must be hidden at the requested time before selection. Unknown, repeated and ineffective selections fail. Turning on one root respects other hidden ancestors and descendants. The sorted layer names and selected root indices appear in the evaluation and `asset.selectionSets`. Pruned IDs are reserved by digest to prevent detail collisions. This is no confidentiality boundary.
3. **Add local geometry.** Supply ordered `details`, each `{id, parent, local, mesh, materials}`. Use a new string ID, a present parent ID, a positive, nonsheared 4×4 local transform and one indexed asset-v1 mesh. Supply one existing material index or portable descriptor per dense slot. Later details may reference earlier additions. `attachDetail(asset, detail)` returns a detached preview. To issue a receipt, pass the original frozen evaluation and the complete detail list to `prepareHandoff`. A JSON copy or a previously modified base cannot issue a new receipt.
4. **Render the returned inputs.** Use `finished.asset`, `finished.textures` and `finished.renderInputs`. The writer already consumed that asset. `finished.glb` contains the bytes. JSON records are frozen. Binary arrays are copied on input and checked again on verification. The optional `renderInputs` object can include light, exposure, selected camera names and digests of external code, environments and other resources. If supplied, width and height must match calibration. Keep application behavior and light outside the pigment maps.

## Geometry and materials

The asset retains the existing v1 structure. Positions and normals are flat XYZ arrays. Each primitive has triangle indices, a material slot and optional per-index UV0, UV1 and normal arrays under `corners`. Bounds are exact local extrema. Instance nodes index the common `meshes` table and their own `materials` arrays. Match instances by string ID across poses. Numeric indices are local to one snapshot.

Use right-handed Z-up coordinates and column-major matrices on column vectors. `worldMatrices(asset)` returns one matrix per node in author units, composed as parent world × local. `transformPoint(matrix, point)` applies it. Entries 12–14 locate the pivot in the matrix's destination frame. Cameras in `asset.cameras` use world placement, local −Z forward and +Y up. Orthographic magnitudes are half-extents and perspective `yfov` is in radians. Only the writer changes basis and scale. Its World root maps (x, y, z) to (x, z, −y) × `metresPerUnit`. Projection distances also become metres. Never pretransform vertices, child matrices or cameras for glTF.

Use the optional `materialOf({id,tag,cast}, portable)` callback on evaluation to return a synchronous material-v1 descriptor. The default preserves legacy color factors and reports approximations. `portableMaterial` normalizes descriptors. `packageTextures(materials, sources)` accepts labeled RGBA8 or supported PNGs and deduplicates by interpretation. Use `packORM` for red occlusion, green roughness and blue metallic. Base color and emission maps use sRGB color and linear alpha. ORM and tangent normal maps use linear data. Normal +Y is green. Texture bindings identify UV set, scale and sampler.

Missing UV0 on a textured primitive uses the existing box projection before handoff. UV1 must be explicit. Keep normal and UV seams on corners. For a renderer needing split vertices, process one primitive at a time with `splitCorners({ ...mesh, primitives: [p] })` then `generateTangents(split, { set })` for the normal map's UV set. Reconstruct B as tangent.w × cross(N,T). Mirrored charts need a split. Degenerate triangles, invalid tangent frames and missing bindings fail.

## Verification and limits

- `verifySceneGLB({asset, textures, glb, width, height, landmarks})` independently decodes this writer's static, indexed triangle subset. A landmark has `{id, point, world}` in source units. The local point defaults to the pivot. Supply an independent expected world location to catch authoring mistakes. The reader compares identities, hierarchy, instances, material slots, embedded bytes, UVs, tangents, transforms, dimensions, cameras and top-left pixel projections. Tolerances are maxima per component. See `report.json` for actual errors and thresholds, including 0.001 px for projections, 0.000001 m for landmarks and 0.00002 m for dimensions.
- `verifyHandoff({source, evaluation, details, asset, textures, renderInputs, glb, receipt}, {landmarks})` accepts detached JSON with restored binary arrays. It checks the receipt, reconstructs the declared local additions and calls the independent reader. The source digest uses the exact UTF-8 string passed to evaluation. Keep BOM and newline handling consistent. A `measured-scene` v1 receipt binds the tool's source-file digest, source, evaluation, selected layers, time, viewport, cameras, units, IDs, slots, details, materials, maps, render settings, finished asset and GLB. JSON hashes use compact UTF-8 JSON with recursively sorted object keys, array order preserved and finite numbers. File hashes cover raw bytes.
- `createConsumerReceipt(html, samples)` rechecks all inputs and issues a separate `measured-html` v1 assertion for the exact page bytes and ordered scene receipt digests. `verifyConsumerReceipt(receipt, html, samples)` repeats those checks. Render again and replace affected records after an edit. A template audit covers only the original page. Digests establish equality to an independently trusted record. They cannot identify a publisher or prove that arbitrary HTML depicts a scene correctly.
- The fixture renderer supports rigid opaque single-sided geometry, unclipped triangles and repeated nearest-filtered UV0 with packed ORM. Its studio response approximates shading. It omits live motion, shadows, interactive behavior, labels, custom shaders and renderer-specific effects. Geometry is stored as float32 in GLB, maps as 8-bit channels. Check `receipt.losses` and implement missing behavior in the receiver. The two GLBs are frozen samples. Keep the existing `asset --preset animated` path for sampled rigid clips.

Stage the complete candidate separately and verify its inventory and revision before changing a pin. Replace duplicated modeling with the checked asset and add details before either consumer runs. Preserve your renderer and controls. Roll back by removing the optional import and reopening the original design with the previous complete installation.
