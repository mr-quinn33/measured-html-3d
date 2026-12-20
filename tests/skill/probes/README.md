# Tuner inspection rehearsal

Run from the project root with Node, a trusted installed kit, local Playwright and a Chromium browser. Use HTML3D_PLAYWRIGHT for an absolute driver module location and CHROME_PATH for a local executable when needed.

```sh
node tests/skill/probes/check.mjs skills/build-html-3d fresh-output
```

This creates two synthetic designs, each with its own isolated HTML and external screenshots. Both should pass their at-rest scene checks. Inspect the start frames at 960 × 640, then compare the following matched samples. Each line of sample output records the design hash, camera ID, viewport, time and result.

- Rear at zero seconds. The ray toward (0, 0, 3.7) should encounter the cover. In the broken enclosure it reaches the red battery.
- Front at half a second. The white tuner cursor should rest on the gold rail. Its base lifts 0.6 cm in the broken design and seats again at one second.
- Front at zero seconds at 375 × 740. The Mute button should toggle. In the broken case an FM badge intercepts the click.

The test expects all three seeded failures and a clean comparison. A passing run describes only these samples. Use a new output folder for each run.
