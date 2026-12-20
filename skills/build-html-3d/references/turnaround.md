# Matched object views

[简体中文](turnaround-zh-CN.md) · [Technical drawings and maps](exports.md)

> Export this lantern for Tripo. Include the top and underside for review.

Use `views --preset turnaround`. Choose the object and front for the user. Return the offline review page and the folder it belongs to. With a Tripo H3.5 target, also link the four input paths in `tripo-h35.json`. Never upload or start generation as part of export.

## Try the bundled fan

Use Node 20+ and a [local browser driver](testing.md#browser-proof) with Chromium and WebGL 2. Work outside the installation. Set `SKILL_DIR` to the folder containing this skill. Always use a fresh destination. The example uses POSIX shell syntax.

```sh
node "$SKILL_DIR/scripts/html3d.mjs" doctor --full --json
node "$SKILL_DIR/scripts/html3d.mjs" views "$SKILL_DIR/assets/examples/fan.js" fan-set --preset turnaround --whole --target tripo-h35 --json
node "$SKILL_DIR/scripts/html3d.mjs" verify-export fan-set --json
```

Open `fan-set/review.html` offline. Keep all files together. Switch passes, inspect the sides at full size and check the underside in clay. Use the full-size links for original pixels. The location of the motor distinguishes left from right.

## Choose scope and pose

- Review source before use. The exporter runs trusted kit JS or the embedded design from matching kit HTML, even with `--dry-run`. Run the separate `check` command on the design to verify its own assertions. A live orbit, current selection and browser-only interaction state do not travel with the source.
- For a single mesh no selector is necessary. With several visible meshes, choose `--part ID` for one assembly including descendants and parent transforms. The scope error lists candidate IDs. Resolve routine choices yourself. If two props genuinely fit the request, ask which. Use `--whole` only after confirming all visible geometry belongs to the subject. Repeat `--exclude ID` for unwanted subtrees. Retain the object's own base and feet. Remove scenery, floor and helpers. UI, labels, dimensions and reference plates are excluded.
- Freeze a pose with `--time SECONDS` (default 0). Nonzero time requires the kit's absolute-time contract. Derive poses from seconds and declare `seekable:true` only if direct seeking works. Seed procedural construction. Camera-dependent custom surfaces may be rejected. `--strict` rejects omissions such as frozen motion or dropped interactions.
- For a rotated prop use `--front local` to follow its own −Y and +Z, or `--front right` if the face is toward world +X. Other choices are `front` (default), `back`, `left` and a yaw in degrees from −Y toward +X, such as `--front=-30`. Check an asymmetric feature like a latch. Never mirror one image.
- Use `--dry-run` to inspect the plan without writing or launching a browser. Use `--preview` for a 512 px export. For production, omit both or request `--size 4096x4096`. Square sides from 49 to 4096 are accepted subject to GPU and memory limits. Use a smaller set if rendering fails.

## Read the images

The default produces six orthographic elevations from one snapshot at 2048 × 2048. All share a target and scale. Each limiting edge reserves the larger of 24 pixels and 6% rounded up (123 pixels at 2048). Antialiasing may extend one pixel beyond the pixel-center mask. A narrow profile should stay narrow.

| Image | Camera from center in the chosen frame | Screen up | Default H3.5 role |
| --- | --- | --- | --- |
| Front | −Y | +Z | front |
| Left | −X | +Z | left |
| Back | +Y | +Z | back |
| Right | +X | +Z | right |
| Top | +Z | +Y | Inspection |
| Bottom | −Z | −Y | Inspection |

Beauty is shaded display color. Opaque sRGB PNGs use a neutral white key, hemisphere fill, fixed exposure and a plain background. Use `--background gray`, `light` or `dark` for the whole set. Add `--transparent` for separate coverage-alpha PNGs or `--authored` for a separate kit-lighting comparison. A transparent backdrop cannot recreate transparent materials. Inspect glossy, emissive, open and thin parts in clay. Preserve source geometry for fit-critical surfaces.

The default passes are `beauty,clay,mask`. Use `--passes all` for registered part IDs, material IDs, raw linear depth, its preview and normals as well. [Numeric conventions](exports.md) are unchanged. ID thumbnails color the low byte to help inspection. Colors may repeat. Full-size ID PNGs retain the exact RGB24 values, which can look nearly black. Beauty images do not supply PBR maps.

For an upper feature use `--critical-top ID`. Tag the recessed ornament itself. The report counts visible part-ID pixels in each side input and warns when none show it. Use `--critical-top unknown` if one mesh combines everything. A few visible pixels cannot prove a carving is legible. Inspect the top alongside the separate elevated perspective. Use `--hero` to request that alternative independently or `--player VIEW_ID` for the original perspective camera at its authored aspect ratio. These images have separate projections and never occupy a lateral slot.

## Prepare only the requested files

Omit `--target` for inspection only. For exactly four color PNGs and a local input list, use the following options with a reviewed standalone design.

```sh
node "$SKILL_DIR/scripts/html3d.mjs" views model.js four --preset turnaround --whole --target tripo-h35 --views front,left,back,right --passes beauty --json
```

The review and manifests are still written. The H3.5 order is `front-beauty.png`, `left-beauty.png`, `back-beauty.png`, `right-beauty.png`. Use `--input-views front,back` for an intentional reduced pair while retaining the six-view review. Include front and at least one captured lateral direction. Never sort files alphabetically or substitute top, bottom, maps or perspective shots. Each selected file must be **under 20 MiB** for the Studio handoff. If `handoff.ready` is false, preserve the review and export again at lower resolution. Local paths are not uploaded object keys. The [multiview contract](https://developers.tripo3d.ai/en/docs/generation-multiview-to-model/standard) and [Studio guidance](https://www.tripo3d.ai/help/mcp/how-to-use-tripo-studio-mcp) describe downstream inputs.

## Verify and revise

`manifest.json` version 2 is authoritative. It records normalized design and snapshot identities, transforms and inverse, world units, bounds, scale, cameras, pass roles, lighting, coverage, warnings, losses, file sizes and SHA-256 hashes. The target sidecar repeats only the handoff. Run `verify-export DIRECTORY --expect-snapshot ID --json` with the planned snapshot ID to guard against a different pose or selection. The verifier reads data only and also accepts legacy registered version 1 exports. An integrity check cannot authenticate a publisher. Do not open untrusted HTML.

Retain originals and repeat the export to a new folder for any source or lighting change. Inspect actual images, especially weak outlines and small features. No geometry or missing details are generated. If a separate Three.js finish cannot be captured, use `--missing-finish threejs` on an authorized kit base design and label the result base-only. Keep the original app for the actual finish. Do not claim provider acceptance or reconstructed shape quality.
