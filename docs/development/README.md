# Developing the toolkit

Use a clean Git checkout with a writable working directory. Review code before running it, including scenes and test scripts. No install step or account is required.

## Environment

Use Git, Node.js 20+ with npm and Python 3.10+ with its standard library for privacy and release checks. These are compatibility floors. Prefer patched, maintained releases. The skill itself needs only Node to build. Its output opens offline in a browser with WebGL 2.

- Windows PowerShell — ensure `node`, `npm.cmd`, `python` and `git` resolve on PATH. Use `npm.cmd` for the commands below if script policy blocks the npm wrapper.
- Linux and macOS — use a POSIX shell and provide a `python` executable on PATH, for example by activating a Python 3 virtual environment. A shell alias alone will not reach npm scripts. Keep filename case exact.
- Use `node --version`, `npm --version`, `python --version` and `git --version` to record the actual environment. Support evidence is specific to each test run. The initial setup check covered Windows with Node 24 and Python 3.10. POSIX combinations remain unverified by that check.

## From the repository root

```sh
node tools/check-style.mjs --self-test
node tools/check-style.mjs
npm test
npm run examples
git diff --exit-code HEAD -- examples
npm run privacy
```

The style check reads tracked and nonignored new files in a Git checkout. It checks UTF-8 without BOM, LF, a final newline, no tabs or trailing spaces, JS syntax and JSON parsing. Binary JPG, PNG, GLB and ZIP files are exempt. Use two spaces per level, four for Python and match neighboring code. Review the diff instead of reformatting unrelated code. Privacy checks cover staged changes and history, so stage intended paths explicitly before running them.

`npm test` exercises math and the pipeline, including equality with all six checked-in demos. To prove drift detection in a disposable clone, append a space to `examples/starter.html` and run `npm test` again. Expect the rebuild diagnostic. Restore only that disposable file with `git restore -- examples/starter.html`. For intentional changes inspect any HTML edits first. Recover source before replacing unique work. Run `npm run examples -- --replace`, inspect the diff and rerun tests. Ordinary regeneration refuses changed output.

## Where to edit

| Location | Purpose |
| --- | --- |
| `skills/build-html-3d/` | Standalone skill instructions, agent metadata, references and license |
| Skill `assets/examples/` | Editable scene bodies and landmark data |
| Skill `assets/viewer/` | Shared runtime, controls, rendering and HTML template |
| Skill `scripts/` | CLI, bundling, camera fit, GLB, registered exports and optional preview |
| `examples/` | Generated starter, fan, headland, orrery, relay and signal HTML |
| `docs/` | Guides and curated screenshots, refreshed separately |
| `tests/`, `tools/` | Regression tests and maintainer utilities |
| `proof/`, `dist/` | Ignored local evidence and release outputs. Keep private inputs separate. |

## Registered export checks

`npm test` includes the versioned manifest example, measurement fixtures,
projection, snapshot, output safety, surface maps, line clipping and CLI.
The full fan CLI invocation is optional. Set `HTML3D_CLI_BROWSER=1` to include
it. With browser tools configured, run the following from the project root.
Choose a fresh evidence directory. Keep the resulting files private.

```sh
node tests/baseline/check.mjs
node tests/work/11-UX/check.mjs
node --test tests/work/11-CAPTURE/capture.test.mjs tests/work/11-SHEET/sheet.test.mjs
node tests/export/views/generate.mjs proof/registered
node tests/export/views/check.mjs proof/registered
```

The independent reader uses Node built-ins and analytic fixtures. It checks
each payload against its own manifest. Repeated ruler exports require
identical scene and camera metadata, SVG, numeric maps and alpha. Display
images can vary by one RGB level in at most 32 channels across the run.
Review larger changes before accepting the candidate. Review the
actual outputs at native size, including wires, stair edges, the pendulum
and the shared scale. A multisampled display edge may cover only part of a
pixel. Compare categorical maps at pixel centers. See the [map contract](../../contracts/export-v1/README.md).

Keep build and runtime free of required third-party packages. Review licenses, versions, integrity and installation scripts before adding tools. Use reviewed, separately installed modules for optional tests. Set `HTML3D_VALIDATOR` to the gltf-validator module for independent GLB checks during `npm test`. For `npm run browser`, set `HTML3D_PLAYWRIGHT` to a Playwright driver and `CHROME_PATH` to a compatible executable. See [browser proof](../../skills/build-html-3d/references/testing.md#browser-proof). Report unavailable checks explicitly. Rehearse `npm run release` only in a fresh clean checkout with no previous dist outputs.

## Portable checks

For the [scene handoff](../../skills/build-html-3d/references/handoff.md), use an empty destination and the same Node and zlib versions on build and exact readback. The third command additionally needs the local browser tools described above.

```sh
node tests/interchange/handoff/run.mjs proof/paddle
node tests/interchange/handoff/run.mjs --verify proof/paddle
node tests/interchange/handoff/browser.mjs proof/paddle proof/paddle-browser
```

Inspect the two cameras at both times and compare the two shaft supports, the seven fixed marks and the moving fitting. Check the keyboard and touch time controls on the standalone page. The example reports maximum errors per component. Its renderer supports the example's rigid, opaque material subset. Set `HTML3D_VALIDATOR` during `npm test` to check both finished GLBs with the optional external validator.

Use the optional browser and validator modules described above. Use a new folder under an existing parent for the matrix. These tests run trusted demo programs and record local artifacts.

```sh
node tests/materials/check.mjs
node tests/interchange/matrix/check.mjs roundtrip
```

Compare report.json and the twelve offline previews. The independent reader handles the indexed triangle subset written by this kit. Check the Khronos diagnostics, channel probes, bounds in metres and intermediate animation errors. A clean validator result alone cannot verify the author's intent. Keep raw test output outside version control.
