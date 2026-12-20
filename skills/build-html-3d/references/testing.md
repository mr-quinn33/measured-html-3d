# Testing and delivery

`SKILL_DIR` denotes the skill folder. Substitute its absolute path or set a shell variable. Quote paths with spaces. Run commands from an editable project directory. The scripts use Node 20 or newer. They read assets relative to themselves.

## Short build loop

```sh
node "$SKILL_DIR/scripts/html3d.mjs" init design.js --example starter
node "$SKILL_DIR/scripts/html3d.mjs" build design.js scene.html
node "$SKILL_DIR/scripts/html3d.mjs" audit scene.html
```

`init` copies an example. Edit or replace it before building. Use `check design.js` to test without writing output. Only when needed, run `extract scene.html recovered.js` to recover the design or `glb design.js scene.glb` for a static transfer using the same CLI. Create the output parent first. For an intentional rebuild use `--force` on a known generated output. Keep the source, references and evidence separate.

- `check` runs author tests and checks geometry. It reports visible vertices outside each camera and vertices beyond its depth range. A deliberate detail shot may crop the object. Examine unexpected clipping, screen margins, changed tessellation and error messages.
- `build` applies the same tests, then embeds the editable source, renderer and MIT notice into one HTML document. Input code runs in both Node and a browser. Never run unreviewed programs or treat the JavaScript context as a sandbox.
- `audit` confirms that the file can be reproduced by this version of the template and identifies the embedded design by digest. It makes no judgment about code safety, shader compilation or visual quality. `extract` reads the embedded design only. It does not recover custom shell edits or a separate image. Re-supply the authorized reference when rebuilding a comparison.
- `glb` writes visible geometry, transforms and approximate base materials at time zero. The root converts Z-up authoring units to Y-up metres. Shader details, interactivity, animation and lighting remain in the HTML. Verify a required handoff by reloading the GLB in an independent reader and checking scale, winding and landmarks.

For a measured handoff, see [Registered views and technical maps](exports.md). Run `doctor --full --json` before WebGL capture. Use a new directory for each export. Check registration, units, foreground IDs and one depth reconstruction independently.

## Browser proof

First open the HTML in an otherwise empty directory with networking disabled. Check the console, model, controls, selection, orbit, narrow viewport and the requested interaction. Reload it under another filename. For a static deployment confirm that the intended host permits inline scripts. A local file test and a hosted test answer different questions.

Optional automated capture uses Playwright or Playwright Core installed in the project, plus Chrome or a compatible Chromium executable. Use the project's existing driver when available. On a fresh developer machine, if adding a dev dependency is appropriate, `npm install --no-save --package-lock=false playwright-core` installs the driver in the current project. This is unnecessary for authoring, building or opening the examples.

```sh
node "$SKILL_DIR/scripts/preview.mjs" scene.html proof --width 1440 --height 900 --frames 120
```

- Supply `--browser PATH` or `CHROME_PATH` for another Chromium executable. `HTML3D_PLAYWRIGHT` can point to an installed driver module. No server, network service or browser extension is needed.
- Use a fresh directory. Check `report.json` and open the PNGs. The script disables network access, checks for browser errors and empty geometry, samples the preset cameras, clay view, orbit, responsive layout and optional comparison. It uses reduced motion for stills. An animation sampled at two times can repeat, so inspect the intended action separately.
- `--frames` samples animation-frame intervals in a local browser after warmup. It reports the actual buffer dimensions and number of draws. Do not infer GPU time, display presentation or performance on other hardware. Static scenes receive forced redraws in this test.
- A bespoke keyboard handler, custom renderer or stripped-down shell may need its own browser checks. Verify the actual task, including object selection, time stepping or conflicts with native controls. The standard runner is scoped to kit output.
- If WebGL is unavailable, record the failure and which checks ran. Never count an error screen or fallback image as a successful render. For a context loss, let the viewer restore resources or report failure. Avoid graphics-driver or system-setting changes.

## Review gate

1. Confirm the exact delivered file and any authorized reference by digest. Confirm network-independent startup on a clean load.
2. Inspect contact points, hidden backs, scale and depth in a second view. Use clay to locate silhouette problems. Check both a desktop and narrow display for collisions with UI.
3. Exercise at least one input from start to visible result. Inspect animation at rest, mid-travel and limits. If camera matching matters, record the anchor errors and actual image overlay.
4. Fix the cause, rebuild and repeat affected checks. Give the user file links, controls, meaningful limitations and the tests actually performed.
