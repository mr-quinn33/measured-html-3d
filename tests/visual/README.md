# Reviewing viewer changes

Use a trusted checkout with Chrome and an independently installed playwright-core.
Set HTML3D_PLAYWRIGHT to its module directory if outside module resolution and
CHROME_PATH to override the executable. Run from the project root. The package
and browser are development tools only. No hosted jobs or credentials are needed.

```sh
node tools/check-visual.mjs
node tools/check-visual.mjs --full --hardware --out proof/candidate
node tools/check-visual.mjs --full --hardware --baseline proof/candidate --out proof/repeat
```

Create the parent folder first. Each output directory must be new. Smoke checks
the reduced-motion orrery at 2x, WebGL 2, pixel variation, console errors and
offline requests. Full adds keyboard and emulated touch, resize, simulated
context loss and recovery, playback, the browser suite across six examples
and two negative tests in a disposable copy. The latter remove the static
preview material reset and simulate detached shading with distant depth taps.
A timeout or unrelated crash does not satisfy either negative test.

Always include --hardware for a hardware claim. It rejects known software
renderers and requires a recognized GPU string. Renderer strings are a hint,
so verify the adapter and driver on the host and record them with the browser,
OS and revision. Unrecognized devices need separate manual investigation.
A successful smoke run alone cannot certify rendering quality or performance.

Review the home, alternate, clay, narrow, restored and moving frames. Check
legibility, cropping, material changes, contact shadows, controls and motion.
Compare only like environments. Red pixels mark any RGB channel changing by
more than eight levels. Any marked pixel fails comparison. Moving frames are
reviewed manually because capture timing varies. Inspect the originals even
for a clean diff. A maintainer must review the cause, record the accepted
revision and approve a replacement before it becomes a baseline.

Keep evidence private. Use only the reviewed bundled demo with no references.
The capture set is limited to six PNGs and five masks of at most 5 MiB each,
plus a summary without page URLs or raw console logs. Review device details
and visible content before sharing. Keep one approved set per environment and
the current candidate. Remove obsolete local captures after review and retain
only the decision, environment and hashes for superseded sets.
