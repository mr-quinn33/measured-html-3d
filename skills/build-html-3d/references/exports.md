# Registered views and technical maps

[简体中文](exports-zh-CN.md) · [Testing and delivery](testing.md)

Use one design to make an A3 drawing, pictures and numeric maps. Every camera uses the same frozen geometry and pixels per scene unit. The display cameras in the interactive viewer stay unchanged.

## Export an object turnaround

For four beauty views, a six-view turnaround, views for image-to-3D or Tripo references including the top and underside, see the [object guide](turnaround.md). After confirming a trusted design contains only the object, run the following with a local browser driver. Omit `--target tripo-h35` for inspection only.

```sh
node "$SKILL_DIR/scripts/html3d.mjs" views model.js new-set --preset turnaround --whole --target tripo-h35 --json
node "$SKILL_DIR/scripts/html3d.mjs" verify-export new-set --json
```

## Make the fan drawing

Run from a writable project directory. Replace `SKILL_DIR` with the folder containing `SKILL.md`. Use Node.js 20+. Only run trusted designs, including for a dry run. `views` and `maps` execute JavaScript. Run `check` separately for the design’s own assertions.

```sh
node "$SKILL_DIR/scripts/html3d.mjs" doctor --json
node "$SKILL_DIR/scripts/html3d.mjs" init fan.js --example fan
node "$SKILL_DIR/scripts/html3d.mjs" check fan.js
node "$SKILL_DIR/scripts/html3d.mjs" doctor --full --json
node "$SKILL_DIR/scripts/html3d.mjs" views fan.js fan-package --passes all --pairs "$SKILL_DIR/assets/examples/fan-dimensions.json" --json
```

Open `fan-package/sheet.svg` or `sheet.png`. Front and top share X. Front and right share Z. Check the 234.6 × 176.056 × 321.6 mm overall width, depth and height, the 137.4 mm rise from deck to pivot and the 230.58 mm outside diameter of the front hoop. Side fasteners extend past the hoop. Use A3 landscape at 100% with no page fitting and compare the printed scale bar. The SVG is 420 × 297 mm. The 3360 × 2376 PNG carries 8000 pixels per metre. Print programs can override these settings.

The basic doctor checks Node, the extracted layout and access to the working directory. `--full` also checks the driver, browser and WebGL 2 limits. `--quiet` leaves only the exit status. Normal reports use stable codes `NODE`, `LAYOUT`, `WRITE`, `DRIVER`, `BROWSER` and `WEBGL2`, with remedies for failures. Exit 0 means the requested checks completed successfully. Access checks cannot predict free space or permissions on a different destination.

For beauty, clay or sheets use the [optional browser setup](testing.md#browser-proof). Use a reviewed installation of Playwright Core or Playwright and Chrome. Set `HTML3D_PLAYWRIGHT` to the driver module and `CHROME_PATH` to the executable if discovery fails. `--browser PATH` overrides the executable. Beauty and clay need WebGL 2. Maps and standalone SVG lines use Node alone. The generated HTML has no driver dependency.

## Choose a pose, camera and passes

```sh
node "$SKILL_DIR/scripts/html3d.mjs" views fan.js proposed --dry-run --views front,right,top --size 960x720 --units cm
node "$SKILL_DIR/scripts/html3d.mjs" maps fan.js rotor-maps --part rotor --time 0.25 --views back,left,bottom --size 640x900 --json
node "$SKILL_DIR/scripts/html3d.mjs" views fan.js outlines --passes lines --hidden
```

- Both commands take `INPUT NEW_DIR`. The output directory must be new. Choose a trusted parent without links and keep other writers out. Names come from fixed roles and view IDs. The exporter stages beside the destination, checks the package and renames the directory. There is no overwrite option. A killed process may leave an incomplete `.html3d-export-` directory. Check ownership before removing it. Keep originals and use a different destination for retries.
- Input is an editable `.js` file or trusted `.html` or `.htm` from this exact template. HTML first passes `audit`, then the embedded design runs from its initial state. The current orbit, interactive changes and reference plate are excluded. For older or custom pages, preserve the original, run `extract old.html recovered.js`, inspect the recovered program and restore any required shell behavior separately. An audit cannot establish trust.
- `--dry-run` evaluates the design and plans files without launching a browser or writing output. `--json` reports the snapshot ID, views, passes, filenames, browser requirement and losses. Export errors return exit 1 with a diagnostic on stderr. Keep the scene silent for machine-readable output.
- `--size WIDTHxHEIGHT` sets each view, default `800x800`. Use integer dimensions 49–4096 with a 24 px minimum framing margin. Large passes consume more memory. `--views` takes unique comma-separated camera names. All views in that run share the limiting scale. Changing the set can change that scale.
- `--part ID` selects the exact authored ID of a visible subtree, retaining its parent chain. Hidden ancestors hide descendants. Unpickable and fully covered objects can still be in the lookup table. `--time` defaults to zero seconds. Set `s.set({seekable:true})` only when `onFrame(t,dt)` can reconstruct the pose from absolute time. Initialization calls `(0,0)` once. A positive seek calls `(t,0)` once more. For a shader driven by time alone, declare both `live:true` and `seekable:true`. Stateful simulations without this contract must use the initial pose. The fan replays its initial speed without key presses.
- `views` defaults to `beauty,clay,lines,sheet`. `maps` defaults to `mask,part,material,depth,depth-preview,normals`. Either accepts `--passes all` or a comma-separated subset. Depth adds its preview. Depth, its preview and normals add the invalid-pixel mask. `--transparent` affects beauty and clay. `--hidden` adds dashed hidden edges. SVG lines group open boundaries, projected silhouettes and creases of at least 30° by `data-part`. Visibility uses projected triangle clipping and finite precision. Fine coincident surfaces and tiny curves deserve inspection.
- `--units mm|cm|m` sets drawing labels only, default mm. `--pairs FILE` requires a sheet. Use a UTF-8 JSON array of up to six objects like `{"label":"Deck to pivot","a":[0,5.55,2.23],"b":[0,5.55,15.97]}`. Use world points inside the selected bounds in **scene units**. A–F label true 3D distances, even if endpoints overlap in a projection. Keep single-line labels within 28 characters and the scene title within 64. If leaders cross, split the pairs between sheets.
- `--strict` rejects omitted motion, unavailable replay or interactions. A static export freezes motion. Retain the original when these are essential. Precision limits and shading approximations remain reported.

## Read manifest version 1

Read `manifest.json` before using the files. Reject unsupported versions. The SHA-256 `snapshotId` identifies the serialized frozen scene within one builder revision. Compare `views` and `settings` as well when combining passes. Each `files` item records relative path, role, view (null for sheets), bytes and SHA-256. Check hashes after copying. Separate browser renders can round colors differently, so display PNG checksums and their file records can change even with identical projections. Digests alone cannot authenticate incoming packages. Keep exports private until you have reviewed names, dimensions, imagery and metadata.

`metresPerUnit` converts world lengths to metres, default 1. If supplied, `sourceUnit` must agree (mm 0.001, cm 0.01, m 1). `pose` records time and selected part. `bounds.min/max` enclose the visible vertices. `parts` lists integer IDs, authored names, parent and material references, column-major world matrices and world pivots. Root parents and group materials are null. `materials` lists shared finishes. IDs are local to the snapshot. Match authored names between snapshots. `losses` and `lossClasses` are parallel arrays for omission, approximation and precision limits.

World Z points up. Camera axes in order of screen right, screen up and forward are front (+X,+Z,+Y), right (+Y,+Z,−X), top (+X,+Y,−Z), left (−Y,+Z,+X), back (−X,+Z,−Y) and bottom (+X,−Y,+Z). Pixel indices start at the top left. For pixel (i,j), use its center and linear depth d to recover the world point component by component.

```js
const x = (i + 0.5 - view.width / 2) / view.ppu;
const y = (view.height / 2 - j - 0.5) / view.ppu;
const point = view.origin.map((o, k) =>
  o + x * view.right[k] + y * view.up[k] + d * view.forward[k]);
```

Read numeric PNGs as raw RGB bytes, without color conversion or interpolation. All rows run left to right, top to bottom.

| Pass | Interpretation |
| --- | --- |
| beauty, clay | WebGL display images. Antialiasing can cover a pixel whose center misses the model. |
| mask | White (255) on a hit and black (0) on invalid background. |
| part, material | RGB24 integer `R + G*256 + B*65536`. Zero is background. Low IDs can look black in an image viewer. |
| depth | `<view>-depth.f32` contains one little-endian binary32 value per pixel, at byte offset `4*(j*width+i)`. Distance along forward from origin in scene units, within near and far, zero invalid. Float storage adds relative rounding error at most 2⁻²⁴ for normal values. Geometry and camera precision contribute separately. |
| depth-preview | Display only. Near is white, far is gray level 1 and invalid is black. |
| normals | World XYZ from interpolated mesh normals before material effects. Transform by inverse transpose, invert on a visible back face and normalize. Decode each byte as `byte/127.5 - 1`, then normalize the vector. Ignore invalid pixels. |

Each camera uses file names such as `front-beauty.png` and `front-lines.svg`. Raw maps use the same view coordinates as their line drawing. The composite sheet rescales all views together for print. Use the raw view files for pixel overlays.
