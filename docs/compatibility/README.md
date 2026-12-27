# Compatibility through 2.0

The [optional handoff candidate](../../skills/build-html-3d/references/handoff.md) adds a Node entry point and two version 1 receipt kinds. Select by the exact skill inventory and source revision. An earlier 2.0 installation lacks these files. Keep the original installation intact, stage the whole candidate separately and opt in only after validating the example. Remove the import and return to the earlier kit to roll back. No old page, asset, registered package, or command requires conversion.

The 2.0 [turnaround preset](../../skills/build-html-3d/references/turnaround.md) is opt-in. It adds a version 2 registered package, a separate review page and an optional local mapping. The ordinary drawing and map commands continue to emit version 1. Use `verify-export` for either version. An older consumer should reject unknown versions and continue using ordinary exports until updated. Preserve the older installation, files and adapter receipts when testing an upgrade.

The camera frame and inverse are column-major transforms between the centered semantic frame and world coordinates. The manifest stores world-space camera axes, origins, positions, part transforms and normals. `sourceId` hashes the normalized design. `snapshotId` hashes the serialized render snapshot. `packageId` hashes the compact UTF-8 JSON serialization in writer key order, including file identities but excluding `packageId` itself. Do not reserialize or hand-edit a package. These hashes support readback and comparison, not publisher authentication. Rendering may vary across hardware.

The 1.4–1.9 candidates revise the skill instructions, tests and documentation. They keep the 1.3 viewer, commands and formats.

The [optional adapters](../adapters/README.md) consume the unchanged 1.2 portable format. The asset generator still identifies itself as 1.2.0. No viewer or authoring API changes. Install each tool separately. Keep older exports and editable designs for rollback.

The additive `asset` command creates a fresh directory. It uses a separate
manifest from 1.1 drawings. Source IDs are stable across formats, but numeric
node indices belong to each export. Keep `glb` for callers expecting the old
binary layout. No scene migration is required. To roll back, select your
previous verified skill and reopen the original design. glTF omits executable
logic and cannot reconstruct the design. See [portable assets](../../skills/build-html-3d/references/assets.md).

Record the exact revision, package version and hashes with each deliverable.
A page embeds its own runtime. Updating the skill leaves existing pages unchanged.
Keep the editable design, references and original page separately.

## Stability and review

- **Public** covers documented scene calls, the named exports documented for
  `scripts/handoff.mjs`, coordinate and unit conventions,
  documented browser controls and hooks, CLI invocations, report fields and
  their meanings. Accept additional fields and compare floats with tolerances.
- **Revision-specific** covers generated HTML bytes and markers, script hashes,
  pixels, mesh ordering, preview reports and diagnostic wording. Compare against
  the matching builder. Pin automation to a tested revision.
- **Internal** covers undocumented object fields, other direct module imports,
  DOM structure, shader internals, caches and test helpers. Use the
  documented hooks instead of patching generated code.

Apply semantic versioning to public behavior. Classify a crop count correction
as a patch, an opt-in output flag retaining existing defaults as a minor change,
and changing the default length unit as a major change. Raising the required
Node floor also needs breaking-change review. These are classification examples.

For deprecation, document the replacement and migration in a minor release,
retain both paths through at least one subsequent minor release and remove only
in a later major release. If a security risk requires earlier intervention,
coordinate privately, document the impact and have the owner review the
compatibility decision before release. No impending removals or dates are implied.
Follow [governance](../../GOVERNANCE.md) for proposals and
[security policy](../../SECURITY.md) for affected versions. Target compatible
fixes to the latest 1.0.x patch. Consider older backports individually only
with owner approval and matching regression coverage.

In the [changelog](../../CHANGELOG.md), group user-visible entries under Added,
Changed, Deprecated, Removed, Fixed or Security as applicable. Include affected
inputs, migration and rollback instructions. Keep confidential findings private
until coordinated disclosure. Move entries from Unreleased only on release.

## Scene and viewer inventory

A design is a trusted JavaScript function body receiving `s`. Use unique string
IDs, local XYZ triples in a right-handed Z-up frame, degrees for rotation,
seconds for playback and one shared length unit. For centimetre designs set
`s.set({metresPerUnit: 0.01})` before re-exporting and check a known length.
See [authoring signatures and options](../../skills/build-html-3d/references/authoring.md)
and [camera conventions](../../skills/build-html-3d/references/reconstruction.md).

| Receiver | Documented surface |
| --- | --- |
| s construction | set, seed, random, group, box, beam, rod, lathe, sphere, ring, tube, extrude, mesh |
| s measurement | pose, update, node, inside, bounds, point, view, camera, firstHit, visibleFrom, region, test, expect |
| s interaction | label, action, onFrame, onPick, onKey. Register one callback per event type. |
| window.html3d | Wait for ready. Read scene, camera, lens, gl, time, frames, playing, view, clay and selection. Check window.html3dError. |
| Viewer methods | choose, setTime, setPlaying, setClay, setBare, comparison, show, isolate, repaint, render, coverage, pick, syncActions |

Use a modern browser allowing local HTML, inline JavaScript authorized by the
page policy, WebGL 2, SVG, pointer and keyboard events and animation frames.
Check actual GPU availability, resizing, device pixel ratio and reduced motion
on each target. A browser name alone gives no rendering guarantee. View hashes
select a camera and `#compare` opens comparison when an image is present.

## Commands and data

Use Node 20+ and `node skills/build-html-3d/scripts/html3d.mjs` followed by
one row below. Use `help`, `--help` or `-h` for usage. Create the destination
parent directory for single-file commands first. For `views` and `maps` supply a new directory. Prefer fresh outputs. Only use `--force` to replace a reviewed
regular output with a single link. Writes return file, bytes and sha256.

| Arguments | Result |
| --- | --- |
| init scene.js [--example NAME] | Copies starter by default. Alternatives are fan, headland, orrery, relay and signal. |
| check scene.js | Runs the design and synchronous tests. Reports title, parts, geometryCount, triangles, passed labels and views with id, points, cropped and depthClipped. |
| build scene.js scene.html [--reference IMAGE] | Check report plus output. Offline .html or .htm includes source, runtime, notice and optional PNG, JPEG or WebP. |
| glb scene.js scene.glb | Check report plus output. Static visible geometry, hierarchy and approximate materials in metres. Keep HTML for motion, shader effects and interaction. |
| extract scene.html recovered.js | Copies recognizable design text only. |
| audit scene.html | Reports sha256, sceneSha256, reference and templateMatch on normalized input using the current template. |
| fit landmarks.json | Reads size [width,height], camera, solve keys, points with world triples and pixel pairs, optional name, weight, holdout and optional pixel tolerance. Reports camera, initialWeightedRmsPx, fitRmsPx, holdoutRmsPx, maxPx, withinTolerance and per-point errors. |
| doctor [--full] [--quiet] [--json] | Checks the skill and local access. Full mode adds optional browser and WebGL probes. |
| views INPUT NEW_DIR | Beauty, clay, SVG line work and A3 sheet from one pose. |
| maps INPUT NEW_DIR | Pixel-center coverage, RGB24 IDs, linear float depth with preview and world normals. |

See [view and map options](../../skills/build-html-3d/references/exports.md)
and [manifest version 1](../../contracts/export-v1/README.md).
A new builder can change generated bytes and hashes. Preserve the previous
builder and HTML. Use `extract` and review the source to migrate older pages.
The 1.1 capture path accepts matching templates only. Existing `build`, `fit`,
`glb` and camera conventions are retained. New viewer shortcuts include
P for Explore and Shift plus arrows for pan. Custom key handlers run first
outside dialogs. Explicit `seekable:true` enables direct animation sampling.

Read JSON from stdout for successful data commands. For `doctor`,
`views` and `maps` request it with `--json`. Keep scene logging off
stdout. Invalid arguments, unsafe writes, invalid geometry, failed checks and
template mismatches normally produce a diagnostic on stderr and exit 1.
A fit outside tolerance returns JSON with withinTolerance false and exit 1.
An omitted tolerance yields null. Keep HTML3D_DEBUG stack traces private.

Optional `preview.mjs scene.html NEW_FOLDER` takes `--browser PATH`, `--width N`,
`--height N`, `--frames N` and `--help` or `-h`. It executes trusted pages,
produces PNGs and report.json and requires [browser setup](../development/README.md).
Keep captures private pending review.

## Recover a previous build

A legacy page can have readable author markers and still fail current audit.
Even two builds labeled 1.0.1 may have different script policies. Use the
original toolkit to check the old template if available. Neither extraction
nor a successful audit establishes trust. Recover without opening the page.

```sh
node skills/build-html-3d/scripts/html3d.mjs extract old.html recovered.js
```

Inspect the recovered JavaScript first. If markers are missing, retrieve the
saved source. After review, rebuild to a fresh name, restore any approved
reference explicitly and compare dimensions, views and interactions.

```sh
node skills/build-html-3d/scripts/html3d.mjs build recovered.js updated.html
node skills/build-html-3d/scripts/html3d.mjs audit updated.html
```

If comparison fails, retain the original and the pinned builder for diagnosis.
Avoid redistributing a vulnerable historical copy.
