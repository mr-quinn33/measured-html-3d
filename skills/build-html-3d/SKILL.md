---
name: build-html-3d
description: Create or revise interactive 3D in one offline HTML file. 制作、修改或检查可离线打开的交互式三维网页。 Also use for six-view turnarounds, four beauty views, Tripo references and views for image-to-3D. 六面图、四向彩色渲染、图生三维参考图。 Use for interactive objects, environments, games, animations, spatial data, and matching a reference camera. Includes a portable scene builder, camera fitting, mesh checks, portable GLB and editable glTF, registered technical drawings, data maps and offline browser review. Keep the existing renderer when editing a supplied HTML app. Skip flat artwork and native engine implementation.
license: MIT
---

# Measured HTML 3D

For a new scene deliver one original interactive page users can open offline. For an object export deliver the requested images and offline review folder. Start with the [author checklist](references/quickstart.md) for a first request. Keep measurements and editable source together.

## From one request to a working page

- **New scene** — use the bundled WebGL 2 viewer. Resolve this installation yourself. Use [first run](references/first-run.md) for setup and [brief](references/brief.md) for a worked plan. Choose routine details yourself. Ask only about missing information that changes the result.
- **Edit** — keep the original. [Recover text safely](references/reopen.md), preserve custom shell changes and [identify protected measurements](references/changes.md). [Revise a copy](references/revision.md) and [keep the next edit understandable](references/continuity.md). For [existing apps](references/existing-projects.md) keep their renderer, units, controls and lifecycle.
- **Supplied materials** — [check allowed uses](references/input-routing.md) before reading or bundling. [Join assets and data](references/asset-workflow.md) only where licensed. Preserve required notices.
- **Match** — fit allowed landmarks first with [camera and construction](references/reconstruction.md). [Reserve points for verification](references/reference-walkthrough.md). Keep private inputs out of the page. Identify inferred dimensions.

Before building, turn each requested feature into an observation. Design the silhouette, connections, behavior and controls for this subject. Borrow a technique from a sample only when it helps. Make context visible even with the title hidden. Vary the silhouette and staging with the request. Keep the focal action easy to follow at phone width.

## Build a believable scene

1. **Define what must work.** Identify the primary view, expected screens, interactions, dimensions and regions that must remain readable. State the inferred scale and depth when a drawing leaves them uncertain.
2. **Place the camera before detail.** Set units, axes, floor and lens. Project a few known landmarks. Trace a screen point back onto a known surface. Keep the camera fixed while correcting proportions. Vertical edges can converge in perspective. Check an orthographic elevation before changing an upright.
3. **Finish one representative assembly.** Build solid sections, backs, attachments and clearances. Group parts at real pivots. Inspect the primary view, a revealing oblique and a neutral clay view. Correct the source geometry before repeating it. A flat picture behind a draggable camera cannot substitute for the subject.
4. **Make surface changes follow causes.** Locate wear at contact patches, runoff below real seams, light near its source, shade at joints and displacement along plausible axes. Protect the focal subject and interaction surface. Avoid uniform noise, arbitrary clutter and copied demo styling.
5. **Test the failure that matters.** Encode a physical or functional invariant, such as a bearing, line of sight, movement envelope or recorded landmark. Verify the final file offline and inspect real renders. See [Testing and delivery](references/testing.md).

## Use the kit

Resolve `SKILL_DIR` to the directory containing this file. Run tools from the user's project and keep editable sources and generated files there. The builder uses only Node built-ins. The finished HTML needs a WebGL 2 browser.

```sh
node "$SKILL_DIR/scripts/html3d.mjs" doctor
node "$SKILL_DIR/scripts/html3d.mjs" init design.js
# Replace the starter with the requested design before continuing.
node "$SKILL_DIR/scripts/html3d.mjs" build design.js scene.html
node "$SKILL_DIR/scripts/html3d.mjs" audit scene.html
```

Edit `design.js` after initialization. It is the body of a function receiving `s`. The builder checks geometry and runs the authored tests. Use `check design.js` on its own to diagnose problems without writing output. Use `init design.js --example NAME` to copy a worked example. Read only the one closest to the task.

Choose [one useful technique](references/recipes/index.md) or start blank. Read the short guide for the hardest part of the request before writing the design.

| Challenge | Guide |
| --- | --- |
| Shape, supports, organic landmarks | [Form](references/recipes/form.md) |
| Staging, finish and readable contrast | [Art direction](references/recipes/art-direction.md) |
| Motion, picking and reversal | [Interaction](references/recipes/interaction.md) |

See [Authoring](references/authoring.md) for scene geometry and events. The builder, checker and exporter execute scene code. Review inputs before running them. Treat an imported model as data.

## Verify the result

1. Keep the first build. Inspect the first frame **before input**. Click the actual control, inspect halfway and at both limits, then reverse it. Compare part positions to the expected travel, support and clearance. Measure a moving joint against a separate fixed landmark.
2. [Inspect](references/inspection.md) from the requested angle and a revealing second angle, including at phone width. Check what blocks the subject and what appears beyond it. Track labels through motion and resize. Use `s.label` with occlusion where suitable. Hide blocked anchors. If adding custom overlays, project after the final layout and camera update.
3. For optional automated views run `node "$SKILL_DIR/scripts/preview.mjs" scene.html proof` with a fresh directory. Inspect actual images. Audit alone verifies packaging. State which live checks were unavailable.
4. On failure [record the view, state and discrepancy](references/diagnosis.md). [Fix the source](references/repair.md), rebuild to a new name and repeat that check and an unaffected view. Keep the test and tolerance intact.
5. Open the renamed HTML alone offline, check errors and repeat the interaction. [Deliver one file](references/delivery.md) with controls, assumptions and limits.

## Export a selected object

For “four beauty views”, “six-view turnaround”, “views for image-to-3D”, “Tripo references” or “include the top” (四向彩色渲染、六面图、图生三维、Tripo 参考图、加上俯视图和底视图), read [turnarounds](references/turnaround.md) or [中文指南](references/turnaround-zh-CN.md). Inspect trusted source first. Select the prop by stable ID and check the semantic front against a landmark. Use `--whole` only for a confirmed standalone object.

```sh
node "$SKILL_DIR/scripts/html3d.mjs" views model.js new-set --preset turnaround --part lantern --front local --target tripo-h35 --json
node "$SKILL_DIR/scripts/html3d.mjs" verify-export new-set --json
```

Omit the target for inspection. For exactly four pictures add `--views front,left,back,right --passes beauty`. For important upper details add `--critical-top ID` or `--critical-top unknown` and inspect the separate elevated view. Check `review.html` offline. Hand over only the named opaque side views for H3.5 when ready. Keep top, bottom, perspective and maps for review. Flag missing coverage. No upload, generation or external communication.

## Other optional exports

For an external renderer and GLB that must share an evaluated scene, use the [scene handoff](references/handoff.md) or [中文指南](references/handoff-zh-CN.md). Select only authored layers, add local details before export and verify the final HTML separately.

Use [rendering](references/rendering.md) for custom shaders, [registered views and maps](references/exports.md) for drawings or numeric evidence and [portable assets](references/assets.md) for GLB or glTF. Check capabilities before capture and verify transfer losses separately.
