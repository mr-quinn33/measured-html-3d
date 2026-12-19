# Portable assets

**EN** · [zh-CN](assets-zh-CN.md)

From the extracted skill folder, use Node.js 20 or later. No npm install is required. Review the JS first. Even a dry run executes it.

```sh
node scripts/html3d.mjs init fan.js --example fan
node scripts/html3d.mjs check fan.js
node scripts/html3d.mjs asset fan.js portable --preset textured --dry-run
node scripts/html3d.mjs asset fan.js portable --preset textured
node scripts/html3d.mjs asset fan.js edit --preset editable
node scripts/html3d.mjs asset fan.js spin --preset animated --duration 2 --fps 30 --json
```

Choose a new folder each time. For transfer, send `scene.glb`. For editing, move the folder intact so `scene.gltf` can still find `scene.bin` and `textures/`. Keep the manifest and loss report with your working copy.

## Capabilities

| Preset | File | Material and motion |
| --- | --- | --- |
| geometry | GLB | Static geometry with material factors, no maps |
| textured | GLB | Static, embedded PNG maps |
| animated | GLB | Embedded maps and sampled rigid motion where available |
| editable | glTF | Separate images and binary data, sampled motion where available |

Inspect `manifest.json` before accepting a transfer. Check the input fingerprint, output hashes, node mapping, quality settings and losses. Add `--strict` to fail on reported losses. The fan has interactive controls, so a strict transfer should fail. The preview is a standalone material gallery. Different lighting and tone mapping change appearance. Check channel values directly when matching a finish.

- Geometry stays in source coordinates under a single root conversion from Z up to Y up and metres. Use source IDs to match the [fan drawing](exports.md#make-the-fan-drawing). Verify 137.4 mm from deck to pivot and 230.58 mm across the front rim. Inspect rotation around the shaft in the animated file.
- Base color and emission maps use sRGB. ORM is linear with occlusion in red, roughness in green and metal in blue. Tangent-space normals use positive green for +Y. Box projection allows deliberate overlap. Do not reuse it as a lightmap.
- The fan blade gradient approximates the authored radial color change. Arbitrary GLSL, animated water, viewer shadows and responses to clicks require the source viewer. Keep Relay in HTML to play it.
- Use absolute-time callbacks with `seekable: true` for new rigid motion. The original starter and orrery programs are also recognized. Sample fast enough to stay below half a revolution between keys. A clip records a fixed interval. A player decides whether to repeat it. Material changes, vertex deformation, visibility changes and arbitrary simulation need separate handling.

For the asset command, scene material objects can add `opacity` from zero to one, `alphaMode` (OPAQUE, BLEND or MASK) and `alphaCutoff` (default 0.5). The legacy viewer ignores these extra fields. MASK keeps the exact opacity factor at the threshold. Durations must be positive and at most 120 seconds. Choose 2–240 fps with at most 3600 steps. Reduction tolerance applies at the sampled keys only. Undersampling can reverse apparent rotation.

## Programmatic use

For custom assets, use ES modules from this skill. All optional exporters ship as source. Preserve both the source and its license.

1. Call `snapshotAsset(scene,{materialOf})` from `scripts/export/asset.mjs` with the converter from `scripts/export/material.mjs`. Supply optional cameras and selection sets at this step. Set corner UV arrays per primitive, or use `projectUV(mesh,{mode:'box'})` from `scripts/export/uv.mjs`. Other modes include planar, cylindrical, spherical and sweep with a path. Use `inspectUV` to check a unique layout.
2. For separate charts, `packAtlas(asset,{set:1,resolution:'standard'})` in `exporters/atlas/index.mjs` returns a copy and a report. Each triangle has its own chart. Inspect waste and subpixel counts. Use the same dilation budget as the baker and keep it within chart padding.
3. `bakeMaterial` in `exporters/bake/index.mjs` samples unlit properties from a UV callback. Freeze time explicitly. Supply `packageTextures(materials,sources)` in `exporters/textures/index.mjs` with raw RGBA or non-interlaced RGB8 or RGBA8 PNG bytes and an explicit color space for each binding ID. Retain the returned normalized materials on the asset. The writer handles seams, tangent signs and sampler bindings.
4. Pass `writeAsset(asset,{format:'gltf',textures,clips})` in `scripts/export/gltf/index.mjs` the texture package and an array of clips from `sampleClip(source,options)` in `scripts/export/clips.mjs`. Save each relative entry of `files` under a fresh folder. Inspect extras and source identifiers before sharing. Verify the result in the intended reader.

Keep the old `glb` command for static exports without optional tools. No edits to 1.1 designs are required. To roll back, restore the previous verified skill and original sources. Keep JS and interactive HTML separately. Exported triangles cannot recover the design program.
