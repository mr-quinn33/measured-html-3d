---
name: build-html-3d
description: Build, repair or evaluate true 3D in a single HTML file using raw WebGL 2 without Three.js. Use for interactive objects, environments, games, animations, spatial data, and matching a reference camera. Includes a portable scene builder, camera fitting, mesh checks, portable GLB and editable glTF, registered technical drawings, data maps and offline browser review. Skip flat illustrations and tasks that require an existing 3D engine unless the user wants a standalone alternative.
license: MIT
---

# Measured HTML 3D

Build a world that holds up when the camera moves. Keep one source for each dimension, transform and camera. Use the same surfaces to draw, inspect, cast rays and attach effects.

## Choose the shortest route

- For a new self-contained scene, use the bundled authoring kit below. Pick the nearest example and replace its design, including the controls and lighting. A blank project can start with a few lines in [Authoring](references/authoring.md).
- For an existing HTML application, inspect its coordinate conventions, renderer, lifecycle and input contract first. Keep the user's stack and integrate only the missing pieces. For a file from this kit, extract its design before editing. Preserve any customized shell separately.
- For a bespoke shader, very large environment or simulation, the workflow also works in a custom renderer. Use [Rendering and motion](references/rendering.md) for batching, materials, depth, reflections and time. The supplied viewer is optional.
- For aligned orthographic views, dimensions, part or material IDs, masks, normals or depth, use [Registered views and technical maps](references/exports.md). Run `doctor` before capture. Use `views` for a sheet or `maps` for numeric data, selecting one pose and one scale. Verify the results against known measurements.
- For transfer, use [Portable assets](references/assets.md). Run `node scripts/html3d.mjs asset scene.js delivery --preset textured` from the skill folder or choose `editable` for separate images and buffers. Review the loss report and verify pivots, channel packing and scale after moving the result. Keep the JS source and HTML for interaction.
- For an image match, start with [Camera and construction](references/reconstruction.md). Record allowed references and versions. Respect excluded sources. Use comparison images locally unless the user wants them distributed.

## Build a believable scene

1. **Define what must work.** Identify the primary view, expected screens, interactions, dimensions and regions that must remain readable. State the inferred scale and depth when a drawing leaves them uncertain.
2. **Place the camera before detail.** Set units, axes, floor and lens. Project a few known landmarks. Trace a screen point back onto a known surface. Keep the camera fixed while correcting proportions. Vertical edges can converge in perspective. Check an orthographic elevation before changing an upright.
3. **Finish one representative assembly.** Build solid sections, backs, attachments and clearances. Group parts at real pivots. Inspect the primary view, a revealing oblique and a neutral clay view. Correct the source geometry before repeating it. A flat picture behind a draggable camera cannot substitute for the subject.
4. **Make surface changes follow causes.** Locate wear at contact patches, runoff below real seams, light near its source, shade at joints and displacement along plausible axes. Protect the focal subject and interaction surface. Avoid uniform noise, arbitrary clutter and copied demo styling.
5. **Test the failure that matters.** Encode a physical or functional invariant, such as a bearing, line of sight, movement envelope or recorded landmark. Verify the final file offline and inspect real renders. See [Testing and delivery](references/testing.md).

## Use the kit

Resolve `SKILL_DIR` to the directory containing this file. Run tools from the user's project and keep editable sources and generated files there. The builder uses only Node built-ins. The finished HTML needs a WebGL 2 browser.

```sh
node "$SKILL_DIR/scripts/html3d.mjs" init model.js
node "$SKILL_DIR/scripts/html3d.mjs" check model.js
node "$SKILL_DIR/scripts/html3d.mjs" build model.js scene.html
node "$SKILL_DIR/scripts/html3d.mjs" audit scene.html
```

Edit `model.js` before the check and build. It is the body of a function receiving `s`. Use `init model.js --example NAME` to copy a worked example. Read only the one closest to the task.

| NAME | When to use it |
| --- | --- |
| [starter](assets/examples/starter.js) | A short build loop with a bearing and contact test |
| [orrery](assets/examples/orrery.js) | Nested machinery and swept clearances |
| [headland](assets/examples/headland.js) | A landscape, supports, tidal motion and custom shaders |
| [fan](assets/examples/fan.js) | A product with shaped blades and physical switches |
| [signal](assets/examples/signal.js) | Repeated data marks, projection and labels |
| [relay](assets/examples/relay.js) | A playable puzzle with picking, undo and a win condition |

See [Authoring](references/authoring.md) for scene geometry and events. The builder, checker and exporter execute scene code. Review inputs before running them. Treat an imported model as data.

Open the HTML by itself, try the controls, look for console errors and verify a second camera. For automated captures with an optional browser driver, run `node "$SKILL_DIR/scripts/preview.mjs" scene.html proof` using a fresh evidence directory. Read the actual images after capture. If browser verification is unavailable, report the precise untested behavior.

Deliver the working HTML and a concise guide to its controls. Offer the editable source and optional GLB when useful. Report measured results separately from artistic judgment, note meaningful departures from the brief and keep publication or uploads within the user's authorization.
