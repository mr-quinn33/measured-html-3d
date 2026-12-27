# Measured HTML 3D

**English (EN)** · [简体中文 (zh-CN)](README.zh-CN.md)

[Security and private reporting](SECURITY.md) · Scene files execute JavaScript. Review them before building or previewing.

**Build a 3D model, test its geometry and share it in one offline HTML file.** Measured HTML 3D is a Codex skill and command-line toolkit for developers and AI agents. Write an editable scene in JavaScript and keep the design requirements alongside it as executable checks.

[Install the skill](#install-the-skill) · [Build a scene](#build-a-scene) · [Fan drawing](#export-a-measured-fan) · [Camera fitting](#match-a-reference) · [Examples](#examples) · [MIT license](LICENSE)

[![A cutaway island with a striped lighthouse, keeper's cottage, moving water and a moored boat](docs/headland.jpg)](examples/headland.html)

[The Headland](examples/headland.html) · [Editable design](skills/build-html-3d/assets/examples/headland.js)

## Ask for a scene

> Make a folding desk light with a blue shade and brass hinge. Show me the fold from the side. Give me one offline HTML file.

With the skill installed, an agent with local file access and Node.js 20+ can start in an empty folder. Expect one HTML link, controls and a short account of the checks and assumptions. Open it directly in a WebGL 2 browser. The viewer needs no installation or server. [First run](skills/build-html-3d/references/first-run.md) explains optional browser verification. A packaging check alone leaves the rendering and interaction unverified.

| Task | Starting point |
| --- | --- |
| Make a scene | [First request and color change](docs/start/README.md) · [Choose a technique](skills/build-html-3d/references/recipes/index.md) |
| Fix clipping or drift | [Inspect alternate views and motion](skills/build-html-3d/references/inspection.md), [diagnose the cause](skills/build-html-3d/references/diagnosis.md) and [retest](skills/build-html-3d/references/repair.md). |
| Edit a page | [Recover trusted source](skills/build-html-3d/references/reopen.md), preserve constraints such as pivots and views, and [save a separate revision](skills/build-html-3d/references/revision.md). Reopen the original to undo. |
| Use supplied materials | [Check allowed uses](skills/build-html-3d/references/input-routing.md). Keep comparison-only images out of delivery. Preserve an existing renderer and loader. |

## Export a six-view turnaround

> Export this chest for Tripo. Include the top and underside so I can check the details.

One pose and one scale give you six color, clay and mask views. With the H3.5 target, only the front, left, back and right beauty PNGs enter the input list. Top and bottom stay available for inspection. Open `review.html` to switch passes, inspect full-size images and copy relative paths. Rendering requires a local browser driver. No Tripo account, upload or generation job is involved.

[![Six registered views of the chart chest with four ordered input paths](docs/turnaround.jpg)](skills/build-html-3d/references/turnaround.md)

Reproduce the example from the project root. Add `--preview` for a 512 px preview like the one above. Production defaults to 2048 px. Use a new folder each time. See the [export guide](skills/build-html-3d/references/turnaround.md) and [measurement checks](tests/skill/turnaround/README.md).

```sh
node tests/skill/turnaround/fixtures/generate.mjs objects
node skills/build-html-3d/scripts/html3d.mjs views objects/chest.js chart --preset turnaround --part chest --front local --target tripo-h35 --json
node skills/build-html-3d/scripts/html3d.mjs verify-export chart --json
```

## Project direction

If you lengthen the blades on the [desk fan](examples/fan.html), will they still clear the guard? The [fan design](skills/build-html-3d/assets/examples/fan.js) checks that the blades clear the guard through a full rotation, sit 72° apart and share one rotor. It also checks that you can click all four switches from the desk view. Run these checks from the repository root with Node.js 20 or newer.

```sh
node skills/build-html-3d/scripts/html3d.mjs check skills/build-html-3d/assets/examples/fan.js
```

**The model and its checks are the core of the project.** The same triangles drive rendering, picking, visibility tests and static GLB export. The technical drawings and maps share one pose. Their manifest records dimensions, pivots and part IDs. We check the files independently to find differences when reading them back. Preserving those measurements across exported assets remains a priority.

**Keep the model independent of the renderer.** We want teams to keep using Three.js, Blender or their game engine of choice. When those tools already handle a task well, we’ll favor standard formats and optional adapters. Building a competing general-purpose renderer or editor is outside our scope.

The bundled viewer lets anyone review a model offline in a WebGL 2 browser. The HTML includes all the JavaScript and GLSL it needs, with no server or CDN required. The builder uses only Node.js built-in modules. Browser automation is optional.

## Install the skill

[Optional FBX and Unreal tools](docs/adapters/README.md) run separately from the offline skill.

For a local candidate, use the matching project checkout or extract the verified standalone skill ZIP into an empty folder. The download and installer links below follow the published branch, which can differ from the candidate.

[Download the repository](https://github.com/mr-quinn33/measured-html-3d/archive/refs/heads/main.zip) and extract it, or clone it with Git. Copy **[skills/build-html-3d](skills/build-html-3d)** as a complete folder. Keep `SKILL.md`, `agents`, `assets`, `scripts`, `exporters`, `references` and `LICENSE` together.

You can also give the Codex skill installer this prompt.

> Install the build-html-3d skill from https://github.com/mr-quinn33/measured-html-3d/tree/main/skills/build-html-3d

For Codex, choose **one** location. [Codex skill discovery](https://learn.chatgpt.com/docs/build-skills) describes the current user and repository scopes.

| Scope | Destination |
| --- | --- |
| Personal, across projects | `~/.agents/skills/build-html-3d/` |
| One repository | `.agents/skills/build-html-3d/` under its root |
| A client that uses a Codex home for personal skills | The `build-html-3d` folder inside that client's `CODEX_HOME/skills/` |

Open a fresh session if the skill picker has not refreshed. Try one of these prompts.

> Use $build-html-3d to make a folding desk lamp in one offline HTML file. Put the pivots at the actual hinges. Add a side view, a fold control and a test that the shade clears the base.

> Use $build-html-3d to match my reference drawing. Preserve the opening width, show which depths you inferred, and check the supports from the back. Keep the drawing out of the finished HTML.

The [skill instructions](skills/build-html-3d/SKILL.md) also work as a design and review checklist for a custom renderer.

## Build a scene

Run from this repository. The following commands work in PowerShell and POSIX shells. The first copies an editable example. Change its dimensions or materials before building. The builder runs the scene tests. Use `check` separately to diagnose a failure without writing an output.

```sh
node skills/build-html-3d/scripts/html3d.mjs init my-scene.js
node skills/build-html-3d/scripts/html3d.mjs build my-scene.js my-scene.html
node skills/build-html-3d/scripts/html3d.mjs audit my-scene.html
```

Open `my-scene.html` directly. Drag to orbit, Shift-drag to pan and scroll to zoom. Select a part, then choose **Isolate** for a close view. Press **P** to explore parts and camera controls without dragging. Use **Shift + arrows** to pan and **0** to reset. Press **N** for clay, **H** to hide the controls and **?** for help. The examples also support touch. When rebuilding, use a new name or add `--force` to replace a known output.

A scene file is the body of a JavaScript function receiving `s`. For example, replace the copied source with this complete design.

```js
s.set({ title: 'Counterpoise', accent: '#efb963', clearFooter: true });
s.box('foot', [0, 0, .1], [3, 2, .2], '#35536a', { bevel: .04 });
s.rod('axle', [0, 0, .2], [0, 0, 1.35], .09, '#caa35d');

s.group('assembly', { at: [0, 0, 1.35], title: 'Balance arm' }, () => {
  s.beam('arm', [-1, 0, 0], [1, 0, 0], .12, .12, '#dfa557');
  for (const side of [-1, 1]) {
    s.sphere('weight-' + side, [side, 0, 0], .26, '#cd6544');
  }
});

s.onFrame(t => s.pose('assembly', { turn: [0, 0, 38 * t] }));
s.view('main', 'Overview', { yaw: 28, pitch: 25, padding: 1.32 });
s.view('side', 'Elevation', { yaw: 0, pitch: 0, span: 'auto', padding: 1.4 });
s.test('Axle bears on the foot', () => {
  const gap = s.bounds('axle').lo[2] - s.bounds('foot').hi[2];
  s.expect(Math.abs(gap) < 1e-6, 'Bearing gap');
});
```

See [the authoring reference](skills/build-html-3d/references/authoring.md) for meshes, nested transforms, event handling, labels and custom controls.

## Export a measured fan

Use the [optional browser setup](skills/build-html-3d/references/testing.md#browser-proof) for the drawing and rendered images. Point `HTML3D_PLAYWRIGHT` at a reviewed driver module and `CHROME_PATH` at Chrome if needed. From the repository root, choose an output folder that does not exist yet.

```sh
node skills/build-html-3d/scripts/html3d.mjs doctor --full --json
node skills/build-html-3d/scripts/html3d.mjs views skills/build-html-3d/assets/examples/fan.js fan-package --passes all --pairs skills/build-html-3d/assets/examples/fan-dimensions.json --json
```

Open `fan-package/sheet.svg` or `sheet.png`. Check the 234.6 mm overall width against the 230.58 mm front rim. The fasteners account for the difference. Print at 100% on landscape A3. The 30 files include the sheet pair, nine files for each of three views, and `manifest.json`. All three views share the same pose and scale.

For numeric maps only, Node can sample the rotor at a quarter second directly from a trusted page built with this template.

```sh
node skills/build-html-3d/scripts/html3d.mjs maps examples/fan.html rotor-maps --part rotor --time 0.25 --views front,right,top --size 640x900 --units cm
```

Both commands execute the design, even with `--dry-run`. Check the source first. The drawing units affect labels. Numeric depth stays in scene units. See [camera axes, point pairs and map decoding](skills/build-html-3d/references/exports.md) and the [versioned manifest example](contracts/export-v1/README.md).

## Transfer a measured fan

Use Node.js 20+ and a new directory for each export. Review the scene first. Even `--dry-run` executes the program to estimate file sizes.

```sh
node skills/build-html-3d/scripts/html3d.mjs asset skills/build-html-3d/assets/examples/fan.js fan-glb --preset textured
node skills/build-html-3d/scripts/html3d.mjs asset skills/build-html-3d/assets/examples/fan.js fan-edit --preset editable
```

Send the single GLB for a static textured model. For editing, move the glTF, BIN and PNGs together. Use `--preset animated` for a GLB with sampled rigid motion. Choose `geometry` for a static model without maps. Inspect `manifest.json` for part IDs, texture channels and losses. The fan keeps its rotor pivot, while its speed controls stay in HTML. Add `--strict` to reject losses. See the [capability table and migration notes](skills/build-html-3d/references/assets.md).

## Share a finished scene with another renderer

An external renderer can read the same checked [asset v1](contracts/asset-v1/README.md) that produces a GLB. The [desktop semaphore](tests/interchange/handoff/paddle.js) turns on a dial, adds a fitting under a moving hinge and compares two cameras at two times. From the project root, review the source and choose a new output directory.

```sh
node tests/interchange/handoff/run.mjs proof/paddle
node tests/interchange/handoff/run.mjs --verify proof/paddle
```

Open `proof/paddle/index.html` offline. Inspect `report.json` for measured errors and `consumer.receipt.json` for the page digest. The example renders frozen poses under its own light. See the [optional Node interface and migration guide](skills/build-html-3d/references/handoff.md) before adapting a renderer.

## Match a reference

When a pillar seems to lean, a second view can distinguish a tapered model from a perspective effect. Start with a known dimension and record world points and their corresponding image pixels. Keep a couple of landmarks out of the fit to test the result.

```sh
node skills/build-html-3d/scripts/html3d.mjs fit skills/build-html-3d/assets/examples/landmarks.json
```

This [sample](skills/build-html-3d/assets/examples/landmarks.json) uses rounded measurements from the starter and reports errors in pixels. Use the resulting camera in `s.view`. When the reference is suitable for distribution, `build my-scene.js review.html --reference image.png` embeds it for a movable comparison. Press **C** to compare. Leave the option off for a private reference. The model remains fully three-dimensional.

[Camera and construction](skills/build-html-3d/references/reconstruction.md) covers forward and inverse projection, visibility over a protected region, ambiguous fits and support tests. [Rendering and motion](skills/build-html-3d/references/rendering.md) explains shading, animation and adapting the workflow to a larger application.

## Examples

Each HTML file is independent. Download or extract it and open it locally. GitHub's source view shows the file contents. The matching design is the smaller file to edit. Use `init model.js --example NAME` to copy any of the six designs.

| [Orrery](examples/orrery.html) · [Source](skills/build-html-3d/assets/examples/orrery.js) | [Desk fan](examples/fan.html) · [Source](skills/build-html-3d/assets/examples/fan.js) |
| --- | --- |
| [![Brass orrery and moving planet rings](docs/orrery.jpg)](examples/orrery.html) | [![A turquoise fan with five curved amber blades](docs/fan.jpg)](examples/fan.html) |
| `orrery` changes orbital speed while preserving the angles of three drives. | `fan` connects the physical switches and toolbar to the same motor. |
| [**Signal Field**](examples/signal.html) · [Source](skills/build-html-3d/assets/examples/signal.js) | [**Relay**](examples/relay.html) · [Source](skills/build-html-3d/assets/examples/relay.js) |
| [![A field of colored columns encoding a synthetic signal](docs/signal.jpg)](examples/signal.html) | [![A puzzle with brass switches and glowing connectors](docs/relay.jpg)](examples/relay.html) |
| `signal` maps 247 synthetic samples to height and color. Switch datasets, select a column or find the peak. | `relay` is a playable circuit puzzle. Turn the dials to light every wire, then test undo and reset. |

Also try [`starter`](examples/starter.html) for a simple pendulum and [`headland`](examples/headland.html) for a coastal scene with changing tide and daylight.

## Recover or export

```sh
node skills/build-html-3d/scripts/html3d.mjs extract my-scene.html recovered.js
node skills/build-html-3d/scripts/html3d.mjs glb recovered.js model.glb
```

`extract` recovers the embedded design source. Keep any custom shell and original images separately. The legacy `glb` command’s [glTF 2.0](https://github.com/KhronosGroup/glTF/blob/main/specification/2.0/Specification.adoc) export contains the initial visible meshes, hierarchy and approximate base materials in metres. Motion, procedural shading, simulated light and interactions stay in HTML.

## Verify changes

[Getting started](docs/start/README.md) · [Setup](docs/development/README.md) · [Help](SUPPORT.md) · [Contributing](CONTRIBUTING.md) · [Compatibility](docs/compatibility/README.md) · [Changes](CHANGELOG.md)

- In a Git checkout, `npm run check` runs style, links, demo drift, dependencies, provenance and tests. Use `npm run check:negative` for failure cases.
- `npm run visual` runs the Chrome smoke check. For [full visual review](tests/visual/README.md) use `npm run visual -- --full --hardware`.

- `npm run privacy` checks the staged files and Git history for common private data patterns. See [the pre-publication checklist](SECURITY.md#before-sharing-changes).
- `npm test` checks camera math, mesh validity, example builds, source recovery, export commands, measurements and maps. It uses no installed packages. Set `HTML3D_VALIDATOR` to a local Khronos `gltf-validator` module for an additional validator pass.
- `npm run examples -- --replace` rebuilds the checked-in HTML examples. Run it after modifying the viewer or example sources and review the changes.
- `npm run browser` exercises the examples in offline Chrome with Playwright Core. It checks for ghost outlines in perspective and orthographic views, tries different screen sizes and tests the controls, including a complete puzzle solution. Add `-- --write-covers` to refresh the README pictures.
- For your own file, use `node skills/build-html-3d/scripts/preview.mjs my-scene.html proof`. Follow [Testing and delivery](skills/build-html-3d/references/testing.md) for the optional browser setup, captures and timing limits.
- In a clean Git checkout with Node and Python 3.10+, `npm run release` creates four ZIPs with manifests and checksums in a fresh `dist/`. Run `npm run release -- --verify` to compare them with a rebuild. See the [release checklist](docs/release/README.md).

Scene source is executable JavaScript. Review it before building, checking or exporting. The template audit checks packaging and cannot establish whether a program is safe. The viewer targets procedural meshes and rigid assemblies. It has no general model importer, skeletal rig or physics engine.

## License

[MIT](LICENSE) · Copyright (c) 2026 mr-quinn33. The builder includes the toolkit notice in generated HTML. Check the terms for any assets you add separately.
