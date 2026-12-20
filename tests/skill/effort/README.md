# Measure repeated work

Use trusted, deterministic designs that contain a real scene test. From the project root run

```sh
node tests/skill/effort/check.mjs "$SKILL_DIR" "$NEW_DIR" "$DESIGN_A" "$DESIGN_B"
```

The probe confirms that a failing test stops both commands before a file appears. For each design it alternates four pairs of runs. One runs `check`, `build` and `audit`. The other runs `build` and `audit`. The builder runs the same scene tests. The probe compares test names, byte counts and digests. Each line reports a local duration in milliseconds through build and through audit, including process startup. Repeat on a quiet host and retain outliers.

For unchanged source, prefer one build and an audit of the delivered file. Use `check` while iterating without an output file or investigating an assertion. Preserve the user's original and choose a fresh output name. Never remove an assertion to shorten the run.

For author trials, separately record elapsed time to the first file that actually passes, correction turns, setup interventions, input and output sizes, and time from local navigation until the requested control works. Match the browser and screen size. Record unavailable measurements and any time limit. A prompt size is not a measure of session context. Compare [acceptance and visual quality](../held-out/README.md) before adopting a shortcut.
