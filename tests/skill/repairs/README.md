# Rehearse a source repair

From the project root, use a trusted skill, local Playwright, Chrome and a fresh evidence directory. Set HTML3D_PLAYWRIGHT and CHROME_PATH when needed.

```sh
node tests/skill/repairs/check.mjs skills/build-html-3d new-repair
```

The script first runs the [tuner probes](../probes/README.md). Compare broken/design.js with fixed.js. The repair adds the missing rear cover, removes the vertical cursor drift and removes the badge covering Mute. Compare broken/travel.png with travel.png at 0.5 seconds, inspect rear.png and phone.png and compare the untouched start and return states. The repaired cursor must move from X = 1 to 3 and back, with zero gap at all three samples. The phone control must toggle and reverse. Only the page in delivery travels.

The four rejected source mutations protect specific lines of this synthetic fixture. They exercise a review policy and cannot detect arbitrary edits. The missing-browser rehearsal deliberately supplies an invalid browser override and reports only static checks at that step. A separate live run verifies the repaired page. Repeat the [fault controls](../defects/README.md) to distinguish an accidental crop or hidden part from an intended one.
